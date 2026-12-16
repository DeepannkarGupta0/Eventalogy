<#
.SYNOPSIS
    Eventology AI Reel & Video Studio launcher powered by MoneyPrinterTurbo.
.DESCRIPTION
    Provides one-command access to:
      1. WebUI mode (-WebUI) on http://localhost:8501
      2. REST API mode (-Api) on http://localhost:8080
      3. Headless CLI Reel generation (-Subject / -Script + -Materials)
#>
param(
    [string]$Subject = "",
    [string]$Script = "",
    [string]$Terms = "",
    [ValidateSet("pexels","pixabay","coverr","local","openai_image","wavespeed","volcengine_seedance")]
    [string]$Source = "pexels",
    [string]$Materials = "",
    [ValidateSet("9:16","16:9","1:1")]
    [string]$Aspect = "9:16",
    [string]$Voice = "en-IN-NeerjaNeural-Female",
    [string]$Language = "en",
    [string]$Music = "assets\music\calm-piano-leberch.mp3",
    [double]$MusicVolume = 0.18,
    [string]$Font = "BeVietnamPro-Bold.ttf",
    [switch]$WordByWord,
    [switch]$NoSubtitles,
    [string]$BatchFile = "",
    [switch]$WebUI,
    [switch]$Api
)

$ErrorActionPreference = "Stop"
$StudioRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$MptDir = Join-Path $StudioRoot "MoneyPrinterTurbo"

if (-not (Test-Path $MptDir)) {
    throw "MoneyPrinterTurbo directory not found at $MptDir"
}

if (-not (Test-Path (Join-Path $MptDir "config.toml"))) {
    Copy-Item (Join-Path $MptDir "config.example.toml") (Join-Path $MptDir "config.toml")
    Write-Host "Created MoneyPrinterTurbo\config.toml from config.example.toml" -ForegroundColor Yellow
}

Push-Location $MptDir
try {
    if ($WebUI) {
        Write-Host "Starting MoneyPrinterTurbo WebUI on http://localhost:8501 ..." -ForegroundColor Cyan
        uv run streamlit run .\webui\Main.py --server.port 8501
        return
    }

    if ($Api) {
        Write-Host "Starting MoneyPrinterTurbo REST API on http://localhost:8080 ..." -ForegroundColor Cyan
        uv run python main.py
        return
    }

    if ($BatchFile) {
        $resolvedBatch = if ([System.IO.Path]::IsPathRooted($BatchFile)) { $BatchFile } else { Join-Path $StudioRoot $BatchFile }
        uv run python cli.py --batch-file $resolvedBatch
        return
    }

    if (-not $Subject -and -not $Script) {
        Write-Host "Usage examples:" -ForegroundColor Cyan
        Write-Host "  .\generate-ai-reel.ps1 -WebUI"
        Write-Host "  .\generate-ai-reel.ps1 -Api"
        Write-Host "  .\generate-ai-reel.ps1 -Subject 'Top 5 Luxury Wedding Venues in Raipur' -WordByWord"
        Write-Host "  .\generate-ai-reel.ps1 -Source local -Materials 'Stock Videos\07dec' -Script 'Book your dream venue on Eventology.' -WordByWord"
        return
    }

    $cliArgs = @(
        "run", "python", "cli.py",
        "--video-source", $Source,
        "--video-aspect", $Aspect,
        "--voice-name", $Voice,
        "--video-language", $Language,
        "--font-name", $Font
    )

    if ($Subject) { $cliArgs += @("--video-subject", $Subject) }
    if ($Script)  { $cliArgs += @("--video-script", $Script) }
    if ($Terms)   { $cliArgs += @("--video-terms", $Terms) }

    if ($Materials) {
        $resolvedItems = @()
        foreach ($item in ($Materials -split ",")) {
            $trimmed = $item.Trim()
            if (-not $trimmed) { continue }
            $full = if ([System.IO.Path]::IsPathRooted($trimmed)) { $trimmed } else { Join-Path $StudioRoot $trimmed }
            if ((Test-Path $full) -and (Get-Item $full).PSIsContainer) {
                $files = Get-ChildItem $full -File | Where-Object { $_.Extension -match '^\.(mp4|mov|mkv|webm|jpg|jpeg|png)$' } | Sort-Object Name
                foreach ($f in $files) { $resolvedItems += $f.FullName }
            } else {
                $resolvedItems += $full
            }
        }
        if ($resolvedItems.Count -eq 0) {
            throw "No valid media files found for -Materials '$Materials'"
        }
        $cliArgs += @("--video-materials", ($resolvedItems -join ","))
    }

    $resolvedMusic = if ([System.IO.Path]::IsPathRooted($Music)) { $Music } else { Join-Path $StudioRoot $Music }
    if ($Music -and (Test-Path $resolvedMusic)) {
        $cliArgs += @("--bgm-type", "custom", "--bgm-file", $resolvedMusic, "--bgm-volume", $MusicVolume.ToString([System.Globalization.CultureInfo]::InvariantCulture))
    }

    if ($NoSubtitles) {
        $cliArgs += "--no-subtitle-enabled"
    } else {
        # Locked to Eventology STYLE.md: clean #F9FAFB text, #141416 pill, #070709 hairline stroke, no bouncy spring
        $cliArgs += @(
            "--subtitle-enabled",
            "--subtitle-position", "bottom",
            "--subtitle-animation", "none",
            "--text-fore-color", "#F9FAFB",
            "--stroke-color", "#070709",
            "--stroke-width", "1.5",
            "--subtitle-background-enabled",
            "--subtitle-background-color", "#141416",
            "--rounded-subtitle-background"
        )
        if ($WordByWord) {
            $cliArgs += @("--subtitle-display-mode", "word_by_word")
        }
    }

    Write-Host "Running MoneyPrinterTurbo CLI..." -ForegroundColor Green
    & uv @cliArgs
}
finally {
    Pop-Location
}
