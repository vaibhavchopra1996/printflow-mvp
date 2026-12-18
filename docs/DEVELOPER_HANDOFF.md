# PrintFlow Developer Handoff & Technical Architecture Guide

> **Audience:** Software Engineers, Full-Stack Maintainers, and DevOps Engineers inheriting the PrintFlow codebase.  
> **Security Notice:** Never commit `.env.local` or paste real Supabase keys, Razorpay secrets, or database credentials into documentation or client code.

---

## 1. Project Overview & Tech Stack

**PrintFlow** is a commercial web-to-print storefront, 2D print design studio, and press operations console built with Next.js App Router, TypeScript, Tailwind CSS, Fabric.js v6, Zustand, Supabase (Auth, Postgres, Storage), and Razorpay.

### Exact Dependencies (`package.json`)

| Package | Version | Role |
|---|---|---|
| `next` | `14.2.18` | App Router framework, SSR/dynamic routes, Route Handlers |
| `react` / `react-dom` | `^18.3.1` | UI rendering |
| `typescript` | `^5.6.3` | Static type checking (`npm run typecheck`) |
| `fabric` | `^6.5.1` | 2D Studio HTML5 `<canvas>` engine & 3x PNG export |
| `zustand` | `^5.0.1` | Persisted Cart, Re-Edit draft, Studio export & Make-It-Yours state |
| `@supabase/supabase-js` | `^2.46.1` | Postgres queries, Auth, Storage signed-URL uploads |
| `@supabase/ssr` | `^0.5.1` | Server Component & Middleware SSR cookie session handling |
| `razorpay` | `^2.9.4` | Server-side Razorpay order creation & HMAC signature verification |
| `zod` | `^3.23.8` | Request payload validation in API routes |
| `lucide-react` | `^0.454.0` | UI iconography |
| `tailwindcss` | `^3.4.14` | Utility styling |

### Routes & API Endpoints (All 14 Build Routes)

| Route | Type | Auth / Access | Purpose |
|---|---|---|---|
| `/` | Dynamic (`force-dynamic`) | Public | Storefront landing page & 16-category catalog browser (`src/app/page.tsx`) |
| `/products/[slug]` | Dynamic (`force-dynamic`) | Public | Product Detail Page (PDP): specs, variants, slabs, Template Gallery, Make It Yours (`src/app/products/[slug]/page.tsx`) |
| `/studio/[slug]` | Dynamic (`force-dynamic`) | Public (Guest + Auth) | Full-width 2D Fabric.js Canvas Studio & Direct `.PDF/.CDR` Uploader + bottom Print Job Summary (`src/app/studio/[slug]/page.tsx`) |
| `/cart` | Static Shell + Client | Public | Persisted Zustand cart (`printflow-cart-storage`) with category-specific mockups & GST totals (`src/app/cart/page.tsx`) |
| `/checkout` | Dynamic / Middleware Protected | Authenticated (`middleware.ts`) | Shipping address form, Razorpay SDK checkout modal, payment verification (`src/app/checkout/page.tsx`) |
| `/orders` | Dynamic / Middleware Protected | Authenticated | Customer order history, status tracker, and Re-Order button (`src/app/orders/page.tsx`) |
| `/login` | Client Suspense | Public (redirects if signed in) | Sign In / Sign Up with smooth `"Signing you in..."` → `"Redirecting..."` loader (`src/app/login/page.tsx`) |
| `/admin` | Dynamic (`force-dynamic`) | `profiles.role === 'admin'` | Admin Dashboard: Print Queue (`AdminOrderTable`) & Product/Variant CRUD (`AdminDashboard`) (`src/app/admin/page.tsx`) |
| `/auth/callback` | Route Handler (`GET`) | Public | Exchanges Supabase PKCE auth `code` for session cookies (`src/app/auth/callback/route.ts`) |
| `/api/storage/signed-upload` | Route Handler (`POST`) | Public (Guest + Auth) | Mints signed upload tokens for `print-designs` bucket via `createAdminClient()` (`src/app/api/storage/signed-upload/route.ts`) |
| `/api/razorpay/create-order` | Route Handler (`POST`) | Public | Authoritative server-side price recalculation, tamper checks, Razorpay order init (`src/app/api/razorpay/create-order/route.ts`) |
| `/api/razorpay/verify` | Route Handler (`POST`) | Public + Session | HMAC-SHA256 verification, server-side price re-calc, inserts paid order into `public.orders` (`src/app/api/razorpay/verify/route.ts`) |
| `/api/webhooks/razorpay` | Route Handler (`POST`) | Razorpay Webhook HMAC | Handles `payment.captured` reconciliation via `x-razorpay-signature` (`src/app/api/webhooks/razorpay/route.ts`) |
| `/_not-found` | Static | Public | Next.js fallback 404 route |

---

## 2. End-to-End Architecture & Data Flows

### 2a. Storefront → Studio → Export → Cart → Checkout → Press Queue

