# ElytePOS Deployment Guide

ElytePOS is one codebase with two ways to run:

1. **Windows desktop app** — an `.exe` that starts its own API server and opens the POS in a window.
2. **Web app on a server** — the same build served over HTTP/HTTPS so any device on the internet can use it.

Both modes use the same SQLite database format and the same feature set.

---

## 1. Local development

```bat
npm install
npm run dev
```

- API: http://127.0.0.1:3001
- Web UI: http://127.0.0.1:5173

To run the desktop shell against the dev servers:

```bat
npm run dev:electron
```

## 2. Build the Windows installer

```bat
npm run dist
```

Output appears in `release/`:

- `ElytePOS-Setup-1.0.0.exe` — installer (NSIS)
- `ElytePOS-Portable-1.0.0.exe` — portable executable

Install it on the bar PC and launch **ElytePOS** from the desktop shortcut. The app stores its database in:

```
%APPDATA%\ElytePOS\data\elytepos.db
```

The desktop app binds its API to `127.0.0.1:37891` only. It starts automatically when the app opens and stops when the app closes.

> Set `ELYTEPOS_PORT` to change the local API port if 37891 is already taken.

> The generated installers are **unsigned** (`signAndEditExecutable` is disabled so the build works without symlink privileges or a code-signing certificate). Windows SmartScreen may show a "publisher unknown" warning on first run; choose **More info → Run anyway**. To produce a signed installer, remove that setting and configure a code-signing certificate in the `build` section of `package.json`.

## 3. Host it on the internet

### 3.1 Run the server directly

On a Windows Server or VPS with Node 24 installed:

```bat
set PORT=3001
set HOST=0.0.0.0
set ELYTEPOS_DATA_DIR=C:\ElytePOSData
set ELYTEPOS_JWT_SECRET=replace-with-a-long-random-secret
npm run serve
```

`npm run serve` builds the frontend and starts the API + static site on one port. Visit `http://<server-ip>:3001`.

For a Linux VPS, use the equivalent environment variables and `npm run serve`.

**Always set a strong `ELYTEPOS_JWT_SECRET`** before exposing the server. All default demo passwords must also be changed (see section 5).

### 3.2 Run it as a Windows service

Use [NSSM](https://nssm.cc/) so ElytePOS starts on boot:

```bat
nssm install ElytePOS "C:\Program Files\nodejs\node.exe" "C:\ElytePOS\server\src\index.js"
nssm set ElytePOS AppDirectory C:\ElytePOS
nssm set ElytePOS AppEnvironmentExtra PORT=3001 HOST=0.0.0.0 ELYTEPOS_DATA_DIR=C:\ElytePOSData ELYTEPOS_JWT_SECRET=your-secret
nssm start ElytePOS
```

### 3.3 HTTPS and a domain

**Recommended: Caddy** (automatic Let's Encrypt certificates). Put this in `Caddyfile`:

```
pos.yourdomain.com {
    reverse_proxy 127.0.0.1:3001
}
```

Then run `caddy run`. HTTPS is handled for you.

**Alternative: Cloudflare Tunnel** — useful when the bar PC has no public IP. Install `cloudflared` and point it at the local server:

```bat
cloudflared tunnel --url http://127.0.0.1:37891
```

This works with the desktop `.exe` too, because the tunnel runs on the same PC and connects to `127.0.0.1:37891`. Cloudflare gives you a public `https://...` URL without port forwarding.

**Alternative: nginx** reverse proxy with your own TLS certificate:

```nginx
server {
    listen 443 ssl;
    server_name pos.yourdomain.com;
    ssl_certificate     /path/cert.pem;
    ssl_certificate_key /path/key.pem;
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 3.4 Firewall

Only expose port **443** (or 80 for redirect) publicly. Do not expose 3001/37891 directly. Let the reverse proxy handle TLS.

## 4. Data, backups and updates

- SQLite database: `<dataDir>\elytepos.db` (plus `-wal` and `-shm` files while running).
- Create a backup any time:

  ```bat
  npm run db:backup
  ```

  Backups land in `backups/` and the newest 14 are kept. Set `ELYTEPOS_BACKUP_DIR` to store them elsewhere (for example a NAS or cloud-synced folder).

- Schedule backups with Windows Task Scheduler:

  ```bat
  schtasks /create /tn "ElytePOS Backup" /tr "cmd /c cd /d C:\ElytePOS && npm run db:backup" /sc daily /st 23:30
  ```

- To start completely fresh (deletes all sales and products and re-seeds):

  ```bat
  npm run db:reset -- --yes
  ```

- Updating: rebuild (`npm run dist` or `npm run build`) and replace the app files. Keep the `data/` (or `%APPDATA%\ElytePOS\data`) directory intact.

## 5. Default accounts and security

| Username | Password | Role |
| --- | --- | --- |
| `admin` | `admin123` | Superuser — all branches |
| `administrator` | `administrator123` | Manages accounts and branches from main |
| `manager` | `manager123` | Operations, stock, reports (own branch) |
| `cashier` | `cashier123` | Till only (own branch) |
| `stockkeeper` | `stock123` | Stock, suppliers and transfers (own branch) |

Before go-live:

1. Log in as **admin** and change every default password (Users page, or your own profile).
2. Set a strong `ELYTEPOS_JWT_SECRET`.
3. Create individual accounts for each staff member and remove/disable unused demo accounts.
4. Use Settings to set the real business name, address, phone, currency symbol and receipt footer.
5. Adjust re-order levels under Products to match your actual bar usage.

Roles and permissions are editable under **Users → Roles**. Permission changes take effect the next time a user logs in (or calls `/auth/me`).

## 6. Branches and stock transfers

A new database starts with one **Main Branch**. Superusers and administrators can add child branches under **Branches**. Every user belongs to a branch, and each product has a separate stock balance per branch (the product's displayed stock is the total across branches).

To move stock, open **Stock → Transfers**, choose the product, source branch, destination branch and quantity. ElytePOS records matched transfer-out and transfer-in movements, updates both branch balances, and writes an audit entry. Branch managers, cashiers and stockkeepers are restricted to their own branch; superusers and administrators can work across all branches and use the branch selector in the top bar to view any branch's dashboard and reports, or all branches at once.

On an existing installation the migration assigns all current stock, users and sales to the Main Branch automatically.

## 7. Receipt printing

- The POS receipt modal prints via a hidden iframe containing a thermal-width (80 mm) receipt.
- In the desktop app you can also use **File → Print current page** (`Ctrl+P`).
- Set a receipt printer as the Windows default printer and choose 80 mm paper. Test with a completed sale first.

## 8. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `npm install` fails on script permissions | Run `npm install-scripts approve electron esbuild` |
| Electron shows a blank page | Confirm `client/dist/index.html` exists (`npm run build`); in dev make sure `npm run dev` is running |
| Login rejected after restart | Token expired (12 h default) — log in again; set `ELYTEPOS_TOKEN_TTL` to change |
| Port already in use | Set `PORT` (server) or `ELYTEPOS_PORT` (desktop app) |
| Database locked | Close other ElytePOS instances; WAL mode normally prevents this |
| Internet users cannot connect | Check the reverse proxy, firewall and that `HOST=0.0.0.0` when running the server directly |
