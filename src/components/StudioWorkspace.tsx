'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  FileCode2,
  FileText,
  Loader2,
  Palette,
  ShoppingCart,
  UploadCloud,
} from 'lucide-react';
import CanvasEditor, { type ExportedPageEntry } from '@/components/CanvasEditor';
import DirectUploader from '@/components/DirectUploader';
import SmartPreviewModal, {
  type PreflightReport,
} from '@/components/SmartPreviewModal';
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

interface ConfirmedDesignState {
  designFileUrl: string;
  designFileName: string;
  rawArtworkUrl?: string;
  rawArtworkFileName?: string;
  referenceProofUrl?: string;
  referenceProofFileName?: string;
  designSource: 'studio' | 'upload';
  previewThumbnailUrl: string | null;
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
  const [preflightApproved, setPreflightApproved] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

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
      raw_artwork_url: confirmedDesign.rawArtworkUrl,
      raw_artwork_file_name: confirmedDesign.rawArtworkFileName,
      reference_proof_url: confirmedDesign.referenceProofUrl,
      reference_proof_file_name: confirmedDesign.referenceProofFileName,
      design_file_name: confirmedDesign.designFileName,
      design_source: confirmedDesign.designSource,
      preview_thumbnail_url: confirmedDesign.previewThumbnailUrl,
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

  return (
    <div className="mx-auto w-full max-w-7xl overflow-x-hidden px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to {product.name}</span>
          </Link>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Customize Artwork &mdash; {product.name}
          </h1>
        </div>

        <div className="flex w-full flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === 'studio'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Palette className="h-4 w-4" />
            <span>2D Canvas Studio</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === 'upload'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            <span>Direct File Upload</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {/* Full-Width 2D Canvas Studio / Direct Upload Workspace */}
        <section className="min-w-0 w-full max-w-full overflow-x-hidden">
          <div className="w-full max-w-full overflow-x-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
            {activeTab === 'studio' ? (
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
                templatePngUrl={product.template_png_url ?? null}
                initialCanvasJson={activeReEditCanvasJson}
                onDesignConfirmed={(result) => {
                  setAddedFeedback(false);
                  setPreflightApproved(false);
                  setConfirmedDesign({
                    designFileUrl: result.print_file_url,
                    designFileName: result.designFileName,
                    rawArtworkUrl: result.rawArtworkUrl,
                    rawArtworkFileName: result.rawArtworkFileName,
                    referenceProofUrl: result.referenceProofUrl,
                    referenceProofFileName: result.referenceProofFileName,
                    designSource: 'studio',
                    previewThumbnailUrl: result.previewThumbnailUrl,
                    canvasJson: result.canvas_json,
                    exportedPages: result.exportedPages,
                    shapeMask: result.shapeMask ?? null,
                    preflight: result.preflight,
                  });
                  setSmartPreviewOpen(true);
                }}
              />
            ) : (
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
                    canvasJson: null,
                  });
                }}
              />
            )}
          </div>
        </section>

        {/* Bottom Horizontal Bar: Print Job Summary, Configuration & Add to Cart */}
        <section
          aria-label="Print Job Summary"
          className="min-w-0 w-full max-w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Print Job Summary
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {product.name}
              {selectedVariant?.dimensions ? ` · ${selectedVariant.dimensions}` : ''}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
            {/* Column 1: Variant & Dimensions + Attached Print File */}
            <div className="min-w-0 space-y-4">
              {availableVariants.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Selected Variant
                  </label>
                  <select
                    value={selectedVariant?.id ?? ''}
                    onChange={(e) => setSelectedVariantId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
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
                            : 'Base'}
                          )
                        </option>
                      );
                    })}
                  </select>
                  {selectedVariant?.dimensions && (
                    <p className="mt-1 text-xs text-slate-500">
                      Dimensions: {selectedVariant.dimensions}
                    </p>
                  )}
                </div>
              )}

              <div>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Attached Print File
                </div>
                {confirmedDesign ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <div className="flex items-start gap-3">
                      {confirmedDesign.previewThumbnailUrl ? (
                        <img
                          src={confirmedDesign.previewThumbnailUrl}
                          alt={confirmedDesign.designFileName}
                          className="h-14 w-14 shrink-0 rounded-lg border border-emerald-200 bg-white object-contain"
                          style={getShapePreviewStyle(confirmedDesign.shapeMask)}
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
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
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                          {confirmedDesign.designFileName}
                        </p>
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
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-500">
                    {activeTab === 'studio'
                      ? 'Customize your design and click "Confirm Design (Export 3x PNG)" to attach artwork.'
                      : 'Drop your .pdf, .png, .jpg, or .cdr file and click "Confirm & Upload Print File".'}
                  </div>
                )}
              </div>
            </div>

            {/* Column 2: Quantity & Bulk Slabs */}
            <div className="min-w-0">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Quantity
              </label>
              <div className="flex flex-wrap gap-1.5">
                {sortedSlabs.map((slab) => (
                  <button
                    key={slab.qty}
                    type="button"
                    onClick={() => handleSelectQtyPreset(slab.qty)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      quantity === slab.qty
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {slab.qty}
                    {slab.discount_pct > 0 ? ` (-${slab.discount_pct}%)` : ''}
                  </button>
                ))}
              </div>
              <div className="mt-2.5">
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                  Custom Qty (min {minSlabQty})
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={qtyInput}
                  onChange={(e) => handleQtyInputChange(e.target.value)}
                  onBlur={handleQtyInputBlur}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Column 3: Pricing Summary, Total & CTA */}
            <div className="min-w-0 space-y-3">
              <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Unit Rate</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(pricing.unitRate)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({pricing.quantity} pcs)</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(pricing.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%)</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(pricing.gstAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                  <span>Total</span>
                  <span>{formatINR(pricing.totalAmount)}</span>
                </div>
              </div>

              {confirmedDesign && confirmedDesign.designSource === 'studio' && (
                <button
                  type="button"
                  onClick={() => setSmartPreviewOpen(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-800 transition hover:bg-blue-100"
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {addedFeedback ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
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
          </div>
        </section>
      </div>

      {/* Module 11 & 12: Smart Preview & Preflight Approval Modal */}
      {confirmedDesign && (
        <SmartPreviewModal
          open={smartPreviewOpen}
          onClose={() => setSmartPreviewOpen(false)}
          onApprove={() => {
            setPreflightApproved(true);
            setSmartPreviewOpen(false);
            handleAddToCart();
          }}
          productName={product.name}
          category={product.category}
          previewUrl={confirmedDesign.previewThumbnailUrl}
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
    </div>
  );
}
