@echo off
setlocal
cd /d "%~dp0"
set "PORT=4288"
set "AXIS_NODE="
for /f "delims=" %%i in ('where node.exe 2^>nul') do if not defined AXIS_NODE set "AXIS_NODE=%%i"
if not defined AXIS_NODE for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\node\bin\node.exe" set "AXIS_NODE=%%i\dependencies\node\bin\node.exe"
if not defined AXIS_NODE (
 echo Node.js 24+ / Codex runtime required.
 pause
 exit /b 1
)
echo Easy Twin - Physical AI - http://127.0.0.1:4288/physical.html
"%AXIS_NODE%" server\start-physical.mjs
if errorlevel 1 pause
