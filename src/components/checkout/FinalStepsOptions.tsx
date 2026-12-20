'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import ProductMockupFrame, {
  type MockupPageSlide,
} from '@/components/ProductMockupFrame';
import { phone, pressName, logoUrl } from '@/config/branding';
import { calculatePricing, formatINR } from '@/lib/pricing';
import type { ProductVariant, QuantitySlab } from '@/types/database';

export interface FinalStepsOptionsProps {
  open: boolean;
  productName: string;
  productCategory: string;
  baseUnitPrice: number;
  variants: ProductVariant[];
  sortedSlabs: QuantitySlab[];
  selectedVariantId: string;
  quantity: number;
  workId: string;
  previewUrl: string | null;
  exportedPages?: MockupPageSlide[];
  shapeMask?: string | null;
  isAlreadyMergedProof?: boolean;
  isSubmitting?: boolean;
  onVariantChange: (variantId: string) => void;
  onQuantityChange: (quantity: number) => void;
  onEditDesign: (params: {
    workId: string;
    variantId: string;
    quantity: number;
  }) => void;
  onAddToCart: () => void;
}

interface FinishTraitCopy {
  bestFor: string;
  notFor: string;
  feelsLike: string;
  swatchStyle: React.CSSProperties;
}

function getFinishTraits(finish: string, paperGsm: string): FinishTraitCopy {
  const lower = `${finish} ${paperGsm}`.toLowerCase();

  if (lower.includes('gloss')) {
    return {
      bestFor: 'Vibrant photos, product promos & saturated brand colors',
      notFor: 'Writing with ballpoint pen or glare-free executive cards',
      feelsLike: 'Smooth, light-reflective coated sheen',
      swatchStyle: {
        background:
          'linear-gradient(135deg, #f8fafc 0%, #ffffff 36%, #dbeafe 52%, #e2e8f0 100%)',
      },
    };
  }

  if (lower.includes('velvet') || lower.includes('soft') || lower.includes('suede')) {
    return {
      bestFor: 'Luxury branding, dark solids & executive presentations',
      notFor: 'Frequent wet handling or budget bulk handouts',
      feelsLike: 'Plush, peach-skin laminated smoothness',
      swatchStyle: {
        background:
          'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 48%, #f1f5f9 100%)',
      },
    };
  }

  if (lower.includes('foil') || lower.includes('spot uv') || lower.includes('uv')) {
    return {
      bestFor: 'High-contrast logos, metallic accents & standout covers',
      notFor: 'Full-bleed handwritten fields or ultra-tight turnaround',
      feelsLike: 'Crisp matte base with raised accent shine',
      swatchStyle: {
        background:
          'linear-gradient(135deg, #fef3c7 0%, #fde68a 26%, #f8fafc 58%, #cbd5e1 100%)',
      },
    };
  }

  if (lower.includes('kraft') || lower.includes('uncoated') || lower.includes('textured')) {
    return {
      bestFor: 'Eco-conscious brands, writable surfaces & artisan packaging',
      notFor: 'Ultra-glossy photo blacks or moisture-heavy use',
      feelsLike: 'Organic, fibrous tactile tooth',
      swatchStyle: {
        background:
          'repeating-linear-gradient(45deg, #f5f0e6, #f5f0e6 4px, #ebe3d3 4px, #ebe3d3 8px)',
      },
    };
  }

  // Standard Matte / Default
  return {
    bestFor: 'Readable typography, light backgrounds & balanced everyday print',
    notFor: 'Mirror-gloss photo finishes or metallic sheen',
    feelsLike: 'Smooth, low-glare velvety matte stock',
    swatchStyle: {
      background:
        'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 55%, #e2e8f0 100%)',
    },
  };
}

function getDeliveryEstimate(pincode: string): {
  valid: boolean;
  message: string;
} {
  const digits = pincode.replace(/\D/g, '');
  if (digits.length !== 6) {
    return {
      valid: false,
      message: 'Enter a valid 6-digit Indian pincode to check delivery.',
    };
  }

  const first = Number(digits[0]);
  if (first === 1 || first === 4) {
    return {
      valid: true,
      message: `Express dispatch to ${digits}: Estimated delivery in 3–5 business days.`,
    };
  }
  return {
    valid: true,
    message: `Pan-India courier to ${digits}: Estimated delivery in 4–7 business days.`,
  };
}

