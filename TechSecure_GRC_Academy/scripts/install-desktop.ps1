$ErrorActionPreference = 'Stop'
$appRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$desktopDirectory = [Environment]::GetFolderPath('Desktop')
$desktopLauncher = Join-Path $desktopDirectory 'TechSecure GRC Academy.bat'
$launcherScript = Join-Path $appRoot 'scripts\launch.ps1'
$content = "@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$launcherScript`"`r`nif errorlevel 1 pause`r`n"
if (Test-Path -LiteralPath $desktopLauncher) {
  $previousContent = Get-Content -LiteralPath $desktopLauncher -Raw
  if ($previousContent -ne $content) { Copy-Item -LiteralPath $desktopLauncher -Destination ($desktopLauncher + '.anterior-' + (Get-Date -Format 'yyyyMMddHHmmss')) }
}
Set-Content -LiteralPath $desktopLauncher -Value $content -Encoding ASCII
Write-Host "Inicializador criado: $desktopLauncher"
