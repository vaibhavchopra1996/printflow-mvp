'use client';

import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Box,
  Crop,
  Eraser,
  ImagePlus,
  Italic,
  Palette,
  RotateCw,
  SlidersHorizontal,
  Strikethrough,
  SunMedium,
  Type,
  Underline,
  X,
} from 'lucide-react';
import { QUICK_COLOR_SWATCHES, type StudioRailTab } from './studioTypes';

export interface StudioMobileDockProps {
  hasSelection: boolean;
  selectedIsText: boolean;
  selectedIsImage: boolean;
  leftTab: StudioRailTab;
  onToggleTab: (tab: Exclude<StudioRailTab, null>) => void;
  fillColor: string;
  fontFamily: string;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  isUnderline: boolean;
  isStrikethrough: boolean;
  supportsBold: boolean;
  supportsItalic: boolean;
  textAlign: 'left' | 'center' | 'right';
  charSpacing: number;
  objOpacity: number;
  objAngle: number;
  onColorChange: (hex: string) => void;
  onOpenFonts: () => void;
  onToggleBold: () => void;
  onToggleItalic: () => void;
  onToggleUnderline: () => void;
  onToggleStrikethrough: () => void;
  onFontSizeChange: (nextSize: number) => void;
  onTextAlignChange: (align: 'left' | 'center' | 'right') => void;
  onCharSpacingChange: (next: number) => void;
  onOpacityChange: (pct: number) => void;
  onRotateStep: (deltaDeg: number) => void;
  onReplaceImage: () => void;
  onCropImage: () => void;
  onRemoveBg: () => void;
  onAdjustImage: () => void;
  onDone: () => void;
}

const DOCK_TABS = [
  { id: 'product', label: 'Product', Icon: Box },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'uploads', label: 'Uploads', Icon: ImagePlus },
  { id: 'background', label: 'BG', Icon: Palette },
  { id: 'guides', label: 'Guides', Icon: SlidersHorizontal },
] as const;

/**
 * Dual-Zone Mobile Bottom Chrome (TODO-P3-03 & TODO-P3-04):
 * - No selection: Dark #090D16 5-tab dock (Product, Text, Uploads, BG, Guides — no Reset tab)
 * - Text selected: 3-row typography sheet
 * - Image/graphic selected: single-row scrollable editing bar
 */
