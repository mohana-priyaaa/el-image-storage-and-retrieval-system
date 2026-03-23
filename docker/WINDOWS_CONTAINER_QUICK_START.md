# Windows Container Quick Start Guide

## Prerequisites Checklist

- [ ] Docker Desktop installed
- [ ] Docker Desktop switched to **Windows Containers** mode
- [ ] PowerShell execution policy allows scripts (if using scripts)

## Step 1: Switch to Windows Containers

**Method 1 (GUI):**
- Right-click Docker Desktop icon in system tray
- Select "Switch to Windows containers"

**Method 2 (Command Line):**
```powershell
& $Env:ProgramFiles\Docker\Docker\DockerCli.exe -SwitchDaemon
```

**Verify:**
```powershell
docker version
```
Look for `OS/Arch: windows/amd64` in the Server section.

## Step 2: Build Images

### Option A: Use PowerShell Script (Recommended)
```powershell
cd "D:\Amruth\TATA UI\Tata2"
.\build-windows-containers.ps1
```

### Option B: Manual Build

**Backend:**
```powershell
cd "D:\Amruth\TATA UI\Tata2\backend"
docker build -f Dockerfile.windows -t tata-backend-windows:latest .
```

**Frontend:**
```powershell
cd "D:\Amruth\TATA UI\Tata2\frontend2"
docker build -f Dockerfile.windows -t tata-frontend-windows:latest --build-arg VITE_BACKEND_URL=http://172.18.7.24:8989 .
```

### Option C: Docker Compose Build
```powershell
cd "D:\Amruth\TATA UI\Tata2"
docker-compose -f docker-compose.windows.yml build
```

**Note:** First build will take 15-30 minutes as it downloads Windows base images and installs Python/Node.js.

## Step 3: Run Containers

### Option A: Use PowerShell Script (Recommended)
```powershell
.\run-windows-containers.ps1
```

### Option B: Docker Compose
```powershell
docker-compose -f docker-compose.windows.yml up -d
```

### Option C: Manual Run

**Backend:**
```powershell
docker run -d --name tata-backend-windows -p 4444:4444 `
  -e DATABASE_URL="postgresql://azureuser:qrdstata%402025@tata-power-el.postgres.database.azure.com:5432/tatapower?sslmode=require" `
  -e JWT_SECRET="change_me_in_prod" `
  -v "${PWD}\backend\jobs.sqlite:C:\app\jobs.sqlite" `
  tata-backend-windows:latest
```

**Frontend:**
```powershell
docker run -d --name tata-frontend-windows -p 3001:80 `
  tata-frontend-windows:latest
```

## Step 4: Verify Services

- **Backend:** http://172.18.7.24:8989/docs (FastAPI docs)
- **Frontend:** http://localhost:3001

## Common Commands

### View Logs
```powershell
# Backend
docker logs -f tata-backend-windows

# Frontend
docker logs -f tata-frontend-windows
```

### Stop Containers
```powershell
docker-compose -f docker-compose.windows.yml down
```

### Remove Containers
```powershell
docker stop tata-backend-windows tata-frontend-windows
docker rm tata-backend-windows tata-frontend-windows
```

### Remove Images
```powershell
docker rmi tata-backend-windows:latest tata-frontend-windows:latest
```

## Troubleshooting

### "No matching manifest for windows/amd64"
→ Switch to Windows containers mode (see Step 1)

### Build fails at Python installation
→ Check internet connection, Python download URL may need updating

### Container won't start
→ Check logs: `docker logs <container-name>`

### Port already in use
→ Change port mapping in docker-compose.windows.yml or stop conflicting service

## File Structure

```
Tata2/
├── backend/
│   ├── Dockerfile.windows          # Windows container Dockerfile
│   └── requirements.docker.txt     # Python dependencies
├── frontend2/
│   ├── Dockerfile.windows          # Windows container Dockerfile
│   └── server.windows.js           # Node.js HTTP server for SPA
├── docker-compose.windows.yml      # Windows container compose file
├── build-windows-containers.ps1    # Build script
├── run-windows-containers.ps1      # Run script
└── WINDOWS_CONTAINER_GUIDE.md      # Detailed guide
```

## Next Steps

1. ✅ Build images
2. ✅ Run containers
3. ✅ Test services
4. ⚠️ Configure environment variables as needed
5. ⚠️ Set up MinIO separately (if needed, as it typically runs on Linux)

