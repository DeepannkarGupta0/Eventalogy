# Daily loop

1. Film random things. Phone, handheld, daylight, no setup.
2. Dump the clips into `Stock Videos\<date>\`
3. Run one command.
4. Upload.

That is the whole thing.

## The command

```powershell
cd "D:\All Videos"
powershell -ExecutionPolicy Bypass -File .\make-reel.ps1 -Folder "Stock Videos\07dec" -Name "07dec-chaos"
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
