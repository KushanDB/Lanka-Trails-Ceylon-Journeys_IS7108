@echo off
REM ------------------------------------------------------------------
REM  start-soap.bat - starts the independent SOAP partner service
REM  (port from soap-service\.env, default 8000). Close the window or
REM  press Ctrl+C to stop it. Does not install anything.
REM ------------------------------------------------------------------
title SOAP partner service
cd /d "%~dp0..\soap-service"

if not exist ".env" (
    echo [ERROR] soap-service\.env not found. See README "Environment files".
    pause
    exit /b 1
)
if not exist "node_modules" (
    echo [ERROR] Dependencies are not installed. Run:  cd soap-service  then  npm install
    pause
    exit /b 1
)

call npm start
