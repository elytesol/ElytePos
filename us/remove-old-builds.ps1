# Removes previously installed ElytePOS builds from this PC.
# Does NOT touch the project folder, the new Bee Honey .exe in us\ or F:\.

$ErrorActionPreference = 'Continue'

Write-Host '1. Stopping running ElytePOS processes...'
Get-Process -Name 'ElytePOS' -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host '2. Running the installed uninstaller (if present)...'
$uninstaller = "$env:LOCALAPPDATA\Programs\ElytePOS\Uninstall ElytePOS.exe"
if (Test-Path $uninstaller) {
    Start-Process -FilePath $uninstaller -ArgumentList '/S', '/currentuser' -Wait
}

Write-Host '2b. Backing up old POS data to Desktop before deleting...'
$dataPath = "$env:APPDATA\elytepos\data"
if (Test-Path $dataPath) {
    $backup = "$env:USERPROFILE\Desktop\ElytePOS-old-data-backup.zip"
    try {
        Compress-Archive -Path $dataPath -DestinationPath $backup -Force
        Write-Host "   Saved backup: $backup"
    } catch {
        Write-Host "   Backup failed: $($_.Exception.Message)"
    }
}

Write-Host '3. Removing leftover installation and data folders...'
$paths = @(
    "$env:LOCALAPPDATA\Programs\ElytePOS",
    "$env:APPDATA\elytepos",
    "$env:LOCALAPPDATA\elytepos-updater",
    "$env:APPDATA\ElytePOS",
    "$env:LOCALAPPDATA\ElytePOS",
    "$env:USERPROFILE\Desktop\ElytePOS.lnk",
    "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\ElytePOS"
)
foreach ($path in $paths) {
    if (Test-Path $path) {
        try {
            Remove-Item -LiteralPath $path -Recurse -Force
            Write-Host "   Removed $path"
        } catch {
            Write-Host "   Could not remove $path : $($_.Exception.Message)"
        }
    }
}

Write-Host '4. Cleaning old installer copies in Downloads and Desktop...'
Get-ChildItem "$env:USERPROFILE\Downloads", "$env:USERPROFILE\Desktop" -Filter 'ElytePOS*.exe' -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notlike '*BeeHoney*' } | ForEach-Object {
        try { Remove-Item -LiteralPath $_.FullName -Force; Write-Host "   Removed $($_.FullName)" }
        catch { Write-Host "   Could not remove $($_.FullName)" }
    }

Write-Host ''
Write-Host 'Done. The new Bee Honey installer in the project us\ folder and on the flash disk was left untouched.'
