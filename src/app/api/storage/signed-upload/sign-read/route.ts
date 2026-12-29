import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  isAllowedPostUploadPath,
  verifyPostUploadSignToken,
} from '@/lib/supabase/signedReadToken';
import { createSignedReadUrl } from '@/lib/supabase/storage';

export const dynamic = 'force-dynamic';

const SIGNED_READ_TTL_SECONDS = 3600;

const PostUploadSignReadSchema = z.object({
  path: z.string().min(1).max(512),
  readSignToken: z.string().min(16).max(1024),
});

/**
 * POST /api/storage/signed-upload/sign-read
 * Issues a 1-hour signed read URL ONLY after the caller presents a valid,
 * unexpired HMAC-SHA256 capability token returned by /api/storage/signed-upload
 * for that exact `studio/` or `uploads/` object path.
 * Never allows unauthenticated arbitrary path signing.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = PostUploadSignReadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid post-upload sign-read request.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { path, readSignToken } = parsed.data;

    if (!isAllowedPostUploadPath(path)) {
      return NextResponse.json(
        { error: 'Only freshly uploaded studio/ or uploads/ paths may be signed.' },
        { status: 403 }
      );
    }

    if (!verifyPostUploadSignToken(readSignToken, path)) {
      return NextResponse.json(
        { error: 'Invalid or expired post-upload signing token.' },
        { status: 401 }
      );
    }

    const signedReadUrl = await createSignedReadUrl(path, SIGNED_READ_TTL_SECONDS);
    if (!signedReadUrl) {
      return NextResponse.json(
        { error: 'Uploaded object not found or unable to sign read URL.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      path,
      signedReadUrl,
      expiresIn: SIGNED_READ_TTL_SECONDS,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate post-upload signed read URL.',
      },
      { status: 500 }
    );
  }
}
