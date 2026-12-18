# PrintFlow — Commercial Web-to-Print Platform

**PrintFlow** is a full-stack custom web-to-print storefront, 2D interactive print design studio, and press operations console built with **Next.js 14 (App Router)**, **TypeScript**, **Fabric.js v6**, **Zustand**, **Supabase** (Auth, Postgres, Storage), and **Razorpay**.

## Key Capabilities

- **16-Category Commercial Catalog:** Visiting Cards, Brochures, Flyers, Stickers & Labels, Envelopes, Calendars (Table & Wall), Diaries, Carry Bags, Mono Cartons, Catalogues, Hard Bound Books, Notepads, Tent Cards, Sunboards, and Butter Paper.
- **Full-Width 2D Studio (`Fabric.js v6`):**
  - 5 Calibrated Bleed & Safe-Zone Presets (**A–E**), Brochure Red Dashed Fold Lines + A5 compatibility guard, Die-Cut clip-masks & Alpha-Channel Cutline tracer, Category Structural Guides (GST invoice grid, 2027 Indian holiday calendars, Wire-O/punch-hole, Book spine), and Butter Paper step-and-repeat tiling.
  - Priority admin `template_png_url` cutout mockups with auto-clamped imprint boxes, `Adjust Mockup` delta sync (`50%–300%`), bottom-right Canvas Zoom (`50%–250%`), and multi-side / multi-page 3x PNG exports.
  - **Automatic Dual-File Export:** Mockup/cutout orders deliver both `*-raw-artwork-*.png` (clean press artwork) and `*-reference-proof-*.png` (placement proof) directly to `/admin`.
- **Template Gallery & Preflight Gate:** Database-backed `design_templates` with `"Make It Yours"` live personalization, Quick-View Front/Back modal, Low-DPI resolution warnings (`< 150` / `150–250 DPI`), and Smart Preview approval.
- **Authoritative Server Pricing & Payments:** Quantity discount slabs, variant modifiers, and `18%` GST enforced server-side in `/api/razorpay/create-order` & `/api/razorpay/verify`, plus `/api/storage/signed-upload` for private 25 MB signed uploads.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase & Razorpay keys

# 3. Apply database schema & migrations in Supabase SQL Editor (in order):
#    - supabase/schema.sql
#    - supabase/migrations/002_auth_and_canvas_json.sql
#    - supabase/migrations/003_design_templates.sql

# 4. Run typecheck and start local development server
npm run typecheck
npm run dev
```

Open `http://localhost:3000`.

## Useful Scripts

- `npm run dev` — Start Next.js development server
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run Next.js ESLint checks
- `npm run build` — Build production bundle across all 14 routes
- `npm run start` — Serve production build

## Documentation & Handoff

- **[Developer Handoff & Technical Architecture (`docs/DEVELOPER_HANDOFF.md`)](docs/DEVELOPER_HANDOFF.md)** — Full route table, data-flow diagrams, complete file map, Supabase schema & JSONB payloads, Fabric.js studio deep-dive, non-regression invariants (including commit `70bb0f7` double-mockup & `375 × 812` mobile cart fixes), and deployment/rollback guide.
- **[Client Operations & Press Manual (`docs/CLIENT_OPERATIONS_GUIDE.md`)](docs/CLIENT_OPERATIONS_GUIDE.md)** — Non-technical guide to updating `src/config/branding.ts`, switching Razorpay to Live mode, uploading PNG cutouts, managing products/templates, Dual-File downloads in `/admin`, and the final 2-item go-live sign-off checklist.
- **[Environment Variable Template (`.env.example`)](.env.example)** — Required Supabase and Razorpay environment variable keys.
- **[Master Project References & QA Documentation (Google Drive)](https://drive.google.com/drive/folders/1cuHalvS1j6JxTOrMa8aG8YUfMJa89j58?usp=sharing)** — Central project folder containing `PrintFlow Master QA Matrix V4`, `Printflow V1`, and `PrintFlow vs. VistaPrint India: 16-Category Benchmark Sheet`.
