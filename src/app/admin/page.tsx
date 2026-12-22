import Link from 'next/link';
import { Lock, ShieldAlert } from 'lucide-react';
import AdminDashboard from '@/components/AdminDashboard';
import { createClient } from '@/lib/supabase/server';
import type { Order, ProductWithVariants } from '@/types/database';

export const dynamic = 'force-dynamic';

const ADMIN_QUERY_TIMEOUT_MS = 12000;

function withTimeout<T>(promise: PromiseLike<T>): Promise<T | null> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), ADMIN_QUERY_TIMEOUT_MS);
    }),
  ]);
}

export default async function AdminPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            Admin Authentication Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with an administrator account using the Login button in the
            navigation bar to access the Print Queue and Product CRUD dashboard.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-red-200 bg-white p-10 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-700">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            403 &mdash; Admin Access Restricted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Signed in as <strong>{user.email}</strong> (role:{' '}
            <code>{profile?.role ?? 'customer'}</code>). Only users with{' '}
            <code>profiles.role = &apos;admin&apos;</code> may access this console.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const [ordersRes, productsRes] = await Promise.all([
    withTimeout(
      supabase
        .from('orders')
        .select(
          'id, order_number, user_id, customer_name, customer_phone, shipping_address, items, subtotal, gst_amount, total_amount, razorpay_order_id, razorpay_payment_id, payment_status, order_status, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(100)
    ),
    withTimeout(
      supabase
        .from('products')
        .select('*, product_variants(*)')
        .order('created_at', { ascending: false })
        .limit(100)
    ),
  ]);

  return (
    <AdminDashboard
      initialOrders={(ordersRes?.data ?? []) as unknown as Order[]}
      initialProducts={(productsRes?.data ?? []) as unknown as ProductWithVariants[]}
      adminEmail={user.email ?? 'admin'}
    />
  );
}
