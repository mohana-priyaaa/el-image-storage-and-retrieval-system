Write-Host "Checking for ODBC Driver offline installers..."

$vcRedist = "C:\app\odbc\vc_redist.x64.exe"
$odbcMsi = "C:\app\odbc\msodbcsql18.msi"

$hasVc = Test-Path $vcRedist
$hasMsi = Test-Path $odbcMsi

if (-not $hasVc -or -not $hasMsi) {
    Write-Host "Offline installers missing. Attempting online install..."

    Invoke-WebRequest https://aka.ms/vs/17/release/vc_redist.x64.exe -OutFile C:\app\vc.exe
    Start-Process C:\app\vc.exe -ArgumentList "/quiet","/norestart" -Wait

    Invoke-WebRequest https://download.microsoft.com/download/9/b/5/9b5c66c1-74fd-49bd-bb6d-f77fa1f1a9a0/msodbcsql.msi -OutFile C:\app\odbc.msi
    Start-Process msiexec.exe -ArgumentList "/i","C:\app\odbc.msi","/qn","IACCEPTMSODBCSQLLICENSETERMS=YES" -Wait

    Write-Host "Online ODBC install complete."
    exit 0
}

Write-Host "Installing VC++ Redistributable..."
Write-Host "File path: $vcRedist"
Write-Host "File exists: $(Test-Path $vcRedist)"
Write-Host "File size: $((Get-Item $vcRedist).Length) bytes"

try {
    Start-Process $vcRedist -ArgumentList "/quiet","/norestart" -Wait -PassThru | Out-Null
    Write-Host "VC++ Redistributable installed successfully."
} catch {
    Write-Host "Error installing VC++ Redistributable: $_"
    exit 1
}

Write-Host "Installing ODBC Driver 18..."
Write-Host "File path: $odbcMsi"
Write-Host "File exists: $(Test-Path $odbcMsi)"
Write-Host "File size: $((Get-Item $odbcMsi).Length) bytes"

try {
    Start-Process msiexec.exe -ArgumentList "/i",$odbcMsi,"/quiet","/qn","IACCEPTMSODBCSQLLICENSETERMS=YES" -Wait -PassThru | Out-Null
    Write-Host "ODBC Driver 18 installed successfully."
} catch {
    Write-Host "Error installing ODBC Driver 18: $_"
    exit 1
}

Write-Host "ODBC installation completed."
