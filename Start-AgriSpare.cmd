@echo off
cd /d "%~dp0"
where npm >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24 with npm, then reopen this file.
 pause
 exit /b 1
)
if not exist "node_modules\next\package.json" (
 call npm ci
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo Open http://127.0.0.1:3000 in a browser when the server is ready.
call npm run udaipur
pause
