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

      <ProductDetailWorkspace
        product={product}
        heroImageUrl={heroImageUrl}
        customSpecs={customSpecs}
        templates={templates}
      />
    </div>
  );
}
