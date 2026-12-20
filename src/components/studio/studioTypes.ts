import type { FabricObject } from 'fabric';

export type StudioRailTab =
  | 'product'
  | 'text'
  | 'fonts'
  | 'uploads'
  | 'background'
  | 'guides'
  | null;

export type FontCategory = 'Traditional' | 'Modern' | 'Script';

export interface CuratedFontItem {
  name: string;
  category: FontCategory;
  supportsBold?: boolean;
  supportsItalic?: boolean;
}

export const CURATED_GOOGLE_FONTS: CuratedFontItem[] = [
  { name: 'Inter', category: 'Modern', supportsBold: true, supportsItalic: true },
  { name: 'Playfair Display', category: 'Traditional', supportsBold: true, supportsItalic: true },
  { name: 'Merriweather', category: 'Traditional', supportsBold: true, supportsItalic: true },
  { name: 'Lora', category: 'Traditional', supportsBold: true, supportsItalic: true },
  { name: 'Oswald', category: 'Modern', supportsBold: true, supportsItalic: false },
  { name: 'Montserrat', category: 'Modern', supportsBold: true, supportsItalic: true },
  { name: 'Poppins', category: 'Modern', supportsBold: true, supportsItalic: true },
  { name: 'Bebas Neue', category: 'Modern', supportsBold: false, supportsItalic: false },
  { name: 'Dancing Script', category: 'Script', supportsBold: true, supportsItalic: false },
  { name: 'Pacifico', category: 'Script', supportsBold: false, supportsItalic: false },
  { name: 'Great Vibes', category: 'Script', supportsBold: false, supportsItalic: false },
  { name: 'Libre Baskerville', category: 'Traditional', supportsBold: true, supportsItalic: true },
  { name: 'Raleway', category: 'Modern', supportsBold: true, supportsItalic: true },
  { name: 'Roboto Slab', category: 'Traditional', supportsBold: true, supportsItalic: false },
  { name: 'Abril Fatface', category: 'Traditional', supportsBold: false, supportsItalic: false },
];

export function getFontStyleSupport(fontName: string): {
  supportsBold: boolean;
  supportsItalic: boolean;
} {
  const match = CURATED_GOOGLE_FONTS.find(
    (f) => f.name.toLowerCase() === fontName.toLowerCase()
  );
  if (!match) return { supportsBold: true, supportsItalic: true };
  return {
    supportsBold: match.supportsBold !== false,
    supportsItalic: match.supportsItalic !== false,
  };
}

const loadedGoogleFonts = new Set<string>(['Inter']);

export function loadGoogleFont(fontName: string, onLoaded?: () => void) {
  if (typeof document === 'undefined' || !fontName) return;
  if (loadedGoogleFonts.has(fontName)) {
    onLoaded?.();
    return;
  }
  const encoded = encodeURIComponent(fontName).replace(/%20/g, '+');
  const linkId = `pf-gfont-${encoded.toLowerCase()}`;
  if (!document.getElementById(linkId)) {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,700;1,400&display=swap`;
    document.head.appendChild(link);
  }
  loadedGoogleFonts.add(fontName);
  if (typeof document.fonts !== 'undefined' && document.fonts.load) {
    document.fonts
      .load(`16px "${fontName}"`)
      .then(() => onLoaded?.())
      .catch(() => onLoaded?.());
  } else {
    onLoaded?.();
  }
}

export const QUICK_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Black', hex: '#000000' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Gold', hex: '#D97706' },
  { name: 'Navy', hex: '#1E3A8A' },
];

export const STUDIO_BG_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Warm Alabaster', hex: '#FAF9F6' },
  { name: 'Studio Gray', hex: '#F4F4F5' },
  { name: 'Obsidian', hex: '#090D16' },
  { name: 'Royal Navy', hex: '#1E3A8A' },
  { name: 'Soft Cream', hex: '#FEF3C7' },
  { name: 'Mint Wash', hex: '#ECFDF5' },
  { name: 'Blush', hex: '#FEE2E2' },
];

export const FONT_FAMILIES = [
  'Inter',
  'Arial',
  'Helvetica',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Impact',
  'Verdana',
  'Trebuchet MS',
];

export const UPLOAD_TIMEOUT_MS = 20000;
export const MAX_UPLOAD_RETRIES = 2;

export type SchemaBoundObject = FabricObject & {
  isStarterSubtitle?: boolean;
  isBleedGuide?: boolean;
  isShapeTemplateOverlay?: boolean;
  isShapeOverlay?: boolean;
  isStudioGuideOverlay?: boolean;
  isStudioOverlay?: boolean;
  isButterPaperTileGroup?: boolean;
  isAdminMockupOverlay?: boolean;
  isMockupBackdrop?: boolean;
  schemaKey?: string;
  isPlaceholder?: boolean;
  isEdited?: boolean;
  naturalWidthPx?: number;
  originalWidth?: number;
  originalHeight?: number;
  imageLabel?: string;
};
