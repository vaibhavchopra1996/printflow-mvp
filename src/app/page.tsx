import Link from 'next/link';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Coffee,
  CreditCard,
  FileText,
  Flag,
  Layers,
  Palette,
  Shirt,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatINR } from '@/lib/pricing';
import type { ProductCategory, ProductWithVariants } from '@/types/database';

export const dynamic = 'force-dynamic';

interface CategoryMeta {
  slug: ProductCategory;
  label: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CATEGORY_CARDS: CategoryMeta[] = [
  {
    slug: 'visiting-cards',
    label: 'Visiting Cards',
    tagline: '350-400 GSM Matte, Velvet & Spot UV',
    icon: CreditCard,
  },
  {
    slug: 't-shirts',
    label: 'T-Shirts',
    tagline: 'Combed Cotton DTG & Screen Prints',
    icon: Shirt,
  },
  {
    slug: 'mugs',
    label: 'Mugs',
    tagline: 'Wrap-around Sublimation & Magic Mugs',
    icon: Coffee,
  },
  {
    slug: 'banners',
    label: 'Banners',
    tagline: 'Star Flex & Vinyl Wide-Format Prints',
    icon: Flag,
  },
  {
    slug: 'brochures',
    label: 'Brochures',
    tagline: 'Tri-Fold & Bi-Fold Glossy Catalogs',
    icon: FileText,
  },
];

function isValidCategory(value: string | undefined): value is ProductCategory {
  return (
    value === 'visiting-cards' ||
    value === 't-shirts' ||
    value === 'mugs' ||
    value === 'banners' ||
    value === 'brochures'
  );
}

function getCategoryLabel(category: ProductCategory): string {
  return CATEGORY_CARDS.find((item) => item.slug === category)?.label ?? category;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { category?: string };
}) {
  const activeCategory = isValidCategory(searchParams?.category)
    ? searchParams.category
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
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-blue-300">
                <Sparkles className="h-3.5 w-3.5" />
                Commercial Print-on-Demand &amp; 2D Studio
              </div>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                Design Press-Ready Prints Online.{' '}
                <span className="text-blue-400">Save Big on Bulk Slabs.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Customize visiting cards, apparel, mugs, banners, and brochures in our
                live 2D studio with bleed-safe guides, or upload print-ready PDF, PNG,
                JPG, and CorelDRAW (.cdr) artwork with instant 18% GST pricing.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#catalog"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500"
                >
                  <span>Explore Print Catalog</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/?category=visiting-cards#catalog"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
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
                      Interactive 2D Studio
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Add text, custom fonts, brand logos &amp; export 3x high-DPI PNG
                      inside red bleed safe-zones.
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
                      Real-Time GSM, Finish &amp; Slab Tiers
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Automatic bulk discount slabs up to 30% off with transparent 18%
                      GST breakdown.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Grid */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Browse by Print Category
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a product category to filter available press substrates and sizes.
            </p>
          </div>
          {activeCategory && (
            <Link
              href="/#catalog"
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              Show All Categories
            </Link>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Link
            href="/#catalog"
            className={`group flex flex-col justify-between rounded-xl border p-4 transition ${
              activeCategory === null
                ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  activeCategory === null
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700'
                }`}
              >
                <Layers className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <div className="text-sm font-bold text-slate-900">All Products</div>
              <div className="mt-0.5 text-xs text-slate-500">Full catalog</div>
            </div>
          </Link>

          {CATEGORY_CARDS.map((cat) => {
            const Icon = cat.icon;
            const isSelected = activeCategory === cat.slug;
            return (
              <Link
                key={cat.slug}
                href={`/?category=${cat.slug}#catalog`}
                className={`group flex flex-col justify-between rounded-xl border p-4 transition ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      isSelected
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="mt-4">
                  <div className="text-sm font-bold text-slate-900">{cat.label}</div>
                  <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                    {cat.tagline}
                  </div>
                </div>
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
              {activeCategory
                ? `${getCategoryLabel(activeCategory)} Catalog`
                : 'Featured Print Products'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {products.length} {products.length === 1 ? 'product' : 'products'} available
              for online customization or press-ready upload.
            </p>
          </div>
        </div>

        {fetchError ? (
          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <p className="font-semibold">Unable to load products from Supabase</p>
            <p className="mt-1 text-amber-800">{fetchError}</p>
            <p className="mt-2 text-xs text-amber-700">
              Ensure <code>NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
              <code>supabase/schema.sql</code> are configured.
            </p>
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
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                View All Products
              </Link>
              <Link
                href="/admin"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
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
              const startingSlabQty =
                product.quantity_slabs && product.quantity_slabs.length > 0
                  ? Math.min(...product.quantity_slabs.map((s) => s.qty))
                  : 1;
              const maxDiscount =
                product.quantity_slabs && product.quantity_slabs.length > 0
                  ? Math.max(...product.quantity_slabs.map((s) => s.discount_pct))
                  : 0;

              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <Link
                    href={`/products/${product.slug}`}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100"
                  >
                    {product.preview_image_url ? (
                      <img
                        src={product.preview_image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                        <Layers className="h-12 w-12" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                      {getCategoryLabel(product.category)}
                    </span>
                    {maxDiscount > 0 && (
                      <span className="absolute right-3 top-3 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow">
                        Up to {maxDiscount}% Bulk Off
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/products/${product.slug}`}>
                        <h3 className="text-lg font-bold text-slate-900 transition group-hover:text-blue-600">
                          {product.name}
                        </h3>
                      </Link>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                      {product.description ||
                        'Custom printed with high-precision color calibration and bulk slab savings.'}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {availableVariants.slice(0, 3).map((variant) => (
                        <span
                          key={variant.id}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"
                        >
                          <CheckCircle2 className="h-3 w-3 text-blue-600" />
                          {variant.paper_gsm} &middot; {variant.finish}
                        </span>
                      ))}
                      {availableVariants.length > 3 && (
                        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">
                          +{availableVariants.length - 3} more
                        </span>
                      )}
                    </div>

                    <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-4">
                      <div>
                        <div className="text-xs font-medium text-slate-500">
                          Starts at (Min {startingSlabQty} pcs)
                        </div>
                        <div className="text-xl font-extrabold text-slate-900">
                          {formatINR(Number(product.base_unit_price))}
                          <span className="text-xs font-normal text-slate-500">
                            {' '}
                            / unit
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/products/${product.slug}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600"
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
