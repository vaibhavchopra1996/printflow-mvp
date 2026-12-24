'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  PackageCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { pressName } from '@/config/branding';
import { formatINR, roundCurrency } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/client';
import { useCartStore } from '@/store/useCartStore';
import type { Order, ShippingAddress } from '@/types/database';

interface RazorpayPaymentResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayPaymentResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: string,
    callback: (response: { error?: { description?: string } }) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

export default function CheckoutPage() {
  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const clearCart = useCartStore((state) => state.clearCart);

  const [razorpayLoaded, setRazorpayLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState<'initializing' | 'verifying' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [shipping, setShipping] = useState<ShippingAddress>({
    full_name: '',
    phone: '',
    email: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      setRazorpayLoaded(true);
    }

    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, phone')
        .eq('id', user.id)
        .maybeSingle();

      setShipping((prev) => ({
        ...prev,
        full_name: prev.full_name || profile?.full_name || '',
        phone: prev.phone || profile?.phone || '',
        email: prev.email || user.email || '',
      }));
    });
  }, []);

  const totals = useMemo(() => {
    const subtotal = roundCurrency(
      items.reduce((acc, item) => acc + item.subtotal, 0)
    );
    const gstAmount = roundCurrency(
      items.reduce((acc, item) => acc + item.gst_amount, 0)
    );
    const totalAmount = roundCurrency(subtotal + gstAmount);
    return { subtotal, gstAmount, totalAmount };
  }, [items]);

  async function ensureRazorpayScript(): Promise<boolean> {
    if (typeof window !== 'undefined' && window.Razorpay) {
      return true;
    }

    return new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
        existing.addEventListener('error', () => resolve(false));
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(Boolean(window.Razorpay));
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;

    setErrorMsg(null);
    setSubmitting(true);
    setLoadingPhase('initializing');

    try {
      const scriptReady = razorpayLoaded || (await ensureRazorpayScript());
      if (!scriptReady || !window.Razorpay) {
        throw new Error(
          'Razorpay Checkout SDK could not be loaded. Check your network connection.'
        );
      }

      const payloadItems = items.map((item) => ({
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity,
        unit_rate: item.unit_rate,
        line_total: item.subtotal,
        design_file_url: item.design_file_url,
        print_file_url: item.print_file_url ?? item.design_file_url,
        print_pdf_url: item.print_pdf_url ?? null,
        raw_artwork_url: item.raw_artwork_url ?? null,
        raw_artwork_file_name: item.raw_artwork_file_name ?? null,
        reference_proof_url: item.reference_proof_url ?? null,
        reference_proof_file_name: item.reference_proof_file_name ?? null,
        exported_pages: item.exported_pages ?? null,
        manual_prepress_review: item.manual_prepress_review ?? false,
        preflight_warnings: item.preflight_warnings ?? [],
        shape_mask: item.shape_mask ?? null,
        design_file_name: item.design_file_name,
        design_source: item.design_source,
        preview_thumbnail_url: item.preview_thumbnail_url,
        canvas_json: item.canvas_json ?? null,
      }));

      const createRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: payloadItems,
          client_subtotal: totals.subtotal,
          client_gst_amount: totals.gstAmount,
          client_total_amount: totals.totalAmount,
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createData.error || 'Failed to initialize Razorpay order.');
      }

      const rzp = new window.Razorpay({
        key: createData.keyId,
        amount: createData.amount,
        currency: createData.currency,
        name: `${pressName} Studio`,
        description: `Print Order (${items.length} ${
          items.length === 1 ? 'item' : 'items'
        })`,
        order_id: createData.orderId,
        prefill: {
          name: shipping.full_name,
          email: shipping.email || undefined,
          contact: shipping.phone,
        },
        theme: {
          color: '#2563eb',
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setLoadingPhase(null);
          },
        },
        handler: async (paymentResponse) => {
          setLoadingPhase('verifying');
          try {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...paymentResponse,
                shipping_address: shipping,
                items: payloadItems,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(
                verifyData.error || 'Payment verification failed on server.'
              );
            }

            setConfirmedOrder(verifyData.order as Order);
            clearCart();
          } catch (verifyErr) {
            setErrorMsg(
              verifyErr instanceof Error
                ? verifyErr.message
                : 'Payment verification failed.'
            );
          } finally {
            setSubmitting(false);
            setLoadingPhase(null);
          }
        },
      });

      rzp.on('payment.failed', (failure) => {
        setErrorMsg(
          failure.error?.description || 'Payment failed in Razorpay Checkout.'
        );
        setSubmitting(false);
        setLoadingPhase(null);
      });

      rzp.open();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
      setSubmitting(false);
      setLoadingPhase(null);
    }
  }

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Payment Verified &amp; Confirmed
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Order {confirmedOrder.order_number}
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-600">
            Thank you, <strong>{confirmedOrder.customer_name}</strong>. Your print
            files have been queued for production.
          </p>

          <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-2">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">
                Razorpay Payment ID
              </div>
              <div className="mt-1 font-mono text-xs font-semibold text-slate-900">
                {confirmedOrder.razorpay_payment_id}
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">
                Total Paid (Incl. 18% GST)
              </div>
              <div className="mt-1 text-base font-extrabold text-slate-900">
                {formatINR(Number(confirmedOrder.total_amount))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs font-bold uppercase text-slate-500">
                Shipping To
              </div>
              <div className="mt-1 text-slate-700">
                {confirmedOrder.shipping_address.address_line1}
                {confirmedOrder.shipping_address.address_line2
                  ? `, ${confirmedOrder.shipping_address.address_line2}`
                  : ''}
                , {confirmedOrder.shipping_address.city},{' '}
                {confirmedOrder.shipping_address.state} -{' '}
                {confirmedOrder.shipping_address.postal_code},{' '}
                {confirmedOrder.shipping_address.country}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/orders"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <PackageCheck className="h-4 w-4" />
              <span>Track Order Status</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <span>Back to Print Catalog</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!hasHydrated) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
        <ShoppingBag className="mx-auto h-12 w-12 text-slate-400" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          No items in cart to checkout
        </h1>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white"
        >
          <span>Explore Products</span>
        </Link>
      </div>
    );
  }

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setRazorpayLoaded(true)}
      />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Cart</span>
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Shipping &amp; Razorpay Checkout
          </h1>
        </div>

        <form
          onSubmit={handleCheckoutSubmit}
          className="grid gap-8 lg:grid-cols-12"
        >
          {/* Shipping Form */}
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="text-lg font-bold text-slate-900">
              Delivery &amp; Billing Details
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.full_name}
                  onChange={(e) =>
                    setShipping({ ...shipping, full_name: e.target.value })
                  }
                  placeholder="Rohan Sharma"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={shipping.phone}
                  onChange={(e) =>
                    setShipping({ ...shipping, phone: e.target.value })
                  }
                  placeholder="+91 9876543210"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Email Address (for GST Invoice)
              </label>
              <input
                type="email"
                value={shipping.email}
                onChange={(e) =>
                  setShipping({ ...shipping, email: e.target.value })
                }
                placeholder="billing@company.in"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Address Line 1 *
              </label>
              <input
                type="text"
                required
                value={shipping.address_line1}
                onChange={(e) =>
                  setShipping({ ...shipping, address_line1: e.target.value })
                }
                placeholder="Plot 42, Industrial Estate, Phase II"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                Address Line 2 (Optional)
              </label>
              <input
                type="text"
                value={shipping.address_line2}
                onChange={(e) =>
                  setShipping({ ...shipping, address_line2: e.target.value })
                }
                placeholder="Landmark / Floor / Suite"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.city}
                  onChange={(e) =>
                    setShipping({ ...shipping, city: e.target.value })
                  }
                  placeholder="Bengaluru"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  State *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.state}
                  onChange={(e) =>
                    setShipping({ ...shipping, state: e.target.value })
                  }
                  placeholder="Karnataka"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  PIN Code *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.postal_code}
                  onChange={(e) =>
                    setShipping({ ...shipping, postal_code: e.target.value })
                  }
                  placeholder="560001"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Payment Summary */}
          <aside className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Print Items ({items.length})
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  <Truck className="h-3 w-3" />
                  All India Delivery
                </span>
              </div>

              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        {item.product_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.variant_label} &middot; {item.quantity} pcs
                      </div>
                      <div className="mt-0.5 truncate text-[11px] font-medium text-blue-600">
                        {item.design_file_name}
                      </div>
                    </div>
                    <div className="shrink-0 font-bold text-slate-900">
                      {formatINR(item.subtotal)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(totals.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%)</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(totals.gstAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-extrabold text-slate-900">
                  <span>Payable Total</span>
                  <span>{formatINR(totals.totalAmount)}</span>
                </div>
              </div>

              {errorMsg && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {loadingPhase === 'verifying'
                        ? 'Verifying Payment...'
                        : 'Initializing Razorpay...'}
                    </span>
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    <span>Pay {formatINR(totals.totalAmount)} with Razorpay</span>
                  </>
                )}
              </button>

              <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                <span>HMAC SHA256 server-verified secure checkout</span>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </>
  );
}
