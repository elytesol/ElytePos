# Removing an old ElytePOS build and installing the new one (another PC)

Follow these steps on the target Windows PC. They remove the old installation, its shortcuts and its old database, then install the new Bee Honey build cleanly.

## 1. Copy the two files to that PC

- `ElytePOS-Setup-1.0.0.exe` (the **Setup** installer — not the Portable one)
- `remove-old-builds.ps1` (optional cleanup script)

Put them in a folder such as `C:\ElytePOS-Install`.

## 2. Close any running ElytePOS

Press `Ctrl + Shift + Esc` → Task Manager → find **ElytePOS** → **End task** for all entries.

## 3. Remove the old installation

**Option A — automatic (recommended)**

Open PowerShell in the folder where you saved the files and run:

```powershell
powershell -ExecutionPolicy Bypass -File ".\remove-old-builds.ps1"
```

This stops ElytePOS, runs the uninstaller, backs up the old database to your Desktop as `ElytePOS-old-data-backup.zip`, and deletes the old folders and shortcuts.

**Option B — manual**

1. **Settings → Apps → Installed apps → ElytePOS 1.0.0 → Uninstall** (or Control Panel → Programs and Features).
2. Delete these folders if they still exist (press `Win + R`, type `%APPDATA%` or `%LOCALAPPDATA%`):
   - `%LOCALAPPDATA%\Programs\ElytePOS`
   - `%APPDATA%\elytepos`
   - `%LOCALAPPDATA%\elytepos-updater`
3. Delete old `ElytePOS*.exe` files from Downloads and the Desktop, and the **ElytePOS** desktop/Start Menu shortcut.

> Back up `%APPDATA%\elytepos\data` first if you need the old sales database. Deleting it is permanent.

## 4. Install the new version

1. Double-click **`ElytePOS-Setup-1.0.0.exe`** (the Setup build, **not** `ElytePOS-Portable-1.0.0.exe`).
2. If Windows SmartScreen says "Windows protected your PC", click **More info → Run anyway** (the installer is unsigned).
3. Choose **Install for me** and the destination folder, then finish.
4. Launch ElytePOS from the new desktop shortcut.

Never run the Setup from a USB flash drive if Windows blocks it — copy the `.exe` to the PC's local disk (e.g. `C:\ElytePOS-Install`) and run it there.

## 5. Log in

| Username | Password |
| --- | --- |
| `admin` | `BeeHoney2026` |

Other roles: `administrator` / `BeeAdmin2026`, `manager` / `BeeManager2026`, `cashier` / `BeeCashier2026`, `stockkeeper` / `BeeStock2026`.

You should see **Bee Honey**, 83 products and **255 opening stock units**.

## 6. First thing to do

Go to **Shifts & expenses → Start shift** to capture the opening stock, then sell. End the shift to get the report with collections, expenses and closing stock.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| New install opens the old version | An old ElytePOS process is still running — end all ElytePOS tasks in Task Manager and reinstall |
| Installer won't run from USB | Copy the `.exe` to the local `C:` drive and run it there |
| SmartScreen warning | More info → Run anyway |
| "No shifts open / cannot sell" | Start a shift under **Shifts & expenses** |
| Database looks empty or has old products | Delete `%APPDATA%\elytepos` while ElytePOS is closed, then launch again to re-seed |
