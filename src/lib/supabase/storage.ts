import { createAdminClient } from '@/lib/supabase/server';
import {
  extractPrintDesignsPath,
  PRINT_DESIGNS_BUCKET,
} from '@/lib/storageUrls';

export { extractPrintDesignsPath, PRINT_DESIGNS_BUCKET };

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
