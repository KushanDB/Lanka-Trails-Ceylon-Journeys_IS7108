@echo off
REM ------------------------------------------------------------------
REM  setup.bat - one-time project setup on a new machine.
REM    1. checks Node / npm / Git / MySQL (check-environment.bat)
REM    2. installs the project's npm packages in each folder
REM    3. creates/updates the databases and DB users (setup-database.bat)
REM    4. creates the admin account (npm run seed:admin)
REM  It asks before each step. It never installs system software,
REM  never changes system settings and never prints passwords.
REM  Prerequisite: backend\.env and soap-service\.env exist (README step 1).
REM ------------------------------------------------------------------
setlocal
cd /d "%~dp0.."

if not exist "backend\.env" goto :noenv
if not exist "soap-service\.env" goto :noenv

call "%~dp0check-environment.bat"
if errorlevel 1 (
    echo [ERROR] Fix the problems above first.
    pause
    exit /b 1
)

echo.
choice /m "Install npm packages for soap-service, backend and frontend"
if errorlevel 2 goto :db
for %%D in (soap-service backend frontend) do (
    echo --- npm install in %%D ---
    pushd %%D
    call npm install
    if errorlevel 1 ( popd & echo [ERROR] npm install failed in %%D & pause & exit /b 1 )
    popd
)

:db
echo.
choice /m "Create or update the databases now (never deletes data)"
if errorlevel 2 goto :admin
call "%~dp0setup-database.bat"
if errorlevel 1 ( echo [ERROR] Database setup failed. & pause & exit /b 1 )

:admin
echo.
choice /m "Create the administrator account (skipped if it exists)"
if errorlevel 2 goto :done
pushd backend
call npm run seed:admin
popd

:done
echo.
echo Setup finished. Start everything with scripts\start-all.bat
pause
exit /b 0

:noenv
echo [ERROR] backend\.env or soap-service\.env is missing.
echo Copy the .env.example files first (see README, "1. Environment files").
pause
exit /b 1
