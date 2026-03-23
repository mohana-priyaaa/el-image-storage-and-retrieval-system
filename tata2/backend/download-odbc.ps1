# Download ODBC Driver 18 and VC++ Redistributable for offline installation
# Run this script on your HOST machine (not in container)

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Downloading ODBC Driver Offline Installers" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$odbcDir = Join-Path $PSScriptRoot "odbc"

# Create odbc directory if it doesn't exist
if (-not (Test-Path $odbcDir)) {
    New-Item -ItemType Directory -Force -Path $odbcDir | Out-Null
    Write-Host "Created directory: $odbcDir" -ForegroundColor Green
}

# Download VC++ Redistributable
Write-Host "Downloading VC++ Redistributable..." -ForegroundColor Yellow
$vcRedistUrl = "https://aka.ms/vs/17/release/vc_redist.x64.exe"
$vcRedistPath = Join-Path $odbcDir "vc_redist.x64.exe"

try {
    Invoke-WebRequest -Uri $vcRedistUrl -OutFile $vcRedistPath -UseBasicParsing
    Write-Host "✓ VC++ Redistributable downloaded: $vcRedistPath" -ForegroundColor Green
} catch {
    Write-Host "✗ Failed to download VC++ Redistributable: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "You can download it manually from: $vcRedistUrl" -ForegroundColor Yellow
}

# Download ODBC Driver 18
Write-Host ""
Write-Host "Downloading ODBC Driver 18 for SQL Server..." -ForegroundColor Yellow
$odbcUrl = "https://go.microsoft.com/fwlink/?linkid=2249004"
$odbcPath = Join-Path $odbcDir "msodbcsql18.msi"

try {
    # Follow redirects
    $response = Invoke-WebRequest -Uri $odbcUrl -MaximumRedirection 5 -UseBasicParsing
    $actualUrl = $response.BaseResponse.ResponseUri.AbsoluteUri
    
    Write-Host "Following redirect to: $actualUrl" -ForegroundColor Gray
    Invoke-WebRequest -Uri $actualUrl -OutFile $odbcPath -UseBasicParsing
    Write-Host "✓ ODBC Driver 18 downloaded: $odbcPath" -ForegroundColor Green
} catch {
    Write-Host "✗ Failed to download ODBC Driver: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "You can download it manually from: $odbcUrl" -ForegroundColor Yellow
    Write-Host "Or visit: https://aka.ms/downloadmsodbcsql" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Download Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Files should be in: $odbcDir" -ForegroundColor Yellow
Write-Host ""
Write-Host "Verify files exist:" -ForegroundColor Yellow
if (Test-Path $vcRedistPath) {
    Write-Host "  ✓ vc_redist.x64.exe" -ForegroundColor Green
} else {
    Write-Host "  ✗ vc_redist.x64.exe (MISSING)" -ForegroundColor Red
}

if (Test-Path $odbcPath) {
    Write-Host "  ✓ msodbcsql18.msi" -ForegroundColor Green
} else {
    Write-Host "  ✗ msodbcsql18.msi (MISSING)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Once both files are present, you can build the Docker image." -ForegroundColor Cyan

