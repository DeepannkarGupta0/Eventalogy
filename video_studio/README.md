# Daily loop

1. Film random things. Phone, handheld, daylight, no setup.
2. Dump the clips into `Stock Videos\<date>\`
3. Run one command.
4. Upload.

That is the whole thing.

## The command

```powershell
cd "d:\Projects\Eventology\video_studio"
powershell -ExecutionPolicy Bypass -File .\make-reel.ps1 -Folder "Stock Videos\my-shoot" -Name "event-reel"
```

Output lands in `Exported Videos\reels\<Name>.mp4`, ready for Instagram Reels and YouTube Shorts.

With background music:

```powershell
powershell -ExecutionPolicy Bypass -File .\make-reel.ps1 -Folder "Stock Videos\07dec" -Name "07dec-chaos" -Music "assets\music\calm-track.mp3"
```

First time running PowerShell scripts on your machine you may need to allow it once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## What it does for you

- Any clip shape is fine. Vertical stays vertical, landscape gets a blurred background behind it, weird aspect ratios get centred. Nothing gets squashed or letterboxed with black bars.
- Stitches every clip in filename order. Name them `01-`, `02-`, `03-` and you control the sequence.
- Forces 1080x1920, 30fps, yuv420p, High profile, faststart. This is what both platforms want.
- Normalises audio to -14 LUFS. Same loudness every upload, so nothing sounds quiet next to everyone else.
- Re-normalises the final mix after the music bed is added, so adding music does not drop your loudness.
- Fades out picture and sound at the end so it does not stop dead.
- Clips with no audio get a silent track instead of breaking the render.

## Settings

| Flag | Default | Use |
|---|---|---|
| `-Folder` | required | folder of clips to stitch |
| `-Name` | timestamp | output filename |
| `-Grade` | `editorial-neutral` | Eventology preset from `presets\color_grades.json` (`editorial-neutral`, `eventology-midnight`, `warm-champagne`, `soft-filmic`, `monochrome-editorial`) |
| `-Lut` | none | path to a `.cube` 3D LUT (uses FFmpeg `lut3d`) |
| `-NoGrade` | off | disable color grading |
| `-AutoCut` | off | strip dead air/silence per clip via `auto-editor` before normalization |
| `-Music` | none | path to a music file; loops to cover the reel |
| `-MusicDb` | -12 | bed level relative to voice (more negative = quieter) |
| `-Lufs` | -14 | loudness target |
| `-KeepNormalized` | off | keeps the per-clip intermediates |

## Music

The bed is normalised to -26 LUFS and ducked under your voice, so it sits underneath speech instead of fighting it. Any length file works — it loops.

Keep tracks in `assets\music\`. Use the same one for a while so your reels feel like a series.

**Licensing matters.** YouTube Content ID will mute a video over a claimed track, and Instagram will pull the audio. Only use music you actually have the right to use.

## Notes

- Clips are sorted by filename, not by date. Prefix with numbers.
- Everything is re-encoded, so a 10-clip reel takes a few minutes. That is fine. Start it, walk away.
- Already have music or a voiceover? Drop the audio file in and it still works, the loudness pass handles it.

## Rules that actually matter

- Record before you open anything else. 60 seconds minimum.
- One reel per session. Not four versions of it.
- Editing past 20 minutes means you are hiding. Ship it.
- Boring day? Post it anyway. Raw and honest beats polished and absent.

---

# Eventology Video Studio Web Dashboard

Launch the unified Streamlit dashboard (`#070709` / `#141416` / `#F9FAFB` / `#FFD700` theme):

```powershell
cd d:\Projects\Eventology\video_studio
powershell -ExecutionPolicy Bypass -File .\start-studio.ps1
```

