@echo off
REM ------------------------------------------------------------------
REM  start-all.bat - opens three windows: SOAP service, Express API and
REM  React frontend. Start MySQL in the XAMPP Control Panel first.
REM  Close each window (or press Ctrl+C in it) to stop that service.
REM  Does not install anything.
REM ------------------------------------------------------------------
cd /d "%~dp0"

echo Checking that MySQL is reachable on port 3306 ...
powershell -NoProfile -Command "$c = New-Object Net.Sockets.TcpClient; try { $c.Connect('127.0.0.1', 3306); exit 0 } catch { exit 1 } finally { $c.Close() }"
if errorlevel 1 (
    echo [ERROR] MySQL is not running. Start it in the XAMPP Control Panel and try again.
    pause
    exit /b 1
)

start "SOAP partner service" cmd /k call "%~dp0start-soap.bat"
start "Express REST API" cmd /k call "%~dp0start-backend.bat"
start "React frontend" cmd /k call "%~dp0start-frontend.bat"

echo.
echo Started in separate windows:
echo   SOAP service : http://localhost:8000/partner?wsdl
echo   REST API     : http://localhost:5000/api/health
echo   Website      : http://localhost:5173
echo If a window shows an error, read it there (for example a port already in use).
