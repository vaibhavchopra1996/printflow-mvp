'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileCode2,
  FileText,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  ShoppingCart,
  UploadCloud,
  X,
} from 'lucide-react';
import CanvasEditor, { type ExportedPageEntry } from '@/components/CanvasEditor';
import DirectUploader from '@/components/DirectUploader';
import SmartPreviewModal, {
  type PreflightReport,
} from '@/components/SmartPreviewModal';
import FinalStepsOptions from '@/components/checkout/FinalStepsOptions';
import type { DesignTemplate } from '@/config/designTemplates';
import {
  calculatePricing,
  formatINR,
  sortQuantitySlabs,
} from '@/lib/pricing';
import {
  getShapePreviewStyle,
  inferBrochureFoldFromText,
  isBrochureSizeCompatible,
  type BrochureFoldType,
  type BrochureSide,
  type DieCutShapeType,
  type EnvelopeSide,
} from '@/config/studioPresets';
import { useCartStore } from '@/store/useCartStore';
import type { ProductVariant, ProductWithVariants } from '@/types/database';

interface StudioWorkspaceProps {
  product: ProductWithVariants;
  initialVariantId?: string;
  initialQty?: number;
  initialTab?: 'studio' | 'upload';
  initialFold?: BrochureFoldType;
  initialTemplate?: DesignTemplate | null;
  initialColorwayId?: string | null;
  initialShape?: string | null;
  reEditMode?: boolean;
}

const TWO_SIDED_UPSELL_CATEGORIES = new Set([
  'Visiting Card',
  'Flyers',
  'Tent Card',
  'Carry Bag',
  'Envelopes',
]);

interface ConfirmedDesignState {
  designFileUrl: string;
  designFileName: string;
  printPdfUrl?: string;
  rawArtworkUrl?: string;
  rawArtworkFileName?: string;
  referenceProofUrl?: string;
  referenceProofFileName?: string;
  designSource: 'studio' | 'upload';
  previewThumbnailUrl: string | null;
  manualPrepressReview?: boolean;
  preflightWarnings?: string[];
  canvasJson: Record<string, unknown> | null;
  exportedPages?: ExportedPageEntry[];
  shapeMask?: DieCutShapeType | null;
  preflight?: PreflightReport;
}

