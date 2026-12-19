---
name: PrintFlow
description: Commercial B2B/B2C web-to-print storefront and press-ready configurator built on Next.js 14 and Tailwind CSS v3.
colors:
  page-canvas: "#f8fafc"
  card-surface: "#ffffff"
  surface-muted: "#f1f5f9"
  border-subtle: "#e2e8f0"
  border-control: "#cbd5e1"
  hero-dark: "#020617"
  hero-panel: "#0f172a"
  hero-accent-blue: "#60a5fa"
  hero-accent-emerald: "#6ee7b7"
  text-primary: "#0f172a"
  text-secondary: "#475569"
  text-muted: "#64748b"
  brand-cta: "#2563eb"
  brand-cobalt: "#1d4ed8"
  brand-cobalt-deep: "#1e40af"
  brand-tint: "#eff6ff"
  trust-emerald: "#059669"
  trust-emerald-accessible: "#047857"
  trust-emerald-deep: "#065f46"
  trust-tint: "#ecfdf5"
  warning-amber: "#b45309"
  warning-tint: "#fffbeb"
  danger-red: "#b91c1c"
  danger-tint: "#fef2f2"
typography:
  display:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.02em"
    fontFeature: "\"cv02\", \"cv03\", \"cv04\", \"cv11\""
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "\"cv02\", \"cv03\", \"cv04\", \"cv11\""
  numeric:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: "\"tnum\""
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.05em"
rounded:
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand-cta}"
    textColor: "{colors.card-surface}"
    rounded: "{rounded.xl}"
    padding: "14px 24px"
  button-primary-hover:
    backgroundColor: "{colors.brand-cobalt}"
  button-secondary:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.xl}"
    padding: "14px 20px"
  button-card-cta:
    backgroundColor: "{colors.text-primary}"
    textColor: "{colors.card-surface}"
    rounded: "{rounded.xl}"
    padding: "10px 16px"
  card-storefront:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.2xl}"
    padding: "20px"
  badge-trust:
    backgroundColor: "{colors.trust-tint}"
    textColor: "{colors.trust-emerald-accessible}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-discount:
    backgroundColor: "{colors.trust-emerald-accessible}"
    textColor: "{colors.card-surface}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  chip-selected:
    backgroundColor: "{colors.brand-tint}"
    textColor: "{colors.brand-cobalt}"
    rounded: "{rounded.xl}"
    padding: "10px 14px"
---

# Design System: PrintFlow

> **Source of truth notice:** Codified read-only from PrintFlow's shipped storefront implementation (`src/app/globals.css`, `tailwind.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/Navbar.tsx`, `src/components/ProductDetailWorkspace.tsx`, `src/components/ProductConfigurator.tsx`, and `src/app/products/[slug]/page.tsx`). No application files were modified. The 2D Studio canvas (`CanvasEditor.tsx`, `StudioWorkspace.tsx`, `DirectUploader.tsx`, `/studio/[slug]`) is intentionally excluded from storefront restyling.

## Overview

**Creative North Star: "Commercial Press Control Desk"**

PrintFlow pairs a crisp, high-contrast light storefront catalog with a focused dark hero banner so B2B and B2C buyers can move rapidly from browsing 16 commercial print categories to verifying exact paper GSM, finish compatibility, bulk quantity slabs, and 18% GST totals before opening the 2D Studio or uploading press-ready files (PDF, PNG, JPG, CDR).

The visual voice favors clarity, precision, and transactional trust over decorative flair. Surfaces stay flat and bordered rather than heavily shadowed; cobalt blue drives primary action and active selection states; emerald green signals verified logistics, bulk savings, and GST compliance.

**Key Characteristics:**
- Light slate canvas (`#f8fafc`) with crisp white bordered cards (`#ffffff` / `#e2e8f0`) for effortless specification scanning.
- Deep midnight hero band (`#020617`) anchored by cobalt (`#60a5fa`) and emerald (`#6ee7b7`) highlights for immediate above-the-fold authority.
- Single-family geometric sans (`Inter`) with optical alternates (`cv02`, `cv03`, `cv04`, `cv11`), tight heading tracking (`-0.02em`), and mandatory tabular numerals (`tabular-nums`) for INR pricing, quantities, and 18% GST math.
- Explicit compatibility and compliance feedback (incompatible brochure/sticker combinations disabled with clear red/amber labels rather than hidden).

## Colors

A cool-slate neutral architecture anchored by cobalt blue actions and emerald trust/GST indicators.

