-- PrintFlow MVP Database Schema, RLS Policies, Storage Bucket & Seed Data

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  phone TEXT,
  role TEXT DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('visiting-cards', 't-shirts', 'mugs', 'banners', 'brochures')),
  description TEXT,
  base_unit_price NUMERIC(10,2) NOT NULL,
  canvas_width_px INT DEFAULT 1050,
  canvas_height_px INT DEFAULT 600,
  preview_image_url TEXT,
  quantity_slabs JSONB DEFAULT '[{"qty":100,"discount_pct":0},{"qty":250,"discount_pct":10},{"qty":500,"discount_pct":20}]'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE product_variants (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
  paper_gsm TEXT NOT NULL,
  finish TEXT NOT NULL,
  dimensions TEXT,
  price_modifier NUMERIC(10,2) DEFAULT 0.00,
  is_available BOOLEAN DEFAULT TRUE
);

CREATE TABLE orders (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address JSONB NOT NULL,
  items JSONB NOT NULL,
  subtotal NUMERIC(10,2) NOT NULL,
  gst_amount NUMERIC(10,2) NOT NULL,
  total_amount NUMERIC(10,2) NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
  order_status TEXT DEFAULT 'received' CHECK (order_status IN ('received', 'printing', 'dispatched', 'delivered')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEXES & AUTH PROFILE TRIGGER
-- ============================================================================

CREATE INDEX idx_products_category_active ON products(category, is_active);
CREATE INDEX idx_product_variants_product_id ON product_variants(product_id);
CREATE INDEX idx_orders_user_id_created ON orders(user_id, created_at DESC);
CREATE INDEX idx_orders_razorpay_order_id ON orders(razorpay_order_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Users can insert own customer profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id AND role = 'customer');

CREATE POLICY "Users can update own profile without escalating role"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE POLICY "Admins can update any profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Products policies
CREATE POLICY "Public can view active products"
  ON products FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

CREATE POLICY "Admins can view all products"
  ON products FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admins can insert products"
  ON products FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update products"
  ON products FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete products"
  ON products FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Product variants policies
CREATE POLICY "Public can view variants of active products"
  ON product_variants FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.id = product_variants.product_id
        AND p.is_active = TRUE
    )
  );

CREATE POLICY "Admins can view all product variants"
  ON product_variants FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admins can insert product variants"
  ON product_variants FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update product variants"
  ON product_variants FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete product variants"
  ON product_variants FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Orders policies
CREATE POLICY "Users can view own orders"
  ON orders FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all orders"
  ON orders FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Users can create own orders"
  ON orders FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update all orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 4. STORAGE BUCKET: print-designs (25MB limit: PNG, JPG, PDF, CDR)
-- ============================================================================
-- IMPORTANT (AUDIT-02 cutover plan — DO NOT flip public = FALSE yet):
-- Flipping print-designs to public = FALSE immediately will break existing
-- live storefront template thumbnails and historical order image URLs (403).
-- Planned migration sequence:
--   1. Backfill / serve private objects (orders/studio/uploads) via server-side
--      supabase.storage.from('print-designs').createSignedUrl(path, ttl).
--   2. Keep public catalog assets (templates/, products/) in a separate public
--      bucket OR generate signed URLs for all template reads.
--   3. Update admin/order download views and cart thumbnails to consume signed URLs.
--   4. Only after zero public-URL references remain, run:
--        UPDATE storage.buckets SET public = FALSE WHERE id = 'print-designs';
--      and restrict SELECT policy to authenticated owners / public.is_admin().

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'print-designs',
  'print-designs',
  TRUE,
  26214400,
  ARRAY[
    'image/png',
    'image/jpeg',
    'image/jpg',
    'application/pdf',
    'application/cdr',
    'application/x-cdr',
    'application/coreldraw',
    'image/x-coreldraw',
    'application/octet-stream'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public read access for print-designs"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'print-designs');

CREATE POLICY "Anyone can upload to print-designs"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'print-designs');

CREATE POLICY "Admins can update print-designs objects"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'print-designs' AND public.is_admin())
  WITH CHECK (bucket_id = 'print-designs' AND public.is_admin());

CREATE POLICY "Admins can delete print-designs objects"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'print-designs' AND public.is_admin());

