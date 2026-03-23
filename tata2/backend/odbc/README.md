# ODBC Driver Offline Installers

This directory should contain the offline installers for ODBC Driver 18 for SQL Server.

## Required Files

1. **msodbcsql18.msi** - ODBC Driver 18 for SQL Server
2. **vc_redist.x64.exe** - Visual C++ Redistributable (required dependency)

## How to Download

### Option 1: Download from Microsoft (on your host machine)

1. **ODBC Driver 18:**
   - Visit: https://aka.ms/downloadmsodbcsql
   - Or direct link: https://go.microsoft.com/fwlink/?linkid=2249004
   - Download the MSI file
   - Rename it to `msodbcsql18.msi`
   - Place it in this `odbc/` directory

2. **VC++ Redistributable:**
   - Visit: https://aka.ms/vs/17/release/vc_redist.x64.exe
   - Download `vc_redist.x64.exe`
   - Place it in this `odbc/` directory

### Option 2: Use PowerShell to download (on your host machine)

```powershell
# Create the odbc directory if it doesn't exist
New-Item -ItemType Directory -Force -Path "D:\Amruth\TATA UI\Tata2\backend\odbc"

# Download ODBC Driver 18
Invoke-WebRequest -Uri "https://go.microsoft.com/fwlink/?linkid=2249004" -OutFile "D:\Amruth\TATA UI\Tata2\backend\odbc\msodbcsql18.msi"

# Download VC++ Redistributable
Invoke-WebRequest -Uri "https://aka.ms/vs/17/release/vc_redist.x64.exe" -OutFile "D:\Amruth\TATA UI\Tata2\backend\odbc\vc_redist.x64.exe"
```

## Directory Structure

After downloading, your structure should be:

```
backend/
  odbc/
    msodbcsql18.msi
    vc_redist.x64.exe
    README.md (this file)
  Dockerfile.windows
  install-odbc.ps1
  ...
```

## Notes

- These files are large (~50-100 MB total)
- They will be copied into the Docker image during build
- The install-odbc.ps1 script will install them offline (no internet needed in container)
- This solves DNS/network issues inside Windows containers

