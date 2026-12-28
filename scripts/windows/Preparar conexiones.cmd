@echo off
setlocal
cd /d "%~dp0..\.."
if not defined AXIS_PYTHON for /f "delims=" %%i in ('powershell.exe -NoProfile -Command "Get-AppxPackage OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do if exist "%%i\dependencies\python\python.exe" set "AXIS_PYTHON=%%i\dependencies\python\python.exe"
if not defined AXIS_PYTHON set "AXIS_PYTHON=python"
"%AXIS_PYTHON%" -m pip install --target .telemetry --upgrade -r server\industrial\requirements.txt
if errorlevel 1 (
 echo Comprueba que tienes Python 3.11 o 3.12 y pip disponibles.
 pause
 exit /b 1
)
echo Conectores listos. Para ADS se necesita una ruta configurada en TwinCAT.
call "Iniciar Axis.cmd"
