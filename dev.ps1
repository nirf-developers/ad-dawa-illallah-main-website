<#
  Run the Dawah Ilallah backend (Django) and frontend (Next.js) locally.

  Usage (from the project root):
    .\dev.ps1                 # set up if needed, then start both
    .\dev.ps1 -Migrate        # also run `manage.py migrate` before starting
    .\dev.ps1 -Reinstall      # rebuild the Python venv from scratch
    .\dev.ps1 -BackendOnly | -FrontendOnly

  Or double-click / run dev.cmd, which bypasses the execution policy.

  Each server opens in its own PowerShell window. Close a window (or Ctrl+C) to stop it.
#>
param(
    [switch]$Migrate,
    [switch]$Reinstall,
    [switch]$BackendOnly,
    [switch]$FrontendOnly,
    [switch]$SetupOnly,
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 3000
)

$ErrorActionPreference = 'Stop'
$Root     = $PSScriptRoot
$Backend  = Join-Path $Root 'ad-dawah-ilallah-backend'
$Frontend = Join-Path $Root 'dawah-ilallah-project-frontend\dawah-ilallah'
$Venv     = Join-Path $Backend '.venv'
$VenvPy   = Join-Path $Venv 'Scripts\python.exe'

function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }

# ---------------------------------------------------------------- backend setup
function Find-BasePython {
    # Prefer the py launcher (picks the newest installed Python), then python on PATH.
    # Skip the Microsoft Store stub in WindowsApps, which isn't a real interpreter.
    if (Get-Command py -ErrorAction SilentlyContinue) { return @('py', '-3') }
    $p = Get-Command python -ErrorAction SilentlyContinue |
         Where-Object { $_.Source -notmatch 'WindowsApps' } | Select-Object -First 1
    if ($p) { return @($p.Source) }
    throw 'No Python found. Install Python 3.12+ from python.org (tick "Add to PATH").'
}

function Initialize-Backend {
    $venvBroken = -not (Test-Path $VenvPy)
    if (-not $venvBroken) {
        & $VenvPy -c "import sys" 2>$null
        if ($LASTEXITCODE -ne 0) { $venvBroken = $true }
    }

    if ($Reinstall -or $venvBroken) {
        if (Test-Path $Venv) {
            Write-Step 'Removing old/broken .venv'
            Remove-Item -Recurse -Force $Venv
        }
        $base = Find-BasePython
        Write-Step "Creating .venv with: $($base -join ' ')"
        $exe  = $base[0]
        $venvArgs = @($base | Select-Object -Skip 1) + @('-m', 'venv', $Venv)
        & $exe @venvArgs
        if ($LASTEXITCODE -ne 0) { throw 'Failed to create the virtual environment.' }
    }

    # Reinstall deps only when the requirements files change (hash stamp).
    $reqFiles = @('requirements.txt', 'requirements-dev.txt') |
                ForEach-Object { Join-Path $Backend $_ } | Where-Object { Test-Path $_ }
    $hash  = ($reqFiles | ForEach-Object { (Get-FileHash $_ -Algorithm SHA256).Hash }) -join ''
    $stamp = Join-Path $Venv '.requirements.hash'
    $old   = if (Test-Path $stamp) { Get-Content $stamp -Raw } else { '' }

    if ($hash -ne $old.Trim()) {
        Write-Step 'Installing Python dependencies'
        & $VenvPy -m pip install --upgrade pip --quiet
        $req = if (Test-Path (Join-Path $Backend 'requirements-dev.txt')) { 'requirements-dev.txt' } else { 'requirements.txt' }
        Push-Location $Backend
        try { & $VenvPy -m pip install -r $req } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'pip install failed (see output above).' }
        Set-Content -Path $stamp -Value $hash -Encoding ascii
    }

    if (-not (Test-Path (Join-Path $Backend '.env'))) {
        Write-Warning 'Backend .env is missing. Copy .env.example to .env and fill it in.'
    }

    if ($Migrate) {
        Write-Step 'Running migrations'
        Push-Location $Backend
        try { & $VenvPy manage.py migrate } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'migrate failed.' }
    }
}

# --------------------------------------------------------------- frontend setup
function Initialize-Frontend {
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        throw 'npm not found. Install Node.js 20+ from nodejs.org.'
    }
    $lock  = Join-Path $Frontend 'package-lock.json'
    $stamp = Join-Path $Frontend 'node_modules\.package-lock.json'
    $needInstall = -not (Test-Path (Join-Path $Frontend 'node_modules')) -or
                   ((Test-Path $lock) -and (Test-Path $stamp) -and
                    (Get-Item $lock).LastWriteTime -gt (Get-Item $stamp).LastWriteTime)
    if ($needInstall) {
        Write-Step 'Installing frontend dependencies'
        Push-Location $Frontend
        try { npm install } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
    }
    if (-not (Test-Path (Join-Path $Frontend '.env.local'))) {
        Write-Warning 'Frontend .env.local is missing. Copy .env.local.example to .env.local.'
    }
}

# ------------------------------------------------------------------------ start
function Start-InWindow($title, $dir, $command) {
    $cmd = "`$Host.UI.RawUI.WindowTitle = '$title'; Set-Location '$dir'; $command"
    Start-Process powershell -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $cmd | Out-Null
}

$runBackend  = -not $FrontendOnly
$runFrontend = -not $BackendOnly

if ($runBackend)  { Initialize-Backend }
if ($runFrontend) { Initialize-Frontend }
if ($SetupOnly)   { Write-Step 'Setup complete.'; return }

if ($runBackend) {
    Write-Step "Starting backend on http://localhost:$BackendPort"
    Start-InWindow 'Backend (Django)' $Backend "& '$VenvPy' manage.py runserver $BackendPort"
}
if ($runFrontend) {
    Write-Step "Starting frontend on http://localhost:$FrontendPort"
    Start-InWindow 'Frontend (Next.js)' $Frontend "npm run dev -- -p $FrontendPort"
}

Write-Host ''
Write-Host 'Servers are starting in separate windows.' -ForegroundColor Green
if ($runBackend)  { Write-Host "  API:      http://localhost:$BackendPort/api" }
if ($runFrontend) { Write-Host "  Frontend: http://localhost:$FrontendPort" }
