# Debug script to check what's in the container
Write-Host "=== DEBUG INFO ==="
Write-Host "Current directory: $(Get-Location)"
Write-Host "Files in C:\app:"
Get-ChildItem "C:\app" | Out-String | Write-Host
Write-Host "Python exists: $(Test-Path 'C:\Python313\python.exe')"
Write-Host "Requirements file exists: $(Test-Path 'C:\app\requirements.txt')"
if (Test-Path 'C:\app\requirements.txt') {
    Write-Host "Requirements content:"
    Get-Content 'C:\app\requirements.txt' | Write-Host
}
Write-Host "=== END DEBUG ==="
