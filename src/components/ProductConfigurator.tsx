'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  Layers,
  Loader2,
  Palette,
  Ruler,
  ShieldCheck,
  Sparkles,
  Truck,
  UploadCloud,
} from 'lucide-react';
import {
  calculatePricing,
  formatINR,
  sortQuantitySlabs,
} from '@/lib/pricing';
import {
  checkCatalogueBindingRule,
  checkStickerShapeMaterialCompatibility,
  checkVariantCompatibility,
} from '@/config/compatibilityMatrix';
import {
  DIE_CUT_SHAPES,
  inferBrochureFoldFromText,
  inferBrochureSizeFromText,
  inferInitialDieCutShape,
  isBrochureSizeCompatible,
  type BrochureFoldType,
  type BrochureSizeOption,
  type DieCutShapeType,
} from '@/config/studioPresets';
import type { ProductVariant, ProductWithVariants } from '@/types/database';

const BROCHURE_FOLDS: { value: BrochureFoldType; label: string; lines: string }[] = [
  { value: 'bi-fold', label: 'Bi-Fold', lines: '1 center fold (4 panels)' },
  { value: 'tri-fold', label: 'Tri-Fold', lines: '2 folds (6 panels)' },
  { value: 'z-fold', label: 'Z-Fold', lines: '2 accordion folds (6 panels)' },
];

const BROCHURE_SIZES: { value: BrochureSizeOption; label: string; dims: string }[] = [
  { value: 'DL', label: 'DL', dims: 'A4 Flat → DL Folded (297 × 210 mm)' },
  { value: 'A6', label: 'A6', dims: '315 × 148.5 mm Flat → A6 Folded' },
  { value: 'A5', label: 'A5', dims: 'A4 Flat → A5 Folded (210 × 148 mm)' },
];

export interface ActivePdpSpecs {
  variantId: string;
  quantity: number;
  unitRate: number;
  totalAmount: number;
  sizeTag: string | null;
  foldTag: string | null;
  shapeTag: string | null;
  materialTag: string | null;
  brochureFold: BrochureFoldType;
  brochureSize: BrochureSizeOption;
  dieCutShape: DieCutShapeType;
  isReady: boolean;
}

interface ProductConfiguratorProps {
  product: ProductWithVariants;
  onActiveSpecsChange?: (specs: ActivePdpSpecs) => void;
}

