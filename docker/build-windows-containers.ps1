# PowerShell script to build Windows container images
# Run this script from the project root directory

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Building Windows Container Images" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if Docker is running
Write-Host "Checking Docker..." -ForegroundColor Yellow
$dockerRunning = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker is not running or not in Windows container mode!" -ForegroundColor Red
    Write-Host "Please ensure Docker Desktop is running and switched to Windows containers." -ForegroundColor Red
    Write-Host "To switch: Right-click Docker icon > Switch to Windows containers" -ForegroundColor Yellow
    exit 1
}

# Verify Windows container mode
$dockerVersion = docker version --format '{{.Server.Os}}'
if ($dockerVersion -ne "windows") {
    Write-Host "WARNING: Docker is not in Windows container mode!" -ForegroundColor Yellow
    Write-Host "Current mode: $dockerVersion" -ForegroundColor Yellow
    Write-Host "Switching to Windows containers..." -ForegroundColor Yellow
    & $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon
    Start-Sleep -Seconds 3
}

Write-Host "Docker is ready (Windows containers)" -ForegroundColor Green
Write-Host ""

# Build Backend
Write-Host "Building Backend Image..." -ForegroundColor Cyan
Set-Location -Path "$PSScriptRoot\backend"
docker build -f Dockerfile.windows -t tata-backend-windows:latest .
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Backend build failed!" -ForegroundColor Red
    Set-Location -Path $PSScriptRoot
    exit 1
}
Write-Host "Backend image built successfully!" -ForegroundColor Green
Write-Host ""

# Build Frontend
Write-Host "Building Frontend Image..." -ForegroundColor Cyan
Set-Location -Path "$PSScriptRoot\frontend2"
$backendUrl = Read-Host "Enter backend URL (default: http://172.18.7.24:8989)"
if ([string]::IsNullOrWhiteSpace($backendUrl)) {
    $backendUrl = "http://172.18.7.24:8989"
}
docker build -f Dockerfile.windows -t tata-frontend-windows:latest --build-arg VITE_BACKEND_URL=$backendUrl .
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Frontend build failed!" -ForegroundColor Red
    Set-Location -Path $PSScriptRoot
    exit 1
}
Write-Host "Frontend image built successfully!" -ForegroundColor Green
Write-Host ""

# Return to root
Set-Location -Path $PSScriptRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Build Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Images created:" -ForegroundColor Yellow
Write-Host "  - tata-backend-windows:latest" -ForegroundColor White
Write-Host "  - tata-frontend-windows:latest" -ForegroundColor White
Write-Host ""
Write-Host "To run the containers, use:" -ForegroundColor Yellow
Write-Host "  docker-compose -f docker-compose.windows.yml up -d" -ForegroundColor White
Write-Host ""

