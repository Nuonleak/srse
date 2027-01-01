@echo off
title CSL Dictionary - Public Online Access
color 0A

echo.
echo ============================================================
echo   CSL DICTIONARY - PUBLIC ONLINE ACCESS
echo ============================================================
echo.

if not exist "%~dp0ngrok.exe" (
    echo [!] ngrok.exe not found!
    echo [!] Download from: https://ngrok.com/download
    echo [!] Save ngrok.exe to: d:\KSL\
    pause
    exit /b 1
)

echo [1/4] Starting Backend API...
start "CSL Backend" cmd /k "cd /d %~dp0\backend && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
timeout /t 3 >nul

echo [2/4] Starting Frontend...
start "CSL Frontend" cmd /k "cd /d %~dp0 && python -m http.server 3000 --bind 0.0.0.0"
timeout /t 2 >nul

echo [3/4] Starting Public Tunnel...
start "CSL Tunnel" cmd /k "cd /d %~dp0 && ngrok http 3000"
timeout /t 3 >nul

echo [4/4] Opening local browser...
start "" "http://localhost:3000"

echo.
echo ============================================================
echo   CSL DICTIONARY IS NOW ONLINE!
echo ============================================================
echo.
echo   Local URL:    http://localhost:3000
echo   Backend API:  http://localhost:8000
echo   Public URL:   Check Ngrok window
echo.
echo   SHARE THE NGROK URL WITH OTHERS!
echo.
echo   Close all windows to stop.
echo ============================================================
pause
