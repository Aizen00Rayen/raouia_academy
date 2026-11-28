@echo off
echo ==================================================
echo Starting Raouia Academy (local development)
echo ==================================================

echo [1/2] Starting Backend Server...
start "Raouia Academy - Backend" cmd /k "cd backend && call venv\Scripts\activate && python manage.py runserver"

echo [2/2] Starting Frontend Server...
start "Raouia Academy - Frontend" cmd /k "cd frontend && npm run dev"

echo Done! Both servers are starting up in separate windows.
