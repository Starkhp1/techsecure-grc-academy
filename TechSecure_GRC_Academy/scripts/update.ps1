param([string]$Destination)
$ErrorActionPreference = 'Stop'
$sourceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (-not $Destination) {
  Write-Host 'Atualizacao TechSecure GRC Academy - suas respostas serao preservadas.'
  Write-Host 'Informe a pasta ANTIGA do sistema, onde ficam Iniciar_TechSecure.bat e a pasta .data.'
  $Destination = Read-Host 'Cole o caminho da pasta antiga'
}
$targetRoot = [IO.Path]::GetFullPath($Destination.Trim().Trim('"'))
if (-not (Test-Path -LiteralPath (Join-Path $targetRoot 'server.mjs'))) { throw 'A pasta escolhida nao contem o sistema anterior. Nao foi alterado nenhum arquivo.' }
if ([string]::Equals($targetRoot,$sourceRoot,[StringComparison]::OrdinalIgnoreCase)) { Write-Host 'Esta ja e a pasta nova. Abra Iniciar_TechSecure.bat. Para preservar seus dados, atualize a pasta antiga.'; exit 0 }
$targetPrefix = $targetRoot.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
try {
 $pidFile = Join-Path $targetRoot '.data\server.pid'
 if (Test-Path -LiteralPath $pidFile) {
  $academyProcessId = [int](Get-Content -LiteralPath $pidFile -Raw)
  $academyProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$academyProcessId" -ErrorAction SilentlyContinue
  if ($academyProcess -and $academyProcess.Name -eq 'node.exe' -and $academyProcess.CommandLine.Contains((Join-Path $targetRoot 'server.mjs'))) { Stop-Process -Id $academyProcessId; Start-Sleep -Milliseconds 500 }
 }
} catch { Write-Host 'Nao foi possivel encerrar automaticamente. Feche o servidor antigo antes de continuar.'; Read-Host 'Pressione Enter depois de encerrar o sistema antigo' }
$nodeCandidates = @(@($env:TECHSECURE_NODE, (Join-Path $sourceRoot 'runtime\node.exe')) | Where-Object { $_ })
$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
if ($nodeCommand) { $nodeCandidates += $nodeCommand.Source }
$nodeExecutable = $nodeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $nodeExecutable) { throw 'Node.js 24 nao encontrado. Os arquivos anteriores nao foram alterados.' }
& $nodeExecutable (Join-Path $PSScriptRoot 'snapshot-backup.mjs') $targetRoot
if ($LASTEXITCODE -ne 0) { throw 'O backup falhou. A atualizacao foi interrompida para preservar seus dados.' }
$codeBackup = Join-Path $targetRoot ('.updates\codigo-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $codeBackup -Force | Out-Null
$items = @('src','web','tests','scripts','docs','.gitignore','server.mjs','package.json','README.md','LEIA-ME.md','Iniciar_TechSecure.bat','Encerrar_TechSecure.bat','Criar_Atalho_Area_de_Trabalho.bat','Atualizar_TechSecure.bat')
foreach ($item in $items) {
 $sourcePath = [IO.Path]::GetFullPath((Join-Path $sourceRoot $item))
 $targetPath = [IO.Path]::GetFullPath((Join-Path $targetRoot $item))
 if (-not $targetPath.StartsWith($targetPrefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora da pasta escolhida.' }
 if (Test-Path -LiteralPath $targetPath) { Copy-Item -LiteralPath $targetPath -Destination $codeBackup -Recurse -Force }
 if (Test-Path -LiteralPath $sourcePath) {
  if ((Get-Item -LiteralPath $sourcePath).PSIsContainer) {
   New-Item -ItemType Directory -Path $targetPath -Force | Out-Null
   Get-ChildItem -LiteralPath $sourcePath -File | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $targetPath $_.Name) -Force }
  } else { Copy-Item -LiteralPath $sourcePath -Destination $targetPath -Force }
 }
}
Write-Host 'Atualizacao concluida. Contas, respostas e correcoes preservadas.'
Write-Host "Abra Iniciar_TechSecure.bat na pasta: $targetRoot"
