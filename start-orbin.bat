@echo off
setlocal EnableExtensions
REM ============================================================================
REM  Orbin AI - ARRANQUE OFICIAL (unico camino soportado desde 2026-12-21)
REM    Doble clic: instala dependencias si faltan, levanta la API (3003) bajo
REM    supervisor (se relanza sola si muere) y el cliente Vite (5174), espera a
REM    que ambos respondan y abre el navegador.
REM    No depende de nodemon.  Log de caidas: logs\api-supervisor.log
REM  Uso:  start-orbin.bat            API + cliente
REM        start-orbin.bat --api-only solo API supervisada
REM  ARRANCAR.bat y START_BACKEND_ONLY.bat solo delegan aqui.
REM ============================================================================
title Orbin AI - Arranque
cd /d "%~dp0"

set "API_PORT=3003"
set "APP_PORT=5174"
set "API_ONLY=0"
if /i "%~1"=="--api-only" set "API_ONLY=1"

echo.
echo ============================================================
echo   Orbin AI - Arranque oficial
echo   API : http://localhost:%API_PORT%   (supervisada)
if "%API_ONLY%"=="0" echo   App : http://localhost:%APP_PORT%
echo ============================================================
echo.

REM --- 1. Node instalado -------------------------------------------------------
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado o no esta en el PATH.
  echo         Instala Node 20 o superior desde https://nodejs.org y vuelve a abrir.
  pause
  exit /b 1
)

REM --- 2. Configuracion del server --------------------------------------------
if not exist "server\.env" (
  echo [ERROR] Falta server\.env  ^(copia server\.env.example y completa las llaves^).
  pause
  exit /b 1
)
findstr /r /i /c:"^NODE_ENV *= *production" "server\.env" >nul 2>&1
if not errorlevel 1 (
  echo [AVISO] server\.env tiene NODE_ENV=production. En local esto desactiva el modo
  echo         demo/dev ^(token dev, rutas de QA^). No se cambia solo: consultalo con Jess.
  echo.
)

REM --- 3. Dependencias (solo si faltan) ----------------------------------------
if not exist "server\node_modules\express" (
  echo [setup] Instalando dependencias del server...
  call npm install --prefix server --no-audit --no-fund
  if errorlevel 1 ( echo [ERROR] npm install del server fallo. & pause & exit /b 1 )
)
if "%API_ONLY%"=="0" if not exist "client\node_modules\vite" (
  echo [setup] Instalando dependencias del cliente...
  call npm install --prefix client --no-audit --no-fund
  if errorlevel 1 ( echo [ERROR] npm install del cliente fallo. & pause & exit /b 1 )
)

REM --- 4. Puertos ocupados (Orbin ya abierto / instancia vieja) -----------------
REM  QA Windows 2026-12-21: un segundo doble clic dejaba Vite fallando por strictPort
REM  y un supervisor nuevo reintentando sin fin. Ahora se detecta y se explica.
set "API_BUSY=0"
set "SKIP_API=0"
set "SKIP_APP=0"
set "APP_BUSY=0"
netstat -ano | findstr /r /c:":%API_PORT% .*LISTENING" >nul 2>&1
if not errorlevel 1 set "API_BUSY=1"
netstat -ano | findstr /r /c:":%APP_PORT% .*LISTENING" >nul 2>&1
if not errorlevel 1 set "APP_BUSY=1"
if "%API_ONLY%"=="1" set "APP_BUSY=0"
if "%API_BUSY%%APP_BUSY%"=="00" goto ports_ok
REM  Solo una pieza en pie (QA 2026-12-21: API viva + cliente caido dejaba la app sin
REM  arrancar): se arranca SOLO lo que falta, sin tocar lo que ya funciona.
if "%API_ONLY%"=="1" goto both_busy
if "%API_BUSY%%APP_BUSY%"=="10" (
  echo [INFO] La API ya esta corriendo en :%API_PORT%. Arranco solo el cliente.
  echo.
  set "SKIP_API=1"
  goto ports_ok
)
if "%API_BUSY%%APP_BUSY%"=="01" (
  echo [INFO] El cliente ya esta corriendo en :%APP_PORT%. Arranco solo la API.
  echo.
  set "SKIP_APP=1"
  goto ports_ok
)
:both_busy
echo ============================================================
echo   ORBIN YA ESTA ABIERTO ^(o quedo una ventana vieja^)
if "%API_BUSY%"=="1" echo   - El puerto %API_PORT% ^(API^) ya esta en uso.
if "%APP_BUSY%"=="1" echo   - El puerto %APP_PORT% ^(app^) ya esta en uso.
echo.
echo   Si Orbin ya funciona: usa la app en http://localhost:%APP_PORT%
echo   Si queres reiniciarlo: cierra las ventanas "Orbin API" y "Orbin CLIENT"
echo   ^(o reinicia la PC^) y vuelve a abrir start-orbin.bat.
echo ============================================================
if "%APP_BUSY%"=="1" start "" "http://localhost:%APP_PORT%"
pause
exit /b 2
:ports_ok

REM --- 5. API supervisada -------------------------------------------------------
if "%SKIP_API%"=="0" start "Orbin API (supervisada) - no cerrar" cmd /k "cd /d "%~dp0" && node scripts\supervise-api.cjs"

REM --- 6. Cliente --------------------------------------------------------------
if "%API_ONLY%"=="0" if "%SKIP_APP%"=="0" (
  start "Orbin CLIENT - no cerrar" cmd /k "cd /d "%~dp0client" && npm run dev"
)

REM --- 7. Esperar a que respondan (max ~60 s) ----------------------------------
echo Esperando la API en :%API_PORT% ...
set /a TRIES=0
:wait_api
set /a TRIES+=1
curl -s -f -o nul "http://127.0.0.1:%API_PORT%/api/health?live=1" >nul 2>&1
if not errorlevel 1 goto api_ok
if %TRIES% GEQ 60 goto api_fail
timeout /t 1 /nobreak >nul
goto wait_api
:api_fail
echo [ERROR] La API no respondio en 60 s. Revisa la ventana "Orbin API" y logs\api-supervisor.log
pause
exit /b 1
:api_ok
echo   API OK.

if "%API_ONLY%"=="1" goto done

echo Esperando el cliente en :%APP_PORT% ...
set /a TRIES=0
:wait_app
set /a TRIES+=1
curl -s -o nul "http://localhost:%APP_PORT%/" >nul 2>&1
if not errorlevel 1 goto app_ok
if %TRIES% GEQ 60 goto app_fail
timeout /t 1 /nobreak >nul
goto wait_app
:app_fail
echo [ERROR] El cliente no respondio en 60 s. Revisa la ventana "Orbin CLIENT".
pause
exit /b 1
:app_ok
echo   Cliente OK.
start "" "http://localhost:%APP_PORT%"

:done
echo.
echo Listo. Deja abiertas las ventanas "Orbin API" y "Orbin CLIENT".
echo Si la API se cae, el supervisor la relanza y lo anota en logs\api-supervisor.log
timeout /t 8 >nul
endlocal
exit /b 0
