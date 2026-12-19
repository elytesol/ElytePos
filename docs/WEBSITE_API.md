# ElytePOS sales website — API contract

Base `/api`. JSON responses: `{ success, data?, message?, ... }`; errors `{ success:false, message, code }`.
Auth: `Authorization: Bearer <token>`. Admin endpoints require admin role.

## Reference data

- `GET /business-types` -> `{ data: [{ slug, name, description, icon }] }` — 11 types:
  `mini-supermarket`, `hardware`, `cosmetics`, `pharmacy`, `wines-spirits`, `phone-electronics`, `auto-spare-parts`, `agro-vet`, `clothing-shoes`, `stationery-bookshop`, `general-other`
- `GET /plans?business_type=&platform=` -> `{ data: Plan[] }`
  `Plan`: `{ id, name, tier, monthly_price, description, features: string[], max_users, max_branches, supported_platforms: string[], popular }`
  Plans: Starter (KSh 2,500), Standard (5,000), Pro (9,500), Enterprise (18,000).
  Durations with discounts: 1 month 0%, 3 months 10%, 6 months 15%, 12 months 25%.

## Auth / clients

- `POST /auth/register` `{ name, email, phone, password, company? }` -> `{ token, client }`
- `POST /auth/login` `{ email, password }` -> `{ token, client }`
- `GET /auth/me` -> `{ client }`
`client`: `{ id, name, email, phone, company, role, created_at }`

## Checkout (M-Pesa Daraja STK push)

- `POST /checkout/stk` `{ plan_id, business_type, platform, duration_months, phone, name?, email?, company? }`
  -> `{ order_id, checkout_request_id, message, demo? }`
  Platform: `windows` | `linux` | `online`.
- `GET /checkout/status/:orderId` -> `{ status, license_key?, message }` (status: pending/paid/failed)
- `POST /mpesa/callback` — Daraja callback; verifies, marks order paid, creates license, triggers welcome email/WhatsApp.
- `POST /mpesa/demo-confirm` `{ order_id, mpesa_receipt? }` — only when `DEMO_MODE=true`; simulates callback for local preview.

## Client portal (auth required)

- `GET /client/licenses` -> `{ data: License[] }`
- `GET /client/orders` -> `{ data: Order[] }`
- `GET /client/mpesa` -> `{ data: { paybill, till, shortcode, passkey, consumer_key, consumer_secret, env, configured } }`
- `PUT /client/mpesa` same fields -> `{ data, message }` (secrets masked on read)
- `GET /client/api-keys` -> `{ data: [{ id, prefix, created_at, last_used_at }] }`
- `POST /client/api-keys` `{ label? }` -> `{ data: { id, key, prefix } }` (full key shown once)

`License`: `{ id, license_key, plan_id, plan_name, business_type, platform, duration_months, amount, status, starts_at, expires_at, machine_id, last_check_at, created_at }`
`Order`: `{ id, plan_id, business_type, platform, duration_months, amount, status, phone, mpesa_receipt, checkout_request_id, created_at, paid_at }`

## POS licence check (no auth, rate limited)

- `GET /license/verify?key=&machine=` -> `{ valid, status, license_key, plan, business_type, platform, expires_at, message }`
- `POST /license/heartbeat` `{ key, machine, app_version? }` -> same shape
  Returns `valid:false` for missing/unknown/suspended/expired licences.

## Admin (admin JWT)

- `GET /admin/overview` -> `{ stats: { clients, orders, paid_orders, revenue, active_licenses, suspended_licenses } }`
- `GET /admin/orders`, `/admin/clients`, `/admin/licenses`
- `POST /admin/licenses/:id/suspend`, `POST /admin/licenses/:id/reinstate`
- `POST /admin/reminders/run` -> `{ sent, failed, message }`

## Reminders & suspension

- A background job every hour marks licences `expired` when `expires_at` passes and `suspended` when payment is overdue/unconfirmed.
- Reminders at 7, 3 and 1 days before expiry, plus a suspension notice: email via SMTP (`nodemailer`) and WhatsApp via Meta WhatsApp Cloud API. Both are config-driven and skipped gracefully when not configured.
- Env: `SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM`, `WHATSAPP_TOKEN, WHATSAPP_PHONE_ID`, `MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY, MPESA_ENV=sandbox|production, MPESA_CALLBACK_URL, DEMO_MODE=true`.

Client-specific M-Pesa credentials saved in `/client/mpesa` override the global env credentials where supported.
