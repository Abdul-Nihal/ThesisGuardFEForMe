# Run npm using Node installed inside the application folder (no admin).
# Usage: .\scripts\run-with-user-node.ps1 [command]
# Example: .\scripts\run-with-user-node.ps1 "npm install"
# Example: .\scripts\run-with-user-node.ps1 "npm run dev"

$ProjectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$NodeRoot = Join-Path $ProjectRoot ".node"
$NodeBin = $null
if (Test-Path $NodeRoot) {
    $dir = Get-ChildItem -Path $NodeRoot -Directory -Filter "node-*-win-x64" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($dir) { $NodeBin = $dir.FullName }
}
if (-not $NodeBin) { $NodeBin = Join-Path $NodeRoot "node-v22.15.0-win-x64" }
$NodeBin = [System.IO.Path]::GetFullPath($NodeBin)
$NodeExe = Join-Path $NodeBin "node.exe"
$NpmCmd = Join-Path $NodeBin "npm.cmd"

if (-not (Test-Path $NodeExe)) {
    Write-Host "Node not found at: $NodeBin" -ForegroundColor Red
    Write-Host "Run first: .\scripts\install-node-user.ps1" -ForegroundColor Yellow
    exit 1
}

# Use only this Node; npm prefix/cache inside application folder
$env:Path = "$NodeBin;$env:SystemRoot\System32;$env:SystemRoot"
$env:NPM_CONFIG_PREFIX = Join-Path $ProjectRoot ".node\npm-prefix"
$env:NPM_CONFIG_CACHE = Join-Path $ProjectRoot ".node\npm-cache"
$env:NODE_OPTIONS = ""

$cmd = $args -join " "
if ($cmd) {
    if ($cmd -match "^\s*npm\s+(.*)$") {
        $npmArgs = ($Matches[1] -split "\s+") -ne ""
        & $NpmCmd @npmArgs
    } else {
        $nodeArgs = $cmd -split "\s+"
        & $NodeExe @nodeArgs
    }
} else {
    Write-Host "Node (app-local): $NodeExe" -ForegroundColor Cyan
    Write-Host "Run: .\scripts\run-with-user-node.ps1 'npm install'" -ForegroundColor Green
    Write-Host "Then: .\scripts\run-with-user-node.ps1 'npm run dev'" -ForegroundColor Green
}
