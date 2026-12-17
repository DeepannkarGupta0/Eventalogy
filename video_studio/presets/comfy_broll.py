"""Submit minimalist Eventology B-roll image/video prompts to a running ComfyUI server."""

from __future__ import annotations

import argparse
import json
import random
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

PRESETS_DIR = Path(__file__).resolve().parent
STUDIO_ROOT = PRESETS_DIR.parent
DEFAULT_OUT_DIR = STUDIO_ROOT / "Stock Videos" / "ai_broll"

STYLE_SUFFIX = (
    "editorial luxury minimalism, muted neutral tones, soft natural lighting, "
    "warm champagne and deep charcoal shadows, 35mm architectural photography, "
    "shallow depth of field, calm subtle motion, no neon, no oversaturated colors"
)


def _http_json(url: str, payload: dict | None = None) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if payload is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _download_output(base_url: str, file_info: dict, out_dir: Path) -> Path:
    query = urllib.parse.urlencode({
        "filename": file_info["filename"],
        "subfolder": file_info.get("subfolder", ""),
        "type": file_info.get("type", "output"),
    })
    url = f"{base_url}/view?{query}"
    out_dir.mkdir(parents=True, exist_ok=True)
    dest = out_dir / file_info["filename"]
    with urllib.request.urlopen(url, timeout=60) as resp:
        dest.write_bytes(resp.read())
    return dest


def generate_broll(
    kind: str,
    prompt: str,
    server: str = "http://127.0.0.1:8188",
    out_dir: Path = DEFAULT_OUT_DIR,
    seed: int | None = None,
    apply_style: bool = True,
    timeout_s: int = 900,
) -> list[Path]:
    wf_name = "comfy_flux_schnell_api.json" if kind == "image" else "comfy_wan_1.3b_api.json"
    workflow = json.loads((PRESETS_DIR / wf_name).read_text(encoding="utf-8"))

    full_prompt = f"{prompt.strip()}, {STYLE_SUFFIX}" if apply_style else prompt.strip()
    actual_seed = seed if seed is not None else random.randint(1, 2**31 - 1)

    if kind == "image":
        workflow["4"]["inputs"]["text"] = full_prompt
        workflow["8"]["inputs"]["seed"] = actual_seed
    else:
        workflow["5"]["inputs"]["text"] = full_prompt
        workflow["8"]["inputs"]["seed"] = actual_seed

    try:
        queued = _http_json(f"{server}/prompt", {"prompt": workflow})
    except urllib.error.URLError as exc:
        raise RuntimeError(
            f"Cannot reach ComfyUI at {server}. Launch it first via "
            "`run-pipeline.ps1 -Mode comfyui`."
        ) from exc

    prompt_id = queued["prompt_id"]
    print(f"Queued {kind} job {prompt_id} (seed={actual_seed})", flush=True)

    deadline = time.time() + timeout_s
    while time.time() < deadline:
        history = _http_json(f"{server}/history/{prompt_id}")
        if prompt_id in history:
            outputs = history[prompt_id].get("outputs", {})
            saved: list[Path] = []
            for node_out in outputs.values():
                for key in ("images", "gifs"):
                    for item in node_out.get(key, []):
                        saved.append(_download_output(server, item, out_dir))
            return saved
        time.sleep(2.0)

    raise TimeoutError(f"ComfyUI job {prompt_id} timed out after {timeout_s}s")


def main() -> None:
    ap = argparse.ArgumentParser(description="Generate minimalist Eventology B-roll via ComfyUI API.")
    ap.add_argument("--type", choices=["image", "video"], default="image")
    ap.add_argument("--prompt", required=True, help="Scene description")
    ap.add_argument("--server", default="http://127.0.0.1:8188")
    ap.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    ap.add_argument("--seed", type=int, default=None)
    ap.add_argument("--no-style-suffix", action="store_true")
    args = ap.parse_args()

    files = generate_broll(
        kind=args.type,
        prompt=args.prompt,
        server=args.server,
        out_dir=args.out_dir,
        seed=args.seed,
        apply_style=not args.no_style_suffix,
    )
    for f in files:
        print(f"Saved: {f}")


if __name__ == "__main__":
    main()