export default function StudioMobileDock({
  hasSelection,
  selectedIsText,
  selectedIsImage,
  leftTab,
  onToggleTab,
  fillColor,
  fontFamily,
  fontSize,
  isBold,
  isItalic,
  isUnderline,
  isStrikethrough,
  supportsBold,
  supportsItalic,
  textAlign,
  charSpacing,
  objOpacity,
  objAngle,
  onColorChange,
  onOpenFonts,
  onToggleBold,
  onToggleItalic,
  onToggleUnderline,
  onToggleStrikethrough,
  onFontSizeChange,
  onTextAlignChange,
  onCharSpacingChange,
  onOpacityChange,
  onRotateStep,
  onReplaceImage,
  onCropImage,
  onRemoveBg,
  onAdjustImage,
  onDone,
}: StudioMobileDockProps) {
  if (!hasSelection || leftTab !== null) {
    return (
      <nav
        aria-label="Mobile Studio Dock"
        className="relative z-40 flex min-h-16 shrink-0 items-center justify-between gap-1 border-t border-white/10 bg-[#090D16] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-white lg:hidden"
      >
        {DOCK_TABS.map(({ id, label, Icon }) => {
          const active = leftTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggleTab(id)}
              className={`relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                active
                  ? 'bg-blue-700/90 text-white shadow-sm ring-1 ring-blue-400/50'
                  : 'text-slate-300 active:bg-white/10'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 h-0.5 w-6 rounded-full bg-blue-200"
                />
              )}
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  if (selectedIsText) {
    return (
      <div
        role="toolbar"
        aria-label="Mobile text formatting sheet"
        className="relative z-40 shrink-0 space-y-2 border-t border-zinc-200 bg-white px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(9,13,22,0.1)] lg:hidden"
      >
        {/* Row 1: Color swatches + Font picker trigger + Done */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <label
              title="Custom text color"
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-zinc-300"
              style={{ backgroundColor: fillColor }}
            >
              <input
                type="color"
                value={fillColor}
                onChange={(e) => onColorChange(e.target.value)}
                className="sr-only"
                aria-label="Custom text color"
              />
            </label>
            {QUICK_COLOR_SWATCHES.slice(0, 6).map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => onColorChange(sw.hex)}
                aria-label={`Color ${sw.name}`}
                className={`h-7 w-7 shrink-0 rounded-full border ${
                  fillColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'border-blue-600 ring-2 ring-blue-600 ring-offset-1'
                    : 'border-zinc-300'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenFonts}
              className="inline-flex min-h-[34px] max-w-[110px] items-center rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-xs font-bold text-zinc-800"
            >
              <span className="truncate">{fontFamily}</span>
            </button>
            <button
              type="button"
              onClick={onDone}
              aria-label="Done editing text"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#090D16] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Row 2: B / I / U / S + Size Stepper */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={!supportsBold}
              aria-pressed={isBold}
              aria-label="Bold"
              title={supportsBold ? 'Bold' : `${fontFamily} lacks bold weight`}
              onClick={onToggleBold}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition ${
                !supportsBold
                  ? 'cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-300 opacity-50'
                  : isBold
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!supportsItalic}
              aria-pressed={isItalic}
              aria-label="Italic"
              title={supportsItalic ? 'Italic' : `${fontFamily} lacks italic style`}
              onClick={onToggleItalic}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition ${
                !supportsItalic
                  ? 'cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-300 opacity-50'
                  : isItalic
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-pressed={isUnderline}
              aria-label="Underline"
              onClick={onToggleUnderline}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition ${
                isUnderline
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <Underline className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-pressed={isStrikethrough}
              aria-label="Strikethrough"
              onClick={onToggleStrikethrough}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition ${
                isStrikethrough
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-zinc-200 bg-white text-zinc-800'
              }`}
            >
              <Strikethrough className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-1 py-0.5">
            <button
              type="button"
              onClick={() => onFontSizeChange(fontSize - 2)}
              aria-label="Decrease font size"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold text-zinc-700 active:bg-zinc-200"
            >
              A-
            </button>
            <span className="min-w-[2.2rem] text-center text-xs font-bold tabular-nums text-zinc-900">
              {fontSize}
            </span>
            <button
              type="button"
              onClick={() => onFontSizeChange(fontSize + 2)}
              aria-label="Increase font size"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold text-zinc-700 active:bg-zinc-200"
            >
              A+
            </button>
          </div>
        </div>

        {/* Row 3: Align / Spacing / Opacity / Rotate */}
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="inline-flex shrink-0 items-center rounded-lg border border-zinc-200 p-0.5">
            {(
              [
                { id: 'left', Icon: AlignLeft, label: 'Align left' },
                { id: 'center', Icon: AlignCenter, label: 'Align center' },
                { id: 'right', Icon: AlignRight, label: 'Align right' },
              ] as const
            ).map(({ id, Icon, label }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={textAlign === id}
                onClick={() => onTextAlignChange(id)}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                  textAlign === id ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onCharSpacingChange(charSpacing - 20)}
            className="inline-flex h-9 shrink-0 items-center rounded-lg border border-zinc-200 px-2 text-[11px] font-bold text-zinc-700"
          >
            Track -
          </button>
          <button
            type="button"
            onClick={() => onCharSpacingChange(charSpacing + 20)}
            className="inline-flex h-9 shrink-0 items-center rounded-lg border border-zinc-200 px-2 text-[11px] font-bold tabular-nums text-zinc-700"
          >
            Track + ({charSpacing})
          </button>

          <label className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 px-2 text-[11px] font-bold tabular-nums text-zinc-700">
            <span>{objOpacity}%</span>
            <input
              type="range"
              min={10}
              max={100}
              value={objOpacity}
              onChange={(e) => onOpacityChange(Number(e.target.value))}
              aria-label="Object opacity"
              className="h-1.5 w-14 accent-blue-700"
            />
          </label>

          <button
            type="button"
            onClick={() => onRotateStep(15)}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-[11px] font-bold tabular-nums text-zinc-700"
          >
            <RotateCw className="h-3.5 w-3.5" />
            {objAngle}&deg;
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="Mobile image editing bar"
      className="relative z-40 flex min-h-16 shrink-0 items-center gap-2 overflow-x-auto border-t border-zinc-200 bg-white px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(9,13,22,0.1)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden"
    >
      <button
        type="button"
        onClick={onReplaceImage}
        className="inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-zinc-200 px-3 text-[11px] font-bold text-zinc-800"
      >
        <ImagePlus className="h-4 w-4 text-blue-700" />
        <span>Replace</span>
      </button>
      {selectedIsImage && (
        <>
          <button
            type="button"
            onClick={onCropImage}
            className="inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-zinc-200 px-3 text-[11px] font-bold text-zinc-800"
          >
            <Crop className="h-4 w-4 text-zinc-700" />
            <span>Crop</span>
          </button>
          <button
            type="button"
            onClick={onRemoveBg}
            className="inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-zinc-200 px-3 text-[11px] font-bold text-zinc-800"
          >
            <Eraser className="h-4 w-4 text-zinc-700" />
            <span>Remove BG</span>
          </button>
        </>
      )}
      <button
        type="button"
        onClick={onAdjustImage}
        className="inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-zinc-200 px-3 text-[11px] font-bold text-zinc-800"
      >
        <SunMedium className="h-4 w-4 text-zinc-700" />
        <span>Adjust</span>
      </button>
      <label className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 px-2.5 text-[11px] font-bold tabular-nums text-zinc-800">
        <span>{objOpacity}%</span>
        <input
          type="range"
          min={10}
          max={100}
          value={objOpacity}
          onChange={(e) => onOpacityChange(Number(e.target.value))}
          aria-label="Image opacity"
          className="h-1.5 w-14 accent-blue-700"
        />
      </label>
      <button
        type="button"
        onClick={() => onRotateStep(15)}
        className="inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-zinc-200 px-3 text-[11px] font-bold tabular-nums text-zinc-800"
      >
        <RotateCw className="h-4 w-4 text-zinc-700" />
        <span>{objAngle}&deg;</span>
      </button>
      <button
        type="button"
        onClick={onDone}
        aria-label="Done editing object"
        className="ml-auto inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#090D16] px-3 text-xs font-bold text-white"
      >
        Done
      </button>
    </div>
  );
}
