import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Inter } from 'next/font/google';
import Link from 'next/link';
import { Layers, Mail, MapPin, Phone, Truck } from 'lucide-react';
import Navbar from '@/components/Navbar';
import TopProgressBar from '@/components/TopProgressBar';
import { NAVBAR_QUICK_CATEGORIES } from '@/lib/constants';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'PrintFlow | Custom Web-to-Print Studio & Bulk Printing',
  description:
    'Design brochures, flyers, visiting cards, mono cartons, calendars, and carry bags online or upload press-ready PDF and CDR files with All India Delivery and 18% GST invoicing.',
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
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                    <Layers className="h-4 w-4" />
                  </span>
                  <span className="text-lg font-bold tracking-tight">
                    Print<span className="text-blue-600">Flow</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    <Truck className="h-3 w-3" />
                    All India Delivery
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-500">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do
                  eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut
                  enim ad minim veniam, quis nostrud exercitation ullamco laboris.
                </p>
              </div>

              <div className="md:col-span-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Print Categories
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  {NAVBAR_QUICK_CATEGORIES.slice(0, 4).map((cat) => (
                    <li key={cat}>
                      <Link
                        href={`/?category=${encodeURIComponent(cat)}#catalog`}
                        className="hover:text-blue-600"
                      >
                        {cat}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link href="/#categories" className="font-semibold text-blue-600 hover:underline">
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
                    <span>
                      Lorem Ipsum Press Hub, Plot 00, Dolor Sit Amet Industrial
                      Area, Consectetur 000000
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>+91 00000 00000 (Lorem Ipsum Support)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>support@lorem-ipsum-printflow.example</span>
                  </li>
                </ul>
                <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-slate-500">
                  <Link href="/orders" className="hover:text-slate-900">
                    Track Orders
                  </Link>
                  <Link href="/admin" className="hover:text-slate-900">
                    Print Queue Admin
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500">
              <span>&copy; {new Date().getFullYear()} PrintFlow. Lorem ipsum dolor sit amet.</span>
              <span>All India Delivery &middot; 18% GST Compliant Invoicing</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
