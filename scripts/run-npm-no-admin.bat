@echo off
REM Use Node installed inside the application folder (no admin).
REM Run from project root: scripts\run-npm-no-admin.bat install   or   scripts\run-npm-no-admin.bat run dev

set "PROJECT_ROOT=%~dp0.."
set "NODE_ROOT=%PROJECT_ROOT%\.node"
set "NODE_BIN=%NODE_ROOT%\node-v22.15.0-win-x64"
if not exist "%NODE_BIN%\node.exe" (
    for /d %%D in ("%NODE_ROOT%\node-*-win-x64") do set "NODE_BIN=%%~fD" & goto :found
)
:found
if not exist "%NODE_BIN%\node.exe" (
    echo Node not found. Run: scripts\install-node-user.ps1
    exit /b 1
)

set "PATH=%NODE_BIN%;%SystemRoot%\System32;%SystemRoot%"
set "NPM_CONFIG_PREFIX=%PROJECT_ROOT%\.node\npm-prefix"
set "NPM_CONFIG_CACHE=%PROJECT_ROOT%\.node\npm-cache"
set "NODE_OPTIONS="

"%NODE_BIN%\npm.cmd" %*
