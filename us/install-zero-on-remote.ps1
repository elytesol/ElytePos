# Run this on the REMOTE PC (via AnyDesk) to remove old ElytePOS builds
# and install the Bee Honey build with all stock set to zero.
$ErrorActionPreference = 'Continue'
$ExpectedHash = '5FE79EABFC123576E8E37A24D18C169093CC6664CF42074C5F7097E2452C289C'

Write-Host '1. Stopping ElytePOS processes...'
Get-Process -Name 'ElytePOS*' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

Write-Host '2. Backing up old POS data to Desktop...'
if (Test-Path "$env:APPDATA\elytepos\data") {
    try { Compress-Archive -Path "$env:APPDATA\elytepos\data" -DestinationPath "$env:USERPROFILE\Desktop\ElytePOS-old-data-backup.zip" -Force }
    catch { Write-Host "   Backup skipped: $($_.Exception.Message)" }
}

Write-Host '3. Removing old installation and data...'
$un = "$env:LOCALAPPDATA\Programs\ElytePOS\Uninstall ElytePOS.exe"
if (Test-Path $un) { Start-Process -FilePath $un -ArgumentList '/S', '/currentuser' -Wait }
Start-Sleep -Seconds 2
Remove-Item "$env:LOCALAPPDATA\Programs\ElytePOS", "$env:APPDATA\elytepos", "$env:LOCALAPPDATA\elytepos-updater", "$env:USERPROFILE\Desktop\ElytePOS.lnk" -Recurse -Force -ErrorAction SilentlyContinue

Write-Host '4. Finding the zero-stock installer...'
$source = $null
foreach ($candidate in @(
    "$PSScriptRoot\ElytePOS-BeeHoney-ZeroStock.exe",
    'E:\ElytePOS-BeeHoney-ZeroStock.exe',
    'F:\ElytePOS-BeeHoney-ZeroStock.exe',
    "$env:USERPROFILE\Desktop\ElytePOS-BeeHoney-ZeroStock.exe",
    "$env:USERPROFILE\Downloads\ElytePOS-BeeHoney-ZeroStock.exe"
)) {
    if (Test-Path $candidate) { $source = $candidate; break }
}
if (-not $source) { throw 'Copy ElytePOS-BeeHoney-ZeroStock.exe onto the remote PC first (Desktop/Downloads/E:\ or same folder as this script).' }

$installer = 'C:\ElytePOS-BeeHoney-ZeroStock.exe'
Copy-Item -LiteralPath $source -Destination $installer -Force
$hash = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
Write-Host "   SHA-256: $hash"
if ($hash -ne $ExpectedHash) { throw 'Installer hash mismatch — file is corrupted. Copy it again.' }

Write-Host '5. Installing silently...'
$p = Start-Process -FilePath $installer -ArgumentList '/S' -PassThru -Wait
Write-Host "   Installer exit code: $($p.ExitCode)"
if ($p.ExitCode -ne 0) { throw 'Installer failed' }

Write-Host '6. Launching ElytePOS...'
Start-Process -FilePath "$env:LOCALAPPDATA\Programs\ElytePOS\ElytePOS.exe"
Write-Host ''
Write-Host 'DONE. Log in with admin / BeeHoney2026. Stock is zero.'
