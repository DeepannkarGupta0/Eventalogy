# Eventology Minimalist Video & Motion Style Guide (`STYLE.md`)

Use this file as the **strict visual & editing contract** for `video-use`, `HyperFrames`, `MoneyPrinterTurbo`, and `ComfyUI` B-roll prompts.

---

## 1. Color Palette (Locked to Eventology App)

Never use neon colors, rainbow gradients, or high-saturation backgrounds. Stay restrained, editorial, and dark-luxury:

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-primary` | `#070709` | Deepest Midnight canvas / letterbox / intro & outro cards |
| `--bg-surface` | `#141416` | Elevated Midnight cards, lower-third panels, callout boxes |
| `--bg-surface-2` | `#1F1F22` | Subtle secondary pills / dividers |
| `--border-glass` | `rgba(255, 255, 255, 0.10)` | `1px solid` hairline card borders |
| `--text-primary` | `#F9FAFB` | Primary headlines & clean captions |
| `--text-secondary` | `#9CA3AF` | Subtitles, city/venue metadata, dates, handles |
| `--accent-gold` | `#FFD700` | **Use sparingly (<5% of frame):** active caption word, thin rule, or single CTA dot/badge |
| `--accent-champagne` | `#FFF0A8` | Soft warm highlight for secondary emphasis |

---

## 2. Typography & Captions

- **Font Family:** Clean geometric sans-serif (`BeVietnamPro` / `Inter` / `Plus Jakarta Sans`).
- **Weights:** `600` (SemiBold) for headlines, `400–500` for metadata & captions. Never use heavy cartoon/comic fonts or thick black outlines.
- **Captions (`video-use` / `MoneyPrinterTurbo`):**
  - 2–4 words per chunk, sentence-case or clean uppercase, bottom-safe zone (`75%`–`82%` height).
  - `#F9FAFB` text on a subtle `rgba(20, 20, 22, 0.72)` pill with `1px solid rgba(255, 255, 255, 0.10)` border, or clean `#F9FAFB` with `#FFD700` active-word highlight.
  - **Forbidden:** Bouncing/shaking text, neon stroke glows, emoji spam.

---

## 3. Motion, Pacing & Transitions

- **Aspect Ratio:** `9:16` (`1080×1920`, `30fps`, `yuv420p`) for Reels & Shorts.
- **Easing:** Smooth deceleration (`cubic-bezier(0.22, 1, 0.36, 1)`) — no linear robotic slides or bouncy overshoot springs.
- **Camera / Image Motion:** Slow, calm **1.00 → 1.05** Ken Burns push-in over 2.5–4 seconds.
- **Cuts & Transitions:** Clean straight cuts (`0ms`) or subtle `180ms` cross-dissolve. **Forbidden:** whip-pans, glitch shakes, spin transitions, flashbangs.
- **Audio:**
  - Speech normalized to `-14 LUFS`, `30ms` micro-fades on every cut boundary.
  - Background music (`assets/music/calm-piano-leberch.mp3` or ambient lo-fi/piano) ducked to `-26 LUFS` underneath speech.

---

## 4. Color Grading (FFmpeg / Raw Footage)

Keep footage **natural, slightly desaturated, and cohesive** with `#070709`:
- Slight contrast lift, gentle warm highlights, `-10%` to `-15%` saturation on overly bright phone clips so venue lighting feels editorial rather than oversaturated.

---

## 5. AI B-Roll Prompt Suffix (ComfyUI: FLUX.1 Schnell / Wan 2.1 1.3B)

Append this to image/video generation prompts so generated B-roll matches Eventology:

> `editorial luxury minimalism, muted neutral tones, soft natural lighting, warm champagne and deep charcoal shadows, 35mm architectural photography, shallow depth of field, calm subtle motion, no neon, no oversaturated colors`
