import type { SupabaseClient } from '@supabase/supabase-js';

export interface TemplateColorway {
  id: string;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  bgHex: string;
  textHex: string;
}

export interface TemplateTextField {
  key: string;
  label: string;
  defaultValue: string;
  required?: boolean;
  maxLength?: number;
  zone: 'front' | 'back';
}

export interface DesignTemplate {
  id: string;
  slug: string;
  name: string;
  category: string;
  size_tag: string | null;
  fold_tag: string | null;
  shape_tag: string | null;
  material_tag: string | null;
  preview_style: string;
  colorways: TemplateColorway[];
  text_schema: TemplateTextField[];
  is_active: boolean;
}

export interface MakeItYoursState {
  companyName: string;
  tagline: string;
  phone: string;
  logoDataUrl: string | null;
}

export const STARTER_DESIGN_TEMPLATES: DesignTemplate[] = [
  // Visiting Card (3 templates)
  {
    id: 'tpl-vc-1',
    slug: 'vc-executive-slate',
    name: 'Executive Slate Minimal',
    category: 'Visiting Card',
    size_tag: '89x51 mm',
    fold_tag: null,
    shape_tag: 'none',
    material_tag: '350 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'navy', label: 'Navy Gold', primaryHex: '#0F172A', secondaryHex: '#D97706', bgHex: '#FFFFFF', textHex: '#0F172A' },
      { id: 'cobalt', label: 'Royal Blue', primaryHex: '#1D4ED8', secondaryHex: '#60A5FA', bgHex: '#F8FAFC', textHex: '#0F172A' },
      { id: 'emerald', label: 'Forest', primaryHex: '#065F46', secondaryHex: '#34D399', bgHex: '#FFFFFF', textHex: '#064E3B' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Name', defaultValue: 'Apex Print Industries', required: true, zone: 'front' },
      { key: 'tagline', label: 'Role / Tagline', defaultValue: 'Precision Commercial Printing', required: false, zone: 'front' },
      { key: 'phone', label: 'Phone / Contact', defaultValue: '+91 98110 00000', required: true, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-vc-2',
    slug: 'vc-rounded-modern',
    name: 'Modern Rounded Studio',
    category: 'Visiting Card',
    size_tag: '89x51 mm',
    fold_tag: null,
    shape_tag: 'rounded',
    material_tag: '400 GSM',
    preview_style: 'bold',
    colorways: [
      { id: 'indigo', label: 'Indigo', primaryHex: '#312E81', secondaryHex: '#818CF8', bgHex: '#EEF2FF', textHex: '#1E1B4B' },
      { id: 'crimson', label: 'Crimson', primaryHex: '#991B1B', secondaryHex: '#F87171', bgHex: '#FEF2F2', textHex: '#450A0A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Name', defaultValue: 'Studio Horizon', required: true, zone: 'front' },
      { key: 'tagline', label: 'Tagline', defaultValue: 'Architecture & Interiors', required: false, zone: 'front' },
      { key: 'phone', label: 'Phone', defaultValue: '+91 98200 11223', required: true, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-vc-3',
    slug: 'vc-oval-luxury',
    name: 'Luxury Gold Foil Crest',
    category: 'Visiting Card',
    size_tag: '89x51 mm',
    fold_tag: null,
    shape_tag: 'oval',
    material_tag: '350 GSM',
    preview_style: 'luxury',
    colorways: [
      { id: 'obsidian', label: 'Obsidian Gold', primaryHex: '#18181B', secondaryHex: '#F59E0B', bgHex: '#18181B', textHex: '#FAFAFA' },
      { id: 'ivory', label: 'Ivory Gold', primaryHex: '#78350F', secondaryHex: '#D97706', bgHex: '#FFFBEB', textHex: '#451A03' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Name', defaultValue: 'Aurelia Jewels', required: true, zone: 'front' },
      { key: 'tagline', label: 'Tagline', defaultValue: 'Bespoke Heritage Craft', required: false, zone: 'front' },
      { key: 'phone', label: 'Phone', defaultValue: '+91 98111 45678', required: true, zone: 'front' },
    ],
    is_active: true,
  },
  // Brochure (3 templates)
  {
    id: 'tpl-br-1',
    slug: 'brochure-corporate-trifold',
    name: 'Corporate 6-Panel Tri-Fold',
    category: 'Brochure',
    size_tag: 'DL',
    fold_tag: 'tri-fold',
    shape_tag: null,
    material_tag: '170 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'blue', label: 'Cobalt Blue', primaryHex: '#1E40AF', secondaryHex: '#3B82F6', bgHex: '#FFFFFF', textHex: '#0F172A' },
      { id: 'teal', label: 'Teal Press', primaryHex: '#0F766E', secondaryHex: '#2DD4BF', bgHex: '#F0FDFA', textHex: '#134E4A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Name', defaultValue: 'Meridian Solutions', required: true, zone: 'front' },
      { key: 'tagline', label: 'Headline / Tagline', defaultValue: 'Annual Capabilities & Product Suite', required: true, zone: 'front' },
      { key: 'phone', label: 'Contact Phone', defaultValue: '+91 98110 22334', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-br-2',
    slug: 'brochure-zfold-a6',
    name: 'Accordion Z-Fold Showcase',
    category: 'Brochure',
    size_tag: 'A6',
    fold_tag: 'z-fold',
    shape_tag: null,
    material_tag: '170 GSM',
    preview_style: 'bold',
    colorways: [
      { id: 'violet', label: 'Electric Violet', primaryHex: '#5B21B6', secondaryHex: '#A78BFA', bgHex: '#F5F3FF', textHex: '#2E1065' },
      { id: 'slate', label: 'Slate Pro', primaryHex: '#0F172A', secondaryHex: '#38BDF8', bgHex: '#FFFFFF', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Name', defaultValue: 'Kinetix Robotics', required: true, zone: 'front' },
      { key: 'tagline', label: 'Tagline', defaultValue: 'Industrial Automation Guide', required: false, zone: 'front' },
      { key: 'phone', label: 'Support Line', defaultValue: '+91 98110 66778', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-br-3',
    slug: 'brochure-bifold-a5-clean',
    name: 'Clean Bi-Fold Product Sheet',
    category: 'Brochure',
    size_tag: 'A5',
    fold_tag: 'bi-fold',
    shape_tag: null,
    material_tag: '250 GSM',
    preview_style: 'minimal',
    colorways: [
      { id: 'charcoal', label: 'Charcoal', primaryHex: '#1E293B', secondaryHex: '#94A3B8', bgHex: '#FFFFFF', textHex: '#0F172A' },
      { id: 'amber', label: 'Warm Amber', primaryHex: '#B45309', secondaryHex: '#F59E0B', bgHex: '#FFFBEB', textHex: '#451A03' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Title', defaultValue: 'Vanguard Systems', required: true, zone: 'front' },
      { key: 'tagline', label: 'Subtitle', defaultValue: '2027 Product Catalogue', required: false, zone: 'front' },
      { key: 'phone', label: 'Helpline', defaultValue: '+91 98990 44556', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  // Stickers and Labels (3 templates)
  {
    id: 'tpl-st-1',
    slug: 'sticker-round-seal',
    name: 'Round Brand Seal Sticker',
    category: 'Stickers and Labels',
    size_tag: '3x3 in',
    fold_tag: null,
    shape_tag: 'circle',
    material_tag: 'Vinyl',
    preview_style: 'bold',
    colorways: [
      { id: 'royal', label: 'Royal Blue', primaryHex: '#2563EB', secondaryHex: '#DBEAFE', bgHex: '#FFFFFF', textHex: '#1E3A8A' },
      { id: 'rose', label: 'Berry', primaryHex: '#BE123C', secondaryHex: '#FFE4E6', bgHex: '#FFFFFF', textHex: '#881337' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Name', defaultValue: 'Pure Craft Co.', required: true, zone: 'front' },
      { key: 'tagline', label: 'Badge Text', defaultValue: '100% Authentic Quality', required: false, zone: 'front' },
      { key: 'phone', label: 'Batch / Phone', defaultValue: '+91 98110 55667', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-st-2',
    slug: 'sticker-oval-artisan',
    name: 'Artisan Oval Packaging Label',
    category: 'Stickers and Labels',
    size_tag: '3x3 in',
    fold_tag: null,
    shape_tag: 'oval',
    material_tag: 'Vinyl',
    preview_style: 'botanical',
    colorways: [
      { id: 'sage', label: 'Botanical Sage', primaryHex: '#15803D', secondaryHex: '#BBF7D0', bgHex: '#F0FDF4', textHex: '#14532D' },
      { id: 'gold', label: 'Gilded Black', primaryHex: '#1C1917', secondaryHex: '#D97706', bgHex: '#FAFAF9', textHex: '#1C1917' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Label Brand', defaultValue: 'GreenLeaf Botanicals', required: true, zone: 'front' },
      { key: 'tagline', label: 'Product Note', defaultValue: 'Cold-Pressed Organic Blend', required: false, zone: 'front' },
      { key: 'phone', label: 'Care Line', defaultValue: '+91 98765 00112', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-st-3',
    slug: 'sticker-custom-contour',
    name: 'Custom Die-Cut PNG Contour',
    category: 'Stickers and Labels',
    size_tag: '3x3 in',
    fold_tag: null,
    shape_tag: 'custom',
    material_tag: 'Vinyl',
    preview_style: 'bold',
    colorways: [
      { id: 'cyan', label: 'Studio Cyan', primaryHex: '#0284C7', secondaryHex: '#E0F2FE', bgHex: '#FFFFFF', textHex: '#0C4A6E' },
      { id: 'magenta', label: 'Pop Pink', primaryHex: '#DB2777', secondaryHex: '#FCE7F3', bgHex: '#FFFFFF', textHex: '#831843' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Sticker Title', defaultValue: 'Custom Logo Cut', required: true, zone: 'front' },
      { key: 'tagline', label: '3mm White Border', defaultValue: 'Upload Transparent PNG', required: false, zone: 'front' },
      { key: 'phone', label: 'Handle / URL', defaultValue: '@printflow.in', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  // Flyers (2 templates)
  {
    id: 'tpl-fl-1',
    slug: 'flyer-promo-bold',
    name: 'High-Impact Promo Flyer',
    category: 'Flyers',
    size_tag: 'A5',
    fold_tag: null,
    shape_tag: null,
    material_tag: '130 GSM',
    preview_style: 'bold',
    colorways: [
      { id: 'electric', label: 'Electric Blue', primaryHex: '#2563EB', secondaryHex: '#FACC15', bgHex: '#EFF6FF', textHex: '#0F172A' },
      { id: 'coral', label: 'Coral Sunset', primaryHex: '#DC2626', secondaryHex: '#FB923C', bgHex: '#FFF7ED', textHex: '#431407' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Business / Event', defaultValue: 'Grand Launch Offer', required: true, zone: 'front' },
      { key: 'tagline', label: 'Offer Tagline', defaultValue: 'Flat 20% Off Bulk Orders', required: true, zone: 'front' },
      { key: 'phone', label: 'Call Now', defaultValue: '+91 98110 77889', required: true, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-fl-2',
    slug: 'flyer-corporate-a4',
    name: 'Corporate Event Handout',
    category: 'Flyers',
    size_tag: 'A4',
    fold_tag: null,
    shape_tag: null,
    material_tag: '170 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'navy', label: 'Navy', primaryHex: '#1E3A8A', secondaryHex: '#60A5FA', bgHex: '#FFFFFF', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company / Summit', defaultValue: 'India Manufacturing Expo', required: true, zone: 'front' },
      { key: 'tagline', label: 'Keynote Summary', defaultValue: 'Hall B · Pragati Maidan, New Delhi', required: false, zone: 'front' },
      { key: 'phone', label: 'Registration Phone', defaultValue: '+91 11 4500 8900', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  // Envelopes (2 templates)
  {
    id: 'tpl-env-1',
    slug: 'envelope-dl-corporate',
    name: 'Corporate DL Office Envelope',
    category: 'Envelopes',
    size_tag: 'DL',
    fold_tag: null,
    shape_tag: null,
    material_tag: '100 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'slate', label: 'Corporate Blue', primaryHex: '#1E3A8A', secondaryHex: '#3B82F6', bgHex: '#FFFFFF', textHex: '#0F172A' },
      { id: 'graphite', label: 'Graphite', primaryHex: '#334155', secondaryHex: '#64748B', bgHex: '#FFFFFF', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Name', defaultValue: 'Sterling Logistics Pvt. Ltd.', required: true, zone: 'front' },
      { key: 'tagline', label: 'Sender Address', defaultValue: 'Phase II Industrial Area, New Delhi', required: false, zone: 'front' },
      { key: 'phone', label: 'Phone', defaultValue: '+91 11 4000 5000', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-env-2',
    slug: 'envelope-c5-minimal',
    name: 'C5 Executive Mailer',
    category: 'Envelopes',
    size_tag: 'C5',
    fold_tag: null,
    shape_tag: null,
    material_tag: '120 GSM',
    preview_style: 'minimal',
    colorways: [
      { id: 'emerald', label: 'Emerald Accent', primaryHex: '#065F46', secondaryHex: '#10B981', bgHex: '#FFFFFF', textHex: '#064E3B' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Organization', defaultValue: 'Indus FinServe', required: true, zone: 'front' },
      { key: 'tagline', label: 'Return Address', defaultValue: 'Nariman Point, Mumbai 400021', required: false, zone: 'front' },
      { key: 'phone', label: 'Desk Phone', defaultValue: '+91 22 6100 9000', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  // Diary (2 templates)
  {
    id: 'tpl-dy-1',
    slug: 'diary-pu-monogram',
    name: 'Executive PU Monogram Diary',
    category: 'Diary',
    size_tag: '40x80 mm',
    fold_tag: null,
    shape_tag: null,
    material_tag: 'PU Leather',
    preview_style: 'luxury',
    colorways: [
      { id: 'blue', label: 'Classic Blue', primaryHex: '#1E3A8A', secondaryHex: '#60A5FA', bgHex: '#1E3A8A', textHex: '#FFFFFF' },
      { id: 'red', label: 'Crimson Red', primaryHex: '#991B1B', secondaryHex: '#F87171', bgHex: '#991B1B', textHex: '#FFFFFF' },
      { id: 'black', label: 'Matte Black', primaryHex: '#1E293B', secondaryHex: '#94A3B8', bgHex: '#1E293B', textHex: '#FFFFFF' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company / Monogram', defaultValue: 'VERTEX GROUP', required: true, zone: 'front' },
      { key: 'tagline', label: 'Year / Edition', defaultValue: 'Executive Edition 2027', required: false, zone: 'front' },
      { key: 'phone', label: 'Contact / Web', defaultValue: 'vertexgroup.in', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-dy-2',
    slug: 'diary-corporate-gift',
    name: 'Annual Corporate Gift Planner',
    category: 'Diary',
    size_tag: '40x80 mm',
    fold_tag: null,
    shape_tag: null,
    material_tag: 'PU Leather',
    preview_style: 'corporate',
    colorways: [
      { id: 'black', label: 'Black', primaryHex: '#1E293B', secondaryHex: '#F59E0B', bgHex: '#1E293B', textHex: '#FFFFFF' },
      { id: 'blue', label: 'Blue', primaryHex: '#1E3A8A', secondaryHex: '#93C5FD', bgHex: '#1E3A8A', textHex: '#FFFFFF' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Name', defaultValue: 'BHARAT TECH CORP', required: true, zone: 'front' },
      { key: 'tagline', label: 'Planner Subtitle', defaultValue: '2027 Leadership Diary', required: false, zone: 'front' },
      { key: 'phone', label: 'Phone / Email', defaultValue: '+91 98110 00000', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  // Carry Bag (2 templates)
  {
    id: 'tpl-cb-1',
    slug: 'carry-bag-boutique',
    name: 'Boutique Chest-Print Carry Bag',
    category: 'Carry Bag',
    size_tag: 'Medium',
    fold_tag: null,
    shape_tag: null,
    material_tag: 'Kraft',
    preview_style: 'minimal',
    colorways: [
      { id: 'kraft', label: 'Natural Kraft', primaryHex: '#78350F', secondaryHex: '#D97706', bgHex: '#F5EFE6', textHex: '#451A03' },
      { id: 'ink', label: 'Deep Ink', primaryHex: '#0F172A', secondaryHex: '#475569', bgHex: '#F5EFE6', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Name', defaultValue: 'Maison Atelier', required: true, zone: 'front' },
      { key: 'tagline', label: 'Boutique Tagline', defaultValue: 'Handcrafted Goods · New Delhi', required: false, zone: 'front' },
      { key: 'phone', label: 'Phone / Social', defaultValue: '@maisonatelier', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-cb-2',
    slug: 'carry-bag-retail-bold',
    name: 'Retail Storefront Tote',
    category: 'Carry Bag',
    size_tag: 'Small',
    fold_tag: null,
    shape_tag: null,
    material_tag: 'Art Paper',
    preview_style: 'bold',
    colorways: [
      { id: 'royal', label: 'Royal Ink', primaryHex: '#1D4ED8', secondaryHex: '#60A5FA', bgHex: '#F5EFE6', textHex: '#1E3A8A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Store Name', defaultValue: 'URBAN THREADS', required: true, zone: 'front' },
      { key: 'tagline', label: 'Store City', defaultValue: 'Connaught Place · Mumbai · Bengaluru', required: false, zone: 'front' },
      { key: 'phone', label: 'Support', defaultValue: '+91 98110 44550', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  // Calendars, Notepad, Sunboard, Tent Card, Mono Carton, Catalogue, Hard Bound Book, Butter Paper
  {
    id: 'tpl-wc-1',
    slug: 'calendar-wall-corporate-2027',
    name: 'Corporate Wall Calendar 2027',
    category: 'Wall Calendar',
    size_tag: 'A4',
    fold_tag: null,
    shape_tag: null,
    material_tag: '170 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'navy', label: 'Navy Corporate', primaryHex: '#1E293B', secondaryHex: '#2563EB', bgHex: '#FFFFFF', textHex: '#0F172A' },
      { id: 'crimson', label: 'Festival Red', primaryHex: '#B91C1C', secondaryHex: '#F59E0B', bgHex: '#FFFBEB', textHex: '#451A03' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Header', defaultValue: 'Bharat Precision Works', required: true, zone: 'front' },
      { key: 'tagline', label: 'Slogan / Branches', defaultValue: 'Engineering Excellence Since 1998', required: false, zone: 'front' },
      { key: 'phone', label: 'Toll-Free / Phone', defaultValue: '+91 1800 120 2027', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-tc-1',
    slug: 'calendar-table-desk-2027',
    name: 'Desk Wire-O Calendar 2027',
    category: 'Table Calendar',
    size_tag: '10x20 cm',
    fold_tag: null,
    shape_tag: null,
    material_tag: '300 GSM',
    preview_style: 'minimal',
    colorways: [
      { id: 'slate', label: 'Modern Slate', primaryHex: '#0F172A', secondaryHex: '#3B82F6', bgHex: '#FFFFFF', textHex: '#0F172A' },
      { id: 'emerald', label: 'Emerald', primaryHex: '#065F46', secondaryHex: '#10B981', bgHex: '#ECFDF5', textHex: '#064E3B' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Name', defaultValue: 'Nova FinTech', required: true, zone: 'front' },
      { key: 'tagline', label: 'Desk Tagline', defaultValue: 'Smart Capital Solutions', required: false, zone: 'front' },
      { key: 'phone', label: 'Contact', defaultValue: '+91 98110 99001', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-np-1',
    slug: 'notepad-gst-billbook',
    name: 'GST Tax Invoice Bill Book',
    category: 'Notepad',
    size_tag: '5.5x8.5 in',
    fold_tag: null,
    shape_tag: null,
    material_tag: '80 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'blue', label: 'Classic Blue', primaryHex: '#1D4ED8', secondaryHex: '#64748B', bgHex: '#FFFFFF', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Company Name', defaultValue: 'YOUR COMPANY NAME · BILL BOOK', required: true, zone: 'front' },
      { key: 'tagline', label: 'Address & GSTIN', defaultValue: 'Address Line · Phone · GSTIN: 07XXXXX0000X1Z5', required: true, zone: 'front' },
      { key: 'phone', label: 'Footer Terms', defaultValue: 'Terms & Conditions: Thank you for your business!', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-sb-1',
    slug: 'sunboard-a2-promo',
    name: 'A2 Retail Display Standee',
    category: 'Sunboard 3mm and 5mm',
    size_tag: 'A2',
    fold_tag: null,
    shape_tag: 'none',
    material_tag: '5mm Sunboard',
    preview_style: 'bold',
    colorways: [
      { id: 'cobalt', label: 'Retail Blue', primaryHex: '#1D4ED8', secondaryHex: '#FACC15', bgHex: '#EFF6FF', textHex: '#0F172A' },
      { id: 'dark', label: 'Showroom Black', primaryHex: '#0F172A', secondaryHex: '#38BDF8', bgHex: '#0F172A', textHex: '#FFFFFF' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Display Headline', defaultValue: 'NEW SEASON ARRIVALS', required: true, zone: 'front' },
      { key: 'tagline', label: 'Sub-Headline', defaultValue: 'Scan QR or Visit Counter #2', required: false, zone: 'front' },
      { key: 'phone', label: 'Store Helpline', defaultValue: '+91 98110 33445', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-tt-1',
    slug: 'tentcard-cafe-table',
    name: 'Tabletop Cafe Menu Tent',
    category: 'Tent Card',
    size_tag: '7x5 in',
    fold_tag: null,
    shape_tag: null,
    material_tag: '350 GSM',
    preview_style: 'festive',
    colorways: [
      { id: 'espresso', label: 'Espresso', primaryHex: '#451A03', secondaryHex: '#D97706', bgHex: '#FFFBEB', textHex: '#451A03' },
      { id: 'mint', label: 'Bistro Teal', primaryHex: '#0F766E', secondaryHex: '#5EEAD4', bgHex: '#F0FDFA', textHex: '#134E4A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Cafe / Brand', defaultValue: 'ROAST & BREW', required: true, zone: 'front' },
      { key: 'tagline', label: 'Special Offer', defaultValue: 'Artisan Coffee & Bakes Daily', required: false, zone: 'front' },
      { key: 'phone', label: 'Order / Wi-Fi', defaultValue: 'Ask staff for table service', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-mc-1',
    slug: 'mono-carton-kraft-box',
    name: 'Kraft Hamper Box Emblem',
    category: 'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)',
    size_tag: 'Standard',
    fold_tag: null,
    shape_tag: null,
    material_tag: '350 GSM Kraft',
    preview_style: 'minimal',
    colorways: [
      { id: 'kraft', label: 'Kraft Ink', primaryHex: '#78350F', secondaryHex: '#B45309', bgHex: '#E7D3B8', textHex: '#451A03' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Brand Crest', defaultValue: 'ARTISAN BAKES', required: true, zone: 'front' },
      { key: 'tagline', label: 'Box Subtitle', defaultValue: 'Freshly Packed · Consume Same Day', required: false, zone: 'front' },
      { key: 'phone', label: 'FSSAI / Phone', defaultValue: '+91 98110 88776', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-cat-1',
    slug: 'catalogue-lookbook-clean',
    name: 'Commercial Product Catalogue',
    category: 'Catalogue',
    size_tag: 'A4',
    fold_tag: null,
    shape_tag: null,
    material_tag: '170 GSM',
    preview_style: 'corporate',
    colorways: [
      { id: 'slate', label: 'Editorial Slate', primaryHex: '#0F172A', secondaryHex: '#2563EB', bgHex: '#FFFFFF', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Catalogue Title', defaultValue: '2027 Wholesale Lookbook', required: true, zone: 'front' },
      { key: 'tagline', label: 'Collection Note', defaultValue: 'Complete Range & Specifications', required: false, zone: 'front' },
      { key: 'phone', label: 'Sales Desk', defaultValue: '+91 98110 11990', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-hb-1',
    slug: 'hardbound-coffee-table',
    name: 'Hardcover Collector Monograph',
    category: 'Hard Bound Book',
    size_tag: 'A4',
    fold_tag: null,
    shape_tag: null,
    material_tag: 'Hardcover',
    preview_style: 'luxury',
    colorways: [
      { id: 'charcoal', label: 'Collector Gold', primaryHex: '#1E293B', secondaryHex: '#D97706', bgHex: '#F8FAFC', textHex: '#0F172A' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Book Title', defaultValue: 'CHRONICLES OF DESIGN', required: true, zone: 'front' },
      { key: 'tagline', label: 'Author / Publisher', defaultValue: 'Limited Edition Hardcover', required: false, zone: 'front' },
      { key: 'phone', label: 'Edition / ISBN', defaultValue: 'First Edition · 2027', required: false, zone: 'front' },
    ],
    is_active: true,
  },
  {
    id: 'tpl-bp-1',
    slug: 'butter-paper-bakery-wrap',
    name: 'Food-Grade Bakery Seal Wrap',
    category: 'Butter Paper',
    size_tag: 'A3',
    fold_tag: null,
    shape_tag: null,
    material_tag: '40 GSM',
    preview_style: 'minimal',
    colorways: [
      { id: 'sepia', label: 'Warm Sepia', primaryHex: '#78350F', secondaryHex: '#D97706', bgHex: '#FFFFFF', textHex: '#451A03' },
    ],
    text_schema: [
      { key: 'companyName', label: 'Bakery / Cafe', defaultValue: 'BREAD & CO.', required: true, zone: 'front' },
      { key: 'tagline', label: 'Pattern Subtext', defaultValue: 'Fresh Everyday', required: false, zone: 'front' },
      { key: 'phone', label: 'Contact', defaultValue: '+91 98110 66554', required: false, zone: 'front' },
    ],
    is_active: true,
  },
];

export function getDefaultSchemaForCategory(
  category: string,
  productName: string
): TemplateTextField[] {
  const match = STARTER_DESIGN_TEMPLATES.find((t) => t.category === category);
  if (match && match.text_schema.length > 0) {
    return match.text_schema;
  }
  return [
    {
      key: 'companyName',
      label: 'Headline / Brand Name',
      defaultValue: productName,
      required: true,
      zone: 'front',
    },
    {
      key: 'tagline',
      label: 'Subtitle / Tagline',
      defaultValue: 'Double-click to edit or add your logo',
      required: false,
      zone: 'front',
    },
    {
      key: 'phone',
      label: 'Phone / Website',
      defaultValue: '+91 98110 00000',
      required: false,
      zone: 'front',
    },
  ];
}

export async function fetchTemplatesForCategory(
  supabase: SupabaseClient,
  category: string
): Promise<DesignTemplate[]> {
  try {
    const { data, error } = await supabase
      .from('design_templates')
      .select('*')
      .eq('category', category)
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      return data as unknown as DesignTemplate[];
    }
  } catch {
    // Table may not be migrated yet; seamlessly fall back to starter templates
  }
  return STARTER_DESIGN_TEMPLATES.filter((t) => t.category === category);
}

export function filterTemplatesBySpecs(
  templates: DesignTemplate[],
  filters: {
    sizeTag?: string | null;
    foldTag?: string | null;
    shapeTag?: string | null;
    materialTag?: string | null;
  }
): DesignTemplate[] {
  const hasAnyFilter = Boolean(
    filters.sizeTag || filters.foldTag || filters.shapeTag || filters.materialTag
  );
  if (!hasAnyFilter) return templates;

  const exactMatches = templates.filter((tpl) => {
    if (
      filters.foldTag &&
      tpl.fold_tag &&
      tpl.fold_tag.toLowerCase() !== filters.foldTag.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.shapeTag &&
      filters.shapeTag !== 'none' &&
      tpl.shape_tag &&
      tpl.shape_tag.toLowerCase() !== filters.shapeTag.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.sizeTag &&
      tpl.size_tag &&
      !tpl.size_tag.toLowerCase().includes(filters.sizeTag.toLowerCase()) &&
      !filters.sizeTag.toLowerCase().includes(tpl.size_tag.toLowerCase())
    ) {
      return false;
    }
    if (
      filters.materialTag &&
      tpl.material_tag &&
      !filters.materialTag.toLowerCase().includes(tpl.material_tag.toLowerCase()) &&
      !tpl.material_tag.toLowerCase().includes(filters.materialTag.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  // Always return matching templates first, or fall back to category templates if filters are super narrow
  return exactMatches.length > 0 ? exactMatches : templates;
}
