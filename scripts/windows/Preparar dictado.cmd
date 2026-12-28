@echo off
setlocal
cd /d "%~dp0..\.." || exit /b 1
set "AXIS_NODE="
for %%i in (node.exe) do set "AXIS_NODE=%%~$PATH:i"
if not defined AXIS_NODE for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\node\bin\node.exe" set "AXIS_NODE=%%i\dependencies\node\bin\node.exe"
if not defined AXIS_NODE (
 echo No se encontro Node.js. Necesitas Node.js x64 22 o posterior.
 pause
 exit /b 1
)
echo Easy Twin - Dictado opcional de Whisper para Windows x64
echo Descarga unos 200 MB desde GitHub y Hugging Face y comprueba su SHA-256.
echo Solo se creara .speech junto al editor. Se respeta una carpeta existente.
echo No cambia ajustes de Windows. No se requiere permiso de administrador.
echo El dictado funciona en la CPU de este PC. El microfono sigue apagado.
choice /C SN /N /M "Preparar el dictado local de Whisper [S/N]? "
if errorlevel 2 exit /b 0
if not errorlevel 1 exit /b 1
"%AXIS_NODE%" server\copilot\whisper.mjs --install
set "STATUS=%ERRORLEVEL%"
pause
exit /b %STATUS%
