import type { ProductVariant, QuantitySlab } from '@/types/database';

export const GST_RATE = 0.18;

export interface PriceBreakdown {
  baseUnitPrice: number;
  variantModifier: number;
  effectiveBaseRate: number;
  appliedSlab: QuantitySlab;
  quantity: number;
  unitRate: number;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type NormalizedQuantitySlab = {
  qty: number;
  discount_pct: number;
};

export function sortQuantitySlabs(
  slabs: QuantitySlab[] | null | undefined
): NormalizedQuantitySlab[] {
  if (!slabs || slabs.length === 0) {
    return [{ qty: 1, discount_pct: 0 }];
  }

  const normalized = slabs
    .map((slab) => ({
      qty: Number(slab.qty ?? slab.min_qty),
      discount_pct: Number(slab.discount_pct),
    }))
    .filter(
      (slab) =>
        Number.isFinite(slab.qty) &&
        slab.qty > 0 &&
        Number.isFinite(slab.discount_pct)
    )
    .sort((a, b) => a.qty - b.qty);

  return normalized.length > 0 ? normalized : [{ qty: 1, discount_pct: 0 }];
}

export function getApplicableSlab(
  slabs: QuantitySlab[] | null | undefined,
  quantity: number
): NormalizedQuantitySlab {
  const sorted = sortQuantitySlabs(slabs);
  const safeQty = Math.max(1, Math.floor(quantity));

  let matched: NormalizedQuantitySlab = { qty: sorted[0].qty, discount_pct: 0 };

  for (const slab of sorted) {
    if (safeQty >= slab.qty) {
      matched = slab;
    } else {
      break;
    }
  }

  if (safeQty < sorted[0].qty) {
    return { qty: safeQty, discount_pct: 0 };
  }

  return matched;
}

export function calculatePricing(params: {
  baseUnitPrice: number;
  variant?: Pick<ProductVariant, 'price_modifier'> | null;
  slabs?: QuantitySlab[] | null;
  quantity: number;
}): PriceBreakdown {
  const baseUnitPrice = Number(params.baseUnitPrice) || 0;
  const variantModifier = Number(params.variant?.price_modifier ?? 0) || 0;
  const safeQty = Math.max(1, Math.floor(Number(params.quantity) || 1));

  const appliedSlab = getApplicableSlab(params.slabs, safeQty);
  const effectiveBaseRate = baseUnitPrice + variantModifier;
  const unitRate = roundCurrency(
    effectiveBaseRate * (1 - appliedSlab.discount_pct / 100)
  );
  const subtotal = roundCurrency(unitRate * safeQty);
  const gstAmount = roundCurrency(subtotal * GST_RATE);
  const totalAmount = roundCurrency(subtotal + gstAmount);

  return {
    baseUnitPrice: roundCurrency(baseUnitPrice),
    variantModifier: roundCurrency(variantModifier),
    effectiveBaseRate: roundCurrency(effectiveBaseRate),
    appliedSlab,
    quantity: safeQty,
    unitRate,
    subtotal,
    gstAmount,
    totalAmount,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
