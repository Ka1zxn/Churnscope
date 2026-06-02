$ErrorActionPreference = "Stop"
Set-Location "$PSScriptRoot/.."
$env:OMP_NUM_THREADS = "1"
$env:OPENBLAS_NUM_THREADS = "1"
$env:MLFLOW_ENABLE_TELEMETRY = "false"
foreach ($module in "data","analysis","train") {
    $options = @()
    if ($module -eq "train") {$options += "--track"}
    & .venv/Scripts/python.exe -m "churnscope.$module" @options
    if ($LASTEXITCODE) {throw "$module failed"}
}
