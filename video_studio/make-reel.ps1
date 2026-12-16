param(
    [Parameter(Mandatory = $true)]
    [string]$Folder,

    [string]$Name,

    [int]$Lufs = -14,

    [string]$Music,

    [int]$MusicDb = -12,

    [switch]$NoGrade,

    [switch]$KeepNormalized,

    [string]$Grade = 'editorial-neutral',

    [string]$Lut,

    [switch]$AutoCut
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { throw 'ffmpeg not found in PATH' }
if (-not (Get-Command ffprobe -ErrorAction SilentlyContinue)) { throw 'ffprobe not found in PATH' }

function Resolve-RepoPath([string]$p) {
    if ([System.IO.Path]::IsPathRooted($p)) { return $p }
    $rooted = Join-Path $root $p
    if (Test-Path -LiteralPath $rooted) { return $rooted }
    return $p
}

$Folder = Resolve-RepoPath $Folder
if ($Music) { $Music = Resolve-RepoPath $Music }
if ($Lut) { $Lut = Resolve-RepoPath $Lut }

if (-not (Test-Path -LiteralPath $Folder)) { throw "Folder not found: $Folder" }

function Resolve-Tool([string]$name, [string]$venvRel) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $venvPath = Join-Path $root $venvRel
    if (Test-Path -LiteralPath $venvPath) { return $venvPath }
    return $null
}

$autoEditorExe = $null
if ($AutoCut) {
    $autoEditorExe = Resolve-Tool 'auto-editor' 'MoneyPrinterTurbo\.venv\Scripts\auto-editor.exe'
    if (-not $autoEditorExe) { throw 'auto-editor not found in PATH or MoneyPrinterTurbo\.venv\Scripts\auto-editor.exe' }
}

function Get-GradeFilter {
    if ($NoGrade) { return '' }
    if ($Lut) {
        if (-not (Test-Path -LiteralPath $Lut)) { throw "LUT file not found: $Lut" }
        $lutEsc = ($Lut -replace '\\', '/') -replace ':', '\:'
        return ",lut3d=file='${lutEsc}':interp=tetrahedral"
    }
    $presetsFile = Join-Path $root 'presets\color_grades.json'
    if (Test-Path -LiteralPath $presetsFile) {
        $cfg = Get-Content -LiteralPath $presetsFile -Raw -Encoding UTF8 | ConvertFrom-Json
        $presetObj = $cfg.presets.PSObject.Properties[$Grade]
        if (-not $presetObj) {
            $avail = ($cfg.presets.PSObject.Properties.Name) -join ', '
            throw "Unknown -Grade '$Grade'. Available presets: $avail"
        }
        return ',' + $presetObj.Value.ffmpeg_filter
    }
    return ',eq=saturation=0.90:contrast=1.03'
}

$gradeFilter = Get-GradeFilter

$clips = Get-ChildItem -LiteralPath $Folder -File -Filter *.mp4 |
    Where-Object { $_.Name -notlike '_norm_*' -and $_.Name -notlike 'reel-*' } |
    Sort-Object Name

if ($clips.Count -eq 0) { throw "No .mp4 clips found in: $Folder" }

if (-not $Name) { $Name = 'reel-' + (Get-Date -Format 'yyyyMMdd-HHmmss') }

$outDir = Join-Path $root 'Exported Videos\reels'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$output = Join-Path $outDir "$Name.mp4"
if (Test-Path -LiteralPath $output) { throw "Output already exists: $output" }

