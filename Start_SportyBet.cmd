@echo off
setlocal
cd /d "%~dp0"
echo SportyBet scanner v4 - Windows launcher
echo Folder: "%CD%"
if not exist sporty_scan.py goto missing
if not exist pnl.py goto missing
for %%A in (sporty_scan.py) do if %%~zA LSS 14000 goto missing
set "PYTHON=python"
if exist ".venv\Scripts\python.exe" set "PYTHON=.venv\Scripts\python.exe"
"%PYTHON%" -u "sporty_scan.py" %*
set "result=%errorlevel%"
echo Scanner exit code: %result%
pause
exit /b %result%
:missing
echo Extract both update files into your tracker folder beside pnl.py.
pause
exit /b 1
