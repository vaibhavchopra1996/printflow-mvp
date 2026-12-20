'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Eye,
  ImagePlus,
  Layers,
  Palette,
  Phone,
  Sparkles,
  Tag,
  UploadCloud,
  X,
} from 'lucide-react';
import { checkVariantCompatibility } from '@/config/compatibilityMatrix';
import {
  filterTemplatesBySpecs,
  type DesignTemplate,
  type MakeItYoursState,
  type TemplateColorway,
} from '@/config/designTemplates';
import { getShapePreviewStyle, type BrochureFoldType, type DieCutShapeType } from '@/config/studioPresets';
import { formatINR } from '@/lib/pricing';
import { useCartStore } from '@/store/useCartStore';
import type { ProductWithVariants } from '@/types/database';

interface TemplateGalleryProps {
  product: ProductWithVariants;
  templates: DesignTemplate[];
  activeVariantId: string;
  quantity: number;
  sizeTag?: string | null;
  foldTag?: string | null;
  shapeTag?: string | null;
  materialTag?: string | null;
  brochureFold?: BrochureFoldType;
  dieCutShape?: DieCutShapeType;
}

function getCardText(
  tpl: DesignTemplate,
  key: 'companyName' | 'tagline' | 'phone',
  makeItYours: MakeItYoursState
): string {
  const custom = makeItYours[key]?.trim();
  if (custom) return custom;
  const field = tpl.text_schema.find((f) => f.key === key);
  return field?.defaultValue ?? '';
}

