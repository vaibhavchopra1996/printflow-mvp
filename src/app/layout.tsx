import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Inter } from 'next/font/google';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import TopProgressBar from '@/components/TopProgressBar';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'PrintFlow | Custom Web-to-Print Studio & Bulk Printing',
  description:
    'Design visiting cards, custom t-shirts, mugs, banners, and brochures online or upload press-ready PDF and CDR files with instant bulk pricing and GST invoicing.',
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
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div>
              <span className="font-semibold text-slate-900">PrintFlow MVP</span> — Commercial
              Web-to-Print Platform with 2D Studio &amp; Bulk Slab Pricing.
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link href="/?category=visiting-cards" className="hover:text-slate-900">
                Visiting Cards
              </Link>
              <Link href="/?category=t-shirts" className="hover:text-slate-900">
                T-Shirts
              </Link>
              <Link href="/?category=mugs" className="hover:text-slate-900">
                Mugs
              </Link>
              <Link href="/orders" className="hover:text-slate-900">
                Track Orders
              </Link>
              <Link href="/admin" className="hover:text-slate-900">
                Print Queue Admin
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
