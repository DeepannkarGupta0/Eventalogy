"""Generate .cube 3D LUT files from Eventology FFmpeg color-grade presets."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path

PRESETS_PATH = Path(__file__).resolve().parent / "color_grades.json"
DEFAULT_OUT_DIR = Path(__file__).resolve().parent / "luts"


def _strip_spatial_filters(ffmpeg_filter: str) -> str:
    """Remove spatial filters (like unsharp) that cannot be baked into a 1D/3D LUT."""
    parts = [p.strip() for p in ffmpeg_filter.split(",") if p.strip()]
    color_only = [p for p in parts if not p.startswith("unsharp")]
    return ",".join(color_only)


def _export_cube_via_ffmpeg(
    filter_expr: str,
    out_path: Path,
    hald_level: int = 4,
) -> None:
    """Evaluate an FFmpeg color filter on haldclutsrc and write a .cube 3D LUT.

    hald_level=4 produces a 16x16x16 3D LUT (64x64 Hald image, 4096 entries).
    hald_level=5 produces a 25x25x25 3D LUT (125x125 Hald image, 15625 entries).
    """
    lut_size = hald_level * hald_level
    clean_filter = _strip_spatial_filters(filter_expr)
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        f"haldclutsrc={hald_level}",
    ]
    if clean_filter:
        cmd += ["-vf", clean_filter]
    cmd += ["-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]

    proc = subprocess.run(cmd, capture_output=True, check=False)
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"ffmpeg failed for {out_path.name}: {err}")

    expected_bytes = (lut_size ** 3) * 3
    raw = proc.stdout
    if len(raw) != expected_bytes:
        raise RuntimeError(
            f"Unexpected haldclut output size: got {len(raw)} bytes, expected {expected_bytes}"
        )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f'TITLE "{out_path.stem}"',
        f"LUT_3D_SIZE {lut_size}",
        "DOMAIN_MIN 0.0 0.0 0.0",
        "DOMAIN_MAX 1.0 1.0 1.0",
    ]
    # haldclutsrc stores pixels in R-fastest, G-next, B-slowest order — matching .cube!
    for idx in range(0, expected_bytes, 3):
        r = raw[idx] / 255.0
        g = raw[idx + 1] / 255.0
        b = raw[idx + 2] / 255.0
        lines.append(f"{r:.6f} {g:.6f} {b:.6f}")

    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def generate_all_luts(
    presets_path: Path = PRESETS_PATH,
    out_dir: Path = DEFAULT_OUT_DIR,
    preset_name: str | None = None,
    hald_level: int = 4,
) -> list[Path]:
    """Export .cube LUTs for one or all presets in color_grades.json."""
    data = json.loads(presets_path.read_text(encoding="utf-8"))
    presets: dict = data.get("presets", {})
    if preset_name:
        if preset_name not in presets:
            raise KeyError(f"Unknown preset '{preset_name}'. Available: {list(presets)}")
        targets = {preset_name: presets[preset_name]}
    else:
        targets = presets

    written: list[Path] = []
    for name, cfg in targets.items():
        safe_name = re.sub(r"[^a-zA-Z0-9_-]", "_", name)
        out_path = out_dir / f"{safe_name}.cube"
        _export_cube_via_ffmpeg(cfg["ffmpeg_filter"], out_path, hald_level=hald_level)
        written.append(out_path)
    return written


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export Eventology color-grade presets to .cube 3D LUTs."
    )
    parser.add_argument("--preset", help="Single preset name to export (default: all).")
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help="Output directory for .cube files.",
    )
    parser.add_argument(
        "--hald-level",
        type=int,
        default=4,
        choices=[4, 5, 6],
        help="Hald CLUT level (4 -> 16^3 LUT, 5 -> 25^3 LUT, 6 -> 36^3 LUT).",
    )
    args = parser.parse_args()

    paths = generate_all_luts(
        out_dir=args.out_dir,
        preset_name=args.preset,
        hald_level=args.hald_level,
    )
    for p in paths:
        print(f"Generated: {p}")


if __name__ == "__main__":
    main()
