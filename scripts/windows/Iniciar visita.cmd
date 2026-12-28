@echo off
setlocal
cd /d "%~dp0..\.."
set "AXIS_NODE="
for %%i in (node.exe) do set "AXIS_NODE=%%~$PATH:i"
if not defined AXIS_NODE for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\node\bin\node.exe" set "AXIS_NODE=%%i\dependencies\node\bin\node.exe"
if not defined AXIS_NODE (
 echo No se encontro Node.js. Instala Node.js 22.15 o posterior en el ordenador anfitrion.
 pause
 exit /b 1
)
if /i "%~1"=="compartir" (
 echo Se creara un enlace HTTPS temporal mediante Cloudflare para visitar la fabrica.
 echo El servidor de visitas sera publico. El enlace completo permite ocupar una de dos plazas durante dos horas.
 echo No se comparte el editor local, Codex ni las conexiones industriales.
 choice /C SN /N /M "Crear enlace temporal de visita por Internet [S/N]? "
 if errorlevel 2 exit /b 0
 if not errorlevel 1 exit /b 1
 "%AXIS_NODE%" server\visits\visita.mjs --quick --open
) else (
 echo Visita local en este PC. Para invitar por Internet usa Compartir visita.cmd.
 "%AXIS_NODE%" server\visits\visita.mjs --open
)
if errorlevel 1 pause
