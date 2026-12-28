import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import {
  createSignedReadUrl,
  extractPrintDesignsPath,
} from '@/lib/supabase/storage';
import type { OrderItem } from '@/types/database';

export const dynamic = 'force-dynamic';

const SIGNED_READ_TTL_SECONDS = 3600;
const MAX_BATCH_PATHS = 50;

const SignedReadBatchSchema = z.object({
  paths: z.array(z.string().min(1).max(1000)).min(1).max(MAX_BATCH_PATHS),
});

function isSafeObjectPath(path: string | null): path is string {
  if (!path) return false;
  if (path.includes('..') || path.includes('\\') || path.startsWith('/')) {
    return false;
  }
  return path.length > 0 && path.length <= 512;
}

function addReferencedPath(set: Set<string>, value: unknown) {
  if (typeof value !== 'string') return;
  const path = extractPrintDesignsPath(value);
  if (isSafeObjectPath(path)) {
    set.add(path);
  }
}

function collectOrderReferencedPaths(set: Set<string>, items: OrderItem[]) {
  for (const item of items) {
    addReferencedPath(set, item.design_file_url);
    addReferencedPath(set, item.print_file_url);
    addReferencedPath(set, item.print_pdf_url);
    addReferencedPath(set, item.raw_artwork_url);
    addReferencedPath(set, item.reference_proof_url);
    addReferencedPath(set, item.preview_thumbnail_url);

    if (Array.isArray(item.exported_pages)) {
      for (const pg of item.exported_pages) {
        addReferencedPath(set, pg.url);
        addReferencedPath(set, pg.rawArtworkUrl);
        addReferencedPath(set, pg.referenceProofUrl);
      }
    }

    const canvasMeta = item.canvas_json as {
      print_pdf_url?: string;
      raw_artwork_url?: string;
      reference_proof_url?: string;
      exported_pages?: Array<{
        url?: string;
        rawArtworkUrl?: string;
        referenceProofUrl?: string;
      }>;
    } | null;

    if (canvasMeta) {
      addReferencedPath(set, canvasMeta.print_pdf_url);
      addReferencedPath(set, canvasMeta.raw_artwork_url);
      addReferencedPath(set, canvasMeta.reference_proof_url);
      if (Array.isArray(canvasMeta.exported_pages)) {
        for (const pg of canvasMeta.exported_pages) {
          addReferencedPath(set, pg.url);
          addReferencedPath(set, pg.rawArtworkUrl);
          addReferencedPath(set, pg.referenceProofUrl);
        }
      }
    }
  }
}

async function resolveCallerAuthorization(): Promise<
  | { authorized: false; status: 401; error: string }
  | { authorized: true; isAdmin: boolean; userId: string }
> {
  const supabaseSession = createClient();
  const {
    data: { user },
  } = await supabaseSession.auth.getUser();

  if (!user) {
    return {
      authorized: false,
      status: 401,
      error: 'Authentication required for signed read URLs.',
    };
  }

  const { data: profile } = await supabaseSession
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  return {
    authorized: true,
    isAdmin: profile?.role === 'admin',
    userId: user.id,
  };
}

async function getUserOrderReferencedPaths(userId: string): Promise<Set<string>> {
  const supabaseAdmin = createAdminClient();
  const { data: orders } = await supabaseAdmin
    .from('orders')
    .select('items')
    .eq('user_id', userId);

  const referenced = new Set<string>();
  for (const order of orders ?? []) {
    const items = Array.isArray(order.items) ? (order.items as OrderItem[]) : [];
    collectOrderReferencedPaths(referenced, items);
  }
  return referenced;
}

/**
 * GET /api/storage/signed-read?path=...
 * Strictly allows only admins OR the authenticated owner of an order referencing the object.
 * Never allows unverified guest cart session paths.
 */
export async function GET(request: Request) {
  try {
    const auth = await resolveCallerAuthorization();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const url = new URL(request.url);
    const rawPath = url.searchParams.get('path');
    const objectPath = extractPrintDesignsPath(rawPath);

    if (!isSafeObjectPath(objectPath)) {
      return NextResponse.json(
        { error: 'Invalid or missing print-designs object path.' },
        { status: 400 }
      );
    }

    if (!auth.isAdmin) {
      const ownedPaths = await getUserOrderReferencedPaths(auth.userId);
      if (!ownedPaths.has(objectPath)) {
        return NextResponse.json(
          { error: 'Forbidden: you do not own an order referencing this file.' },
          { status: 403 }
        );
      }
    }

    const signedUrl = await createSignedReadUrl(objectPath, SIGNED_READ_TTL_SECONDS);
    if (!signedUrl) {
      return NextResponse.json(
        { error: 'Failed to generate signed read URL.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      path: objectPath,
      signedUrl,
      expiresIn: SIGNED_READ_TTL_SECONDS,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate signed read URL.',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/storage/signed-read
 * Body: { paths: string[] }
 * Strictly allows only admins OR the authenticated owner of orders referencing each object.
 */
export async function POST(request: Request) {
  try {
    const auth = await resolveCallerAuthorization();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const parsed = SignedReadBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid signed-read batch request.',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const ownedPaths = auth.isAdmin
      ? null
      : await getUserOrderReferencedPaths(auth.userId);

    const normalizedPaths = Array.from(
      new Set(
        parsed.data.paths
          .map((p) => extractPrintDesignsPath(p))
          .filter(isSafeObjectPath)
      )
    );

    const urls: Record<string, string | null> = {};
    let authorizedCount = 0;

    await Promise.all(
      normalizedPaths.map(async (objectPath) => {
        if (ownedPaths && !ownedPaths.has(objectPath)) {
          urls[objectPath] = null;
          return;
        }
        authorizedCount += 1;
        urls[objectPath] = await createSignedReadUrl(
          objectPath,
          SIGNED_READ_TTL_SECONDS
        );
      })
    );

    if (!auth.isAdmin && normalizedPaths.length > 0 && authorizedCount === 0) {
      return NextResponse.json(
        { error: 'Forbidden: none of the requested paths belong to your orders.' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      urls,
      expiresIn: SIGNED_READ_TTL_SECONDS,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate signed read URLs.',
      },
      { status: 500 }
    );
  }
}
