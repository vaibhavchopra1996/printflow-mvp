import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import {
  createPostUploadSignToken,
  isAllowedPostUploadPath,
  verifyPostUploadSignToken,
} from '@/lib/supabase/signedReadToken';

describe('signedReadToken.ts', () => {
  const originalSecret = process.env.SIGNED_READ_TOKEN_SECRET;

  beforeEach(() => {
    process.env.SIGNED_READ_TOKEN_SECRET = 'test-signing-secret-at-least-32-chars!!';
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SIGNED_READ_TOKEN_SECRET;
    } else {
      process.env.SIGNED_READ_TOKEN_SECRET = originalSecret;
    }
  });

  it('allows only studio/ and uploads/ safe relative paths', () => {
    expect(isAllowedPostUploadPath('studio/card-123.png')).toBe(true);
    expect(isAllowedPostUploadPath('uploads/flyer-456.pdf')).toBe(true);
    expect(isAllowedPostUploadPath('templates/card.png')).toBe(false);
    expect(isAllowedPostUploadPath('products/bag.png')).toBe(false);
    expect(isAllowedPostUploadPath('../studio/card.png')).toBe(false);
    expect(isAllowedPostUploadPath('studio/../templates/x.png')).toBe(false);
    expect(isAllowedPostUploadPath('/studio/card.png')).toBe(false);
    expect(isAllowedPostUploadPath('studio\\card.png')).toBe(false);
  });

  it('issues and verifies a token bound to the exact path', () => {
    const path = 'uploads/tri-fold-123-check.png';
    const token = createPostUploadSignToken(path, 600);
    expect(verifyPostUploadSignToken(token, path)).toBe(true);
    expect(verifyPostUploadSignToken(token, 'uploads/other-file.png')).toBe(false);
    expect(verifyPostUploadSignToken(token, 'studio/tri-fold-123-check.png')).toBe(false);
  });

  it('rejects tampered or expired tokens', () => {
    const path = 'studio/card-999.png';
    const token = createPostUploadSignToken(path, 600);
    const tampered = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
    expect(verifyPostUploadSignToken(tampered, path)).toBe(false);

    const expired = createPostUploadSignToken(path, -10);
    expect(verifyPostUploadSignToken(expired, path)).toBe(false);
  });

  it('refuses to issue tokens for disallowed prefixes', () => {
    expect(() => createPostUploadSignToken('products/secret.png')).toThrow();
    expect(() => createPostUploadSignToken('templates/t.png')).toThrow();
  });
});
