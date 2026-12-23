'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MakeItYoursState } from '@/config/designTemplates';
import { calculatePricing } from '@/lib/pricing';
import type { QuantitySlab } from '@/types/database';

export interface CartItem {
  id: string;
  product_id: string;
  product_slug: string;
  product_name: string;
  product_category?: string | null;
  variant_id: string;
  variant_label: string;
  paper_gsm: string;
  finish: string;
  dimensions: string | null;
  base_unit_price: number;
  variant_price_modifier: number;
  quantity_slabs: QuantitySlab[];
  quantity: number;
  unit_rate: number;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
  design_file_url: string;
  print_file_url?: string;
  print_pdf_url?: string;
  raw_artwork_url?: string;
  raw_artwork_file_name?: string;
  reference_proof_url?: string;
  reference_proof_file_name?: string;
  design_file_name: string;
  design_source: 'studio' | 'upload';
  preview_thumbnail_url: string | null;
  manual_prepress_review?: boolean;
  preflight_warnings?: string[];
  canvas_json?: Record<string, unknown> | null;
  exported_pages?: Array<{
    id: string;
    label: string;
    url: string;
    fileName?: string;
    rawArtworkUrl?: string;
    rawArtworkFileName?: string;
    referenceProofUrl?: string;
    referenceProofFileName?: string;
  }>;
  shape_mask?: string | null;
}

export type NewCartItemInput = Omit<
  CartItem,
  'id' | 'unit_rate' | 'subtotal' | 'gst_amount' | 'total_amount'
>;

export interface ReEditDraft {
  product_slug: string;
  variant_id: string;
  quantity: number;
  canvas_json: Record<string, unknown> | null;
  cart_item_id?: string | null;
}

export interface StudioExportRecord {
  product_slug: string;
  print_file_url: string;
  design_file_name: string;
  canvas_json: Record<string, unknown>;
  updated_at: number;
}

interface CartState {
  items: CartItem[];
  hasHydrated: boolean;
  reEditDraft: ReEditDraft | null;
  latestStudioExport: StudioExportRecord | null;
  makeItYoursDraft: MakeItYoursState | null;
  setHasHydrated: (hydrated: boolean) => void;
  setReEditDraft: (draft: ReEditDraft | null) => void;
  clearReEditDraft: () => void;
  setLatestStudioExport: (record: StudioExportRecord | null) => void;
  setMakeItYoursDraft: (draft: MakeItYoursState | null) => void;
  addItem: (input: NewCartItemInput) => string;
  replaceItem: (id: string, input: NewCartItemInput) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
}

function computeItemTotals(
  input: Pick<
    CartItem,
    'base_unit_price' | 'variant_price_modifier' | 'quantity_slabs' | 'quantity'
  >
) {
  const breakdown = calculatePricing({
    baseUnitPrice: input.base_unit_price,
    variant: { price_modifier: input.variant_price_modifier },
    slabs: input.quantity_slabs,
    quantity: input.quantity,
  });

  return {
    quantity: breakdown.quantity,
    unit_rate: breakdown.unitRate,
    subtotal: breakdown.subtotal,
    gst_amount: breakdown.gstAmount,
    total_amount: breakdown.totalAmount,
  };
}

const MAX_PERSISTED_DATA_URL_LENGTH = 1024;

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybeErr = err as { name?: string; code?: number };
  return (
    maybeErr.name === 'QuotaExceededError' ||
    maybeErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    maybeErr.code === 22 ||
    maybeErr.code === 1014
  );
}

function sanitizePersistedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('data:image/') && url.length > MAX_PERSISTED_DATA_URL_LENGTH) {
    return null;
  }
  return url;
}

