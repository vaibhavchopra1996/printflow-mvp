# PrintFlow Client Operations & Press Manual

> **Audience:** Print Press Owners, Store Managers, and Prepress Operators.  
> **Dashboard URL:** `<your-site>/admin` (requires an account with `role = 'admin'`).

---

## 1. Updating Your Brand Identity (`src/config/branding.ts`)

All official company details across the navigation bar, footer, login screen, checkout modal, and browser titles are controlled in one configuration file: `src/config/branding.ts`.

Open `src/config/branding.ts` and edit these fields before launch:

- **`pressName`**: Your commercial press name (replaces `"PrintFlow"`).
- **`logoUrl`**: Direct HTTPS URL to your transparent logo PNG/SVG (leave empty `''` to display the default icon).
- **`tagline`**: Short business summary shown under your footer brand and metadata.
- **`address`**: Press factory / office street address shown in the footer.
- **`phone`**: Customer support / press desk phone number.
- **`supportEmail`**: Official press support email address.
- **`copyrightText`**: Legal line at the bottom of every page.
- **`seoTitle`**: Browser tab title shown across Google and visitors' browsers.

---

## 2. Switching Razorpay from Test Mode to Live Mode (`rzp_live_`)

When the storefront is built and tested, Razorpay runs in **Test Mode** (`rzp_test_...`). Before accepting real customer payments:

1. Log in to your **Razorpay Dashboard**, complete Business KYC, and toggle your account to **Live Mode**.
2. Go to **Account & Settings → API Keys → Generate Live Key** and copy:
   - **Key ID** (starts with `rzp_live_...`)
   - **Key Secret**
3. Go to **Account & Settings → Webhooks → Add New Webhook**:
   - **Webhook URL:** `https://<your-live-domain>/api/webhooks/razorpay`
   - **Active Events:** Select **`payment.captured`**
   - Copy the **Webhook Secret**.
