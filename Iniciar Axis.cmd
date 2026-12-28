@echo off
setlocal
cd /d "%~dp0"
set "PORT=4173"
set "AXIS_NODE="
for /f "delims=" %%i in ('where node.exe 2^>nul') do if not defined AXIS_NODE set "AXIS_NODE=%%i"
if not defined AXIS_NODE for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\node\bin\node.exe" set "AXIS_NODE=%%i\dependencies\node\bin\node.exe"
if not defined AXIS_NODE (
 echo Para la copia local necesitas Node.js. Puedes usar tambien la version web de Axis.
 pause
 exit /b 1
)
echo Axis se abrira en tu navegador. Cierra esta ventana para detener el servidor.
start "" http://127.0.0.1:4173/
"%AXIS_NODE%" server\server.mjs
if errorlevel 1 pause
