-- ============================================================================
-- GOLIVE-02 & Catalog Hygiene: Staged Public Bucket Separation (NON-DESTRUCTIVE)
-- ============================================================================
-- DO NOT flip `print-designs` to `public = FALSE` in this script!
-- `004_private_bucket_cutover_plan.sql` remains staged until ALL steps below
-- are completed and verified in production.
--
-- STEP 1 (Safe to run immediately): Create `print-templates` public bucket
-- and read policy for catalog preview images & transparent cutout templates.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'print-templates',
  'print-templates',
  TRUE,
  26214400,
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read access for print-templates" ON storage.objects;
CREATE POLICY "Public read access for print-templates"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'print-templates');

DROP POLICY IF EXISTS "Admins can manage print-templates" ON storage.objects;
CREATE POLICY "Admins can manage print-templates"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'print-templates' AND public.is_admin())
  WITH CHECK (bucket_id = 'print-templates' AND public.is_admin());

-- ============================================================================
-- STEP 2 (Run via Supabase Dashboard / Storage API — SQL cannot copy blobs):
-- Copy the following objects from `print-designs` -> `print-templates`
-- (DO NOT delete the originals in `print-designs` until live verification passes):
--   - All objects under `products/`  (2 objects observed during Go-Live audit)
--   - All objects under `templates/` (3 objects observed during Go-Live audit)
--
-- Example Node.js one-liner using SUPABASE_SERVICE_ROLE_KEY:
--   for (const prefix of ['products', 'templates']) {
--     const { data: files } = await supabase.storage.from('print-designs').list(prefix, { limit: 100 });
--     for (const f of files ?? []) {
--       if (!f.name || f.id === null) continue;
--       const path = `${prefix}/${f.name}`;
--       const { data: blob } = await supabase.storage.from('print-designs').download(path);
--       if (!blob) continue;
--       await supabase.storage.from('print-templates').upload(path, blob, {
--         upsert: true,
--         contentType: f.metadata?.mimetype ?? 'image/png',
--       });
--     }
--   }
-- ============================================================================

-- ============================================================================
-- STEP 3 (COMMENTED OUT — run ONLY AFTER Step 2 copies succeed and return HTTP 200):
-- Rewrite `notepad` and `carry-bag-long` public URLs from `print-designs` to `print-templates`.
--
-- UPDATE products
-- SET
--   preview_image_url = CASE
--     WHEN preview_image_url LIKE '%/storage/v1/object/public/print-designs/%'
--       THEN replace(preview_image_url, '/storage/v1/object/public/print-designs/', '/storage/v1/object/public/print-templates/')
--     ELSE preview_image_url
--   END,
--   template_png_url = CASE
--     WHEN template_png_url LIKE '%/storage/v1/object/public/print-designs/%'
--       THEN replace(template_png_url, '/storage/v1/object/public/print-designs/', '/storage/v1/object/public/print-templates/')
--     ELSE template_png_url
--   END
-- WHERE slug IN ('notepad', 'carry-bag-long');
--
-- Verify zero remaining product rows reference `print-designs`:
--   SELECT slug, preview_image_url, template_png_url
--   FROM products
--   WHERE preview_image_url LIKE '%print-designs%'
--      OR template_png_url LIKE '%print-designs%';
-- ============================================================================

-- ============================================================================
-- STEP 4 (Catalog Hygiene — COMMENTED OUT until operator approves):
--
-- Deactivate QA seed product in production catalog (reversible):
--   UPDATE products
--   SET is_active = FALSE
--   WHERE slug = 'qa-e2e-notepad';
--
-- Optional 1px rounding nudge for Notepad (219 mm @ 300 DPI = 2586.61 -> 2587):
--   UPDATE products
--   SET canvas_height_px = 2587
--   WHERE slug = 'notepad' AND canvas_width_px = 1677 AND canvas_height_px = 2586;
-- ============================================================================

SELECT 'GOLIVE-02 print-templates bucket prep & catalog hygiene SQL staged (print-designs remains public = TRUE).' AS status;
