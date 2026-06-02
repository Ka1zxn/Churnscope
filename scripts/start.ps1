param([ValidateSet("api","web")][string]$Service = "api")
$ErrorActionPreference = "Stop"
Set-Location "$PSScriptRoot/.."
if ($Service -eq "web") {
    npm.cmd run dev --prefix frontend
} else {
    $env:OMP_NUM_THREADS = "1"
    $env:OPENBLAS_NUM_THREADS = "1"
    $port = if ($env:API_PORT) {$env:API_PORT} else {"8001"}
    & .venv/Scripts/python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port $port --no-access-log
}
if ($LASTEXITCODE) {throw "Could not start $Service"}
