Write-Host "Listing Python directory..."
Get-ChildItem C:\Python313

Write-Host "`nTesting Python..."
& C:\Python313\python.exe --version