```text
  Storefront (/)
       │
       ▼
  PDP (/products/[slug])
    ├── ProductDetailWorkspace + ProductConfigurator (G3-1 qty clamping, compatibility matrix)
    └── TemplateGallery ("Make It Yours", colorway swatches, Quick-View modal)
       │  (navigates with ?variantId&qty&fold&templateSlug&colorway&shape)
       ▼
  Studio (/studio/[slug]) ──► StudioWorkspace
    ├── Tab 1: CanvasEditor (Fabric.js v6, Presets A–E, Dual-File or Single 3x PNG export)
    │            └─► SmartPreviewModal (Preflight gate + 3D/Product mockup proof)
    └── Tab 2: DirectUploader (.pdf, .png, .jpg, .cdr up to 25 MB + PDF page counter)
       │
       ▼
  Zustand Cart (/cart)  [localStorage key: "printflow-cart-storage"]
       │
       ▼ (middleware.ts gates unauthenticated users via /login?redirect=/checkout)
  Checkout (/checkout)
    ├── 1. POST /api/razorpay/create-order (server recalculates slabs + variant + 18% GST)
    ├── 2. Razorpay Checkout SDK modal (user completes payment)
    └── 3. POST /api/razorpay/verify (HMAC-SHA256 verify + re-price + insert into public.orders)
       │
       ▼
  Admin Print Queue (/admin -> AdminOrderTable)
    ├── Mockup/Template items: "Download Raw Artwork" + "Download Reference Proof"
    └── Flat-print / Direct upload items: "Download Print File" (+ per-page pills)
```

### 2b. Private Signed-URL Storage Upload Flow (`/api/storage/signed-upload`)

Client uploads NEVER expose `SUPABASE_SERVICE_ROLE_KEY` and work identically for **guests** and **authenticated users** without weakening bucket `INSERT` RLS for direct browser writes:

1. `CanvasEditor` (`uploadBlobViaSignedUrl` / `uploadBlobWithRetry`, up to `MAX_UPLOAD_RETRIES = 2`) or `DirectUploader` or `AdminProductForm` posts `{ folder, productSlug, fileName, fileSize, contentType }` to `POST /api/storage/signed-upload` with an `AbortController` set to **20 seconds (`UPLOAD_TIMEOUT_MS = 20000`)**.
2. `/api/storage/signed-upload` validates `folder` (`'studio' | 'uploads' | 'templates' | 'products'`), slug format, extension (`'.png' | '.jpg' | '.jpeg' | '.webp' | '.pdf' | '.cdr'`), and size (`<= 25 MB = 26214400 bytes`).
3. Using `createAdminClient()`, the route calls `supabaseAdmin.storage.from('print-designs').createSignedUploadUrl(storagePath)` (`${folder}/${productSlug}-${Date.now()}-${sanitizedName}`) and returns `{ path, token, publicUrl }`.
4. The browser client uploads the `Blob`/`File` directly to Supabase Storage using `supabase.storage.from('print-designs').uploadToSignedUrl(path, token, blob, { contentType })`.

### 2c. Authentication & `/admin` RBAC Flow

1. `src/middleware.ts` inspects every non-asset request:
   - Protected routes: `/admin/*`, `/orders/*`, `/checkout/*`.
   - Unauthenticated access redirects to `/login?redirect=<path>`.
   - Already-authenticated visits to `/login` (without `?error`) redirect cleanly via `sanitizeRedirectTarget()` (blocks `//` open redirects and `/login` redirect loops).
2. `src/app/admin/page.tsx` performs a **second server-side RBAC check** beyond middleware:
   - Queries `profiles.role` for `auth.uid()`.
   - If `profile?.role !== 'admin'`, renders a **403 Admin Access Restricted** view (never leaks order or product management data).
3. Supabase RLS policies reinforce this at the database layer using `public.is_admin()`.

---

## 3. Complete Codebase Map

