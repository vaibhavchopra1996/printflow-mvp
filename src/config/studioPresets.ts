import type { CSSProperties } from 'react';
import type { PrintCategory } from '@/lib/constants';

export type MarginPresetId = 'A' | 'B' | 'C' | 'D' | 'E';

export interface EdgeMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface MarginPresetConfig {
  id: MarginPresetId;
  name: string;
  shortLabel: string;
  description: string;
  bleedMm: EdgeMarginsMm;
  safeMm: EdgeMarginsMm;
  bleedEqualsTrim?: boolean;
}

export interface PxBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type BrochureFoldType = 'bi-fold' | 'tri-fold' | 'z-fold';
export type BrochureSizeOption = 'DL' | 'A6' | 'A5';
export type BrochureSide = 'outside' | 'inside';
export type EnvelopeSide = 'front' | 'back';

export interface StudioMarginGeometry {
  preset: MarginPresetConfig;
  trimBoxPx: PxBox;
  safeBoxPx: PxBox;
  trimWidthMm: number;
  trimHeightMm: number;
  bleedWidthMm: number;
  bleedHeightMm: number;
  pxPerMmX: number;
  pxPerMmY: number;
}

export const MARGIN_PRESETS: Record<MarginPresetId, MarginPresetConfig> = {
  A: {
    id: 'A',
    name: 'Preset A (+1.50 / -1.50 mm Symmetric)',
    shortLabel: 'Preset A (±1.50 mm)',
    description:
      'Symmetric +1.50 mm bleed & -1.50 mm safe inset for Visiting Cards (89×51 mm trim / 91.9×53.8 mm bleed), Round/Oval/Square Stickers, Notepads/Bill Books, Table Calendar & Butter Paper.',
    bleedMm: { top: 1.5, right: 1.5, bottom: 1.5, left: 1.5 },
    safeMm: { top: 1.5, right: 1.5, bottom: 1.5, left: 1.5 },
  },
  B: {
    id: 'B',
    name: 'Preset B (+2.00 / -2.00 mm Symmetric)',
    shortLabel: 'Preset B (±2.00 mm)',
    description:
      'Symmetric +2.00 mm bleed & -2.00 mm safe inset for Custom Shape Stickers (3"×3") & Sunboard / Foam Boards (A2 594×420 mm trim / 598×424 mm bleed).',
    bleedMm: { top: 2.0, right: 2.0, bottom: 2.0, left: 2.0 },
    safeMm: { top: 2.0, right: 2.0, bottom: 2.0, left: 2.0 },
  },
  C: {
    id: 'C',
    name: 'Preset C (+3.00 / -3.00 mm Symmetric)',
    shortLabel: 'Preset C (±3.00 mm)',
    description:
      'Symmetric +3.00 mm bleed & -3.00 mm safe inset for Brochures (DL/A6), Wall Calendar (A4 double landscape 210×297 mm), Mono Carton (~+3.18 mm), Catalogue & Hard Bound Book.',
    bleedMm: { top: 3.0, right: 3.0, bottom: 3.0, left: 3.0 },
    safeMm: { top: 3.0, right: 3.0, bottom: 3.0, left: 3.0 },
  },
  D: {
    id: 'D',
    name: 'Preset D (Asymmetric Bleed / Safe)',
    shortLabel: 'Preset D (Asymmetric)',
    description:
      'Asymmetric margins for Envelopes (+31 mm W / +3 mm H bleed; -9 mm W / -6 mm H safe shifted right) & Tent Cards (+3.18 mm W / +6.35 mm H).',
    bleedMm: { top: 1.5, right: 3.0, bottom: 1.5, left: 28.0 },
    safeMm: { top: 3.0, right: 3.0, bottom: 3.0, left: 6.0 },
  },
  E: {
    id: 'E',
    name: 'Preset E (Bleed = Trim)',
    shortLabel: 'Preset E (Bleed = Trim)',
    description:
      'Zero bleed overhang (Bleed = Trim) for Diary PU cover imprints (40×80 mm) & Carry Bags (45×170 mm Small / 115×220 mm Medium).',
    bleedMm: { top: 0, right: 0, bottom: 0, left: 0 },
    safeMm: { top: 0, right: 0, bottom: 0, left: 0 },
    bleedEqualsTrim: true,
  },
};

function matchesAny(haystack: string, needles: string[]): boolean {
  const lower = haystack.toLowerCase();
  return needles.some((n) => lower.includes(n));
}

