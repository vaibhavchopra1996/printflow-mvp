'use client';

import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  MoreHorizontal,
  Move,
  Trash2,
  Unlock,
} from 'lucide-react';

export interface StudioSelectionPillProps {
  visible: boolean;
  isLocked: boolean;
  moreMenuOpen: boolean;
  onToggleLock: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleMoreMenu: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onCenter: () => void;
}

/**
 * Dual-zone floating object quick-action pill (Lock / Duplicate / Delete / More).
 * Sits in the top zone on mobile (< 1024px) paired with the bottom editing bar.
 */
export default function StudioSelectionPill({
  visible,
  isLocked,
  moreMenuOpen,
  onToggleLock,
  onDuplicate,
  onDelete,
  onToggleMoreMenu,
  onBringForward,
  onSendBackward,
  onCenter,
}: StudioSelectionPillProps) {
  if (!visible) return null;

  return (
    <div
      role="group"
      aria-label="Object quick actions"
      className="absolute left-1/2 top-12 z-30 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-zinc-200 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-sm lg:bottom-16 lg:top-auto"
    >
      <button
        type="button"
        onClick={onToggleLock}
        aria-pressed={isLocked}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
          isLocked
            ? 'bg-amber-100 text-amber-800'
            : 'text-zinc-700 hover:bg-zinc-100'
        }`}
      >
        {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
        <span>{isLocked ? 'Unlock' : 'Lock'}</span>
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100"
      >
        <Copy className="h-3.5 w-3.5" />
        <span>Duplicate</span>
      </button>
      <span className="h-4 w-px bg-zinc-200" />
      <button
        type="button"
        onClick={onDelete}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Delete</span>
      </button>
      <div className="relative lg:hidden">
        <button
          type="button"
          aria-label="More object actions"
          aria-expanded={moreMenuOpen}
          onClick={onToggleMoreMenu}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {moreMenuOpen && (
          <div className="absolute right-0 top-9 z-50 w-40 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 text-xs font-semibold text-zinc-800 shadow-xl">
            <button
              type="button"
              onClick={onBringForward}
              className="flex min-h-[38px] w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-zinc-100"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              Bring Forward
            </button>
            <button
              type="button"
              onClick={onSendBackward}
              className="flex min-h-[38px] w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-zinc-100"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Send Backward
            </button>
            <button
              type="button"
              onClick={onCenter}
              className="flex min-h-[38px] w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-zinc-100"
            >
              <Move className="h-3.5 w-3.5" />
              Center
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
