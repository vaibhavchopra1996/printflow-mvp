import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Layers, Maximize2, ShieldCheck, Truck } from 'lucide-react';
import { getProductPreviewImage } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import ProductConfigurator from '@/components/ProductConfigurator';
import type { ProductWithVariants } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(*)')
    .eq('slug', params.slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const product = data as unknown as ProductWithVariants;
  const customSpecs = Array.isArray(product.custom_specs)
    ? product.custom_specs.filter((s) => s?.key && s?.value)
    : [];
  const heroImageUrl = getProductPreviewImage(
    product.category,
    product.preview_image_url
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Catalog</span>
        </Link>
        <span>/</span>
        <Link
          href={`/?category=${encodeURIComponent(product.category)}#catalog`}
          className="hover:text-blue-600"
        >
          {product.category}
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-900">{product.name}</span>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left Column: Product Showcase & Specs */}
        <div className="space-y-6 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="relative aspect-[4/3] w-full bg-slate-100">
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
              <span className="absolute bottom-3 left-3 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                Canvas: {product.canvas_width_px} &times; {product.canvas_height_px} px
              </span>
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700">
                  {product.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <Truck className="h-3.5 w-3.5" />
                  All India Delivery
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
                  <div className="border-b border-slate-200 bg-slate-100/70 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                    Print Specifications
                  </div>
                  <dl className="divide-y divide-slate-200 text-xs">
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
                <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
                  <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <div>
                    <div className="font-bold text-slate-900">Bleed Safe-Zone</div>
                    <div className="mt-0.5 text-slate-500">
                      Built-in 24px non-printing bleed margin in 2D Studio
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="font-bold text-slate-900">3x High-DPI Export</div>
                    <div className="mt-0.5 text-slate-500">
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
        <div className="lg:col-span-7">
          <ProductConfigurator product={product} />
        </div>
      </div>
    </div>
  );
}
