# ODBC Offline Installer Files

## Required Files

You need to download and place these files in this directory:

### 1. VC++ Redistributable
- **File**: `vc_redist.x64.exe`
- **Download**: https://aka.ms/vs/17/release/vc_redist.x64.exe
- **Purpose**: Required for ODBC driver installation

### 2. ODBC Driver 18 for SQL Server
- **File**: `msodbcsql18.msi`
- **Download**: https://go.microsoft.com/fwlink/?linkid=2248672
- **Purpose**: SQL Server ODBC driver for pyodbc

## Instructions

1. Download both files from the links above
2. Replace the placeholder files in this directory
3. Rebuild the Docker container:
   ```powershell
   $env:DOCKER_BUILDKIT=0
   docker compose -f docker-compose.windows.yml up -d --build
   ```

## Result

With these files present, the ODBC installation will complete successfully and pyodbc will be able to connect to SQL Server databases.
