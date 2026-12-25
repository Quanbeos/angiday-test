@echo off
cd /d "%~dp0"
node server/main.mjs
if errorlevel 1 pause
