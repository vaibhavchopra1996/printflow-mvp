import { Loader2 } from 'lucide-react';
import { pressName } from '@/config/branding';

export default function GlobalLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600 motion-reduce:animate-none" />
        <span>Loading {pressName}...</span>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((card) => (
          <div
            key={card}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />
            <div className="mt-4 h-5 w-2/3 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
            <div className="mt-2 h-4 w-full animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
            <div className="mt-4 flex items-center justify-between pt-3">
              <div className="h-6 w-20 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
              <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-200 motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
