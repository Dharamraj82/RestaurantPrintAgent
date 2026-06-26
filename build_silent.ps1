npm run build
pkg . --targets node18-win-x64 --output RestaurantPrintAgent.exe
Start-Sleep -Seconds 2
$bytes = [System.IO.File]::ReadAllBytes("RestaurantPrintAgent.exe")
$peOffset = [BitConverter]::ToInt32($bytes, 0x3C)
$subsystemOffset = $peOffset + 24 + 68
$bytes[$subsystemOffset] = 2
[System.IO.File]::WriteAllBytes("RestaurantPrintAgent.exe", $bytes)
Write-Output "Successfully built and patched RestaurantPrintAgent.exe to run silently."
