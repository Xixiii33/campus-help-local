@echo off
setlocal
cd /d "%~dp0"
set "PYTHONIOENCODING=utf-8"
chcp 65001 >nul
set "CAMPUS_PYTHON=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if exist "%CAMPUS_PYTHON%" (
  "%CAMPUS_PYTHON%" "%~dp0start.py"
  if errorlevel 1 pause
  exit /b
)
where py.exe >nul 2>nul
if not errorlevel 1 (
  py -3 "%~dp0start.py"
  if errorlevel 1 pause
  exit /b
)
where python.exe >nul 2>nul
if not errorlevel 1 (
  python "%~dp0start.py"
  if errorlevel 1 pause
  exit /b
)
echo Python 3 could not be found on this computer.
pause

