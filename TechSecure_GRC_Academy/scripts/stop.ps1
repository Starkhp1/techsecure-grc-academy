$ErrorActionPreference = 'Stop'
$appRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$pidFile = Join-Path $appRoot '.data\server.pid'
if (Test-Path -LiteralPath $pidFile) {
  $academyProcessId = [int](Get-Content -LiteralPath $pidFile -Raw)
  $academyProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$academyProcessId" -ErrorAction SilentlyContinue
  $expectedScript = Join-Path $appRoot 'server.mjs'
  if ($academyProcess -and $academyProcess.Name -eq 'node.exe' -and $academyProcess.CommandLine.Contains($expectedScript)) { Stop-Process -Id $academyProcessId; Write-Host 'Servidor TechSecure encerrado. Os dados estao salvos.' } else { Write-Host 'O processo TechSecure nao esta em execucao.' }
} else { Write-Host 'Nao ha servidor iniciado pelo inicializador.' }