export function resolveMarginPresetConfig(params: {
  category?: PrintCategory | string | null;
  productSlug?: string | null;
  productName?: string | null;
  variantDimensions?: string | null;
  envelopeSide?: EnvelopeSide;
}): MarginPresetConfig {
  const category = (params.category ?? '').trim();
  const contextText = `${params.productSlug ?? ''} ${params.productName ?? ''} ${
    params.variantDimensions ?? ''
  }`.toLowerCase();

  // Preset E: Diary & Carry Bag (Bleed = Trim)
  if (category === 'Diary' || category === 'Carry Bag') {
    return MARGIN_PRESETS.E;
  }

  // Preset D: Envelopes & Tent Card (Asymmetric)
  if (category === 'Envelopes') {
    if (params.envelopeSide === 'back') {
      return {
        ...MARGIN_PRESETS.D,
        name: 'Preset D (Envelope Back — Plain Rectangle)',
        shortLabel: 'Preset D (Back)',
        bleedMm: { top: 1.5, right: 1.5, bottom: 1.5, left: 1.5 },
        safeMm: { top: 3.0, right: 3.0, bottom: 3.0, left: 3.0 },
      };
    }
    // Front: +31 mm W / +3 mm H bleed; -9 mm W / -6 mm H safe shifted right
    return {
      ...MARGIN_PRESETS.D,
      name: 'Preset D (Envelope Front — Right-Shifted Safe)',
      shortLabel: 'Preset D (Asymmetric)',
      bleedMm: { top: 1.5, right: 3.0, bottom: 1.5, left: 28.0 },
      safeMm: { top: 3.0, right: 3.0, bottom: 3.0, left: 6.0 },
    };
  }

  if (category === 'Tent Card') {
    return {
      ...MARGIN_PRESETS.D,
      name: 'Preset D (Tent Card +3.18 mm W / +6.35 mm H)',
      shortLabel: 'Preset D (Tent Card)',
      bleedMm: { top: 6.35, right: 3.18, bottom: 6.35, left: 3.18 },
      safeMm: { top: 6.35, right: 3.18, bottom: 6.35, left: 3.18 },
    };
  }

  // Preset B: Custom Shape Stickers (3"x3") & Sunboard / Foam Boards
  if (category === 'Sunboard 3mm and 5mm') {
    return MARGIN_PRESETS.B;
  }
  if (
    category === 'Stickers and Labels' &&
    matchesAny(contextText, ['custom', 'die-cut', 'die cut', '3x3', '3"x3"', '3" x 3"'])
  ) {
    return MARGIN_PRESETS.B;
  }

  // Preset C: Brochures, Wall Calendar, Mono Carton (~+3.18mm), Catalogue, Hard Bound Book
  if (
    category === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)'
  ) {
    return {
      ...MARGIN_PRESETS.C,
      name: 'Preset C (Mono Carton ±3.18 mm Symmetric)',
      shortLabel: 'Preset C (±3.18 mm)',
      bleedMm: { top: 3.18, right: 3.18, bottom: 3.18, left: 3.18 },
      safeMm: { top: 3.18, right: 3.18, bottom: 3.18, left: 3.18 },
    };
  }
  if (
    category === 'Brochure' ||
    category === 'Wall Calendar' ||
    category === 'Catalogue' ||
    category === 'Hard Bound Book'
  ) {
    return MARGIN_PRESETS.C;
  }

  // Preset A: Visiting Card (~+1.45mm / ±1.50mm), Round/Oval/Square Stickers, Notepad, Table Calendar, Butter Paper, Flyers
  if (category === 'Visiting Card') {
    return {
      ...MARGIN_PRESETS.A,
      name: 'Preset A (Visiting Card ±1.45–1.50 mm Symmetric)',
      shortLabel: 'Preset A (±1.50 mm)',
      bleedMm: { top: 1.45, right: 1.45, bottom: 1.45, left: 1.45 },
      safeMm: { top: 1.5, right: 1.5, bottom: 1.5, left: 1.5 },
    };
  }

  return MARGIN_PRESETS.A;
}

