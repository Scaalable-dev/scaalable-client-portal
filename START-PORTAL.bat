@echo off
setlocal
cd /d "%~dp0"
echo Starting Client Portal full stack (PostgreSQL, Backend API, and Frontend)...
docker compose up --build -d
if errorlevel 1 (
  echo Startup failed. Check that Docker Desktop is running.
  pause
  exit /b 1
)
echo.
echo =======================================================
echo Client Portal services are running:
echo - Frontend:   http://localhost:5173 (or http://localhost:3000)
echo - Backend:    http://localhost:8080/api
echo - PostgreSQL: localhost:5432
echo =======================================================
pause
