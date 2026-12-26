import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { extractPrintDesignsPath } from '@/lib/supabase/storage';
import type { OrderItem } from '@/types/database';

export const dynamic = 'force-dynamic';

const BUCKET = 'print-designs';
const TARGET_PREFIXES = ['studio', 'uploads'] as const;
const TTL_DAYS = 14;
const DELETE_BATCH_SIZE = 100;
const LIST_PAGE_SIZE = 1000;

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 8) return false;

  const authHeader = request.headers.get('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice('Bearer '.length).trim();
  if (!provided) return false;

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(secret, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function addReferencedPath(set: Set<string>, value: unknown) {
  if (typeof value !== 'string') return;
  const path = extractPrintDesignsPath(value);
  if (path) set.add(path);
}

function collectReferencedPathsFromItem(set: Set<string>, item: OrderItem) {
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

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  // Default strictly to dryRun=true unless caller explicitly passes ?dryRun=false
  const dryRun = url.searchParams.get('dryRun') !== 'false';
  const cutoffMs = Date.now() - TTL_DAYS * 24 * 60 * 60 * 1000;
  const cutoffIso = new Date(cutoffMs).toISOString();

  try {
    const supabaseAdmin = createAdminClient();

    // 1. Collect all referenced storage paths across all orders
    const referencedPaths = new Set<string>();
    const { data: orders, error: ordersError } = await supabaseAdmin
      .from('orders')
      .select('items');

    if (ordersError) {
      return NextResponse.json(
        { error: `Failed to read orders: ${ordersError.message}` },
        { status: 500 }
      );
    }

    for (const order of orders ?? []) {
      const items = Array.isArray(order.items) ? (order.items as OrderItem[]) : [];
      for (const item of items) {
        collectReferencedPathsFromItem(referencedPaths, item);
      }
    }

    // 2. List objects under studio/ and uploads/ older than 14 days & unreferenced
    const candidates: string[] = [];

    for (const prefix of TARGET_PREFIXES) {
      let offset = 0;
      while (true) {
        const { data: objects, error: listError } = await supabaseAdmin.storage
          .from(BUCKET)
          .list(prefix, {
            limit: LIST_PAGE_SIZE,
            offset,
            sortBy: { column: 'created_at', order: 'asc' },
          });

        if (listError) {
          return NextResponse.json(
            { error: `Failed to list ${prefix}/: ${listError.message}` },
            { status: 500 }
          );
        }

        if (!objects || objects.length === 0) break;

        for (const obj of objects) {
          if (!obj.name || obj.id === null) continue;
          const fullPath = `${prefix}/${obj.name}`;
          const createdTs = obj.created_at ? Date.parse(obj.created_at) : NaN;
          if (!Number.isFinite(createdTs) || createdTs >= cutoffMs) continue;
          if (referencedPaths.has(fullPath)) continue;
          candidates.push(fullPath);
        }

        if (objects.length < LIST_PAGE_SIZE) break;
        offset += LIST_PAGE_SIZE;
      }
    }

    const samplePaths = candidates.slice(0, 25);

    if (dryRun) {
      return NextResponse.json({
        dryRun: true,
        ttlDays: TTL_DAYS,
        cutoffIso,
        referencedCount: referencedPaths.size,
        candidatesCount: candidates.length,
        deletedCount: 0,
        samplePaths,
      });
    }

    // 3. Delete in batches of 100 only when dryRun=false
    let deletedCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < candidates.length; i += DELETE_BATCH_SIZE) {
      const batch = candidates.slice(i, i + DELETE_BATCH_SIZE);
      const { error: removeError } = await supabaseAdmin.storage
        .from(BUCKET)
        .remove(batch);

      if (removeError) {
        errors.push(
          `Batch ${Math.floor(i / DELETE_BATCH_SIZE) + 1}: ${removeError.message}`
        );
      } else {
        deletedCount += batch.length;
      }
    }

    return NextResponse.json({
      dryRun: false,
      ttlDays: TTL_DAYS,
      cutoffIso,
      referencedCount: referencedPaths.size,
      candidatesCount: candidates.length,
      deletedCount,
      samplePaths,
      errors,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unexpected error during storage cleanup.',
      },
      { status: 500 }
    );
  }
}
