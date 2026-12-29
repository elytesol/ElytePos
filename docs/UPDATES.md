# Updating ElytePOS without losing data

The safest rule: **never delete the data folder**. The installer only replaces the application files; your database, sales, shifts, expenses, credit sales, settings and uploaded logos live separately in `%APPDATA%\elytepos\data`.

## On a Windows PC that already has ElytePOS installed

1. **Close ElytePOS completely** — Task Manager (`Ctrl + Shift + Esc`) → end every **ElytePOS** process.
2. **Back up the database** (copy the folder somewhere safe):
   ```
   %APPDATA%\elytepos\data
   ```
   Quick command in PowerShell:
   ```powershell
   Copy-Item "$env:APPDATA\elytepos\data" "$env:USERPROFILE\Desktop\ElytePOS-backup-$(Get-Date -Format yyyyMMdd)" -Recurse
   ```
3. **Run the new `ElytePOS-Setup-1.0.0.exe` installer** — it installs over the existing version without touching `%APPDATA%\elytepos\data`.
4. **Launch ElytePOS**. On first start, the new version automatically adds any new tables/columns to your existing database (shifts, expenses, credit sales, product images, portions, online store, M-Pesa settings). No re-install of data and no loss of sales history.
5. **Verify** by logging in and checking Products, Shifts & expenses, Credit report, Online store, and Settings → M-Pesa Daraja.

## What not to do

- Do **not** delete `%APPDATA%\elytepos` or `%APPDATA%\elytepos\data` when updating — that erases your database and starts fresh.
- Do **not** run two different installers at the same time; close all ElytePOS windows first.
- Do **not** run the installer directly from a faulty USB drive — copy it to `C:` first and verify the hash.

## Updating a hosted/online installation

1. Back up `data/elytepos.db` (and `data/uploads/`).
2. Stop the Node/Electron process.
3. Replace the app files (keeping `data/` intact) and run `npm install` only if dependencies changed.
4. Start the server — migrations run automatically on startup.
5. Rebuild the desktop installer with `npm run dist:bee-honey` if you distribute it to staff.

## Rolling back

If an update misbehaves: close ElytePOS, reinstall the previous `.exe` (still keeping `data/`), or restore your backed-up `data` folder. Because migrations are additive, an older build reads the existing database safely.

## What is preserved across updates

Products, stock, sales, customers, users/roles, branches, suppliers, shifts, expenses, credit sales, audit logs, settings, uploaded logos, and online store orders.