export default function TemplateGallery({
  product,
  templates,
  activeVariantId,
  quantity,
  sizeTag,
  foldTag,
  shapeTag,
  materialTag,
  brochureFold = 'bi-fold',
  dieCutShape = 'none',
}: TemplateGalleryProps) {
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const setMakeItYoursDraft = useCartStore((s) => s.setMakeItYoursDraft);

  const [makeItYours, setMakeItYours] = useState<MakeItYoursState>({
    companyName: '',
    tagline: '',
    phone: '',
    logoDataUrl: null,
  });

  const [selectedColorways, setSelectedColorways] = useState<Record<string, string>>(
    {}
  );
  const [quickViewTemplate, setQuickViewTemplate] =
    useState<DesignTemplate | null>(null);
  const [quickViewSide, setQuickViewSide] = useState<'front' | 'back'>('front');
  const [quickViewVariantId, setQuickViewVariantId] = useState<string>(activeVariantId);

  const availableVariants = useMemo(() => {
    const active = (product.product_variants ?? []).filter((v) => v.is_available);
    return active.length > 0 ? active : product.product_variants ?? [];
  }, [product.product_variants]);

  const filteredTemplates = useMemo(
    () =>
      filterTemplatesBySpecs(templates, {
        sizeTag,
        foldTag,
        shapeTag,
        materialTag,
      }),
    [templates, sizeTag, foldTag, shapeTag, materialTag]
  );

  function getActiveColorway(tpl: DesignTemplate): TemplateColorway {
    const chosenId = selectedColorways[tpl.id];
    return (
      tpl.colorways.find((c) => c.id === chosenId) ??
      tpl.colorways[0] ?? {
        id: 'default',
        label: 'Default',
        primaryHex: '#1D4ED8',
        secondaryHex: '#60A5FA',
        bgHex: '#FFFFFF',
        textHex: '#0F172A',
      }
    );
  }

  function handleLogoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMakeItYours((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  function launchStudioWithTemplate(
    tpl: DesignTemplate,
    variantIdToUse: string
  ) {
    const colorway = getActiveColorway(tpl);
    setMakeItYoursDraft(makeItYours);
    const params = new URLSearchParams();
    if (variantIdToUse) params.set('variantId', variantIdToUse);
    params.set('qty', String(quantity));
    params.set('templateSlug', tpl.slug);
    params.set('colorway', colorway.id);
    if (product.category === 'Brochure' && foldTag) {
      params.set('fold', foldTag);
    }
    if (shapeTag && shapeTag !== 'none') {
      params.set('shape', shapeTag);
    }
    router.push(`/studio/${product.slug}?${params.toString()}`);
  }

  const uploadUrl = activeVariantId
    ? `/studio/${product.slug}?variantId=${encodeURIComponent(
        activeVariantId
      )}&qty=${quantity}&tab=upload`
    : `/studio/${product.slug}?qty=${quantity}&tab=upload`;

  const activeFilterChips = [
    sizeTag ? { label: 'Size', value: sizeTag } : null,
    foldTag ? { label: 'Fold', value: foldTag } : null,
    shapeTag && shapeTag !== 'none' ? { label: 'Shape', value: shapeTag } : null,
    materialTag ? { label: 'Material', value: materialTag } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  return (
    <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Pre-Made Template Gallery</span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">
            Start from a Press-Ready Template or Upload Your Design
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Auto-filtered by your active specifications. Personalize all cards live
            below before launching the 2D Studio.
          </p>
        </div>

        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Specs:
            </span>
            {activeFilterChips.map((chip) => (
              <span
                key={chip.label}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
              >
                <span className="text-slate-400">{chip.label}:</span>
                <span>{chip.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Make It Yours Live Preview Top Bar */}
      <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900">
            <Palette className="h-4 w-4 text-blue-600" />
            <span>Make It Yours — Live Gallery Preview</span>
          </div>
          {(makeItYours.companyName ||
            makeItYours.tagline ||
            makeItYours.phone ||
            makeItYours.logoDataUrl) && (
            <button
              type="button"
              onClick={() =>
                setMakeItYours({
                  companyName: '',
                  tagline: '',
                  phone: '',
                  logoDataUrl: null,
                })
              }
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Reset Fields
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Layers className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={makeItYours.companyName}
              onChange={(e) =>
                setMakeItYours((p) => ({ ...p, companyName: e.target.value }))
              }
              placeholder="Company Name"
              aria-label="Make It Yours Company Name"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="relative">
            <Tag className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={makeItYours.tagline}
              onChange={(e) =>
                setMakeItYours((p) => ({ ...p, tagline: e.target.value }))
              }
              placeholder="Tagline / Subtitle"
              aria-label="Make It Yours Tagline"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={makeItYours.phone}
              onChange={(e) =>
                setMakeItYours((p) => ({ ...p, phone: e.target.value }))
              }
              placeholder="Phone / Contact"
              aria-label="Make It Yours Phone"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:border-blue-400 hover:bg-slate-50"
            >
              <ImagePlus className="h-4 w-4 text-blue-600" />
              <span>
                {makeItYours.logoDataUrl ? 'Logo Loaded (Change)' : 'Upload Logo'}
              </span>
            </button>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleLogoSelect}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Template Grid — Slot #1 is Upload Your Own Design */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => router.push(uploadUrl)}
          className="group flex min-h-[250px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50/50"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600 transition group-hover:scale-105">
            <UploadCloud className="h-6 w-6" />
          </span>
          <span className="mt-3 text-sm font-bold text-slate-900">
            Upload Your Own Design
          </span>
          <span className="mt-1 text-xs text-slate-500">
            Supports press-ready .PDF, .CDR, .PNG &amp; .JPG up to 25MB
          </span>
        </button>

        {filteredTemplates.map((tpl) => {
          const colorway = getActiveColorway(tpl);
          const company = getCardText(tpl, 'companyName', makeItYours);
          const taglineText = getCardText(tpl, 'tagline', makeItYours);
          const phoneText = getCardText(tpl, 'phone', makeItYours);
          const shapeStyle = getShapePreviewStyle(tpl.shape_tag ?? shapeTag);

          return (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              {/* Live Mini Preview Canvas */}
              <div
                onClick={() => {
                  setQuickViewTemplate(tpl);
                  setQuickViewSide('front');
                  setQuickViewVariantId(activeVariantId);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setQuickViewTemplate(tpl);
                    setQuickViewSide('front');
                    setQuickViewVariantId(activeVariantId);
                  }
                }}
                className="flex cursor-pointer flex-col gap-2 border-b p-3 transition"
                style={{
                  backgroundColor: `${colorway.primaryHex}12`,
                  borderColor: `${colorway.primaryHex}28`,
                }}
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                    style={{ color: colorway.primaryHex }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: colorway.secondaryHex }}
                    />
                    {colorway.label}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                    <Eye className="h-3 w-3" />
                    Quick View
                  </span>
                </div>
                <div
                  className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden rounded-lg border p-3.5 shadow-sm"
                  style={{
                    backgroundColor: colorway.bgHex,
                    color: colorway.textHex,
                    borderColor: `${colorway.primaryHex}33`,
                    ...shapeStyle,
                  }}
                >
                  <div
                    className="h-1.5 w-12 rounded-full"
                    style={{ backgroundColor: colorway.secondaryHex }}
                  />
                  <div className="my-auto flex items-center gap-2.5">
                    {makeItYours.logoDataUrl && (
                      <img
                        src={makeItYours.logoDataUrl}
                        alt="Logo Preview"
                        className="h-8 w-8 shrink-0 rounded object-contain"
                      />
                    )}
                    <div className="min-w-0">
                      <div
                        className="truncate text-sm font-extrabold"
                        style={{ color: colorway.primaryHex }}
                      >
                        {company}
                      </div>
                      <div className="truncate text-[11px] opacity-80">
                        {taglineText}
                      </div>
                    </div>
                  </div>
                  <div className="truncate text-[10px] font-semibold opacity-75">
                    {phoneText}
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="text-sm font-bold text-slate-900">{tpl.name}</div>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-semibold text-slate-500">
                  {tpl.size_tag && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5">
                      {tpl.size_tag}
                    </span>
                  )}
                  {tpl.fold_tag && (
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">
                      {tpl.fold_tag}
                    </span>
                  )}
                  {tpl.shape_tag && tpl.shape_tag !== 'none' && (
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700">
                      {tpl.shape_tag}
                    </span>
                  )}
                </div>

                {/* Colorway Dot Swatches */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {tpl.colorways.map((cw) => {
                      const isCwActive = colorway.id === cw.id;
                      return (
                        <button
                          key={cw.id}
                          type="button"
                          onClick={() =>
                            setSelectedColorways((prev) => ({
                              ...prev,
                              [tpl.id]: cw.id,
                            }))
                          }
                          title={cw.label}
                          aria-label={`${tpl.name} colorway ${cw.label}`}
                          className={`h-5 w-5 rounded-full border transition ${
                            isCwActive
                              ? 'scale-110 ring-2 ring-blue-600 ring-offset-1'
                              : 'border-slate-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: cw.primaryHex }}
                        />
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => launchStudioWithTemplate(tpl, activeVariantId)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-600"
                  >
                    Use Template
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick-View Modal */}
      {quickViewTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  {quickViewTemplate.category} Template
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {quickViewTemplate.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewTemplate(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close quick view"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Front / Back Switcher */}
            <div className="mt-4 flex items-center justify-between">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setQuickViewSide('front')}
                  className={`rounded-md px-3 py-1 transition ${
                    quickViewSide === 'front'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Front Preview
                </button>
                <button
                  type="button"
                  onClick={() => setQuickViewSide('back')}
                  className={`rounded-md px-3 py-1 transition ${
                    quickViewSide === 'back'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Back Preview
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {quickViewTemplate.colorways.map((cw) => {
                  const active = getActiveColorway(quickViewTemplate).id === cw.id;
                  return (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() =>
                        setSelectedColorways((prev) => ({
                          ...prev,
                          [quickViewTemplate.id]: cw.id,
                        }))
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: cw.primaryHex }}
                      />
                      <span>{cw.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Modal Preview */}
            {(() => {
              const cw = getActiveColorway(quickViewTemplate);
              const company = getCardText(
                quickViewTemplate,
                'companyName',
                makeItYours
              );
              const taglineText = getCardText(
                quickViewTemplate,
                'tagline',
                makeItYours
              );
              const phoneText = getCardText(
                quickViewTemplate,
                'phone',
                makeItYours
              );
              const shapeStyle = getShapePreviewStyle(
                quickViewTemplate.shape_tag ?? shapeTag
              );

              return (
                <div className="mt-4 flex justify-center rounded-2xl border border-slate-200 bg-slate-100 p-6">
                  <div
                    className="flex aspect-[16/10] w-full max-w-md flex-col justify-between rounded-xl border border-slate-200 p-6 shadow-md"
                    style={{
                      backgroundColor:
                        quickViewSide === 'front' ? cw.bgHex : cw.primaryHex,
                      color: quickViewSide === 'front' ? cw.textHex : '#FFFFFF',
                      ...shapeStyle,
                    }}
                  >
                    <div
                      className="h-2 w-16 rounded-full"
                      style={{ backgroundColor: cw.secondaryHex }}
                    />
                    <div className="my-auto flex items-center gap-3">
                      {makeItYours.logoDataUrl && (
                        <img
                          src={makeItYours.logoDataUrl}
                          alt="Logo"
                          className="h-12 w-12 shrink-0 rounded object-contain bg-white/90 p-1"
                        />
                      )}
                      <div>
                        <div className="text-lg font-extrabold">{company}</div>
                        <div className="text-xs opacity-85">
                          {quickViewSide === 'front'
                            ? taglineText
                            : `Back Side · ${taglineText}`}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-semibold opacity-80">
                      {phoneText}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Compatible Variant / Size Switcher with Price Delta */}
            {availableVariants.length > 0 && (
              <div className="mt-5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Compatible Specifications &amp; Price Delta
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {availableVariants.map((variant) => {
                    const compat = checkVariantCompatibility({
                      category: product.category,
                      variant,
                      brochureFold,
                      dieCutShape,
                    });
                    const isSelected = quickViewVariantId === variant.id;
                    const mod = Number(variant.price_modifier ?? 0);
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={!compat.compatible}
                        onClick={() => setQuickViewVariantId(variant.id)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          !compat.compatible
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-60'
                            : isSelected
                            ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="font-bold">
                            {variant.paper_gsm} &middot; {variant.finish}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {variant.dimensions ?? 'Standard'}
                          </div>
                        </div>
                        {!compat.compatible ? (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                            Incompatible
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            {isSelected && <Check className="h-3.5 w-3.5" />}
                            {mod > 0 ? `+${formatINR(mod)}/pc` : 'Base'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setQuickViewTemplate(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  launchStudioWithTemplate(
                    quickViewTemplate,
                    quickViewVariantId || activeVariantId
                  )
                }
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                Customize in 2D Studio
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
