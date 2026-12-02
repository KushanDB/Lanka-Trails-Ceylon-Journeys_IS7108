@echo off
REM ------------------------------------------------------------------
REM  setup-database.bat
REM
REM  1. Creates tourism_app_db and tourism_partner_db (tables + sample data)
REM  2. Creates two limited database users:
REM       APP_DB_USER     (from backend\.env)      -> tourism_app_db only
REM       PARTNER_DB_USER (from soap-service\.env) -> tourism_partner_db only, read-only
REM
REM  Safe to run more than once. It NEVER drops databases or tables.
REM  Passwords are read from the .env files, so they are never stored in Git.
REM
REM  Uses the XAMPP root account. If your root account has a password:
REM      set DB_ROOT_PASSWORD=yourRootPassword
REM      scripts\setup-database.bat
REM ------------------------------------------------------------------
setlocal
cd /d "%~dp0.."

if not defined MYSQL_EXE set "MYSQL_EXE=C:\xampp\mysql\bin\mysql.exe"
if not exist "%MYSQL_EXE%" (
    echo [ERROR] MySQL client not found at "%MYSQL_EXE%".
    echo         Install XAMPP in C:\xampp or set MYSQL_EXE to the full path of mysql.exe.
    exit /b 1
)

REM ---------- read settings from the two .env files ----------
if not exist "backend\.env" (
    echo [ERROR] backend\.env not found. Run:  copy backend\.env.example backend\.env  and edit it.
    exit /b 1
)
if not exist "soap-service\.env" (
    echo [ERROR] soap-service\.env not found. Run:  copy soap-service\.env.example soap-service\.env  and edit it.
    exit /b 1
)
for /f "usebackq eol=# tokens=1,* delims==" %%a in ("backend\.env") do (
    if /i "%%a"=="APP_DB_USER" set "APP_USER=%%b"
    if /i "%%a"=="APP_DB_PASSWORD" set "APP_PW=%%b"
)
for /f "usebackq eol=# tokens=1,* delims==" %%a in ("soap-service\.env") do (
    if /i "%%a"=="PARTNER_DB_USER" set "PARTNER_USER=%%b"
    if /i "%%a"=="PARTNER_DB_PASSWORD" set "PARTNER_PW=%%b"
)

call :check_value APP_DB_USER "%APP_USER%" || exit /b 1
call :check_value APP_DB_PASSWORD "%APP_PW%" || exit /b 1
call :check_value PARTNER_DB_USER "%PARTNER_USER%" || exit /b 1
call :check_value PARTNER_DB_PASSWORD "%PARTNER_PW%" || exit /b 1

REM ---------- root login options ----------
set "ROOT_ARGS=-h 127.0.0.1 -P 3306 -u root --default-character-set=utf8mb4"
if defined DB_ROOT_PASSWORD set "ROOT_ARGS=%ROOT_ARGS% --password=%DB_ROOT_PASSWORD%"

echo === Setting up databases ===
for %%f in (app-schema.sql app-seed.sql partner-schema.sql partner-seed.sql) do (
    echo Running database\%%f ...
    "%MYSQL_EXE%" %ROOT_ARGS% < "database\%%f"
    if errorlevel 1 (
        echo [ERROR] database\%%f failed. Is MySQL started in the XAMPP Control Panel?
        exit /b 1
    )
)

echo === Creating limited database users ===
"%MYSQL_EXE%" %ROOT_ARGS% -e "CREATE USER IF NOT EXISTS '%APP_USER%'@'localhost' IDENTIFIED BY '%APP_PW%'; ALTER USER '%APP_USER%'@'localhost' IDENTIFIED BY '%APP_PW%'; GRANT SELECT, INSERT, UPDATE, DELETE ON tourism_app_db.* TO '%APP_USER%'@'localhost'; CREATE USER IF NOT EXISTS '%PARTNER_USER%'@'localhost' IDENTIFIED BY '%PARTNER_PW%'; ALTER USER '%PARTNER_USER%'@'localhost' IDENTIFIED BY '%PARTNER_PW%'; GRANT SELECT ON tourism_partner_db.* TO '%PARTNER_USER%'@'localhost'; FLUSH PRIVILEGES;" 2>nul
if errorlevel 1 (
    echo [ERROR] Could not create the database users.
    exit /b 1
)
echo   %APP_USER%     : SELECT/INSERT/UPDATE/DELETE on tourism_app_db
echo   %PARTNER_USER% : SELECT on tourism_partner_db (read-only)

echo === Row counts ===
"%MYSQL_EXE%" %ROOT_ARGS% -t -e "SELECT 'destinations' AS table_name, COUNT(*) AS row_count FROM tourism_app_db.destinations UNION ALL SELECT 'packages', COUNT(*) FROM tourism_app_db.packages UNION ALL SELECT 'package_destinations', COUNT(*) FROM tourism_app_db.package_destinations UNION ALL SELECT 'partner_inventory', COUNT(*) FROM tourism_partner_db.partner_inventory UNION ALL SELECT 'partner_rates', COUNT(*) FROM tourism_partner_db.partner_rates;"

echo Database setup finished.
endlocal
exit /b 0

REM ---------- helper: value must be set, not a placeholder, letters/digits/_ only ----------
:check_value
if "%~2"=="" (
    echo [ERROR] %1 is empty or missing in the .env file.
    exit /b 1
)
echo %~2| findstr /B /C:"your_" /C:"change_me" >nul
if not errorlevel 1 (
    echo [ERROR] %1 still has the placeholder value. Edit the .env file first.
    exit /b 1
)
echo %~2| findstr /R /X "[A-Za-z0-9_]*" >nul
if errorlevel 1 (
    echo [ERROR] %1 may only contain letters, digits and underscore _ .
    exit /b 1
)
exit /b 0
