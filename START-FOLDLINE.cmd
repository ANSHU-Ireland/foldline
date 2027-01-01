@echo off
setlocal
cd /d "%~dp0"
if not exist package-lock.json (
 echo Extract the full ZIP before starting Foldline.
 goto failed
)
node -e "if(process.versions.node.split('.')[0]!=='24') process.exit(1); require('node:sqlite')"
if errorlevel 1 (
 echo Install Node.js 24 with npm, then reopen this file.
 goto failed
)
if not exist node_modules\.bin\vite.cmd (
 call npm.cmd ci
 if errorlevel 1 goto failed
)
call npm.cmd run build
if errorlevel 1 goto failed
set "HOST=127.0.0.1"
set "PORT=3000"
echo When the terminal says Foldline is listening, open http://127.0.0.1:3000
echo Leave this window open while you use Foldline. Press Ctrl+C to stop.
call npm.cmd start
if errorlevel 1 goto failed
exit /b 0
:failed
echo Please check the first error above.
pause
exit /b 1
