# Windows Docker Setup

This guide explains how to build and run Windows containers for the Tata application.

## Problem: BuildKit Not Supported on Windows

Windows containers do not support BuildKit, which causes the error:
```
buildkit executor not implemented for windows
```

## Solution

The project has been configured to automatically disable BuildKit for Windows containers.

### Option 1: Use the Provided Scripts (Recommended)

#### PowerShell Script
```powershell
.\docker-compose-windows-up.ps1
```

#### Batch Script
```cmd
docker-compose-windows-up.bat
```

### Option 2: Manual Commands

Set environment variables before running docker-compose:

#### PowerShell
```powershell
$env:DOCKER_BUILDKIT = "0"
$env:COMPOSE_DOCKER_CLI_BUILD = "0"
docker-compose -f docker-compose.windows.yml up --build
```

#### Command Prompt
```cmd
set DOCKER_BUILDKIT=0
set COMPOSE_DOCKER_CLI_BUILD=0
docker-compose -f docker-compose.windows.yml up --build
```

### Option 3: Automatic Override

The `docker-compose.override.yml` file automatically sets the required environment variables when you run:

```cmd
docker-compose -f docker-compose.windows.yml up --build
```

## Files Modified

1. **docker-compose.windows.yml** - Added BuildKit environment variables
2. **docker-compose.override.yml** - Automatic environment override
3. **docker-compose-windows-up.ps1** - PowerShell startup script
4. **docker-compose-windows-up.bat** - Batch startup script
5. **Dockerfile.windows** - Validated PowerShell commands

## Dockerfile Validation

The `Dockerfile.windows` has been validated to ensure all PowerShell commands work correctly:
- ✅ Proper escape character (`# escape=`)
- ✅ PowerShell SHELL directive
- ✅ Correct multi-line command syntax
- ✅ All PowerShell functions (Invoke-WebRequest, Expand-Archive, Remove-Item)

## Requirements

- Windows 10/11 with Docker Desktop
- Windows container mode enabled in Docker Desktop
- Sufficient memory (4GB+ recommended)

## Troubleshooting

### BuildKit Still Enabled
If you still get BuildKit errors, ensure:
1. Environment variables are set BEFORE starting docker-compose
2. Use the provided scripts to ensure proper setup
3. Restart Docker Desktop after switching to Windows containers

### Container Build Issues
- Verify Windows container mode is enabled in Docker Desktop
- Check that all required files exist in the backend directory
- Ensure PowerShell execution policy allows script execution

### Network Issues
- Windows containers use different networking than Linux containers
- Port mappings may behave differently
- Consider using `localhost` instead of container names for connections

## Development Workflow

1. Make changes to your code
2. Run the startup script (or manual commands)
3. Containers will rebuild automatically with changes
4. Access the application at `http://172.18.7.24:8989` (backend) and `http://localhost:3001` (frontend)