### Primary (Cobalt Action & Selection)
- **Action Blue** (`#2563eb`, Tailwind `blue-600`): Primary CTAs, active category/configurator highlights, and cart count badge (5.17:1 with white text).
- **Deep Cobalt** (`#1d4ed8`, Tailwind `brand-600` / `blue-700`): Hover/pressed state for primary buttons (6.70:1 with white text) and selected chip/link foreground on `#eff6ff` (6.16:1).
- **Deepest Cobalt** (`#1e40af`, Tailwind `brand-700`): Reserved for high-emphasis pressed states and active dark-on-light brand anchors.
- **Cobalt Tint** (`#eff6ff`, Tailwind `blue-50`): Selected chip fill, active category tile fill, and compatibility info containers.

### Secondary (Trust, Logistics & 18% GST)
- **Trust Emerald** (`#059669`, Tailwind `emerald-600`): Iconography (`ShieldCheck`) and accent markers on light surfaces. **Do not place white body/badge text directly on `#059669` (3.77:1 fails WCAG AA).**
- **Accessible Emerald** (`#047857`, Tailwind `emerald-700`): Required fill for solid discount pills with white text and foreground text on `#ecfdf5` (`All India Delivery`, GST badges; 5.21:1).
- **Deep Emerald** (`#065f46`, Tailwind `emerald-800`): Foreground text on `#d1fae5` (`Included`, active bulk discount pills; 6.78:1).
- **Emerald Tint** (`#ecfdf5`, Tailwind `emerald-50`): Soft badge background for delivery, GST, and savings trust pills.

### Neutral (Cool Slate Surfaces & Ink)
- **Page Canvas** (`#f8fafc`, Tailwind `slate-50`): Global light storefront background and inset price-breakdown panels.
- **Card Surface** (`#ffffff`): Primary cards, sticky header, footer, inputs, and configurator panels.
- **Muted Surface** (`#f1f5f9`, Tailwind `slate-100`): Inactive icon tiles, spec chips, image placeholders, and subtle dividers.
- **Subtle Border** (`#e2e8f0`, Tailwind `slate-200`): Card outlines, header/footer hairlines, and price breakdown dividers.
- **Control Border** (`#cbd5e1`, Tailwind `slate-300`): Form inputs, secondary outlined buttons, and empty-state dashed frames.
- **Hero Dark Surface** (`#020617`, Tailwind `slate-950`): Storefront hero background with radial cobalt wash (`rgba(37, 99, 235, 0.28)`).
- **Hero Panel / Primary Ink** (`#0f172a`, Tailwind `slate-900`): Primary storefront text (17.06:1 on `#f8fafc`), top announcement strip, product card "Configure" button, and elevated dark hero cards.
- **Secondary Ink** (`#475569`, Tailwind `slate-600`): Body copy, descriptions, specs, nav links, and form labels (7.58:1 on `#ffffff`, 7.24:1 on `#f8fafc`).
- **Muted Ink** (`#64748b`, Tailwind `slate-500`): Helper copy and metadata on `#ffffff` (4.76:1) or `#f8fafc` (4.55:1) only — step up to `#475569` on `#f1f5f9` (where `#64748b` drops to 4.34:1).
- **Hero Accent Blue / Emerald** (`#60a5fa` / `#6ee7b7`): High-contrast dark-mode-only accents on `#020617` (7.93:1 and 13.23:1).

### Semantic Feedback
- **Warning Amber** (`#b45309` / `#fef3c7` / `#fffbeb`): Non-blocking warnings (e.g., Supabase fetch warning, catalogue binding rule, paid variant modifiers `+₹X/pc`).
- **Danger Red** (`#b91c1c` / `#fee2e2` / `#fef2f2`): Incompatible variant/size/shape pills and form authentication errors.

### Named Rules
- **The WCAG Badge Contrast Rule.** Solid discount pills carrying white text must use `#047857` (`emerald-700`) or darker — never `#059669` (`emerald-600`, 3.77:1) or `#3b82f6` (`blue-500`, 3.68:1).
- **The Cool-Slate Fidelity Rule.** Keep storefront neutrals inside Tailwind's `slate-*` ramp (`#f8fafc`–`#020617`); do not mix `zinc-*`, `stone-*`, or `gray-*` into storefront components.
- **The Wireframe-Ready Brand Scale Note.** `tailwind.config.ts` defines `brand-50..900` (`brand-600: #1d4ed8`, `brand-700: #1e40af`, `brand-900: #0f172a`), currently unreferenced in JSX (components use `blue-*` / `slate-*`). Prefer mapping consistently before introducing any new palette aliases.

## Typography

**Display / Body / Numeric Font:** `Inter` loaded via `next/font/google` (`subsets: ['latin']`) in `src/app/layout.tsx`, with `font-feature-settings: "cv02", "cv03", "cv04", "cv11"` applied to `body` in `src/app/globals.css`.

