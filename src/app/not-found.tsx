import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
        404 — Not Found
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        The product or page you are looking for doesn&apos;t exist or may have
        moved.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
      >
        Browse PrintFlow Catalog
      </Link>
    </div>
  );
}
