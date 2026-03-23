# Windows Container Build and Run Guide

This guide explains how to build and run Docker images for the backend and frontend in Windows containers.

## Prerequisites

1. **Docker Desktop for Windows** with Windows containers enabled
2. **Switch to Windows Containers**:
   - Right-click Docker Desktop icon in system tray
   - Select "Switch to Windows containers"
   - Or run: `& $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon`

3. **Verify Windows Container Mode**:
   ```powershell
   docker version
   ```
   The `OS/Arch` should show `windows/amd64` for the server.

## Important Notes

⚠️ **Windows Container Limitations:**
- Windows containers are larger and slower to build than Linux containers
- Some services (like MinIO) may not have Windows container images
- Volume mounts use Windows paths (e.g., `C:\app` instead of `/app`)
- Build times will be significantly longer

## Quick Start (Recommended)

### Using PowerShell Scripts (Easiest Method)

1. **Build Images:**
   ```powershell
   cd "D:\Amruth\TATA UI\Tata2"
   .\build-windows-containers.ps1
   ```

2. **Run Containers:**
   ```powershell
   .\run-windows-containers.ps1
   ```

## Building Docker Images

### Option 1: Build Individual Images

#### Build Backend Image:
```powershell
cd "D:\Amruth\TATA UI\Tata2\backend"
docker build -f Dockerfile.windows -t tata-backend-windows:latest .
```

#### Build Frontend Image:
```powershell
cd "D:\Amruth\TATA UI\Tata2\frontend2"
docker build -f Dockerfile.windows -t tata-frontend-windows:latest --build-arg VITE_BACKEND_URL=http://172.18.7.24:8989 .
```

### Option 2: Build Using Docker Compose

```powershell
cd "D:\Amruth\TATA UI\Tata2"
docker-compose -f docker-compose.windows.yml build
```

## Running Containers

### Option 1: Run Individual Containers

#### Run Backend Container:
```powershell
docker run -d `
  --name tata-backend-windows `
  -p 4444:4444 `
  -e DATABASE_URL="postgresql://azureuser:qrdstata%402025@tata-power-el.postgres.database.azure.com:5432/tatapower?sslmode=require" `
  -e JWT_SECRET="change_me_in_prod" `
  -e MINIO_ENDPOINT="minio:9000" `
  -e MINIO_ACCESS_KEY="minioadmin" `
  -e MINIO_SECRET_KEY="minioadmin" `
  -e MINIO_SECURE="false" `
  -e BASE_COPY_DIRECTORY="C:\mnt\NewFileCenter" `
  -e DISABLE_SCHEDULER="true" `
  -v "${PWD}\backend\jobs.sqlite:C:\app\jobs.sqlite" `
  -v "${PWD}\backend\upload_progress.json:C:\app\upload_progress.json" `
  -v "D:\NewFileCenter:C:\mnt\NewFileCenter:ro" `
  tata-backend-windows:latest
```

#### Run Frontend Container:
```powershell
docker run -d `
  --name tata-frontend-windows `
  -p 3001:80 `
  tata-frontend-windows:latest
```

### Option 2: Run Using Docker Compose

```powershell
cd "D:\Amruth\TATA UI\Tata2"
docker-compose -f docker-compose.windows.yml up -d
```

## Useful Commands

### View Running Containers:
```powershell
docker ps
```

### View Container Logs:
```powershell
# Backend logs
docker logs tata-backend-windows

# Frontend logs
docker logs tata-frontend-windows

# Follow logs in real-time
docker logs -f tata-backend-windows
```

### Stop Containers:
```powershell
# Stop using docker-compose
docker-compose -f docker-compose.windows.yml down

# Stop individual containers
docker stop tata-backend-windows tata-frontend-windows
```

### Remove Containers:
```powershell
docker rm tata-backend-windows tata-frontend-windows
```

### Remove Images:
```powershell
docker rmi tata-backend-windows:latest tata-frontend-windows:latest
```

### Execute Commands in Running Container:
```powershell
# Enter backend container
docker exec -it tata-backend-windows powershell

# Enter frontend container
docker exec -it tata-frontend-windows powershell
```

## Troubleshooting

### Issue: "No matching manifest for windows/amd64"
**Solution**: Ensure you're in Windows container mode. Run:
```powershell
& $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon
```

### Issue: Build fails with Python installation
**Solution**: The Python installer URL may need updating. Check the latest Python 3.13 download URL at https://www.python.org/downloads/

### Issue: ODBC Driver installation fails
**Solution**: The ODBC driver link may have changed. Check Microsoft's official download page for the latest link.

### Issue: IIS not starting in frontend container
**Solution**: Check logs with `docker logs tata-frontend-windows`. You may need to manually configure IIS or use a different web server.

### Issue: Volume mounts not working
**Solution**: Ensure paths use Windows format:
- Use `C:\app` instead of `/app`
- Use backslashes or forward slashes (both work in Docker)
- Ensure the host path exists

## Performance Tips

1. **Use Build Cache**: Docker will cache layers, so subsequent builds will be faster
2. **Multi-stage Builds**: The frontend Dockerfile uses multi-stage builds to reduce final image size
3. **Consider Linux Containers**: If possible, use Linux containers via WSL2 for better performance

## Alternative: Using WSL2 with Linux Containers

If you don't specifically need Windows containers, consider using Linux containers via WSL2:

1. Enable WSL2 in Windows
2. Install Docker Desktop with WSL2 backend
3. Use the original `Dockerfile` (Linux-based) files
4. This will provide better performance and compatibility

## Next Steps

1. Build the images using the commands above
2. Run the containers
3. Access:
   - Backend: http://172.18.7.24:8989
   - Frontend: http://localhost:3001
4. Check logs if services don't start properly