4. In your hosting dashboard (e.g., Vercel → Project Settings → Environment Variables), update:
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID` → `rzp_live_...`
   - `RAZORPAY_KEY_SECRET` → your live secret
   - `RAZORPAY_WEBHOOK_SECRET` → your live webhook secret
5. **Redeploy** the site so the live Key ID is active in the browser checkout.

> **Never** share `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET` outside your server environment variables.

---

## 3. Managing Catalog Products & Variants (`/admin` → Products & Variants)

Sign in with your administrator email, open `/admin`, and click the **`Products & Variants`** tab.

### Adding or Editing a Product
1. Fill out **Product Name**, unique **Slug** (lowercase letters, numbers, hyphens, e.g., `executive-diary`), and choose one of the **16 Print Categories** (`Visiting Card`, `Brochure`, `Carry Bag`, `Diary`, etc.).
2. Set **Base Unit Price (INR)** (18% GST is automatically added at checkout).
3. **Set 300 DPI Canvas Dimensions (`canvas_width_px` × `canvas_height_px`):**
   - Multiply desired inches by `300` (or mm ÷ `25.4` × `300`).
   - Examples: Visiting Card (`1050 × 600 px`), Square Sticker (`900 × 900 px`), A4 Portrait Diary (`2480 × 3508 px` or scaled `1748 × 2480 px`), Landscape Carry Bag mockup (`1050 × 600 px`).
4. **Configure Variants (`product_variants`):**
   - Add one row per stock/finish option: **Paper / GSM** (e.g., `350 GSM`, `170 GSM`, `Rigid PU`), **Finish** (e.g., `Matte Lamination`, `Tri-Fold`, `Small 45×170 mm`), optional **Dimensions**, and **Price Modifier (`+₹`)**.
5. **Configure Quantity Discount Slabs (`quantity_slabs`):**
   - Define minimum order quantity (`qty`, e.g., `100`, `250`, `500`) and percentage discount (`discount_pct`, e.g., `0`, `10`, `20`). The smallest `qty` automatically becomes the customer minimum order quantity.
6. **Custom Specifications (`custom_specs`):**
   - Add structured `Key : Value` highlights displayed cleanly on the Product Detail Page (e.g., `Binding: Hard Bound`, `Print Side: Front & Back`).

### Uploading Transparent Mockup PNG Cutouts (`template_png_url`)
For products like **Carry Bag**, **Diary**, **Mono Carton (Mode A)**, or shaped die-cut items:
1. Prepare a clean **PNG cutout with a transparent background** showing the product (such as a rope-handle carry bag or hardcover diary cover).
2. Under **2D Studio Product Shape / Cutout Template (Transparent PNG)**, click **`Upload PNG Cutout`** and select the `.png` file.
3. Click **Save Product**.
   - Customers immediately see your real product photo inside the 2D Studio instead of the generic placeholder vector shape.
   - The Studio automatically centers the clamped imprint zone inside the visible front panel of your PNG.

---

## 4. Processing the Orders Print Queue (`/admin` → Orders Print Queue)

Open `/admin` and select **`Orders Print Queue`**. Every paid (and pending) customer order appears newest-first with Customer Name, Phone, Shipping Address, Payment Status, Total/GST, and Artwork Download buttons.

### Understanding Dual-File Downloads (Mockup & Cutout Products)
Whenever a customer customizes **Carry Bag**, **Diary**, **Mono Carton (Mode A)**, or any product with an uploaded **PNG Cutout Template**, the system automatically generates **two separate 3x PNG files** per order item:

1. **`Download Raw Artwork`** (`*-raw-artwork-*.png`)
   - Contains **only** the customer's text, logos, and graphics (no bag/diary background and no Studio bleed/imprint lines; transparent background on mockup products).
   - **Send this file to the printing press, screen maker, foil block maker, or digital RIP.**
2. **`Download Reference Proof`** (`*-reference-proof-*.png`)
   - Shows the customer's artwork **placed on top of the Carry Bag / Diary / Mockup photo** (with Studio guide lines hidden).
   - **Use this file on the press floor to verify exact placement, proportions, and alignment.**
   - In both **Smart Preview** and the customer **`/cart`** (including `375 × 812` mobile viewports), already-merged reference proofs (`Carry Bag`, `Diary`, `Mono Carton` Mode A, and `*-reference-proof-*` images) automatically display inside a clean neutral card without adding a second outer mockup frame.

### Flat-Print & Multi-Page / Direct Upload Downloads
- **Flat-Print Studio Orders** (Visiting Cards, Flyers, Stickers, Envelopes, Calendars, Brochures, Butter Paper, Notepads, Sunboard, Tent Cards, Catalogue, Hard Bound Books without mockup cutouts) show **`Download Print File`** plus individual page/side buttons (`1. Front`, `2. Back`, `Cover`, `JANUARY 2027`, etc.) cleanly trimmed without Studio guide lines.
- **Direct Customer Uploads** deliver the original `.pdf`, `.cdr`, `.png`, or `.jpg` file uploaded by the customer (up to 25 MB).

### Updating Order Press Status
Use the **Press Status** dropdown on the right side of each order row to keep customers updated in `/orders`:

| Admin Dropdown Status | Shown to Customer (`/orders`) | When to Select |
|---|---|---|
| `Received` | **Order Received** | Payment confirmed; queued for prepress review |
| `Printing` | **In Press** | Plates burned / digital or offset run in progress |
| `Dispatched` | **Dispatched** | Packed & handed to courier / local transport |
| `Delivered` | **Delivered** | Shipment received by customer |

---

## 5. Adding or Editing Starter Design Templates (`design_templates`)

Customer gallery templates shown on Product Detail Pages ("Choose a Template" & "Make It Yours") are stored in the Supabase **`design_templates`** table:

1. Open your **Supabase Dashboard → Table Editor → `design_templates`** (only users with `role = 'admin'` can edit this table).
2. Each row defines:
   - `slug` (unique ID, e.g., `vc-modern-teal`) & `name` (display title)
   - `category` (must match one of the 16 category names exactly, e.g., `Visiting Card`, `Brochure`, `Carry Bag`)
   - Spec tags (`size_tag`, `fold_tag`, `shape_tag`, `material_tag`) used to auto-filter templates when customers click variant/size pills on the product page
   - `colorways` (JSON array of `{ id, label, primaryHex, secondaryHex, bgHex, textHex }` swatches)
   - `text_schema` (JSON array of editable text fields like `companyName`, `tagline`, `phone`, `defaultValue`, `required`)
   - `is_active` (`TRUE` to show on storefront, `FALSE` to hide without deleting)
3. Changes take effect immediately on the next product page load—no code deployment required.

---

## 6. Remaining Go-Live Items

*(Final sign-off checklist prior to opening the live storefront — catalog test cleanup is already complete.)*

1. **Official Branding Replacement**
   - [ ] Update `src/config/branding.ts` with Vishal's official press name, logo, address, phone number, and support email.
2. **Razorpay Live Activation**
   - [ ] Replace Razorpay test credentials (`rzp_test_`) with production credentials (`rzp_live_`).
   - [ ] Configure the corresponding production secret and webhook settings in your hosting environment variables and Razorpay Dashboard.
   - [ ] Verify a controlled production payment before accepting live orders.

> **Security Rule:** Never store or paste actual credentials, API keys, or secrets in any documentation file.

---

## 7. Master Project References & QA Documentation

- **PrintFlow Project Google Drive Folder:** [https://drive.google.com/drive/folders/1cuHalvS1j6JxTOrMa8aG8YUfMJa89j58?usp=sharing](https://drive.google.com/drive/folders/1cuHalvS1j6JxTOrMa8aG8YUfMJa89j58?usp=sharing)

This central folder contains the three updated reference spreadsheets:
- `PrintFlow Master QA Matrix V4`
- `Printflow V1`
- `PrintFlow vs. VistaPrint India: 16-Category Benchmark Sheet`

Developers and QA personnel should consult these spreadsheets alongside the technical handoff when reviewing feature behavior, category compatibility, and regression requirements.
