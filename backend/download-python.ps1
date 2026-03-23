# Try winget first, fallback to manual download
$dest = "C:\Python313"

Write-Host "Attempting to install Python via winget..."
try {
    winget install Python.Python.3.13 --silent --accept-package-agreements --accept-source-agreements
    Write-Host "Winget installation completed"
} catch {
    Write-Host "Winget failed, trying manual download..."
    
    $pythonUrl = "https://www.python.org/ftp/python/3.13.1/python-3.13.1-amd64.exe"
    $installerPath = "C:\app\python-installer.exe"
    
    Write-Host "Downloading Python 3.13 installer..."
    Invoke-WebRequest -Uri $pythonUrl -OutFile $installerPath
    
    Write-Host "Installing Python silently..."
    $process = Start-Process $installerPath -ArgumentList "/quiet","InstallAllUsers=0","TargetDir=$dest","PrependPath=0" -Wait -PassThru
    Write-Host "Installer exit code: $($process.ExitCode)"
}

Write-Host "Python installation completed. Checking directory..."
if (Test-Path $dest) {
    Write-Host "Directory exists: $dest"
    Get-ChildItem $dest | ForEach-Object { Write-Host "  $($_.Name)" }
} else {
    Write-Host "Directory NOT found: $dest"
    # Check default installation locations
    $defaultPaths = @("C:\Python313", "C:\Program Files\Python313", "C:\Program Files (x86)\Python313", "C:\Users\ContainerAdministrator\AppData\Local\Programs\Python\Python313")
    foreach ($path in $defaultPaths) {
        if (Test-Path $path) {
            Write-Host "Found Python at: $path"
            Get-ChildItem $path | ForEach-Object { Write-Host "  $($_.Name)" }
        }
    }
}
