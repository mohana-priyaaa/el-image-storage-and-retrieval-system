# Windows Docker Compose startup script with BuildKit disabled
Write-Host "Starting Docker Compose for Windows with BuildKit disabled..." -ForegroundColor Green

# Set environment variables to disable BuildKit for Windows containers
$env:DOCKER_BUILDKIT = "0"
$env:COMPOSE_DOCKER_CLI_BUILD = "0"

Write-Host "Environment variables set:" -ForegroundColor Yellow
Write-Host "DOCKER_BUILDKIT=$env:DOCKER_BUILDKIT"
Write-Host "COMPOSE_DOCKER_CLI_BUILD=$env:COMPOSE_DOCKER_CLI_BUILD"

# Run docker-compose with the Windows configuration
Write-Host "Running docker-compose up..." -ForegroundColor Cyan
docker-compose -f docker-compose.windows.yml up --build

Write-Host "Docker Compose stopped. Press any key to exit..." -ForegroundColor Green
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