function sanitizeCartItemForPersistence(item: CartItem): CartItem {
  const safeDesignUrl = sanitizePersistedUrl(item.design_file_url) ?? '';
  const safePrintUrl = sanitizePersistedUrl(item.print_file_url) ?? safeDesignUrl;
  const safePdfUrl = sanitizePersistedUrl(item.print_pdf_url) ?? undefined;
  const safeRawUrl = sanitizePersistedUrl(item.raw_artwork_url) ?? undefined;
  const safeProofUrl = sanitizePersistedUrl(item.reference_proof_url) ?? undefined;
  const safeThumbUrl = sanitizePersistedUrl(item.preview_thumbnail_url);

  const safeExportedPages = Array.isArray(item.exported_pages)
    ? item.exported_pages.map((page) => ({
        id: page.id,
        label: page.label,
        url: sanitizePersistedUrl(page.url) ?? '',
        fileName: page.fileName,
        rawArtworkUrl: sanitizePersistedUrl(page.rawArtworkUrl) ?? undefined,
        rawArtworkFileName: page.rawArtworkFileName,
        referenceProofUrl: sanitizePersistedUrl(page.referenceProofUrl) ?? undefined,
        referenceProofFileName: page.referenceProofFileName,
      }))
    : undefined;

  return {
    ...item,
    design_file_url: safeDesignUrl,
    print_file_url: safePrintUrl,
    print_pdf_url: safePdfUrl,
    raw_artwork_url: safeRawUrl,
    reference_proof_url: safeProofUrl,
    preview_thumbnail_url: safeThumbUrl,
    manual_prepress_review: item.manual_prepress_review,
    preflight_warnings: item.preflight_warnings,
    exported_pages: safeExportedPages,
    // Strip bloated Fabric.js canvas snapshots from localStorage persistence.
    canvas_json: null,
  };
}

const safeCartStorage = createJSONStorage<Partial<CartState>>(() => ({
  getItem: (name: string) => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(name) : null;
    } catch (err) {
      console.warn('[useCartStore] Unable to read localStorage:', err);
      return null;
    }
  },
  setItem: (name: string, value: string) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(name, value);
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        console.warn(
          '[useCartStore] localStorage quota exceeded; skipping persistence to keep checkout unblocked.'
        );
        return;
      }
      console.warn('[useCartStore] Failed to persist cart state:', err);
    }
  },
  removeItem: (name: string) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(name);
      }
    } catch (err) {
      console.warn('[useCartStore] Unable to remove localStorage key:', err);
    }
  },
}));

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      hasHydrated: false,
      reEditDraft: null,
      latestStudioExport: null,
      makeItYoursDraft: null,
      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      setReEditDraft: (draft) => set({ reEditDraft: draft }),
      clearReEditDraft: () => set({ reEditDraft: null }),
      setLatestStudioExport: (record) => set({ latestStudioExport: record }),
      setMakeItYoursDraft: (draft) => set({ makeItYoursDraft: draft }),
      addItem: (input) => {
        const id =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `cart-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

        const totals = computeItemTotals(input);
        const normalizedUrl = input.print_file_url ?? input.design_file_url;
        const newItem: CartItem = {
          ...input,
          ...totals,
          design_file_url: normalizedUrl,
          print_file_url: normalizedUrl,
          canvas_json: input.canvas_json ?? null,
          id,
        };

        set((state) => ({
          items: [...state.items, newItem],
        }));

        return id;
      },
      replaceItem: (id, input) =>
        set((state) => ({
          items: state.items.map((item) => {
            if (item.id !== id) return item;
            const totals = computeItemTotals(input);
            const normalizedUrl = input.print_file_url ?? input.design_file_url;
            return {
              ...input,
              ...totals,
              design_file_url: normalizedUrl,
              print_file_url: normalizedUrl,
              canvas_json: input.canvas_json ?? null,
              id,
            };
          }),
        })),
      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),
      updateQuantity: (id, quantity) =>
        set((state) => ({
          items: state.items.map((item) => {
            if (item.id !== id) return item;
            const totals = computeItemTotals({
              base_unit_price: item.base_unit_price,
              variant_price_modifier: item.variant_price_modifier,
              quantity_slabs: item.quantity_slabs,
              quantity,
            });
            return {
              ...item,
              ...totals,
            };
          }),
        })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: 'printflow-cart-storage',
      storage: safeCartStorage,
      partialize: (state) => ({
        items: state.items.map(sanitizeCartItemForPersistence),
        reEditDraft: state.reEditDraft
          ? {
              product_slug: state.reEditDraft.product_slug,
              variant_id: state.reEditDraft.variant_id,
              quantity: state.reEditDraft.quantity,
              cart_item_id: state.reEditDraft.cart_item_id,
              canvas_json: null,
            }
          : null,
        latestStudioExport: state.latestStudioExport
          ? {
              product_slug: state.latestStudioExport.product_slug,
              print_file_url:
                sanitizePersistedUrl(state.latestStudioExport.print_file_url) ?? '',
              design_file_name: state.latestStudioExport.design_file_name,
              canvas_json: {},
              updated_at: state.latestStudioExport.updated_at,
            }
          : null,
        makeItYoursDraft: state.makeItYoursDraft,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
