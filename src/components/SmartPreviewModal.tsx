'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  ShieldCheck,
  X,
} from 'lucide-react';
import ProductMockupFrame, {
  type MockupPageSlide,
} from '@/components/ProductMockupFrame';

export interface PreflightReport {
  emptyRequiredFields: string[];
  outOfSafeZoneCount: number;
  lowDpiImages: Array<{ label: string; dpi: number }>;
  mediumDpiImages: Array<{ label: string; dpi: number }>;
  bindingWarning?: string | null;
  exportMeta?: {
    effectiveDpi: number;
    wasCapped: boolean;
    multiplier: number;
  } | null;
}

interface SmartPreviewModalProps {
  open: boolean;
  onClose: () => void;
  onApprove: () => void;
  productName: string;
  category: string;
  previewUrl: string | null;
  rawArtworkUrl?: string | null;
  exportedPages?: MockupPageSlide[];
  shapeMask?: string | null;
  preflight: PreflightReport;
  initialApproved?: boolean;
}

export default function SmartPreviewModal({
  open,
  onClose,
  onApprove,
  productName,
  category,
  previewUrl,
  rawArtworkUrl = null,
  exportedPages = [],
  shapeMask = null,
  preflight,
  initialApproved = false,
}: SmartPreviewModalProps) {
  const [checked, setChecked] = useState(initialApproved);
  const [lowDpiWaived, setLowDpiWaived] = useState(false);
  const [viewTab, setViewTab] = useState<'mockup' | 'flat'>('mockup');
  const [flatImgFailed, setFlatImgFailed] = useState(false);

  const flatProofUrl =
    rawArtworkUrl ||
    exportedPages.find((p) => Boolean(p.rawArtworkUrl))?.rawArtworkUrl ||
    exportedPages.find((p) => p.url && !p.url.includes('-reference-proof-'))?.url ||
    previewUrl;

  const isDiaryCategory = category === 'Diary';
  const [flatBackdrop, setFlatBackdrop] = useState<'dark' | 'light'>(
    isDiaryCategory ? 'dark' : 'light'
  );

  useEffect(() => {
    setFlatImgFailed(false);
  }, [flatProofUrl, open]);

  useEffect(() => {
    if (open) {
      setFlatBackdrop(isDiaryCategory ? 'dark' : 'light');
    }
  }, [open, isDiaryCategory]);

  if (!open) return null;

  const hasExportDpiWarning = Boolean(
    preflight.exportMeta &&
      (preflight.exportMeta.wasCapped || preflight.exportMeta.effectiveDpi < 300)
  );
  const requiresLowDpiWaiver = preflight.lowDpiImages.length > 0;

  const hasBlockersOrWarnings =
    preflight.emptyRequiredFields.length > 0 ||
    preflight.outOfSafeZoneCount > 0 ||
    preflight.lowDpiImages.length > 0 ||
    preflight.mediumDpiImages.length > 0 ||
    Boolean(preflight.bindingWarning) ||
    hasExportDpiWarning;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} Press Proof Review`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
              <Eye className="h-3.5 w-3.5" />
              <span>Smart Preview &amp; Preflight Approval Gate</span>
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
              {productName} — Press Proof Review
            </h2>
            <p className="text-xs text-slate-500">
              Unedited placeholder fields &amp; studio guide lines are automatically
              hidden from this press proof.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close Smart Preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* View Switcher: Realistic Category Mockup vs Flat Proof */}
        <div className="mt-4 flex items-center justify-between">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewTab('mockup')}
              className={`rounded-md px-3 py-1 transition ${
                viewTab === 'mockup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              3D / Product Mockup
            </button>
            <button
              type="button"
              onClick={() => setViewTab('flat')}
              className={`rounded-md px-3 py-1 transition ${
                viewTab === 'flat'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              Flat Clean Proof
            </button>
          </div>
          <span className="text-xs font-medium text-slate-500">{category}</span>
        </div>

        {/* Proof Preview Frame */}
        <div
          className={`mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${
            viewTab === 'flat' ? 'p-2 sm:p-3' : 'p-2'
          }`}
        >
          {viewTab === 'mockup' ? (
            <ProductMockupFrame
              category={category}
              imageUrl={previewUrl || flatProofUrl}
              alt={`${productName} Smart Proof`}
              exportedPages={exportedPages.map((pg) => ({
                ...pg,
                url: pg.url || pg.referenceProofUrl || pg.rawArtworkUrl || flatProofUrl || '',
              }))}
              shapeMask={shapeMask}
              isAlreadyMergedProof={Boolean(
                previewUrl?.includes('-reference-proof-') ||
                  exportedPages.some((p) => Boolean(p.referenceProofUrl)) ||
                  category === 'Carry Bag' ||
                  category === 'Diary'
              )}
              size="lg"
            />
          ) : (
            <div className="flex min-h-[260px] w-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-b from-slate-50 to-slate-100/80 p-3 sm:p-4">
              {flatProofUrl && !flatImgFailed ? (
                <>
                  <div
                    className={`flex max-h-[380px] w-full items-center justify-center overflow-hidden rounded-lg p-4 shadow-sm ring-1 transition-colors ${
                      flatBackdrop === 'dark'
                        ? 'bg-slate-800 ring-slate-700'
                        : 'bg-white ring-slate-200/80'
                    }`}
                  >
                    <img
                      src={flatProofUrl}
                      alt={`${productName} Flat Clean Proof`}
                      onError={() => setFlatImgFailed(true)}
                      className="block max-h-[348px] w-auto max-w-full object-contain"
                    />
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
                    <span>
                      {isDiaryCategory
                        ? 'Raw transparent imprint artwork — dark backdrop shown for legibility of light/white ink.'
                        : 'Clean flat print artwork with guides and die-lines removed.'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFlatBackdrop((prev) => (prev === 'dark' ? 'light' : 'dark'))
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-600 transition hover:bg-slate-100"
                    >
                      {flatBackdrop === 'dark' ? 'Light backdrop' : 'Dark backdrop'}
                    </button>
                  </div>
                </>
              ) : previewUrl && flatImgFailed && flatProofUrl !== previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${productName} Proof`}
                  className="block max-h-[380px] w-auto max-w-full rounded-lg bg-white object-contain shadow-sm ring-1 ring-slate-200/80"
                />
              ) : (
                <div className="px-4 py-8 text-center text-xs font-medium text-slate-500">
                  Preview image is still loading or unavailable. Close and click Next again to regenerate.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Preflight Diagnostic Checklist */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            <span>Automated Preflight Diagnostics</span>
          </div>

          {!hasBlockersOrWarnings ? (
            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                All preflight checks passed! Required text, safety margins, and
                image DPI look press-ready.
              </span>
            </div>
          ) : (
            <ul className="mt-2.5 space-y-2 text-xs">
              {preflight.emptyRequiredFields.length > 0 && (
                <li className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Empty required fields:{' '}
                    <strong>{preflight.emptyRequiredFields.join(', ')}</strong>
                  </span>
                </li>
              )}
              {preflight.outOfSafeZoneCount > 0 && (
                <li className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {preflight.outOfSafeZoneCount} element(s) extend outside the
                    Green Dashed Safety Area (may get trimmed if text/logos sit near
                    the cut line).
                  </span>
                </li>
              )}
              {preflight.lowDpiImages.map((img, i) => (
                <li
                  key={`low-${i}`}
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-800"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>
                    Low Resolution ({img.dpi} DPI — Blurry Print Risk):{' '}
                    {img.label}. Upload a higher-resolution asset or scale down.
                  </span>
                </li>
              ))}
              {preflight.mediumDpiImages.map((img, i) => (
                <li
                  key={`med-${i}`}
                  className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-900"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Medium Quality ({img.dpi} DPI): {img.label} (300+ DPI
                    recommended for sharp press results).
                  </span>
                </li>
              ))}
              {hasExportDpiWarning && preflight.exportMeta && (
                <li className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {preflight.exportMeta.wasCapped
                      ? `Export capped to browser memory limit: effective resolution is ${preflight.exportMeta.effectiveDpi} DPI (${preflight.exportMeta.multiplier}×).`
                      : `Effective export resolution is ${preflight.exportMeta.effectiveDpi} DPI (${preflight.exportMeta.multiplier}×) — below 300 DPI press target.`}
                  </span>
                </li>
              )}
              {preflight.bindingWarning && (
                <li className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{preflight.bindingWarning}</span>
                </li>
              )}
            </ul>
          )}
        </div>

        {/* Non-blocking sRGB-to-CMYK Color Shift Notice (AUDIT-04) */}
        <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-600">
          Colors are exported in sRGB; slight darkening may occur when converted to CMYK on press.
        </p>

        {/* Mandatory Approval Gate Checkbox */}
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs font-semibold text-slate-800">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          <span>I have reviewed spelling, layout &amp; artwork</span>
        </label>

        {requiresLowDpiWaiver && (
          <label className="mt-2.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-xs font-semibold text-red-900">
            <input
              type="checkbox"
              checked={lowDpiWaived}
              onChange={(e) => setLowDpiWaived(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-red-300 text-red-600"
            />
            <span>
              I acknowledge the low-resolution (&lt; 150 DPI) warning and accept
              the risk of blurry output on press.
            </span>
          </label>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Back to Edit
          </button>
          <button
            type="button"
            disabled={!checked || (requiresLowDpiWaiver && !lowDpiWaived)}
            onClick={onApprove}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Approve Proof &amp; Choose Options</span>
          </button>
        </div>
      </div>
    </div>
  );
}
