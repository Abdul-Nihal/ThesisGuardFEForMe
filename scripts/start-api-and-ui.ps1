# Start the FastAPI backend then the UI so you only run one command.
# Usage: from UAEU_Document_Validation folder: .\scripts\start-api-and-ui.ps1
# Or: npm run start:all

$ProjectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$ApiPath = [System.IO.Path]::GetFullPath((Join-Path $ProjectRoot "..\ThesisGuardPython"))
$ApiEntry = Join-Path $ApiPath "api.py"

if (-not (Test-Path $ApiEntry)) {
    Write-Host "FastAPI backend not found at: $ApiPath" -ForegroundColor Red
    exit 1
}

Write-Host "Starting FastAPI backend in a new window..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$ApiPath'; Write-Host 'FastAPI backend - leave this window open' -ForegroundColor Green; python -m uvicorn api:app --host 127.0.0.1 --port 5201"
Start-Sleep -Seconds 5
Write-Host "Starting UI at http://localhost:8080 ..." -ForegroundColor Cyan
Set-Location $ProjectRoot
$SystemNpm = "C:\Program Files\nodejs\npm.cmd"
if (Test-Path $SystemNpm) {
    & $SystemNpm run dev
} else {
    npm run dev
}
