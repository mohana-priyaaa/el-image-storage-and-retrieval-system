Write-Host "Downloading get-pip.py..."
$bootstrap = "https://bootstrap.pypa.io/get-pip.py"
$getpip = "C:\app\get-pip.py"
Invoke-WebRequest -Uri $bootstrap -OutFile $getpip

Write-Host "Installing pip..."
$python = "C:\Python313\python.exe"
& $python $getpip

Write-Host "pip installation completed."
