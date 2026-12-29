$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$bin = Join-Path $root 'database/node_modules/@embedded-postgres/windows-x64/native/bin'
$data = Join-Path $root 'database/pgdata'
if (!(Test-Path (Join-Path $bin 'pg_ctl.exe'))) {
    throw 'Run npm install in the database directory first.'
}
if (!(Test-Path (Join-Path $data 'PG_VERSION'))) {
    & (Join-Path $bin 'initdb.exe') -D $data -U postgres -E UTF8 --locale=C
    if ($LASTEXITCODE -ne 0) { throw 'Database initialization failed.' }
}
& (Join-Path $bin 'pg_ctl.exe') -D $data status
if ($LASTEXITCODE -ne 0) {
    & (Join-Path $bin 'pg_ctl.exe') -D $data -l (Join-Path $root 'database/postgres.log') -o '-p 15432' start
    if ($LASTEXITCODE -ne 0) { throw 'Database startup failed.' }
}
