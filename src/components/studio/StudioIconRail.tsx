'use client';

import React from 'react';
import {
  Box,
  ImagePlus,
  Palette,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import type { StudioRailTab } from './studioTypes';

export interface StudioIconRailProps {
  leftTab: StudioRailTab;
  onSelectTab: (tab: StudioRailTab) => void;
}

const RAIL_ITEMS = [
  { id: 'product', label: 'Product', Icon: Box },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'fonts', label: 'Fonts', Icon: Type },
  { id: 'uploads', label: 'Uploads', Icon: ImagePlus },
  { id: 'background', label: 'BG', Icon: Palette },
  { id: 'guides', label: 'Guides', Icon: SlidersHorizontal },
] as const;

export default function StudioIconRail({
  leftTab,
  onSelectTab,
}: StudioIconRailProps) {
  return (
    <aside
      aria-label="Studio tools"
      className="hidden w-[68px] shrink-0 flex-col items-center gap-1.5 border-r border-zinc-200 bg-white py-3 lg:flex"
    >
      {RAIL_ITEMS.map(({ id, label, Icon }) => {
        const active = leftTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelectTab(leftTab === id ? null : id)}
            className={`flex min-h-[52px] w-[54px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              active
                ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        );
      })}
    </aside>
  );
}
