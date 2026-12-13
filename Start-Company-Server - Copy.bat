@echo off
chcp 65001 >nul
title Call Center Server - Active
color 0B

taskkill /fi "WINDOWTITLE eq Backend-API*" /f >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000" ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1

start "Backend-API" /min cmd /c "cd /d C:\reporting-system\backend && for /l %%i in (1,0,2) do (C:\reporting-system\venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 & timeout /t 3 /nobreak >nul)"

timeout /t 2 /nobreak >nul

start "Frontend-UI" /min cmd /k "cd /d C:\reporting-system\frontend && npm run start -- -H 0.0.0.0 -p 3000"

timeout /t 3 /nobreak >nul

for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do set LOCAL_IP=%%a
set LOCAL_IP=%LOCAL_IP: =%

start http://localhost:3000

cls
echo ========================================================
echo   Call Center Reporting Server is RUNNING
echo ========================================================
echo.
echo   - Local Link (This PC):   http://localhost:3000
echo   - Network Link (Others):  http://%LOCAL_IP%:3000
echo.
echo   [!] Keep this window open (or minimized) to keep the
echo       server running for other company devices.
echo ========================================================
pause >nul