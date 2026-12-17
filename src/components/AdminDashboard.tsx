'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Edit3,
  Layers,
  Package,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import AdminOrderTable from '@/components/AdminOrderTable';
import AdminProductForm from '@/components/AdminProductForm';
import { pressName, TEST_PRODUCT_SLUGS_TO_CLEANUP } from '@/config/branding';
import { getProductPreviewImage } from '@/lib/constants';
import { formatINR } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/client';
import type { Order, ProductWithVariants } from '@/types/database';

interface AdminDashboardProps {
  initialOrders: Order[];
  initialProducts: ProductWithVariants[];
  adminEmail: string;
}

export default function AdminDashboard({
  initialOrders,
  initialProducts,
  adminEmail,
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'orders' | 'products'>('orders');
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [products, setProducts] = useState<ProductWithVariants[]>(initialProducts);
  const [editingProduct, setEditingProduct] =
    useState<ProductWithVariants | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  const totalRevenue = orders
    .filter((o) => o.payment_status === 'paid')
    .reduce((acc, o) => acc + Number(o.total_amount), 0);

  const activePrintJobs = orders.filter(
    (o) => o.order_status === 'received' || o.order_status === 'printing'
  ).length;

  async function refreshDashboardData() {
    const supabase = createClient();
    const [{ data: nextOrders }, { data: nextProducts }] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('products')
        .select('*, product_variants(*)')
        .order('created_at', { ascending: false }),
    ]);

    if (nextOrders) {
      setOrders(nextOrders as unknown as Order[]);
    }
    if (nextProducts) {
      setProducts(nextProducts as unknown as ProductWithVariants[]);
    }
    router.refresh();
  }

  async function handleDeleteProduct(product: ProductWithVariants) {
    setDeleteError(null);
    setDeletingProductId(product.id);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id);

      if (error) {
        throw error;
      }

      if (editingProduct?.id === product.id) {
        setEditingProduct(null);
      }

      await refreshDashboardData();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Failed to delete product.'
      );
    } finally {
      setDeletingProductId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Admin Authenticated: {adminEmail}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {pressName} Operations &amp; Catalog Admin
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === 'orders'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>Orders Print Queue ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === 'products'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Products &amp; Variants ({products.length})</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Total Paid Revenue
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(totalRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Total Orders
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {orders.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Active Press Queue
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-600">
            {activePrintJobs}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Catalog Products
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {products.length}
          </div>
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="mt-8">
        {activeTab === 'orders' ? (
          <AdminOrderTable
            initialOrders={orders}
            onOrderUpdated={refreshDashboardData}
          />
        ) : (
          <div className="space-y-8">
            <AdminProductForm
              editingProduct={editingProduct}
              onSaved={() => {
                setEditingProduct(null);
                refreshDashboardData();
              }}
              onCancelEdit={() => setEditingProduct(null)}
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Existing Catalog Products &amp; Variants
                </h2>
              </div>

              {deleteError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {deleteError}
                </div>
              )}

              {/* Utility reminder to clean up test slug (e.g. heaven-test) after verification */}
              {products.some((p) =>
                (TEST_PRODUCT_SLUGS_TO_CLEANUP as readonly string[]).includes(
                  p.slug
                )
              ) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                  Catalog Hygiene Note: Test product slug{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono font-bold">
                    heaven-test
                  </code>{' '}
                  is currently active. Delete it from this table once pre-launch
                  verification is complete.
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-4 py-3.5">Product</th>
                        <th className="px-4 py-3.5">Category</th>
                        <th className="px-4 py-3.5">Base Price</th>
                        <th className="px-4 py-3.5">Variants</th>
                        <th className="px-4 py-3.5">Slabs</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {products.map((product) => (
                        <tr key={product.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                                {getProductPreviewImage(
                                  product.category,
                                  product.preview_image_url
                                ) ? (
                                  <img
                                    src={
                                      getProductPreviewImage(
                                        product.category,
                                        product.preview_image_url
                                      )!
                                    }
                                    alt={product.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Package className="h-5 w-5 text-slate-400" />
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900">
                                  {product.name}
                                </div>
                                <div className="font-mono text-xs text-slate-500">
                                  /{product.slug} &middot;{' '}
                                  {product.canvas_width_px}&times;
                                  {product.canvas_height_px}px
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {product.category}
                            </span>
                            {product.template_png_url && (
                              <span className="mt-1 block text-[11px] font-semibold text-emerald-700">
                                PNG Cutout Ready
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 font-bold text-slate-900">
                            {formatINR(Number(product.base_unit_price))}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-1">
                              {(product.product_variants ?? []).map((v) => (
                                <span
                                  key={v.id}
                                  className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800"
                                >
                                  {v.paper_gsm} / {v.finish}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-xs text-slate-600">
                            {(product.quantity_slabs ?? [])
                              .map(
                                (s) =>
                                  `${s.qty ?? s.min_qty ?? 1} (-${s.discount_pct}%)`
                              )
                              .join(', ')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(product);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingProductId === product.id}
                                onClick={() => handleDeleteProduct(product)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
