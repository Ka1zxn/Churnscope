$ErrorActionPreference = "Stop"
Set-Location "$PSScriptRoot/.."
uv sync --locked --python 3.12 --extra analysis
if ($LASTEXITCODE) {throw "uv sync failed"}
npm.cmd ci --prefix frontend --no-audit --no-fund
if ($LASTEXITCODE) {throw "npm ci failed"}
