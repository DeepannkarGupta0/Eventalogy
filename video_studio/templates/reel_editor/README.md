# 07dec — Gyaan reel

Custom edit built from `Stock Videos\07dec`. Not part of `make-reel.ps1` — this one has a
hand-cut timeline, captions, a grade, sound design and a synthesized music bed.

## Rebuild

```powershell
cd "D:\All Videos\projects\07dec"
uv run --python 3.12 --with numpy python build.py all
```

Stages:

- `audio` — cleans each VO take, matches their tone, builds music + SFX, mixes and masters.
- `video_v` — encodes the shots, burns captions, muxes the audio, writes the SRT.
- `all` — both.

Everything is regenerated into `tmp\`; delete that folder any time.

## Outputs

- `Exported Videos\reels\07dec-reel.mp4`
- `Exported Videos\07dec-reel.srt`
- `Exported Videos\07dec-reel-thumbnail.jpg`
- `Exported Videos\07dec-reel-UPLOAD.md`

## How the edit is put together

The source clips are 1920x1080 coded with a -90 rotation, so they display as portrait
1080x1920. ffmpeg autorotates before the filters, and the whole timeline is built vertical.

6 shots, 36.6 seconds, no reused B-roll:

- **Hook (0–3.7s):** two desk shots — laptop/Instagram, then hand/desk — under
  `Instagram kholta hu / ghar pe baithta hu`. Face lands at 3.7s.
- **Turn (3.7–11.7s):** `192543` in one take.
- **Honest (11.7–18.5s):** `192616`, straight take.
- **Pivot (18.5–29.1s):** `192856` side angle, straight take.
- **Land (29.1–35.4s):** `193030` — "ye channel gyaan nahi dega… chalo", then he walks out.
- **End card:** `day one. or whatever.` in Anton.

Transitions are plain hard cuts: no flashes, no whooshes, no punches, no freeze-frame.

The cut uses only the first two hook lines from the 20s VO. The rest of that file
(`kuch bhi try… gyaan x3 / har jagah / discipline / 5 AM / consistency is key`) is left
out because there is no matching footage. It stays in `transcript.md` if you want it back.

Music is "Calm Piano" by leberch (Pixabay License, no attribution required), trimmed from
20s in and faded. Captions use Poppins Bold; the end card uses Anton. Both are in `fonts/`.

## Tweaking

- `SHOTS` — shot list: start, source, source in, duration, zoom, crop centre.
- `VOS` — voice segments: source, in, out, timeline position.
- `CUES` — captions: start, end, text. `GOLD` / `WHITE` are inline ASS colour tags.
- `GRADE` — the ffmpeg filter chain (same on every shot).
- `AUDIO_CHAIN` — per-take cleanup. `match_eq()` then pulls every take toward one
  speech balance so cuts do not change tone.

The audio master is a measured static gain plus an oversampled limiter, because ffmpeg's
dynamic loudnorm undershoots on mixes with quiet stretches.
