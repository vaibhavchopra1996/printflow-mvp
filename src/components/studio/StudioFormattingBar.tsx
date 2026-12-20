'use client';

import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Lock,
  Minus,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';

export interface StudioFormattingBarProps {
  visible: boolean;
  selectedIsText: boolean;
  fontFamily: string;
  fontSize: number;
  fillColor: string;
  isBold: boolean;
  supportsBold: boolean;
  textAlign: 'left' | 'center' | 'right';
  isLocked: boolean;
  onOpenFonts: () => void;
  onFontSizeChange: (nextSize: number) => void;
  onColorChange: (nextColor: string) => void;
  onToggleBold: () => void;
  onTextAlignChange: (align: 'left' | 'center' | 'right') => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onDuplicate: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
}

/**
 * Desktop top contextual formatting toolbar (shown only when an object is selected).
 */
export default function StudioFormattingBar({
  visible,
  selectedIsText,
  fontFamily,
  fontSize,
  fillColor,
  isBold,
  supportsBold,
  textAlign,
  isLocked,
  onOpenFonts,
  onFontSizeChange,
  onColorChange,
  onToggleBold,
  onTextAlignChange,
  onBringForward,
  onSendBackward,
  onDuplicate,
  onToggleLock,
  onDelete,
}: StudioFormattingBarProps) {
  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-30 hidden justify-center px-4 lg:flex">
      <div
        role="toolbar"
        aria-label="Object formatting toolbar"
        className="pointer-events-auto inline-flex flex-wrap items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-sm"
      >
        {selectedIsText ? (
          <>
            <button
              type="button"
              onClick={onOpenFonts}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-800 hover:bg-zinc-100"
            >
              {fontFamily}
            </button>
            <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white">
              <button
                type="button"
                onClick={() => onFontSizeChange(fontSize - 2)}
                aria-label="Decrease font size"
                className="rounded p-1 text-zinc-700 hover:bg-zinc-100"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="min-w-[2.2rem] px-1 text-center text-xs font-bold tabular-nums text-zinc-900">
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => onFontSizeChange(fontSize + 2)}
                aria-label="Increase font size"
                className="rounded p-1 text-zinc-700 hover:bg-zinc-100"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
            <label
              title="Text Color"
              className="inline-flex cursor-pointer items-center rounded-full border border-zinc-300 p-0.5"
            >
              <span
                className="h-5 w-5 rounded-full"
                style={{ backgroundColor: fillColor }}
              />
              <input
                type="color"
                value={fillColor}
                onChange={(e) => onColorChange(e.target.value)}
                className="sr-only"
                aria-label="Object Color"
              />
            </label>
            <button
              type="button"
              disabled={!supportsBold}
              onClick={onToggleBold}
              aria-pressed={isBold}
              aria-label="Bold"
              title={
                supportsBold
                  ? 'Bold'
                  : `${fontFamily} does not include a bold weight`
              }
              className={`rounded-lg p-1.5 ${
                !supportsBold
                  ? 'cursor-not-allowed text-zinc-300 opacity-50'
                  : isBold
                  ? 'bg-blue-700 text-white'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <span className="h-4 w-px bg-zinc-200" />
            <button
              type="button"
              onClick={() => onTextAlignChange('left')}
              aria-pressed={textAlign === 'left'}
              aria-label="Align Left"
              className={`rounded-lg p-1.5 ${
                textAlign === 'left'
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onTextAlignChange('center')}
              aria-pressed={textAlign === 'center'}
              aria-label="Align Center"
              className={`rounded-lg p-1.5 ${
                textAlign === 'center'
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onTextAlignChange('right')}
              aria-pressed={textAlign === 'right'}
              aria-label="Align Right"
              className={`rounded-lg p-1.5 ${
                textAlign === 'right'
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <AlignRight className="h-3.5 w-3.5" />
            </button>
            <span className="h-4 w-px bg-zinc-200" />
          </>
        ) : (
          <label
            title="Object Color"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-300 px-2 py-0.5 text-xs font-semibold text-zinc-700"
          >
            <span
              className="h-4 w-4 rounded-full"
              style={{ backgroundColor: fillColor }}
            />
            <input
              type="color"
              value={fillColor}
              onChange={(e) => onColorChange(e.target.value)}
              className="sr-only"
              aria-label="Object Color"
            />
          </label>
        )}

        <button
          type="button"
          onClick={onBringForward}
          aria-label="Bring Forward"
          title="Bring Forward"
          className="rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-100"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onSendBackward}
          aria-label="Send Backward"
          title="Send Backward"
          className="rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-100"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          aria-label="Duplicate"
          title="Duplicate"
          className="rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-100"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleLock}
          aria-pressed={isLocked}
          aria-label={isLocked ? 'Unlock' : 'Lock'}
          title={isLocked ? 'Unlock' : 'Lock'}
          className={`rounded-lg p-1.5 ${
            isLocked
              ? 'bg-amber-100 text-amber-800'
              : 'text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          {isLocked ? (
            <Lock className="h-3.5 w-3.5" />
          ) : (
            <Unlock className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete Selected"
          title="Delete"
          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