export function inferTrimDimensionsMm(params: {
  category?: PrintCategory | string | null;
  productSlug?: string | null;
  variantDimensions?: string | null;
  brochureFold?: BrochureFoldType;
}): { widthMm: number; heightMm: number } {
  const dim = (params.variantDimensions ?? '').trim();
  const lower = dim.toLowerCase();
  const slugLower = (params.productSlug ?? '').toLowerCase();

  // Explicit mm match e.g. "89 x 51 mm" or "297x210mm"
  const mmMatch = dim.match(
    /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*mm/i
  );
  if (mmMatch) {
    return {
      widthMm: parseFloat(mmMatch[1]),
      heightMm: parseFloat(mmMatch[2]),
    };
  }

  // Explicit cm match e.g. "22 x 11 cm" or "14.6x11 cm"
  const cmMatch = dim.match(
    /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*cm/i
  );
  if (cmMatch) {
    return {
      widthMm: parseFloat(cmMatch[1]) * 10,
      heightMm: parseFloat(cmMatch[2]) * 10,
    };
  }

  // Explicit inch match e.g. `7" x 5"` or `4"x5.5"` or `3.5 x 2.0 in`
  const inMatch = dim.match(
    /(\d+(?:\.\d+)?)\s*(?:"|in)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:"|in)/i
  );
  if (inMatch) {
    return {
      widthMm: Math.round(parseFloat(inMatch[1]) * 25.4 * 100) / 100,
      heightMm: Math.round(parseFloat(inMatch[2]) * 25.4 * 100) / 100,
    };
  }

  // Category & standard code fallbacks (also infer from slug when category is omitted)
  const cat = params.category ?? '';
  const hint = `${cat} ${lower} ${slugLower}`.toLowerCase();
  if (cat === 'Visiting Card' || hint.includes('visiting-card') || hint.includes('visiting card')) {
    return { widthMm: 89, heightMm: 51 };
  }
  if (cat === 'Stickers and Labels' || hint.includes('sticker') || hint.includes('label')) {
    return { widthMm: 76.2, heightMm: 76.2 };
  }
  if (cat === 'Notepad' || hint.includes('notepad')) {
    if (lower.includes('5.5') && lower.includes('8.5')) {
      return { widthMm: 139.7, heightMm: 215.9 };
    }
    return { widthMm: 101.6, heightMm: 139.7 };
  }
  if (cat === 'Table Calendar' || hint.includes('table-calendar') || hint.includes('table calendar')) {
    return { widthMm: 100, heightMm: 200 };
  }
  if (cat === 'Butter Paper' || hint.includes('butter-paper') || hint.includes('butter paper')) {
    return { widthMm: 297, heightMm: 420 };
  }
  if (cat === 'Sunboard 3mm and 5mm' || hint.includes('sunboard')) {
    return { widthMm: 594, heightMm: 420 };
  }
  if (cat === 'Brochure' || hint.includes('brochure')) {
    if (lower.includes('a6') || slugLower.includes('a6')) {
      return { widthMm: 315, heightMm: 148.5 };
    }
    return { widthMm: 297, heightMm: 210 };
  }
  if (cat === 'Wall Calendar' || hint.includes('wall-calendar') || hint.includes('wall calendar')) {
    return { widthMm: 210, heightMm: 297 };
  }
  if (cat === 'Envelopes' || hint.includes('envelope')) {
    if (lower.includes('#10') || lower.includes('10')) {
      return { widthMm: 241, heightMm: 105 };
    }
    if (lower.includes('c5')) return { widthMm: 229, heightMm: 162 };
    if (lower.includes('14.6')) return { widthMm: 146, heightMm: 110 };
    return { widthMm: 220, heightMm: 110 };
  }
  if (cat === 'Tent Card' || hint.includes('tent-card') || hint.includes('tent card')) {
    return { widthMm: 177.8, heightMm: 127 };
  }
  if (cat === 'Diary' || hint.includes('diary')) {
    return { widthMm: 40, heightMm: 80 };
  }
  if (cat === 'Carry Bag' || hint.includes('carry-bag') || hint.includes('carry bag')) {
    if (lower.includes('medium')) return { widthMm: 115, heightMm: 220 };
    return { widthMm: 45, heightMm: 170 };
  }
  if (cat === 'Hard Bound Book' || hint.includes('hard-bound') || hint.includes('hard bound')) {
    return { widthMm: 297, heightMm: 210 };
  }
  if (cat === 'Flyers' || hint.includes('flyer')) {
    return { widthMm: 148, heightMm: 210 };
  }
  if (cat === 'Catalogue' || hint.includes('catalogue') || hint.includes('catalog')) {
    return { widthMm: 210, heightMm: 297 };
  }

  return { widthMm: 210, heightMm: 148 };
}

