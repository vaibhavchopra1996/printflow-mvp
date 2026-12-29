'use client';

import React, { useState } from 'react';
import { getShapePreviewStyle } from '@/config/studioPresets';

export interface MockupPageSlide {
  id: string;
  label: string;
  url: string;
  rawArtworkUrl?: string;
  referenceProofUrl?: string;
}

interface ProductMockupFrameProps {
  category?: string | null;
  imageUrl: string | null;
  alt: string;
  exportedPages?: MockupPageSlide[];
  shapeMask?: string | null;
  isAlreadyMergedProof?: boolean;
  size?: 'sm' | 'lg';
}

export default function ProductMockupFrame({
  category,
  imageUrl,
  alt,
  exportedPages = [],
  shapeMask = null,
  isAlreadyMergedProof = false,
  size = 'lg',
}: ProductMockupFrameProps) {
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [envelopeFlapOpen, setEnvelopeFlapOpen] = useState(false);

  const slides: MockupPageSlide[] =
    exportedPages.length > 0
      ? exportedPages
      : imageUrl
      ? [{ id: 'main', label: 'Preview', url: imageUrl }]
      : [];

  const currentSlide = slides[activeSlideIdx] ?? slides[0];
  const displayUrl =
    currentSlide?.referenceProofUrl ?? currentSlide?.url ?? imageUrl;
  const isSm = size === 'sm';
  const shapeStyle = getShapePreviewStyle(shapeMask);

  const hasMergedProofSlide = Boolean(currentSlide?.referenceProofUrl);
  const isMergedProofUrl =
    typeof displayUrl === 'string' && displayUrl.includes('-reference-proof-');
  const shouldRenderNeutralCard = Boolean(
    isAlreadyMergedProof ||
      hasMergedProofSlide ||
      isMergedProofUrl ||
      category === 'Carry Bag' ||
      category === 'Diary'
  );

  if (!displayUrl) {
    return null;
  }

  let frameContent: React.ReactNode;

  const smImgClass = 'block max-h-[86px] w-auto max-w-full object-contain';
  const lgImgClass = 'block h-auto w-full object-contain';

  if (shouldRenderNeutralCard) {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-50 to-slate-100/80 ${
          isSm ? 'p-1.5' : 'min-h-[260px] p-3 sm:p-4'
        }`}
      >
        <img
          src={displayUrl}
          alt={alt}
          className={`block object-contain ${
            isSm
              ? 'max-h-full max-w-full rounded drop-shadow-sm'
              : 'max-h-[360px] w-auto max-w-full rounded-lg drop-shadow-md'
          }`}
          style={shapeStyle}
        />
      </div>
    );
  } else if (category === 'Visiting Card') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
        style={{
          background:
            'linear-gradient(135deg, #d6b892 0%, #b78d5c 48%, #9f7545 100%)',
        }}
      >
        <div
          className="overflow-hidden rounded-md border border-white/60 bg-white shadow-[0_14px_26px_-8px_rgba(15,23,42,0.45)]"
          style={{
            transform: isSm
              ? 'perspective(500px) rotateX(8deg) rotateY(-10deg)'
              : 'perspective(800px) rotateX(10deg) rotateY(-12deg)',
            maxWidth: isSm ? '90%' : '360px',
            ...shapeStyle,
          }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
        </div>
      </div>
    );
  } else if (category === 'Brochure') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-200/80 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="relative w-full overflow-hidden rounded bg-white shadow-[0_14px_26px_-10px_rgba(15,23,42,0.4)]"
          style={{
            maxWidth: isSm ? '92%' : '420px',
            transform: 'perspective(900px) rotateX(6deg)',
            backfaceVisibility: 'hidden',
          }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={
              isSm
                ? 'block max-h-[86px] w-full object-contain'
                : 'block max-h-[348px] w-full object-contain'
            }
          />
          {/* Subtle 3D fold crease shading */}
          <div className="pointer-events-none absolute inset-y-0 left-1/3 w-3 -translate-x-1/2 bg-gradient-to-r from-transparent via-slate-900/15 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 left-2/3 w-3 -translate-x-1/2 bg-gradient-to-r from-transparent via-slate-900/15 to-transparent" />
        </div>
      </div>
    );
  } else if (category === 'Stickers and Labels') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="overflow-hidden bg-white shadow-[0_12px_22px_-6px_rgba(15,23,42,0.35)] ring-2 ring-white"
          style={{
            maxWidth: isSm ? '86%' : '280px',
            ...(shapeStyle ?? { borderRadius: '14px' }),
          }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
        </div>
      </div>
    );
  } else if (category === 'Envelopes') {
    const showFlap = envelopeFlapOpen || (isSm && activeSlideIdx === 1);
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-xl bg-slate-100 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        {showFlap && (
          <div
            className={`w-full border-x border-t border-slate-300 bg-slate-50 shadow-inner ${
              isSm ? 'h-4 max-w-[90%]' : 'h-12 max-w-[360px]'
            }`}
            style={{
              clipPath: 'polygon(0 100%, 50% 0, 100% 100%)',
            }}
          />
        )}
        <div
          className="overflow-hidden rounded-b border border-slate-300 bg-white shadow-md"
          style={{ maxWidth: isSm ? '90%' : '360px' }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={
              isSm
                ? showFlap
                  ? 'block max-h-[68px] w-auto max-w-full object-contain'
                  : smImgClass
                : lgImgClass
            }
          />
        </div>
        {!isSm && (
          <button
            type="button"
            onClick={() => setEnvelopeFlapOpen((p) => !p)}
            className="mt-2.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
          >
            {envelopeFlapOpen ? 'Close Flap Preview' : 'Open Vertical Flap'}
          </button>
        )}
      </div>
    );
  } else if (category === 'Diary' || category === 'Hard Bound Book') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-100 to-slate-200 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="relative flex overflow-hidden rounded-r-lg rounded-l-sm border border-slate-300 bg-white shadow-[8px_14px_24px_-6px_rgba(15,23,42,0.4)]"
          style={{
            maxWidth: isSm ? '84%' : '260px',
            transform: isSm
              ? 'perspective(500px) rotateY(-8deg)'
              : 'perspective(800px) rotateY(-12deg)',
          }}
        >
          <div className="w-2 shrink-0 bg-gradient-to-r from-slate-900/35 to-slate-900/10" />
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
        </div>
      </div>
    );
  } else if (category === 'Carry Bag') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-100 to-amber-50/40 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className={`rounded-t-full border-4 border-b-0 border-amber-800/80 ${
            isSm ? 'h-2.5 w-8' : 'h-6 w-16'
          }`}
        />
        <div
          className="overflow-hidden rounded-b-md border border-amber-200 bg-white shadow-[0_14px_22px_-8px_rgba(120,53,15,0.35)]"
          style={{ maxWidth: isSm ? '82%' : '240px' }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={
              isSm
                ? 'block max-h-[76px] w-auto max-w-full object-contain'
                : lgImgClass
            }
          />
        </div>
      </div>
    );
  } else if (
    category === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)'
  ) {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="flex overflow-hidden rounded border border-amber-300 bg-white shadow-[10px_14px_24px_-8px_rgba(15,23,42,0.4)]"
          style={{
            maxWidth: isSm ? '88%' : '320px',
            transform: 'perspective(700px) rotateY(-12deg) rotateX(6deg)',
          }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
          <div className="w-3 shrink-0 bg-gradient-to-l from-amber-900/20 to-amber-700/5" />
        </div>
      </div>
    );
  } else if (category === 'Tent Card') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-100 to-slate-200 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="overflow-hidden rounded-t-md border border-slate-300 bg-white shadow-[0_16px_24px_-10px_rgba(15,23,42,0.45)]"
          style={{
            maxWidth: isSm ? '84%' : '280px',
            transform: 'perspective(650px) rotateX(12deg)',
          }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
        </div>
        <div
          className={`h-1.5 rounded-full bg-slate-900/20 blur-[2px] ${
            isSm ? 'w-16' : 'w-48'
          }`}
        />
      </div>
    );
  } else if (category === 'Catalogue') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 via-slate-200/80 to-slate-300/70 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="relative flex overflow-hidden rounded-r-lg rounded-l-sm border border-slate-300 bg-white shadow-[12px_18px_30px_-10px_rgba(15,23,42,0.45)]"
          style={{
            maxWidth: isSm ? '84%' : '280px',
            transform: isSm
              ? 'perspective(550px) rotateY(-10deg) rotateX(4deg)'
              : 'perspective(900px) rotateY(-14deg) rotateX(4deg)',
          }}
        >
          {/* Spine shadow & saddle-stitch edge */}
          <div className="w-2.5 shrink-0 bg-gradient-to-r from-slate-900/35 via-slate-700/15 to-transparent" />
          <div className="relative overflow-hidden bg-white">
            <img
              src={displayUrl}
              alt={alt}
              className={isSm ? smImgClass : lgImgClass}
            />
          </div>
          {/* Stacked inner page edges */}
          <div className="w-1.5 shrink-0 border-l border-slate-200 bg-[repeating-linear-gradient(to_right,#f8fafc_0,#f8fafc_1px,#cbd5e1_2px)]" />
        </div>
      </div>
    );
  } else if (category === 'Sunboard 3mm and 5mm') {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-200/70 to-slate-300/60 ${
          isSm ? 'p-2' : 'min-h-[260px] p-6'
        }`}
      >
        <div
          className="overflow-hidden rounded border-2 border-white bg-white shadow-[6px_16px_26px_-8px_rgba(15,23,42,0.45)]"
          style={{
            maxWidth: isSm ? '84%' : '280px',
            transform: 'perspective(700px) rotateX(7deg)',
          }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
        </div>
      </div>
    );
  } else {
    frameContent = (
      <div
        className={`relative flex w-full min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ${
          isSm ? 'p-1.5' : 'min-h-[260px] p-5'
        }`}
      >
        <div
          className="overflow-hidden rounded border border-slate-200 bg-white shadow-md"
          style={{ maxWidth: isSm ? '94%' : '380px', ...shapeStyle }}
        >
          <img
            src={displayUrl}
            alt={alt}
            className={isSm ? smImgClass : lgImgClass}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center">
      {frameContent}
      {slides.length > 1 && (
        <div
          className={`flex items-center justify-center gap-1.5 ${
            isSm ? 'mt-1 pb-1' : 'mt-3'
          }`}
        >
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveSlideIdx(idx);
              }}
              title={slide.label}
              aria-label={`View ${slide.label}`}
              className={`rounded-full transition ${
                activeSlideIdx === idx
                  ? isSm
                    ? 'h-2 w-4 bg-blue-600'
                    : 'bg-blue-600 px-2.5 py-0.5 text-[10px] font-bold text-white'
                  : isSm
                  ? 'h-2 w-2 bg-slate-300 hover:bg-slate-400'
                  : 'bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-300'
              }`}
            >
              {isSm ? '' : slide.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
