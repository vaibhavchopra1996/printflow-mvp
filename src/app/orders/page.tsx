'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  FileCode2,
  FileText,
  Loader2,
  Package,
  Printer,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { downloadGstInvoicePdf } from '@/lib/generateGstInvoicePdf';
import { formatINR } from '@/lib/pricing';
import { fetchSignedReadUrls, resolveStorageDisplayUrl } from '@/lib/storageUrls';
import { createClient } from '@/lib/supabase/client';
import { useCartStore } from '@/store/useCartStore';
import type { Order, OrderStatus, ProductWithVariants } from '@/types/database';

const ORDER_STEPS: {
  key: OrderStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'received', label: 'Order Received', icon: Clock },
  { key: 'printing', label: 'In Press', icon: Printer },
  { key: 'dispatched', label: 'Dispatched', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

const PAYMENT_BADGE_STYLES: Record<string, string> = {
  paid: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  failed: 'bg-red-100 text-red-800 border-red-200',
  refunded: 'bg-slate-200 text-slate-700 border-slate-300',
};

function isImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const clean = url.split('?')[0].toLowerCase();
  return (
    clean.endsWith('.png') ||
    clean.endsWith('.jpg') ||
    clean.endsWith('.jpeg') ||
    clean.endsWith('.webp') ||
    url.startsWith('data:image/')
  );
}

function OrderItemThumb({
  previewUrl,
  fallbackUrl,
  alt,
}: {
  previewUrl?: string | null;
  fallbackUrl?: string | null;
  alt: string;
}) {
  const candidates = Array.from(
    new Set(
      [previewUrl, isImageUrl(fallbackUrl) ? fallbackUrl : null].filter(
        (u): u is string => Boolean(u)
      )
    )
  );
  const [idx, setIdx] = useState(0);
  const currentUrl = candidates[idx];

  if (!currentUrl) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-amber-700">
        <FileCode2 className="h-6 w-6" />
      </div>
    );
  }

  return (
    <img
      src={currentUrl}
      alt={alt}
      onError={() => setIdx((prev) => prev + 1)}
      className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-white object-contain"
    />
  );
}

