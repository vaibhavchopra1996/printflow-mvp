import { describe, expect, it } from 'vitest';
import {
  GST_RATE,
  calculatePricing,
  formatINR,
  getApplicableSlab,
  roundCurrency,
  sortQuantitySlabs,
} from '@/lib/pricing';

describe('pricing.ts', () => {
  const sampleSlabs = [
    { qty: 100, discount_pct: 0 },
    { qty: 500, discount_pct: 10 },
    { qty: 1000, discount_pct: 20 },
  ];

  it('calculates base unit price and 18% GST with 2-decimal rounding', () => {
    const result = calculatePricing({
      baseUnitPrice: 2.5,
      slabs: sampleSlabs,
      quantity: 100,
    });

    expect(result.baseUnitPrice).toBe(2.5);
    expect(result.variantModifier).toBe(0);
    expect(result.effectiveBaseRate).toBe(2.5);
    expect(result.appliedSlab).toEqual({ qty: 100, discount_pct: 0 });
    expect(result.unitRate).toBe(2.5);
    expect(result.subtotal).toBe(250);
    expect(result.gstAmount).toBe(roundCurrency(250 * GST_RATE));
    expect(result.totalAmount).toBe(295);
    expect(Number.isNaN(result.totalAmount)).toBe(false);
  });

  it('respects bulk quantity slab boundaries (100 / 500 / 1000 pcs)', () => {
    expect(getApplicableSlab(sampleSlabs, 99).discount_pct).toBe(0);
    expect(getApplicableSlab(sampleSlabs, 100)).toEqual({ qty: 100, discount_pct: 0 });
    expect(getApplicableSlab(sampleSlabs, 499)).toEqual({ qty: 100, discount_pct: 0 });
    expect(getApplicableSlab(sampleSlabs, 500)).toEqual({ qty: 500, discount_pct: 10 });
    expect(getApplicableSlab(sampleSlabs, 999)).toEqual({ qty: 500, discount_pct: 10 });
    expect(getApplicableSlab(sampleSlabs, 1000)).toEqual({ qty: 1000, discount_pct: 20 });
    expect(getApplicableSlab(sampleSlabs, 5000)).toEqual({ qty: 1000, discount_pct: 20 });
  });

  it('applies negative variant modifiers accurately and formats cleanly without "+-"', () => {
    const result = calculatePricing({
      baseUnitPrice: 5.0,
      variant: { price_modifier: -1.0 },
      slabs: sampleSlabs,
      quantity: 500,
    });

    expect(result.variantModifier).toBe(-1);
    expect(result.effectiveBaseRate).toBe(4);
    expect(result.unitRate).toBe(3.6);
    expect(result.subtotal).toBe(1800);
    expect(result.gstAmount).toBe(324);
    expect(result.totalAmount).toBe(2124);

    const formattedMod =
      result.variantModifier < 0
        ? `-${formatINR(Math.abs(result.variantModifier))}`
        : `+${formatINR(result.variantModifier)}`;
    expect(formattedMod).toBe('-₹1.00');
    expect(formattedMod).not.toContain('+-');
  });

  it('clamps invalid / non-positive quantities safely in calculatePricing and UI bounds', () => {
    const minSlabQty = sortQuantitySlabs(sampleSlabs)[0].qty;
    const maxOrderQty = 100000;
    const clampOrderQty = (raw: number) =>
      Math.min(maxOrderQty, Math.max(minSlabQty, Math.floor(raw || 0)));

    expect(clampOrderQty(-50)).toBe(100);
    expect(clampOrderQty(0)).toBe(100);
    expect(clampOrderQty(999999)).toBe(100000);

    const zeroResult = calculatePricing({
      baseUnitPrice: 3.33,
      slabs: sampleSlabs,
      quantity: 0,
    });
    const negResult = calculatePricing({
      baseUnitPrice: 3.33,
      slabs: sampleSlabs,
      quantity: -50,
    });

    expect(zeroResult.quantity).toBe(1);
    expect(negResult.quantity).toBe(1);
    expect(Number.isFinite(zeroResult.totalAmount)).toBe(true);
    expect(Number.isFinite(negResult.totalAmount)).toBe(true);
  });

  it('avoids floating-point drift on repeating decimals and 18% GST', () => {
    const result = calculatePricing({
      baseUnitPrice: 1.99,
      variant: { price_modifier: 0.3 },
      slabs: [{ qty: 1, discount_pct: 7 }],
      quantity: 333,
    });

    const expectedUnit = roundCurrency(2.29 * 0.93);
    const expectedSub = roundCurrency(expectedUnit * 333);
    const expectedGst = roundCurrency(expectedSub * 0.18);
    const expectedTotal = roundCurrency(expectedSub + expectedGst);

    expect(result.unitRate).toBe(expectedUnit);
    expect(result.subtotal).toBe(expectedSub);
    expect(result.gstAmount).toBe(expectedGst);
    expect(result.totalAmount).toBe(expectedTotal);
    expect(result.totalAmount).toBe(Number(result.totalAmount.toFixed(2)));
    expect(Number.isNaN(result.gstAmount)).toBe(false);
  });
});
