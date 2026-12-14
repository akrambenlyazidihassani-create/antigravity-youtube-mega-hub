@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo Creating virtual environment and installing dependencies...
    python -m venv .venv
    .venv\Scripts\pip.exe install -r requirements.txt
)
echo Starting Video Downloader at http://127.0.0.1:8999 ...
start "" /B powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { Invoke-WebRequest -Uri 'http://127.0.0.1:8999/api/health' -UseBasicParsing -TimeoutSec 1 | Out-Null; Start-Process 'http://127.0.0.1:8999/'; break } catch { Start-Sleep -Milliseconds 400 } }"
.venv\Scripts\python.exe app.py
pause
