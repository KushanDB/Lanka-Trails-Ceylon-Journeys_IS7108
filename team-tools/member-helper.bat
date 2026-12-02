@echo off
REM ======================================================================
REM  member-helper.bat  -  safe Git helper for ONE team member
REM
REM  Usage (from anywhere):   team-tools\member-helper.bat 05
REM
REM  It shows your assignment, checks Git and the repository, switches to
REM  your branch, lets you stage files ONE BY ONE after reviewing them,
REM  commits with YOUR OWN Git identity and pushes YOUR branch.
REM
REM  It never: stores passwords or tokens, changes your Git name/email,
REM  force-pushes, pushes to main, resets the repository, deletes your
REM  work, stages everything at once, or stages .env files.
REM  Every Git failure stops the script with an error message.
REM ======================================================================
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
set "ROOT=%CD%"
set "TMPF=%TEMP%\member-helper-%RANDOM%.txt"

REM ---------- which member? ----------
set "MEMBER=%~1"
if not defined MEMBER set /p "MEMBER=Your member number (01-12): "
if "!MEMBER:~1,1!"=="" set "MEMBER=0!MEMBER!"
set "CFG=%ROOT%\team-tools\members\member-!MEMBER!.cfg"
if not exist "!CFG!" (
    echo [ERROR] No configuration for member "!MEMBER!". Expected 01 to 12.
    exit /b 1
)
if not exist "%ROOT%\team-tools\team.cfg" (
    echo [ERROR] team-tools\team.cfg is missing.
    exit /b 1
)
for /f "usebackq eol=# tokens=1* delims==" %%A in ("%ROOT%\team-tools\team.cfg") do set "CFG_%%A=%%B"
for /f "usebackq eol=# tokens=1* delims==" %%A in ("!CFG!") do set "CFG_%%A=%%B"
if not defined CFG_MAIN_BRANCH set "CFG_MAIN_BRANCH=main"

echo ======================================================================
echo  Member !CFG_MEMBER! - !CFG_NAME!
echo  Task    : !CFG_MODULE!
echo  Branch  : !CFG_BRANCH!
echo  Files   : !CFG_FILES!
echo  Details : docs\team-assignments.md
echo  Project : %ROOT%
echo ======================================================================

if /i "!CFG_BRANCH!"=="!CFG_MAIN_BRANCH!" (
    echo [ERROR] The member branch must not be the main branch. Fix !CFG!.
    exit /b 1
)

REM ---------- 1. Git installed? ----------
git --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed or not on PATH. Install Git for Windows first.
    exit /b 1
)

REM ---------- 2. right folder? ----------
if not exist "%ROOT%\PROJECT_PLAN.md" (
    echo [ERROR] This does not look like the project folder: %ROOT%
    exit /b 1
)
git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo [ERROR] %ROOT% is not a Git repository. Clone the team repository with "git clone" instead of using a ZIP.
    exit /b 1
)

REM ---------- 3. right remote? ----------
if not defined CFG_REPO_URL (
    echo [ERROR] The team lead has not set REPO_URL in team-tools\team.cfg yet.
    exit /b 1
)
set "ORIGIN="
for /f "delims=" %%U in ('git remote get-url origin 2^>nul') do set "ORIGIN=%%U"
if not defined ORIGIN (
    echo [ERROR] This repository has no "origin" remote. Clone the team repository: git clone !CFG_REPO_URL!
    exit /b 1
)
set "A=!ORIGIN!"
set "B=!CFG_REPO_URL!"
if /i "!A:~-4!"==".git" set "A=!A:~0,-4!"
if /i "!B:~-4!"==".git" set "B=!B:~0,-4!"
if /i not "!A!"=="!B!" (
    echo [ERROR] Wrong remote.
    echo         origin is   : !ORIGIN!
    echo         expected    : !CFG_REPO_URL!
    exit /b 1
)
echo [OK] Remote origin: !ORIGIN!

REM ---------- 4 + 5. whose identity? ----------
set "GIT_NAME="
set "GIT_EMAIL="
for /f "delims=" %%N in ('git config user.name 2^>nul') do set "GIT_NAME=%%N"
for /f "delims=" %%E in ('git config user.email 2^>nul') do set "GIT_EMAIL=%%E"
if not defined GIT_NAME goto :noidentity
if not defined GIT_EMAIL goto :noidentity
echo [OK] Commits will be made as: !GIT_NAME! ^<!GIT_EMAIL!^>
echo      This MUST be your own name and the email of your own GitHub account.
echo      If it is not, stop now (Ctrl+C) and set it yourself:
echo        git config --global user.name  "Your Name"
echo        git config --global user.email "you@example.com"
choice /m "Is this your own identity"
if errorlevel 2 (
    echo Stopped. Set your own identity, then run this script again.
    exit /b 1
)

REM ---------- 6. fetch ----------
echo.
echo Fetching updates from GitHub ...
git fetch origin
if errorlevel 1 (
    echo [ERROR] git fetch failed. Check your internet connection and GitHub access.
    exit /b 1
)