export function computeStudioMarginGeometry(params: {
  canvasWidthPx: number;
  canvasHeightPx: number;
  category?: PrintCategory | string | null;
  productSlug?: string | null;
  productName?: string | null;
  variantDimensions?: string | null;
  brochureFold?: BrochureFoldType;
  envelopeSide?: EnvelopeSide;
}): StudioMarginGeometry {
  const preset = resolveMarginPresetConfig({
    category: params.category,
    productSlug: params.productSlug,
    productName: params.productName,
    variantDimensions: params.variantDimensions,
    envelopeSide: params.envelopeSide,
  });

  const trim = inferTrimDimensionsMm({
    category: params.category,
    productSlug: params.productSlug,
    variantDimensions: params.variantDimensions,
    brochureFold: params.brochureFold,
  });

  const bleedWidthMm = trim.widthMm + preset.bleedMm.left + preset.bleedMm.right;
  const bleedHeightMm = trim.heightMm + preset.bleedMm.top + preset.bleedMm.bottom;

  const pxPerMmX = params.canvasWidthPx / bleedWidthMm;
  const pxPerMmY = params.canvasHeightPx / bleedHeightMm;

  if (preset.bleedEqualsTrim) {
    // Preset E: Bleed = Trim; keep 1px blue border on edge and 3px green dashed inside so both are visible
    const blueInset = 1;
    const greenInset = 4;
    return {
      preset,
      trimBoxPx: {
        left: blueInset,
        top: blueInset,
        width: Math.max(20, params.canvasWidthPx - blueInset * 2),
        height: Math.max(20, params.canvasHeightPx - blueInset * 2),
      },
      safeBoxPx: {
        left: greenInset,
        top: greenInset,
        width: Math.max(16, params.canvasWidthPx - greenInset * 2),
        height: Math.max(16, params.canvasHeightPx - greenInset * 2),
      },
      trimWidthMm: trim.widthMm,
      trimHeightMm: trim.heightMm,
      bleedWidthMm: trim.widthMm,
      bleedHeightMm: trim.heightMm,
      pxPerMmX,
      pxPerMmY,
    };
  }

  const trimLeft = Math.max(2, Math.round(preset.bleedMm.left * pxPerMmX));
  const trimTop = Math.max(2, Math.round(preset.bleedMm.top * pxPerMmY));
  const trimRight = Math.max(2, Math.round(preset.bleedMm.right * pxPerMmX));
  const trimBottom = Math.max(2, Math.round(preset.bleedMm.bottom * pxPerMmY));

  const trimBoxPx: PxBox = {
    left: trimLeft,
    top: trimTop,
    width: Math.max(24, params.canvasWidthPx - trimLeft - trimRight),
    height: Math.max(24, params.canvasHeightPx - trimTop - trimBottom),
  };

  const safeInsetLeft = Math.max(2, Math.round(preset.safeMm.left * pxPerMmX));
  const safeInsetTop = Math.max(2, Math.round(preset.safeMm.top * pxPerMmY));
  const safeInsetRight = Math.max(2, Math.round(preset.safeMm.right * pxPerMmX));
  const safeInsetBottom = Math.max(2, Math.round(preset.safeMm.bottom * pxPerMmY));

  const safeBoxPx: PxBox = {
    left: trimBoxPx.left + safeInsetLeft,
    top: trimBoxPx.top + safeInsetTop,
    width: Math.max(16, trimBoxPx.width - safeInsetLeft - safeInsetRight),
    height: Math.max(16, trimBoxPx.height - safeInsetTop - safeInsetBottom),
  };

  return {
    preset,
    trimBoxPx,
    safeBoxPx,
    trimWidthMm: trim.widthMm,
    trimHeightMm: trim.heightMm,
    bleedWidthMm: Math.round(bleedWidthMm * 100) / 100,
    bleedHeightMm: Math.round(bleedHeightMm * 100) / 100,
    pxPerMmX,
    pxPerMmY,
  };
}

// ============================================================================
// MODULE 6: Brochure Vertical Fold-Lines & Fold Compatibility Guard
// ============================================================================

export function isBrochureSizeCompatible(
  fold: BrochureFoldType,
  sizeOrDimensionsText: string
): boolean {
  if (fold === 'tri-fold' || fold === 'z-fold') {
    const isA5 = /\ba5\b/i.test(sizeOrDimensionsText);
    if (isA5) return false;
  }
  return true;
}

export function inferBrochureFoldFromText(text?: string | null): BrochureFoldType {
  const lower = (text ?? '').toLowerCase();
  if (lower.includes('z-fold') || lower.includes('z fold')) return 'z-fold';
  if (lower.includes('tri-fold') || lower.includes('tri fold') || lower.includes('trifold')) {
    return 'tri-fold';
  }
  return 'bi-fold';
}

export function inferBrochureSizeFromText(
  text?: string | null
): BrochureSizeOption {
  const lower = (text ?? '').toLowerCase();
  if (/\ba6\b/i.test(lower) || lower.includes('315')) return 'A6';
  if (/\ba5\b/i.test(lower)) return 'A5';
  return 'DL';
}

