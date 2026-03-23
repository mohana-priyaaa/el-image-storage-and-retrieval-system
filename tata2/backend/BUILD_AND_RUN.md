# Build and Run Windows Container for Backend

## Build the Docker Image

```powershell
# Navigate to project root
cd "D:\Amruth\TATA UI\Tata2"

# Build the backend image
docker compose -f docker-compose.windows.yml build backend
```

## Run the Container

### Option 1: Using Docker Compose (Recommended)

```powershell
# Start backend container
docker compose -f docker-compose.windows.yml up -d backend

# View logs
docker compose -f docker-compose.windows.yml logs -f backend

# Stop container
docker compose -f docker-compose.windows.yml down backend
```

### Option 2: Using Docker Run Directly

```powershell
# Run the container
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
  -v "${PWD}\backend\jobs.sqlite:C:/app/jobs.sqlite" `
  -v "${PWD}\backend\upload_progress.json:C:/app/upload_progress.json" `
  -v "D:\NewFileCenter:C:/mnt/NewFileCenter:ro" `
  tata-backend-windows:latest

# View logs
docker logs -f tata-backend-windows

# Stop container
docker stop tata-backend-windows
docker rm tata-backend-windows
```

## Verify the Container is Running

```powershell
# Check running containers
docker ps

# Check backend logs
docker logs tata-backend-windows

# Access the container
docker exec -it tata-backend-windows powershell
```

## Access the Application

- **FastAPI Docs**: http://172.18.7.24:8989/docs
- **API Base URL**: http://172.18.7.24:8989

## Troubleshooting

### Check if Python is installed correctly
```powershell
docker exec tata-backend-windows powershell -Command "C:\Program Files\Python313\python.exe --version"
```

### Check if ODBC driver is installed
```powershell
docker exec tata-backend-windows powershell -Command "Get-OdbcDriver | Where-Object {$_.Name -like '*SQL Server*'}"
```

### Check installed Python packages
```powershell
docker exec tata-backend-windows powershell -Command "C:\Program Files\Python313\python.exe -m pip list"
```

