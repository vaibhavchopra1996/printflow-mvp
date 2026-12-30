'use client';

import React, { useCallback, useState } from 'react';
import { CheckCircle2, ChevronDown, Layers, ShieldCheck } from 'lucide-react';
import ProductConfigurator, {
  type ActivePdpSpecs,
} from '@/components/ProductConfigurator';
import { formatINR } from '@/lib/pricing';
import type { DesignTemplate } from '@/config/designTemplates';
import type { CustomSpec, ProductWithVariants } from '@/types/database';

interface ProductDetailWorkspaceProps {
  product: ProductWithVariants;
  heroImageUrl: string | null;
  customSpecs: CustomSpec[];
  templates: DesignTemplate[];
}

export default function ProductDetailWorkspace({
  product,
  heroImageUrl,
  customSpecs,
}: ProductDetailWorkspaceProps) {
  const initialVariant = product.product_variants?.[0] ?? null;
  const initialQty = product.quantity_slabs?.[0]?.qty ?? 100;
  const initialUnitRate =
    Number(product.base_unit_price) + Number(initialVariant?.price_modifier ?? 0);
  const initialTotalInclGst = initialUnitRate * initialQty * 1.18;

  const [activeSpecs, setActiveSpecs] = useState<ActivePdpSpecs>({
    variantId: initialVariant?.id ?? '',
    quantity: initialQty,
    unitRate: initialUnitRate,
    totalAmount: initialTotalInclGst,
    sizeTag: null,
    foldTag: null,
    shapeTag: null,
    materialTag: initialVariant?.paper_gsm ?? null,
    brochureFold: 'bi-fold',
    brochureSize: 'DL',
    dieCutShape: 'none',
    isReady: Boolean(initialVariant || (product.product_variants?.length ?? 0) === 0),
  });

  const [specsExpandedMobile, setSpecsExpandedMobile] = useState(false);

  const handleActiveSpecsChange = useCallback((specs: ActivePdpSpecs) => {
    setActiveSpecs(specs);
  }, []);

  const specRows: CustomSpec[] = [
    ...customSpecs,
    {
      key: 'Canvas',
      value: `${product.canvas_width_px} × ${product.canvas_height_px} px`,
    },
  ];

  function handleMobileCtaClick() {
    const missingEl = document.querySelector<HTMLElement>(
      '[data-missing-option="true"]'
    );
    const target = missingEl ?? document.getElementById('pdp-configurator');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <div className="grid gap-10 pb-20 lg:grid-cols-12 lg:pb-0">
        {/* Left Column: Product Showcase & Specs */}
        <div className="space-y-6 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_30px_-12px_rgba(9,13,22,0.08)]">
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-slate-100 p-6">
              {heroImageUrl ? (
                <img
                  src={heroImageUrl}
                  alt={product.name}
                  className="max-h-full max-w-full object-contain drop-shadow-md"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <Layers className="h-16 w-16" />
                </div>
              )}
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 ring-1 ring-blue-200/70">
                  {product.category}
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {product.name}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {product.description ||
                  'Commercial-grade full-color printing with calibrated bleed guides and tiered bulk savings.'}
              </p>

              {/* Print Specifications (includes Canvas px dimensions) */}
              <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setSpecsExpandedMobile((prev) => !prev)}
                  aria-expanded={specsExpandedMobile}
                  className="flex min-h-[44px] w-full items-center justify-between border-b border-slate-200 bg-slate-100/70 px-3.5 py-2 text-left text-xs font-bold uppercase tracking-wider text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 lg:pointer-events-none"
                >
                  <span>Print Specifications</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform lg:hidden ${
                      specsExpandedMobile ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <dl
                  className={`divide-y divide-slate-200 text-xs ${
                    specsExpandedMobile ? 'block' : 'hidden lg:block'
                  }`}
                >
                  {specRows.map((spec, idx) => (
                    <div
                      key={`${spec.key}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <dt className="font-semibold text-slate-600">{spec.key}</dt>
                      <dd className="text-right font-bold tabular-nums text-slate-900">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {product.template_png_url && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs font-semibold text-blue-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                  <span>2D Studio Shape Cutout Template Included</span>
                </div>
              )}

              {/* Compact Quality & Tax Summary Accordion */}
              <details className="group mt-5 rounded-xl border border-slate-200 bg-[#FAF9F6] text-xs">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span>300+ DPI &middot; Bleed Guides &middot; 18% GST Invoice</span>
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-1.5 border-t border-slate-200 px-3.5 py-3 text-slate-600">
                  <p>
                    <strong className="text-slate-800">300+ DPI Export:</strong> Press-grade
                    3x PNG output or direct CDR/PDF upload.
                  </p>
                  <p>
                    <strong className="text-slate-800">Bleed Safe-Zone:</strong> Calibrated
                    non-printing guides in the 2D Studio.
                  </p>
                  <p>
                    <strong className="text-slate-800">GST Ready:</strong> Instant slab
                    discounts and downloadable 18% GST invoice.
                  </p>
                </div>
              </details>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Configurator */}
        <div id="pdp-configurator" className="lg:col-span-7">
          <ProductConfigurator
            product={product}
            onActiveSpecsChange={handleActiveSpecsChange}
          />
        </div>
      </div>

      {/* Reactive Sticky Mobile Summary Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(9,13,22,0.08)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-extrabold tabular-nums text-slate-900">
                {formatINR(activeSpecs.totalAmount)}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                incl. GST
              </span>
            </div>
            <div className="truncate text-[11px] font-medium tabular-nums text-slate-600">
              {formatINR(activeSpecs.unitRate)} / pc &middot; {activeSpecs.quantity} pcs
            </div>
          </div>
          <button
            type="button"
            onClick={handleMobileCtaClick}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {activeSpecs.isReady ? 'Choose Artwork' : 'Select Options'}
          </button>
        </div>
      </div>
    </>
  );
}
