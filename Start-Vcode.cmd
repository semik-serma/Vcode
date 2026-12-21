@echo off
setlocal
cd /d "%~dp0"
title Vcode Midnight
echo Starting Vcode Midnight from %CD%
where node >nul 2>&1 || goto :missing
where npm >nul 2>&1 || goto :missing
if not exist "package-lock.json" goto :failed
if not exist "node_modules\electron\dist\electron.exe" (
  echo Installing dependencies. This requires an internet connection.
  call npm ci
  if errorlevel 1 goto :failed
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Electron install script did not finish. Check npm install script permissions.
  goto :failed
)
call npm start
if errorlevel 1 goto :failed
exit /b 0
:missing
echo Install Node.js 24 with npm first.
:failed
echo Vcode could not start. Read the error above.
pause
exit /b 1
