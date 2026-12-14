# Builds dist/docket-<version>.zip for the Chrome Web Store: manifest.json + src/ only.
# Uses Windows' own tar (bsdtar), which writes forward-slash paths; Compress-Archive in PowerShell 5.1 can write backslashes, which the store rejects.
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
$v = (Get-Content manifest.json -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force dist | Out-Null
$out = "dist/docket-$v.zip"
if (Test-Path $out) { Remove-Item $out }
& "$env:SystemRoot\System32\tar.exe" -a -cf $out manifest.json src
if ($LASTEXITCODE -ne 0) { throw "tar failed" }
"Packed $out"
