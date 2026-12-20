'use client';

import React from 'react';
import { Search } from 'lucide-react';
import type { CuratedFontItem, FontCategory } from './studioTypes';

export interface StudioFontDrawerProps {
  fontSearch: string;
  onFontSearchChange: (val: string) => void;
  fontFilter: 'all' | 'project' | FontCategory;
  onFontFilterChange: (filter: 'all' | 'project' | FontCategory) => void;
  filteredFonts: CuratedFontItem[];
  activeFontFamily: string;
  onSelectFont: (fontName: string) => void;
}

const FILTER_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'project', label: 'In this project' },
  { id: 'Traditional', label: 'Traditional' },
  { id: 'Modern', label: 'Modern' },
  { id: 'Script', label: 'Script' },
] as const;

/**
 * Self-rendering 15-font picker drawer with search and "In this project" filter chip.
 */
export default function StudioFontDrawer({
  fontSearch,
  onFontSearchChange,
  fontFilter,
  onFontFilterChange,
  filteredFonts,
  activeFontFamily,
  onSelectFont,
}: StudioFontDrawerProps) {
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={fontSearch}
          onChange={(e) => onFontSearchChange(e.target.value)}
          placeholder="Search fonts..."
          aria-label="Search fonts"
          className="min-h-[40px] w-full rounded-xl border border-zinc-300 bg-zinc-50 pl-8 pr-3 text-xs text-zinc-900 focus-visible:border-blue-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_PILLS.map((pill) => (
          <button
            key={pill.id}
            type="button"
            aria-pressed={fontFilter === pill.id}
            onClick={() => onFontFilterChange(pill.id)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
              fontFilter === pill.id
                ? 'border-blue-700 bg-blue-50 text-blue-700'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {filteredFonts.length === 0 ? (
          <p className="py-4 text-center text-xs text-zinc-500">
            No matching fonts found.
          </p>
        ) : (
          filteredFonts.map((f) => {
            const isActiveFont =
              activeFontFamily.toLowerCase() === f.name.toLowerCase();
            return (
              <button
                key={f.name}
                type="button"
                aria-pressed={isActiveFont}
                onClick={() => onSelectFont(f.name)}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActiveFont
                    ? 'border-blue-700 bg-blue-50 text-blue-800 ring-1 ring-blue-700'
                    : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                <span
                  className="text-sm font-medium"
                  style={{ fontFamily: `"${f.name}", sans-serif` }}
                >
                  {f.name}
                </span>
                <span className="text-[10px] font-semibold text-zinc-400">
                  {f.category}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