Opens on `http://localhost:8502` with tabs for:
- **Raw Reel Studio:** Browse/upload clips in `Stock Videos\`, fetch reference clips via `yt-dlp` (with optional `scenedetect`), pick a `presets\color_grades.json` look or `.cube` LUT (exportable via `presets\generate_luts.py`), toggle `-AutoCut`, and render via `make-reel.ps1`.
- **AI Reel (MoneyPrinterTurbo):** Run `generate-ai-reel.ps1` with `STYLE.md` captions.
- **Pipeline & Automation:** Run `video-use` local Whisper transcription, `HyperFrames` renders, `ComfyUI`, and `n8n` / `Postiz` Docker automation.
- **Exported Reels:** Preview and download rendered reels from `Exported Videos\reels\`.

---

# Automated AI Video Studio (MoneyPrinterTurbo)

`MoneyPrinterTurbo` is installed in `video_studio\MoneyPrinterTurbo` with an Eventology launcher at `generate-ai-reel.ps1`.

## Quick Start

1. **WebUI (visual studio on `http://localhost:8501`)**:
   ```powershell
   cd d:\Projects\Eventology\video_studio
   powershell -ExecutionPolicy Bypass -File .\generate-ai-reel.ps1 -WebUI
   ```
2. **REST API (`http://localhost:8080`)**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\generate-ai-reel.ps1 -Api
   ```
3. **1-Command AI Reel from CLI (local clips/photos + Edge TTS + word-by-word captions + BGM)**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\generate-ai-reel.ps1 -Source local -Materials "Stock Videos\07dec" -Script "Planning a wedding or corporate event? Discover verified venues and vendors across India on Eventology." -WordByWord
   ```
4. **Full AI Script + Stock/AI Video Generation**:
   Add your LLM key (OpenAI / Gemini / Ollama) and stock/video key (Pexels / Pixabay / WaveSpeed / Seedance) to `MoneyPrinterTurbo\config.toml`, then run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\generate-ai-reel.ps1 -Subject "Top 5 Luxury Wedding Venues in Raipur" -WordByWord
   ```

---

# Minimalist AI Video Stack (8 GB VRAM Ready)

All tools below are installed locally in `video_studio\`:

- **[STYLE.md](STYLE.md)** — Locked to Eventology's dark-luxury minimalist palette (`#070709`, `#141416`, `#F9FAFB`, `#9CA3AF`, `#FFD700`).
- **3D LUTs & Color Grades (`presets\`)** — 5 minimalist FFmpeg presets (`presets\color_grades.json`) and pre-baked `25×25×25` `.cube` LUTs (`presets\luts\*.cube`, regenerable via `presets\generate_luts.py`).
- **`hyperframes`** (`0.9.107` CLI installed globally + repo at `video_studio\hyperframes`) — HTML/CSS/GSAP → MP4 motion graphics & promo cards.
- **`video-use`** (`video_studio\video-use\.venv`) — Conversational rough-cut, silence/filler removal, minimalist color grade, and captioning (`SKILL.md` + `helpers\`), with automatic offline `faster-whisper` fallback (`helpers\local_whisper_scribe.py`) when `ELEVENLABS_API_KEY` is unset.
- **`ComfyUI`** (`video_studio\ComfyUI\.venv` with CUDA PyTorch 2.6 + `ComfyUI-GGUF` + `ComfyUI-VideoHelperSuite`) — Launch with `.\run-pipeline.ps1 -Mode comfyui` (or `.\.venv\Scripts\python.exe main.py --highvram`).
  - **Installed 8 GB VRAM RTX 4060 models:** `unet\flux1-schnell-Q4_K_S.gguf` (`720×1280` images via `presets\comfy_flux_schnell_api.json`) and `diffusion_models\wan2.1_t2v_1.3B_bf16.safetensors` (`480×832` B-roll via `presets\comfy_wan_1.3b_api.json`).
  - **Generate minimalist B-roll via CLI or Studio UI:**
    ```powershell
    .\MoneyPrinterTurbo\.venv\Scripts\python.exe .\presets\comfy_broll.py --type image --prompt "Luxury outdoor wedding mandap at twilight"
    ```
- **Sequential Pipeline & Docker Publishing (`run-pipeline.ps1` + `docker-compose.automation.yml`)**:
  - Run stages sequentially to stay within 15 GB RAM: `-Mode ai-reel`, `-Mode raw-edit`, `-Mode hyperframes`, `-Mode comfyui`, `-Mode automation`.
  - **n8n** (`http://localhost:5678`) + **Postiz** (`http://localhost:5000`) run via Docker Compose with `Exported Videos` mounted at `/data/exported_videos`.
- **`AI-B-roll`** (`video_studio\AI-B-roll`) — Whisper + LLM + Pexels automated B-roll reference notebook.

