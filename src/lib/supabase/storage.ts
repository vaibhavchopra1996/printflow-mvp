import { createAdminClient } from '@/lib/supabase/server';

const PRINT_DESIGNS_BUCKET = 'print-designs';
const PUBLIC_PREFIX = `/storage/v1/object/public/${PRINT_DESIGNS_BUCKET}/`;
const SIGNED_PREFIX = `/storage/v1/object/sign/${PRINT_DESIGNS_BUCKET}/`;

/**
 * Extracts the storage object path inside the `print-designs` bucket
 * from either a Supabase public URL, signed URL, or raw relative path.
 */
export function extractPrintDesignsPath(urlOrPath: string | null | undefined): string | null {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  const publicIdx = trimmed.indexOf(PUBLIC_PREFIX);
  if (publicIdx >= 0) {
    const rest = trimmed.slice(publicIdx + PUBLIC_PREFIX.length).split('?')[0];
    return decodeURIComponent(rest);
  }

  const signedIdx = trimmed.indexOf(SIGNED_PREFIX);
  if (signedIdx >= 0) {
    const rest = trimmed.slice(signedIdx + SIGNED_PREFIX.length).split('?')[0];
    return decodeURIComponent(rest);
  }

  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return trimmed.replace(/^\/+/, '').split('?')[0];
  }

  return null;
}

/**
 * Non-breaking signed read URL helper for future private bucket cutover (AUDIT-02).
 * Uses the server-side admin client to generate short-lived signed URLs for
 * private `studio/` and `uploads/` objects.
 */
export async function createSignedReadUrl(
  urlOrPath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const objectPath = extractPrintDesignsPath(urlOrPath);
  if (!objectPath) return null;

  const supabaseAdmin = createAdminClient();
  const { data, error } = await supabaseAdmin.storage
    .from(PRINT_DESIGNS_BUCKET)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}
