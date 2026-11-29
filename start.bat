@echo off
cd /d "%~dp0"
if not exist app\node_modules (
  echo First-time setup: installing packages...
  cd app
  call npm install
  call npm run build
  cd ..
) else if not exist app\dist (
  cd app
  call npm run build
  cd ..
)
echo Open http://localhost:8080
node server\server.js
pause
