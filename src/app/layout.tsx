import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Inter } from 'next/font/google';
import Link from 'next/link';
import { Layers, Mail, MapPin, Phone, Truck } from 'lucide-react';
import Navbar from '@/components/Navbar';
import TopProgressBar from '@/components/TopProgressBar';
import FooterAdminLink from '@/components/FooterAdminLink';
import { NAVBAR_QUICK_CATEGORIES } from '@/lib/constants';
import {
  address,
  copyrightText,
  logoUrl,
  phone,
  pressName,
  seoTitle,
  supportEmail,
  tagline,
} from '@/config/branding';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: seoTitle,
  description: tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased`}>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid gap-8 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="flex items-center gap-2.5 text-slate-900">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={pressName}
                      className="h-8 w-8 rounded-lg object-contain"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                      <Layers className="h-4 w-4" />
                    </span>
                  )}
                  <span className="text-lg font-bold tracking-tight">
                    {pressName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    <Truck className="h-3 w-3" />
                    All India Delivery
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">
                  {tagline}
                </p>
              </div>

              <div className="md:col-span-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Print Categories
                </h3>
                <ul className="mt-2 space-y-0 text-sm text-slate-600">
                  {NAVBAR_QUICK_CATEGORIES.slice(0, 4).map((cat) => (
                    <li key={cat}>
                      <Link
                        href={`/?category=${encodeURIComponent(cat)}#catalog`}
                        className="inline-flex min-h-[44px] items-center rounded-md hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                      >
                        {cat}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href="/#categories"
                      className="inline-flex min-h-[44px] items-center rounded-md font-semibold text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      View All 16 Categories
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="md:col-span-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Contact &amp; Press Desk
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>{address}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{phone}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{supportEmail}</span>
                  </li>
                </ul>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500">
                  <Link
                    href="/orders"
                    className="inline-flex min-h-[44px] items-center rounded-md hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    Track Orders
                  </Link>
                  <FooterAdminLink />
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500">
              <span>&copy; {new Date().getFullYear()} {copyrightText}</span>
              <span>All India Delivery &middot; 18% GST Compliant Invoicing</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
