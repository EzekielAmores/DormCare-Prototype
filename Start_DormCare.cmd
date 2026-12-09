@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Opening public\index.html directly...
  start "" "%~dp0public\index.html"
  exit /b 0
)
start "" http://127.0.0.1:4180
node "%~dp0scripts\dev-server.mjs"
if errorlevel 1 pause
