$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$bin = Join-Path $root 'database/node_modules/@embedded-postgres/windows-x64/native/bin'
& (Join-Path $bin 'pg_ctl.exe') -D (Join-Path $root 'database/pgdata') stop
if ($LASTEXITCODE -ne 0) { throw 'Database shutdown failed.' }
