export const PRINT_CATEGORIES = [
  'Brochure',
  'Flyers',
  'Butter Paper',
  'Visiting Card',
  'Diary',
  'Table Calendar',
  'Wall Calendar',
  'Tent Card',
  'Stickers and Labels',
  'Notepad',
  'Envelopes',
  'Sunboard 3mm and 5mm',
  'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)',
  'Catalogue',
  'Hard Bound Book',
  'Carry Bag',
] as const;

export type PrintCategory = (typeof PRINT_CATEGORIES)[number];

export const NAVBAR_QUICK_CATEGORIES = PRINT_CATEGORIES.slice(0, 6);

export const CATEGORY_FALLBACK_IMAGES: Record<PrintCategory, string> = {
  Brochure:
    'https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=900&q=80',
  Flyers:
    'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=80',
  'Butter Paper':
    'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=900&q=80',
  'Visiting Card':
    'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80',
  Diary:
    'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=900&q=80',
  'Table Calendar':
    'https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=900&q=80',
  'Wall Calendar':
    'https://images.unsplash.com/photo-1506784365847-bbad939e9335?auto=format&fit=crop&w=900&q=80',
  'Tent Card':
    'https://images.unsplash.com/photo-1572044162444-ad60f128bdea?auto=format&fit=crop&w=900&q=80',
  'Stickers and Labels':
    'https://images.unsplash.com/photo-1626785774573-4b799315345d?auto=format&fit=crop&w=900&q=80',
  Notepad:
    'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=900&q=80',
  Envelopes:
    'https://images.unsplash.com/photo-1579208575657-c595a05383b7?auto=format&fit=crop&w=900&q=80',
  'Sunboard 3mm and 5mm':
    'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=900&q=80',
  'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)':
    'https://images.unsplash.com/photo-1607166452427-7e4477079cb9?auto=format&fit=crop&w=900&q=80',
  Catalogue:
    'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=900&q=80',
  'Hard Bound Book':
    'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80',
  'Carry Bag':
    'https://images.unsplash.com/photo-1591561954557-26941169b49e?auto=format&fit=crop&w=900&q=80',
};

export function isValidPrintCategory(
  value: string | undefined | null
): value is PrintCategory {
  return Boolean(
    value && (PRINT_CATEGORIES as readonly string[]).includes(value)
  );
}

export function getProductPreviewImage(
  category: string,
  previewImageUrl?: string | null
): string | null {
  if (previewImageUrl && previewImageUrl.trim().length > 0) {
    return previewImageUrl;
  }
  if (isValidPrintCategory(category)) {
    return CATEGORY_FALLBACK_IMAGES[category];
  }
  return null;
}