### Hierarchy
- **Display (Hero H1):** Extrabold (800), `36px` mobile / `48px` (`sm+`), line-height `~1.05–1.1`, tight heading tracking (`-0.02em` codified target; shipped `tracking-tight` in Tailwind v3 compiles to `-0.025em`).
- **Headline (Section H2):** Bold (700), `24px`, line-height `1.25`, tracking `-0.02em` (`tracking-[-0.02em]` or `tracking-tight`).
- **Title (Card H3 / PDP H1):** Bold/Extrabold (700–800), `18px` cards / `24px–30px` PDP, line-height `1.25–1.35`, tight tracking.
- **Body:** Regular (400), `14px` (hero lead `16px–18px`), line-height `1.6`, secondary ink (`#475569`).
- **Numeric / Financial (Required):** `tabular-nums` (`font-variant-numeric: tabular-nums`) on every INR price, unit rate, variant modifier, bulk quantity preset, quantity input, subtotal, 18% GST amount, grand total, and cart count badge.
- **Label / Micro:** Bold (700), `12px` uppercase (`tracking-wider`, `0.05em`) for configurator steps and footer headings. **Floor: `11px` minimum for pills/hints; avoid `10px` body/badge text.**

### Named Rules
- **The Tabular Quote Rule.** Every price, quantity, discount percentage, and 18% GST line item in cards, bulk slab buttons, configurators, cart, and checkout must carry `tabular-nums` so numbers never jitter when buyers switch slabs or quantities.

## Layout

- **Container:** Centered `max-w-7xl` (`1280px`) with responsive horizontal padding (`16px` mobile, `24px` `sm+`, `32px` `lg+`).
- **Breakpoints:** Tailwind v3 defaults (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).
  - **Header navigation invariant:** Desktop category `<nav>`, hamburger toggle, and mobile drawer must share the **same** breakpoint (`xl:` / `xl:hidden`) so no viewport band loses navigation.
- **Storefront Grids:**
  - Hero: `12-column` split on `lg:` (`7` copy / `5` feature stack); stacked single-column below `lg:`.
  - 16-Category Filter Grid: `2` cols (mobile) → `3` (`sm`) → `4` (`md`) → `6` (`lg`), `10px` gap (`gap-2.5`).
  - Product Catalog Grid: `1` col (mobile) → `2` (`sm`) → `3` (`lg`), `24px` gap (`gap-6`).
  - Product Detail Page: `12-column` split on `lg:` (`5` showcase & specs / `7` interactive configurator), `40px` gap (`gap-10`).
  - Footer: `12-column` split on `md:` (`5` brand / `3` categories / `4` press desk), `32px` gap (`gap-8`).
- **Spacing Rhythm:** Section vertical padding `48px` (`pt-12`); card interior `20px` (`p-5`) or `24px` (`p-6`); configurator sections separated by `20px–24px` vertical spacing and `1px` hairlines (`#f1f5f9`).
- **Touch Target Floor:** All interactive buttons, pills, inputs, header controls, and footer navigation links should provide a minimum `44px` hit target on mobile (`min-h-[44px]` or adequate vertical padding) while keeping comfortable `8px+` separation.

## Elevation & Depth

Flat, border-defined structure with minimal ambient lift — depth comes primarily from hairline borders (`1px solid #e2e8f0`) and surface contrast (`#ffffff` over `#f8fafc`).

- **Base Cards & Header:** `0 1px 2px 0 rgb(0 0 0 / 0.05)` (`shadow-sm`) with `1px solid #e2e8f0`.
- **Card Hover:** `0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)` (`shadow-md`), subtle `-2px` translate (`hover:-translate-y-0.5`), border shift to `#93c5fd` (`blue-300`).
- **Hero Feature Card Stack / Modals:** Deep structural elevation (`shadow-2xl`) restricted strictly to dark hero panel and dialog overlays.
- **Sticky Chrome:** Header uses `bg-white/95 backdrop-blur` with bottom border `#e2e8f0` (`z-40`); top navigation progress bar sits at `z-50`.

## Shapes

- **Cards, Panels, Hero Stack:** Large rounded corners (`16px`, `rounded-2xl`) with `overflow-hidden` on media-topped cards.
- **Buttons, Option Chips, Category Tiles, Alert Boxes:** Medium-large corners (`12px`, `rounded-xl`).
- **Form Inputs, Nav Controls, Spec Chips:** Medium corners (`8px`, `rounded-lg`) or `6px` (`rounded-md`).
- **Status / Discount / Trust Badges & Cart Count:** Full pills (`9999px`, `rounded-full`).
- **Active Selection Ring:** Selected category tiles, variant cards, GSM/finish chips, and slab buttons combine `#2563eb` border (`border-blue-600`) + `1px` cobalt ring (`ring-1 ring-blue-600`) + `#eff6ff` tint (`bg-blue-50`).

## Components

