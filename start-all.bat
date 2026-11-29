@echo off
title SIRT Smart Result Manager - All Services
echo.
echo =====================================================
echo  SIRT Smart Result Manager - Service Startup
echo =====================================================
echo.

echo [1/4] Cleaning up old processes...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM python.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/4] Starting Python PDF Microservice (port 8000)...
start "PDF Python Service" cmd /k "cd /d "%~dp0pdf-service" && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
timeout /t 4 /nobreak >nul

echo [3/4] Starting Node.js Backend (port 5002)...
start "Node.js Backend" cmd /k "cd /d "%~dp0backend" && npx nodemon src/server.js"
timeout /t 3 /nobreak >nul

echo [4/4] Starting Vite Frontend (port 5173)...
start "Vite Frontend" cmd /k "cd /d "%~dp0frontend" && npx vite --host"
timeout /t 3 /nobreak >nul

echo.
echo =====================================================
echo  All services started!
echo.
echo  Frontend:        http://localhost:5173
echo  Backend API:     http://localhost:5002/api
echo  Python PDF API:  http://localhost:8000
echo  PDF Tools:       http://localhost:5173/pdf-tools
echo =====================================================
echo.
pause