-- ============================================================================
-- 5. SEED DATA: 3 SAMPLE PRODUCTS WITH VARIANTS
-- ============================================================================

INSERT INTO products (
  id,
  slug,
  name,
  category,
  description,
  base_unit_price,
  canvas_width_px,
  canvas_height_px,
  preview_image_url,
  quantity_slabs,
  is_active
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'classic-visiting-cards',
    'Classic Visiting Cards',
    'visiting-cards',
    'Crisp, full-color business cards printed on archival cardstock with precision bleed trimming and custom finish options.',
    2.50,
    1050,
    600,
    'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80',
    '[{"qty":100,"discount_pct":0},{"qty":250,"discount_pct":10},{"qty":500,"discount_pct":20},{"qty":1000,"discount_pct":30}]'::jsonb,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'custom-cotton-t-shirts',
    'Custom Cotton T-Shirts',
    't-shirts',
    'Combed ring-spun cotton crew-neck tees engineered for vibrant DTG and high-opacity screen printing.',
    349.00,
    1200,
    1400,
    'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
    '[{"qty":10,"discount_pct":0},{"qty":25,"discount_pct":10},{"qty":50,"discount_pct":18},{"qty":100,"discount_pct":25}]'::jsonb,
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'ceramic-photo-mugs',
    'Ceramic Photo Mugs',
    'mugs',
    'Dishwasher-safe 325ml studio ceramic mugs featuring wrap-around edge-to-edge sublimation printing.',
    199.00,
    1200,
    520,
    'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=80',
    '[{"qty":12,"discount_pct":0},{"qty":36,"discount_pct":12},{"qty":72,"discount_pct":20},{"qty":144,"discount_pct":28}]'::jsonb,
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO product_variants (
  id,
  product_id,
  paper_gsm,
  finish,
  dimensions,
  price_modifier,
  is_available
)
VALUES
  -- Variants for Classic Visiting Cards
  (
    '22222222-2222-4222-8222-222222222101',
    '11111111-1111-4111-8111-111111111101',
    '350 GSM Art Card',
    'Matte Lamination',
    '3.5 x 2.0 in (89 x 51 mm)',
    0.00,
    TRUE
  ),
  (
    '22222222-2222-4222-8222-222222222102',
    '11111111-1111-4111-8111-111111111101',
    '400 GSM Heavyweight',
    'Velvet Soft-Touch',
    '3.5 x 2.0 in (89 x 51 mm)',
    1.25,
    TRUE
  ),
  (
    '22222222-2222-4222-8222-222222222103',
    '11111111-1111-4111-8111-111111111101',
    '350 GSM Art Card',
    'Raised Spot UV Gloss',
    '3.5 x 2.0 in (89 x 51 mm)',
    1.75,
    TRUE
  ),
  -- Variants for Custom Cotton T-Shirts
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111102',
    '180 GSM Combed Cotton',
    'DTG Matte Print',
    'Medium (Chest 40 in)',
    0.00,
    TRUE
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111102',
    '220 GSM Bio-Washed',
    'High-Density Screen Print',
    'Large (Chest 42 in)',
    50.00,
    TRUE
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111102',
    '240 GSM French Terry',
    'Puff Emboss Finish',
    'XL (Chest 44 in)',
    80.00,
    TRUE
  ),
  -- Variants for Ceramic Photo Mugs
  (
    '22222222-2222-4222-8222-222222222301',
    '11111111-1111-4111-8111-111111111103',
    '325 ml AAA Ceramic',
    'High-Gloss Sublimation',
    '9.5 x 8.0 cm',
    0.00,
    TRUE
  ),
  (
    '22222222-2222-4222-8222-222222222302',
    '11111111-1111-4111-8111-111111111103',
    '325 ml Magic Mug',
    'Heat-Reveal Matte Black',
    '9.5 x 8.0 cm',
    75.00,
    TRUE
  ),
  (
    '22222222-2222-4222-8222-222222222303',
    '11111111-1111-4111-8111-111111111103',
    '350 ml Two-Tone',
    'Gloss Color Rim & Handle',
    '9.8 x 8.2 cm',
    40.00,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 6. ROLE GRANTS (REQUIRED FOR SUPABASE POSTGREST API ACCESS)
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON public.products, public.product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products, public.product_variants TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles, public.orders TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
