$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
if (!(Test-Path '.venv/Scripts/python.exe')) {
    python -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Virtual environment creation failed.' }
}
& ./.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
if ($LASTEXITCODE -ne 0) { throw 'Python installation failed.' }
# npm ci deletes node_modules first, which would half remove the programs of a running database.
if (!(Test-Path 'database/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe')) {
    Push-Location database
    try { npm ci; if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL installation failed.' } } finally { Pop-Location }
}
Push-Location frontend
try { npm ci; if ($LASTEXITCODE -ne 0) { throw 'Frontend installation failed.' } } finally { Pop-Location }
& ./scripts/start-db.ps1
& ./.venv/Scripts/python.exe database/create_database.py
if ($LASTEXITCODE -ne 0) { throw 'Database creation failed.' }
$env:DATABASE_URL = 'postgresql+psycopg://postgres@127.0.0.1:15432/hometally'
Push-Location backend
try { & ../.venv/Scripts/alembic.exe upgrade head; if ($LASTEXITCODE -ne 0) { throw 'Migration failed.' } } finally { Pop-Location }
