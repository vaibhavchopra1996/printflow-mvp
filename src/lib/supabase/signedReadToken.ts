import { createHmac, timingSafeEqual } from 'node:crypto';

const DEFAULT_TTL_SECONDS = 600; // 10 minutes to finish upload + sign-read
const ALLOWED_PREFIXES = ['studio/', 'uploads/'] as const;

interface PostUploadTokenPayload {
  path: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret =
    process.env.SIGNED_READ_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.RAZORPAY_KEY_SECRET;

  if (!secret || secret.length < 16) {
    throw new Error(
      'Missing server secret for post-upload signed-read capability tokens.'
    );
  }
  return secret;
}

export function isAllowedPostUploadPath(path: string): boolean {
  if (!path || typeof path !== 'string') return false;
  if (path.includes('..') || path.includes('\\') || path.startsWith('/')) {
    return false;
  }
  if (path.length > 512) return false;
  return ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url');
}

/**
 * Issues a short-lived HMAC-SHA256 capability token bound strictly to one
 * freshly allocated `studio/` or `uploads/` object path.
 */
export function createPostUploadSignToken(
  path: string,
  ttlSeconds = DEFAULT_TTL_SECONDS
): string {
  if (!isAllowedPostUploadPath(path)) {
    throw new Error('Invalid storage path for post-upload signing token.');
  }

  const secret = getSigningSecret();
  const payload: PostUploadTokenPayload = {
    path,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = signPayload(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies a post-upload capability token using constant-time HMAC comparison,
 * rejecting expired, tampered, cross-path, or disallowed-prefix tokens.
 */
export function verifyPostUploadSignToken(
  token: string,
  expectedPath: string
): boolean {
  if (!token || typeof token !== 'string') return false;
  if (!isAllowedPostUploadPath(expectedPath)) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return false;

  let secret: string;
  try {
    secret = getSigningSecret();
  } catch {
    return false;
  }

  const expectedSig = signPayload(encodedPayload, secret);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return false;
  }

  let payload: PostUploadTokenPayload;
  try {
    payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as PostUploadTokenPayload;
  } catch {
    return false;
  }

  if (
    !payload ||
    typeof payload.path !== 'string' ||
    typeof payload.exp !== 'number'
  ) {
    return false;
  }

  if (payload.path !== expectedPath) return false;
  if (payload.exp <= Math.floor(Date.now() / 1000)) return false;

  return true;
}
