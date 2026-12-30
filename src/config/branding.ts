/**
 * Central Branding Configuration (OBS-2 / TC-B01 / TC-G02)
 *
 * Swap official press identity, contact details, logo URL, and legal copy
 * in this single file — Navbar, Layout Footer, Login, Loading, Admin, and
 * Checkout automatically consume these exports.
 *
 * ADMIN HYGIENE NOTE (test slug removal):
 * Once pre-launch verification is complete, remove the temporary test product
 * slug `heaven-test` via the Admin Dashboard -> Products & Variants tab
 * (or delete it from `public.products` where slug = 'heaven-test').
 */

export const pressName = 'PrintFlow';
export const logoUrl = '';
export const tagline =
  'Commercial offset and digital web-to-print studio delivering calibrated visiting cards, brochures, packaging cartons, calendars, and corporate stationery with All India Delivery.';
export const address =
  'Industrial Printing Hub, Phase II, Naraina Press Corridor, New Delhi 110028';
// GOLIVE-06: Placeholder phone number — swap with Vishal's official press desk number before launch.
export const phone = '+91 98110 00000';
export const supportEmail = 'support@printflow.in';
export const copyrightText = 'PrintFlow Commercial Press. All rights reserved.';
export const seoTitle = 'PrintFlow | Custom Web-to-Print Studio & Bulk Printing';

export const branding = {
  pressName,
  logoUrl,
  tagline,
  address,
  phone,
  supportEmail,
  copyrightText,
  seoTitle,
} as const;

export const TEST_PRODUCT_SLUGS_TO_CLEANUP = ['heaven-test'] as const;