export default function ProductConfigurator({
  product,
  onActiveSpecsChange,
}: ProductConfiguratorProps) {
  const router = useRouter();
  const [navigatingMode, setNavigatingMode] = useState<'studio' | 'upload' | null>(null);

  const availableVariants = useMemo(() => {
    const active = (product.product_variants ?? []).filter((v) => v.is_available);
    return active.length > 0 ? active : product.product_variants ?? [];
  }, [product.product_variants]);

  const sortedSlabs = useMemo(
    () => sortQuantitySlabs(product.quantity_slabs),
    [product.quantity_slabs]
  );

  const minSlabQty = sortedSlabs[0]?.qty ?? 1;
  const maxOrderQty = 100000;

  function clampQuantity(value: number): number {
    if (!Number.isFinite(value)) return minSlabQty;
    return Math.min(maxOrderQty, Math.max(minSlabQty, Math.floor(value)));
  }

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    availableVariants[0]?.id ?? ''
  );
  const [showExactSpecsMobile, setShowExactSpecsMobile] = useState(false);
  const [gsm, setGsm] = useState<string>(availableVariants[0]?.paper_gsm ?? '');
  const [surfaceFinish, setSurfaceFinish] = useState<string>(
    availableVariants[0]?.finish ?? ''
  );
  const [gsmFallbackNotice, setGsmFallbackNotice] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(minSlabQty);
  const [qtyInput, setQtyInput] = useState<string>(String(minSlabQty));

  const isBrochure = product.category === 'Brochure';
  const isStickers = product.category === 'Stickers and Labels';
  const isCatalogue = product.category === 'Catalogue';

  const [brochureFold, setBrochureFold] = useState<BrochureFoldType>(() => {
    const first = availableVariants[0];
    if (!first) return 'bi-fold';
    const text = `${first.finish} ${first.paper_gsm} ${first.dimensions ?? ''}`;
    return inferBrochureFoldFromText(text);
  });
  const [brochureSize, setBrochureSize] = useState<BrochureSizeOption>(() => {
    const first = availableVariants[0];
    const inferred = inferBrochureSizeFromText(first?.dimensions);
    const fold = first
      ? inferBrochureFoldFromText(`${first.finish} ${first.paper_gsm} ${first.dimensions ?? ''}`)
      : 'bi-fold';
    return isBrochureSizeCompatible(fold, inferred) ? inferred : 'DL';
  });
  const [dieCutShape, setDieCutShape] = useState<DieCutShapeType>(() =>
    inferInitialDieCutShape({
      category: product.category,
      productSlug: product.slug,
      productName: product.name,
      variantDimensions: availableVariants[0]?.dimensions ?? null,
    })
  );
  const [cataloguePageCount, setCataloguePageCount] = useState<number>(8);

  const selectedVariant: ProductVariant | null = useMemo(() => {
    return (
      availableVariants.find((v) => v.id === selectedVariantId) ??
      availableVariants[0] ??
      null
    );
  }, [availableVariants, selectedVariantId]);

  const uniquePaperGsms = useMemo(() => {
    return Array.from(new Set(availableVariants.map((v) => v.paper_gsm)));
  }, [availableVariants]);

  const uniqueFinishes = useMemo(() => {
    return Array.from(new Set(availableVariants.map((v) => v.finish)));
  }, [availableVariants]);

  function parseGsmNumber(label: string): number {
    const match = label.match(/\d+(\.\d+)?/);
    return match ? parseFloat(match[0]) : NaN;
  }

  function findNearestGsmVariant(
    candidates: ProductVariant[],
    targetGsm: string
  ): ProductVariant | null {
    if (candidates.length === 0) return null;
    const targetNum = parseGsmNumber(targetGsm);
    if (!Number.isFinite(targetNum)) return candidates[0];
    return candidates.reduce((best, candidate) => {
      const bestDiff = Math.abs(parseGsmNumber(best.paper_gsm) - targetNum);
      const candDiff = Math.abs(parseGsmNumber(candidate.paper_gsm) - targetNum);
      if (!Number.isFinite(bestDiff)) return candidate;
      if (!Number.isFinite(candDiff)) return best;
      return candDiff < bestDiff ? candidate : best;
    });
  }

  function handleSelectPaperGsm(nextGsm: string) {
    setGsm(nextGsm);
    setGsmFallbackNotice(null);

    const exactMatch = availableVariants.find(
      (v) => v.paper_gsm === nextGsm && v.finish === surfaceFinish
    );
    const fallbackMatch = availableVariants.find((v) => v.paper_gsm === nextGsm);
    const next = exactMatch ?? fallbackMatch;
    if (next) {
      setSelectedVariantId(next.id);
      if (!exactMatch) {
        setSurfaceFinish(next.finish);
      }
    }
  }

  function handleSelectFinish(nextFinish: string) {
    setSurfaceFinish(nextFinish);

    const exactMatch = availableVariants.find(
      (v) => v.finish === nextFinish && v.paper_gsm === gsm
    );
    if (exactMatch) {
      setSelectedVariantId(exactMatch.id);
      setGsmFallbackNotice(null);
      return;
    }

    const candidates = availableVariants.filter((v) => v.finish === nextFinish);
    const nearest = findNearestGsmVariant(candidates, gsm);
    if (nearest) {
      const prevGsm = gsm;
      setSelectedVariantId(nearest.id);
      setGsm(nearest.paper_gsm);
      if (prevGsm && prevGsm !== nearest.paper_gsm) {
        setGsmFallbackNotice(
          `Switched stock from ${prevGsm} to ${nearest.paper_gsm} for ${nextFinish}.`
        );
      }
    }
  }

  function handleSelectQuantityPreset(nextQty: number) {
    const clamped = clampQuantity(nextQty);
    setQuantity(clamped);
    setQtyInput(String(clamped));
  }

  function handleCustomQtyChange(rawValue: string) {
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (digitsOnly === '') {
      setQtyInput('');
      setQuantity(minSlabQty);
      return;
    }
    const parsed = parseInt(digitsOnly, 10);
    if (!Number.isFinite(parsed)) {
      setQtyInput('');
      setQuantity(minSlabQty);
      return;
    }
    if (parsed > maxOrderQty) {
      setQtyInput(String(maxOrderQty));
      setQuantity(maxOrderQty);
      return;
    }
    setQtyInput(digitsOnly);
    setQuantity(parsed);
  }

  function handleCustomQtyBlur() {
    const parsed = parseInt(qtyInput, 10);
    const clamped = clampQuantity(Number.isFinite(parsed) ? parsed : minSlabQty);
    setQuantity(clamped);
    setQtyInput(String(clamped));
  }

  function handleSelectBrochureFold(nextFold: BrochureFoldType) {
    setBrochureFold(nextFold);
    if (!isBrochureSizeCompatible(nextFold, brochureSize)) {
      setBrochureSize('DL');
    }
    if (selectedVariant) {
      const currentVarText = `${selectedVariant.dimensions ?? ''} ${selectedVariant.paper_gsm} ${selectedVariant.finish}`;
      if (!isBrochureSizeCompatible(nextFold, currentVarText)) {
        const compatibleVariant = availableVariants.find((v) =>
          isBrochureSizeCompatible(
            nextFold,
            `${v.dimensions ?? ''} ${v.paper_gsm} ${v.finish}`
          )
        );
        if (compatibleVariant) {
          setSelectedVariantId(compatibleVariant.id);
        }
      }
    }
  }

  function handleSelectBrochureSize(nextSize: BrochureSizeOption) {
    if (!isBrochureSizeCompatible(brochureFold, nextSize)) return;
    setBrochureSize(nextSize);
    const matchingVariant = availableVariants.find((v) =>
      `${v.dimensions ?? ''} ${v.finish} ${v.paper_gsm}`
        .toLowerCase()
        .includes(nextSize.toLowerCase())
    );
    if (matchingVariant) {
      setSelectedVariantId(matchingVariant.id);
    }
  }

  const parsedInputQty = parseInt(qtyInput, 10);
  const safeQuantity = clampQuantity(
    qtyInput !== '' && Number.isFinite(parsedInputQty)
      ? parsedInputQty
      : minSlabQty
  );

  const pricing = useMemo(
    () =>
      calculatePricing({
        baseUnitPrice: Number(product.base_unit_price),
        variant: selectedVariant,
        slabs: sortedSlabs,
        quantity: safeQuantity,
      }),
    [product.base_unit_price, selectedVariant, sortedSlabs, safeQuantity]
  );

  const brochureParams = isBrochure
    ? `&fold=${encodeURIComponent(brochureFold)}&brochureSize=${encodeURIComponent(brochureSize)}`
    : isStickers && dieCutShape !== 'none'
    ? `&shape=${encodeURIComponent(dieCutShape)}`
    : '';

  useEffect(() => {
    onActiveSpecsChange?.({
      variantId: selectedVariant?.id ?? '',
      quantity: pricing.quantity,
      unitRate: pricing.unitRate,
      totalAmount: pricing.totalAmount,
      sizeTag: isBrochure ? brochureSize : selectedVariant?.dimensions ?? null,
      foldTag: isBrochure ? brochureFold : null,
      shapeTag: isStickers ? dieCutShape : null,
      materialTag: gsm || selectedVariant?.paper_gsm || null,
      brochureFold,
      brochureSize,
      dieCutShape,
      isReady: availableVariants.length === 0 || Boolean(selectedVariant),
    });
  }, [
    availableVariants.length,
    brochureFold,
    brochureSize,
    dieCutShape,
    gsm,
    isBrochure,
    isStickers,
    onActiveSpecsChange,
    pricing.quantity,
    pricing.totalAmount,
    pricing.unitRate,
    selectedVariant,
  ]);

  const bestValueSlabQty = useMemo(() => {
    const withDiscount = sortedSlabs.filter((s) => s.discount_pct > 0);
    if (withDiscount.length === 0) return null;
    return withDiscount.reduce((best, s) =>
      s.discount_pct >= best.discount_pct ? s : best
    ).qty;
  }, [sortedSlabs]);

  const hasVariants = availableVariants.length > 0;
  let stepCounter = 0;
  const nextStep = () => {
    stepCounter += 1;
    return stepCounter;
  };
  const gsmStepNum = hasVariants ? nextStep() : 0;
  const finishStepNum = hasVariants ? nextStep() : 0;
  const exactSpecStepNum = hasVariants ? nextStep() : 0;
  const brochureStepNum = isBrochure ? nextStep() : 0;
  const stickerStepNum = isStickers ? nextStep() : 0;
  const catalogueStepNum = isCatalogue ? nextStep() : 0;
  const qtyStepNum = nextStep();

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(9,13,22,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold tracking-tight text-[#090D16]">
            Configure Specifications &amp; Bulk Quantity
          </h2>
          <p className="text-xs text-slate-600">
            Live variant pricing, slab discounts, and 18% GST calculation.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/70">
          <Truck className="h-3.5 w-3.5" />
          All India Delivery
        </span>
      </div>

      {/* Paper GSM Selector */}
      {availableVariants.length > 0 && (
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {gsmStepNum}. Material / Paper GSM
              </label>
              <span className="text-xs font-medium text-slate-500">
                {gsm || selectedVariant?.paper_gsm}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {uniquePaperGsms.map((gsmOption) => {
                const isSelected = gsm === gsmOption;
                return (
                  <button
                    key={gsmOption}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPaperGsm(gsmOption)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/40 text-blue-700 shadow-[0_4px_14px_-6px_rgba(29,78,216,0.28)] ring-2 ring-blue-700'
                        : 'border-slate-200/90 bg-[#FAF9F6] text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                    <span>{gsmOption}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Finish Selector */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {finishStepNum}. Surface Finish
              </label>
              <span className="text-xs font-medium text-slate-500">
                {surfaceFinish || selectedVariant?.finish}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {uniqueFinishes.map((finish) => {
                const isSelected = surfaceFinish === finish;
                return (
                  <button
                    key={finish}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectFinish(finish)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/40 text-blue-700 shadow-[0_4px_14px_-6px_rgba(29,78,216,0.28)] ring-2 ring-blue-700'
                        : 'border-slate-200/90 bg-[#FAF9F6] text-slate-700 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                    <span>{finish}</span>
                  </button>
                );
              })}
            </div>
            {gsmFallbackNotice && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-xs font-medium text-amber-800"
              >
                {gsmFallbackNotice}
              </p>
            )}
          </div>

          {/* Direct Variant Cards with Dimensions & Modifier (collapsed on mobile by default) */}
          <div>
            <button
              type="button"
              onClick={() => setShowExactSpecsMobile((prev) => !prev)}
              aria-expanded={showExactSpecsMobile}
              className="flex min-h-[44px] w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:pointer-events-none sm:min-h-0"
            >
              <span>{exactSpecStepNum}. Exact Specification &amp; Dimensions</span>
              <span className="text-[11px] font-semibold normal-case text-blue-700 sm:hidden">
                {showExactSpecsMobile ? 'Hide details' : 'Show details'}
              </span>
            </button>
            <div
              className={`mt-2.5 gap-2.5 sm:grid sm:grid-cols-2 ${
                showExactSpecsMobile ? 'grid' : 'hidden'
              }`}
            >
              {availableVariants.map((variant) => {
                const isSelected = selectedVariant?.id === variant.id;
                const modifier = Number(variant.price_modifier ?? 0);
                const compatibility = checkVariantCompatibility({
                  category: product.category,
                  variant,
                  brochureFold,
                  dieCutShape,
                });
                const isIncompatibleVariant = !compatibility.compatible;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={isIncompatibleVariant}
                    aria-pressed={isSelected}
                    title={compatibility.reason}
                    onClick={() => {
                      if (isIncompatibleVariant) return;
                      setSelectedVariantId(variant.id);
                      setGsm(variant.paper_gsm);
                      setSurfaceFinish(variant.finish);
                      setGsmFallbackNotice(null);
                    }}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                      isIncompatibleVariant
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-55'
                        : isSelected
                        ? 'border-blue-700 bg-blue-50/40 shadow-[0_4px_14px_-6px_rgba(29,78,216,0.28)] ring-2 ring-blue-700'
                        : 'border-slate-200/90 bg-[#FAF9F6] hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {variant.paper_gsm}
                        </div>
                        <div className="text-xs font-medium text-slate-600">
                          {variant.finish}
                        </div>
                      </div>
                      {isIncompatibleVariant ? (
                        <span className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                          Incompatible
                        </span>
                      ) : (
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                            modifier > 0
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {modifier > 0 ? `+${formatINR(modifier)}/pc` : 'Included'}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs tabular-nums text-slate-500">
                      <Ruler className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {variant.dimensions ||
                          `${product.canvas_width_px} × ${product.canvas_height_px} px`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Selected Variant Custom Specs */}
          {Array.isArray(selectedVariant?.custom_specs) &&
            selectedVariant.custom_specs.filter((s) => s?.key && s?.value).length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Selected Variant Specifications
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedVariant.custom_specs
                    .filter((s) => s?.key && s?.value)
                    .map((spec, idx) => (
                      <span
                        key={`${spec.key}-${idx}`}
                        className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm"
                      >
                        <strong className="text-slate-900">{spec.key}:</strong>{' '}
                        {spec.value}
                      </span>
                    ))}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Brochure Fold & Size Compatibility Guard */}
      {isBrochure && (
        <div className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                {brochureStepNum}. Brochure Fold &amp; Sheet Size
              </label>
              <span className="text-[11px] font-semibold text-blue-700">
                Studio Fold Guides Enabled
              </span>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {BROCHURE_FOLDS.map((foldOpt) => {
                const active = brochureFold === foldOpt.value;
                return (
                  <button
                    key={foldOpt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectBrochureFold(foldOpt.value)}
                    className={`min-h-[44px] rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                      active
                        ? 'border-blue-600 bg-white ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white/80 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">
                      {foldOpt.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {foldOpt.lines}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Brochure Sheet Size
              </label>
              {(brochureFold === 'tri-fold' || brochureFold === 'z-fold') && (
                <span className="text-[11px] font-medium text-amber-700">
                  A5 is Incompatible with Tri-Fold / Z-Fold (select DL or A6)
                </span>
              )}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {BROCHURE_SIZES.map((sizeOpt) => {
                const compatible = isBrochureSizeCompatible(
                  brochureFold,
                  sizeOpt.value
                );
                const active = brochureSize === sizeOpt.value && compatible;
                return (
                  <button
                    key={sizeOpt.value}
                    type="button"
                    disabled={!compatible}
                    aria-pressed={active}
                    onClick={() => handleSelectBrochureSize(sizeOpt.value)}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                      !compatible
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-65'
                        : active
                        ? 'border-blue-600 bg-white text-blue-700 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">{sizeOpt.label}</div>
                      <div className="text-[11px] tabular-nums text-slate-500">
                        {sizeOpt.dims}
                      </div>
                    </div>
                    {!compatible && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                        Incompatible
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Stickers Die-Cut Shape & Material Compatibility Guard */}
      {isStickers && (
        <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {stickerStepNum}. Die-Cut Sticker Shape
            </label>
            <span className="text-[11px] font-medium text-slate-500">
              Auto-filters templates &amp; validates material
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DIE_CUT_SHAPES.filter((s) => s.id !== 'none').map((shapeOpt) => {
              const varText = selectedVariant
                ? `${selectedVariant.paper_gsm} ${selectedVariant.finish} ${selectedVariant.dimensions ?? ''}`
                : '';
              const compat = checkStickerShapeMaterialCompatibility(
                shapeOpt.id,
                varText
              );
              const active = dieCutShape === shapeOpt.id;
              return (
                <button
                  key={shapeOpt.id}
                  type="button"
                  disabled={!compat.compatible}
                  aria-pressed={active}
                  title={compat.reason}
                  onClick={() => setDieCutShape(shapeOpt.id)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                    !compat.compatible
                      ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-65'
                      : active
                      ? 'border-blue-600 bg-white text-blue-700 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">{shapeOpt.label}</div>
                    <div className="text-[11px] text-slate-500">
                      {shapeOpt.description}
                    </div>
                  </div>
                  {!compat.compatible && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                      Incompatible
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Catalogue Binding Minimum Page Rule */}
      {isCatalogue && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="catalogue-page-count"
              className="text-xs font-bold uppercase tracking-wider text-slate-700"
            >
              {catalogueStepNum}. Catalogue Page Count &amp; Binding Check
            </label>
            <select
              id="catalogue-page-count"
              value={cataloguePageCount}
              onChange={(e) => setCataloguePageCount(parseInt(e.target.value, 10))}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-slate-900 focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              {[8, 12, 16, 20, 24, 32].map((cnt) => (
                <option key={cnt} value={cnt}>
                  {cnt} Pages
                </option>
              ))}
            </select>
          </div>
          {(() => {
            const varText = selectedVariant
              ? `${selectedVariant.paper_gsm} ${selectedVariant.finish} ${selectedVariant.dimensions ?? ''}`
              : '';
            const binding = checkCatalogueBindingRule({
              category: product.category,
              variantText: varText,
              pageCount: cataloguePageCount,
            });
            if (binding.valid || !binding.warning) return null;
            return (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{binding.warning}</span>
              </div>
            );
          })()}
        </div>
      )}

      {/* Quantity Slab Buttons */}
      <div className="border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {qtyStepNum}. Bulk Quantity Slab
          </label>
          {pricing.appliedSlab.discount_pct > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
              <Sparkles className="h-3 w-3" />
              {pricing.appliedSlab.discount_pct}% Bulk Discount Active
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {sortedSlabs.map((slab) => {
            const isSelected = quantity === slab.qty;
            const isBestValue = bestValueSlabQty === slab.qty;
            const slabBreakdown = calculatePricing({
              baseUnitPrice: Number(product.base_unit_price),
              variant: selectedVariant,
              slabs: sortedSlabs,
              quantity: slab.qty,
            });

            return (
              <button
                key={slab.qty}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectQuantityPreset(slab.qty)}
                className={`relative flex min-h-[44px] flex-col rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  isSelected
                    ? 'border-blue-700 bg-blue-50/40 shadow-[0_6px_18px_-8px_rgba(29,78,216,0.3)] ring-2 ring-blue-700'
                    : isBestValue
                    ? 'border-amber-300 bg-amber-50/30 hover:border-amber-400'
                    : 'border-slate-200/90 bg-white hover:border-slate-300'
                }`}
              >
                {isBestValue && (
                  <span className="mb-1.5 inline-flex w-fit items-center rounded-full bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white">
                    Best Value
                  </span>
                )}
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-base font-extrabold tabular-nums text-[#090D16]">
                    {slab.qty}
                  </span>
                  {slab.discount_pct > 0 && (
                    <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
                      -{slab.discount_pct}%
                    </span>
                  )}
                </div>
                <span className="mt-1 text-xs font-medium tabular-nums text-slate-600">
                  {formatINR(slabBreakdown.unitRate)} / pc
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label
            htmlFor="custom-qty"
            className="text-xs font-semibold text-slate-600"
          >
            Custom Qty:
          </label>
          <input
            id="custom-qty"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={qtyInput}
            onChange={(e) => handleCustomQtyChange(e.target.value)}
            onBlur={handleCustomQtyBlur}
            className="min-h-[44px] w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold tabular-nums text-slate-900 focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          />
          <span className="text-xs tabular-nums text-slate-500">
            Min {minSlabQty} &middot; Max {maxOrderQty.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Live Price Breakdown */}
      <div
        aria-live="polite"
        className="rounded-2xl border border-slate-200/90 bg-[#FAF9F6] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
          <span className="min-w-0">Base Unit Price</span>
          <span className="shrink-0 whitespace-nowrap font-medium tabular-nums text-slate-900">
            {formatINR(pricing.baseUnitPrice)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3 text-sm text-slate-600">
          <span className="min-w-0">
            Variant Modifier ({selectedVariant?.paper_gsm ?? 'Standard'} /{' '}
            {selectedVariant?.finish ?? 'Default'})
          </span>
          <span className="shrink-0 whitespace-nowrap font-medium tabular-nums text-slate-900">
            {pricing.variantModifier >= 0 ? '+' : ''}
            {formatINR(pricing.variantModifier)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3 text-sm text-slate-600">
          <span className="min-w-0">
            Net Rate ({pricing.appliedSlab.discount_pct}% Slab Off)
          </span>
          <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-emerald-700">
            {formatINR(pricing.unitRate)} / unit
          </span>
        </div>

        <div className="my-3 border-t border-slate-200" />

        <div className="flex items-center justify-between gap-3 text-sm text-slate-700">
          <span className="min-w-0 tabular-nums">
            Subtotal ({pricing.quantity} &times; {formatINR(pricing.unitRate)})
          </span>
          <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900">
            {formatINR(pricing.subtotal)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3 text-sm text-slate-700">
          <span className="min-w-0">GST (18%)</span>
          <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900">
            {formatINR(pricing.gstAmount)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Payable (Incl. GST)
            </div>
            <div className="text-2xl font-extrabold tabular-nums text-slate-900">
              {formatINR(pricing.totalAmount)}
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>GST Invoice Ready</span>
          </div>
        </div>
      </div>

      {/* Studio & Direct Upload CTAs */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={navigatingMode !== null}
            onClick={() => {
              const parsed = parseInt(qtyInput, 10);
              const clamped = clampQuantity(
                Number.isFinite(parsed) ? parsed : minSlabQty
              );
              setQuantity(clamped);
              setQtyInput(String(clamped));
              setNavigatingMode('studio');
              const targetUrl = selectedVariant
                ? `/studio/${product.slug}?variantId=${encodeURIComponent(
                    selectedVariant.id
                  )}&qty=${clamped}${brochureParams}`
                : `/studio/${product.slug}?qty=${clamped}${brochureParams}`;
              router.push(targetUrl);
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(29,78,216,0.5)] transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {navigatingMode === 'studio' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                <span>Opening Studio...</span>
              </>
            ) : (
              <>
                <Palette className="h-4 w-4" />
                <span>Customize in 2D Studio</span>
              </>
            )}
          </button>
          <p className="text-center text-xs text-slate-500">
            New design? Use 2D Studio
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={navigatingMode !== null}
            onClick={() => {
              const parsed = parseInt(qtyInput, 10);
              const clamped = clampQuantity(
                Number.isFinite(parsed) ? parsed : minSlabQty
              );
              setQuantity(clamped);
              setQtyInput(String(clamped));
              setNavigatingMode('upload');
              const targetUrl = selectedVariant
                ? `/studio/${product.slug}?variantId=${encodeURIComponent(
                    selectedVariant.id
                  )}&qty=${clamped}${brochureParams}&tab=upload`
                : `/studio/${product.slug}?qty=${clamped}${brochureParams}&tab=upload`;
              router.push(targetUrl);
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-bold text-slate-800 shadow-sm transition hover:border-blue-400 hover:bg-blue-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {navigatingMode === 'upload' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-blue-600 motion-reduce:animate-none" />
                <span>Opening Uploader...</span>
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4 text-blue-700" />
                <span>Upload Print-Ready File</span>
              </>
            )}
          </button>
          <p className="text-center text-xs text-slate-500">
            Have a CDR/PDF? Upload here
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Layers className="h-4 w-4 text-slate-400" />
        <span>
          Supports 3x high-resolution PNG canvas export or direct 25MB PDF, PNG, JPG
          &amp; CorelDRAW (.cdr) upload.
        </span>
      </div>
    </div>
  );
}
