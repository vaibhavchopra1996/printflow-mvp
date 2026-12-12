'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  ProductCategory,
  ProductWithVariants,
  QuantitySlab,
} from '@/types/database';

interface EditableVariantRow {
  localKey: string;
  id?: string;
  paper_gsm: string;
  finish: string;
  dimensions: string;
  price_modifier: string;
  is_available: boolean;
}

interface EditableSlabRow {
  localKey: string;
  qty: string;
  discount_pct: string;
}

interface AdminProductFormProps {
  editingProduct?: ProductWithVariants | null;
  onSaved: () => void;
  onCancelEdit?: () => void;
}

const CATEGORIES: { value: ProductCategory; label: string }[] = [
  { value: 'visiting-cards', label: 'Visiting Cards' },
  { value: 't-shirts', label: 'T-Shirts' },
  { value: 'mugs', label: 'Mugs' },
  { value: 'banners', label: 'Banners' },
  { value: 'brochures', label: 'Brochures' },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function makeKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyVariant(): EditableVariantRow {
  return {
    localKey: makeKey('var'),
    paper_gsm: '',
    finish: '',
    dimensions: '',
    price_modifier: '0.00',
    is_available: true,
  };
}

function createDefaultSlabs(): EditableSlabRow[] {
  return [
    { localKey: makeKey('slab'), qty: '100', discount_pct: '0' },
    { localKey: makeKey('slab'), qty: '250', discount_pct: '10' },
    { localKey: makeKey('slab'), qty: '500', discount_pct: '20' },
  ];
}

export default function AdminProductForm({
  editingProduct = null,
  onSaved,
  onCancelEdit,
}: AdminProductFormProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<ProductCategory>('visiting-cards');
  const [description, setDescription] = useState('');
  const [baseUnitPrice, setBaseUnitPrice] = useState('2.50');
  const [canvasWidthPx, setCanvasWidthPx] = useState('1050');
  const [canvasHeightPx, setCanvasHeightPx] = useState('600');
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [variants, setVariants] = useState<EditableVariantRow[]>([
    createEmptyVariant(),
  ]);
  const [slabs, setSlabs] = useState<EditableSlabRow[]>(createDefaultSlabs());

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!editingProduct) {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setCategory('visiting-cards');
      setDescription('');
      setBaseUnitPrice('2.50');
      setCanvasWidthPx('1050');
      setCanvasHeightPx('600');
      setPreviewImageUrl('');
      setIsActive(true);
      setVariants([createEmptyVariant()]);
      setSlabs(createDefaultSlabs());
      return;
    }

    setName(editingProduct.name);
    setSlug(editingProduct.slug);
    setSlugTouched(true);
    setCategory(editingProduct.category);
    setDescription(editingProduct.description ?? '');
    setBaseUnitPrice(String(editingProduct.base_unit_price));
    setCanvasWidthPx(String(editingProduct.canvas_width_px));
    setCanvasHeightPx(String(editingProduct.canvas_height_px));
    setPreviewImageUrl(editingProduct.preview_image_url ?? '');
    setIsActive(editingProduct.is_active);

    const mappedVariants: EditableVariantRow[] =
      editingProduct.product_variants && editingProduct.product_variants.length > 0
        ? editingProduct.product_variants.map((v) => ({
            localKey: v.id,
            id: v.id,
            paper_gsm: v.paper_gsm,
            finish: v.finish,
            dimensions: v.dimensions ?? '',
            price_modifier: String(v.price_modifier),
            is_available: v.is_available,
          }))
        : [createEmptyVariant()];
    setVariants(mappedVariants);

    const mappedSlabs: EditableSlabRow[] =
      editingProduct.quantity_slabs && editingProduct.quantity_slabs.length > 0
        ? editingProduct.quantity_slabs.map((s) => ({
            localKey: makeKey('slab'),
            qty: String(s.qty),
            discount_pct: String(s.discount_pct),
          }))
        : createDefaultSlabs();
    setSlabs(mappedSlabs);
  }, [editingProduct]);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched && !editingProduct) {
      setSlug(slugify(value));
    }
  }

  function updateVariantRow(
    localKey: string,
    patch: Partial<EditableVariantRow>
  ) {
    setVariants((prev) =>
      prev.map((row) => (row.localKey === localKey ? { ...row, ...patch } : row))
    );
  }

  function removeVariantRow(localKey: string) {
    setVariants((prev) =>
      prev.length > 1 ? prev.filter((row) => row.localKey !== localKey) : prev
    );
  }

  function updateSlabRow(localKey: string, patch: Partial<EditableSlabRow>) {
    setSlabs((prev) =>
      prev.map((row) => (row.localKey === localKey ? { ...row, ...patch } : row))
    );
  }

  function removeSlabRow(localKey: string) {
    setSlabs((prev) =>
      prev.length > 1 ? prev.filter((row) => row.localKey !== localKey) : prev
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = name.trim();
    const trimmedSlug = slugify(slug || name);
    const parsedBasePrice = Number(baseUnitPrice);
    const parsedWidth = parseInt(canvasWidthPx, 10);
    const parsedHeight = parseInt(canvasHeightPx, 10);

    if (!trimmedName || !trimmedSlug) {
      setErrorMsg('Product name and URL slug are required.');
      return;
    }

    if (!Number.isFinite(parsedBasePrice) || parsedBasePrice <= 0) {
      setErrorMsg('Base unit price must be greater than 0.');
      return;
    }

    if (
      !Number.isFinite(parsedWidth) ||
      parsedWidth < 50 ||
      !Number.isFinite(parsedHeight) ||
      parsedHeight < 50
    ) {
      setErrorMsg('Canvas width and height must be at least 50px.');
      return;
    }

    const cleanedVariants = variants.map((v) => ({
      id: v.id,
      paper_gsm: v.paper_gsm.trim(),
      finish: v.finish.trim(),
      dimensions: v.dimensions.trim() || null,
      price_modifier: Number(v.price_modifier) || 0,
      is_available: v.is_available,
    }));

    if (
      cleanedVariants.length === 0 ||
      cleanedVariants.some((v) => !v.paper_gsm || !v.finish)
    ) {
      setErrorMsg(
        'At least one variant row with Paper GSM and Finish is required.'
      );
      return;
    }

    const cleanedSlabs: QuantitySlab[] = slabs
      .map((s) => ({
        qty: parseInt(s.qty, 10),
        discount_pct: Number(s.discount_pct),
      }))
      .filter(
        (s) =>
          Number.isFinite(s.qty) &&
          s.qty > 0 &&
          Number.isFinite(s.discount_pct) &&
          s.discount_pct >= 0 &&
          s.discount_pct < 100
      )
      .sort((a, b) => a.qty - b.qty);

    if (cleanedSlabs.length === 0) {
      setErrorMsg('At least one valid quantity slab tier is required.');
      return;
    }

    setSubmitting(true);

    try {
      const supabase = createClient();

      if (!editingProduct) {
        // Create product + variants transactionally (rollback product if variants fail)
        const { data: createdProduct, error: productError } = await supabase
          .from('products')
          .insert({
            name: trimmedName,
            slug: trimmedSlug,
            category,
            description: description.trim() || null,
            base_unit_price: parsedBasePrice,
            canvas_width_px: parsedWidth,
            canvas_height_px: parsedHeight,
            preview_image_url: previewImageUrl.trim() || null,
            quantity_slabs: cleanedSlabs,
            is_active: isActive,
          })
          .select('id')
          .single();

        if (productError || !createdProduct) {
          throw new Error(
            productError?.message || 'Failed to insert product record.'
          );
        }

        const variantPayloads = cleanedVariants.map((v) => ({
          product_id: createdProduct.id,
          paper_gsm: v.paper_gsm,
          finish: v.finish,
          dimensions: v.dimensions,
          price_modifier: v.price_modifier,
          is_available: v.is_available,
        }));

        const { error: variantsError } = await supabase
          .from('product_variants')
          .insert(variantPayloads);

        if (variantsError) {
          await supabase.from('products').delete().eq('id', createdProduct.id);
          throw new Error(
            `Variant creation failed (product rolled back): ${variantsError.message}`
          );
        }

        setSuccessMsg(
          `Created "${trimmedName}" with ${variantPayloads.length} variants and ${cleanedSlabs.length} quantity slabs.`
        );
        setName('');
        setSlug('');
        setSlugTouched(false);
        setDescription('');
        setPreviewImageUrl('');
        setVariants([createEmptyVariant()]);
        setSlabs(createDefaultSlabs());
        onSaved();
      } else {
        // Edit existing product + sync product_variants
        const { error: updateProductError } = await supabase
          .from('products')
          .update({
            name: trimmedName,
            slug: trimmedSlug,
            category,
            description: description.trim() || null,
            base_unit_price: parsedBasePrice,
            canvas_width_px: parsedWidth,
            canvas_height_px: parsedHeight,
            preview_image_url: previewImageUrl.trim() || null,
            quantity_slabs: cleanedSlabs,
            is_active: isActive,
          })
          .eq('id', editingProduct.id);

        if (updateProductError) {
          throw new Error(updateProductError.message);
        }

        const existingIds = (editingProduct.product_variants ?? []).map(
          (v) => v.id
        );
        const retainedIds = cleanedVariants
          .map((v) => v.id)
          .filter((id): id is string => Boolean(id));
        const deletedIds = existingIds.filter(
          (id) => !retainedIds.includes(id)
        );

        if (deletedIds.length > 0) {
          const { error: delError } = await supabase
            .from('product_variants')
            .delete()
            .in('id', deletedIds);
          if (delError) throw new Error(delError.message);
        }

        for (const variant of cleanedVariants) {
          if (variant.id) {
            const { error: updVarError } = await supabase
              .from('product_variants')
              .update({
                paper_gsm: variant.paper_gsm,
                finish: variant.finish,
                dimensions: variant.dimensions,
                price_modifier: variant.price_modifier,
                is_available: variant.is_available,
              })
              .eq('id', variant.id);
            if (updVarError) throw new Error(updVarError.message);
          }
        }

        const newVariants = cleanedVariants.filter((v) => !v.id);
        if (newVariants.length > 0) {
          const { error: insVarError } = await supabase
            .from('product_variants')
            .insert(
              newVariants.map((v) => ({
                product_id: editingProduct.id,
                paper_gsm: v.paper_gsm,
                finish: v.finish,
                dimensions: v.dimensions,
                price_modifier: v.price_modifier,
                is_available: v.is_available,
              }))
            );
          if (insVarError) throw new Error(insVarError.message);
        }

        setSuccessMsg(`Updated "${trimmedName}" and synced variants.`);
        onSaved();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save product.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {editingProduct
              ? `Edit Product: ${editingProduct.name}`
              : 'Add New Print Product + Variants & Slabs'}
          </h2>
          <p className="text-xs text-slate-500">
            Saves product configuration, quantity slabs, and multiple
            product_variants rows in one submission.
          </p>
        </div>
        {editingProduct && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel Edit</span>
          </button>
        )}
      </div>

      {/* Base Product Fields */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Product Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Premium Spot UV Cards"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Slug *
          </label>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="premium-spot-uv-cards"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Category *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ProductCategory)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Base Unit Price (₹) *
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={baseUnitPrice}
            onChange={(e) => setBaseUnitPrice(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Canvas Width (px) *
          </label>
          <input
            type="number"
            min={50}
            required
            value={canvasWidthPx}
            onChange={(e) => setCanvasWidthPx(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Canvas Height (px) *
          </label>
          <input
            type="number"
            min={50}
            required
            value={canvasHeightPx}
            onChange={(e) => setCanvasHeightPx(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Preview Image URL
          </label>
          <input
            type="url"
            value={previewImageUrl}
            onChange={(e) => setPreviewImageUrl(e.target.value)}
            placeholder="https://images.unsplash.com/..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Active in Storefront</span>
          </label>
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe paper quality, print technology, and bleed trimming..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Dynamic Product Variants Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Product Variants (`product_variants`)
            </h3>
            <p className="text-xs text-slate-500">
              Add Paper GSM, Finish, Dimensions, and Price Modifier rows.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setVariants((prev) => [...prev, createEmptyVariant()])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Variant Row</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {variants.map((variant, index) => (
            <div
              key={variant.localKey}
              className="grid items-end gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Paper GSM #{index + 1} *
                </label>
                <input
                  type="text"
                  required
                  value={variant.paper_gsm}
                  onChange={(e) =>
                    updateVariantRow(variant.localKey, {
                      paper_gsm: e.target.value,
                    })
                  }
                  placeholder="350 GSM Art Card"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Finish *
                </label>
                <input
                  type="text"
                  required
                  value={variant.finish}
                  onChange={(e) =>
                    updateVariantRow(variant.localKey, {
                      finish: e.target.value,
                    })
                  }
                  placeholder="Matte Lamination"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Dimensions
                </label>
                <input
                  type="text"
                  value={variant.dimensions}
                  onChange={(e) =>
                    updateVariantRow(variant.localKey, {
                      dimensions: e.target.value,
                    })
                  }
                  placeholder="3.5 x 2 in"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Modifier (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={variant.price_modifier}
                  onChange={(e) =>
                    updateVariantRow(variant.localKey, {
                      price_modifier: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 sm:col-span-2">
                <label className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={variant.is_available}
                    onChange={(e) =>
                      updateVariantRow(variant.localKey, {
                        is_available: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  <span>Avail</span>
                </label>

                <button
                  type="button"
                  onClick={() => removeVariantRow(variant.localKey)}
                  disabled={variants.length <= 1}
                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-30"
                  aria-label="Remove variant row"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dynamic Quantity Slabs */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Bulk Quantity Slabs (`quantity_slabs`)
            </h3>
            <p className="text-xs text-slate-500">
              Define minimum quantity thresholds and discount percentages.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setSlabs((prev) => [
                ...prev,
                { localKey: makeKey('slab'), qty: '1000', discount_pct: '25' },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Slab Tier</span>
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {slabs.map((slab) => (
            <div
              key={slab.localKey}
              className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="flex-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Min Qty
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={slab.qty}
                  onChange={(e) =>
                    updateSlabRow(slab.localKey, { qty: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Discount %
                </label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  step="0.5"
                  required
                  value={slab.discount_pct}
                  onChange={(e) =>
                    updateSlabRow(slab.localKey, {
                      discount_pct: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => removeSlabRow(slab.localKey)}
                disabled={slabs.length <= 1}
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-30"
                aria-label="Remove slab tier"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {editingProduct
                  ? 'Updating Product & Variants...'
                  : 'Saving Product & Variants...'}
              </span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>
                {editingProduct
                  ? 'Update Product & Variants'
                  : 'Create Product & Variants'}
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
