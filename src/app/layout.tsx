import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Inter } from 'next/font/google';
import Link from 'next/link';
import { Layers, Mail, MapPin, Phone, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import Navbar, { ConditionalFooter } from '@/components/Navbar';
import TopProgressBar from '@/components/TopProgressBar';
import FooterAdminLink from '@/components/FooterAdminLink';
import { NAVBAR_QUICK_CATEGORIES, PRINT_CATEGORIES } from '@/lib/constants';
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

export const viewport: Viewport = {
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 antialiased`}>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <Navbar />
        <main className="flex-1">{children}</main>
        <ConditionalFooter>
          <footer className="border-t border-white/10 bg-[#090D16] text-slate-300">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
              <div className="grid gap-10 md:grid-cols-12">
                <div className="md:col-span-5">
                  <div className="flex flex-wrap items-center gap-2.5 text-white">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={pressName}
                        className="h-9 w-9 rounded-lg bg-white/10 object-contain p-0.5"
                      />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-[0_4px_14px_rgba(29,78,216,0.4)]">
                        <Layers className="h-4 w-4" />
                      </span>
                    )}
                    <span className="text-lg font-bold tracking-tight text-white">
                      {pressName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/25">
                      <Truck className="h-3 w-3" />
                      All India Delivery
                    </span>
                  </div>
                  <p className="mt-3.5 max-w-md text-sm leading-relaxed text-slate-400">
                    {tagline}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-200 ring-1 ring-white/10">
                      <Sparkles className="h-3 w-3 text-amber-400" />
                      300 DPI Press-Ready Check
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-200 ring-1 ring-white/10">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                      18% GST Invoice
                    </span>
                  </div>
                </div>

                <div className="md:col-span-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Print Categories
                  </h3>
                  <ul className="mt-2 space-y-0 text-sm text-slate-300">
                    {NAVBAR_QUICK_CATEGORIES.slice(0, 4).map((cat) => (
                      <li key={cat}>
                        <Link
                          href={`/?category=${encodeURIComponent(cat)}#catalog`}
                          className="inline-flex min-h-[44px] items-center rounded-md transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
                        >
                          {cat}
                        </Link>
                      </li>
                    ))}
                    <li>
                      <Link
                        href="/#categories"
                        className="inline-flex min-h-[44px] items-center rounded-md font-semibold text-sky-400 transition hover:text-sky-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
                      >
                        View All {PRINT_CATEGORIES.length} Categories
                      </Link>
                    </li>
                  </ul>
                </div>

                <div className="md:col-span-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Contact &amp; Press Desk
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-400/90" />
                      <span>{address}</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 shrink-0 text-amber-400/90" />
                      <span className="tabular-nums">{phone}</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Mail className="h-4 w-4 shrink-0 text-amber-400/90" />
                      <span>{supportEmail}</span>
                    </li>
                  </ul>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-300">
                    <Link
                      href="/orders"
                      className="inline-flex min-h-[44px] items-center rounded-md transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
                    >
                      Track Orders
                    </Link>
                    <span className="inline-flex min-h-[44px] items-center [&_a:hover]:text-white [&_a]:inline-flex [&_a]:min-h-[44px] [&_a]:items-center">
                      <FooterAdminLink />
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400">
                <span>&copy; {new Date().getFullYear()} {copyrightText}</span>
                <span>Pan-India Express Delivery &middot; 18% GST Compliant Invoicing</span>
              </div>
            </div>
          </footer>
        </ConditionalFooter>
      </body>
    </html>
  );
}
