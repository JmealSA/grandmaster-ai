$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Test-Path .\.venv\Scripts\python.exe) -or !(Test-Path .\dist\index.html)) {
    throw "Run setup-windows.ps1 first."
}
& .\.venv\Scripts\python.exe launch.py
if ($LASTEXITCODE) { throw "Launch failed. Check the console above." }
