@echo off
echo Testing Windows Docker build without docker-compose...

REM Set environment variables
set DOCKER_BUILDKIT=0
set COMPOSE_DOCKER_CLI_BUILD=0

echo Building backend container directly...
docker build -f backend/Dockerfile.windows -t tata-backend-test ./backend

pause
