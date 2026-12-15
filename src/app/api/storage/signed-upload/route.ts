import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/server';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.cdr']);

const SignedUploadSchema = z.object({
  folder: z.enum(['studio', 'uploads', 'templates', 'products']),
  productSlug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/i, 'Invalid product slug'),
  fileName: z.string().min(1).max(200),
  fileSize: z.number().int().min(1).max(MAX_FILE_SIZE_BYTES),
  contentType: z.string().optional(),
});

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

    const { folder, productSlug, fileName } = parsed.data;
    const ext = getExtension(fileName);

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          error:
            'Unsupported file extension. Allowed formats: .png, .jpg, .jpeg, .pdf, .cdr',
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

    return NextResponse.json({
      path: data.path,
      token: data.token,
      publicUrl,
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