export default function OrdersPage() {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);

  const [orders, setOrders] = useState<Order[]>([]);
  const [signedUrlMap, setSignedUrlMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [invoiceLoadingId, setInvoiceLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    async function loadOrders() {
      setLoading(true);
      setErrorMsg(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!mounted) return;
      if (!user) {
        setIsSignedIn(false);
        setOrders([]);
        setLoading(false);
        return;
      }

      setIsSignedIn(true);
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!mounted) return;
      if (error) {
        setErrorMsg(error.message);
      } else {
        const fetchedOrders = (data ?? []) as unknown as Order[];
        setOrders(fetchedOrders);
        const allPaths: Array<string | null | undefined> = [];
        for (const o of fetchedOrders) {
          for (const it of o.items ?? []) {
            allPaths.push(
              it.design_file_url,
              it.print_file_url,
              it.print_pdf_url,
              it.raw_artwork_url,
              it.reference_proof_url,
              it.preview_thumbnail_url
            );
          }
        }
        const map = await fetchSignedReadUrls(allPaths);
        if (mounted) {
          setSignedUrlMap(map);
        }
      }
      setLoading(false);
    }

    loadOrders();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION') return;
      loadOrders();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleReOrder(order: Order) {
    setReorderingId(order.id);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const productIds = Array.from(
        new Set(order.items.map((item) => item.product_id))
      );

      const { data: productsData } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .in('id', productIds);

      const productMap = new Map<string, ProductWithVariants>();
      for (const prod of (productsData ?? []) as unknown as ProductWithVariants[]) {
        productMap.set(prod.id, prod);
      }

      for (const item of order.items) {
        const liveProduct = productMap.get(item.product_id);
        const liveVariant = liveProduct?.product_variants.find(
          (v) => v.id === item.variant_id
        );

        const basePrice = liveProduct
          ? Number(liveProduct.base_unit_price)
          : item.unit_rate;
        const modifier = liveVariant ? Number(liveVariant.price_modifier) : 0;
        const slabs = liveProduct?.quantity_slabs ?? [
          { qty: item.quantity, discount_pct: 0 },
        ];

        addItem({
          product_id: item.product_id,
          product_slug: item.product_slug,
          product_name: item.product_name,
          variant_id: item.variant_id,
          variant_label: item.variant_label,
          paper_gsm: item.paper_gsm,
          finish: item.finish,
          dimensions: item.dimensions,
          base_unit_price: basePrice,
          variant_price_modifier: modifier,
          quantity_slabs: slabs,
          quantity: item.quantity,
          design_file_url: item.print_file_url ?? item.design_file_url,
          print_file_url: item.print_file_url ?? item.design_file_url,
          design_file_name: item.design_file_name,
          design_source: item.design_source,
          preview_thumbnail_url: item.preview_thumbnail_url ?? null,
          canvas_json: item.canvas_json ?? null,
        });
      }

      router.push('/cart');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to re-order items.'
      );
      setReorderingId(null);
    }
  }

  async function handleDownloadInvoice(order: Order) {
    setInvoiceLoadingId(order.id);
    setErrorMsg(null);
    try {
      await downloadGstInvoicePdf(order);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate GST invoice PDF.'
      );
    } finally {
      setInvoiceLoadingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Your Print Orders
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track live press status and re-order previous print jobs with 1 click.
        </p>
      </div>

      {loading ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          <span>Loading your order history...</span>
        </div>
      ) : !isSignedIn ? (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <Package className="mx-auto h-12 w-12 text-slate-400" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Sign in to view your saved order history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Use the Login button in the top navigation bar to access your orders,
            tracking steps, and 1-click re-orders.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Browse Print Catalog
          </Link>
        </div>
      ) : errorMsg ? (
        <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Package className="mx-auto h-12 w-12 text-slate-400" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            No orders placed yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Design or upload your first print job to get started.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Start Designing
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {orders.map((order) => {
            const activeStepIndex = ORDER_STEPS.findIndex(
              (s) => s.key === order.order_status
            );

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50 px-6 py-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <div className="text-xs font-semibold uppercase text-slate-500">
                        Order Number
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900">
                        {order.order_number}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase text-slate-500">
                        Placed On
                      </div>
                      <div className="text-sm font-medium text-slate-700">
                        {new Date(order.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase text-slate-500">
                        Total (Incl. GST)
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {formatINR(Number(order.total_amount))}
                        </span>
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                            PAYMENT_BADGE_STYLES[order.payment_status] ??
                            PAYMENT_BADGE_STYLES.pending
                          }`}
                        >
                          {order.payment_status}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.payment_status === 'paid' && (
                      <button
                        type="button"
                        onClick={() => void handleDownloadInvoice(order)}
                        disabled={invoiceLoadingId === order.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60"
                      >
                        {invoiceLoadingId === order.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-blue-600" />
                        )}
                        <span>Download GST Invoice</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleReOrder(order)}
                      disabled={reorderingId === order.id}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-600 disabled:opacity-60"
                    >
                      {reorderingId === order.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>1-Click Re-Order</span>
                    </button>
                  </div>
                </div>

                {/* 4-Step Status Tracker */}
                <div className="border-b border-slate-100 px-6 py-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {ORDER_STEPS.map((step, index) => {
                      const Icon = step.icon;
                      const isCompleted = index <= activeStepIndex;
                      const isCurrent = index === activeStepIndex;

                      return (
                        <div
                          key={step.key}
                          className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                            isCurrent
                              ? 'border-blue-600 bg-blue-50 text-blue-800'
                              : isCompleted
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{step.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Order Items */}
                <div className="divide-y divide-slate-100 px-6">
                  {order.items.map((item, idx) => {
                    const isCdr = item.design_file_name
                      .toLowerCase()
                      .endsWith('.cdr');
                    const resolvedPreview = resolveStorageDisplayUrl(
                      item.preview_thumbnail_url,
                      signedUrlMap
                    );
                    const resolvedFallback = resolveStorageDisplayUrl(
                      item.reference_proof_url ??
                        item.print_file_url ??
                        item.design_file_url,
                      signedUrlMap
                    );
                    const resolvedFileLink =
                      resolveStorageDisplayUrl(item.design_file_url, signedUrlMap) ??
                      item.design_file_url;
                    return (
                      <div
                        key={`${order.id}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <OrderItemThumb
                            previewUrl={resolvedPreview}
                            fallbackUrl={resolvedFallback}
                            alt={item.design_file_name}
                          />
                          <div>
                            <div className="font-bold text-slate-900">
                              {item.product_name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {item.variant_label} &middot; Qty: {item.quantity}
                            </div>
                            <a
                              href={resolvedFileLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-block text-xs font-medium text-blue-600 underline"
                            >
                              {isCdr ? '[CDR] ' : ''}
                              {item.design_file_name}
                            </a>
                          </div>
                        </div>

                        <div className="text-right font-bold text-slate-900">
                          {formatINR(Number(item.line_total))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