export function getBrochureFoldGuideSpec(
  fold: BrochureFoldType,
  side: BrochureSide = 'outside'
): {
  lineFractions: number[];
  panelLabels: string[];
} {
  if (fold === 'bi-fold') {
    return {
      lineFractions: [0.5],
      panelLabels:
        side === 'outside'
          ? ['Back Cover', 'Front Cover']
          : ['Inside Left', 'Inside Right'],
    };
  }
  if (fold === 'z-fold') {
    return {
      lineFractions: [1 / 3, 2 / 3],
      panelLabels:
        side === 'outside'
          ? ['Back Cover', 'Inside Flap', 'Front Cover']
          : ['Inside Left', 'Inside Center', 'Inside Right'],
    };
  }
  // tri-fold
  return {
    lineFractions: [1 / 3, 2 / 3],
    panelLabels:
      side === 'outside'
        ? ['Inside Flap', 'Back Cover', 'Front Cover']
        : ['Inside Left', 'Inside Center', 'Inside Right'],
  };
}

// ============================================================================
// MODULE 8: 2027 Indian Calendar Month Grids & Holidays
// ============================================================================

export interface CalendarMonth2027 {
  monthIndex: number;
  label: string;
  shortLabel: string;
  daysInMonth: number;
  startDayOfWeek: number; // 0 = Sun, 6 = Sat
  holidays: Record<number, string>;
}

const INDIAN_HOLIDAYS_2027: Record<number, Record<number, string>> = {
  0: {
    1: "New Year's Day",
    14: 'Lohri / Pongal',
    15: 'Makar Sankranti',
    26: 'Republic Day',
  },
  1: {
    11: 'Vasant Panchami',
    19: 'Shivaji Jayanti',
  },
  2: {
    6: 'Maha Shivaratri',
    10: 'Eid al-Fitr',
    23: 'Holi',
    26: 'Good Friday',
  },
  3: {
    7: 'Ugadi / Gudi Padwa',
    14: 'Ambedkar Jayanti / Vaisakhi',
    15: 'Ram Navami',
    19: 'Mahavir Jayanti',
  },
  4: {
    1: 'Labour Day',
    17: 'Eid al-Adha',
    20: 'Buddha Purnima',
  },
  5: {
    16: 'Muharram',
  },
  6: {
    5: 'Rath Yatra',
  },
  7: {
    15: 'Independence Day',
    17: 'Raksha Bandhan',
    25: 'Janmashtami',
  },
  8: {
    4: 'Ganesh Chaturthi',
    12: 'Onam',
  },
  9: {
    2: 'Gandhi Jayanti',
    9: 'Dussehra',
    29: 'Diwali',
  },
  10: {
    14: 'Guru Nanak Jayanti',
  },
  11: {
    25: 'Christmas Day',
  },
};

const MONTH_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;

export const CALENDAR_2027_MONTHS: CalendarMonth2027[] = MONTH_NAMES.map(
  (name, idx) => ({
    monthIndex: idx,
    label: `${name} 2027`,
    shortLabel: `${name.slice(0, 3)} 2027`,
    daysInMonth: new Date(2027, idx + 1, 0).getDate(),
    startDayOfWeek: new Date(2027, idx, 1).getDay(),
    holidays: INDIAN_HOLIDAYS_2027[idx] ?? {},
  })
);

// ============================================================================
// MODULE 4: Multi-Side & Multi-Page Studio Configuration
// ============================================================================

export type StudioPageKind =
  | 'single'
  | 'front'
  | 'back'
  | 'outside'
  | 'inside'
  | 'front-cover'
  | 'inside-front'
  | 'inside-back'
  | 'back-cover'
  | 'calendar-cover'
  | 'calendar-month'
  | 'catalogue-cover'
  | 'catalogue-spread';

export interface StudioPageSlot {
  id: string;
  label: string;
  shortLabel: string;
  kind: StudioPageKind;
  fabricJson: Record<string, unknown> | null;
  exportedPngUrl?: string;
  thumbnailDataUrl?: string;
  calendarLeaf?: string;
  isSpread?: boolean;
}

export function getStudioPageMode(category?: string | null):
  | 'dual-side'
  | 'dual-spread'
  | 'cover-4'
  | 'calendar-13'
  | 'catalogue-spreads'
  | 'carry-bag'
  | 'single' {
  if (
    category === 'Visiting Card' ||
    category === 'Flyers' ||
    category === 'Envelopes' ||
    category === 'Tent Card'
  ) {
    return 'dual-side';
  }
  if (category === 'Carry Bag') return 'carry-bag';
  if (category === 'Brochure') return 'dual-spread';
  if (category === 'Hard Bound Book') return 'cover-4';
  if (category === 'Table Calendar' || category === 'Wall Calendar') {
    return 'calendar-13';
  }
  if (category === 'Catalogue') return 'catalogue-spreads';
  return 'single';
}

