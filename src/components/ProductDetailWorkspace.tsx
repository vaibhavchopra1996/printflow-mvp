'use client';

import React, { useCallback, useState } from 'react';
import { CheckCircle2, ChevronDown, Layers, Maximize2, ShieldCheck, Truck } from 'lucide-react';
import ProductConfigurator, {
  type ActivePdpSpecs,
} from '@/components/ProductConfigurator';
import TemplateGallery from '@/components/TemplateGallery';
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
  templates,
}: ProductDetailWorkspaceProps) {
  const [activeSpecs, setActiveSpecs] = useState<ActivePdpSpecs>({
    variantId: product.product_variants?.[0]?.id ?? '',
    quantity: product.quantity_slabs?.[0]?.qty ?? 100,
    sizeTag: null,
    foldTag: null,
    shapeTag: null,
    materialTag: product.product_variants?.[0]?.paper_gsm ?? null,
    brochureFold: 'bi-fold',
    brochureSize: 'DL',
    dieCutShape: 'none',
  });

  const [specsExpandedMobile, setSpecsExpandedMobile] = useState(false);

  const handleActiveSpecsChange = useCallback((specs: ActivePdpSpecs) => {
    setActiveSpecs(specs);
  }, []);

  return (
    <>
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left Column: Product Showcase & Specs */}
        <div className="space-y-6 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_30px_-12px_rgba(9,13,22,0.08)]">
            <div className="relative aspect-[4/3] w-full bg-[#F4F3EF]">
              {heroImageUrl ? (
                <img
                  src={heroImageUrl}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <Layers className="h-16 w-16" />
                </div>
              )}
              <span className="absolute bottom-3 left-3 rounded-lg bg-[#090D16]/85 px-3 py-1.5 text-xs font-semibold tabular-nums text-white backdrop-blur-sm">
                Canvas: {product.canvas_width_px} &times; {product.canvas_height_px} px
              </span>
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 ring-1 ring-blue-200/70">
                  {product.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                  <Truck className="h-3.5 w-3.5" />
                  All India Delivery
                </span>
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Premium Stock
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {product.name}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {product.description ||
                  'Commercial-grade full-color printing with calibrated bleed guides and tiered bulk savings.'}
              </p>

              {customSpecs.length > 0 && (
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
                    {customSpecs.map((spec, idx) => (
                      <div
                        key={`${spec.key}-${idx}`}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <dt className="font-semibold text-slate-600">{spec.key}</dt>
                        <dd className="text-right font-bold text-slate-900">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {product.template_png_url && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs font-semibold text-blue-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                  <span>2D Studio Shape Cutout Template Included</span>
                </div>
              )}

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 text-xs">
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#FAF9F6] p-3.5">
                  <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <div>
                    <div className="font-bold text-slate-900">Bleed Safe-Zone</div>
                    <div className="mt-0.5 text-slate-600">
                      Calibrated non-printing bleed &amp; safety guides in 2D Studio
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#FAF9F6] p-3.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <div className="font-bold text-slate-900">3x High-DPI Export</div>
                    <div className="mt-0.5 text-slate-600">
                      Press-grade 300+ DPI equivalent output or direct CDR/PDF
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Instant slab discount recalculation</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>18% GST invoice included at checkout</span>
                </div>
              </div>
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

      {/* Compact Sticky Mobile Summary Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-[0_-4px_16px_rgba(9,13,22,0.08)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-900">
              {product.name}
            </div>
            <div className="truncate text-[11px] font-medium tabular-nums text-slate-600">
              {activeSpecs.materialTag ?? 'Standard'} &middot; {activeSpecs.quantity} pcs
            </div>
          </div>
          <a
            href="#pdp-configurator"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Configure
          </a>
        </div>
      </div>

      {/* Module 10: Pre-Made Template Gallery synced with active PDP specs */}
      <TemplateGallery
        product={product}
        templates={templates}
        activeVariantId={activeSpecs.variantId}
        quantity={activeSpecs.quantity}
        sizeTag={activeSpecs.sizeTag}
        foldTag={activeSpecs.foldTag}
        shapeTag={activeSpecs.shapeTag}
        materialTag={activeSpecs.materialTag}
        brochureFold={activeSpecs.brochureFold}
        dieCutShape={activeSpecs.dieCutShape}
      />
    </>
  );
}
