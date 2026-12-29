import { createClient } from '@/lib/supabase/client';
import { requestPostUploadSignedReadUrl } from '@/lib/storageUrls';
import { MAX_UPLOAD_RETRIES, UPLOAD_TIMEOUT_MS } from '@/components/studio/studioTypes';

/**
 * Race a promise against a timeout, always clearing the timer in finally.
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  });
}

export interface SignedUploadParams {
  folder: 'studio' | 'uploads' | 'templates';
  productSlug: string;
  fileName: string;
  blob: Blob;
  contentType: string;
}

export async function readMagicBytesBase64(blob: Blob): Promise<string> {
  const buffer = await blob.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Signed URL uploader preserving the 20s AbortController timeout
 * and bounded transient retry logic for Dual-File 3x PNG export.
 */
export async function uploadBlobViaSignedUrl(
  params: SignedUploadParams
): Promise<string> {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(
        new Error(
          'Storage upload timed out after 20 seconds. Please check your connection and retry.'
        )
      );
    }, UPLOAD_TIMEOUT_MS);
  });

  const uploadTask = (async () => {
    const magicBytesBase64 = await readMagicBytesBase64(params.blob);
    const signedRes = await fetch('/api/storage/signed-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        folder: params.folder,
        productSlug: params.productSlug,
        fileName: params.fileName,
        fileSize: params.blob.size,
        contentType: params.contentType,
        magicBytesBase64,
      }),
    });

    const signedData = await signedRes.json();
    if (!signedRes.ok || !signedData.path || !signedData.token) {
      throw new Error(
        signedData.error || 'Failed to obtain signed upload URL.'
      );
    }

    const supabase = createClient();
    const { error: uploadError } = await supabase.storage
      .from('print-designs')
      .uploadToSignedUrl(signedData.path, signedData.token, params.blob, {
        contentType: params.contentType,
      });

    if (uploadError) {
      throw uploadError;
    }

    const signedReadUrl = await requestPostUploadSignedReadUrl(
      signedData.path,
      signedData.readSignToken,
      controller.signal
    );

    return (signedReadUrl || signedData.publicUrl) as string;
  })();

  try {
    return await Promise.race([uploadTask, timeoutPromise]);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'Storage upload timed out after 20 seconds. Please check your connection and retry.'
      );
    }
    throw err;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

export async function uploadBlobWithRetry(
  params: SignedUploadParams,
  onRetry?: (attempt: number) => void
): Promise<string> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        onRetry?.(attempt);
      }
      return await uploadBlobViaSignedUrl(params);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        msg.includes('timed out') ||
        msg.includes('network') ||
        msg.includes('fetch') ||
        msg.includes('abort');
      if (!isTransient || attempt === MAX_UPLOAD_RETRIES) {
        throw err;
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Upload failed after retries.');
}
