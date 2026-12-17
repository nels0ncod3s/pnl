@echo off
setlocal
cd /d "%~dp0"
echo SportyBet scanner v4 - Windows launcher
echo Folder: "%CD%"
if not exist capture.py goto missing
if not exist pnl.py goto missing
for %%A in (capture.py) do if %%~zA LSS 14000 goto missing
set "PYTHON=python"
if exist ".venv\Scripts\python.exe" set "PYTHON=.venv\Scripts\python.exe"
"%PYTHON%" -u "capture.py" %*
set "result=%errorlevel%"
echo Scanner exit code: %result%
pause
exit /b %result%
:missing
echo capture.py or pnl.py is missing or incomplete.
pause
exit /b 1