export default function StudioWorkspace({
  product,
  initialVariantId,
  initialQty,
  initialTab = 'studio',
  initialFold,
  initialTemplate = null,
  initialColorwayId = null,
  initialShape = null,
  reEditMode = false,
}: StudioWorkspaceProps) {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const replaceItem = useCartStore((state) => state.replaceItem);
  const reEditDraft = useCartStore((state) => state.reEditDraft);
  const clearReEditDraft = useCartStore((state) => state.clearReEditDraft);

  const activeReEditCanvasJson =
    reEditMode && reEditDraft && reEditDraft.product_slug === product.slug
      ? reEditDraft.canvas_json
      : null;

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

  const [activeTab, setActiveTab] = useState<'studio' | 'upload'>(initialTab);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    if (initialVariantId && availableVariants.some((v) => v.id === initialVariantId)) {
      return initialVariantId;
    }
    return availableVariants[0]?.id ?? '';
  });
  const [quantity, setQuantity] = useState<number>(() => {
    if (initialQty && Number.isFinite(initialQty) && initialQty > 0) {
      return Math.min(maxOrderQty, Math.max(minSlabQty, Math.floor(initialQty)));
    }
    return minSlabQty;
  });
  const [qtyInput, setQtyInput] = useState<string>(() => {
    if (initialQty && Number.isFinite(initialQty) && initialQty > 0) {
      return String(Math.min(maxOrderQty, Math.max(minSlabQty, Math.floor(initialQty))));
    }
    return String(minSlabQty);
  });

  const [brochureFold, setBrochureFold] = useState<BrochureFoldType>(() => {
    if (initialFold) return initialFold;
    const initVar =
      availableVariants.find((v) => v.id === initialVariantId) ??
      availableVariants[0];
    if (!initVar) return 'bi-fold';
    return inferBrochureFoldFromText(
      `${initVar.finish} ${initVar.paper_gsm} ${initVar.dimensions ?? ''}`
    );
  });
  const [brochureSide, setBrochureSide] = useState<BrochureSide>('outside');
  const [envelopeSide, setEnvelopeSide] = useState<EnvelopeSide>('front');

  const [confirmedDesign, setConfirmedDesign] =
    useState<ConfirmedDesignState | null>(null);
  const [smartPreviewOpen, setSmartPreviewOpen] = useState(false);
  const [backUpsellOpen, setBackUpsellOpen] = useState(false);
  const [backUpsellDismissed, setBackUpsellDismissed] = useState(false);
  const [finalStepsOpen, setFinalStepsOpen] = useState(false);
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false);
  const [preflightApproved, setPreflightApproved] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [isStudioExporting, setIsStudioExporting] = useState(false);
  const [workId] = useState<string>(() => {
    if (reEditDraft?.cart_item_id) return reEditDraft.cart_item_id;
    return `${product.slug}-${Math.random().toString(36).slice(2, 10)}`;
  });
  const externalTriggerExportRef = useRef<(() => Promise<void>) | null>(null);
  const externalClearRef = useRef<(() => void) | null>(null);
  const externalJumpToBackRef = useRef<
    ((mode: 'duplicate' | 'blank') => void) | null
  >(null);

  const selectedVariant: ProductVariant | null = useMemo(() => {
    return (
      availableVariants.find((v) => v.id === selectedVariantId) ??
      availableVariants[0] ??
      null
    );
  }, [availableVariants, selectedVariantId]);

  function handleSelectQtyPreset(nextQty: number) {
    const clamped = clampQuantity(nextQty);
    setQuantity(clamped);
    setQtyInput(String(clamped));
  }

  function handleQtyInputChange(rawValue: string) {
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

  function handleQtyInputBlur() {
    const parsed = parseInt(qtyInput, 10);
    const clamped = clampQuantity(Number.isFinite(parsed) ? parsed : minSlabQty);
    setQuantity(clamped);
    setQtyInput(String(clamped));
  }

  const parsedQtyInput = parseInt(qtyInput, 10);
  const safeQuantity = clampQuantity(
    qtyInput !== '' && Number.isFinite(parsedQtyInput)
      ? parsedQtyInput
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

  function handleAddToCart() {
    if (!confirmedDesign) return;

    const variantLabel = selectedVariant
      ? `${selectedVariant.paper_gsm} · ${selectedVariant.finish}${
          selectedVariant.dimensions ? ` (${selectedVariant.dimensions})` : ''
        }`
      : 'Standard Specification';

    const itemPayload = {
      product_id: product.id,
      product_slug: product.slug,
      product_name: product.name,
      product_category: product.category,
      variant_id: selectedVariant?.id ?? 'default',
      variant_label: variantLabel,
      paper_gsm: selectedVariant?.paper_gsm ?? 'Standard',
      finish: selectedVariant?.finish ?? 'Standard',
      dimensions: selectedVariant?.dimensions ?? null,
      base_unit_price: Number(product.base_unit_price),
      variant_price_modifier: Number(selectedVariant?.price_modifier ?? 0),
      quantity_slabs: sortedSlabs,
      quantity: pricing.quantity,
      design_file_url: confirmedDesign.designFileUrl,
      print_file_url: confirmedDesign.designFileUrl,
      print_pdf_url: confirmedDesign.printPdfUrl,
      raw_artwork_url: confirmedDesign.rawArtworkUrl,
      raw_artwork_file_name: confirmedDesign.rawArtworkFileName,
      reference_proof_url: confirmedDesign.referenceProofUrl,
      reference_proof_file_name: confirmedDesign.referenceProofFileName,
      design_file_name: confirmedDesign.designFileName,
      design_source: confirmedDesign.designSource,
      preview_thumbnail_url: confirmedDesign.previewThumbnailUrl,
      manual_prepress_review: confirmedDesign.manualPrepressReview,
      preflight_warnings: confirmedDesign.preflightWarnings,
      canvas_json: confirmedDesign.canvasJson,
      exported_pages: confirmedDesign.exportedPages,
      shape_mask: confirmedDesign.shapeMask ?? null,
    };

    if (
      reEditMode &&
      reEditDraft?.cart_item_id &&
      reEditDraft.product_slug === product.slug
    ) {
      replaceItem(reEditDraft.cart_item_id, itemPayload);
    } else {
      addItem(itemPayload);
    }

    clearReEditDraft();
    setAddedFeedback(true);
    router.push('/cart');
  }

  const isConfirmedCdr = confirmedDesign?.designFileName
    .toLowerCase()
    .endsWith('.cdr');
  const isConfirmedPdf = confirmedDesign?.designFileName
    .toLowerCase()
    .endsWith('.pdf');

  const productDrawerContent = (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Live Unit Price
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="text-xl font-extrabold tabular-nums text-zinc-900">
            {formatINR(pricing.unitRate)}
          </span>
          <span className="text-xs font-medium tabular-nums text-zinc-500">
            {formatINR(pricing.totalAmount)} incl. GST
          </span>
        </div>
      </div>

      {availableVariants.length > 0 && (
        <div>
          <label
            htmlFor="studio-product-variant"
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-zinc-500"
          >
            Variant / Size / Finish
          </label>
          <div className="space-y-1.5">
            {availableVariants.map((variant) => {
              const varText = `${variant.dimensions ?? ''} ${variant.paper_gsm} ${variant.finish}`;
              const incompatibleBrochure =
                product.category === 'Brochure' &&
                !isBrochureSizeCompatible(brochureFold, varText);
              const isSelected = selectedVariant?.id === variant.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={incompatibleBrochure}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedVariantId(variant.id);
                    if (product.category === 'Brochure') {
                      const lower = varText.toLowerCase();
                      if (
                        lower.includes('bi-fold') ||
                        lower.includes('bifold') ||
                        lower.includes('tri-fold') ||
                        lower.includes('trifold') ||
                        lower.includes('z-fold') ||
                        lower.includes('zfold')
                      ) {
                        setBrochureFold(inferBrochureFoldFromText(varText));
                      }
                    }
                  }}
                  className={`flex min-h-[44px] w-full flex-col rounded-xl border p-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                    incompatibleBrochure
                      ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 opacity-50'
                      : isSelected
                      ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                      : 'border-zinc-200 bg-white hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 text-xs font-bold text-zinc-900">
                    <span className="leading-snug">{variant.paper_gsm}</span>
                    <span className="shrink-0 tabular-nums text-emerald-700">
                      {incompatibleBrochure
                        ? 'Incompatible'
                        : Number(variant.price_modifier) > 0
                        ? `+${formatINR(Number(variant.price_modifier))}`
                        : Number(variant.price_modifier) < 0
                        ? formatINR(Number(variant.price_modifier))
                        : 'Base'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-600">
                    {variant.finish}
                    {variant.dimensions ? ` · ${variant.dimensions}` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Bulk Quantity Slabs
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {sortedSlabs.map((slab) => (
            <button
              key={slab.qty}
              type="button"
              aria-pressed={quantity === slab.qty}
              onClick={() => handleSelectQtyPreset(slab.qty)}
              className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-xs font-bold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                quantity === slab.qty
                  ? 'border-blue-700 bg-blue-50 text-blue-700 ring-1 ring-blue-700'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {slab.qty}
              {slab.discount_pct > 0 ? ` (-${slab.discount_pct}%)` : ''}
            </button>
          ))}
        </div>
        <div className="mt-2.5">
          <label
            htmlFor="studio-rail-custom-qty"
            className="mb-1 block text-[11px] font-semibold text-zinc-600"
          >
            Custom Qty (min {minSlabQty})
          </label>
          <input
            id="studio-rail-custom-qty"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={qtyInput}
            onChange={(e) => handleQtyInputChange(e.target.value)}
            onBlur={handleQtyInputBlur}
            className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-zinc-900 focus-visible:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
      </div>
    </div>
  );

  function handleNextAction() {
    if (activeTab === 'studio') {
      if (externalTriggerExportRef.current) {
        void externalTriggerExportRef.current();
      } else {
        setSummaryDrawerOpen(true);
      }
      return;
    }
    setSummaryDrawerOpen(true);
  }

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-hidden bg-[#F4F4F5] lg:h-dvh lg:w-screen lg:overflow-hidden">
      {/* Slim Dedicated Studio Top Bar (h-12 mobile / h-14 desktop) */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-1.5 border-b border-zinc-200 bg-white px-2 sm:gap-2 sm:px-4 lg:h-14">
        {/* Left: Back + Mode Switcher / Brand */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <Link
            href={`/products/${product.slug}`}
            aria-label={`Back to ${product.name}`}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 lg:min-h-[40px] lg:min-w-[40px] lg:border lg:border-zinc-200"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          {/* Mobile compact mode toggle icon */}
          <button
            type="button"
            onClick={() =>
              setActiveTab(activeTab === 'studio' ? 'upload' : 'studio')
            }
            aria-label={
              activeTab === 'studio'
                ? 'Switch to Direct Upload'
                : 'Switch to 2D Studio'
            }
            title={
              activeTab === 'studio'
                ? 'Switch to Direct Upload'
                : 'Switch to 2D Studio'
            }
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-blue-700 transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 md:hidden"
          >
            {activeTab === 'studio' ? (
              <UploadCloud className="h-4 w-4" />
            ) : (
              <Palette className="h-4 w-4" />
            )}
          </button>

          <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-blue-600 to-blue-800 text-white lg:flex">
            <Layers className="h-3.5 w-3.5" />
          </span>

          <div className="min-w-0">
            <h1 className="truncate text-xs font-bold tracking-tight text-zinc-900 sm:text-sm">
              {product.name}
            </h1>
            {selectedVariant?.dimensions && (
              <p className="hidden truncate text-[11px] tabular-nums text-zinc-500 md:block">
                {selectedVariant.dimensions}
              </p>
            )}
          </div>

          <div className="ml-1 hidden shrink-0 items-center rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 md:inline-flex">
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === 'studio'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>2D Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                activeTab === 'upload'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Direct Upload</span>
            </button>
          </div>
        </div>

        {/* Center: Clear / Reset (Desktop) */}
        {activeTab === 'studio' && (
          <button
            type="button"
            onClick={() => externalClearRef.current?.()}
            className="hidden items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 xl:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear / Reset</span>
          </button>
        )}

        {/* Right: Saved Cue + Mobile Price Pill / Desktop Preview + Price Pill + Preview CTA */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {activeTab === 'studio' && (
            <span
              aria-live="polite"
              className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70 md:inline-flex"
            >
              {isStudioExporting ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Saving</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Saved</span>
                </>
              )}
            </span>
          )}
          <button
            type="button"
            onClick={() => setSummaryDrawerOpen(true)}
            aria-label={`View price summary: ${formatINR(pricing.totalAmount)}`}
            title={`${formatINR(pricing.totalAmount)} (${pricing.quantity} pcs)`}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-bold tabular-nums text-zinc-900 transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:hidden"
          >
            <span>{formatINR(pricing.totalAmount)}</span>
          </button>

          <button
            type="button"
            onClick={() => setSummaryDrawerOpen(true)}
            className="hidden min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:inline-flex"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={() => setSummaryDrawerOpen(true)}
            className="hidden min-h-[38px] items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-bold tabular-nums text-zinc-900 transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:inline-flex"
          >
            <span>{formatINR(pricing.totalAmount)}</span>
            <span className="text-[11px] font-medium text-zinc-500">
              ({pricing.quantity})
            </span>
          </button>

          <button
            type="button"
            disabled={isStudioExporting}
            onClick={handleNextAction}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[38px] sm:gap-1.5 sm:px-4"
          >
            {isStudioExporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <span>Preview</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Edge-to-Edge Studio / Upload Area */}
      {activeTab === 'studio' ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <CanvasEditor
            canvasWidthPx={product.canvas_width_px}
            canvasHeightPx={product.canvas_height_px}
            productSlug={product.slug}
            productName={product.name}
            productCategory={product.category}
            variantDimensions={selectedVariant?.dimensions ?? null}
            variantLabel={
              selectedVariant
                ? `${selectedVariant.paper_gsm} · ${selectedVariant.finish}`
                : null
            }
            brochureFold={brochureFold}
            brochureSide={brochureSide}
            envelopeSide={envelopeSide}
            initialTemplate={initialTemplate}
            initialColorwayId={initialColorwayId}
            initialShape={initialShape}
            studioShellMode
            productSlot={productDrawerContent}
            externalTriggerExportRef={externalTriggerExportRef}
            externalClearRef={externalClearRef}
            externalJumpToBackRef={externalJumpToBackRef}
            onBrochureFoldChange={(nextFold) => {
              setBrochureFold(nextFold);
              if (
                selectedVariant &&
                !isBrochureSizeCompatible(
                  nextFold,
                  `${selectedVariant.dimensions ?? ''} ${selectedVariant.paper_gsm} ${selectedVariant.finish}`
                )
              ) {
                const compatible = availableVariants.find((v) =>
                  isBrochureSizeCompatible(
                    nextFold,
                    `${v.dimensions ?? ''} ${v.paper_gsm} ${v.finish}`
                  )
                );
                if (compatible) setSelectedVariantId(compatible.id);
              }
            }}
            onBrochureSideChange={setBrochureSide}
            onEnvelopeSideChange={setEnvelopeSide}
            onCarryBagBackChange={(enabled) => {
              const match = availableVariants.find((v) => {
                const txt = `${v.paper_gsm} ${v.finish} ${v.dimensions ?? ''}`.toLowerCase();
                const isDouble =
                  txt.includes('both') ||
                  txt.includes('double') ||
                  txt.includes('back');
                return enabled ? isDouble : !isDouble;
              });
              if (match) {
                setSelectedVariantId(match.id);
              }
            }}
            onSwitchToUploadTab={() => setActiveTab('upload')}
            onExportingChange={setIsStudioExporting}
            templatePngUrl={product.template_png_url ?? null}
            initialCanvasJson={activeReEditCanvasJson}
            onDesignConfirmed={(result) => {
              setAddedFeedback(false);
              setPreflightApproved(false);
              setConfirmedDesign({
                designFileUrl: result.print_file_url,
                designFileName: result.designFileName,
                printPdfUrl: result.print_pdf_url,
                rawArtworkUrl: result.rawArtworkUrl,
                rawArtworkFileName: result.rawArtworkFileName,
                referenceProofUrl: result.referenceProofUrl,
                referenceProofFileName: result.referenceProofFileName,
                designSource: 'studio',
                previewThumbnailUrl: result.previewThumbnailUrl,
                preflightWarnings: result.preflight
                  ? [
                      ...result.preflight.emptyRequiredFields.map((f) => `Empty required: ${f}`),
                      ...(result.preflight.outOfSafeZoneCount > 0
                        ? [`${result.preflight.outOfSafeZoneCount} element(s) outside safe zone`]
                        : []),
                      ...result.preflight.lowDpiImages.map((i) => `Low DPI (${i.dpi}): ${i.label}`),
                      ...(result.preflight.bindingWarning ? [result.preflight.bindingWarning] : []),
                    ]
                  : undefined,
                canvasJson: result.canvas_json,
                exportedPages: result.exportedPages,
                shapeMask: result.shapeMask ?? null,
                preflight: result.preflight,
              });
              const shouldShowBackUpsell =
                TWO_SIDED_UPSELL_CATEGORIES.has(product.category) &&
                Boolean(result.hasBlankBack) &&
                !backUpsellDismissed;

              if (shouldShowBackUpsell) {
                setBackUpsellOpen(true);
              } else {
                setSmartPreviewOpen(true);
              }
            }}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
            <DirectUploader
              productSlug={product.slug}
              productCategory={product.category}
              variantLabel={
                selectedVariant
                  ? `${selectedVariant.paper_gsm} · ${selectedVariant.finish}`
                  : null
              }
              onUploadConfirmed={(result) => {
                setAddedFeedback(false);
                setPreflightApproved(true);
                setConfirmedDesign({
                  designFileUrl: result.designFileUrl,
                  designFileName: result.designFileName,
                  designSource: 'upload',
                  previewThumbnailUrl: result.previewThumbnailUrl,
                  manualPrepressReview: result.manualPrepressReview,
                  preflightWarnings:
                    typeof result.imageDpi === 'number' && result.imageDpi < 150
                      ? [`Low DPI upload (${result.imageDpi} DPI)`]
                      : undefined,
                  canvasJson: null,
                });
                setSummaryDrawerOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Unified Slide-Over Job Summary & Qty Drawer (Desktop Right / Mobile Bottom Sheet) */}
      {summaryDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-slate-950/45 backdrop-blur-[2px] lg:items-stretch"
          onClick={() => setSummaryDrawerOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Job Summary and Quantity"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-zinc-200 bg-white shadow-2xl lg:h-full lg:max-h-none lg:w-96 lg:rounded-none lg:border-l lg:border-t-0"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-zinc-900">
                  Job Summary &amp; Quantity
                </h2>
                <p className="text-xs text-zinc-500">
                  {product.name}
                  {selectedVariant?.dimensions ? ` · ${selectedVariant.dimensions}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSummaryDrawerOpen(false)}
                aria-label="Close summary drawer"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Preview Thumbnail & DPI Preflight Badge */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Design Preview &amp; Preflight
                </div>
                {confirmedDesign ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <div className="flex items-start gap-3">
                      {confirmedDesign.previewThumbnailUrl ? (
                        <img
                          src={confirmedDesign.previewThumbnailUrl}
                          alt={confirmedDesign.designFileName}
                          className="h-16 w-16 shrink-0 rounded-lg border border-emerald-200 bg-white object-contain"
                          style={getShapePreviewStyle(confirmedDesign.shapeMask)}
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                          {isConfirmedCdr ? (
                            <FileCode2 className="h-7 w-7" />
                          ) : (
                            <FileText className="h-7 w-7 text-blue-600" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            {confirmedDesign.designSource === 'studio'
                              ? '3x Studio PNG Ready'
                              : isConfirmedCdr
                              ? 'CorelDRAW (.CDR) Ready'
                              : isConfirmedPdf
                              ? 'Print PDF Ready'
                              : 'Artwork Ready'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-medium text-zinc-700">
                          {confirmedDesign.designFileName}
                        </p>
                        {confirmedDesign.preflight &&
                          confirmedDesign.preflight.lowDpiImages.length > 0 && (
                            <div className="mt-1 inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                              <AlertTriangle className="h-3 w-3" />
                              <span>
                                {confirmedDesign.preflight.lowDpiImages.length} low-DPI image(s)
                              </span>
                            </div>
                          )}
                        {confirmedDesign.exportedPages &&
                          confirmedDesign.exportedPages.length > 1 && (
                            <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                              {confirmedDesign.exportedPages.length} sides/pages exported
                            </p>
                          )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-3.5 text-xs text-zinc-600">
                    {activeTab === 'studio'
                      ? 'Click "Preview →" in the top bar to generate your Dual-File 3x print proof before adding to cart.'
                      : 'Upload your .pdf, .png, .jpg, or .cdr artwork to attach it to this job.'}
                  </div>
                )}
              </div>

              {/* Variant Selector */}
              {availableVariants.length > 0 && (
                <div>
                  <label
                    htmlFor="drawer-variant-select"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-zinc-500"
                  >
                    Selected Variant
                  </label>
                  <select
                    id="drawer-variant-select"
                    value={selectedVariant?.id ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedVariantId(nextId);
                      if (product.category === 'Brochure') {
                        const matched = availableVariants.find((v) => v.id === nextId);
                        if (matched) {
                          const varText = `${matched.dimensions ?? ''} ${matched.paper_gsm} ${matched.finish}`;
                          const lower = varText.toLowerCase();
                          if (
                            lower.includes('bi-fold') ||
                            lower.includes('bifold') ||
                            lower.includes('tri-fold') ||
                            lower.includes('trifold') ||
                            lower.includes('z-fold') ||
                            lower.includes('zfold')
                          ) {
                            setBrochureFold(inferBrochureFoldFromText(varText));
                          }
                        }
                      }
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus-visible:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    {availableVariants.map((variant) => {
                      const varText = `${variant.dimensions ?? ''} ${variant.paper_gsm} ${variant.finish}`;
                      const incompatibleBrochure =
                        product.category === 'Brochure' &&
                        !isBrochureSizeCompatible(brochureFold, varText);
                      return (
                        <option
                          key={variant.id}
                          value={variant.id}
                          disabled={incompatibleBrochure}
                        >
                          {variant.paper_gsm} — {variant.finish} (
                          {incompatibleBrochure
                            ? 'Incompatible'
                            : Number(variant.price_modifier) > 0
                            ? `+${formatINR(Number(variant.price_modifier))}`
                            : Number(variant.price_modifier) < 0
                            ? formatINR(Number(variant.price_modifier))
                            : 'Base'}
                          )
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Quantity Slabs & Custom Qty (G3-1) */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Quantity Slabs
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sortedSlabs.map((slab) => (
                    <button
                      key={slab.qty}
                      type="button"
                      aria-pressed={quantity === slab.qty}
                      onClick={() => handleSelectQtyPreset(slab.qty)}
                      className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        quantity === slab.qty
                          ? 'border-blue-700 bg-blue-50 text-blue-700 ring-1 ring-blue-700'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      {slab.qty}
                      {slab.discount_pct > 0 ? ` (-${slab.discount_pct}%)` : ''}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5">
                  <label
                    htmlFor="drawer-custom-qty"
                    className="mb-1 block text-[11px] font-semibold text-zinc-600"
                  >
                    Custom Qty (min {minSlabQty})
                  </label>
                  <input
                    id="drawer-custom-qty"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={qtyInput}
                    onChange={(e) => handleQtyInputChange(e.target.value)}
                    onBlur={handleQtyInputBlur}
                    className="min-h-[44px] w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm font-semibold tabular-nums text-zinc-900 focus-visible:border-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  />
                </div>
              </div>

              {/* Live Price Breakdown */}
              <div className="space-y-2 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-4 text-sm">
                <div className="flex justify-between gap-2 text-zinc-600">
                  <span>Unit Rate</span>
                  <span className="font-semibold tabular-nums text-zinc-900">
                    {formatINR(pricing.unitRate)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-zinc-600">
                  <span className="tabular-nums">Subtotal ({pricing.quantity} pcs)</span>
                  <span className="font-semibold tabular-nums text-zinc-900">
                    {formatINR(pricing.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-zinc-600">
                  <span>18% GST</span>
                  <span className="font-semibold tabular-nums text-zinc-900">
                    {formatINR(pricing.gstAmount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-zinc-200 pt-2.5 text-base font-extrabold text-zinc-900">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(pricing.totalAmount)}</span>
                </div>
              </div>
            </div>

            <div className="shrink-0 space-y-2 border-t border-zinc-200 bg-white p-4">
              {confirmedDesign && confirmedDesign.designSource === 'studio' && (
                <button
                  type="button"
                  onClick={() => {
                    setSummaryDrawerOpen(false);
                    setSmartPreviewOpen(true);
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-800 transition hover:bg-blue-100"
                >
                  <span>
                    {preflightApproved
                      ? 'Proof Approved (View Smart Preview)'
                      : 'Review Smart Preview & Approve'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={
                  !confirmedDesign ||
                  addedFeedback ||
                  (confirmedDesign.designSource === 'studio' && !preflightApproved)
                }
                onClick={handleAddToCart}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                {addedFeedback ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                    <span>Redirecting to Cart...</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4" />
                    <span>
                      {confirmedDesign?.designSource === 'studio' && !preflightApproved
                        ? 'Approve Smart Preview to Add'
                        : 'Add to Cart & Proceed'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Back-Side Upsell Interstitial (TODO-P3-07: strictly 2-sided categories only) */}
      {backUpsellOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add a back-side design"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                  2-Sided Printing Available
                </span>
                <h2 className="mt-2 text-lg font-extrabold text-slate-900">
                  Your back side is currently blank
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Make the most of your {product.name} by adding artwork or contact
                  details to the back side.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBackUpsellOpen(false)}
                aria-label="Close back-side prompt"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setBackUpsellOpen(false);
                  externalJumpToBackRef.current?.('duplicate');
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                Duplicate front
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackUpsellOpen(false);
                  externalJumpToBackRef.current?.('blank');
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                Start blank
              </button>
              <button
                type="button"
                onClick={() => {
                  setBackUpsellDismissed(true);
                  setBackUpsellOpen(false);
                  setSmartPreviewOpen(true);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Continue without Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Module 11 & 12: Smart Preview & Preflight Approval Modal */}
      {confirmedDesign && (
        <SmartPreviewModal
          open={smartPreviewOpen}
          onClose={() => setSmartPreviewOpen(false)}
          onApprove={() => {
            setPreflightApproved(true);
            setSmartPreviewOpen(false);
            setFinalStepsOpen(true);
          }}
          productName={product.name}
          category={product.category}
          previewUrl={confirmedDesign.previewThumbnailUrl}
          rawArtworkUrl={
            confirmedDesign.rawArtworkUrl ??
            confirmedDesign.exportedPages?.[0]?.rawArtworkUrl ??
            confirmedDesign.designFileUrl
          }
          exportedPages={confirmedDesign.exportedPages}
          shapeMask={confirmedDesign.shapeMask}
          initialApproved={preflightApproved}
          preflight={
            confirmedDesign.preflight ?? {
              emptyRequiredFields: [],
              outOfSafeZoneCount: 0,
              lowDpiImages: [],
              mediumDpiImages: [],
              bindingWarning: null,
            }
          }
        />
      )}

      {/* Final Steps / Product Options Bridge (TODO-P3-09 to TODO-P3-12) */}
      {confirmedDesign && (
        <FinalStepsOptions
          open={finalStepsOpen}
          productName={product.name}
          productCategory={product.category}
          baseUnitPrice={Number(product.base_unit_price)}
          variants={availableVariants}
          sortedSlabs={sortedSlabs}
          selectedVariantId={selectedVariant?.id ?? selectedVariantId}
          quantity={pricing.quantity}
          workId={workId}
          previewUrl={confirmedDesign.previewThumbnailUrl}
          exportedPages={confirmedDesign.exportedPages}
          shapeMask={confirmedDesign.shapeMask}
          isAlreadyMergedProof={Boolean(
            confirmedDesign.referenceProofUrl ||
              confirmedDesign.previewThumbnailUrl?.includes('-reference-proof-') ||
              confirmedDesign.exportedPages?.some((p) => Boolean(p.referenceProofUrl)) ||
              product.category === 'Carry Bag' ||
              product.category === 'Diary'
          )}
          isSubmitting={addedFeedback}
          onVariantChange={(nextVariantId) => setSelectedVariantId(nextVariantId)}
          onQuantityChange={(nextQty) => handleSelectQtyPreset(nextQty)}
          onEditDesign={({ workId: activeWorkId, variantId, quantity: qty }) => {
            setFinalStepsOpen(false);
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.set('workId', activeWorkId);
              if (variantId) url.searchParams.set('variantId', variantId);
              url.searchParams.set('qty', String(clampQuantity(qty)));
              window.history.replaceState({}, '', url.toString());
            }
          }}
          onAddToCart={() => {
            setFinalStepsOpen(false);
            handleAddToCart();
          }}
        />
      )}
    </div>
  );
}
