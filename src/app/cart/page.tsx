'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  FileCode2,
  FileText,
  Layers,
  Minus,
  Palette,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import ProductMockupFrame from '@/components/ProductMockupFrame';
import { formatINR, roundCurrency } from '@/lib/pricing';
import { resolveStorageDisplayUrl } from '@/lib/storageUrls';
import { useCartStore } from '@/store/useCartStore';

const MAX_CART_QTY = 100000;

function CartQtyInput({
  quantity,
  onCommit,
}: {
  quantity: number;
  onCommit: (nextQty: number) => void;
}) {
  const [draft, setDraft] = useState<string>(String(quantity));

  useEffect(() => {
    setDraft(String(quantity));
  }, [quantity]);

  function handleChange(rawValue: string) {
    // Strip minus signs and all non-digits before parsing (G3-1)
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (digitsOnly === '') {
      setDraft('');
      return;
    }
    const parsed = parseInt(digitsOnly, 10);
    if (!Number.isFinite(parsed)) {
      setDraft('');
      return;
    }
    if (parsed > MAX_CART_QTY) {
      setDraft(String(MAX_CART_QTY));
      onCommit(MAX_CART_QTY);
      return;
    }
    setDraft(digitsOnly);
    if (parsed >= 1) {
      onCommit(parsed);
    }
  }

  function handleCommit() {
    const parsed = parseInt(draft, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.min(MAX_CART_QTY, Math.max(1, parsed))
      : 1;
    setDraft(String(clamped));
    onCommit(clamped);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label="Item quantity"
      value={draft}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
      className="w-20 border-x border-slate-200 py-1 text-center text-xs font-bold tabular-nums text-slate-900 focus:outline-none"
    />
  );
}

export default function CartPage() {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const setReEditDraft = useCartStore((state) => state.setReEditDraft);

  const summary = useMemo(() => {
    const subtotal = roundCurrency(
      items.reduce((acc, item) => acc + item.subtotal, 0)
    );
    const gstAmount = roundCurrency(
      items.reduce((acc, item) => acc + item.gst_amount, 0)
    );
    const totalAmount = roundCurrency(subtotal + gstAmount);
    return { subtotal, gstAmount, totalAmount };
  }, [items]);

  if (!hasHydrated) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Your Print Cart
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review artwork attachments, bulk quantities, and 18% GST totals before
            checkout.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Cart</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center sm:px-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            Your cart is currently empty
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Configure a print product and customize your design in the 2D Studio or
            upload press-ready files.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <span>Browse Print Catalog</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <div className="mx-auto mt-8 max-w-3xl border-t border-slate-100 pt-6">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Popular Categories
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Visiting Cards', category: 'Visiting Card' },
                { label: 'Brochures', category: 'Brochure' },
                { label: 'Flyers', category: 'Flyers' },
                { label: 'Stickers & Labels', category: 'Stickers and Labels' },
              ].map((cat) => (
                <Link
                  key={cat.category}
                  href={`/?category=${encodeURIComponent(cat.category)}#catalog`}
                  className="flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-center text-xs font-bold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <span>{cat.label}</span>
                  <span className="mt-0.5 text-[11px] font-medium text-slate-500">
                    Explore &rarr;
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Cart Line Items */}
          <div className="space-y-4 lg:col-span-8">
            {items.map((item) => {
              const lowerName = item.design_file_name.toLowerCase();
              const isCdr = lowerName.endsWith('.cdr');
              const isPdf = lowerName.endsWith('.pdf');
              const shapeMask =
                item.shape_mask ??
                ((item.canvas_json as { shape_mask?: string } | null | undefined)
                  ?.shape_mask ??
                  null);
              const exportedPages =
                item.exported_pages ??
                ((
                  item.canvas_json as {
                    exported_pages?: Array<{
                      id: string;
                      label: string;
                      url: string;
                      rawArtworkUrl?: string;
                      referenceProofUrl?: string;
                    }>;
                  } | null | undefined
                )?.exported_pages ??
                  []);

              const isAlreadyMergedProof = Boolean(
                item.reference_proof_url ||
                  (
                    item.canvas_json as
                      | { reference_proof_url?: string }
                      | null
                      | undefined
                  )?.reference_proof_url ||
                  exportedPages.some((p) => Boolean(p.referenceProofUrl)) ||
                  item.preview_thumbnail_url?.includes('-reference-proof-') ||
                  item.product_category === 'Carry Bag' ||
                  item.product_category === 'Diary'
              );

              const resolvedPreviewUrl = resolveStorageDisplayUrl(
                item.preview_thumbnail_url
              );
              const resolvedPrintFileUrl =
                resolveStorageDisplayUrl(
                  item.print_file_url ?? item.design_file_url
                ) ??
                item.print_file_url ??
                item.design_file_url;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row"
                >
                  {/* Category-Specific Mockup Thumbnail or File Badge */}
                  <div className="flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:w-36">
                    {resolvedPreviewUrl ? (
                      <ProductMockupFrame
                        category={item.product_category}
                        imageUrl={resolvedPreviewUrl}
                        alt={item.design_file_name}
                        exportedPages={exportedPages}
                        shapeMask={shapeMask}
                        isAlreadyMergedProof={isAlreadyMergedProof}
                        size="sm"
                      />
                    ) : isCdr ? (
                      <div className="flex flex-col items-center gap-1 text-amber-700">
                        <FileCode2 className="h-8 w-8" />
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                          .CDR File
                        </span>
                      </div>
                    ) : isPdf ? (
                      <div className="flex flex-col items-center gap-1 text-blue-700">
                        <FileText className="h-8 w-8" />
                        <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                          .PDF File
                        </span>
                      </div>
                    ) : (
                      <Layers className="h-8 w-8 text-slate-400" />
                    )}
                  </div>

                  {/* Item Details */}
                  <div className="flex flex-1 flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/products/${item.product_slug}`}
                          className="text-base font-bold text-slate-900 hover:text-blue-600"
                        >
                          {item.product_name}
                        </Link>
                        <p className="mt-0.5 text-xs font-medium text-slate-600">
                          {item.variant_label}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                            {item.design_source === 'studio'
                              ? '2D Studio (3x PNG)'
                              : 'Direct Upload'}
                          </span>
                          <a
                            href={resolvedPrintFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="max-w-[220px] truncate font-medium text-blue-600 underline"
                          >
                            {item.design_file_name}
                          </a>
                          {exportedPages.length > 1 && (
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {exportedPages.length} pages/sides
                            </span>
                          )}
                          {item.design_source === 'studio' && item.product_slug && (
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  setReEditDraft({
                                    product_slug: item.product_slug,
                                    variant_id: item.variant_id,
                                    quantity: Math.min(
                                      MAX_CART_QTY,
                                      Math.max(1, item.quantity)
                                    ),
                                    canvas_json: item.canvas_json ?? null,
                                    cart_item_id: item.id,
                                  });
                                } catch {
                                  // Guard against localStorage quota exceeded on large multi-page canvas JSON
                                }
                                const targetUrl = `/studio/${encodeURIComponent(
                                  item.product_slug
                                )}?variantId=${encodeURIComponent(
                                  item.variant_id
                                )}&qty=${Math.min(
                                  MAX_CART_QTY,
                                  Math.max(1, item.quantity)
                                )}&reEdit=1`;
                                router.push(targetUrl);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <Palette className="h-3 w-3" />
                              <span>Re-Edit Design</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${item.product_name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500">
                          Qty:
                        </span>
                        <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.id, Math.max(1, item.quantity - 10))
                            }
                            className="p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <CartQtyInput
                            quantity={item.quantity}
                            onCommit={(nextQty) =>
                              updateQuantity(item.id, nextQty)
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(
                                item.id,
                                Math.min(MAX_CART_QTY, item.quantity + 10)
                              )
                            }
                            className="p-1.5 text-slate-600 hover:bg-slate-100"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-xs tabular-nums text-slate-500">
                          @ {formatINR(item.unit_rate)}/pc
                        </span>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-extrabold tabular-nums text-slate-900">
                          {formatINR(item.subtotal)}
                        </div>
                        <div className="text-[11px] tabular-nums text-slate-500">
                          + {formatINR(item.gst_amount)} GST (18%)
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Cart Totals Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Order Summary
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  <Truck className="h-3 w-3" />
                  All India Delivery
                </span>
              </div>

              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Items ({items.length})</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatINR(summary.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%)</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatINR(summary.gstAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-semibold text-emerald-700">Free</span>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between text-base font-extrabold text-slate-900">
                    <span>Grand Total</span>
                    <span className="tabular-nums">{formatINR(summary.totalAmount)}</span>
                  </div>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/"
                className="mt-3 block text-center text-xs font-semibold text-slate-600 hover:text-blue-600"
              >
                Continue Designing Products
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
