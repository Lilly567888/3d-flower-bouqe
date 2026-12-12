@echo off
title A Little Flower For You
echo.
echo   A Little Flower For You - Launching Magical 3D Garden...
echo.

if exist "%~dp0A-Little-Flower-For-You.html" (
  where node >nul 2>nul
  if errorlevel 1 (
    echo   Opening standalone garden in your browser...
    start "" "%~dp0A-Little-Flower-For-You.html"
    exit /b 0
  )
)

cd /d "%~dp0"

if not exist "node_modules" (
  echo   Installing packages for first-time launch...
  call npm install
)

echo   Starting local server on http://localhost:3000 ...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"
call npm run dev
