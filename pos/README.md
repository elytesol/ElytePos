# ElytePOS

A complete production point-of-sale system for Kenyan bars, built by Elytesol Tech. One codebase runs as a **Windows desktop app (.exe)** or as a **web app you can host on the internet**.

## Features

### Point of sale
- Fast product grid with category chips, live search and keyboard shortcuts
- Cart with quantities, line discounts, optional customer linking
- Split tenders: **Cash**, **M-Pesa** (with reference number), Bank and Other
- Automatic change calculation, invoice numbering, printable 80 mm thermal receipt showing your store name at the top and "Powered by Elytesol Limited · elytesol.com · 0729161741" at the foot
- Void and refund with full stock reversal and audit trail
- Low-stock and out-of-stock indicators right at the till

### Products & stock
- 105 pre-loaded Kenyan products across 17 categories — Tusker, Pilsner, Castle, Lion, White Cap, Mosi, Summit, Guinness, Kenya Cane, Smirnoff, Gilbey's, Jameson, Johnnie Walker, Captain Morgan, Hennessy, wines, ciders, soft drinks, **Muratina**, Busaa, Chang'a and more
- Suppliers, categories, SKU/barcode lookup, cost and selling prices
- Stock receipts (single and bulk/GRN) with optional **new selling price**, adjustments, damage, full movement history
- **Branches:** one main branch plus child branches, each with its own stock balance; single and **bulk stock transfers** between branches with a full audit trail
- Re-order levels and re-order suggestions with supplier and estimated cost
- **Opening-stock CSV import** with downloadable template, bulk cost/selling-price updates, and optional catalogue replacement
- Stock valuation at cost and retail value (one consistent calculation across Stock and Reports)

### Dashboards & reports
- Daily collections with cash / M-Pesa / other breakdown
- Fast-moving products, sales by category, hourly sales patterns
- Revenue, profit, transactions, average basket, revenue change vs previous period
- Cashier performance, payment method split, low-stock alerts
- Branch filter everywhere; main-branch users can view any branch or all branches
- Dedicated **Branch comparison** report: side-by-side revenue, share, transactions, profit, margin, cash/M-Pesa split, top product and growth, with a combined totals row and CSV export. Existing reports are unchanged.
- Date-range filters with presets and CSV export

### Access control
- Roles: **superuser** (above administrator), **administrator**, **manager**, **cashier**, **stockkeeper**
- Users belong to a branch; superuser and administrator can work across all branches
- Granular permissions, editable per role from the UI
- Individual user accounts, active/inactive state, password change and reset
- **Audit log** screen showing who did what, at what date and time — sales, stock changes, transfers, voids, refunds and settings changes

### Management
- Customers with visit count and lifetime value
- Business settings: name, address, phone, currency, tax, receipt footer, re-order defaults
- Automatic database backups with retention

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, Recharts, Lucide icons |
| Backend | Node 24, Express 5 |
| Database | SQLite via built-in `node:sqlite` (no native install step) |
| Desktop | Electron 35, electron-builder (NSIS installer + portable exe) |
| Auth | JWT + bcrypt, role/permission middleware |

## Quick start

Requires Node.js 24 or newer.

```bat
npm install
npm install-scripts approve electron esbuild
npm run dev
```

Open http://127.0.0.1:5173 and log in as `admin` / `admin123`.

Build the Windows executable:

```bat
npm run dist
```

Installers are written to `release/`.

Host it on a server:

```bat
npm run serve
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for internet hosting, HTTPS, Windows services, backups and security hardening. See [docs/API.md](docs/API.md) for the API reference.

## Project layout

```
client/          React SPA
server/src/      Express API, SQLite schema, seed data, routes
electron/        Desktop shell and packaging entry point
docs/            API and deployment documentation
scripts/         Backup and reset helpers (under server/scripts)
release/         Built .exe installers (generated)
data/            Local SQLite database (generated)
```

## Sample data for demonstration

To fill the dashboards with realistic sales from the last 30 days:

```bat
npm run db:demo
```

## Starting a real, empty installation

```bat
npm run db:blank -- --yes
```

This keeps roles/users/settings but removes all demo products, categories, suppliers and sales. Then open **Products → Import opening stock**, download the template, fill in your product names (plus optional quantity, cost_price and selling_price), and upload it. `docs/sample-opening-stock.csv` is a filled example. You can also use the in-app **Replace catalogue** checkbox instead of the command.

To generate the Windows icon after changing branding, run `python build/make-icon.py` (requires Pillow).

## Default demo accounts

| Username | Password | Role |
| --- | --- | --- |
| admin | admin123 | Superuser — full access to all branches |
| administrator | administrator123 | Manages accounts and branches from main |
| manager | manager123 | Branch operations |
| cashier | cashier123 | Till |
| stockkeeper | stock123 | Stock and transfers |

**Bee Honey edition** (`npm run dist:bee-honey`) uses only the 83 products transcribed from `us/`, business name **Bee Honey**, shift-based sales, and these accounts:

| Username | Password | Role |
| --- | --- | --- |
| admin | BeeHoney2026 | Superuser |
| administrator | BeeAdmin2026 | Administrator |
| manager | BeeManager2026 | Shift Manager |
| cashier | BeeCashier2026 | Cashier |
| stockkeeper | BeeStock2026 | Stock Keeper |

**Change all default passwords before going live.**

### Shifts, expenses and time-based queries

Every cashier starts a shift (capturing the stock available at that moment), records cash/M-Pesa expenses, and ends the shift to generate a report with total collections, expenses, net collection and stock as at shift ending. Date filters on dashboards, reports, sales, stock movements, transfers and audit logs accept time (`from_time`, `to_time` or ISO datetimes) in addition to dates.

## Support

ElytePOS is maintained by Elytesol Tech. For customisation, additional Kenyan product lines, M-Pesa Daraja integration or deployment assistance, contact the Elytesol Tech team.
