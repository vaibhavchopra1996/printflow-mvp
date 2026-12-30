import { describe, expect, it } from 'vitest';
import {
  createNullableOptionalArtworkUrlSchema,
  createOptionalArtworkUrlSchema,
  createRequiredArtworkUrlSchema,
  isTrustedSupabaseStorageUrl,
} from '@/lib/urlOriginGuard';

const MOCK_SUPABASE_URL = 'https://example-project.supabase.co';

describe('urlOriginGuard (OPT-01)', () => {
  const requiredSchema = createRequiredArtworkUrlSchema(MOCK_SUPABASE_URL);
  const optionalSchema = createOptionalArtworkUrlSchema(MOCK_SUPABASE_URL);
  const nullableOptionalSchema =
    createNullableOptionalArtworkUrlSchema(MOCK_SUPABASE_URL);

  it('allows signed and public URLs from the trusted Supabase storage origin', () => {
    const signedUrl =
      'https://example-project.supabase.co/storage/v1/object/sign/print-designs/studio/front.png?token=abc123';
    const publicUrl =
      'https://example-project.supabase.co/storage/v1/object/public/print-templates/visiting-card/template.png';

    expect(isTrustedSupabaseStorageUrl(signedUrl, MOCK_SUPABASE_URL)).toBe(true);
    expect(isTrustedSupabaseStorageUrl(publicUrl, MOCK_SUPABASE_URL)).toBe(true);
    expect(requiredSchema.safeParse(signedUrl).success).toBe(true);
    expect(requiredSchema.safeParse(publicUrl).success).toBe(true);
  });

  it('rejects untrusted external URLs and non-storage Supabase paths', () => {
    const invalidUrls = [
      'https://evil.example/storage/v1/object/sign/print-designs/a.png',
      'https://attacker.org/payload.png',
      'https://example-project.supabase.co/rest/v1/orders',
      'https://example-project.supabase.co.evil.com/storage/v1/object/sign/a.png',
      'javascript:alert(1)',
      '//evil.example/storage/v1/object/sign/a.png',
    ];

    for (const url of invalidUrls) {
      expect(requiredSchema.safeParse(url).success).toBe(false);
      expect(optionalSchema.safeParse(url).success).toBe(false);
      expect(nullableOptionalSchema.safeParse(url).success).toBe(false);
    }
  });

  it('keeps required artwork URLs strict while optional/nullable allow empty, undefined, and relative paths', () => {
    expect(requiredSchema.safeParse('').success).toBe(false);
    expect(requiredSchema.safeParse(undefined).success).toBe(false);
    expect(requiredSchema.safeParse('/uploads/front.png').success).toBe(false);

    expect(optionalSchema.safeParse(undefined).success).toBe(true);
    expect(optionalSchema.safeParse('').success).toBe(true);
    expect(optionalSchema.safeParse('/uploads/front.png').success).toBe(true);

    expect(nullableOptionalSchema.safeParse(null).success).toBe(true);
    expect(nullableOptionalSchema.safeParse(undefined).success).toBe(true);
    expect(nullableOptionalSchema.safeParse('').success).toBe(true);
    expect(nullableOptionalSchema.safeParse('/uploads/front.png').success).toBe(true);
  });

  it('fails closed when NEXT_PUBLIC_SUPABASE_URL is missing', () => {
    expect(
      isTrustedSupabaseStorageUrl(
        'https://example-project.supabase.co/storage/v1/object/sign/a.png',
        ''
      )
    ).toBe(false);
  });
});
