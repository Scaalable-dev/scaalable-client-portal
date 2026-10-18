@echo off
setlocal
cd /d "%~dp0"
echo Starting Client Portal backend and PostgreSQL...
docker compose -f backend\docker-compose.yml up --build -d
if errorlevel 1 (
  echo Backend startup failed. Check Docker Desktop and the error above.
  pause
  exit /b 1
)
echo.
echo Starting frontend in a new terminal. First run may take a while for npm install.
start "Client Portal Frontend" cmd /k "cd /d "%~dp0frontend" && npm install && npm run dev"
echo Backend started. Wait for the frontend terminal to show its local URL.
pause
