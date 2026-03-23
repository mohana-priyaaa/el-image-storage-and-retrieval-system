# ONE-COMMAND BUILD AND RUN SCRIPT
# This will build and run your backend container

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "TATA Power - Building Windows Container" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check Docker
Write-Host "[1/4] Checking Docker..." -ForegroundColor Yellow
$dockerVersion = docker version --format '{{.Server.Os}}' 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker is not running!" -ForegroundColor Red
    exit 1
}

if ($dockerVersion -ne "windows") {
    Write-Host "Switching to Windows containers..." -ForegroundColor Yellow
    & $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon
    Start-Sleep -Seconds 3
}

Write-Host "✓ Docker ready" -ForegroundColor Green
Write-Host ""

# Check ODBC files (optional)
Write-Host "[2/4] Checking ODBC files (optional)..." -ForegroundColor Yellow
$odbcDir = "backend\odbc"
$hasOdbc = (Test-Path "$odbcDir\msodbcsql18.msi") -and (Test-Path "$odbcDir\vc_redist.x64.exe")
if ($hasOdbc) {
    Write-Host "✓ ODBC files found" -ForegroundColor Green
} else {
    Write-Host "⚠ ODBC files not found (optional - will skip ODBC installation)" -ForegroundColor Yellow
    Write-Host "  Run 'backend\download-odbc.ps1' to download them" -ForegroundColor Gray
}
Write-Host ""

# Build
Write-Host "[3/4] Building backend image..." -ForegroundColor Cyan
Write-Host "This will take 10-15 minutes on first build..." -ForegroundColor Yellow
Write-Host ""

docker compose -f docker-compose.windows.yml build backend

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "BUILD FAILED!" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "Check the error messages above." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "✓ Build successful!" -ForegroundColor Green
Write-Host ""

# Run
Write-Host "[4/4] Starting backend container..." -ForegroundColor Cyan
docker compose -f docker-compose.windows.yml up -d backend

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "SUCCESS! Backend is Running!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Access your application:" -ForegroundColor Yellow
    Write-Host "  📖 API Docs:  http://172.18.7.24:8989/docs" -ForegroundColor White
    Write-Host "  🔗 API Base:  http://172.18.7.24:8989" -ForegroundColor White
    Write-Host ""
    Write-Host "Useful commands:" -ForegroundColor Yellow
    Write-Host "  View logs:  docker logs -f tata-backend-windows" -ForegroundColor White
    Write-Host "  Stop:       docker compose -f docker-compose.windows.yml down" -ForegroundColor White
    Write-Host ""
    
    # Show logs
    Write-Host "Showing container logs (Ctrl+C to exit):" -ForegroundColor Cyan
    docker logs -f tata-backend-windows
} else {
    Write-Host "ERROR: Failed to start container!" -ForegroundColor Red
    exit 1
}

