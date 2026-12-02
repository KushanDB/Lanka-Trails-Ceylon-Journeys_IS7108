@echo off
rem Person 10 - Frontend components and customer pages: commits this member's
rem files on branch member-10/frontend-components and pushes it for a PR.
rem Can run at any time once the core baseline is in main.
setlocal
cd /d "%~dp0.."
title Sri Lanka Tourism - Person 10 Frontend components and customer pages

where git >nul 2>nul
if errorlevel 1 (
  echo Git is not installed. Install it from https://git-scm.com/download/win and run this again.
  set RC=1
  goto end
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this again.
  set RC=1
  goto end
)

node commit-scripts\lib\commit-module.js m10
set RC=%ERRORLEVEL%

:end
echo.
if not defined SLT_NO_PAUSE pause
exit /b %RC%
