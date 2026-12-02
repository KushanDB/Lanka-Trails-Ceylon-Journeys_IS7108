@echo off
REM ------------------------------------------------------------------
REM  start-backend.bat - starts the Express REST API
REM  (port from backend\.env, default 5000). Close the window or press
REM  Ctrl+C to stop it. Does not install anything.
REM  The SOAP service (start-soap.bat) should also be running, otherwise
REM  availability and booking requests return 503 SOAP_SERVICE_UNAVAILABLE.
REM ------------------------------------------------------------------
title Express REST API
cd /d "%~dp0..\backend"

if not exist ".env" (
    echo [ERROR] backend\.env not found. See README "Environment files".
    pause
    exit /b 1
)
if not exist "node_modules" (
    echo [ERROR] Dependencies are not installed. Run:  cd backend  then  npm install
    pause
    exit /b 1
)

call npm start
