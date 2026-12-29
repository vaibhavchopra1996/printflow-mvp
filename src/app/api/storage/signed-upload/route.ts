import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { createPostUploadSignToken } from '@/lib/supabase/signedReadToken';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.cdr']);
const ADMIN_ONLY_FOLDERS = new Set(['templates', 'products']);
const EXTENSION_MIME_ALLOWLIST: Record<string, Set<string>> = {
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg', 'image/jpg']),
  '.jpeg': new Set(['image/jpeg', 'image/jpg']),
  '.webp': new Set(['image/webp']),
  '.pdf': new Set(['application/pdf']),
  '.cdr': new Set([
    'application/octet-stream',
    'application/x-cdr',
    'application/coreldraw',
    'application/vnd.corel-draw',
    'image/x-coreldraw',
  ]),
};

const SignedUploadSchema = z.object({
  folder: z.enum(['studio', 'uploads', 'templates', 'products']),
  productSlug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/i, 'Invalid product slug'),
  fileName: z.string().min(1).max(200),
  fileSize: z.number().int().min(1).max(MAX_FILE_SIZE_BYTES),
  contentType: z.string().min(1).max(120),
  magicBytesBase64: z.string().max(64).optional(),
});

function hasValidMagicBytes(ext: string, magicBytesBase64: string): boolean {
  let bytes: Buffer;
  try {
    bytes = Buffer.from(magicBytesBase64, 'base64');
  } catch {
    return false;
  }
  if (bytes.length < 4) return false;

  switch (ext) {
    case '.png':
      return (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    case '.jpg':
    case '.jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case '.webp':
      return (
        bytes.length >= 12 &&
        bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
        bytes.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case '.pdf':
      return bytes.subarray(0, 4).toString('ascii') === '%PDF';
    default:
      return true;
  }
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SignedUploadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid upload request metadata.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { folder, productSlug, fileName, contentType, magicBytesBase64 } =
      parsed.data;
    const ext = getExtension(fileName);

    if (ADMIN_ONLY_FOLDERS.has(folder)) {
      const supabaseSession = createClient();
      const {
        data: { user },
      } = await supabaseSession.auth.getUser();

      if (!user) {
        return NextResponse.json(
          { error: 'Authentication required for admin folder uploads.' },
          { status: 401 }
        );
      }

      const { data: profile } = await supabaseSession
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.role !== 'admin') {
        return NextResponse.json(
          { error: 'Admin privileges required for this upload folder.' },
          { status: 403 }
        );
      }
    }

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          error:
            'Unsupported file extension. Allowed formats: .png, .jpg, .jpeg, .webp, .pdf, .cdr',
        },
        { status: 400 }
      );
    }

    const normalizedMime = contentType.split(';')[0].trim().toLowerCase();
    const allowedMimes = EXTENSION_MIME_ALLOWLIST[ext];
    if (!allowedMimes || !allowedMimes.has(normalizedMime)) {
      return NextResponse.json(
        {
          error: `MIME type ${normalizedMime} is not allowed for ${ext} files.`,
        },
        { status: 400 }
      );
    }

    const isCustomerUpload = folder === 'studio' || folder === 'uploads';
    if (isCustomerUpload && ext !== '.cdr') {
      if (!magicBytesBase64) {
        return NextResponse.json(
          {
            error: `Missing file signature verification bytes for ${ext} upload.`,
          },
          { status: 400 }
        );
      }
      if (!hasValidMagicBytes(ext, magicBytesBase64)) {
        return NextResponse.json(
          {
            error: `File signature does not match the declared ${ext} format.`,
          },
          { status: 400 }
        );
      }
    } else if (magicBytesBase64 && !hasValidMagicBytes(ext, magicBytesBase64)) {
      return NextResponse.json(
        {
          error: `File signature does not match the declared ${ext} format.`,
        },
        { status: 400 }
      );
    }

    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${folder}/${productSlug}-${Date.now()}-${sanitizedName}`;

    const supabaseAdmin = createAdminClient();
    const { data, error } = await supabaseAdmin.storage
      .from('print-designs')
      .createSignedUploadUrl(storagePath);

    if (error || !data) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            'Unable to generate signed upload URL for print-designs.',
        },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from('print-designs').getPublicUrl(storagePath);

    // Do NOT call createSignedUrl() before the object is uploaded (always returns null).
    // Instead, issue a short-lived HMAC-SHA256 capability token bound to this exact
    // studio/ or uploads/ path so the client can exchange it for a signed read URL
    // immediately after uploadToSignedUrl() succeeds (AUDIT-02 / GOLIVE-02).
    let readSignToken: string | null = null;
    if (isCustomerUpload) {
      try {
        readSignToken = createPostUploadSignToken(storagePath);
      } catch {
        readSignToken = null;
      }
    }

    return NextResponse.json({
      path: data.path,
      token: data.token,
      publicUrl,
      signedReadUrl: null,
      readSignToken,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to prepare signed upload URL.',
      },
      { status: 500 }
    );
  }
}
