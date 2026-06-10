# Install Node.js inside the application folder (no admin, no user PATH).
# Usage: .\scripts\install-node-user.ps1

$NodeVersion = "v22.15.0"
$ZipName = "node-$NodeVersion-win-x64.zip"
$DownloadUrl = "https://nodejs.org/dist/$NodeVersion/$ZipName"

# Install inside application folder (local drive only)
$ProjectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$NodeRoot = Join-Path $ProjectRoot ".node"
$ZipPath = Join-Path $NodeRoot $ZipName

if (-not (Test-Path $NodeRoot)) {
    New-Item -ItemType Directory -Path $NodeRoot -Force | Out-Null
}

Write-Host "Downloading Node.js $NodeVersion (Windows x64) into application folder..." -ForegroundColor Cyan
try {
    Invoke-WebRequest -Uri $DownloadUrl -OutFile $ZipPath -UseBasicParsing
} catch {
    Write-Host "Download failed. Get the zip manually from: $DownloadUrl" -ForegroundColor Yellow
    Write-Host "Extract it to: $NodeRoot" -ForegroundColor Yellow
    exit 1
}

Write-Host "Extracting..." -ForegroundColor Cyan
$ExtractFolder = Join-Path $NodeRoot ("node-" + $NodeVersion + "-win-x64")
if (Test-Path $ExtractFolder) {
    Remove-Item $ExtractFolder -Recurse -Force
}
Expand-Archive -Path $ZipPath -DestinationPath $NodeRoot -Force
Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue

$NodeBin = $ExtractFolder
if (-not (Test-Path (Join-Path $NodeBin "node.exe"))) {
    Write-Host "Unexpected zip layout. Check: $NodeRoot" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Done. Node is installed at: $NodeBin" -ForegroundColor Green
Write-Host "Run: .\scripts\run-with-user-node.ps1 'npm install'" -ForegroundColor Green
Write-Host "Then: .\scripts\run-with-user-node.ps1 'npm run dev'" -ForegroundColor Green
Write-Host "(No admin, no PATH change - everything is inside the application folder.)" -ForegroundColor Cyan
