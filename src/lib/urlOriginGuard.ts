import { z } from 'zod';

const SUPABASE_STORAGE_PREFIX = '/storage/v1/object/';

/**
 * Returns the trusted Supabase hostname from `NEXT_PUBLIC_SUPABASE_URL`,
 * or `null` if the env var is missing or unparseable.
 */
export function getTrustedSupabaseHostname(
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
): string | null {
  if (!supabaseUrl) return null;
  try {
    return new URL(supabaseUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Validates that an artwork URL originates from the configured Supabase project
 * storage endpoint (`/storage/v1/object/...`, including `/sign/` and `/public/`).
 */
export function isTrustedSupabaseStorageUrl(
  rawUrl: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
): boolean {
  const trustedHost = getTrustedSupabaseHostname(supabaseUrl);
  if (!trustedHost) return false;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  return (
    parsed.hostname.toLowerCase() === trustedHost &&
    parsed.pathname.startsWith(SUPABASE_STORAGE_PREFIX)
  );
}

/**
 * Allows relative single-slash paths (e.g. `/uploads/file.png`) in addition to
 * trusted Supabase storage URLs. Rejects protocol-relative `//evil.com/...`.
 */
export function isRelativeAppPath(rawUrl: string): boolean {
  return rawUrl.startsWith('/') && !rawUrl.startsWith('//');
}

export function createRequiredArtworkUrlSchema(supabaseUrl?: string) {
  return z
    .string()
    .url()
    .refine(
      (value) =>
        isTrustedSupabaseStorageUrl(
          value,
          supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL
        ),
      'Artwork URL must point to trusted Supabase storage (/storage/v1/object/).'
    );
}

export function createOptionalArtworkUrlSchema(supabaseUrl?: string) {
  return z
    .string()
    .refine(
      (value) =>
        value === '' ||
        isRelativeAppPath(value) ||
        isTrustedSupabaseStorageUrl(
          value,
          supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL
        ),
      'Artwork URL must be empty, a relative path, or trusted Supabase storage (/storage/v1/object/).'
    )
    .optional();
}

export function createNullableOptionalArtworkUrlSchema(supabaseUrl?: string) {
  return z
    .string()
    .refine(
      (value) =>
        value === '' ||
        isRelativeAppPath(value) ||
        isTrustedSupabaseStorageUrl(
          value,
          supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL
        ),
      'Artwork URL must be empty, a relative path, or trusted Supabase storage (/storage/v1/object/).'
    )
    .nullable()
    .optional();
}