REM ---------- 7. switch to the assigned branch ----------
set "CURRENT="
for /f "delims=" %%B in ('git branch --show-current') do set "CURRENT=%%B"
if /i not "!CURRENT!"=="!CFG_BRANCH!" (
    git status --porcelain > "%TMPF%"
    for %%S in ("%TMPF%") do set "DIRTY=%%~zS"
    if not "!DIRTY!"=="0" (
        echo [STOP] You are on branch "!CURRENT!" and have uncommitted changes:
        git status --short
        echo Commit or stash them on that branch first, then run this script again.
        del "%TMPF%" >nul 2>&1
        exit /b 1
    )
    git show-ref --verify --quiet "refs/heads/!CFG_BRANCH!"
    if not errorlevel 1 (
        git switch "!CFG_BRANCH!" || goto :gitfail
    ) else (
        git show-ref --verify --quiet "refs/remotes/origin/!CFG_BRANCH!"
        if not errorlevel 1 (
            git switch --track "origin/!CFG_BRANCH!" || goto :gitfail
        ) else (
            echo Branch !CFG_BRANCH! does not exist yet. It will be created from origin/!CFG_MAIN_BRANCH!.
            choice /m "Create it now"
            if errorlevel 2 exit /b 1
            git switch --no-track -c "!CFG_BRANCH!" "origin/!CFG_MAIN_BRANCH!" || goto :gitfail
        )
    )
)
echo [OK] On branch !CFG_BRANCH!

REM ---------- 8. what changed? ----------
echo.
echo ---------------- Changes in your working folder ----------------
git status --short
git status --porcelain > "%TMPF%"
for %%S in ("%TMPF%") do set "DIRTY=%%~zS"
if "!DIRTY!"=="0" (
    echo Nothing has changed. Make your changes, test them, then run this script again.
    del "%TMPF%" >nul 2>&1
    exit /b 0
)

REM ---------- 9. stage files one by one ----------
echo.
echo Type the path of ONE file to stage (as shown above), then Enter.
echo Leave empty and press Enter when you are done. Type ? to see the status again.
:stage_loop
set "FILE="
set /p "FILE=File to stage: "
if not defined FILE goto :stage_done
if "!FILE!"=="?" ( git status --short & goto :stage_loop )
if "!FILE!"=="." goto :stage_refuse_all
> "%TMPF%" (echo(!FILE!)
findstr /r /c:"[*?]" "%TMPF%" >nul && goto :stage_refuse_all
findstr /i /e /c:".env.example" "%TMPF%" >nul
if errorlevel 1 (
    findstr /i /c:".env" "%TMPF%" >nul
    if not errorlevel 1 (
        echo [REFUSED] .env files contain passwords and must never be committed.
        goto :stage_loop
    )
)
git add -- "!FILE!"
if errorlevel 1 (
    echo [ERROR] Could not stage "!FILE!". Check the path, e.g. backend/src/app.js
) else (
    echo   staged: !FILE!
)
goto :stage_loop
:stage_refuse_all
echo [REFUSED] Stage files one at a time so each one is reviewed. Wildcards and "." are not allowed.
goto :stage_loop
:stage_done

REM ---------- 10. stop if nothing staged; show the diff ----------
git diff --cached --quiet
if not errorlevel 1 (
    echo Nothing is staged. Nothing was committed.
    del "%TMPF%" >nul 2>&1
    exit /b 0
)
git diff --cached --name-only > "%TMPF%"
findstr /i /r /c:"\.env$" "%TMPF%" >nul
if not errorlevel 1 (
    echo [STOP] A .env file is staged. Remove it with:  git restore --staged ^<file^>
    exit /b 1
)
echo.
echo ---------------- Files that will be committed ----------------
git diff --cached --stat
echo.
choice /m "Show the full line-by-line changes"
if not errorlevel 2 git --no-pager diff --cached

REM ---------- 11. confirm + message ----------
echo.
choice /m "Commit these staged changes"
if errorlevel 2 (
    echo Not committed. Your changes are still staged; nothing was lost.
    exit /b 0
)
:message_loop
set "MSG="
set /p "MSG=Commit message (what and why, at least 10 characters): "
if defined MSG set "MSG=!MSG:"='!"
if not defined MSG goto :message_short
if "!MSG:~9,1!"=="" goto :message_short
goto :message_ok
:message_short
echo [ERROR] Please write a meaningful message of at least 10 characters.
goto :message_loop
:message_ok

REM ---------- 12. commit ----------
git commit -m "!MSG!"
if errorlevel 1 (
    echo [ERROR] git commit failed. Nothing was pushed. Read the message above.
    exit /b 1
)

REM ---------- 13. push (only the member branch, never force) ----------
for /f "delims=" %%B in ('git branch --show-current') do set "CURRENT=%%B"
if /i not "!CURRENT!"=="!CFG_BRANCH!" (
    echo [ERROR] Not on !CFG_BRANCH! any more. Push skipped.
    exit /b 1
)
echo.
choice /m "Push branch !CFG_BRANCH! to GitHub now"
if errorlevel 2 (
    echo Committed locally but not pushed. Run this script again later to push.
    exit /b 0
)
git push -u origin "!CFG_BRANCH!"
if errorlevel 1 (
    echo [ERROR] git push failed. Your commit is safe locally. If GitHub says your branch is behind,
    echo         run:  git pull --rebase origin !CFG_BRANCH!   then run this script again.
    exit /b 1
)

REM ---------- 14. result + next step ----------
echo.
echo [DONE] Pushed:
git log -1 --format="  %%h %%s  (%%an)"
echo.
echo Next step: open a Pull Request from !CFG_BRANCH! into !CFG_MAIN_BRANCH! on GitHub
echo (!CFG_REPO_URL!), describe what you changed and how you tested it,
echo and ask the integration lead to review it. Do not merge it yourself.
del "%TMPF%" >nul 2>&1
exit /b 0

:noidentity
echo [ERROR] Git does not know who you are. Set YOUR OWN name and GitHub email:
echo           git config --global user.name  "Your Name"
echo           git config --global user.email "you@example.com"
echo         This script never sets them for you.
exit /b 1

:gitfail
echo [ERROR] Could not switch to branch !CFG_BRANCH!. Read the Git message above.
exit /b 1
