@echo off
setlocal
title VerifQuest
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js was not found. Install it from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo  Building VerifQuest for the first time...
  call npm.cmd run build
  if errorlevel 1 (
    echo.
    echo  Build failed. Run "npm.cmd install" then "npm.cmd run build" in this folder.
    echo.
    pause
    exit /b 1
  )
)

echo  Starting VerifQuest at http://localhost:4173 ...
node server.mjs

echo.
echo  VerifQuest has stopped.
pause
