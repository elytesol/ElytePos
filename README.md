# ElytePOS — sales website and POS

This repository has two products:

| Folder | What it is |
| --- | --- |
| **root** | The ElytePOS sales website: detailed landing page, pricing, checkout, client portal and admin dashboard |
| **`pos/`** | The full ElytePOS point-of-sale app (Windows/Linux desktop and hosted web), documented in `pos/README.md` |

## Website

The landing page explains ElytePOS in depth: features, all 11 supported business types, Windows / Linux / hosted options, monthly pricing tiers with 1/3/6/12-month discounts, M-Pesa payments, licensing and FAQs. The buy flow collects business type, platform, plan and duration, then takes an M-Pesa STK push payment and issues a licence key immediately.

Also included:

- Client accounts with their own M-Pesa paybill/till and Daraja credentials
- Licence keys tied to plan, platform, business type and duration
- Email and WhatsApp reminders at 7, 3 and 1 days before expiry
- Automatic suspension when payment is not received; reinstatement from the admin dashboard
- Admin overview of orders, clients, licences and revenue
- Developer API keys for client integrations

### Run locally

```bat
npm install
npm run dev
```

Website: http://127.0.0.1:5173 · API: http://127.0.0.1:3000

Demo mode is automatic locally, so checkout can be completed without real M-Pesa credentials. Production build:

```bat
npm run serve
```

See `docs/WEBSITE_API.md`, `docs/WEBSITE_DEPLOYMENT.md` and `.env.example`.

## POS

The POS is in `pos/`. It includes the till, products, stock and re-order levels, branches with single and bulk transfers, multi-user roles, audit logs, dashboards and daily collections.

```bat
cd pos
npm install
npm run dev
```

Desktop installers:

```bat
cd pos
npm run dist        :: Windows .exe installer + portable
npm run dist:linux  :: Linux AppImage + .deb
```

### Licensing

The POS verifies its licence key against the website API on startup and every 6 hours. A key can be set through `ELYTEPOS_LICENSE_KEY` or `pos/data/license.json`. Set `ELYTEPOS_ENFORCE_LICENSE=true` to lock writes when the licence is suspended or expired. A 72-hour grace period applies when the licence service is unreachable.

A full end-to-end check is available:

```bat
node api/scripts/license-flow-test.js
```

## Tests

```bat
node api/scripts/smoke.js                  :: website API (31 checks)
node api/scripts/license-flow-test.js      :: purchase/licence/POS lockout
cd pos && node server/scripts/smoke.js     :: POS API
cd pos && node server/scripts/integration.js
cd pos && node server/scripts/branch-test.js
```

## Default accounts

| Site | Login | Password |
| --- | --- | --- |
| Admin | admin@elytepos.com | admin123 |
| Demo client | client@example.com | client123 |

POS demo accounts are listed in `pos/README.md`. Change all defaults before going live.
