<#
.SYNOPSIS
    One-click launcher for the Eventology Automated Video Studio dashboard.
#>
param(
    [int]$Port = 8502
)

$ErrorActionPreference = "Stop"
$StudioRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PythonExe = Join-Path $StudioRoot "MoneyPrinterTurbo\.venv\Scripts\python.exe"
$UiPath = Join-Path $StudioRoot "studio_ui.py"

if (-not (Test-Path -LiteralPath $PythonExe)) {
    throw "Python venv not found at $PythonExe"
}
if (-not (Test-Path -LiteralPath $UiPath)) {
    throw "studio_ui.py not found at $UiPath"
}

Write-Host "Starting Eventology Video Studio on http://localhost:$Port ..." -ForegroundColor Yellow
& $PythonExe -m streamlit run $UiPath --server.port $Port --theme.base dark --theme.backgroundColor "#070709" --theme.secondaryBackgroundColor "#141416" --theme.textColor "#F9FAFB" --theme.primaryColor "#FFD700"
