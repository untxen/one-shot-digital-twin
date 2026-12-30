@echo off
setlocal DisableDelayedExpansion
if /i "%~1"=="--confirmar" (
 call "%~dp0Instalar conector Codex.cmd" --quitar-confirmado
 exit /b
)
call "%~dp0Instalar conector Codex.cmd" --quitar
set "RESULT=%ERRORLEVEL%"
if "%~1"=="" pause
exit /b %RESULT%
