$ErrorActionPreference = 'Stop'
$appRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$appUrl = 'http://127.0.0.1:4387'
$dataDirectory = Join-Path $appRoot '.data'
$originalRoot = Join-Path $env:USERPROFILE 'Downloads\TechSecure_GRC_Academy\TechSecure_GRC_Academy'
if ((Test-Path -LiteralPath (Join-Path $originalRoot '.data\academy.sqlite')) -and -not [string]::Equals($appRoot,$originalRoot,[StringComparison]::OrdinalIgnoreCase)) {
 Write-Host 'Existe uma instalacao anterior da TechSecure com seus dados.'
 Write-Host "Pasta original: $originalRoot"
 Write-Host 'Execute Atualizar_TechSecure.bat da pasta NOVA. Depois abra Iniciar_TechSecure.bat na pasta ORIGINAL.'
 Write-Host 'Esta copia nao abriu outro banco nem criou outra conta.'
 exit 2
}
$nodeCandidates = @(@($env:TECHSECURE_NODE, (Join-Path $appRoot 'runtime\node.exe')) | Where-Object { $_ })
$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
if ($nodeCommand) { $nodeCandidates += $nodeCommand.Source }
$nodeExecutable = $nodeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $nodeExecutable) { Write-Host 'Instale o Node.js 24 em https://nodejs.org e abra novamente.'; exit 1 }
$nodeVersionText = & $nodeExecutable --version
if ([int]($nodeVersionText.TrimStart('v').Split('.')[0]) -lt 24) { Write-Host 'Este sistema requer Node.js 24 ou superior.'; exit 1 }
$expectedInstallation = [string](& $nodeExecutable (Join-Path $PSScriptRoot 'installation-id.mjs') $dataDirectory)
if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel identificar a instalacao.' }
$expectedInstallation = $expectedInstallation.Trim()
$alreadyRunning = $false
$bootState = $null
try { $bootState = Invoke-RestMethod -Uri "$appUrl/api/boot" -TimeoutSec 2 } catch { }
if ($null -ne $bootState -and $null -ne $bootState.setupRequired) {
 if ($bootState.installationId -ne $expectedInstallation) {
  Write-Host 'Outra copia da TechSecure esta usando a porta 4387.'
  Write-Host 'Feche a copia aberta usando Encerrar_TechSecure.bat da pasta correspondente e abra esta novamente.'
  Write-Host 'O inicializador nao vai redirecionar para outro banco de dados.'
  exit 3
 }
 $alreadyRunning = $true
}
if (-not $alreadyRunning) {
 New-Item -ItemType Directory -Force -Path $dataDirectory | Out-Null
 $serverScript = Join-Path $appRoot 'server.mjs'
 $serverProcess = Start-Process -FilePath $nodeExecutable -ArgumentList @('"' + $serverScript + '"') -WorkingDirectory $appRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $dataDirectory 'server.log') -RedirectStandardError (Join-Path $dataDirectory 'server-error.log') -PassThru
 Set-Content -LiteralPath (Join-Path $dataDirectory 'server.pid') -Value $serverProcess.Id
 for ($attemptIndex = 0; $attemptIndex -lt 25; $attemptIndex++) {
  Start-Sleep -Milliseconds 250
  try { $state = Invoke-RestMethod -Uri "$appUrl/api/boot" -TimeoutSec 1; if ($state.installationId -eq $expectedInstallation) { $alreadyRunning = $true; break } } catch { }
  if ($serverProcess.HasExited) { break }
  $startupContent = [string](Get-Content -LiteralPath (Join-Path $dataDirectory 'server.log') -Raw -ErrorAction SilentlyContinue)
  if ($startupContent.Contains("TechSecure GRC Academy em $appUrl")) { $alreadyRunning = $true; break }
 }
}
if (-not $alreadyRunning) { Write-Host 'O servidor nao respondeu. Consulte .data\server-error.log.'; exit 1 }
if ($env:TECHSECURE_NO_BROWSER -ne '1') { Start-Process "$appUrl/#/exercise/R-07" }
Write-Output "TechSecure pronta: $appUrl/#/exercise/R-07"
