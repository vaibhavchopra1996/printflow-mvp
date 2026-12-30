'use client';

import React from 'react';
import { Redo2, Undo2 } from 'lucide-react';

export interface StudioHeaderProps {
  presetShortLabel: string;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  leftDrawerOpen?: boolean;
}

/**
 * Top-right studio status pill bar merging the Margin Preset short label
 * cleanly with Safety Area and Bleed indicators plus optional Undo/Redo triggers.
 */
export default function StudioHeader({
  presetShortLabel,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  leftDrawerOpen = false,
}: StudioHeaderProps) {
  return (
    <div
      className={`pointer-events-none absolute right-3 top-3 flex flex-wrap items-center justify-end gap-1.5 transition-[left] duration-150 ${
        leftDrawerOpen ? 'left-3 z-20 lg:left-[308px]' : 'left-3 z-30'
      }`}
    >
      {(onUndo || onRedo) && (
        <div className="pointer-events-auto mr-auto inline-flex items-center gap-0.5 rounded-full border border-zinc-200 bg-white/95 p-0.5 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/95 px-2.5 py-1 text-[11px] font-bold text-blue-800 shadow-sm backdrop-blur-sm">
        {presetShortLabel}
      </span>
      <span className="hidden items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-zinc-700 shadow-sm backdrop-blur-sm sm:inline-flex">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        Safety Area
      </span>
      <span className="hidden items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-zinc-700 shadow-sm backdrop-blur-sm sm:inline-flex">
        <span className="h-2 w-2 rounded-full bg-blue-600" />
        Bleed
      </span>
    </div>
  );
}
