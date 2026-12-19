import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Box,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Layers,
  Mail,
  NotebookPen,
  Package,
  Palette,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Tag,
  Truck,
  UploadCloud,
} from 'lucide-react';
import {
  getProductPreviewImage,
  isValidPrintCategory,
  PRINT_CATEGORIES,
  type PrintCategory,
} from '@/lib/constants';
import { formatINR, sortQuantitySlabs } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/server';
import type { ProductWithVariants } from '@/types/database';

export const dynamic = 'force-dynamic';

const CATEGORY_ICONS: Record<
  PrintCategory,
  React.ComponentType<{ className?: string }>
> = {
  Brochure: FileText,
  Flyers: FileSpreadsheet,
  'Butter Paper': Layers,
  'Visiting Card': CreditCard,
  Diary: BookOpen,
  'Table Calendar': Calendar,
  'Wall Calendar': CalendarDays,
  'Tent Card': Tag,
  'Stickers and Labels': Sparkles,
  Notepad: NotebookPen,
  Envelopes: Mail,
  'Sunboard 3mm and 5mm': StickyNote,
  'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)': Box,
  Catalogue: BookOpen,
  'Hard Bound Book': Package,
  'Carry Bag': ShoppingBag,
};

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { category?: string };
}) {
  const rawCategory = searchParams?.category;
  const activeCategory = isValidPrintCategory(rawCategory)
    ? rawCategory
    : null;

  let products: ProductWithVariants[] = [];
  let fetchError: string | null = null;

  try {
    const supabase = createClient();
    let query = supabase
      .from('products')
      .select('*, product_variants(*)')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (activeCategory) {
      query = query.eq('category', activeCategory);
    }

    const { data, error } = await query;
    if (error) {
      fetchError = error.message;
    } else if (data) {
      products = data as unknown as ProductWithVariants[];
    }
  } catch (err) {
    fetchError =
      err instanceof Error ? err.message : 'Unable to connect to Supabase catalog.';
  }

  return (
    <div className="pb-16">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(37,99,235,0.28),_transparent_55%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Commercial Web-to-Print &amp; 2D Studio
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                  <Truck className="h-3.5 w-3.5" />
                  All India Delivery
                </span>
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                Design Press-Ready Prints Online.{' '}
                <span className="text-blue-400">Save Big on Bulk Slabs.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Customize brochures, visiting cards, mono cartons, carry bags,
                calendars, and stickers in our live 2D studio with shape cutouts, or
                upload press-ready PDF, PNG, JPG, and CorelDRAW (.cdr) files with
                instant 18% GST pricing.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#catalog"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  <span>Explore Print Catalog</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href={`/?category=${encodeURIComponent('Visiting Card')}#catalog`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  <Palette className="h-4 w-4 text-blue-400" />
                  <span>Shop Visiting Cards</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-2xl sm:grid-cols-2 lg:grid-cols-1">
                <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <Palette className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      2D Studio &amp; Shape Cutout Guides
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Design inside live product cutout templates &amp; export 3x
                      high-DPI PNGs with non-printing bleed guides.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <UploadCloud className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Direct PDF &amp; CDR Upload
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Upload up to 25MB press files including native CorelDRAW (.cdr)
                      ready for 1-click press queue download.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:col-span-2 lg:col-span-1">
                  <Award className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Pan-India Commercial Dispatch
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      All India Delivery across 16 commercial print categories with
                      bulk quantity slabs and 18% GST invoicing.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 16 Category Filter Grid */}
      <section
        id="categories"
        className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Browse All 16 Press Categories
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a category to filter commercial print products, packaging, and
              stationery.
            </p>
          </div>
          {activeCategory && (
            <Link
              href="/#catalog"
              className="inline-flex min-h-[44px] items-center rounded-md text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Show All Categories
            </Link>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          <Link
            href="/#catalog"
            aria-current={activeCategory === null ? 'page' : undefined}
            className={`group flex min-h-[44px] items-center gap-2.5 rounded-xl border p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
              activeCategory === null
                ? 'border-blue-600 bg-blue-50/80 shadow-sm ring-1 ring-blue-600'
                : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                activeCategory === null
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700'
              }`}
            >
              <Layers className="h-4 w-4" />
            </span>
            <span className="text-xs font-bold text-slate-900">
              All Categories
            </span>
          </Link>

          {PRINT_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category] ?? Layers;
            const isSelected = activeCategory === category;
            return (
              <Link
                key={category}
                href={`/?category=${encodeURIComponent(category)}#catalog`}
                aria-current={isSelected ? 'page' : undefined}
                className={`group flex min-h-[44px] items-center gap-2.5 rounded-xl border p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/80 shadow-sm ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="line-clamp-2 text-xs font-bold leading-snug text-slate-900">
                  {category}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Product Catalog */}
      <section id="catalog" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {activeCategory ? activeCategory : 'Featured Print Products'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {products.length} {products.length === 1 ? 'product' : 'products'} available
              for online customization or press-ready upload.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <Truck className="h-3.5 w-3.5" />
            All India Delivery
          </span>
        </div>

        {fetchError ? (
          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <p className="font-semibold">Unable to load products from Supabase</p>
            <p className="mt-1 text-amber-800">{fetchError}</p>
          </div>
        ) : products.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Layers className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No products found in this category
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try another category or add new print products from the Admin Panel.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                href="/#catalog"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                View All Products
              </Link>
              <Link
                href="/admin"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Open Admin Catalog
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
              const availableVariants = (product.product_variants ?? []).filter(
                (v) => v.is_available
              );
              const customSpecs = Array.isArray(product.custom_specs)
                ? product.custom_specs.filter((s) => s?.key && s?.value)
                : [];
              const sortedSlabs = sortQuantitySlabs(product.quantity_slabs);
              const startingSlabQty = sortedSlabs[0]?.qty ?? 1;
              const maxDiscount = Math.max(
                0,
                ...sortedSlabs.map((s) => s.discount_pct)
              );
              const cardImageUrl = getProductPreviewImage(
                product.category,
                product.preview_image_url
              );

              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <Link
                    href={`/products/${product.slug}`}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                  >
                    {cardImageUrl ? (
                      <img
                        src={cardImageUrl}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                        <Layers className="h-12 w-12" />
                      </div>
                    )}
                    <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                      <span className="min-w-0 truncate rounded-full bg-slate-900/85 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                        {product.category}
                      </span>
                      {maxDiscount > 0 && (
                        <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-1 text-xs font-bold tabular-nums text-white shadow">
                          Up to {maxDiscount}% Off
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/products/${product.slug}`}
                        className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                      >
                        <h3 className="text-lg font-bold text-slate-900 transition group-hover:text-blue-600">
                          {product.name}
                        </h3>
                      </Link>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                      {product.description ||
                        'Custom printed with high-precision color calibration and bulk slab savings.'}
                    </p>

                    {customSpecs.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {customSpecs.slice(0, 3).map((spec, idx) => (
                          <span
                            key={`${spec.key}-${idx}`}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700"
                          >
                            <span className="font-bold text-slate-900">
                              {spec.key}:
                            </span>{' '}
                            <span>{spec.value}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {availableVariants.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {availableVariants.slice(0, 2).map((variant) => (
                          <span
                            key={variant.id}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800"
                          >
                            <CheckCircle2 className="h-3 w-3 text-blue-600" />
                            {variant.paper_gsm} &middot; {variant.finish}
                          </span>
                        ))}
                        {availableVariants.length > 2 && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            +{availableVariants.length - 2} variants
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-slate-100 pt-4">
                      <div>
                        <div className="text-xs font-medium tabular-nums text-slate-500">
                          Starts at (Min {startingSlabQty} pcs)
                        </div>
                        <div className="text-xl font-extrabold tabular-nums text-slate-900">
                          {formatINR(Number(product.base_unit_price))}
                          <span className="text-xs font-normal text-slate-500">
                            {' '}
                            / unit
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/products/${product.slug}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                      >
                        <span>Configure</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
