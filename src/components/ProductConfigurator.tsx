'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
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
import type { ProductVariant, ProductWithVariants } from '@/types/database';

interface ProductConfiguratorProps {
  product: ProductWithVariants;
}

export default function ProductConfigurator({ product }: ProductConfiguratorProps) {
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
  const [quantity, setQuantity] = useState<number>(minSlabQty);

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

  function handleSelectPaperGsm(gsm: string) {
    if (!selectedVariant) {
      const match = availableVariants.find((v) => v.paper_gsm === gsm);
      if (match) setSelectedVariantId(match.id);
      return;
    }

    const exactMatch = availableVariants.find(
      (v) => v.paper_gsm === gsm && v.finish === selectedVariant.finish
    );
    const fallbackMatch = availableVariants.find((v) => v.paper_gsm === gsm);
    const next = exactMatch ?? fallbackMatch;
    if (next) setSelectedVariantId(next.id);
  }

  function handleSelectFinish(finish: string) {
    if (!selectedVariant) {
      const match = availableVariants.find((v) => v.finish === finish);
      if (match) setSelectedVariantId(match.id);
      return;
    }

    const exactMatch = availableVariants.find(
      (v) => v.finish === finish && v.paper_gsm === selectedVariant.paper_gsm
    );
    const fallbackMatch = availableVariants.find((v) => v.finish === finish);
    const next = exactMatch ?? fallbackMatch;
    if (next) setSelectedVariantId(next.id);
  }

  const safeQuantity = Math.max(
    minSlabQty,
    Math.min(maxOrderQty, quantity || minSlabQty)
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

  const studioBaseUrl = selectedVariant
    ? `/studio/${product.slug}?variantId=${encodeURIComponent(
        selectedVariant.id
      )}&qty=${pricing.quantity}`
    : `/studio/${product.slug}?qty=${pricing.quantity}`;

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Configure Specifications &amp; Bulk Quantity
          </h2>
          <p className="text-xs text-slate-500">
            Live variant pricing, slab discounts, and 18% GST calculation.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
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
                1. Material / Paper GSM
              </label>
              <span className="text-xs font-medium text-slate-500">
                {selectedVariant?.paper_gsm}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {uniquePaperGsms.map((gsm) => {
                const isSelected = selectedVariant?.paper_gsm === gsm;
                return (
                  <button
                    key={gsm}
                    type="button"
                    onClick={() => handleSelectPaperGsm(gsm)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                    <span>{gsm}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Finish Selector */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                2. Surface Finish
              </label>
              <span className="text-xs font-medium text-slate-500">
                {selectedVariant?.finish}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {uniqueFinishes.map((finish) => {
                const isSelected = selectedVariant?.finish === finish;
                const matchingForCurrentGsm = availableVariants.find(
                  (v) =>
                    v.finish === finish &&
                    v.paper_gsm === selectedVariant?.paper_gsm
                );
                return (
                  <button
                    key={finish}
                    type="button"
                    onClick={() => handleSelectFinish(finish)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                    <span>{finish}</span>
                    {!matchingForCurrentGsm && (
                      <span className="text-[11px] font-normal text-slate-400">
                        (switches stock)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct Variant Cards with Dimensions & Modifier */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              3. Exact Specification &amp; Dimensions
            </label>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
              {availableVariants.map((variant) => {
                const isSelected = selectedVariant?.id === variant.id;
                const modifier = Number(variant.price_modifier ?? 0);
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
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
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                          modifier > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {modifier > 0 ? `+${formatINR(modifier)}/pc` : 'Included'}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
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

      {/* Quantity Slab Buttons */}
      <div className="border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
            4. Bulk Quantity Slab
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
                onClick={() => setQuantity(slab.qty)}
                className={`flex flex-col rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-base font-extrabold text-slate-900">
                    {slab.qty}
                  </span>
                  {slab.discount_pct > 0 && (
                    <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      -{slab.discount_pct}%
                    </span>
                  )}
                </div>
                <span className="mt-1 text-xs font-medium text-slate-500">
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
            type="number"
            min={minSlabQty}
            max={maxOrderQty}
            step={1}
            value={quantity}
            onChange={(e) => {
              let val = parseInt(e.target.value, 10);
              if (Number.isFinite(val)) {
                if (val > maxOrderQty) val = maxOrderQty;
                setQuantity(val);
              } else {
                setQuantity(minSlabQty);
              }
            }}
            onBlur={() => setQuantity((prev) => clampQuantity(prev))}
            className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <span className="text-xs text-slate-500">
            Min {minSlabQty} &middot; Max {maxOrderQty.toLocaleString('en-IN')} &middot;{' '}
            {product.canvas_width_px} &times; {product.canvas_height_px} px
          </span>
        </div>
      </div>

      {/* Live Price Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Base Unit Price</span>
          <span className="font-medium text-slate-900">
            {formatINR(pricing.baseUnitPrice)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm text-slate-600">
          <span>
            Variant Modifier ({selectedVariant?.paper_gsm ?? 'Standard'} /{' '}
            {selectedVariant?.finish ?? 'Default'})
          </span>
          <span className="font-medium text-slate-900">
            +{formatINR(pricing.variantModifier)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm text-slate-600">
          <span>Slab Discount ({pricing.appliedSlab.discount_pct}%)</span>
          <span className="font-semibold text-emerald-700">
            {formatINR(pricing.unitRate)} / unit
          </span>
        </div>

        <div className="my-3 border-t border-slate-200" />

        <div className="flex items-center justify-between text-sm text-slate-700">
          <span>
            Subtotal ({pricing.quantity} &times; {formatINR(pricing.unitRate)})
          </span>
          <span className="font-semibold text-slate-900">
            {formatINR(pricing.subtotal)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm text-slate-700">
          <span>GST (18%)</span>
          <span className="font-semibold text-slate-900">
            {formatINR(pricing.gstAmount)}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Payable (Incl. GST)
            </div>
            <div className="text-2xl font-extrabold text-slate-900">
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
        <button
          type="button"
          disabled={navigatingMode !== null}
          onClick={() => {
            const clamped = clampQuantity(quantity);
            setQuantity(clamped);
            setNavigatingMode('studio');
            const targetUrl = selectedVariant
              ? `/studio/${product.slug}?variantId=${encodeURIComponent(
                  selectedVariant.id
                )}&qty=${clamped}`
              : `/studio/${product.slug}?qty=${clamped}`;
            router.push(targetUrl);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {navigatingMode === 'studio' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Opening Studio...</span>
            </>
          ) : (
            <>
              <Palette className="h-4 w-4" />
              <span>Design in 2D Studio</span>
            </>
          )}
        </button>
        <button
          type="button"
          disabled={navigatingMode !== null}
          onClick={() => {
            const clamped = clampQuantity(quantity);
            setQuantity(clamped);
            setNavigatingMode('upload');
            const targetUrl = selectedVariant
              ? `/studio/${product.slug}?variantId=${encodeURIComponent(
                  selectedVariant.id
                )}&qty=${clamped}&tab=upload`
              : `/studio/${product.slug}?qty=${clamped}&tab=upload`;
            router.push(targetUrl);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-bold text-slate-800 shadow-sm transition hover:border-blue-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {navigatingMode === 'upload' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Opening Uploader...</span>
            </>
          ) : (
            <>
              <UploadCloud className="h-4 w-4 text-blue-600" />
              <span>Upload Print File (PDF/CDR)</span>
            </>
          )}
        </button>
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
