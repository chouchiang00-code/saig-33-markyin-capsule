@echo off
setlocal EnableExtensions DisableDelayedExpansion
title SAIG 33 - Mark
chcp 65001 >nul
pushd "%~dp0"
if errorlevel 1 goto badpath
echo.
echo   SAIG 33  -  Mark
echo   %~dp0
echo.
if not exist "open.mjs" goto unzip
if not exist "server.mjs" goto unzip
if not exist "web\app.mjs" goto unzip
set "RUNTIME="
if exist "%ProgramFiles%\nodejs\node.exe" set "RUNTIME=%ProgramFiles%\nodejs\node.exe"
if defined RUNTIME goto startapp
if exist "%ProgramW6432%\nodejs\node.exe" set "RUNTIME=%ProgramW6432%\nodejs\node.exe"
if defined RUNTIME goto startapp
if exist "%LocalAppData%\Programs\nodejs\node.exe" set "RUNTIME=%LocalAppData%\Programs\nodejs\node.exe"
if defined RUNTIME goto startapp
for %%P in (node.exe) do set "RUNTIME=%%~$PATH:P"
if not defined RUNTIME goto missing
:startapp
"%RUNTIME%" "%~dp0open.mjs" --batch %*
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" goto failed
popd
exit /b 0
:badpath
echo Cannot open this folder. Extract the entire ZIP to a local folder.
goto failed
:unzip
echo 请先完整解压 ZIP，再从解压后的文件夹双击启动程序。
echo Please extract all files from the ZIP before starting.
goto failed
:missing
echo 需要 Node.js 20.10 或更高版本。请确认 Node.js 已安装。
echo Node.js 20.10 or later is required.
:failed
echo.
echo 启动遇到问题，请保留上方信息。
if not "%MARK_NO_OPEN%"=="1" pause
exit /b 1
