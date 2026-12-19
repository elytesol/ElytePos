# ElytePOS API Contract

Base URL: `/api`. All responses are JSON of the shape `{ success, data?, message?, ... }`.
Authenticated endpoints require header `Authorization: Bearer <token>`.
Errors: `{ success: false, message, code }` with HTTP 400/401/403/404/409/500.

## Auth

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/login` | `{ username, password }` -> `{ token, user }` |
| GET | `/auth/me` | -> `{ user }` |
| POST | `/auth/change-password` | `{ currentPassword, newPassword }` |

`user` shape: `{ id, username, fullName, email, phone, roleId, role, permissions: string[], isActive, lastLoginAt }`

## Branches

- `GET /branches` -> `{ data: Branch[] }` (includes `user_count`, `stock_units`, `stock_products`)
- `POST /branches` `{ name, code?, address?, phone?, is_active? }`
- `PUT /branches/:id` same fields; the main branch cannot be deactivated
- `DELETE /branches/:id` (blocked if the branch has users, sales or stock)

`Branch`: `{ id, name, code, is_main, address, phone, is_active, user_count, stock_units, stock_products }`

The authenticated user includes `branchId`, `branchName`, `isMainBranch`, `isSuperuser` and `canManageAllBranches` (true for `superuser` and `administrator`).

## Audit log

- `GET /audit?user_id=&action=&entity=&from=&to=&search=&page=&limit=` -> `{ data, actions, entities, pagination }`

Each row: `{ id, user_id, username, action, entity, entity_id, details, created_at }`. Records show who did what and exactly when.

## Products

- `GET /products?search=&category_id=&supplier_id=&active=true&low_stock=true&page=&limit=` -> `{ data: Product[], pagination: { page, limit, total, pages } }`
- `GET /products/:id` -> `{ data: Product }`
- `GET /products/lookup?sku=&barcode=` -> `{ data: Product }`
- `GET /products/template.csv` -> downloadable CSV template (`name,quantity,cost_price,selling_price`)
- `GET /products/export.csv` -> current products as CSV (`name,sku,quantity,cost_price,selling_price`) for bulk price edits
- `POST /products/import` -> opening-stock / bulk price import

Import body:
```
{
  mode: 'set' | 'add',              // set = opening stock count, add = delivery-style increment
  replaceCatalogue: boolean,        // deactivate all existing products first
  rows: [
    { name, sku?, category?, quantity?, cost_price?, selling_price?, reorder_level? }
  ]
}
```
Only `name` (or an existing `sku`) is required. Existing products are matched by SKU then name. New products are created with no supplier. Response: `{ data: { created, updated, deactivated, errors: [{ row, name, message }] } }`.
- `POST /products` -> `{ data: Product }`
- `PUT /products/:id` -> `{ data: Product }`
- `DELETE /products/:id` (deactivates)

`Product`: `{ id, sku, barcode, name, category_id, supplier_id, category_name, supplier_name, unit, cost_price, selling_price, stock_quantity, reorder_level, reorder_quantity, track_stock, is_active, description }`

Writable fields: `sku, barcode, name, category_id, supplier_id, unit, cost_price, selling_price, stock_quantity, reorder_level, reorder_quantity, track_stock, is_active, description`.

## Categories / Suppliers / Customers

- `GET|POST /categories`, `PUT|DELETE /categories/:id`
- `GET|POST /suppliers`, `PUT|DELETE /suppliers/:id`
- `GET|POST /customers`, `PUT|DELETE /customers/:id`

Category: `{ id, name, description, sort_order, is_active, product_count }`
Supplier: `{ id, name, contact_person, phone, email, address, notes, is_active, product_count }`
Customer: `{ id, name, phone, email, notes, visits, lifetime_value }`

## Stock

- `GET /stock/movements?product_id=&type=&from=&to=&search=&page=&limit=` -> `{ data: Movement[], pagination }`
- `GET /stock/low-stock` -> `{ data: LowStockProduct[] }`
- `GET /stock/reorder-suggestions` -> `{ data: ReorderRow[] }` (row has `suggestedQuantity`, `estimatedCost`)
- `GET /stock/valuation` -> `{ data: { products, units, costValue, retailValue, potentialProfit } }`
- `POST /stock/receive` `{ product_id, quantity, unit_cost?, selling_price?, supplier_id?, branch_id?, reference?, note? }` — `selling_price`, when supplied, becomes the product's new selling price
- `POST /stock/adjust` `{ product_id, branch_id?, quantity | new_quantity, note?, reference? }`
- `POST /stock/bulk-receive` `{ reference?, supplier_id?, branch_id?, items: [{ product_id, quantity, unit_cost?, selling_price?, note? }] }`
- `GET /stock/transfers?reference=&branch_id=&from=&to=&page=&limit=` -> transfer movement rows
- `POST /stock/transfer` `{ product_id, from_branch_id, to_branch_id, quantity, note? }` — creates matched `TRANSFER_OUT` / `TRANSFER_IN` movements and two branch balances; the product's total stock is unchanged
- `POST /stock/bulk-transfer` `{ from_branch_id, to_branch_id, note?, items: [{ product_id, quantity, note? }] }` — transfers many products in one operation under a shared reference; returns `{ reference, transferred, lines, errors }`

Movement: `{ id, product_id, product_name, sku, type, quantity, balance_after, unit_cost, reference, note, username, created_at }`
Types: `RECEIPT, SALE, ADJUSTMENT, VOID, RETURN, DAMAGE`.

## Sales

- `GET /sales?from=&to=&status=&customer_id=&user_id=&search=&today=true&page=&limit=` -> `{ data: Sale[], summary, pagination }`
- `GET /sales/:id` -> `{ data: Sale }`
- `POST /sales` -> `{ data: Sale }`
- `POST /sales/:id/void` `{ reason? }`
- `POST /sales/:id/refund` `{ reason? }`
- `GET /sales/:id/receipt?format=html` -> printable HTML

Create body:
```
{
  items: [{ product_id, quantity, unit_price?, discount? }],
  payments: [{ method: 'CASH'|'MPESA'|'BANK'|'OTHER', amount, reference? }],
  customer_id?, discount?, notes?
}
```
M-Pesa requires `reference`. Cash change = sum(payments.amount) - total.

Sale: `{ id, invoice_no, customer_id, user_id, subtotal, discount, tax, total, profit, status, notes, sale_date, created_at, cashier, cashier_name, customer_name, customer_phone, payment_methods, amount_tendered, change, items: SaleItem[], payments: Payment[] }`

## Reports

All accept `?from=YYYY-MM-DD&to=YYYY-MM-DD&branch_id=<id|all>` (default last 30 days). Non cross-branch users are always restricted to their own branch; `superuser` and `administrator` may pass any branch id or `all`.

- `GET /reports/dashboard` -> `{ data: { period, branchId, branchName, branches[], summary, dailyCollections, fastMovers, salesByCategory, paymentMethods, hourlySales, lowStock } }`
  - `summary`: `{ revenue, profit, transactions, avgBasket, itemsSold, revenueChangePercent, lowStockCount, voidedSales }`
  - `dailyCollections[]`: `{ date, transactions, revenue, profit, cash, mpesa, other }`
  - `fastMovers[]`: `{ product_id, product_name, quantity, revenue, profit, transactions }`
- `GET /reports/fast-movers?limit=`
- `GET /reports/daily-collections` -> `{ data, totals }`
- `GET /reports/sales-by-category`
- `GET /reports/payment-methods`
- `GET /reports/hourly-sales`
- `GET /reports/cashier-performance`
- `GET /reports/branch-comparison?from=&to=` -> `{ period, branches[], totals }`. Each branch row has `revenue, sharePercent, transactions, avgBasket, profit, marginPercent, cash, mpesa, other, units, topProduct, topProductQuantity, previousRevenue, growthPercent`; `totals` is the combined row. Branch-scoped users only receive their own branch.
- `GET /reports/stock-valuation` — same calculation as `/stock/valuation`: active, stock-tracked products only; negative stock is treated as zero. Returns `{ products, units, costValue, retailValue, potentialProfit, markupPercent (profit ÷ cost), marginPercent (profit ÷ retail), byCategory[] }`.

## Users, Roles, Settings

- `GET|POST /users`, `PUT|DELETE /users/:id`
- `GET|POST /roles`, `PUT|DELETE /roles/:id` — also returns `availablePermissions`
- `GET|PUT /settings`
- `GET /settings/audit`

## Permission strings

`pos.create, pos.void, pos.refund, products.read, products.write, products.delete, stock.read, stock.write, stock.adjust, suppliers.read, suppliers.write, sales.read, sales.void, sales.refund, reports.read, customers.read, customers.write, users.read, users.write, roles.read, roles.write, settings.read, settings.write`

Default roles:
- `superuser` — highest level, manages all accounts and branches
- `administrator` — manages accounts and operations from the main branch across all branches, but cannot create or modify super-user accounts
- `manager` — branch-scoped operations
- `cashier` — till only
- `stockkeeper` — stock, suppliers and transfers in their own branch
