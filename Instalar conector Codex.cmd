@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "AXIS_NODE="
for %%i in (node.exe) do set "AXIS_NODE=%%~$PATH:i"
if not defined AXIS_NODE for /f "delims=" %%i in ('powershell.exe -NoProfile -NonInteractive -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\node\bin\node.exe" set "AXIS_NODE=%%i\dependencies\node\bin\node.exe"
if not defined AXIS_NODE (
 echo Node.js 24+ / Codex runtime required.
 pause
 exit /b 1
)
set "MODE=install"
set "ASK=ask"
if /i "%~1"=="--confirmar" set "ASK=confirmed"
if /i "%~1"=="--estado" set "MODE=status"
if /i "%~1"=="--quitar" set "MODE=remove"
if /i "%~1"=="--quitar-confirmado" (
 set "MODE=remove"
 set "ASK=confirmed"
)
"%AXIS_NODE%" scripts\windows\codex-link.mjs %MODE% %ASK%
set "RESULT=%ERRORLEVEL%"
if "%~1"=="" pause
exit /b %RESULT%
