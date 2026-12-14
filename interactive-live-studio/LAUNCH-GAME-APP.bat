@echo off
title Interactive Live Music Game
cd /d "%~dp0"
npx electron electron/main.cjs
