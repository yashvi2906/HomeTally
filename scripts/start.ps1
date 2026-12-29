$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
& ./scripts/start-db.ps1
$env:DATABASE_URL = 'postgresql+psycopg://postgres@127.0.0.1:55432/hometally'
$backend = Start-Process -FilePath (Join-Path $root '.venv/Scripts/python.exe') -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8000' -WorkingDirectory (Join-Path $root 'backend') -PassThru
try {
    Set-Location (Join-Path $root 'frontend')
    npm run dev
} finally {
    if (!$backend.HasExited) { Stop-Process -Id $backend.Id }
}
