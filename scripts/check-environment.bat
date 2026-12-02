@echo off
REM ------------------------------------------------------------------
REM  check-environment.bat
REM  Read-only check of the tools this project needs.
REM  It does NOT install anything or change any settings.
REM ------------------------------------------------------------------
setlocal
set FAILED=0
set MYSQL_EXE=C:\xampp\mysql\bin\mysql.exe

echo === Sri Lanka Tourism Platform - environment check ===
echo.

where node >nul 2>&1
if errorlevel 1 (echo [MISSING] Node.js & set FAILED=1) else (for /f %%v in ('node --version') do echo [OK] Node.js %%v)

where npm >nul 2>&1
if errorlevel 1 (echo [MISSING] npm & set FAILED=1) else (for /f %%v in ('npm --version') do echo [OK] npm %%v)

where git >nul 2>&1
if errorlevel 1 (echo [MISSING] Git & set FAILED=1) else (for /f "tokens=3" %%v in ('git --version') do echo [OK] Git %%v)

if exist "%MYSQL_EXE%" (
    echo [OK] XAMPP MySQL/MariaDB client found at %MYSQL_EXE%
) else (
    echo [MISSING] %MYSQL_EXE% - is XAMPP installed in C:\xampp ?
    set FAILED=1
)

echo.
echo --- Port check (tries a real TCP connection to localhost) ---
REM netstat does not always show listeners to a normal user, so we connect instead.
for %%p in (3306 5000 5173 8000) do (
    powershell -NoProfile -Command "$t=New-Object Net.Sockets.TcpClient; try { $t.Connect('127.0.0.1',%%p); exit 1 } catch { exit 0 } finally { $t.Close() }"
    if errorlevel 1 (echo   port %%p : IN USE) else (echo   port %%p : free)
)
echo   (3306 should be IN USE when the XAMPP database is started;
echo    5000, 5173 and 8000 should be free before starting the app.)

echo.
echo --- Database connectivity (uses the XAMPP default: root, no password) ---
echo   If you set a root password, this step will fail - that is expected.
if exist "%MYSQL_EXE%" (
    "%MYSQL_EXE%" -h 127.0.0.1 -P 3306 -u root -N -e "SELECT CONCAT('[OK] Database server ', VERSION(), ' reachable')" 2>nul
    if errorlevel 1 (echo [FAIL] Could not connect. Start MySQL in the XAMPP Control Panel. & set FAILED=1)
)

echo.
if "%FAILED%"=="1" (echo Result: some checks FAILED - see above.) else (echo Result: all checks passed.)
endlocal & exit /b %FAILED%
