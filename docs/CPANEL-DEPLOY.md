# Deploying ElytePOS on cPanel to `saas.elytesol.com`

This deploys **two Node.js apps from one Git repository**:

| App | URL | Startup file | App root |
| --- | --- | --- | --- |
| Sales website + licensing API | `https://saas.elytesol.com` | `api/index.js` | `~/saas.elytesol.com` |
| Hosted POS web app + storefront | `https://pos.saas.elytesol.com` (create this subdomain too) | `server/src/index.js` | `~/saas.elytesol.com/pos` |

The GitHub repository `https://github.com/elytesol/ElytePos` is **public**, so cPanel can clone it without SSH deploy keys.

## Prerequisites in cPanel
1. **Node.js Selector** (Setup Node.js App) available — Node.js **24.x**.
2. Subdomains: `saas.elytesol.com` and `pos.saas.elytesol.com`, both pointing to document roots inside `~/saas.elytesol.com` (the Git clone directory). If cPanel forces separate document roots, use `~/saas.elytesol.com` for `saas` and `~/saas.elytesol.com/pos` for `pos`.
3. SSL certificates (AutoSSL) enabled for both subdomains.
4. Keep persistent data **outside** the Git clone directory so deployments never overwrite databases: `~/elytepos-data/website` and `~/elytepos-data/pos`, plus `~/elytepos-downloads` for the `.exe` installers.

## Step 1 — Git Version Control
1. cPanel → **Git Version Control** → **Create**.
2. **Clone from URL:** `https://github.com/elytesol/ElytePos`
3. **Repository root:** `saas.elytesol.com` (creates `~/saas.elytesol.com`).
4. **Branch:** `main`. Tick **Checkout** (and leave "Create repository" unchecked since it is a remote clone).
5. After checkout, click **Update from Remote** once — cPanel reads `.cpanel.yml` at the root and runs the deployment tasks: installs both `package.json` sets, builds `dist/`, `pos/client/dist` and `pos/client/store/dist`, copies any installers from `~/elytepos-downloads`, and touches `tmp/restart.txt`.

> Note: `.cpanel.yml` needs `npm`/`node` on PATH. After creating the Node.js app below, cPanel provides `$HOME/nodevenv/saas.elytesol.com/24/bin`; the config adds it automatically. If your Node version differs, adjust that one line.

## Step 2 — Node.js app: sales website + licensing API
cPanel → **Setup Node.js App** → **Create Application**:
- **Node.js version:** 24.x
- **Application mode:** Production
- **Application root:** `saas.elytesol.com`
- **Application URL:** `saas.elytesol.com`
- **Startup file:** `api/index.js`
- **Environment variables** (or `.env` in the app root):
  ```ini
  NODE_ENV=production
  WEBSITE_DATA_DIR=/home/<cpanel-user>/elytepos-data/website
  JWT_SECRET=<long-random-secret>
  DEMO_MODE=false
  MPESA_ENV=production
  MPESA_CONSUMER_KEY=...
  MPESA_CONSUMER_SECRET=...
  MPESA_SHORTCODE=...
  MPESA_PASSKEY=...
  MPESA_CALLBACK_URL=https://saas.elytesol.com/api/mpesa/callback
  SMTP_HOST=...
  SMTP_USER=...
  SMTP_PASS=...
  ```
Click **Create**, then **Run NPM Install** and **Restart**.
Admin login on first run: `admin@elytepos.com` / `admin123` — change it immediately in the admin dashboard.

## Step 3 — Node.js app: hosted POS + customer storefront
Create second subdomain `pos.saas.elytesol.com` with document root `~/saas.elytesol.com/pos`, then **Setup Node.js App → Create Application**:
- **Node.js version:** 24.x
- **Application mode:** Production
- **Application root:** `saas.elytesol.com/pos`
- **Application URL:** `pos.saas.elytesol.com`
- **Startup file:** `server/src/index.js`
- **Environment variables:**
  ```ini
  NODE_ENV=production
  ELYTEPOS_DATA_DIR=/home/<cpanel-user>/elytepos-data/pos
  ELYTEPOS_LICENSE_API=https://saas.elytesol.com/api
  ELYTEPOS_ENFORCE_LICENSE=true
  ```
Click **Create**, then **Run NPM Install** and **Restart**.
- POS login: `http(s)://pos.saas.elytesol.com` → `admin` / `admin123` (change immediately in Settings).
- Customer storefront: `https://pos.saas.elytesol.com/store`.

## Step 4 — Installers (not stored in Git)
`.exe` files are gitignored. Upload `ElytePOS-Setup-1.0.0.exe` and `ElytePOS-Portable-1.0.0.exe` once via cPanel File Manager to `~/elytepos-downloads/`. `.cpanel.yml` copies them into `public/downloads/` on every deploy, so they are served at `https://saas.elytesol.com/downloads/ElytePOS-Setup-1.0.0.exe`.

## Step 5 — Point customer POS installs to this licensing server
In each installed POS, set `ELYTEPOS_LICENSE_API=https://saas.elytesol.com/api` and `ELYTEPOS_ENFORCE_LICENSE=true`, or enter a licence key generated on `https://saas.elytesol.com`.

## Updating later
Push to GitHub, then in cPanel → **Git Version Control** → **Update from Remote**. `.cpanel.yml` rebuilds both apps and touches `tmp/restart.txt` to restart them without losing `~/elytepos-data` databases.

## Troubleshooting
- **503 / Passenger error:** check Node.js Selector logs; make sure startup file and application root match the table above.
- **npm not found during Git deploy:** verify the `$HOME/nodevenv/.../bin` path in `.cpanel.yml` matches your cPanel Node version.
- **Database resets after deploy:** set `WEBSITE_DATA_DIR` and `ELYTEPOS_DATA_DIR` to folders outside `~/saas.elytesol.com`.
- **Download 404:** confirm the `.exe` files are in `~/elytepos-downloads/` and re-run **Update from Remote**.
