# Build and Run Windows Containers
# Run this script from the Tata2 directory

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "TATA Power - Windows Container Build" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check Docker
Write-Host "Checking Docker..." -ForegroundColor Yellow
$dockerVersion = docker version --format '{{.Server.Os}}' 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker is not running!" -ForegroundColor Red
    Write-Host "Please start Docker Desktop and try again." -ForegroundColor Yellow
    exit 1
}

if ($dockerVersion -ne "windows") {
    Write-Host "WARNING: Docker is in $dockerVersion mode" -ForegroundColor Yellow
    Write-Host "Switching to Windows containers..." -ForegroundColor Yellow
    & $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon
    Start-Sleep -Seconds 3
}

Write-Host "Docker is ready (Windows containers)" -ForegroundColor Green
Write-Host ""

# Build backend
Write-Host "Building backend image..." -ForegroundColor Cyan
Write-Host "This will take 10-15 minutes on first build..." -ForegroundColor Yellow
docker compose -f docker-compose.windows.yml build backend

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Build Successful!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    
    # Ask if user wants to run
    $runNow = Read-Host "Do you want to start the backend container now? (Y/n)"
    if ($runNow -eq "" -or $runNow -eq "Y" -or $runNow -eq "y") {
        Write-Host ""
        Write-Host "Starting backend container..." -ForegroundColor Cyan
        docker compose -f docker-compose.windows.yml up -d backend
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host ""
            Write-Host "========================================" -ForegroundColor Cyan
            Write-Host "Backend is Running!" -ForegroundColor Green
            Write-Host "========================================" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "Access your application at:" -ForegroundColor Yellow
            Write-Host "  API Docs: http://172.18.7.24:8989/docs" -ForegroundColor White
            Write-Host "  API Base: http://172.18.7.24:8989" -ForegroundColor White
            Write-Host ""
            Write-Host "Useful commands:" -ForegroundColor Yellow
            Write-Host "  View logs:  docker logs -f tata-backend-windows" -ForegroundColor White
            Write-Host "  Stop:       docker compose -f docker-compose.windows.yml down" -ForegroundColor White
            Write-Host ""
        } else {
            Write-Host "ERROR: Failed to start container!" -ForegroundColor Red
        }
    }
} else {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "Build Failed!" -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please check the error messages above." -ForegroundColor Yellow
    exit 1
}

