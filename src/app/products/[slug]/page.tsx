import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { fetchTemplatesForCategory } from '@/config/designTemplates';
import { getProductPreviewImage } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import ProductDetailWorkspace from '@/components/ProductDetailWorkspace';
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
  const templates = await fetchTemplatesForCategory(supabase, product.category);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 font-medium text-slate-600 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Catalog</span>
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/?category=${encodeURIComponent(product.category)}#catalog`}
          className="inline-flex min-h-[44px] items-center rounded-md px-1 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {product.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-semibold text-slate-900" aria-current="page">
          {product.name}
        </span>
      </nav>

      <ProductDetailWorkspace
        product={product}
        heroImageUrl={heroImageUrl}
        customSpecs={customSpecs}
        templates={templates}
      />
    </div>
  );
}
