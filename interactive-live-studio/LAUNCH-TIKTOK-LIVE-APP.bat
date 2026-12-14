@echo off
title Interactive Live Music Studio — Launcher
cd /d "%~dp0"

echo Starting Interactive Live Music Studio server on http://127.0.0.1:5179 ...

:: Start Vite server in background if port 5179 is not already listening
powershell -NoProfile -Command "if (-not (Test-NetConnection -ComputerName 127.0.0.1 -Port 5179 -InformationLevel Quiet)) { Start-Process -FilePath 'cmd.exe' -ArgumentList '/c npm run dev' -WorkingDirectory '%~dp0' -WindowStyle Minimized }"

:: Wait up to 8 seconds for server to respond
powershell -NoProfile -Command "for ($i=0; $i -lt 16; $i++) { try { Invoke-WebRequest -Uri 'http://127.0.0.1:5179/' -UseBasicParsing -TimeoutSec 1 | Out-Null; break } catch { Start-Sleep -Milliseconds 500 } }"

:: Find Edge or Chrome executable for standalone --app Desktop Window mode
set "BROWSER="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if "%BROWSER%"=="" (
  start "" "http://127.0.0.1:5179/"
  exit /b
)

:: Window 1: Dedicated TikTok Live Stage App Window (anti-occlusion flags prevent background freeze!)
start "" "%BROWSER%" --app="http://127.0.0.1:5179/?obs=1&autostart=1&mode=hybrid&lang=ar&auto5s=1" --window-size=540,960 --window-position=40,30 --autoplay-policy=no-user-gesture-required --disable-renderer-backgrounding --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling --user-data-dir="%TEMP%\InteractiveLiveStageProfile"

:: Window 2: Compact Remote Control Deck (zero duplicate audio — controls Window 1 in real time!)
timeout /t 1 /nobreak >nul
start "" "%BROWSER%" --app="http://127.0.0.1:5179/?control=1" --window-size=450,860 --window-position=620,40 --user-data-dir="%TEMP%\InteractiveLiveControlProfile"

exit /b
