import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import StudioWorkspace from '@/components/StudioWorkspace';
import type { ProductWithVariants } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function StudioPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams?: {
    variantId?: string;
    qty?: string;
    tab?: string;
    reEdit?: string;
    fold?: string;
    brochureSize?: string;
  };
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
  const parsedQty = searchParams?.qty ? parseInt(searchParams.qty, 10) : undefined;
  const initialTab = searchParams?.tab === 'upload' ? 'upload' : 'studio';
  const initialFold =
    searchParams?.fold === 'bi-fold' ||
    searchParams?.fold === 'tri-fold' ||
    searchParams?.fold === 'z-fold'
      ? searchParams.fold
      : undefined;

  return (
    <StudioWorkspace
      product={product}
      initialVariantId={searchParams?.variantId}
      initialQty={parsedQty && Number.isFinite(parsedQty) ? parsedQty : undefined}
      initialTab={initialTab}
      initialFold={initialFold}
      reEditMode={searchParams?.reEdit === '1'}
    />
  );
}