export function createInitialStudioPages(params: {
  category?: string | null;
  carryBagBackEnabled?: boolean;
  cataloguePageCount?: number;
}): StudioPageSlot[] {
  const { category, carryBagBackEnabled = false, cataloguePageCount = 8 } = params;
  const mode = getStudioPageMode(category);

  if (mode === 'dual-side') {
    const frontLabel = category === 'Tent Card' ? 'Side A (Front)' : 'Front';
    const backLabel = category === 'Tent Card' ? 'Side B (Back)' : 'Back';
    return [
      { id: 'front', label: frontLabel, shortLabel: 'Front', kind: 'front', fabricJson: null },
      { id: 'back', label: backLabel, shortLabel: 'Back', kind: 'back', fabricJson: null },
    ];
  }

  if (mode === 'carry-bag') {
    const slots: StudioPageSlot[] = [
      { id: 'front', label: 'Front', shortLabel: 'Front', kind: 'front', fabricJson: null },
    ];
    if (carryBagBackEnabled) {
      slots.push({
        id: 'back',
        label: 'Back (+₹50/10)',
        shortLabel: 'Back',
        kind: 'back',
        fabricJson: null,
      });
    }
    return slots;
  }

  if (mode === 'dual-spread') {
    return [
      {
        id: 'outside',
        label: 'Outside Spread',
        shortLabel: 'Outside',
        kind: 'outside',
        fabricJson: null,
      },
      {
        id: 'inside',
        label: 'Inside Spread',
        shortLabel: 'Inside',
        kind: 'inside',
        fabricJson: null,
      },
    ];
  }

  if (mode === 'cover-4') {
    return [
      {
        id: 'front-cover',
        label: 'Front Cover',
        shortLabel: 'Front',
        kind: 'front-cover',
        fabricJson: null,
      },
      {
        id: 'inside-front',
        label: 'Inside Front',
        shortLabel: 'In Front',
        kind: 'inside-front',
        fabricJson: null,
      },
      {
        id: 'inside-back',
        label: 'Inside Back',
        shortLabel: 'In Back',
        kind: 'inside-back',
        fabricJson: null,
      },
      {
        id: 'back-cover',
        label: 'Back Cover',
        shortLabel: 'Back',
        kind: 'back-cover',
        fabricJson: null,
      },
    ];
  }

  if (mode === 'calendar-13') {
    return [
      {
        id: 'cover',
        label: 'Cover',
        shortLabel: 'Cover',
        kind: 'calendar-cover',
        calendarLeaf: 'Cover',
        fabricJson: null,
      },
      ...CALENDAR_2027_MONTHS.map((m) => ({
        id: m.label.toLowerCase().replace(/\s+/g, '-'),
        label: m.label,
        shortLabel: m.shortLabel.replace(' 2027', ''),
        kind: 'calendar-month' as const,
        calendarLeaf: m.label,
        fabricJson: null,
      })),
    ];
  }

  if (mode === 'catalogue-spreads') {
    const totalPages = Math.max(4, Math.min(32, cataloguePageCount));
    const slots: StudioPageSlot[] = [
      {
        id: 'cover',
        label: 'Cover (Page 1)',
        shortLabel: 'Cover',
        kind: 'catalogue-cover',
        fabricJson: null,
        isSpread: false,
      },
    ];
    for (let p = 2; p < totalPages; p += 2) {
      const end = Math.min(totalPages, p + 1);
      slots.push({
        id: `pages-${p}-${end}`,
        label: `Pages ${p}-${end}`,
        shortLabel: `P ${p}-${end}`,
        kind: 'catalogue-spread',
        fabricJson: null,
        isSpread: true,
      });
    }
    slots.push({
      id: 'back-cover',
      label: `Back Cover (Page ${totalPages})`,
      shortLabel: `P ${totalPages}`,
      kind: 'back-cover',
      fabricJson: null,
      isSpread: false,
    });
    return slots;
  }

  return [
    {
      id: 'main',
      label: 'Design Sheet',
      shortLabel: 'Sheet',
      kind: 'single',
      fabricJson: null,
    },
  ];
}

// ============================================================================
// MODULE 5: Die-Cut Shape Clip-Masks & Alpha-Channel Cutline Tracer
// ============================================================================

export type DieCutShapeType =
  | 'none'
  | 'rounded'
  | 'square'
  | 'oval'
  | 'circle'
  | 'leaf'
  | 'custom';

