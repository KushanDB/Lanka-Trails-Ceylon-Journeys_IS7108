@echo off
REM ------------------------------------------------------------------
REM  start-frontend.bat - starts the React website (Vite dev server)
REM  on http://localhost:5173. Close the window or press Ctrl+C to stop.
REM  Does not install anything.
REM ------------------------------------------------------------------
title React frontend
cd /d "%~dp0..\frontend"

if not exist "node_modules" (
    echo [ERROR] Dependencies are not installed. Run:  cd frontend  then  npm install
    pause
    exit /b 1
)

call npm run dev
