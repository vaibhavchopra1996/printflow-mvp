import {
  isBrochureSizeCompatible,
  type BrochureFoldType,
  type DieCutShapeType,
} from '@/config/studioPresets';
import type { ProductVariant } from '@/types/database';

export interface CompatibilityResult {
  compatible: boolean;
  reason?: string;
}

export function checkVariantCompatibility(params: {
  category: string;
  variant: Pick<ProductVariant, 'paper_gsm' | 'finish' | 'dimensions'>;
  brochureFold?: BrochureFoldType;
  dieCutShape?: DieCutShapeType;
}): CompatibilityResult {
  const { category, variant, brochureFold = 'bi-fold', dieCutShape = 'none' } = params;
  const varText = `${variant.dimensions ?? ''} ${variant.paper_gsm} ${variant.finish}`;

  if (category === 'Brochure') {
    if (!isBrochureSizeCompatible(brochureFold, varText)) {
      return {
        compatible: false,
        reason: 'Incompatible: A5 is too narrow for Tri-Fold / Z-Fold (use DL or A6).',
      };
    }
  }

  if (category === 'Stickers and Labels') {
    return checkStickerShapeMaterialCompatibility(dieCutShape, varText);
  }

  return { compatible: true };
}

export function checkStickerShapeMaterialCompatibility(
  shape: DieCutShapeType,
  materialOrVariantText: string
): CompatibilityResult {
  const lower = materialOrVariantText.toLowerCase();

  // Custom contour or Leaf die-cut requires flexible Vinyl / PVC / BOPP / Clear film
  const isUncoatedOrPaperOnly =
    (lower.includes('kraft') || lower.includes('uncoated') || lower.includes('paper')) &&
    !lower.includes('vinyl') &&
    !lower.includes('pvc') &&
    !lower.includes('bopp') &&
    !lower.includes('synthetic');

  if ((shape === 'custom' || shape === 'leaf') && isUncoatedOrPaperOnly) {
    return {
      compatible: false,
      reason: 'Incompatible: Custom / Leaf die-cut requires Vinyl, PVC, or BOPP stock.',
    };
  }

  if (shape === 'square' && lower.includes('round roll')) {
    return {
      compatible: false,
      reason: 'Incompatible: Round roll stock only supports Circle / Oval shapes.',
    };
  }

  return { compatible: true };
}

export function checkCatalogueBindingRule(params: {
  category?: string | null;
  variantText?: string | null;
  pageCount: number;
}): { valid: boolean; warning?: string } {
  if (params.category !== 'Catalogue') {
    return { valid: true };
  }
  const lower = (params.variantText ?? '').toLowerCase();
  const requires24Pages =
    lower.includes('perfect') ||
    lower.includes('album') ||
    lower.includes('glue') ||
    lower.includes('hardcover') ||
    lower.includes('hard bound');

  if (requires24Pages && params.pageCount < 24) {
    return {
      valid: false,
      warning: `Binding Rule Warning: Perfect-Bound / Album Catalogue requires at least 24 pages (currently ${params.pageCount} pages). Select Saddle-Stitch or increase to 24+ pages.`,
    };
  }

  return { valid: true };
}

export async function detectPdfPageCount(file: File): Promise<number | null> {
  if (!file.name.toLowerCase().endsWith('.pdf')) return null;
  try {
    const buffer = await file.slice(0, 6 * 1024 * 1024).arrayBuffer();
    const text = new TextDecoder('latin1').decode(buffer);
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0) {
      return matches.length;
    }
    return 1;
  } catch {
    return null;
  }
}
