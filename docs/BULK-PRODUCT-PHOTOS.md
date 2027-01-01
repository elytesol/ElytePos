# Bulk Product Photos — Onboarding Guide

Use this when a business already has a product catalogue and a folder of product pictures.

## Where to find it
In ElytePOS: **Products → Bulk product photos** (or sidebar **Bulk product photos**). Requires `products.write` permission.

## CSV schema
Download the template from the page (**Download CSV schema**). Columns:

| Column | Required | Purpose |
|---|---|---|
| `sku` | one of sku / product_name / product_id | Exact product SKU — strongest match |
| `product_name` | one of sku / product_name / product_id | Exact or case-insensitive product name |
| `product_id` | one of sku / product_name / product_id | Internal ElytePOS product ID |
| `image_file` | **yes** | Filename of the photo in the batch (e.g. `ELY-00001.jpg`) |

Example:
```csv
sku,product_name,image_file
ELY-00001,Crimson Flow Gown,ELY-00001.jpg
ELY-00002,Midnight Off-Shoulder Dress,midnight-dress.png
```

## Two ways to match
1. **With CSV mapping** — pair any photo filename with any product (recommended when filenames are messy).
2. **Auto-match** — if no CSV is attached, the filename stem (without extension) is matched against product SKUs first, then product names, ignoring case and punctuation. Examples: `ELY-00001.jpg` → SKU `ELY-00001`; `crimson-flow-gown.png` → `Crimson Flow Gown`.

## Workflow
1. Select or drag in all the photos (up to **100** per batch, **5 MB** each; JPG, PNG, WebP or GIF).
2. Optionally attach the CSV mapping.
3. Tick **Replace photos on products that already have one** if you want to overwrite existing images.
4. Click **Preview matches** — review the table (matched product, match method, skipped, unmatched, invalid). Nothing is changed in this step.
5. Click **Apply N photos** — files are stored under `data/uploads/products/` and linked to products immediately. The POS and the online storefront reflect the new photos at once.

Every uploaded photo is recorded in the audit log (`UPLOAD / products`).

## Notes
- Photos are validated by file signature (not just extension); SVG/HTML and other non-image files are rejected.
- Filenames are sanitised and given a content hash before saving, so no two uploads collide and unsafe path characters are stripped.
- Repeated uploads with the same CSV and `Replace` off skip products that already have a photo — safe to re-run.
- Back up `data/uploads/` together with `data/elytepos.db` when moving an installation.
