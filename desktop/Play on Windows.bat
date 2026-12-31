@echo off
title The Digital Detective
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo This needs a free program called Node.js.
  echo Its page is opening now. Install the LTS version, then double-click this file again.
  start "" https://nodejs.org/en/download
  pause
  exit /b
)
node play.mjs
pause
