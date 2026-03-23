# Build Frontend Container Script
# This script builds the frontend Docker container

$backendUrl = "http://172.18.7.24:8989"

Write-Host "Building frontend container..." -ForegroundColor Green

# Option 1: Using docker-compose (recommended)
Write-Host "`nOption 1: Building with docker-compose..." -ForegroundColor Cyan
docker-compose build --build-arg VITE_BACKEND_URL=$backendUrl frontend

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n✓ Frontend container built successfully!" -ForegroundColor Green
    Write-Host "`nTo run the container:" -ForegroundColor Yellow
    Write-Host "  docker-compose up frontend" -ForegroundColor White
    Write-Host "`nOr to run in detached mode:" -ForegroundColor Yellow
    Write-Host "  docker-compose up -d frontend" -ForegroundColor White
} else {
    Write-Host "`n✗ Build failed. Check the error messages above." -ForegroundColor Red
}

