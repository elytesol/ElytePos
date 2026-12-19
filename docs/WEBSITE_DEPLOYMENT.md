# ElytePOS sales website — deployment

The project root is the sales website. The POS itself lives in `pos/`.

## Local development

```bat
npm install
npm run dev
```

- Website: http://127.0.0.1:5173
- API: http://127.0.0.1:3000

Copy `.env.example` to `.env` and adjust. Demo mode is on by default locally, so checkout can be completed without M-Pesa credentials using `POST /api/mpesa/demo-confirm`.

## Production build

```bat
npm run serve
```

This builds `dist/` and serves the site and API together on `PORT` (default 3000). Put it behind Caddy or nginx for HTTPS:

```
elytesol.com {
    reverse_proxy 127.0.0.1:3000
}
```

Run as a Windows service with NSSM or with systemd/PM2 on Linux, as described in `pos/docs/DEPLOYMENT.md`.

## M-Pesa Daraja (STK push)

Add to `.env`:

```
DEMO_MODE=false
MPESA_CONSUMER_KEY=...
MPESA_CONSUMER_SECRET=...
MPESA_SHORTCODE=...
MPESA_PASSKEY=...
MPESA_ENV=production
MPESA_CALLBACK_URL=https://elytesol.com/api/mpesa/callback
```

The callback URL must be publicly reachable over HTTPS. Clients can save their own paybill/till and Daraja credentials in their portal; those override the global values where supported.

For sandbox testing, use Safaricom's Daraja test credentials and set `MPESA_ENV=sandbox`.

## Reminders and suspension

The API runs an hourly job that:

- sends email and WhatsApp reminders 7, 3 and 1 days before expiry
- marks overdue licences `suspended` and sends a suspension notice
- marks licences `expired` when their term ends

Email uses SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). WhatsApp uses the Meta WhatsApp Cloud API (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`). If either is not configured, the job logs the reminder instead of failing.

Admins can force a run with `POST /api/admin/reminders/run`.

## POS licence enforcement

The POS checks `GET /api/license/verify` on startup and every 6 hours. Configure it by either:

- setting `ELYTEPOS_LICENSE_KEY` and `ELYTEPOS_LICENSE_API` in the POS environment, or
- writing `data/license.json` in the POS data folder:

```json
{ "licenseKey": "ELYTE-PRO-XXXX-XXXX" }
```

Set `ELYTEPOS_ENFORCE_LICENSE=true` to activate lockout. While unlicensed, suspended or expired, all POS write endpoints return 403 and the topbar shows the licence status. A previously valid licence gets a 72-hour offline grace period if the licence service is unreachable (`ELYTEPOS_LICENSE_GRACE_HOURS`).

## Downloads

Build desktop installers from `pos/`:

```bat
npm run dist        :: Windows installer + portable
npm run dist:linux  :: Linux AppImage + .deb
```

Artifacts are written to `pos/release/`. link those files from the website's download buttons.

## Default accounts

| Site | Username | Password |
| --- | --- | --- |
| Admin | admin@elytepos.com | admin123 |
| Demo client | client@example.com | client123 |

Change these before going live.