export const DIE_CUT_SHAPES: {
  id: DieCutShapeType;
  label: string;
  description: string;
}[] = [
  { id: 'none', label: 'Standard Rect', description: 'Rectangular trim' },
  { id: 'rounded', label: 'Rounded', description: 'Rounded corners' },
  { id: 'square', label: 'Square', description: '1:1 square die-cut' },
  { id: 'oval', label: 'Oval', description: 'Elliptical sticker/card' },
  { id: 'circle', label: 'Circle / Round', description: 'Circular die-cut' },
  { id: 'leaf', label: 'Leaf', description: 'Asymmetric leaf cutout' },
  { id: 'custom', label: 'Custom Alpha', description: 'PNG contour cutline' },
];

export function supportsDieCutShapeSelector(category?: string | null): boolean {
  return (
    category === 'Stickers and Labels' ||
    category === 'Visiting Card' ||
    category === 'Sunboard 3mm and 5mm'
  );
}

export function inferInitialDieCutShape(params: {
  category?: string | null;
  productSlug?: string | null;
  productName?: string | null;
  variantDimensions?: string | null;
}): DieCutShapeType {
  const cat = params.category ?? '';
  const text = `${params.productSlug ?? ''} ${params.productName ?? ''} ${
    params.variantDimensions ?? ''
  }`.toLowerCase();

  if (cat === 'Sunboard 3mm and 5mm') {
    return text.includes('custom') || text.includes('die') ? 'custom' : 'none';
  }
  if (cat === 'Stickers and Labels') {
    if (text.includes('oval')) return 'oval';
    if (text.includes('circle') || text.includes('round')) return 'circle';
    if (text.includes('leaf')) return 'leaf';
    if (text.includes('square')) return 'square';
    if (text.includes('custom') || text.includes('die')) return 'custom';
    return 'rounded';
  }
  if (cat === 'Visiting Card') {
    if (text.includes('oval')) return 'oval';
    if (text.includes('circle') || text.includes('round')) return 'circle';
    if (text.includes('leaf')) return 'leaf';
    if (text.includes('square')) return 'square';
    if (text.includes('rounded')) return 'rounded';
    return 'none';
  }
  return 'none';
}

export function getShapePreviewStyle(
  shape?: string | null
): CSSProperties | undefined {
  if (!shape || shape === 'none' || shape === 'custom') return undefined;
  if (shape === 'circle') return { clipPath: 'circle(46% at 50% 50%)' };
  if (shape === 'oval') return { clipPath: 'ellipse(47% 43% at 50% 50%)' };
  if (shape === 'rounded') return { borderRadius: '18px', overflow: 'hidden' };
  if (shape === 'square') return { clipPath: 'inset(4% round 8px)' };
  if (shape === 'leaf') {
    return {
      borderTopLeftRadius: '44%',
      borderBottomRightRadius: '44%',
      borderTopRightRadius: '10px',
      borderBottomLeftRadius: '10px',
      overflow: 'hidden',
    };
  }
  return undefined;
}

// ============================================================================
// MODULE 7: Product Mockup Imprint Clamping & Material Swatches
// ============================================================================

export type DiaryMaterialColor = 'blue' | 'red' | 'black';
export type MonoCartonMode = 'mode-a' | 'mode-b';

export const DIARY_MATERIAL_SWATCHES: {
  id: DiaryMaterialColor;
  label: string;
  baseHex: string;
  grainHex: string;
  spineHex: string;
  bandHex: string;
}[] = [
  {
    id: 'blue',
    label: 'Blue',
    baseHex: '#1E3A8A',
    grainHex: '#172554',
    spineHex: '#0F172A',
    bandHex: '#60A5FA',
  },
  {
    id: 'red',
    label: 'Red',
    baseHex: '#991B1B',
    grainHex: '#7F1D1D',
    spineHex: '#450A0A',
    bandHex: '#F87171',
  },
  {
    id: 'black',
    label: 'Black',
    baseHex: '#1E293B',
    grainHex: '#0F172A',
    spineHex: '#020617',
    bandHex: '#94A3B8',
  },
];

export function isMockupStudioCategory(
  category?: string | null,
  monoCartonMode: MonoCartonMode = 'mode-a'
): boolean {
  if (category === 'Diary' || category === 'Carry Bag') return true;
  if (
    category === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)' &&
    monoCartonMode === 'mode-a'
  ) {
    return true;
  }
  return false;
}

export interface MockupTransformState {
  centerX: number;
  centerY: number;
  scaleRatio: number;
}

