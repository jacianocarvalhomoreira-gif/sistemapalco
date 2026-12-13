@echo off
title Sistema Palco - Gerando instalador para Windows
cd /d "%~dp0"

echo ==========================================================
echo   SISTEMA PALCO - GERANDO O INSTALADOR PARA WINDOWS
echo ==========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo O programa Node.js nao esta instalado neste computador.
    echo.
    echo Vou abrir o site para voce baixar. Instale a versao "LTS",
    echo reinicie o computador e de dois cliques neste arquivo de novo.
    echo.
    start https://nodejs.org/pt-br/download
    pause
    exit /b 1
)

echo [1/2] Baixando os componentes (so demora na primeira vez)...
call npm install
if errorlevel 1 goto erro

echo.
echo Preparando as ferramentas do Windows...
set "CACHEWCS=%LOCALAPPDATA%\electron-builder\Cache\winCodeSign"
set "PASTAWCS=%CACHEWCS%\winCodeSign-2.6.0"
if not exist "%PASTAWCS%\rcedit-x64.exe" (
    if not exist "%CACHEWCS%" mkdir "%CACHEWCS%"
    curl -L --fail -o "%CACHEWCS%\winCodeSign-2.6.0.7z" https://github.com/electron-userland/electron-builder-binaries/releases/download/winCodeSign-2.6.0/winCodeSign-2.6.0.7z
    if errorlevel 1 goto erro
    "%~dp0node_modules\7zip-bin\win\x64\7za.exe" x -y -bd "%CACHEWCS%\winCodeSign-2.6.0.7z" "-o%PASTAWCS%" -xr!darwin >nul
    del /q "%CACHEWCS%\winCodeSign-2.6.0.7z" >nul 2>nul
)
if not exist "%PASTAWCS%\rcedit-x64.exe" goto erro

echo.
echo [2/2] Montando o instalador...
call npm run dist:win
if errorlevel 1 goto erro

echo.
echo ==========================================================
echo   PRONTO! O instalador esta na pasta "instaladores".
echo ==========================================================
start "" "%~dp0instaladores"
pause
exit /b 0

:erro
echo.
echo Deu erro. Verifique a internet e tente de novo.
pause
exit /b 1