export default function FinalStepsOptions({
  open,
  productName,
  productCategory,
  baseUnitPrice,
  variants,
  sortedSlabs,
  selectedVariantId,
  quantity,
  workId,
  previewUrl,
  exportedPages = [],
  shapeMask = null,
  isAlreadyMergedProof = false,
  isSubmitting = false,
  onVariantChange,
  onQuantityChange,
  onEditDesign,
  onAddToCart,
}: FinalStepsOptionsProps) {
  const minSlabQty = sortedSlabs[0]?.qty ?? 1;
  const maxOrderQty = 100000;

  function clampQuantity(value: number): number {
    if (!Number.isFinite(value)) return minSlabQty;
    return Math.min(maxOrderQty, Math.max(minSlabQty, Math.floor(value)));
  }

  const [expandedPreview, setExpandedPreview] = useState(false);
  const [qtyDropdownOpen, setQtyDropdownOpen] = useState(false);
  const [customQtyMode, setCustomQtyMode] = useState(false);
  const [customQtyInput, setCustomQtyInput] = useState(String(quantity));
  const [openSpecsMap, setOpenSpecsMap] = useState<Record<string, boolean>>({});
  const [recommendMatte, setRecommendMatte] = useState(false);
  const [lightPixelPct, setLightPixelPct] = useState<number | null>(null);
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setCustomQtyInput(String(quantity));
  }, [quantity]);

  // Lightweight canvas luminance/ink check recommending Standard Matte when >70% light/white
  useEffect(() => {
    if (!open || !previewUrl) {
      setRecommendMatte(false);
      setLightPixelPct(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (cancelled) return;
      try {
        const sampleW = 64;
        const sampleH = 64;
        const offscreen = document.createElement('canvas');
        offscreen.width = sampleW;
        offscreen.height = sampleH;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, sampleW, sampleH);
        ctx.drawImage(img, 0, 0, sampleW, sampleH);

        const imageData = ctx.getImageData(0, 0, sampleW, sampleH);
        const data = imageData.data;
        let lightCount = 0;
        const totalPixels = sampleW * sampleH;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // Perceived relative luminance (0..255)
          const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (luminance >= 210) {
            lightCount += 1;
          }
        }

        const pct = Math.round((lightCount / totalPixels) * 100);
        if (!cancelled) {
          setLightPixelPct(pct);
          setRecommendMatte(pct > 70);
        }
      } catch {
        // CORS-restricted or tainted canvas fails gracefully without crashing
        if (!cancelled) {
          setLightPixelPct(null);
          setRecommendMatte(false);
        }
      }
    };

    img.onerror = () => {
      if (!cancelled) {
        setLightPixelPct(null);
        setRecommendMatte(false);
      }
    };

    img.src = previewUrl;
    return () => {
      cancelled = true;
    };
  }, [open, previewUrl]);

  const selectedVariant = useMemo(() => {
    return (
      variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null
    );
  }, [variants, selectedVariantId]);

  const safeQuantity = clampQuantity(quantity);

  const currentPricing = useMemo(
    () =>
      calculatePricing({
        baseUnitPrice,
        variant: selectedVariant,
        slabs: sortedSlabs,
        quantity: safeQuantity,
      }),
    [baseUnitPrice, selectedVariant, sortedSlabs, safeQuantity]
  );

  // Recommend Standard Matte variant ID when applicable
  const recommendedMatteVariantId = useMemo(() => {
    if (!recommendMatte) return null;
    const matte = variants.find((v) =>
      `${v.finish} ${v.paper_gsm}`.toLowerCase().includes('matte')
    );
    return matte?.id ?? null;
  }, [recommendMatte, variants]);

  if (!open) return null;

  const telHref = `tel:${phone.replace(/[^\d+]/g, '')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Final Steps and Product Options"
      className="fixed inset-0 z-50 flex flex-col bg-[#FAF9F6] text-slate-900"
    >
      {/* Distraction-free Header (No search, hamburger, or cart leaks) */}
      <header className="shrink-0 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={pressName}
                className="h-8 w-8 shrink-0 rounded-lg object-contain"
              />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 text-white">
                <Layers className="h-4 w-4" />
              </span>
            )}
            <span className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-[#090D16]">
              {pressName}
            </span>
            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden truncate text-xs font-semibold text-slate-500 sm:inline">
              Final Steps &middot; Product Options
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              onEditDesign({
                workId,
                variantId: selectedVariant?.id ?? selectedVariantId,
                quantity: safeQuantity,
              })
            }
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit design</span>
          </button>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 overflow-y-auto pb-44 sm:pb-36">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Centered Approved Thumbnail */}
            <section className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Proof Approved
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedPreview(true)}
                    aria-label="Expand approved design preview"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="sr-only sm:not-sr-only">Expand</span>
                  </button>
                </div>

                <div className="flex min-h-[210px] items-center justify-center rounded-xl border border-slate-100 bg-slate-50 p-3">
                  {previewUrl ? (
                    <ProductMockupFrame
                      category={productCategory}
                      imageUrl={previewUrl}
                      alt={`${productName} Approved Proof`}
                      exportedPages={exportedPages}
                      shapeMask={shapeMask}
                      isAlreadyMergedProof={isAlreadyMergedProof}
                      size="lg"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <Layers className="h-10 w-10" />
                      <span className="text-xs font-medium">Approved Artwork</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900">
                      {productName}
                    </h2>
                    <p className="truncate text-xs text-slate-500">
                      Guides &amp; unedited placeholders stripped
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onEditDesign({
                        workId,
                        variantId: selectedVariant?.id ?? selectedVariantId,
                        quantity: safeQuantity,
                      })
                    }
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md text-xs font-bold text-sky-600 transition hover:text-sky-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit design</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Right Column: Quantity Dropdown + Stock Radio Cards */}
            <section className="space-y-6 lg:col-span-7">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  Choose quantity &amp; paper stock
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Lock in your final print options before adding to your cart.
                </p>
              </div>

              {/* Inline-Priced Quantity Dropdown (G3-1 Clamping Intact) */}
              <div className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Quantity
                  </label>
                  {currentPricing.appliedSlab.discount_pct > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                      <Sparkles className="h-3 w-3" />
                      {currentPricing.appliedSlab.discount_pct}% Bulk Savings
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  aria-expanded={qtyDropdownOpen}
                  aria-haspopup="listbox"
                  onClick={() => setQtyDropdownOpen((prev) => !prev)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-left text-sm font-bold text-slate-900 transition hover:border-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <span className="tabular-nums">
                    {safeQuantity} &mdash; {formatINR(currentPricing.totalAmount)}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                      qtyDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {qtyDropdownOpen && (
                  <div
                    role="listbox"
                    aria-label="Quantity options with live totals"
                    className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
                  >
                    <div className="divide-y divide-slate-100">
                      {sortedSlabs.map((slab) => {
                        const slabQty = slab.qty ?? minSlabQty;
                        const slabPricing = calculatePricing({
                          baseUnitPrice,
                          variant: selectedVariant,
                          slabs: sortedSlabs,
                          quantity: slabQty,
                        });
                        const isSelected = safeQuantity === slabQty;
                        return (
                          <button
                            key={slabQty}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              onQuantityChange(clampQuantity(slabQty));
                              setCustomQtyMode(false);
                              setQtyDropdownOpen(false);
                            }}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition hover:bg-sky-50/70 ${
                              isSelected ? 'bg-[#EBF6FC] font-bold text-slate-900' : 'text-slate-700'
                            }`}
                          >
                            <span className="flex items-center gap-2 tabular-nums">
                              <span>{slabQty} units</span>
                              {slab.discount_pct > 0 && (
                                <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  -{slab.discount_pct}%
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 whitespace-nowrap text-right tabular-nums">
                              <span className="font-bold text-slate-900">
                                {formatINR(slabPricing.totalAmount)}
                              </span>
                              <span className="ml-1.5 text-xs text-slate-500">
                                ({formatINR(slabPricing.unitRate)}/ea)
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-slate-200 bg-slate-50 p-3">
                      {!customQtyMode ? (
                        <button
                          type="button"
                          onClick={() => setCustomQtyMode(true)}
                          className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          Enter custom quantity ({minSlabQty}&ndash;
                          {maxOrderQty.toLocaleString('en-IN')})
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            aria-label="Custom order quantity"
                            value={customQtyInput}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, '');
                              setCustomQtyInput(digits);
                              if (digits !== '') {
                                const parsed = parseInt(digits, 10);
                                if (Number.isFinite(parsed)) {
                                  onQuantityChange(clampQuantity(parsed));
                                }
                              }
                            }}
                            onBlur={() => {
                              const parsed = parseInt(customQtyInput, 10);
                              const clamped = clampQuantity(
                                Number.isFinite(parsed) ? parsed : minSlabQty
                              );
                              setCustomQtyInput(String(clamped));
                              onQuantityChange(clamped);
                            }}
                            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus-visible:border-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const parsed = parseInt(customQtyInput, 10);
                              const clamped = clampQuantity(
                                Number.isFinite(parsed) ? parsed : minSlabQty
                              );
                              setCustomQtyInput(String(clamped));
                              onQuantityChange(clamped);
                              setQtyDropdownOpen(false);
                            }}
                            className="min-h-[44px] shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <p className="mt-2 text-xs tabular-nums text-slate-500">
                  Min {minSlabQty} &middot; Max {maxOrderQty.toLocaleString('en-IN')} units
                  &middot; Total includes 18% GST
                </p>
              </div>

              {/* Paper / Finish Radio Cards */}
              {variants.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Paper Stock &amp; Finish
                    </h2>
                    {recommendMatte && lightPixelPct !== null && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-[#EBF6FC] px-2.5 py-1 text-[11px] font-bold text-sky-900">
                        <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                        Standard Matte recommended ({lightPixelPct}% light artwork)
                      </span>
                    )}
                  </div>

                  <div role="radiogroup" aria-label="Paper stock and finish options" className="space-y-3">
                    {variants.map((variant) => {
                      const isSelected = selectedVariant?.id === variant.id;
                      const isRecommended =
                        recommendedMatteVariantId === variant.id;
                      const traits = getFinishTraits(
                        variant.finish,
                        variant.paper_gsm
                      );
                      const variantPricing = calculatePricing({
                        baseUnitPrice,
                        variant,
                        slabs: sortedSlabs,
                        quantity: safeQuantity,
                      });
                      const delta = Number(
                        (
                          variantPricing.totalAmount -
                          currentPricing.totalAmount
                        ).toFixed(2)
                      );
                      const specsOpen = Boolean(openSpecsMap[variant.id]);

                      return (
                        <div
                          key={variant.id}
                          onClick={() => onVariantChange(variant.id)}
                          role="radio"
                          aria-checked={isSelected}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onVariantChange(variant.id);
                            }
                          }}
                          className={`cursor-pointer rounded-2xl border p-4 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 ${
                            isSelected
                              ? 'border-sky-600 bg-[#EBF6FC] shadow-sm ring-1 ring-sky-600'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            {/* Angled Texture Swatch */}
                            <div
                              aria-hidden="true"
                              className="mt-0.5 h-14 w-14 shrink-0 -rotate-3 rounded-lg border border-slate-300/90 shadow-[2px_4px_10px_rgba(15,23,42,0.12)]"
                              style={traits.swatchStyle}
                            />

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-extrabold text-slate-900">
                                      {variant.finish}
                                    </span>
                                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-700">
                                      {variant.paper_gsm}
                                    </span>
                                    {isRecommended && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                        Recommended
                                      </span>
                                    )}
                                  </div>
                                  {variant.dimensions && (
                                    <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                                      {variant.dimensions}
                                    </p>
                                  )}
                                </div>

                                <div className="shrink-0 whitespace-nowrap text-right text-xs font-bold tabular-nums">
                                  {isSelected ? (
                                    <span className="text-sky-700">Selected</span>
                                  ) : delta === 0 ? (
                                    <span className="text-slate-600">
                                      {formatINR(0)}
                                    </span>
                                  ) : (
                                    <span
                                      className={
                                        delta > 0
                                          ? 'text-slate-800'
                                          : 'text-emerald-700'
                                      }
                                    >
                                      {delta > 0 ? '+' : ''}
                                      {formatINR(delta)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Collapsible Specs & fit toggle on mobile, always visible on sm+ */}
                              <div className="mt-2.5 sm:hidden">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenSpecsMap((prev) => ({
                                      ...prev,
                                      [variant.id]: !prev[variant.id],
                                    }));
                                  }}
                                  aria-expanded={specsOpen}
                                  className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-sky-700"
                                >
                                  <span>Specs &amp; fit</span>
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 transition-transform ${
                                      specsOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              </div>

                              <ul
                                className={`mt-2 space-y-1 text-xs text-slate-600 ${
                                  specsOpen ? 'block' : 'hidden sm:block'
                                }`}
                              >
                                <li>
                                  <strong className="text-slate-800">Best for:</strong>{' '}
                                  {traits.bestFor}
                                </li>
                                <li>
                                  <strong className="text-slate-800">Not for:</strong>{' '}
                                  {traits.notFor}
                                </li>
                                <li>
                                  <strong className="text-slate-800">Feels like:</strong>{' '}
                                  {traits.feelsLike}
                                </li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Sticky Bottom Cart-Handoff Footer */}
      <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_rgba(9,13,22,0.08)] backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 py-3 sm:px-6 sm:py-4">
          <div className="grid gap-3 md:grid-cols-12 md:items-center">
            {/* Price & Pincode Estimator */}
            <div className="space-y-2 md:col-span-7">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="text-2xl font-extrabold tabular-nums text-slate-900">
                  {formatINR(currentPricing.totalAmount)}
                </span>
                <span className="text-xs font-medium tabular-nums text-slate-500">
                  {formatINR(currentPricing.unitRate)} each / {safeQuantity} units
                  &middot; incl. 18% GST
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setPincode(digits);
                      if (digits.length === 0) setPincodeResult(null);
                    }}
                    placeholder="Delivery pincode"
                    aria-label="Enter delivery pincode"
                    className="h-9 w-36 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold tabular-nums text-slate-900 focus-visible:border-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setPincodeResult(getDeliveryEstimate(pincode))}
                    className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Check
                  </button>
                </div>
                {pincodeResult && (
                  <span
                    className={`text-[11px] font-semibold ${
                      pincodeResult.valid ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {pincodeResult.message}
                  </span>
                )}
              </div>
            </div>

            {/* CTA, Payment Badges & Phone Support */}
            <div className="space-y-2 md:col-span-5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onAddToCart}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                    <span>Adding to Cart...</span>
                  </>
                ) : (
                  <span>Add to Cart</span>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                    <CreditCard className="h-3 w-3" />
                    UPI &middot; Cards &middot; NetBanking
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    GST Invoice
                  </span>
                </div>
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1 font-bold tabular-nums text-sky-700 hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  <span>{phone}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Expandable Full-Size Preview Lightbox */}
      {expandedPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded approved proof preview"
          onClick={() => setExpandedPreview(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {productName} &mdash; Approved Proof
                </h3>
                <p className="text-xs text-slate-500">
                  Studio guides &amp; unedited placeholders removed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpandedPreview(false)}
                aria-label="Collapse preview"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex min-h-[300px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
              {previewUrl && (
                <ProductMockupFrame
                  category={productCategory}
                  imageUrl={previewUrl}
                  alt={`${productName} Expanded Approved Proof`}
                  exportedPages={exportedPages}
                  shapeMask={shapeMask}
                  isAlreadyMergedProof={isAlreadyMergedProof}
                  size="lg"
                />
              )}
            </div>
            <button
              type="button"
              onClick={() => setExpandedPreview(false)}
              className="absolute right-3 top-3 hidden rounded-full p-1 text-slate-400 hover:text-slate-700"
              aria-label="Close expanded preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