- **Top Announcement Bar:** Full-width `#0f172a` bar with centered `12px` white/slate-200 text and `#34d399` truck icon highlighting All India Delivery & bulk slabs.
- **Sticky Navbar (`src/components/Navbar.tsx`):** `64px` (`h-16`) bar housing logo mark (`36px` rounded-lg `#2563eb` icon fallback or press logo), quick category links (6 categories + `All Categories (16)`), Orders/Admin (role-gated), Cart button with count pill, Login/Logout, and mobile drawer toggle. **Note:** Keep `role === 'admin'` conditional logic untouched.
- **Storefront Footer (inline in `src/app/layout.tsx`):** 3-column grid on `#ffffff` bordered top by `#e2e8f0`, ending in copyright + `All India Delivery · 18% GST Compliant Invoicing`. Houses `FooterAdminLink.tsx` (role-gated — do not alter logic).
- **16-Category Tile (`src/app/page.tsx`):** Horizontal flex tile with `32px` rounded-lg icon chip + bold `12px` label (`line-clamp-2`). Active tile flips icon chip to `#2563eb` solid with white icon.
- **Product Card (`src/app/page.tsx`):** `16:10` image frame with corner category pill and emerald discount pill (should sit in a shared `flex justify-between gap-2` container so pills never overlap at 375px), title, 2-line description, custom spec chips, up to 2 variant chips, starting unit price (`tabular-nums`), and dark `Configure` CTA (`#0f172a` → `#2563eb` hover).
- **Product Configurator (`src/components/ProductConfigurator.tsx`):** Bordered white panel stepping through: (1) Paper GSM chips, (2) Surface Finish chips, (3) Variant dimension/modifier cards with compatibility disabling, (4) Category-specific guards (Brochure fold/size, Sticker die-cut shape, Catalogue page-count binding warning), (5) Bulk Quantity Slab 4-column grid + custom numeric input, (6) Inset `#f8fafc` Live Price & 18% GST Breakdown, and (7) Dual CTAs (`Design in 2D Studio` primary + `Upload Print File (PDF/CDR)` outlined secondary).
- **Feedback States:** Global skeleton loader (`src/app/loading.tsx`), top route progress bar (`TopProgressBar.tsx`), Supabase error banner (amber), empty category dashed state (white). Wrap continuous animations in `motion-reduce:` rules.

## Do's and Don'ts

### Do:
- **Do** use PrintFlow's cool `slate-*` neutrals (`#f8fafc`, `#ffffff`, `#e2e8f0`, `#0f172a`, `#475569`) paired with cobalt (`#2563eb` / `#1d4ed8`) and emerald (`#047857` / `#059669`).
- **Do** apply `tabular-nums` to all prices, unit rates, slab quantities, savings percentages, 18% GST amounts, grand totals, and cart counts.
- **Do** keep visible `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2` indicators on every link, button, chip, input, and select.
- **Do** use `#047857` (`emerald-700`) or darker behind white text on discount badges, and `#1d4ed8` (`blue-700`) for primary CTA hover states.
- **Do** enforce `min-h-[44px]` touch targets on mobile interactive controls and `flex-wrap gap-2` on price/total rows so 375px viewports never clip or crowd.
- **Do** associate every `<label>` with its form control (`htmlFor`/`id`), group option buttons with `role="group"` + `aria-label` + `aria-pressed`, and mark live price totals `aria-live="polite"`.
- **Do** align desktop `<nav>`, mobile hamburger toggle, and drawer to the exact same Tailwind breakpoint (`xl:` / `xl:hidden`).
- **Do** preserve `role === 'admin'` gating, pricing calculations, Supabase queries, Razorpay/storage routes, and all 2D Studio files untouched during storefront UI polish passes.

### Don't:
- **Don't** introduce warm neutral scales (`zinc-*`, `stone-*`, `#FAFAF9`, `#09090B`) unless explicitly executing a full rebrand pass approved by the owner.
- **Don't** place white text on `#059669` (`emerald-600`, 3.77:1) or `#3b82f6` (`blue-500`, 3.68:1), or `#94a3b8` (`slate-400`, 2.56:1) text on white cards.
- **Don't** use `focus:outline-none` without a visible `focus-visible:ring-*` replacement.
- **Don't** place two separate `absolute` badges on opposite corners of narrow product card images without a shared flex row (`inset-x-3 top-3 flex justify-between gap-2`).
- **Don't** shrink badge/helper copy below `11px` (`text-[10px]` is too small on mobile).
- **Don't** leave `role="button"` or unassociated `<label>` tags, or omit `aria-expanded` on toggle menus.
- **Don't** restyle or alter `CanvasEditor.tsx`, `StudioWorkspace.tsx`, `DirectUploader.tsx`, `/studio/[slug]`, or backend API/pricing files as part of storefront polish.
- **Don't** modify `.env.example` or commit ignored agent folders (`.agent/`, `.gemini/`).
