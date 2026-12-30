@echo off
setlocal
cd /d "%~dp0"
set "AXIS_NODE="
for /f "delims=" %%i in ('where node.exe 2^>nul') do if not defined AXIS_NODE set "AXIS_NODE=%%i"
if not defined AXIS_NODE for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\node\bin\node.exe" set "AXIS_NODE=%%i\dependencies\node\bin\node.exe"
if not defined AXIS_NODE (
 echo Instala Node.js 22 o superior para abrir Easy Twin en este equipo.
 pause
 exit /b 1
)
echo Easy Twin - R03 - NVIDIA Cosmos y cuRobo locales.
"%AXIS_NODE%" server\start-r03.mjs %*
if errorlevel 1 pause
