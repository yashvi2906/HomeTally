@echo off
setlocal
for %%I in ("%~dp0..") do set "ROOT=%%~fI"
set "PG=%ROOT%\database\node_modules\@embedded-postgres\windows-x64\native\bin"
set "DATA=%ROOT%\database\pgdata"
if not exist "%DATA%\PG_VERSION" (
  echo Database is not initialized. See README.md for setup.
  exit /b 1
)
"%PG%\pg_ctl.exe" -D "%DATA%" status >nul 2>&1
if errorlevel 1 (
  "%PG%\pg_ctl.exe" -D "%DATA%" -l "%ROOT%\database\postgres.log" -o "-p 15432" start
  if errorlevel 1 exit /b 1
)
set "DATABASE_URL=postgresql+psycopg://postgres@127.0.0.1:15432/hometally"
start "HomeTally API" /D "%ROOT%\backend" "%ROOT%\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
start "HomeTally Web" /D "%ROOT%\frontend" node.exe node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort
echo HomeTally is starting at http://127.0.0.1:5173/
