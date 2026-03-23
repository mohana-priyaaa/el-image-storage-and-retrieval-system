@echo off
echo Starting Docker Compose for Windows with BuildKit disabled...

REM Set environment variables to disable BuildKit for Windows containers
set DOCKER_BUILDKIT=0
set COMPOSE_DOCKER_CLI_BUILD=0

echo Environment variables set:
echo DOCKER_BUILDKIT=%DOCKER_BUILDKIT%
echo COMPOSE_DOCKER_CLI_BUILD=%COMPOSE_DOCKER_CLI_BUILD%

REM Run docker-compose with the Windows configuration
docker-compose -f docker-compose.windows.yml up --build

pause
