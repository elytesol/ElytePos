# Run on the remote PC: powershell -ExecutionPolicy Bypass -File "E:\remote-install.ps1"
$ErrorActionPreference = 'Continue'
$ExpectedHash = '4FE165DE19B7E16730B586B09DCEBA92D36299C44542F2138F666E2C2BFB62BD'
$Installer = 'C:\ElytePOS-Setup-1.0.0.exe'

Write-Host '1. Stopping ElytePOS processes...'
Get-Process -Name 'ElytePOS*' -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host '2. Backing up old data...'
if (Test-Path "$env:APPDATA\elytepos\data") {
    Compress-Archive -Path "$env:APPDATA\elytepos\data" -DestinationPath "$env:USERPROFILE\Desktop\ElytePOS-old-data-backup.zip" -Force
}

Write-Host '3. Removing old installation and data...'
$un = "$env:LOCALAPPDATA\Programs\ElytePOS\Uninstall ElytePOS.exe"
if (Test-Path $un) { Start-Process -FilePath $un -ArgumentList '/S', '/currentuser' -Wait }
Start-Sleep -Seconds 2
Remove-Item "$env:LOCALAPPDATA\Programs\ElytePOS", "$env:APPDATA\elytepos", "$env:LOCALAPPDATA\elytepos-updater", "$env:USERPROFILE\Desktop\ElytePOS.lnk" -Recurse -Force -ErrorAction SilentlyContinue
Get-ChildItem "$env:USERPROFILE\Downloads", "$env:USERPROFILE\Desktop" -Filter 'ElytePOS*.exe' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

Write-Host '4. Copying verified installer from USB...'
$source = $null
foreach ($drive in @('E:', 'F:', 'G:')) {
    if (Test-Path "$drive\ElytePOS-Setup-1.0.0.exe") { $source = "$drive\ElytePOS-Setup-1.0.0.exe"; break }
}
if (-not $source) { throw 'Installer not found on USB. Copy us\ElytePOS-Setup-1.0.0.exe onto the USB first.' }
Copy-Item -LiteralPath $source -Destination $Installer -Force

$hash = (Get-FileHash -LiteralPath $Installer -Algorithm SHA256).Hash
Write-Host "   SHA-256: $hash"
if ($hash -ne $ExpectedHash) { throw 'Installer hash mismatch — file is corrupted. Recopy from the project us\ folder.' }

Write-Host '5. Installing silently...'
$p = Start-Process -FilePath $Installer -ArgumentList '/S' -PassThru -Wait
Write-Host "   Installer exit code: $($p.ExitCode)"
if ($p.ExitCode -ne 0) { throw 'Installer failed' }

Write-Host '6. Launching ElytePOS...'
Start-Process -FilePath "$env:LOCALAPPDATA\Programs\ElytePOS\ElytePOS.exe"
Write-Host ''
Write-Host 'DONE. Log in with admin / BeeHoney2026'
