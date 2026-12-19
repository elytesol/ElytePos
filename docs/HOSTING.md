# Hosting the whole ElytePOS system

## What you are hosting

| Part | Where it runs | What it does |
| --- | --- | --- |
| Sales website + API | One server (this project root) | Landing page, checkout, M-Pesa, licences, reminders, client/admin dashboards, POS licence checks, downloads |
| POS desktop app | Customer's Windows/Linux PC | The actual point of sale, installed from the `.exe`/AppImage and activated with a licence key |
| POS hosted (online) | Same server or a second server | The POS web app for customers who choose "hosted online" |

Everything can run on one machine.

## Recommended: a Linux VPS (or a Windows Server PC)

Minimum for a small launch:

- 2 vCPU, 4 GB RAM, 40 GB SSD
- Node.js 24
- A domain such as `elytesol.com` (Cloudflare or your registrar)
- Open ports 80 and 443 only

The steps below work on both Ubuntu and Windows Server. Windows commands are shown in comments.

---

## 1. Prepare the server

**Ubuntu**
```bash
sudo apt update && sudo apt install -y curl git unzip
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node --version   # must be v24+
```

**Windows Server**
1. Install Node.js 24 LTS from nodejs.org.
2. Install 7-Zip and Git (optional).

## 2. Copy the project

Upload the project folder to the server, e.g. `C:\ElytePOS` on Windows or `/opt/elytepos` on Linux. You can zip the folder locally, upload it, and unzip it. Do **not** upload `node_modules`; reinstall on the server.

## 3. Install and configure

```bash
cd /opt/elytepos          # cd /d C:\ElytePOS on Windows
npm install
copy .env.example .env    # cp .env.example .env
```

Edit `.env` (see `.env.example`):

```ini
PORT=3000
NODE_ENV=production
JWT_SECRET=<long random string>
WEBSITE_DATA_DIR=/var/lib/elytepos       # C:\ElytePOSData on Windows
DEMO_MODE=false

# M-Pesa Daraja
MPESA_CONSUMER_KEY=...
MPESA_CONSUMER_SECRET=...
MPESA_SHORTCODE=...
MPESA_PASSKEY=...
MPESA_ENV=production
MPESA_CALLBACK_URL=https://elytesol.com/api/mpesa/callback

# Reminders
SMTP_HOST=smtp.yourprovider.com
SMTP_PORT=587
SMTP_USER=no-reply@elytesol.com
SMTP_PASS=...
SMTP_FROM=ElytePOS <no-reply@elytesol.com>
WHATSAPP_TOKEN=...
WHATSAPP_PHONE_ID=...
```

Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

Keep `DEMO_MODE=true` only while testing; it allows checkout to be confirmed without real M-Pesa.

## 4. Build the website

```bash
npm run build
```

This creates `dist/`. The API serves it automatically.

## 5. Start it

Temporary run (to test):

```bash
npm start
```

Visit `http://<server-ip>:3000`. Log in to the admin area with `admin@elytepos.com` / `admin123` and change that password immediately.

### Keep it running

**Windows (NSSM)**
```bat
nssm install ElytePOS "C:\Program Files\nodejs\node.exe" "C:\ElytePOS\api\index.js"
nssm set ElytePOS AppDirectory C:\ElytePOS
nssm start ElytePOS
```

**Linux (systemd)**
```ini
# /etc/systemd/system/elytepos.service
[Unit]
Description=ElytePOS website
After=network.target

[Service]
WorkingDirectory=/opt/elytepos
ExecStart=/usr/bin/node api/index.js
Restart=always
EnvironmentFile=/opt/elytepos/.env

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl enable --now elytepos
```

Or use `pm2 start api/index.js --name elytepos`.

## 6. Domain + HTTPS

Point an A record for `elytesol.com` (or `pos.elytesol.com`) at the server IP, then install Caddy:

```bash
sudo apt install -y caddy
```

`/etc/caddy/Caddyfile`:
```
elytesol.com {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo systemctl restart caddy
```

Caddy obtains and renews Let's Encrypt certificates automatically. On Windows, use Caddy for Windows or Cloudflare Tunnel (`cloudflared tunnel --url http://127.0.0.1:3000`) if you cannot open ports.

Only ports 80/443 should be public. The Node port 3000 stays local.

## 7. Downloads for Windows/Linux buyers

Build the POS installers from `pos/`:

```bash
cd pos
npm install
npm run dist          # Windows .exe installer + portable
npm run dist:linux    # Linux AppImage + .deb
```

Copy the artifacts to `public/downloads/` in the project root and rebuild the website:

```bash
cp pos/release/ElytePOS-Setup-1.0.0.exe public/downloads/
npm run build
```

They are then served at `https://elytesol.com/downloads/ElytePOS-Setup-1.0.0.exe`.

## 8. Connecting POS installations to licensing

On each customer POS, set:

```ini
ELYTEPOS_LICENSE_API=https://elytesol.com/api
ELYTEPOS_ENFORCE_LICENSE=true
ELYTEPOS_LICENSE_KEY=ELYTE-XXXX-XXXX-XXXX
```

Or place `license.json` in the POS data folder:

```json
{ "licenseKey": "ELYTE-XXXX-XXXX-XXXX" }
```

The POS verifies the licence on startup and every 6 hours. If the service is unreachable, a previously valid licence keeps working for 72 hours. Suspended or expired licences block POS writes.

## 9. Hosted-online customers

The POS web app can be served on the same server on another port:

```bash
cd pos
npm run build
PORT=3001 ELYTEPOS_DATA_DIR=/var/lib/elytepos-pos npm start
```

Then reverse-proxy `pos.elytesol.com` to `127.0.0.1:3001` in Caddy. Each hosted customer should get their own instance/database for isolation; for a first launch, run one instance per customer with separate `ELYTEPOS_DATA_DIR` and port, or a container per customer.

## 10. Checkout and M-Pesa testing

1. With `DEMO_MODE=true`, buy a plan on the site; the order auto-confirms and a licence key appears.
2. Use the key in the POS: it should show **Licensed**.
3. Suspend the licence in the admin dashboard, refresh the POS licence (or wait 6 hours): POS shows **Suspended** and blocks sales.
4. Reinstate it: POS works again.
5. Switch to real Daraja credentials and `DEMO_MODE=false` only after a sandbox test.

## 11. Backups

The database is a single SQLite file: `data/website.db` (or `$WEBSITE_DATA_DIR/website.db`).

**Windows**
```bat
schtasks /create /tn "ElytePOS Backup" /tr "powershell -c \"Copy-Item C:\ElytePOSData\website.db C:\Backups\website-$(Get-Date -Format yyyyMMdd).db\"" /sc daily /st 23:30
```

**Linux (cron)**
```
30 23 * * * cp /var/lib/elytepos/website.db /var/backups/elytepos-$(date +\%F).db
```

Also back up `public/downloads/` and your `.env` (securely).

## 12. Go-live checklist

- [ ] `JWT_SECRET` changed, admin password changed, demo accounts removed/disabled
- [ ] `DEMO_MODE=false` and real Daraja credentials set
- [ ] Callback URL reachable over HTTPS
- [ ] SMTP and WhatsApp configured, test reminder sent from the admin dashboard
- [ ] HTTPS working, firewall only allows 80/443
- [ ] Installers copied to `public/downloads`
- [ ] Backups scheduled and restored once to verify
- [ ] Service auto-starts after reboot
- [ ] POS licence enforcement tested end to end
