'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  FileText,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  checkCatalogueBindingRule,
} from '@/config/compatibilityMatrix';
import { inferTrimDimensionsMm } from '@/config/studioPresets';
import { readMagicBytesBase64 } from '@/hooks/studio/useCanvasExport';
import { createClient } from '@/lib/supabase/client';
import { requestPostUploadSignedReadUrl } from '@/lib/storageUrls';

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
const UPLOAD_TIMEOUT_MS = 20000;
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.cdr'];

export interface DirectUploadResult {
  designFileUrl: string;
  designFileName: string;
  previewThumbnailUrl: string | null;
  detectedPdfPages?: number | null;
  imageDpi?: number | null;
  manualPrepressReview?: boolean;
}

interface DirectUploaderProps {
  productSlug: string;
  productCategory?: string | null;
  variantLabel?: string | null;
  onUploadConfirmed: (result: DirectUploadResult) => void;
}

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DirectUploader({
  productSlug,
  productCategory = null,
  variantLabel = null,
  onUploadConfirmed,
}: DirectUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detectedPdfPages, setDetectedPdfPages] = useState<number | null>(null);
  const [pdfDimensionWarning, setPdfDimensionWarning] = useState<string | null>(null);
  const [detectedImageDpi, setDetectedImageDpi] = useState<number | null>(null);
  const [hasTransparency, setHasTransparency] = useState<boolean>(false);
  const [isProbingImage, setIsProbingImage] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  const fileExtension = useMemo(
    () => (selectedFile ? getFileExtension(selectedFile.name) : ''),
    [selectedFile]
  );

  const isImageFile =
    fileExtension === '.png' ||
    fileExtension === '.jpg' ||
    fileExtension === '.jpeg' ||
    fileExtension === '.webp';
  const isPdfFile = fileExtension === '.pdf';
  const isCdrFile = fileExtension === '.cdr';

  useEffect(() => {
    if (!selectedFile || isCdrFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile, isCdrFile]);

  async function validateAndSetFile(file: File) {
    setErrorMsg(null);
    setUploadedUrl(null);
    setDetectedPdfPages(null);
    setPdfDimensionWarning(null);
    setDetectedImageDpi(null);
    setHasTransparency(false);
    setIsProbingImage(false);

    const ext = getFileExtension(file.name);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setErrorMsg(
        'Unsupported file type. Allowed formats: .pdf, .png, .jpg, .jpeg, .webp, .cdr'
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg(
        `File exceeds 25MB limit (${formatFileSize(file.size)}). Please compress or export within 25MB.`
      );
      return;
    }

    // AUDIT-05: Detect corrupt/encrypted PDFs and compare TrimBox/MediaBox vs ordered trim size
    if (ext === '.pdf') {
      try {
        const buffer = await file.arrayBuffer();
        const { PDFDocument } = await import('pdf-lib');
        const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
        setDetectedPdfPages(pdfDoc.getPageCount());

        const firstPage = pdfDoc.getPages()[0];
        if (firstPage) {
          const box = firstPage.getTrimBox() ?? firstPage.getMediaBox();
          const pdfWidthMm = (box.width * 25.4) / 72;
          const pdfHeightMm = (box.height * 25.4) / 72;
          const trim = inferTrimDimensionsMm({
            category: productCategory,
            productSlug,
            variantDimensions: variantLabel,
          });
          const pdfRatio = pdfWidthMm / Math.max(0.1, pdfHeightMm);
          const trimRatio = trim.widthMm / Math.max(0.1, trim.heightMm);
          const ratioDiff = Math.abs(pdfRatio - trimRatio) / Math.max(0.1, trimRatio);
          const widthDiff = Math.abs(pdfWidthMm - trim.widthMm) / Math.max(0.1, trim.widthMm);
          const heightDiff = Math.abs(pdfHeightMm - trim.heightMm) / Math.max(0.1, trim.heightMm);
          // Allow rotated match (portrait vs landscape swapped) only if exact swap differs
          const swappedRatio = 1 / Math.max(0.1, pdfRatio);
          const swappedRatioDiff = Math.abs(swappedRatio - trimRatio) / Math.max(0.1, trimRatio);
          if (ratioDiff > 0.1 && swappedRatioDiff > 0.1) {
            setPdfDimensionWarning(
              `PDF page aspect ratio (${pdfWidthMm.toFixed(0)}×${pdfHeightMm.toFixed(0)} mm) differs from ordered trim size (${trim.widthMm}×${trim.heightMm} mm). Artwork may be cropped or padded on press.`
            );
          } else if (widthDiff > 0.15 || heightDiff > 0.15) {
            const swappedW = Math.abs(pdfHeightMm - trim.widthMm) / Math.max(0.1, trim.widthMm);
            const swappedH = Math.abs(pdfWidthMm - trim.heightMm) / Math.max(0.1, trim.heightMm);
            if (swappedW > 0.15 || swappedH > 0.15) {
              setPdfDimensionWarning(
                `PDF page size (${pdfWidthMm.toFixed(0)}×${pdfHeightMm.toFixed(0)} mm) does not match ordered trim size (${trim.widthMm}×${trim.heightMm} mm). Please verify bleed and scale before ordering.`
              );
            }
          }
        }
      } catch (pdfErr) {
        const msg = pdfErr instanceof Error ? pdfErr.message.toLowerCase() : '';
        if (msg.includes('encrypt') || msg.includes('password')) {
          setErrorMsg(
            'This PDF is password-protected or encrypted. Please export an unlocked print-ready PDF and try again.'
          );
        } else {
          setErrorMsg(
            'This PDF file appears corrupted or unreadable. Please re-export it and try again.'
          );
        }
        setSelectedFile(null);
        return;
      }
    }

    // AUDIT-05: Check natural pixel dimensions vs trim size & detect transparent PNG/WEBP backgrounds
    if (ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp') {
      setIsProbingImage(true);
      const trim = inferTrimDimensionsMm({
        category: productCategory,
        productSlug,
        variantDimensions: variantLabel,
      });
      const probeUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const dpiX = img.naturalWidth / Math.max(0.1, trim.widthMm / 25.4);
        const dpiY = img.naturalHeight / Math.max(0.1, trim.heightMm / 25.4);
        const effectiveDpi = Math.round(Math.min(dpiX, dpiY));
        setDetectedImageDpi(effectiveDpi);

        if (ext === '.png' || ext === '.webp') {
          try {
            const maxSample = 256;
            const scale = Math.min(1, maxSample / Math.max(img.naturalWidth, img.naturalHeight));
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            const sampleCanvas = document.createElement('canvas');
            sampleCanvas.width = w;
            sampleCanvas.height = h;
            const ctx = sampleCanvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, w, h);
              const { data } = ctx.getImageData(0, 0, w, h);
              let foundTransparent = false;
              for (let i = 3; i < data.length; i += 4) {
                if (data[i] < 250) {
                  foundTransparent = true;
                  break;
                }
              }
              setHasTransparency(foundTransparent);
            }
          } catch {
            // Ignore canvas tainting/probe errors
          }
        }

        setIsProbingImage(false);
        URL.revokeObjectURL(probeUrl);
      };
      img.onerror = () => {
        setIsProbingImage(false);
        URL.revokeObjectURL(probeUrl);
      };
      img.src = probeUrl;
    }

    setSelectedFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndSetFile(file);
    }
  }

  async function handleUpload() {
    if (!selectedFile) return;

    setErrorMsg(null);
    setIsUploading(true);

    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(
          new Error(
            'Upload timed out after 20 seconds. Please check your connection and retry.'
          )
        );
      }, UPLOAD_TIMEOUT_MS);
    });

    try {
      const supabase = createClient();
      const contentType =
        selectedFile.type ||
        (isCdrFile ? 'application/octet-stream' : 'application/octet-stream');

      const uploadFlow = (async () => {
        const magicBytesBase64 = await readMagicBytesBase64(selectedFile);
        const signedRes = await fetch('/api/storage/signed-upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            folder: 'uploads',
            productSlug,
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
            contentType,
            magicBytesBase64,
          }),
        });

        const signedData = await signedRes.json();
        if (!signedRes.ok || !signedData.path || !signedData.token) {
          throw new Error(
            signedData.error || 'Failed to obtain signed upload URL.'
          );
        }

        const { error: uploadError } = await supabase.storage
          .from('print-designs')
          .uploadToSignedUrl(signedData.path, signedData.token, selectedFile, {
            contentType,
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

      const publicUrl = await Promise.race([uploadFlow, timeoutPromise]);

      setUploadedUrl(publicUrl);
      onUploadConfirmed({
        designFileUrl: publicUrl,
        designFileName: selectedFile.name,
        previewThumbnailUrl: isImageFile ? publicUrl : null,
        detectedPdfPages,
        imageDpi: detectedImageDpi,
        manualPrepressReview: isCdrFile,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setErrorMsg(
          'Upload timed out after 20 seconds. Please check your connection and retry.'
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Failed to upload file to Supabase Storage. Please retry.'
        );
      }
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
          isDragging
            ? 'border-blue-600 bg-blue-50/70'
            : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-slate-50'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-bold text-slate-900">
          Drag &amp; drop your print-ready artwork
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          or <span className="font-semibold text-blue-600">browse files</span> from
          your computer
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-500">
          <span className="rounded-md bg-white px-2.5 py-1 shadow-sm">.PDF</span>
          <span className="rounded-md bg-white px-2.5 py-1 shadow-sm">.PNG</span>
          <span className="rounded-md bg-white px-2.5 py-1 shadow-sm">.JPG</span>
          <span className="rounded-md bg-white px-2.5 py-1 shadow-sm">.WEBP</span>
          <span className="rounded-md bg-amber-50 px-2.5 py-1 text-amber-800 shadow-sm">
            .CDR (CorelDRAW)
          </span>
          <span className="text-slate-400">Max 25MB</span>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.cdr"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) validateAndSetFile(file);
          }}
          className="hidden"
        />
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {selectedFile && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                {isCdrFile ? (
                  <FileCode2 className="h-5 w-5 text-amber-600" />
                ) : (
                  <FileText className="h-5 w-5 text-blue-600" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  title={selectedFile.name}
                  className="truncate text-sm font-bold text-slate-900"
                >
                  {selectedFile.name}
                </div>
                <div className="truncate text-xs text-slate-500">
                  {formatFileSize(selectedFile.size)} &middot;{' '}
                  {fileExtension.toUpperCase()}
                  {detectedPdfPages !== null && (
                    <span className="ml-1.5 font-semibold text-blue-700">
                      &middot; {detectedPdfPages}{' '}
                      {detectedPdfPages === 1 ? 'page' : 'pages'} detected
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                setUploadedUrl(null);
                setErrorMsg(null);
                setPdfDimensionWarning(null);
                setDetectedImageDpi(null);
                setHasTransparency(false);
                setIsProbingImage(false);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          </div>

          {/* Preview Area */}
          {isImageFile && detectedImageDpi !== null && detectedImageDpi < 150 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Low Resolution Warning ({detectedImageDpi} DPI — below 150 DPI minimum):
                this artwork may print blurry at the selected trim size. Upload a
                higher-resolution file if possible.
              </span>
            </div>
          )}

          {isImageFile && hasTransparency && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-medium text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Transparent background detected in this {fileExtension.toUpperCase()} file.
                On standard paper prints, transparent areas will appear as white paper stock.
              </span>
            </div>
          )}

          {isPdfFile && pdfDimensionWarning && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{pdfDimensionWarning}</span>
            </div>
          )}

          {isImageFile && previewUrl && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
              <img
                src={previewUrl}
                alt={selectedFile.name}
                className="mx-auto max-h-80 rounded-lg object-contain"
              />
            </div>
          )}

          {isPdfFile && (uploadedUrl || previewUrl) && (
            <>
              {/* Clean PDF preview card on mobile (prevents Chrome mobile iframe blob UUID leak & broken Open button) */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:hidden">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      title={selectedFile.name}
                      className="truncate text-sm font-bold text-slate-900"
                    >
                      {selectedFile.name}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-slate-500">
                      PDF Document &middot; Ready
                      {detectedPdfPages !== null
                        ? ` · ${detectedPdfPages} ${
                            detectedPdfPages === 1 ? 'page' : 'pages'
                          }`
                        : ''}
                    </div>
                  </div>
                </div>
                <a
                  href={uploadedUrl || previewUrl || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    const targetUrl = uploadedUrl || previewUrl;
                    if (!targetUrl) {
                      e.preventDefault();
                      return;
                    }
                    e.preventDefault();
                    window.open(targetUrl, '_blank', 'noopener,noreferrer');
                  }}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {/* Inline PDF preview on desktop */}
              <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-slate-100 md:block">
                <iframe
                  src={previewUrl || uploadedUrl || undefined}
                  title={selectedFile.name}
                  className="h-80 w-full"
                />
              </div>
            </>
          )}

          {isPdfFile &&
            detectedPdfPages !== null &&
            (() => {
              const bindingCheck = checkCatalogueBindingRule({
                category: productCategory,
                variantText: variantLabel,
                pageCount: detectedPdfPages,
              });
              if (bindingCheck.valid || !bindingCheck.warning) return null;
              return (
                <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{bindingCheck.warning}</span>
                </div>
              );
            })()}

          {isCdrFile && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <FileCode2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="rounded bg-amber-200 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-900">
                      CorelDRAW (.CDR)
                    </span>
                    <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                      Manual Prepress Review
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-amber-800">
                    Browsers cannot render .cdr previews inline. Your raw CorelDRAW
                    file will be stored intact for 1-click press download by our print
                    operators.
                  </p>
                </div>
              </div>
            </div>
          )}

          {uploadedUrl && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                <span className="font-semibold">
                  File uploaded to Supabase Storage!
                </span>
              </div>
              <a
                href={uploadedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-emerald-700 underline"
              >
                Verify Stored File
              </a>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleUpload}
              disabled={isUploading || isProbingImage}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {isProbingImage ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking Image DPI...</span>
                </>
              ) : isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Uploading File...</span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" />
                  <span>Confirm &amp; Upload Print File</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
