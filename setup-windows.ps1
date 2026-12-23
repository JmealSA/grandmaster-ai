$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Get-Command node.exe -ErrorAction SilentlyContinue) -or !(Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw "Install Node.js 24 LTS with npm from nodejs.org and reopen PowerShell."
}
node.exe -e 'process.exit(parseInt(process.versions.node) < 24 ? 1 : 0)'
if ($LASTEXITCODE) { throw "Please upgrade to Node 24 LTS." }
$python = if (Get-Command py.exe -ErrorAction SilentlyContinue) { "py.exe" } else { "python.exe" }
& $python -c 'import sys; assert sys.version_info >= (3,11)'
if ($LASTEXITCODE) { throw "Install Python 3.11 or newer from python.org." }
& $python -m venv .venv
if ($LASTEXITCODE) { throw "Could not create Python environment." }
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE) { throw "Python package installation failed." }
npm.cmd ci
if ($LASTEXITCODE) { throw "npm installation failed." }
npm.cmd run build
if ($LASTEXITCODE) { throw "Production build failed." }
& .\.venv\Scripts\python.exe scripts/check.py
if ($LASTEXITCODE) { throw "Stockfish test failed." }
Write-Host "Setup complete. Run launch-windows.ps1."
