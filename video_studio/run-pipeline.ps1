<#
.SYNOPSIS
    Eventology Unified Sequential Video Pipeline (8 GB VRAM / 16 GB RAM Safe).
.DESCRIPTION
    Runs each heavy stage sequentially so RAM/VRAM never collide:
      -Mode ai-reel      : MoneyPrinterTurbo with STYLE.md minimalist defaults
      -Mode raw-edit     : video-use local Whisper transcription + make-reel.ps1 (minimalist grade & -14 LUFS)
      -Mode hyperframes  : HyperFrames HTML/CSS/GSAP check + delivery MP4 render
      -Mode comfyui      : Launch ComfyUI (--highvram) for 8 GB VRAM B-roll generation
      -Mode automation   : Start/stop n8n + Postiz via Docker Compose (requires Docker Desktop running)
#>
param(
    [ValidateSet("ai-reel", "raw-edit", "hyperframes", "comfyui", "automation", "help")]
    [string]$Mode = "help",
    [string]$Folder = "",
    [string]$Name = "",
    [string]$Subject = "",
    [string]$Script = "",
    [string]$Materials = "",
    [string]$ProjectDir = "",
    [string]$OutFile = "out.mp4",
    [string]$Music = "assets\music\calm-piano-leberch.mp3",
    [switch]$WordByWord,
    [switch]$StopAutomation
)

$ErrorActionPreference = "Stop"
$StudioRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

switch ($Mode) {
    "ai-reel" {
        $argsList = @("-ExecutionPolicy", "Bypass", "-File", (Join-Path $StudioRoot "generate-ai-reel.ps1"))
        if ($Subject)   { $argsList += @("-Subject", $Subject) }
        if ($Script)    { $argsList += @("-Script", $Script) }
        if ($Materials) { $argsList += @("-Source", "local", "-Materials", $Materials) }
        if ($Music)     { $argsList += @("-Music", $Music) }
        if ($WordByWord){ $argsList += "-WordByWord" }
        & powershell @argsList
    }

    "raw-edit" {
        if (-not $Folder) { throw "-Folder is required for -Mode raw-edit (e.g. 'Stock Videos\my-shoot')" }
        $resolvedFolder = if ([System.IO.Path]::IsPathRooted($Folder)) { $Folder } else { Join-Path $StudioRoot $Folder }
        $clips = Get-ChildItem -LiteralPath $resolvedFolder -File -Filter *.mp4 -ErrorAction SilentlyContinue
        if ($clips.Count -eq 0) { throw "No .mp4 files found in $resolvedFolder" }

        $videoUseDir = Join-Path $StudioRoot "video-use"
        Write-Host "[1/2] Transcribing $($clips.Count) clip(s) via video-use (local faster-whisper fallback if no ElevenLabs key)..." -ForegroundColor Cyan
        Push-Location $videoUseDir
        try {
            foreach ($clip in $clips) {
                uv run python helpers\transcribe.py $clip.FullName --edit-dir (Join-Path $resolvedFolder "edit")
            }
        }
        finally {
            Pop-Location
        }

        Write-Host "[2/2] Rendering minimalist 9:16 reel via make-reel.ps1..." -ForegroundColor Cyan
        $reelArgs = @("-ExecutionPolicy", "Bypass", "-File", (Join-Path $StudioRoot "make-reel.ps1"), "-Folder", $resolvedFolder)
        if ($Name)  { $reelArgs += @("-Name", $Name) }
        if ($Music -and (Test-Path (Join-Path $StudioRoot $Music))) { $reelArgs += @("-Music", (Join-Path $StudioRoot $Music)) }
        & powershell @reelArgs
    }

    "hyperframes" {
        if (-not $ProjectDir) { throw "-ProjectDir is required for -Mode hyperframes" }
        Push-Location $ProjectDir
        try {
            hyperframes check --json
            hyperframes render --quality delivery -o $OutFile
        }
        finally {
            Pop-Location
        }
    }

    "comfyui" {
        $comfyDir = Join-Path $StudioRoot "ComfyUI"
        Write-Host "Starting ComfyUI (--highvram) for 8 GB RTX 4060..." -ForegroundColor Cyan
        Push-Location $comfyDir
        try {
            & .\.venv\Scripts\python.exe main.py --highvram
        }
        finally {
            Pop-Location
        }
    }

    "automation" {
        $composeFile = Join-Path $StudioRoot "docker-compose.automation.yml"
        if ($StopAutomation) {
            docker compose -f $composeFile down
        } else {
            docker info --format "{{.ServerVersion}}" | Out-Null
            docker compose -f $composeFile up -d
            Write-Host "n8n: http://localhost:5678 | Postiz: http://localhost:5000" -ForegroundColor Green
        }
    }

    default {
        Write-Host "Eventology Unified Video Pipeline" -ForegroundColor Cyan
        Write-Host "  .\run-pipeline.ps1 -Mode ai-reel -Script '...' -Materials 'Stock Videos\my-shoot' -WordByWord"
        Write-Host "  .\run-pipeline.ps1 -Mode raw-edit -Folder 'Stock Videos\my-shoot' -Name 'raipur-venue'"
        Write-Host "  .\run-pipeline.ps1 -Mode hyperframes -ProjectDir '.\my-hf-scene' -OutFile 'card.mp4'"
        Write-Host "  .\run-pipeline.ps1 -Mode comfyui"
        Write-Host "  .\run-pipeline.ps1 -Mode automation"
    }
}
