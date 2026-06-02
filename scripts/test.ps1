param([switch]$Browser)
$ErrorActionPreference = "Stop"
Set-Location "$PSScriptRoot/.."
$env:OMP_NUM_THREADS = "1"
$env:OPENBLAS_NUM_THREADS = "1"
& .venv/Scripts/python.exe -m ruff check src backend tests
if ($LASTEXITCODE) {throw "Lint failed"}
& .venv/Scripts/python.exe -m ruff format --check src backend tests
if ($LASTEXITCODE) {throw "Formatting failed"}
& .venv/Scripts/python.exe -m mypy src backend
if ($LASTEXITCODE) {throw "Type check failed"}
& .venv/Scripts/python.exe -m pytest -q --cov=churnscope --cov=backend
if ($LASTEXITCODE) {throw "Tests failed"}
$tasks = @("lint","build")
if ($Browser) {$tasks += "test"}
foreach ($task in $tasks) {
    npm.cmd run $task --prefix frontend
    if ($LASTEXITCODE) {throw "$task failed"}
}