$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('reel_' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null

function Get-Duration($path) {
    $d = & ffprobe -v error -show_entries format=duration -of csv=p=0 $path
    return [double]$d
}

function Test-HasAudio($path) {
    $n = & ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 $path
    return -not [string]::IsNullOrWhiteSpace($n)
}

try {
    Write-Host "Normalizing $($clips.Count) clip(s) -> 1080x1920 30fps..." -ForegroundColor Cyan
    $normFiles = @()
    $i = 0

    foreach ($c in $clips) {
        $i++
        $srcPath = $c.FullName
        $dest = Join-Path $tmp ('_norm_{0:d2}.mp4' -f $i)

        if ($AutoCut -and (Test-HasAudio $srcPath)) {
            $cutDest = Join-Path $tmp ('_cut_{0:d2}.mp4' -f $i)
            Write-Host ("  [{0}/{1}] auto-editor: {2}" -f $i, $clips.Count, $c.Name) -ForegroundColor DarkCyan
            $prevErr = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            & $autoEditorExe $srcPath --edit audio:threshold=4% --margin 0.2sec --output $cutDest 2>&1 |
                ForEach-Object { Write-Host "      $_" -ForegroundColor DarkGray }
            $cutCode = $LASTEXITCODE
            $ErrorActionPreference = $prevErr
            if ($cutCode -eq 0 -and (Test-Path -LiteralPath $cutDest)) {
                $srcPath = $cutDest
            } else {
                Write-Host "      auto-editor skipped or failed (exit $cutCode); using original clip" -ForegroundColor Yellow
            }
        }

        $dims = & ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 $srcPath
        $wh = $dims.ToString().Split(',')
        $w = [double]$wh[0]
        $h = [double]$wh[1]
        $landscape = ($w -gt $h)

        $grade = $gradeFilter
        if ($landscape) {
            $vf = '[0:v]split=2[bg][fg];' +
                  '[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=40,setsar=1[bg2];' +
                  '[fg]scale=1080:1920:force_original_aspect_ratio=decrease,setsar=1[fg2];' +
                  "[bg2][fg2]overlay=(W-w)/2:(H-h)/2${grade},fps=30,format=yuv420p[v]"
        } else {
            $vf = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1${grade},fps=30,format=yuv420p[v]"
        }

        $dur = Get-Duration $srcPath
        $cutFadeOut = [math]::Round([math]::Max(0, $dur - 0.03), 3)
        if (Test-HasAudio $srcPath) {
            $ffArgs = @('-hide_banner','-v','error','-y','-i',$srcPath,
                      '-filter_complex', ($vf + ";[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,afade=t=in:st=0:d=0.03,afade=t=out:st=${cutFadeOut}:d=0.03[a]"),
                      '-map','[v]','-map','[a]')
        } else {
            $ffArgs = @('-hide_banner','-v','error','-y','-i',$srcPath,
                      '-f','lavfi','-t',"$dur",'-i','anullsrc=r=48000:cl=stereo',
                      '-filter_complex', $vf,
                      '-map','[v]','-map','1:a','-shortest')
        }

        $ffArgs += @('-c:v','libx264','-preset','veryfast','-crf','18','-profile:v','high','-level','4.0',
                   '-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart',$dest)

        Write-Host ("  [{0}/{1}] {2}" -f $i, $clips.Count, $c.Name)
        $prevErr = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        & ffmpeg @ffArgs 2>&1 | ForEach-Object { Write-Host "      $_" -ForegroundColor DarkGray }
        $code = $LASTEXITCODE
        $ErrorActionPreference = $prevErr
        if ($code -ne 0) { throw "ffmpeg failed on $($c.Name) (exit $code)" }
        if (-not (Test-Path -LiteralPath $dest)) { throw "Normalization produced no file for $($c.Name)" }

        $normFiles += $dest
    }

    Write-Host 'Stitching + normalizing loudness...' -ForegroundColor Cyan
    $listFile = Join-Path $tmp 'list.txt'
    $listLines = $normFiles | ForEach-Object { "file '" + ($_ -replace '\\', '/') + "'" }
    Set-Content -LiteralPath $listFile -Value $listLines -Encoding ASCII

    $fadeOut = 0.4
    $total = 0
    foreach ($n in $normFiles) { $total += (Get-Duration $n) }
    $fadeStart = [math]::Max(0, $total - $fadeOut)

    $fadeAt = [math]::Round($fadeStart,3)
    $afade = "afade=t=out:st=${fadeAt}:d=$fadeOut"
    $afFinal = "loudnorm=I=${Lufs}:TP=-1.5:LRA=11,$afade"
    $vfFinal = "fade=t=out:st=${fadeAt}:d=$fadeOut"

    $prevErr = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'

    if ($Music) {
        if (-not (Test-Path -LiteralPath $Music)) { throw "Music file not found: $Music" }
        Write-Host 'Mixing music bed with ducking...' -ForegroundColor Cyan

        $bedLufs = $Lufs + $MusicDb
        $mixFc = "[0:a]loudnorm=I=${Lufs}:TP=-1.5:LRA=11,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[voice][side];" +
                 "[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo," +
                 "loudnorm=I=${bedLufs}:TP=-6:LRA=7[bed];" +
                 "[bed][side]sidechaincompress=threshold=0.05:ratio=2:attack=20:release=500[ducked];" +
                 "[voice][ducked]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[mix]"

        # Render the mix once, measure it, then apply one linear gain. A single
        # dynamic loudnorm pass on a mix that has quiet stretches misses -14 LUFS.
        $mixWav = Join-Path $tmp 'mix.wav'
        & ffmpeg -hide_banner -v error -y -f concat -safe 0 -i $listFile -stream_loop -1 -i $Music `
            -filter_complex $mixFc -map '[mix]' -c:a pcm_s16le $mixWav 2>&1 |
            ForEach-Object { Write-Host "      $_" -ForegroundColor DarkGray }
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $mixWav)) {
            throw "Could not build the music mix (exit $LASTEXITCODE)"
        }

        $measure = (& ffmpeg -hide_banner -v info -nostats -i $mixWav `
            -af "$afade,loudnorm=I=${Lufs}:TP=-1.5:LRA=11:print_format=json" -f null NUL 2>&1) -join "`n"
        $jsonMatch = [regex]::Match($measure, '(?s)\{\s*"input_i".*?\}')
        if (-not $jsonMatch.Success) { throw 'Could not measure the music mix loudness' }
        $loud = $jsonMatch.Value | ConvertFrom-Json

        # One static gain from the measured mix. Loudnorm's own gain pass has
        # proven unreliable on mixes with quiet stretches, a fixed gain is not.
        $gain = [math]::Min(
            ([double]$Lufs - [double]$loud.input_i),
            (-1.5 - [double]$loud.input_tp)
        )
        $gainDb = [math]::Round($gain, 2)
        Write-Host ("  Mix measured {0} LUFS, applying {1} dB" -f $loud.input_i, $gainDb) -ForegroundColor DarkGray
        $fc = $mixFc + ";[mix]volume=${gainDb}dB,$afade[aud]"

        $finalArgs = @('-hide_banner','-v','error','-y',
            '-f','concat','-safe','0','-i',$listFile,
            '-stream_loop','-1','-i',$Music,
            '-filter_complex',$fc,
            '-map','0:v','-map','[aud]',
            '-vf',$vfFinal,
            '-c:v','libx264','-preset','veryfast','-crf','18','-profile:v','high','-level','4.0',
            '-c:a','aac','-b:a','192k','-ar','48000','-ac','2',
            '-shortest','-movflags','+faststart',$output)
    } else {
        $finalArgs = @('-hide_banner','-v','error','-y',
            '-f','concat','-safe','0','-i',$listFile,
            '-af',$afFinal,'-vf',$vfFinal,
            '-c:v','libx264','-preset','veryfast','-crf','18','-profile:v','high','-level','4.0',
            '-c:a','aac','-b:a','192k','-ar','48000','-ac','2',
            '-movflags','+faststart',$output)
    }

    & ffmpeg @finalArgs 2>&1 |
        ForEach-Object { Write-Host "      $_" -ForegroundColor DarkGray }
    $code = $LASTEXITCODE
    $ErrorActionPreference = $prevErr
    if ($code -ne 0) {
        if (Test-Path -LiteralPath $output) { Remove-Item -LiteralPath $output -Force -ErrorAction SilentlyContinue }
        throw "Concat/loudnorm failed (exit $code)"
    }
    if (-not (Test-Path -LiteralPath $output)) { throw "Render produced no output: $output" }

    if ($KeepNormalized) {
        $keepDir = Join-Path $outDir "_norm_$Name"
        New-Item -ItemType Directory -Force -Path $keepDir | Out-Null
        Copy-Item $normFiles $keepDir
        Write-Host "  normalized clips kept in: $keepDir" -ForegroundColor DarkGray
    }

    Write-Host ''
    Write-Host 'Done.' -ForegroundColor Green
    Write-Host ("  File    : {0}" -f $output)
    Write-Host ("  Duration: {0:N1}s  ({1:N1} min)" -f $total, ($total / 60))
    Write-Host ("  Size    : {0:N1} MB" -f ((Get-Item -LiteralPath $output).Length / 1MB))
}
finally {
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
