import { describe, expect, it } from 'vitest';
import {
  MARGIN_PRESETS,
  computeStudioMarginGeometry,
  inferTrimDimensionsMm,
  resolveMarginPresetConfig,
} from '@/config/studioPresets';

describe('studioPresets.ts', () => {
  it('defines all five margin presets A through E', () => {
    expect(Object.keys(MARGIN_PRESETS).sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(MARGIN_PRESETS.A.bleedMm).toEqual({ top: 1.5, right: 1.5, bottom: 1.5, left: 1.5 });
    expect(MARGIN_PRESETS.B.bleedMm).toEqual({ top: 2.0, right: 2.0, bottom: 2.0, left: 2.0 });
    expect(MARGIN_PRESETS.C.bleedMm).toEqual({ top: 3.0, right: 3.0, bottom: 3.0, left: 3.0 });
    expect(MARGIN_PRESETS.D.bleedMm.left).toBe(28.0);
    expect(MARGIN_PRESETS.E.bleedEqualsTrim).toBe(true);
    expect(MARGIN_PRESETS.E.bleedMm).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it('resolves expected presets per product category', () => {
    expect(resolveMarginPresetConfig({ category: 'Visiting Card' }).id).toBe('A');
    expect(resolveMarginPresetConfig({ category: 'Sunboard 3mm and 5mm' }).id).toBe('B');
    expect(
      resolveMarginPresetConfig({
        category: 'Stickers and Labels',
        productSlug: 'custom-die-cut-stickers',
      }).id
    ).toBe('B');
    expect(resolveMarginPresetConfig({ category: 'Brochure' }).id).toBe('C');
    expect(resolveMarginPresetConfig({ category: 'Envelopes', envelopeSide: 'front' }).id).toBe('D');
    expect(resolveMarginPresetConfig({ category: 'Tent Card' }).id).toBe('D');
    expect(resolveMarginPresetConfig({ category: 'Diary' }).id).toBe('E');
    expect(resolveMarginPresetConfig({ category: 'Carry Bag' }).id).toBe('E');
  });

  it('computes accurate trim, bleed, and safe box geometry for symmetric and Bleed=Trim presets', () => {
    const vcGeo = computeStudioMarginGeometry({
      canvasWidthPx: 1050,
      canvasHeightPx: 600,
      category: 'Visiting Card',
    });

    expect(vcGeo.preset.id).toBe('A');
    expect(vcGeo.trimWidthMm).toBe(89);
    expect(vcGeo.trimHeightMm).toBe(51);
    expect(vcGeo.bleedWidthMm).toBeCloseTo(91.9, 1);
    expect(vcGeo.bleedHeightMm).toBeCloseTo(53.9, 1);
    expect(vcGeo.safeBoxPx.left).toBeGreaterThan(vcGeo.trimBoxPx.left);
    expect(vcGeo.safeBoxPx.width).toBeLessThan(vcGeo.trimBoxPx.width);

    const bagGeo = computeStudioMarginGeometry({
      canvasWidthPx: 800,
      canvasHeightPx: 1200,
      category: 'Carry Bag',
      variantDimensions: 'Medium',
    });

    expect(bagGeo.preset.id).toBe('E');
    expect(bagGeo.trimWidthMm).toBe(115);
    expect(bagGeo.trimHeightMm).toBe(220);
    expect(bagGeo.bleedWidthMm).toBe(bagGeo.trimWidthMm);
    expect(bagGeo.bleedHeightMm).toBe(bagGeo.trimHeightMm);
  });

  it('parses explicit mm, cm, and inch dimensions accurately', () => {
    expect(inferTrimDimensionsMm({ variantDimensions: '297 x 210 mm' })).toEqual({
      widthMm: 297,
      heightMm: 210,
    });
    expect(inferTrimDimensionsMm({ variantDimensions: '22 x 11 cm' })).toEqual({
      widthMm: 220,
      heightMm: 110,
    });
    expect(inferTrimDimensionsMm({ variantDimensions: '3.5 x 2.0 in' })).toEqual({
      widthMm: 88.9,
      heightMm: 50.8,
    });
  });
});
