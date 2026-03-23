# PowerShell script to run Windows containers
# Run this script from the project root directory

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Starting Windows Containers" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Docker is running
Write-Host "Checking Docker..." -ForegroundColor Yellow
$dockerRunning = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker is not running!" -ForegroundColor Red
    exit 1
}

# Verify Windows container mode
$dockerVersion = docker version --format '{{.Server.Os}}'
if ($dockerVersion -ne "windows") {
    Write-Host "WARNING: Docker is not in Windows container mode!" -ForegroundColor Yellow
    Write-Host "Switching to Windows containers..." -ForegroundColor Yellow
    & $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon
    Start-Sleep -Seconds 3
}

Write-Host "Docker is ready (Windows containers)" -ForegroundColor Green
Write-Host ""

# Check if images exist
Write-Host "Checking for images..." -ForegroundColor Yellow
$backendImage = docker images tata-backend-windows:latest --format "{{.Repository}}:{{.Tag}}"
$frontendImage = docker images tata-frontend-windows:latest --format "{{.Repository}}:{{.Tag}}"

if ([string]::IsNullOrWhiteSpace($backendImage)) {
    Write-Host "ERROR: Backend image not found!" -ForegroundColor Red
    Write-Host "Please build the images first using: .\build-windows-containers.ps1" -ForegroundColor Yellow
    exit 1
}

if ([string]::IsNullOrWhiteSpace($frontendImage)) {
    Write-Host "ERROR: Frontend image not found!" -ForegroundColor Red
    Write-Host "Please build the images first using: .\build-windows-containers.ps1" -ForegroundColor Yellow
    exit 1
}

Write-Host "Images found!" -ForegroundColor Green
Write-Host ""

# Stop existing containers if running
Write-Host "Stopping existing containers (if any)..." -ForegroundColor Yellow
docker stop tata-backend-windows tata-frontend-windows 2>$null
docker rm tata-backend-windows tata-frontend-windows 2>$null

# Start using docker-compose
Write-Host "Starting containers with docker-compose..." -ForegroundColor Cyan
docker-compose -f docker-compose.windows.yml up -d

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Containers Started Successfully!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Services available at:" -ForegroundColor Yellow
    Write-Host "  Backend:  http://172.18.7.24:8989" -ForegroundColor White
    Write-Host "  Frontend: http://localhost:3001" -ForegroundColor White
    Write-Host ""
    Write-Host "To view logs:" -ForegroundColor Yellow
    Write-Host "  docker logs -f tata-backend-windows" -ForegroundColor White
    Write-Host "  docker logs -f tata-frontend-windows" -ForegroundColor White
    Write-Host ""
    Write-Host "To stop containers:" -ForegroundColor Yellow
    Write-Host "  docker-compose -f docker-compose.windows.yml down" -ForegroundColor White
    Write-Host ""
} else {
    Write-Host "ERROR: Failed to start containers!" -ForegroundColor Red
    exit 1
}

