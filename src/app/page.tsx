import { Suspense } from 'react';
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

function getCategoryShortLabel(category: string): string {
  if (category.startsWith('Mono Carton')) return 'Mono Carton';
  if (category === 'Sunboard 3mm and 5mm') return 'Sunboard';
  if (category === 'Stickers and Labels') return 'Stickers & Labels';
  return category;
}

function CatalogGridSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading print catalog"
      className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
        </div>
        <div className="h-6 w-32 animate-pulse rounded-full bg-emerald-50 motion-reduce:animate-none" />
      </div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((card) => (
          <div
            key={card}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />
            <div className="mt-4 h-5 w-2/3 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
            <div className="mt-2 h-4 w-full animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
            <div className="mt-4 flex items-center justify-between pt-3">
              <div className="h-6 w-20 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
              <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

async function CatalogSection({
  activeCategory,
}: {
  activeCategory: PrintCategory | null;
}) {
  let products: ProductWithVariants[] = [];
  let fetchError: string | null = null;

  try {
    const supabase = createClient();
    let query = supabase
      .from('products')
      .select('*, product_variants(*)')
      .eq('is_active', true)
      .not('name', 'ilike', '%[QA-E2E]%')
      .order('created_at', { ascending: true });

    if (activeCategory) {
      query = query.eq('category', activeCategory);
    } else {
      query = query.limit(12);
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
    <section id="catalog" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {activeCategory ? getCategoryShortLabel(activeCategory) : 'Featured Print Products'}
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
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_-3px_rgba(9,13,22,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-300/80 hover:shadow-[0_22px_40px_-12px_rgba(9,13,22,0.14)] motion-reduce:transform-none motion-reduce:transition-none"
              >
                <Link
                  href={`/products/${product.slug}`}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-[#F4F3EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                >
                  {cardImageUrl ? (
                    <img
                      src={cardImageUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                      <Layers className="h-12 w-12" />
                    </div>
                  )}
                  <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <span
                      title={product.category}
                      className="min-w-0 truncate rounded-full bg-[#090D16]/85 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm"
                    >
                      {getCategoryShortLabel(product.category)}
                    </span>
                    {maxDiscount > 0 && (
                      <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-1 text-xs font-bold tabular-nums text-white shadow-sm">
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
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#090D16] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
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
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { category?: string };
}) {
  const rawCategory = searchParams?.category;
  const activeCategory = isValidPrintCategory(rawCategory)
    ? rawCategory
    : null;

  const categoryCounts = new Map<string, number>();
  let totalPublishedCount = 0;
  try {
    const supabase = createClient();
    const { data: publishedRows } = await supabase
      .from('products')
      .select('category')
      .eq('is_active', true)
      .not('name', 'ilike', '%[QA-E2E]%');

    if (publishedRows) {
      for (const row of publishedRows) {
        const cat = (row as { category?: string }).category;
        if (!cat) continue;
        categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
        totalPublishedCount += 1;
      }
    }
  } catch {
    // Gracefully render category navigation without counts if query fails
  }

  return (
    <div className="pb-16">
      {/* Hero Showroom Banner */}
      <section className="relative overflow-hidden bg-[#090D16] text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(29,78,216,0.34),_transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(217,119,6,0.16),_transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-200">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Commercial Press &middot; All India Delivery
              </span>

              <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.35rem]">
                Design Press-Ready Prints.{' '}
                <span className="block text-blue-400">Save Big in Bulk.</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Customize brochures, visiting cards, mono cartons, carry bags,
                calendars, and stickers in our live 2D studio with shape cutouts, or
                upload press-ready PDF, PNG, JPG, and CorelDRAW (.cdr) files with
                instant 18% GST pricing.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#catalog"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(37,99,235,0.55)] transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
                >
                  <span>Explore Print Catalog</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href={`/?category=${encodeURIComponent('Visiting Card')}#catalog`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-6 py-3.5 text-sm font-semibold text-slate-100 backdrop-blur-sm transition hover:border-amber-400/40 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
                >
                  <Palette className="h-4 w-4 text-amber-400" />
                  <span>Shop Visiting Cards</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.65)] backdrop-blur-sm">
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Tactile Print Sample Stack
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    Premium Finishes
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-[#0d1424]/90 p-4 shadow-sm">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300 ring-1 ring-blue-400/20">
                      <Palette className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        350 GSM Matte Art Stock
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        Velvety glare-free cards with live cutout guides &amp; 3x
                        high-DPI PNG proofs.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-xl border border-amber-400/20 bg-[#0d1424]/90 p-4 shadow-sm">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/25">
                      <Award className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Spot UV &amp; Gold Foil
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        Executive raised textures and metallic foil finishes with
                        calibrated color accuracy.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-[#0d1424]/90 p-4 shadow-sm sm:col-span-2 lg:col-span-1">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/20">
                      <UploadCloud className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Custom Packaging &amp; CDR Upload
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        Mono cartons, carry bags &amp; direct 25MB PDF / CorelDRAW
                        (.cdr) press files.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Elevated Trust Strip */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-xs font-semibold text-slate-200 backdrop-blur-sm sm:justify-between">
            <span className="inline-flex items-center gap-2">
              <Truck className="h-4 w-4 text-emerald-400" />
              Pan-India Express Delivery
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
              300 DPI Press-Ready Check
            </span>
            <span className="inline-flex items-center gap-2">
              <Award className="h-4 w-4 text-blue-400" />
              18% GST Invoice
            </span>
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
              Browse All {PRINT_CATEGORIES.length} Press Categories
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

        <div className="mt-6 flex flex-nowrap gap-2.5 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 md:grid-cols-4 lg:grid-cols-6">
          <Link
            href="/#catalog"
            aria-current={activeCategory === null ? 'page' : undefined}
            className={`group flex min-h-[44px] shrink-0 items-center gap-2 rounded-2xl border px-3 py-2.5 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none sm:shrink sm:gap-2.5 sm:p-3 ${
              activeCategory === null
                ? 'border-blue-700 bg-blue-50/70 shadow-[0_8px_24px_-10px_rgba(29,78,216,0.28)] ring-1 ring-blue-700'
                : 'border-slate-200/80 bg-white shadow-[0_2px_12px_-3px_rgba(9,13,22,0.06)] hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_18px_32px_-12px_rgba(9,13,22,0.13)]'
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8 ${
                activeCategory === null
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700'
              }`}
            >
              <Layers className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </span>
            <span className="whitespace-nowrap text-xs font-bold text-slate-900 sm:whitespace-normal">
              All ({totalPublishedCount})
            </span>
          </Link>

          {PRINT_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICONS[category] ?? Layers;
            const isSelected = activeCategory === category;
            const shortLabel = getCategoryShortLabel(category);
            const catCount = categoryCounts.get(category) ?? 0;
            return (
              <Link
                key={category}
                href={`/?category=${encodeURIComponent(category)}#catalog`}
                title={category}
                aria-current={isSelected ? 'page' : undefined}
                className={`group flex min-h-[44px] shrink-0 items-center gap-2 rounded-2xl border px-3 py-2.5 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none sm:shrink sm:gap-2.5 sm:p-3 ${
                  isSelected
                    ? 'border-blue-700 bg-blue-50/70 shadow-[0_8px_24px_-10px_rgba(29,78,216,0.28)] ring-1 ring-blue-700'
                    : 'border-slate-200/80 bg-white shadow-[0_2px_12px_-3px_rgba(9,13,22,0.06)] hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_18px_32px_-12px_rgba(9,13,22,0.13)]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8 ${
                    isSelected
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="whitespace-nowrap text-xs font-bold leading-snug text-slate-900 sm:whitespace-normal">
                  {shortLabel}
                  {catCount > 0 && (
                    <span className="ml-1 font-medium tabular-nums text-slate-500">
                      ({catCount})
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Product Catalog (SSR streamed via Suspense) */}
      <Suspense fallback={<CatalogGridSkeleton />}>
        <CatalogSection activeCategory={activeCategory} />
      </Suspense>
    </div>
  );
}
