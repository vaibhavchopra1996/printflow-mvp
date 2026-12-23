-- Phase 5 Migration: Auth Profile Trigger (with email), Order canvas_json & print_file_url, and Storage Policies

-- ============================================================================
-- 1. PROFILES EMAIL COLUMN & AUTH TRIGGER
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id
  AND (p.email IS NULL OR p.email = '');

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    full_name = CASE
      WHEN COALESCE(EXCLUDED.full_name, '') <> '' THEN EXCLUDED.full_name
      ELSE public.profiles.full_name
    END,
    phone = CASE
      WHEN COALESCE(EXCLUDED.phone, '') <> '' THEN EXCLUDED.phone
      ELSE public.profiles.phone
    END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. ORDERS: CANVAS_JSON & PRINT_FILE_URL SUPPORT
-- ============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS canvas_json JSONB DEFAULT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'orders_items_is_array'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_items_is_array CHECK (jsonb_typeof(items) = 'array');
  END IF;
END $$;

UPDATE public.orders
SET items = (
  SELECT COALESCE(
    jsonb_agg(
      CASE
        WHEN (elem ? 'print_file_url') THEN elem
        WHEN (elem ? 'design_file_url') THEN elem || jsonb_build_object('print_file_url', elem -> 'design_file_url')
        ELSE elem
      END
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(items) AS elem
)
WHERE jsonb_typeof(items) = 'array'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements(items) AS elem
    WHERE NOT (elem ? 'print_file_url')
  );

CREATE INDEX IF NOT EXISTS idx_orders_items_gin ON public.orders USING GIN (items);
CREATE INDEX IF NOT EXISTS idx_orders_canvas_json_gin ON public.orders USING GIN (canvas_json);

-- ============================================================================
-- 3. STORAGE BUCKET & HARDENED POLICIES FOR print-designs (25MB)
-- ============================================================================
-- IMPORTANT (AUDIT-02 cutover plan — keep public = TRUE until cutover):
-- Existing live template and order thumbnail URLs still use public object paths.
-- Before setting public = FALSE:
--   1. Migrate all order/studio/upload readers to createSignedUrl(path, ttl).
--   2. Either split public catalog images (templates/, products/) into a public
--      bucket or sign them server-side during catalog fetches.
--   3. Flip public = FALSE and narrow SELECT policy to owner OR public.is_admin().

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

DROP POLICY IF EXISTS "Public read access for print-designs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload to print-designs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload to print-designs" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update print-designs objects" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete print-designs objects" ON storage.objects;

-- Allow public and signed reads for storefront previews and 1-click admin downloads
CREATE POLICY "Public read access for print-designs"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'print-designs');

-- Allow authenticated uploads up to 25MB (enforced by bucket file_size_limit)
CREATE POLICY "Authenticated users can upload to print-designs"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'print-designs');

-- Allow object owners or admins to update/delete objects in print-designs
CREATE POLICY "Owners or admins can update print-designs objects"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'print-designs' AND (owner = auth.uid() OR public.is_admin()))
  WITH CHECK (bucket_id = 'print-designs' AND (owner = auth.uid() OR public.is_admin()));

CREATE POLICY "Owners or admins can delete print-designs objects"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'print-designs' AND (owner = auth.uid() OR public.is_admin()));

-- ============================================================================
-- 4. SCHEMA & TABLE GRANTS FOR POSTGREST ROLES
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON public.products, public.product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products, public.product_variants TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles, public.orders TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
