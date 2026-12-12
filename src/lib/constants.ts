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

export function isValidPrintCategory(
  value: string | undefined | null
): value is PrintCategory {
  return Boolean(
    value && (PRINT_CATEGORIES as readonly string[]).includes(value)
  );
}
