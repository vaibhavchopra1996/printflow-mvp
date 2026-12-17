-- Module 10: Pre-Made Design Templates Gallery & Schema-Hydrated Studio
-- Creates public.design_templates with RLS policies and starter seeds across categories.

CREATE TABLE IF NOT EXISTS public.design_templates (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  size_tag TEXT,
  fold_tag TEXT,
  shape_tag TEXT,
  material_tag TEXT,
  preview_style TEXT DEFAULT 'corporate',
  colorways JSONB DEFAULT '[]'::jsonb,
  text_schema JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_design_templates_category_active
  ON public.design_templates(category, is_active);

ALTER TABLE public.design_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active design templates" ON public.design_templates;
CREATE POLICY "Public can view active design templates"
  ON public.design_templates FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admins can manage design templates" ON public.design_templates;
CREATE POLICY "Admins can manage design templates"
  ON public.design_templates FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON public.design_templates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.design_templates TO authenticated;

-- ============================================================================
-- STARTER TEMPLATE SEEDS (2-3 templates per major category)
-- ============================================================================

INSERT INTO public.design_templates (
  slug, name, category, size_tag, fold_tag, shape_tag, material_tag, preview_style, colorways, text_schema, is_active
)
VALUES
  (
    'vc-executive-slate',
    'Executive Slate Minimal',
    'Visiting Card',
    '89x51 mm',
    NULL,
    'none',
    '350 GSM',
    'corporate',
    '[{"id":"navy","label":"Navy Gold","primaryHex":"#0F172A","secondaryHex":"#D97706","bgHex":"#FFFFFF","textHex":"#0F172A"},{"id":"cobalt","label":"Royal Blue","primaryHex":"#1D4ED8","secondaryHex":"#60A5FA","bgHex":"#F8FAFC","textHex":"#0F172A"},{"id":"emerald","label":"Forest","primaryHex":"#065F46","secondaryHex":"#34D399","bgHex":"#FFFFFF","textHex":"#064E3B"}]'::jsonb,
    '[{"key":"companyName","label":"Company Name","defaultValue":"Apex Print Industries","required":true,"zone":"front"},{"key":"tagline","label":"Role / Tagline","defaultValue":"Precision Commercial Printing","required":false,"zone":"front"},{"key":"phone","label":"Phone / Contact","defaultValue":"+91 98110 00000","required":true,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'vc-rounded-modern',
    'Modern Rounded Studio',
    'Visiting Card',
    '89x51 mm',
    NULL,
    'rounded',
    '400 GSM',
    'bold',
    '[{"id":"indigo","label":"Indigo","primaryHex":"#312E81","secondaryHex":"#818CF8","bgHex":"#EEF2FF","textHex":"#1E1B4B"},{"id":"crimson","label":"Crimson","primaryHex":"#991B1B","secondaryHex":"#F87171","bgHex":"#FEF2F2","textHex":"#450A0A"}]'::jsonb,
    '[{"key":"companyName","label":"Company Name","defaultValue":"Studio Horizon","required":true,"zone":"front"},{"key":"tagline","label":"Tagline","defaultValue":"Architecture & Interiors","required":false,"zone":"front"},{"key":"phone","label":"Phone","defaultValue":"+91 98200 11223","required":true,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'brochure-corporate-trifold',
    'Corporate 6-Panel Tri-Fold',
    'Brochure',
    'DL',
    'tri-fold',
    NULL,
    '170 GSM',
    'corporate',
    '[{"id":"blue","label":"Cobalt Blue","primaryHex":"#1E40AF","secondaryHex":"#3B82F6","bgHex":"#FFFFFF","textHex":"#0F172A"},{"id":"teal","label":"Teal Press","primaryHex":"#0F766E","secondaryHex":"#2DD4BF","bgHex":"#F0FDFA","textHex":"#134E4A"}]'::jsonb,
    '[{"key":"companyName","label":"Company Name","defaultValue":"Meridian Solutions","required":true,"zone":"front"},{"key":"tagline","label":"Headline / Tagline","defaultValue":"Annual Capabilities & Product Suite","required":true,"zone":"front"},{"key":"phone","label":"Contact Phone","defaultValue":"+91 98110 22334","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'brochure-bifold-a5-clean',
    'Clean Bi-Fold Product Sheet',
    'Brochure',
    'A5',
    'bi-fold',
    NULL,
    '250 GSM',
    'minimal',
    '[{"id":"charcoal","label":"Charcoal","primaryHex":"#1E293B","secondaryHex":"#94A3B8","bgHex":"#FFFFFF","textHex":"#0F172A"},{"id":"amber","label":"Warm Amber","primaryHex":"#B45309","secondaryHex":"#F59E0B","bgHex":"#FFFBEB","textHex":"#451A03"}]'::jsonb,
    '[{"key":"companyName","label":"Brand Title","defaultValue":"Vanguard Systems","required":true,"zone":"front"},{"key":"tagline","label":"Subtitle","defaultValue":"2027 Product Catalogue","required":false,"zone":"front"},{"key":"phone","label":"Helpline","defaultValue":"+91 98990 44556","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'sticker-round-seal',
    'Round Brand Seal Sticker',
    'Stickers and Labels',
    '3x3 in',
    NULL,
    'circle',
    'Vinyl',
    'bold',
    '[{"id":"royal","label":"Royal Blue","primaryHex":"#2563EB","secondaryHex":"#DBEAFE","bgHex":"#FFFFFF","textHex":"#1E3A8A"},{"id":"rose","label":"Berry","primaryHex":"#BE123C","secondaryHex":"#FFE4E6","bgHex":"#FFFFFF","textHex":"#881337"}]'::jsonb,
    '[{"key":"companyName","label":"Brand Name","defaultValue":"Pure Craft Co.","required":true,"zone":"front"},{"key":"tagline","label":"Badge Text","defaultValue":"100% Authentic Quality","required":false,"zone":"front"},{"key":"phone","label":"Batch / Phone","defaultValue":"+91 98110 55667","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'sticker-oval-artisan',
    'Artisan Oval Packaging Label',
    'Stickers and Labels',
    '3x3 in',
    NULL,
    'oval',
    'Vinyl',
    'botanical',
    '[{"id":"sage","label":"Botanical Sage","primaryHex":"#15803D","secondaryHex":"#BBF7D0","bgHex":"#F0FDF4","textHex":"#14532D"},{"id":"gold","label":"Gilded Black","primaryHex":"#1C1917","secondaryHex":"#D97706","bgHex":"#FAFAF9","textHex":"#1C1917"}]'::jsonb,
    '[{"key":"companyName","label":"Label Brand","defaultValue":"GreenLeaf Botanicals","required":true,"zone":"front"},{"key":"tagline","label":"Product Note","defaultValue":"Cold-Pressed Organic Blend","required":false,"zone":"front"},{"key":"phone","label":"Care Line","defaultValue":"+91 98765 00112","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'flyer-promo-bold',
    'High-Impact Promo Flyer',
    'Flyers',
    'A5',
    NULL,
    NULL,
    '130 GSM',
    'bold',
    '[{"id":"electric","label":"Electric Blue","primaryHex":"#2563EB","secondaryHex":"#FACC15","bgHex":"#EFF6FF","textHex":"#0F172A"},{"id":"coral","label":"Coral Sunset","primaryHex":"#DC2626","secondaryHex":"#FB923C","bgHex":"#FFF7ED","textHex":"#431407"}]'::jsonb,
    '[{"key":"companyName","label":"Business / Event","defaultValue":"Grand Launch Offer","required":true,"zone":"front"},{"key":"tagline","label":"Offer Tagline","defaultValue":"Flat 20% Off Bulk Orders","required":true,"zone":"front"},{"key":"phone","label":"Call Now","defaultValue":"+91 98110 77889","required":true,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'envelope-dl-corporate',
    'Corporate DL Office Envelope',
    'Envelopes',
    'DL',
    NULL,
    NULL,
    '100 GSM',
    'corporate',
    '[{"id":"slate","label":"Corporate Blue","primaryHex":"#1E3A8A","secondaryHex":"#3B82F6","bgHex":"#FFFFFF","textHex":"#0F172A"},{"id":"graphite","label":"Graphite","primaryHex":"#334155","secondaryHex":"#64748B","bgHex":"#FFFFFF","textHex":"#0F172A"}]'::jsonb,
    '[{"key":"companyName","label":"Company Name","defaultValue":"Sterling Logistics Pvt. Ltd.","required":true,"zone":"front"},{"key":"tagline","label":"Sender Address","defaultValue":"Phase II Industrial Area, New Delhi","required":false,"zone":"front"},{"key":"phone","label":"Phone","defaultValue":"+91 11 4000 5000","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'diary-pu-monogram',
    'Executive PU Monogram Diary',
    'Diary',
    '40x80 mm',
    NULL,
    NULL,
    'PU Leather',
    'luxury',
    '[{"id":"blue","label":"Classic Blue","primaryHex":"#1E3A8A","secondaryHex":"#60A5FA","bgHex":"#1E3A8A","textHex":"#FFFFFF"},{"id":"red","label":"Crimson Red","primaryHex":"#991B1B","secondaryHex":"#F87171","bgHex":"#991B1B","textHex":"#FFFFFF"},{"id":"black","label":"Matte Black","primaryHex":"#1E293B","secondaryHex":"#94A3B8","bgHex":"#1E293B","textHex":"#FFFFFF"}]'::jsonb,
    '[{"key":"companyName","label":"Company / Monogram","defaultValue":"VERTEX GROUP","required":true,"zone":"front"},{"key":"tagline","label":"Year / Edition","defaultValue":"Executive Edition 2027","required":false,"zone":"front"},{"key":"phone","label":"Contact / Web","defaultValue":"vertexgroup.in","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'carry-bag-boutique',
    'Boutique Chest-Print Carry Bag',
    'Carry Bag',
    'Medium',
    NULL,
    NULL,
    'Kraft',
    'minimal',
    '[{"id":"kraft","label":"Natural Kraft","primaryHex":"#78350F","secondaryHex":"#D97706","bgHex":"#F5EFE6","textHex":"#451A03"},{"id":"ink","label":"Deep Ink","primaryHex":"#0F172A","secondaryHex":"#475569","bgHex":"#F5EFE6","textHex":"#0F172A"}]'::jsonb,
    '[{"key":"companyName","label":"Brand Name","defaultValue":"Maison Atelier","required":true,"zone":"front"},{"key":"tagline","label":"Boutique Tagline","defaultValue":"Handcrafted Goods · New Delhi","required":false,"zone":"front"},{"key":"phone","label":"Phone / Social","defaultValue":"@maisonatelier","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'calendar-wall-corporate-2027',
    'Corporate Wall Calendar 2027',
    'Wall Calendar',
    'A4',
    NULL,
    NULL,
    '170 GSM',
    'corporate',
    '[{"id":"navy","label":"Navy Corporate","primaryHex":"#1E293B","secondaryHex":"#2563EB","bgHex":"#FFFFFF","textHex":"#0F172A"},{"id":"crimson","label":"Festival Red","primaryHex":"#B91C1C","secondaryHex":"#F59E0B","bgHex":"#FFFBEB","textHex":"#451A03"}]'::jsonb,
    '[{"key":"companyName","label":"Company Header","defaultValue":"Bharat Precision Works","required":true,"zone":"front"},{"key":"tagline","label":"Slogan / Branches","defaultValue":"Engineering Excellence Since 1998","required":false,"zone":"front"},{"key":"phone","label":"Toll-Free / Phone","defaultValue":"+91 1800 120 2027","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'calendar-table-desk-2027',
    'Desk Wire-O Calendar 2027',
    'Table Calendar',
    '10x20 cm',
    NULL,
    NULL,
    '300 GSM',
    'minimal',
    '[{"id":"slate","label":"Modern Slate","primaryHex":"#0F172A","secondaryHex":"#3B82F6","bgHex":"#FFFFFF","textHex":"#0F172A"},{"id":"emerald","label":"Emerald","primaryHex":"#065F46","secondaryHex":"#10B981","bgHex":"#ECFDF5","textHex":"#064E3B"}]'::jsonb,
    '[{"key":"companyName","label":"Brand Name","defaultValue":"Nova FinTech","required":true,"zone":"front"},{"key":"tagline","label":"Desk Tagline","defaultValue":"Smart Capital Solutions","required":false,"zone":"front"},{"key":"phone","label":"Contact","defaultValue":"+91 98110 99001","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'notepad-gst-billbook',
    'GST Tax Invoice Bill Book',
    'Notepad',
    '5.5x8.5 in',
    NULL,
    NULL,
    '80 GSM',
    'corporate',
    '[{"id":"blue","label":"Classic Blue","primaryHex":"#1D4ED8","secondaryHex":"#64748B","bgHex":"#FFFFFF","textHex":"#0F172A"}]'::jsonb,
    '[{"key":"companyName","label":"Company Name","defaultValue":"YOUR COMPANY NAME · BILL BOOK","required":true,"zone":"front"},{"key":"tagline","label":"Address & GSTIN","defaultValue":"Address Line · Phone · GSTIN: 07XXXXX0000X1Z5","required":true,"zone":"front"},{"key":"phone","label":"Footer Terms","defaultValue":"Terms & Conditions: Thank you for your business!","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'sunboard-a2-promo',
    'A2 Retail Display Standee',
    'Sunboard 3mm and 5mm',
    'A2',
    NULL,
    'none',
    '5mm Sunboard',
    'bold',
    '[{"id":"cobalt","label":"Retail Blue","primaryHex":"#1D4ED8","secondaryHex":"#FACC15","bgHex":"#EFF6FF","textHex":"#0F172A"},{"id":"dark","label":"Showroom Black","primaryHex":"#0F172A","secondaryHex":"#38BDF8","bgHex":"#0F172A","textHex":"#FFFFFF"}]'::jsonb,
    '[{"key":"companyName","label":"Display Headline","defaultValue":"NEW SEASON ARRIVALS","required":true,"zone":"front"},{"key":"tagline","label":"Sub-Headline","defaultValue":"Scan QR or Visit Counter #2","required":false,"zone":"front"},{"key":"phone","label":"Store Helpline","defaultValue":"+91 98110 33445","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'tentcard-cafe-table',
    'Tabletop Cafe Menu Tent',
    'Tent Card',
    '7x5 in',
    NULL,
    NULL,
    '350 GSM',
    'festive',
    '[{"id":"espresso","label":"Espresso","primaryHex":"#451A03","secondaryHex":"#D97706","bgHex":"#FFFBEB","textHex":"#451A03"},{"id":"mint","label":"Bistro Teal","primaryHex":"#0F766E","secondaryHex":"#5EEAD4","bgHex":"#F0FDFA","textHex":"#134E4A"}]'::jsonb,
    '[{"key":"companyName","label":"Cafe / Brand","defaultValue":"ROAST & BREW","required":true,"zone":"front"},{"key":"tagline","label":"Special Offer","defaultValue":"Artisan Coffee & Bakes Daily","required":false,"zone":"front"},{"key":"phone","label":"Order / Wi-Fi","defaultValue":"Ask staff for table service","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'mono-carton-kraft-box',
    'Kraft Hamper Box Emblem',
    'Mono Carton (Hamper Box, Burger Box, Sandwich Box, etc.)',
    'Standard',
    NULL,
    NULL,
    '350 GSM Kraft',
    'minimal',
    '[{"id":"kraft","label":"Kraft Ink","primaryHex":"#78350F","secondaryHex":"#B45309","bgHex":"#E7D3B8","textHex":"#451A03"}]'::jsonb,
    '[{"key":"companyName","label":"Brand Crest","defaultValue":"ARTISAN BAKES","required":true,"zone":"front"},{"key":"tagline","label":"Box Subtitle","defaultValue":"Freshly Packed · Consume Same Day","required":false,"zone":"front"},{"key":"phone","label":"FSSAI / Phone","defaultValue":"+91 98110 88776","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'catalogue-lookbook-clean',
    'Commercial Product Catalogue',
    'Catalogue',
    'A4',
    NULL,
    NULL,
    '170 GSM',
    'corporate',
    '[{"id":"slate","label":"Editorial Slate","primaryHex":"#0F172A","secondaryHex":"#2563EB","bgHex":"#FFFFFF","textHex":"#0F172A"}]'::jsonb,
    '[{"key":"companyName","label":"Catalogue Title","defaultValue":"2027 Wholesale Lookbook","required":true,"zone":"front"},{"key":"tagline","label":"Collection Note","defaultValue":"Complete Range & Specifications","required":false,"zone":"front"},{"key":"phone","label":"Sales Desk","defaultValue":"+91 98110 11990","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'hardbound-coffee-table',
    'Hardcover Collector Monograph',
    'Hard Bound Book',
    'A4',
    NULL,
    NULL,
    'Hardcover',
    'luxury',
    '[{"id":"charcoal","label":"Collector Gold","primaryHex":"#1E293B","secondaryHex":"#D97706","bgHex":"#F8FAFC","textHex":"#0F172A"}]'::jsonb,
    '[{"key":"companyName","label":"Book Title","defaultValue":"CHRONICLES OF DESIGN","required":true,"zone":"front"},{"key":"tagline","label":"Author / Publisher","defaultValue":"Limited Edition Hardcover","required":false,"zone":"front"},{"key":"phone","label":"Edition / ISBN","defaultValue":"First Edition · 2027","required":false,"zone":"front"}]'::jsonb,
    TRUE
  ),
  (
    'butter-paper-bakery-wrap',
    'Food-Grade Bakery Seal Wrap',
    'Butter Paper',
    'A3',
    NULL,
    NULL,
    '40 GSM',
    'minimal',
    '[{"id":"sepia","label":"Warm Sepia","primaryHex":"#78350F","secondaryHex":"#D97706","bgHex":"#FFFFFF","textHex":"#451A03"}]'::jsonb,
    '[{"key":"companyName","label":"Bakery / Cafe","defaultValue":"BREAD & CO.","required":true,"zone":"front"},{"key":"tagline","label":"Pattern Subtext","defaultValue":"Fresh Everyday","required":false,"zone":"front"},{"key":"phone","label":"Contact","defaultValue":"+91 98110 66554","required":false,"zone":"front"}]'::jsonb,
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;
