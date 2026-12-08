@echo off
setlocal
set "TECHSECURE_ORIGINAL=%USERPROFILE%\Downloads\TechSecure_GRC_Academy\TechSecure_GRC_Academy"
if exist "%TECHSECURE_ORIGINAL%\.data\academy.sqlite" (
  echo Instalacao original encontrada. Seus dados serao preservados.
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update.ps1" -Destination "%TECHSECURE_ORIGINAL%"
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update.ps1"
)
pause
