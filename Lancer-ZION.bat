@echo off
title ZION Audio Sanctuary — Serveur Local
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0frontend"
if not exist "dist\index.html" (
  echo Compilation initiale de ZION...
  call npm run build
)
echo Demarrage de ZION sur http://localhost:4173/ ...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:4173/"
call npm run preview -- --port 4173 --host 0.0.0.0 --strictPort
pause