export function computeMockupImprintBoxPx(params: {
  canvasWidthPx: number;
  canvasHeightPx: number;
  category?: string | null;
  variantDimensions?: string | null;
  monoCartonMode?: MonoCartonMode;
  mockupFaceRect?: PxBox | null;
  mockupTransform?: MockupTransformState | null;
}): PxBox | null {
  const {
    canvasWidthPx,
    canvasHeightPx,
    category,
    variantDimensions,
    monoCartonMode = 'mode-a',
    mockupFaceRect = null,
    mockupTransform = null,
  } = params;

  let baseBox: PxBox | null = null;

  if (category === 'Diary') {
    const padX = Math.round(canvasWidthPx * 0.08);
    const padY = Math.round(canvasHeightPx * 0.06);
    const face = mockupFaceRect ?? {
      left: padX,
      top: padY,
      width: canvasWidthPx - padX * 2,
      height: canvasHeightPx - padY * 2,
    };
    // Keep imprint centered inside PU cover face, clear of left spine and right elastic band
    const innerLeft = face.left + face.width * 0.12;
    const innerWidth = face.width * 0.74;
    const boxH = Math.round(face.height * 0.44);
    const boxW = Math.round(Math.min(innerWidth * 0.74, boxH * 0.52));
    baseBox = {
      left: Math.round(innerLeft + (innerWidth - boxW) / 2),
      top: Math.round(face.top + (face.height - boxH) / 2),
      width: boxW,
      height: boxH,
    };
  } else if (category === 'Carry Bag') {
    // Bounded horizontal chest print box strictly inside the bag front face (~16-19% side margin)
    const fallbackBagW = Math.min(
      Math.round(canvasWidthPx * 0.64),
      Math.round(canvasHeightPx * 0.78)
    );
    const fallbackBagH = Math.round(canvasHeightPx * 0.72);
    const fallbackBagLeft = Math.round((canvasWidthPx - fallbackBagW) / 2);
    const fallbackBagTop = Math.round(canvasHeightPx * 0.2);

    const face = mockupFaceRect ?? {
      left: fallbackBagLeft,
      top: fallbackBagTop + Math.round(fallbackBagH * 0.08),
      width: fallbackBagW,
      height: Math.round(fallbackBagH * 0.82),
    };

    const lower = (variantDimensions ?? '').toLowerCase();
    const isMedium = lower.includes('medium') || lower.includes('115');
    const boxW = Math.round(face.width * (isMedium ? 0.68 : 0.62));
    const boxH = Math.round(
      Math.min(face.height * (isMedium ? 0.28 : 0.18), boxW * (isMedium ? 0.56 : 0.34))
    );
    baseBox = {
      left: Math.round(face.left + (face.width - boxW) / 2),
      top: Math.round(face.top + face.height * 0.55 - boxH / 2),
      width: boxW,
      height: boxH,
    };
  } else if (
    category === 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)' &&
    monoCartonMode === 'mode-a'
  ) {
    const fallbackW = Math.round(canvasWidthPx * 0.76);
    const fallbackH = Math.round(canvasHeightPx * 0.74);
    const fallbackLeft = Math.round((canvasWidthPx - fallbackW) / 2);
    const fallbackTop = Math.round((canvasHeightPx - fallbackH) / 2);
    const face = mockupFaceRect ?? {
      left: fallbackLeft,
      top: fallbackTop + Math.round(fallbackH * 0.16),
      width: fallbackW,
      height: Math.round(fallbackH * 0.76),
    };

    const boxW = Math.round(face.width * 0.68);
    const boxH = Math.round(face.height * 0.48);
    baseBox = {
      left: Math.round(face.left + (face.width - boxW) / 2),
      top: Math.round(face.top + (face.height - boxH) / 2),
      width: boxW,
      height: boxH,
    };
  }

  if (!baseBox) return null;
  if (!mockupTransform) return baseBox;

  const { centerX, centerY, scaleRatio } = mockupTransform;
  const safeRatio = Math.max(0.25, scaleRatio);
  const baseCx = baseBox.left + baseBox.width / 2;
  const baseCy = baseBox.top + baseBox.height / 2;
  const nextW = Math.max(20, Math.round(baseBox.width * safeRatio));
  const nextH = Math.max(20, Math.round(baseBox.height * safeRatio));
  const nextCx = centerX + (baseCx - canvasWidthPx / 2) * safeRatio;
  const nextCy = centerY + (baseCy - canvasHeightPx / 2) * safeRatio;

  return {
    left: Math.round(nextCx - nextW / 2),
    top: Math.round(nextCy - nextH / 2),
    width: nextW,
    height: nextH,
  };
}