| Path | Responsibility |
|---|---|
| `src/middleware.ts` | SSR session cookie sync (`@supabase/ssr`) and route guards for `/admin`, `/orders`, `/checkout`, `/login` |
| `src/app/layout.tsx` | Root metadata (`seoTitle`, `tagline`), `<Navbar />`, `<TopProgressBar />`, branding footer (`branding.ts`) |
| `src/app/loading.tsx` | Global route loading fallback |
| `src/app/page.tsx` | Catalog homepage with category filter chips (`PRINT_CATEGORIES`) & product cards |
| `src/app/products/[slug]/page.tsx` | Server loader for active product, variants, and category templates (`design_templates`) |
| `src/app/studio/[slug]/page.tsx` | Server loader passing query specs (`variantId`, `qty`, `fold`, `templateSlug`, `colorway`, `shape`) to `StudioWorkspace` |
| `src/app/cart/page.tsx` | Cart list with `ProductMockupFrame`, quantity steppers, re-edit trigger, and GST summary |
| `src/app/checkout/page.tsx` | Shipping form, Razorpay script loader, order creation, and payment signature verification |
| `src/app/orders/page.tsx` | User order history (`orders` filtered by `user_id`), progress stepper, Re-Order (no Re-Edit button) |
| `src/app/login/page.tsx` | Sign In / Sign Up UI with `"Signing you in..."` → `"Redirecting..."` transition |
| `src/app/admin/page.tsx` | Server RBAC check (`profiles.role === 'admin'`) loading all orders & products |
| `src/app/auth/callback/route.ts` | PKCE code exchange callback |
| `src/app/api/storage/signed-upload/route.ts` | 25 MB signed-URL generator for `print-designs` bucket |
| `src/app/api/razorpay/create-order/route.ts` | Server-authoritative pricing validation + Razorpay order creation |
| `src/app/api/razorpay/verify/route.ts` | Payment HMAC verification + order insertion into `public.orders` |
| `src/app/api/webhooks/razorpay/route.ts` | Asynchronous Razorpay `payment.captured` webhook verifier |
| `src/components/Navbar.tsx` | Top navigation, quick categories, All Categories drawer, cart count badge, Auth state |
| `src/components/FooterAdminLink.tsx` | Client check so footer Admin link appears only for authenticated admin users |
| `src/components/TopProgressBar.tsx` | Route transition progress indicator |
| `src/components/ProductDetailWorkspace.tsx` | Combines hero specs, `ProductConfigurator`, and filtered `TemplateGallery` |
| `src/components/ProductConfigurator.tsx` | Variant chips, G3-1 quantity input, Brochure A5 compatibility guard, Sticker shape selector, Studio/Upload launchers |
| `src/components/TemplateGallery.tsx` | "Make It Yours" bar (`companyName`, `tagline`, `phone`, logo), spec filter, colorway swatches, Quick-View modal |
| `src/components/StudioWorkspace.tsx` | Single-column full-width Studio/Uploader container + horizontal 3-column Print Job Summary bar + `SmartPreviewModal` |
| `src/components/CanvasEditor.tsx` | Core Fabric.js v6 editor (guides, clip-masks, cutline tracer, mockups, dual-file 3x PNG export, zoom, preflight) |
| `src/components/DirectUploader.tsx` | Drag-and-drop `.pdf/.png/.jpg/.cdr` uploader (`25 MB`, `20s` timeout) + PDF page count detection |
| `src/components/SmartPreviewModal.tsx` | Proof review modal (`3D / Product Mockup` vs `Flat Clean Proof`), `isAlreadyMergedProof` detection, preflight warnings & mandatory approval gate |
| `src/components/ProductMockupFrame.tsx` | Category-specific CSS/3D frames, neutral card fallback (`isAlreadyMergedProof`), and mobile-safe thumbnail sizing for Smart Preview & `/cart` |
| `src/components/AdminDashboard.tsx` | Admin KPI summary, Orders/Products tabs, and catalog hygiene utilities |
| `src/components/AdminOrderTable.tsx` | Print Queue table with status dropdown, multi-page pills, and Dual-File download buttons |
| `src/components/AdminProductForm.tsx` | Product + variant + slab + custom specs CRUD and PNG cutout (`template_png_url`) uploader |
| `src/config/branding.ts` | Single source of truth for press identity, contact copy, SEO title, and `TEST_PRODUCT_SLUGS_TO_CLEANUP` |
| `src/config/studioPresets.ts` | Margin presets A–E, `computeStudioMarginGeometry`, `computeMockupImprintBoxPx`, multi-page slot factory, die-cut clip shapes |
| `src/config/designTemplates.ts` | `STARTER_DESIGN_TEMPLATES` fallback array + `fetchTemplatesForCategory` + `filterTemplatesBySpecs` |
| `src/config/compatibilityMatrix.ts` | Brochure, Sticker, and Catalogue (>=24 page) validation rules + `detectPdfPageCount` |
| `src/lib/studioGuides.ts` | Fabric.js overlay builders (bleed/safe, fold lines, GST bill book, 2027 calendars, vector mockups, alpha cutline tracer) |
| `src/lib/pricing.ts` | `calculatePricing`, `getApplicableSlab`, `sortQuantitySlabs`, `roundCurrency`, `GST_RATE = 0.18`, `formatINR` |
| `src/lib/constants.ts` | Canonical 16 `PRINT_CATEGORIES` and `CATEGORY_FALLBACK_IMAGES` |
| `src/lib/supabase/client.ts` | Browser Supabase client (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`) |
| `src/lib/supabase/server.ts` | Server Component client (`createClient`) & Admin bypass client (`createAdminClient`) |
| `src/store/useCartStore.ts` | Persisted Zustand store (`items`, `reEditDraft`, `latestStudioExport`, `makeItYoursDraft`) |
| `src/types/database.ts` | TypeScript definitions (`Product`, `ProductVariant`, `Order`, `OrderItem`, `DesignTemplate` DB schema types) |

---

## 4. Database Schema, Migrations & Storage

### Postgres Tables

1. **`public.profiles`**
   - `id UUID PRIMARY KEY REFERENCES auth.users(id)`
   - `email TEXT` (added by `002_auth_and_canvas_json.sql`)
   - `full_name TEXT`, `phone TEXT`, `role TEXT DEFAULT 'customer' CHECK (role IN ('customer', 'admin'))`
   - Populated automatically on signup via `handle_new_user()` trigger on `auth.users`.
   - `public.is_admin()` helper checks `role = 'admin'` for the active `auth.uid()`.

2. **`public.products`**
   - `id UUID PK`, `slug TEXT UNIQUE`, `name TEXT`, `category TEXT`, `description TEXT`
   - `base_unit_price NUMERIC(10,2)`, `canvas_width_px INT`, `canvas_height_px INT`
   - `preview_image_url TEXT`, `template_png_url TEXT` (cutout overlay / product mockup PNG), `custom_specs JSONB` (`Array<{ key, value }>`)
   - `quantity_slabs JSONB` (`Array<{ qty?, min_qty?, discount_pct }>`)
   - `is_active BOOLEAN`
   - *Schema note:* `supabase/schema.sql` originally contained an older 5-category `CHECK` constraint (`visiting-cards`, `t-shirts`, etc.); production DB supports the 16 `PRINT_CATEGORIES` in `src/lib/constants.ts` plus `template_png_url` and `custom_specs`.

3. **`public.product_variants`**
   - `id UUID PK`, `product_id UUID FK -> products(id) ON DELETE CASCADE`
   - `paper_gsm TEXT`, `finish TEXT`, `dimensions TEXT`, `price_modifier NUMERIC(10,2)`, `custom_specs JSONB`, `is_available BOOLEAN`

4. **`public.orders`** *(Note: line items live in `orders.items JSONB`, NOT a separate `order_items` SQL table)*
   - `id UUID PK`, `order_number TEXT UNIQUE` (`PF-...`), `user_id UUID FK -> auth.users(id)`
   - `customer_name TEXT`, `customer_phone TEXT`, `shipping_address JSONB`
   - `items JSONB NOT NULL` (CHECK `jsonb_typeof(items) = 'array'`, GIN indexed)
   - `subtotal NUMERIC(10,2)`, `gst_amount NUMERIC(10,2)`, `total_amount NUMERIC(10,2)`
   - `razorpay_order_id TEXT`, `razorpay_payment_id TEXT`
   - `payment_status`: `'pending' | 'paid' | 'failed'`
   - `order_status`: `'received' | 'printing' | 'dispatched' | 'delivered'`
   - `canvas_json JSONB` (column added in `002_auth_and_canvas_json.sql`, GIN indexed)

5. **`public.design_templates`** *(Added in `003_design_templates.sql`)*
   - `id UUID PK`, `slug TEXT UNIQUE`, `name TEXT`, `category TEXT`
   - `size_tag TEXT`, `fold_tag TEXT`, `shape_tag TEXT`, `material_tag TEXT`, `preview_style TEXT`
   - `colorways JSONB` — `Array<{ id, label, primaryHex, secondaryHex, bgHex, textHex }>`
   - `text_schema JSONB` — `Array<{ key, label, defaultValue, required?, maxLength?, zone: 'front' | 'back' }>`
   - `is_active BOOLEAN`

### Order Item & Export JSONB Structure (`orders.items[]`)

Each `OrderItem` stored in `orders.items` contains pricing snapshot fields plus export references. Both `/api/razorpay/create-order` and `/api/razorpay/verify` preserve `design_file_url`, `print_file_url`, `design_file_name`, `preview_thumbnail_url`, and `canvas_json`:

```jsonc
{
  "product_id": "uuid",
  "product_slug": "carry-bag-long",
  "product_name": "Carry Bag Long",
  "variant_id": "uuid",
  "variant_label": "300 GSM · Matte Lamination (45x170 mm)",
  "paper_gsm": "300 GSM",
  "finish": "Matte Lamination",
  "dimensions": "45x170 mm",
  "quantity": 100,
  "unit_rate": 25.00,
  "line_total": 2500.00,
  "design_file_url": "https://.../carry-bag-long-raw-artwork-1797552835262.png",
  "print_file_url": "https://.../carry-bag-long-raw-artwork-1797552835262.png",
  "design_file_name": "carry-bag-long-raw-artwork-1797552835262.png",
  "design_source": "studio",
  "preview_thumbnail_url": "https://.../carry-bag-long-reference-proof-1797552835262.png",
  "canvas_json": {
    "objects": [],
    "pages": [],
    "exported_pages": [
      {
        "id": "front",
        "label": "Front",
        "url": "https://.../raw-artwork.png",
        "fileName": "carry-bag-long-raw-artwork-1797552835262.png",
        "rawArtworkUrl": "https://.../raw-artwork.png",
        "rawArtworkFileName": "carry-bag-long-raw-artwork-1797552835262.png",
        "referenceProofUrl": "https://.../reference-proof.png",
        "referenceProofFileName": "carry-bag-long-reference-proof-1797552835262.png"
      }
    ],
    "raw_artwork_url": "https://.../raw-artwork.png",
    "raw_artwork_file_name": "carry-bag-long-raw-artwork-1797552835262.png",
    "reference_proof_url": "https://.../reference-proof.png",
    "reference_proof_file_name": "carry-bag-long-reference-proof-1797552835262.png",
    "shape_mask": "none"
  }
}
```

### Storage Bucket (`print-designs`) & Migration Order

Run SQL files in Supabase SQL Editor in exact order:
1. `supabase/schema.sql` (base tables, triggers, `is_admin()`, RLS policies, `print-designs` bucket)
2. `supabase/migrations/002_auth_and_canvas_json.sql` (`profiles.email`, `orders.canvas_json`, `print_file_url` backfill, hardened 25 MB `print-designs` MIME policies)
3. `supabase/migrations/003_design_templates.sql` (`design_templates` table, RLS, starter seeds across categories)

---

## 5. Deep-Dive: 2D Canvas Studio & 12-Module Architecture

### 5a. Margin Presets A–E & Multi-Page Modes (`src/config/studioPresets.ts`)

`resolveMarginPresetConfig()` and `computeStudioMarginGeometry()` calculate **Solid Blue Bleed/Trim** and **Green Dashed Safety Area** pixel coordinates:

| Preset | Bleed / Safe (mm) | Categories |
|---|---|---|
| **A** | `+1.50 / -1.50 mm` symmetric (`±1.45` Visiting Card bleed) | Visiting Card (`89×51 mm` trim), Flyers, Round/Oval/Square Stickers, Notepad, Table Calendar, Butter Paper |
| **B** | `+2.00 / -2.00 mm` symmetric | Custom Shape Stickers (`3"×3"`), Sunboard `3mm` / `5mm` (`A2` `594×420 mm`) |
| **C** | `+3.00 / -3.00 mm` symmetric (`±3.18 mm` Mono Carton) | Brochure (DL / A6), Wall Calendar (`A4` double landscape), Mono Carton, Catalogue, Hard Bound Book |
| **D** | Asymmetric (`+31 W / +3 H` bleed, `-9 W / -6 H` safe right-shifted on Envelope Front; `+3.18 W / +6.35 H` Tent Card) | Envelopes (`Front` right-shifted safe vs `Back` plain rectangle), Tent Card (`7"×5"`) |
| **E** | `Bleed = Trim` (`0 mm` overhang) | Diary (`40×80 mm` PU cover imprint), Carry Bag (`45×170 mm` Small / `115×220 mm` Medium) |

`getStudioPageMode()` + `createInitialStudioPages()` power the right-side vertical page switcher in `CanvasEditor`:
- **Dual-Side (`front` / `back`):** Visiting Card, Flyers, Envelopes, Tent Card, Carry Bag (`Front` + optional `Back (+₹50/10)` checkbox synced with variant selection).
- **Dual-Spread (`outside` / `inside`):** Brochure (`Bi-Fold`, `Tri-Fold`, `Z-Fold`).
- **4-Page Cover Mode (`cover-4`):** Hard Bound Book (`Front Cover`, `Inside Front`, `Inside Back`, `Back Cover`; inner 100 pages fixed).
- **13-Page Calendar Mode (`calendar-13`):** Table & Wall Calendars (`Cover` + `JANUARY 2027`..`DECEMBER 2027`, updating starter subtitles dynamically per selected leaf).
- **Multi-Page Spread Mode (`catalogue-multi`):** Catalogue (`Cover` + `Pages 2-3`, `4-5`, ... up to selected page count) with spine gutter guide and direct PDF/CDR link.

### 5b. Structural Guides, Clip-Masks, Cutline Tracer & Tiling (`src/lib/studioGuides.ts`)

- **Brochure Fold Lines & A5 Guard:** `getBrochureFoldGuideSpec()` draws non-selectable **Red Dashed Fold Lines** (`1` center line at `50%` for Bi-Fold; `2` lines at `33.33%` & `66.67%` for Tri/Z-Fold) with panel labels, auto-hidden on export. `isBrochureSizeCompatible()` disables `A5` in both PDP and Studio variant dropdowns whenever `Tri-Fold` or `Z-Fold` is selected.
- **Category Structural Overlays:**
  - `buildBillBookTableGroup`: Locked GST invoice grid (`S.No.`, `Description`, `Qty`, `Rate`, `Amount`, `Total`, `Signature`) toggleable via `Bill Book Grid: On/Off`.
  - `buildCalendarStructuralGroup`: Wire-O spiral top zone (Table Calendar), center punch-hole markers (Wall Calendar Cover bottom-center / leaves top-center), and locked 2027 monthly date grids (`CALENDAR_2027_MONTHS` with Indian holidays).
  - `Hard Bound Book`: Wrap-around cover bleed + left-edge spine/binding margin.
- **Die-Cut Clip-Masks & Cutline Tracer:**
  - Underlying Fabric.js export canvas stays rectangular so bleed exports cleanly, while outer corners are visually masked via inverted outer white overlay (`buildDieCutCornerMask`) + curved green safe guides for `Rounded`, `Square`, `Oval`, `Circle / Round`, and `Leaf`.
  - `traceAlphaContourCutline`: Reads offscreen image alpha (`getImageData`) with **Alpha Threshold** (`10–240`) and **White Border Offset** (`0–6 mm`, default `3 mm`), rendering magenta (`#EC4899`) or cyan (`#06B6D4`) contour paths.
- **Butter Paper Step-and-Repeat Tiling:**
  - `applyButterPaperTilePattern` generates `Single Center`, `Straight Grid Repeat`, or `Diagonal Step-and-Repeat` (`mode === 'diagonal'` staggers alternating rows by `stepX / 2`) with Scale, Spacing, and `-45°..+45°` Rotation sliders into a locked `isButterPaperTileGroup` for 3x export.

### 5c. Mockup Studio, Final Polish Invariants & Dual-File Export (`CanvasEditor.tsx`)

1. **Admin `template_png_url` Priority (`d344a5d`):**
   - `hasAdminTemplatePng = Boolean(templatePngUrl?.trim())`.
   - `buildMockupBackdropGroup({ hasAdminTemplate })` returns `null` whenever `hasAdminTemplate` is `true` across `Diary`, `Carry Bag`, and `Mono Carton` Mode A. The generated vector backdrop ONLY renders as fallback when `template_png_url` is `null`/empty.
   - `keepBleedGuideOnTop()` preserves **G6-5 layering**: `shapeOverlayRef` sits at the bottom behind user objects (never overwritten by an opaque fallback group), `Send Backward` respects `maxLockedBgIdx`, and `Show Shape Guide` / `Hide Shape Guide` toggles visibility cleanly.
2. **Tightened Imprint Box & Admin Alpha Scan (`extractAdminFaceRectAt100`):**
   - Measures the non-transparent foreground silhouette of `template_png_url` on load (downsampled 160px offscreen canvas) and passes `adminFaceBoundsAt100Ref.current` into `computeMockupImprintBoxPx()`, clamping the chest/cover imprint box strictly inside the visible front face (~14–19% horizontal margin).
3. **Mockup Drag/Scale Sync + Recursion Guard (`syncImprintAndUsersWithMockup`):**
   - Moving or scaling the active mockup via `Adjust Mockup` or `Mockup Size` computes exact affine delta (`nextLeft`, `nextTop`, `scaleRatio`) relative to `prevLiveMockupRef.current`, transforming all user objects and updating `mockupTransformRef.current` and imprint overlay positions together.
   - `isRebuildingOverlaysRef` prevents Fabric `object:added` / `object:removed` callbacks inside `rebuildStudioOverlays()` from re-entering `handleModified()`, preventing stack overflow (`RangeError`) and orphan guide boxes.
4. **Zoom Ranges:**
   - **Mockup Size:** **`50%`–`300%`** (`handleMockupScaleChange`), acting on `shapeOverlayRef` when admin PNG exists and `mockupBackdropRef` only when no admin PNG exists.
   - **Bottom-Right Canvas Zoom (`- 100% +`):** **`50%`–`250%`** CSS-dimension zoom (`canvas.setDimensions(..., { cssOnly: true })` + `canvas.calcOffset()`) inside a scrollable viewport; logical canvas pixel dimensions and 3x PNG export resolution remain unchanged.
5. **Automatic Dual-File Export (`14e8e06`):**
   - When `shouldDualExport = isMockupMode || hasAdminTemplatePng`, `handleConfirmDesign()` automatically exports & uploads two 3x PNGs per page/side:
     1. `*-raw-artwork-*.png`: hides mockup/template layers + guides (clears default `#ffffff` canvas fill to transparent on mockup mode so light ink stays visible on dark garments/diaries) → saved as `print_file_url` / `design_file_url` & `rawArtworkUrl`.
     2. `*-reference-proof-*.png`: restores background + shows active admin PNG or fallback mockup (guides remain hidden) → saved as `preview_thumbnail_url` & `referenceProofUrl`.

### 5d. Templates, Preflight Gate, Compatibility Matrix & Cart Mockups

- **`TemplateGallery.tsx` & `designTemplates.ts`:** `fetchTemplatesForCategory()` queries Supabase `design_templates` with static fallback to `STARTER_DESIGN_TEMPLATES`. Slot `#1` is always `"Upload Your Own Design"`. Top `"Make It Yours"` bar injects live preview text/logos onto gallery cards, opens Quick-View Front/Back modal, and passes selected template + colorway to `/studio/[slug]`, where `CanvasEditor` binds a **Schema-Hydrated Left Text Panel** (`schemaObjectsMapRef`) with cyan dashed hover highlights.
- **`SmartPreviewModal.tsx` & Low-DPI Guard:** Strips unedited placeholders (`isPlaceholder && !isEdited`) and guides, shows Low-DPI warnings (`< 150 DPI` = Low Resolution Blurry Print Risk, `150–250 DPI` = Medium Quality), out-of-safe-zone counts, empty required schema fields, and **Catalogue `< 24` page binding warnings** (`checkCatalogueBindingRule`), gating `"Add to Cart & Proceed"` behind the explicit review checkbox.
- **`ProductMockupFrame.tsx`, `cart/page.tsx` & `SmartPreviewModal.tsx` (`70bb0f7`):**
  - **Double-Mockup Prevention (`isAlreadyMergedProof`):** `SmartPreviewModal.tsx` and `src/app/cart/page.tsx` pass `isAlreadyMergedProof` to `ProductMockupFrame.tsx`, which computes `shouldRenderNeutralCard` whenever `isAlreadyMergedProof` is `true`, a slide carries `referenceProofUrl`, the image URL includes `-reference-proof-`, or `category` is `'Carry Bag'` or `'Diary'` (covering Carry Bag mockups, Diary mockups, Mono Carton Mode A merged proofs, and `*-reference-proof-*` images). When active, `ProductMockupFrame` renders a clean neutral gradient card instead of applying a second outer CSS 3D mockup frame.
  - **Mobile Cart Thumbnail Fix (`375 × 812`):** Small (`size="sm"`) cart frames in `ProductMockupFrame.tsx` use `min-h-0` and `flex-1` on frame containers paired with `max-h-[86px]` (`max-h-[68px]` when the Envelope open-flap is displayed, and `max-h-[76px]` on non-neutral Carry Bag frames) and `w-auto` on `<img>` elements so `/cart` thumbnails remain vertically contained without clipping or horizontal overflow on `375 × 812` mobile viewports.
  - Also renders tailored CSS/3D desk, folded brochure crease, die-cut sticker, envelope open-flap, hardcover, box, A-frame tent card, and sunboard frames when the proof is not already merged.

---

## 6. Strict Non-Regression Invariants ("Do Not Break" Rules)

1. **Authoritative Server-Side Pricing (`/api/razorpay/create-order` & `/api/razorpay/verify`):** Never trust client unit rates or totals. Server computes `calculatePricing()` (`src/lib/pricing.ts`) from live DB `base_unit_price`, `variant.price_modifier`, `quantity_slabs`, and `GST_RATE = 0.18` (`18%`), rejecting diffs `> ₹0.01`.
2. **Signed-URL Upload Route (`/api/storage/signed-upload`):** Preserve guest + auth 25 MB signed upload support and `20000 ms` (`20s`) client AbortController timeout with 2 retries.
3. **Quantity Input Edge Case (`G3-1`) in `ProductConfigurator.tsx` & `StudioWorkspace.tsx`:** Keep string state (`qtyInput`) separate from numeric `quantity` so clearing allows `""`, non-digits (`-`, `+`, `e`, `.`, letters) strip on `onChange`, values cap immediately at `100000`, live preview floors safely at `minSlabQty`, and `onBlur` clamps `< minSlabQty` cleanly back to `minSlabQty` (`"-50"` → `"50"` → `100` on blur, never `"10050"`).
4. **Auth, `/admin`, `/orders`, & `/login` Invariants:**
   - `/admin` retains dual middleware + Server Component `profiles.role === 'admin'` verification.
   - `/orders` MUST NOT expose `"Re-Edit Design"` buttons (only cart items in `/cart` support `Re-Edit Design`).
   - `/login` retains the smooth `"Signing you in..."` → `"Redirecting..."` transition and open-redirect sanitization.
5. **G6-5 Layering & `375px` Mobile Layout:** Admin `template_png_url` always overrides fallback vector mockups (`d344a5d`), stays behind user objects after `Send Backward`, toggles cleanly, and Studio toolbars/print summary stack with zero horizontal overflow at `375px`.
6. **Double-Mockup Prevention (`70bb0f7`):** Never apply a second outer CSS mockup frame to an image whose mockup presentation has already been merged (Carry Bag mockups, Diary mockups, Mono Carton Mode A mockups, and `*-reference-proof-*` images via `isAlreadyMergedProof` / `shouldRenderNeutralCard`).
7. **Mobile Cart Thumbnail Containment (`375 × 812`):** Cart thumbnails must remain vertically contained without clipping or horizontal overflow on `375 × 812` mobile viewports (`min-h-0`, `flex-1`, `max-h-[86px]` / `max-h-[68px]` when open-flap is displayed, `w-auto`). Always include `375 × 812` `/cart` thumbnail verification in the mobile regression-testing checklist.

---

## 7. Local Setup, Environment Variables, Deployment & Rollback

### Local Development Setup

```bash
git clone https://github.com/vaibhavchopra1996/printflow-mvp.git
cd printflow-mvp
npm install
cp .env.example .env.local
# Populate .env.local with Supabase & Razorpay credentials
npm run typecheck
npm run dev
```

Open `http://localhost:3000`. Run `npm run build && npm run start` to test the production bundle locally.

### Required Environment Variables (`.env.example`)

| Variable | Public? | Purpose & Where to Obtain |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase Project Dashboard → Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase Project Dashboard → Settings → API → `anon` / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **No (Server-only)** | Supabase Dashboard → Settings → API → `service_role` key (used ONLY in `createAdminClient()` for `/api/storage/signed-upload`, `/api/razorpay/*`, `/api/webhooks/razorpay`) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Yes | Razorpay Dashboard → Account & Settings → API Keys (`rzp_test_...` for staging, `rzp_live_...` for production) |
| `RAZORPAY_KEY_SECRET` | **No (Server-only)** | Razorpay Dashboard → API Keys (HMAC signing & order creation) |
| `RAZORPAY_WEBHOOK_SECRET` | **No (Server-only)** | Razorpay Dashboard → Webhooks (`payment.captured` secret) |

### Vercel Deployment & Razorpay Test → Live Checklist

1. Push `main` to GitHub and connect the repo in Vercel (Framework Preset: **Next.js**).
2. Add all 6 environment variables above in Vercel Project Settings (Production & Preview).
3. Update `src/config/branding.ts` with final commercial press details (the obsolete `heaven-test` product has already been deleted via `/admin`).
4. **Razorpay Test → Live Switchover:**
   - Complete Razorpay KYC & Live Key activation.
   - Replace `NEXT_PUBLIC_RAZORPAY_KEY_ID` (`rzp_test_...` → `rzp_live_...`), `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in Vercel Environment Variables.
   - Register production webhook URL `https://<your-domain>/api/webhooks/razorpay` subscribed to `payment.captured`.
   - Trigger a clean Vercel redeploy so `NEXT_PUBLIC_RAZORPAY_KEY_ID` is baked into the client bundle.

### Remaining Go-Live Items

*(Final sign-off checklist — obsolete `heaven-test` product cleanup is already complete.)*

1. **Official Branding Replacement**
   - [ ] Update `src/config/branding.ts` with Vishal's official press name, logo, address, phone number, and support email.
2. **Razorpay Live Activation**
   - [ ] Replace Razorpay test credentials (`rzp_test_`) with production credentials (`rzp_live_`).
   - [ ] Configure the corresponding production secret (`RAZORPAY_KEY_SECRET`) and webhook settings (`RAZORPAY_WEBHOOK_SECRET` + `payment.captured` webhook URL).
   - [ ] Verify a controlled production payment before accepting live orders.

### Git Checkpoints & Commit History

| Commit | Description |
|---|---|
| `49a4027` | `backup: pre-12-module-upgrade baseline` (tagged `pre-upgrade-backup`) |
| `afa3f2a` | `feat: batch 2 multi-page, clip-masks, and mockups` (Batch 1 + 2 milestones) |
| `e163ab5` | `feat: batch 3 templates, preflight gate, compatibility matrix, and cart mockups` |
| `15cb51a` | `feat: full-width studio layout and horizontal print job summary` |
| `d344a5d` | `fix: prioritize admin template_png_url over fallback mockup backdrop` |
| `14e8e06` | `feat: dual-file export, imprint box clamping, mockup sync, 300% zoom, and canvas zoom` |
| `70bb0f7` | Double-Mockup & Mobile Cart Fix (`fix: prevent double mockup framing on merged reference proofs and mobile cart clipping`) |

**Rollback:** To revert to a safe checkpoint, run `git checkout <commit>` or `git revert <commit>..HEAD` and redeploy.

### Troubleshooting Common Issues

- **`Canvas` images tainted (`SecurityError` during PNG export or `extractAdminFaceRectAt100`):** Ensure the image URL supports CORS (`crossOrigin: 'anonymous'`). `loadShapeOverlay` and `extractAdminFaceRectAt100` fall back gracefully if an external CDN omits CORS headers; images hosted in Supabase `print-designs` support CORS natively.
- **Upload timeout on large `.PDF`/`.CDR` files:** `/api/storage/signed-upload` enforces a `25 MB` max and `DirectUploader` / `CanvasEditor` use a `20s` `AbortController` (`CanvasEditor` retries automatically up to 2 times). Advise customers exporting `.PDF`/`.CDR` above 25 MB to flatten bitmaps to `300 DPI`.
- **`admin` returns 403 even after signing in:** Verify the user's row in `public.profiles` has `role = 'admin'` (`UPDATE public.profiles SET role = 'admin' WHERE email = '...';`).
- **Mobile horizontal scroll (`ResizeObserver` or wide header):** `CanvasEditor` uses `flex-wrap` + `canvasZoomPct <= 100` responsive clamping. Avoid `shrink-0` on full-width toolbar groups.
- **Mobile regression-testing checklist (`375 × 812`):** Verify `/studio/[slug]` toolbar wrapping/print job summary stacking and `/cart` thumbnail vertical containment (`min-h-0`, `flex-1`, `max-h-[86px]` / `max-h-[68px]` open-flap, `w-auto`) with zero clipping or horizontal overflow.

---

## 8. Master Project References & QA Documentation

- **PrintFlow Project Google Drive Folder:** [https://drive.google.com/drive/folders/1cuHalvS1j6JxTOrMa8aG8YUfMJa89j58?usp=sharing](https://drive.google.com/drive/folders/1cuHalvS1j6JxTOrMa8aG8YUfMJa89j58?usp=sharing)

The central Google Drive folder contains the three updated reference spreadsheets:
- `PrintFlow Master QA Matrix V4`
- `Printflow V1`
- `PrintFlow vs. VistaPrint India: 16-Category Benchmark Sheet`

Developers and QA personnel should consult these spreadsheets alongside this technical handoff when reviewing feature behavior, category compatibility, and regression requirements.
