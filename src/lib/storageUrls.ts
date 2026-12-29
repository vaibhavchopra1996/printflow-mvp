export const PRINT_DESIGNS_BUCKET = 'print-designs';
const PUBLIC_PREFIX = `/storage/v1/object/public/${PRINT_DESIGNS_BUCKET}/`;
const SIGNED_PREFIX = `/storage/v1/object/sign/${PRINT_DESIGNS_BUCKET}/`;

/**
 * Client-safe helper that extracts the object path inside `print-designs`
 * from a Supabase public URL, signed URL, or raw relative storage path.
 */
export function extractPrintDesignsPath(
  urlOrPath: string | null | undefined
): string | null {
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
 * Resolves a stored URL or path against a signed-URL lookup map while
 * remaining backward-compatible with existing full HTTPS URLs.
 */
export function resolveStorageDisplayUrl(
  urlOrPath: string | null | undefined,
  signedUrlMap?: Record<string, string | null | undefined>
): string | null {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  const path = extractPrintDesignsPath(trimmed);
  if (path && signedUrlMap && signedUrlMap[path]) {
    return signedUrlMap[path] as string;
  }

  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  return null;
}

/**
 * Collects unique `print-designs` object paths from a list of URLs/paths.
 */
export function collectUniquePrintDesignsPaths(
  values: Array<string | null | undefined>
): string[] {
  const seen = new Set<string>();
  for (const v of values) {
    const p = extractPrintDesignsPath(v);
    if (p) seen.add(p);
  }
  return Array.from(seen);
}

/**
 * Requests short-lived signed read URLs from `/api/storage/signed-read`.
 * Returns an empty map silently on unauthenticated or failed calls so UI
 * continues falling back to existing full HTTPS URLs.
 */
export async function fetchSignedReadUrls(
  rawUrlsOrPaths: Array<string | null | undefined>
): Promise<Record<string, string>> {
  const uniquePaths = collectUniquePrintDesignsPaths(rawUrlsOrPaths);
  if (uniquePaths.length === 0) return {};

  const result: Record<string, string> = {};
  const chunkSize = 50;

  for (let i = 0; i < uniquePaths.length; i += chunkSize) {
    const chunk = uniquePaths.slice(i, i + chunkSize);
    try {
      const res = await fetch('/api/storage/signed-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paths: chunk }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { urls?: Record<string, string | null> };
      if (data?.urls) {
        for (const [k, v] of Object.entries(data.urls)) {
          if (typeof v === 'string' && v.length > 0) {
            result[k] = v;
          }
        }
      }
    } catch {
      // Non-fatal fallback to existing full HTTPS URLs
    }
  }

  return result;
}

/**
 * Exchanges a short-lived HMAC capability token from `/api/storage/signed-upload`
 * for a 1-hour signed read URL *after* `uploadToSignedUrl()` has completed.
 * Non-fatal: returns null if signing fails so callers can safely fall back.
 */
export async function requestPostUploadSignedReadUrl(
  path: string,
  readSignToken: string | null | undefined,
  signal?: AbortSignal
): Promise<string | null> {
  if (!path || !readSignToken) return null;
  try {
    const res = await fetch('/api/storage/signed-upload/sign-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ path, readSignToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { signedReadUrl?: string | null };
    return typeof data?.signedReadUrl === 'string' && data.signedReadUrl.length > 0
      ? data.signedReadUrl
      : null;
  } catch {
    return null;
  }
}
