"""Eventology Automated Video Studio — Streamlit Dashboard."""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime
from pathlib import Path

import streamlit as st

STUDIO_ROOT = Path(__file__).resolve().parent
STOCK_DIR = STUDIO_ROOT / "Stock Videos"
EXPORT_REELS_DIR = STUDIO_ROOT / "Exported Videos" / "reels"
ASSETS_MUSIC_DIR = STUDIO_ROOT / "assets" / "music"
PRESETS_PATH = STUDIO_ROOT / "presets" / "color_grades.json"
LUTS_DIR = STUDIO_ROOT / "presets" / "luts"
VENV_SCRIPTS = STUDIO_ROOT / "MoneyPrinterTurbo" / ".venv" / "Scripts"


def _resolve_cli(name: str) -> str:
    candidate = VENV_SCRIPTS / f"{name}.exe"
    return str(candidate) if candidate.exists() else name


def _load_color_presets() -> tuple[str, dict[str, dict]]:
    if not PRESETS_PATH.exists():
        return "editorial-neutral", {}
    data = json.loads(PRESETS_PATH.read_text(encoding="utf-8"))
    return data.get("default", "editorial-neutral"), data.get("presets", {})


def _list_stock_folders() -> list[Path]:
    STOCK_DIR.mkdir(parents=True, exist_ok=True)
    folders = [p for p in sorted(STOCK_DIR.iterdir()) if p.is_dir()]
    return folders


def _list_music_files() -> list[Path]:
    if not ASSETS_MUSIC_DIR.exists():
        return []
    exts = {".mp3", ".wav", ".m4a", ".aac", ".flac"}
    return [p for p in sorted(ASSETS_MUSIC_DIR.iterdir()) if p.is_file() and p.suffix.lower() in exts]


def _list_cube_luts() -> list[Path]:
    if not LUTS_DIR.exists():
        return []
    return sorted(LUTS_DIR.glob("*.cube"))


def _list_exported_reels() -> list[Path]:
    EXPORT_REELS_DIR.mkdir(parents=True, exist_ok=True)
    return sorted(
        EXPORT_REELS_DIR.glob("*.mp4"),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )


def _run_cmd(cmd: list[str], cwd: Path = STUDIO_ROOT) -> tuple[int, str]:
    proc = subprocess.run(
        cmd,
        cwd=str(cwd),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    output = "\n".join(part for part in (proc.stdout.strip(), proc.stderr.strip()) if part)
    return proc.returncode, output


def _inject_eventology_theme() -> None:
    st.markdown(
        """
        <style>
        :root {
            --bg-primary: #070709;
            --bg-surface: #141416;
            --bg-surface-2: #1F1F22;
            --border-glass: rgba(255, 255, 255, 0.10);
            --text-primary: #F9FAFB;
            --text-secondary: #9CA3AF;
            --accent-gold: #FFD700;
            --accent-champagne: #FFF0A8;
        }
        .stApp, [data-testid="stAppViewContainer"], [data-testid="stHeader"] {
            background-color: #070709 !important;
            color: #F9FAFB !important;
        }
        [data-testid="stSidebar"] {
            background-color: #141416 !important;
            border-right: 1px solid rgba(255, 255, 255, 0.10);
        }
        h1, h2, h3, h4, label, p, span, div {
            color: #F9FAFB;
        }
        .ev-subtitle {
            color: #9CA3AF !important;
            font-size: 0.92rem;
            margin-top: -0.5rem;
            margin-bottom: 1.25rem;
        }
        .ev-card {
            background-color: #141416;
            border: 1px solid rgba(255, 255, 255, 0.10);
            border-radius: 10px;
            padding: 1rem 1.2rem;
            margin-bottom: 1rem;
        }
        .ev-gold {
            color: #FFD700 !important;
            font-weight: 600;
        }
        .stButton > button {
            background-color: #141416 !important;
            color: #F9FAFB !important;
            border: 1px solid rgba(255, 255, 255, 0.14) !important;
            border-radius: 8px !important;
            transition: border-color 180ms cubic-bezier(0.22, 1, 0.36, 1),
                        background-color 180ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .stButton > button:hover {
            border-color: #FFD700 !important;
            color: #FFD700 !important;
            background-color: #1F1F22 !important;
        }
        .stButton > button[kind="primary"] {
            background-color: #FFD700 !important;
            color: #070709 !important;
            border: 1px solid #FFD700 !important;
            font-weight: 600 !important;
        }
        .stButton > button[kind="primary"]:hover {
            background-color: #FFF0A8 !important;
            color: #070709 !important;
        }
        [data-baseweb="tab-list"] {
            gap: 0.5rem;
            border-bottom: 1px solid rgba(255, 255, 255, 0.10);
        }
        [data-baseweb="tab"] {
            background-color: transparent !important;
            color: #9CA3AF !important;
        }
        [aria-selected="true"] {
            color: #FFD700 !important;
            border-bottom-color: #FFD700 !important;
        }
        .stTextInput input, .stTextArea textarea, .stSelectbox div[data-baseweb="select"] > div,
        .stNumberInput input {
            background-color: #141416 !important;
            color: #F9FAFB !important;
            border: 1px solid rgba(255, 255, 255, 0.10) !important;
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def _render_raw_reel_tab() -> None:
    st.subheader("Raw Reel Studio")
    st.markdown(
        '<p class="ev-subtitle">Stitch phone/raw clips into 1080×1920 30fps reels with '
        'STYLE.md grading, -14 LUFS loudness, and optional auto-editor silence removal.</p>',
        unsafe_allow_html=True,
    )

    col_left, col_right = st.columns([1.15, 1], gap="large")

    with col_left:
        st.markdown('<div class="ev-card">', unsafe_allow_html=True)
        st.markdown("**1. Source Clips (`Stock Videos\\`)**")

        folders = _list_stock_folders()
        folder_names = [f.name for f in folders]
        new_folder = st.text_input("Create new shoot folder (optional)", placeholder="e.g. raipur-venue-shoot")
        if new_folder.strip() and st.button("Create Shoot Folder"):
            target = STOCK_DIR / new_folder.strip()
            target.mkdir(parents=True, exist_ok=True)
            st.success(f"Created `Stock Videos\\{target.name}`")
            st.rerun()

        if not folder_names:
            st.info("No shoot folders yet in `Stock Videos\\`. Create one above to begin.")
            selected_folder_name = ""
        else:
            selected_folder_name = st.selectbox("Select shoot folder", folder_names)

        if selected_folder_name:
            shoot_dir = STOCK_DIR / selected_folder_name
            clips = sorted(
                p for p in shoot_dir.glob("*.mp4")
                if not p.name.startswith("_norm_") and not p.name.startswith("reel-")
            )
            st.caption(f"{len(clips)} `.mp4` clip(s) in `Stock Videos\\{selected_folder_name}`")
            if clips:
                for c in clips:
                    size_mb = c.stat().st_size / (1024 * 1024)
                    st.text(f"• {c.name} ({size_mb:.1f} MB)")

            uploaded = st.file_uploader(
                "Upload `.mp4` clips into this folder",
                type=["mp4"],
                accept_multiple_files=True,
            )
            if uploaded:
                for uf in uploaded:
                    (shoot_dir / uf.name).write_bytes(uf.getbuffer())
                st.success(f"Saved {len(uploaded)} clip(s) to `Stock Videos\\{selected_folder_name}`.")
                st.rerun()

        with st.expander("Fetch Reference Clip via yt-dlp"):
            ref_url = st.text_input("Video URL (YouTube / Instagram / etc.)", key="ytdlp_url")
            ref_target = selected_folder_name or "references"
            split_scenes = st.checkbox("Auto-split scenes with PySceneDetect after download", value=False)
            if st.button("Download Reference Clip", disabled=not ref_url.strip()):
                dest_dir = STOCK_DIR / ref_target
                dest_dir.mkdir(parents=True, exist_ok=True)
                ytdlp_exe = _resolve_cli("yt-dlp")
                cmd = [
                    ytdlp_exe,
                    "-S", "vcodec:h264,acodec:m4a",
                    "--merge-output-format", "mp4",
                    "-o", str(dest_dir / "%(title).60s.%(ext)s"),
                    ref_url.strip(),
                ]
                with st.spinner("Downloading reference clip..."):
                    rc, out = _run_cmd(cmd)
                if rc == 0:
                    st.success(f"Downloaded to `Stock Videos\\{ref_target}`")
                    if split_scenes:
                        newest = max(dest_dir.glob("*.mp4"), key=lambda p: p.stat().st_mtime, default=None)
                        if newest:
                            scenedetect_exe = _resolve_cli("scenedetect")
                            s_rc, s_out = _run_cmd(
                                [scenedetect_exe, "-i", str(newest), "detect-content", "split-video", "-o", str(dest_dir)]
                            )
                            st.code(s_out or f"scenedetect exited {s_rc}")
                else:
                    st.error("yt-dlp failed")
                    st.code(out)
        st.markdown("</div>", unsafe_allow_html=True)

    with col_right:
        st.markdown('<div class="ev-card">', unsafe_allow_html=True)
        st.markdown("**2. Grade, Audio & Render (`make-reel.ps1`)**")

        default_grade, presets = _load_color_presets()
        preset_keys = list(presets.keys()) or ["editorial-neutral"]
        default_idx = preset_keys.index(default_grade) if default_grade in preset_keys else 0

        grade_mode = st.radio(
            "Color Grading Mode",
            ["Eventology Preset", "Custom .cube LUT", "No Grade (-NoGrade)"],
            horizontal=True,
        )

        selected_grade = default_grade
        selected_lut = ""
        if grade_mode == "Eventology Preset":
            selected_grade = st.selectbox(
                "Preset",
                preset_keys,
                index=default_idx,
                format_func=lambda k: f"{presets[k].get('label', k)} ({k})" if k in presets else k,
            )
            if selected_grade in presets:
                st.caption(presets[selected_grade].get("description", ""))
        elif grade_mode == "Custom .cube LUT":
            cubes = _list_cube_luts()
            cube_options = [str(p) for p in cubes]
            if cube_options:
                selected_lut = st.selectbox("Select `.cube` from `presets\\luts\\`", cube_options)
            else:
                selected_lut = st.text_input("Path to `.cube` LUT", placeholder="presets\\luts\\eventology-midnight.cube")
            if st.button("Generate `.cube` LUTs from Presets"):
                rc, out = _run_cmd([sys.executable, str(STUDIO_ROOT / "presets" / "generate_luts.py")])
                if rc == 0:
                    st.success("Generated `.cube` LUTs in `presets\\luts\\`")
                    st.rerun()
                else:
                    st.error(out)

        auto_cut = st.checkbox("Strip dead air / silence (`-AutoCut` via `auto-editor`)", value=False)
        keep_norm = st.checkbox("Keep normalized intermediates (`-KeepNormalized`)", value=False)

        music_files = _list_music_files()
        music_labels = ["(None)"] + [str(p.relative_to(STUDIO_ROOT)) for p in music_files]
        selected_music = st.selectbox("Background Music", music_labels, index=1 if len(music_labels) > 1 else 0)
        music_db = st.slider("Music Bed Level (`-MusicDb`, relative to voice)", -24, -4, -12)
        lufs_target = st.number_input("Loudness Target (`-Lufs`)", min_value=-24, max_value=-9, value=-14)
        reel_name = st.text_input("Output Reel Name (`-Name`, optional)", placeholder="e.g. raipur-venue-tour")

        can_render = bool(selected_folder_name)
        if st.button("Render 9:16 Reel", type="primary", disabled=not can_render):
            ps_args = [
                "powershell",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                str(STUDIO_ROOT / "make-reel.ps1"),
                "-Folder",
                f"Stock Videos\\{selected_folder_name}",
                "-Lufs",
                str(int(lufs_target)),
            ]
            if reel_name.strip():
                ps_args += ["-Name", reel_name.strip()]
            if grade_mode == "No Grade (-NoGrade)":
                ps_args.append("-NoGrade")
            elif grade_mode == "Custom .cube LUT" and selected_lut.strip():
                ps_args += ["-Lut", selected_lut.strip()]
            else:
                ps_args += ["-Grade", selected_grade]
            if auto_cut:
                ps_args.append("-AutoCut")
            if keep_norm:
                ps_args.append("-KeepNormalized")
            if selected_music != "(None)":
                ps_args += ["-Music", selected_music, "-MusicDb", str(int(music_db))]

            with st.spinner("Rendering reel with FFmpeg..."):
                rc, out = _run_cmd(ps_args)
            if rc == 0:
                st.success("Reel rendered to `Exported Videos\\reels\\`!")
            else:
                st.error(f"Render failed (exit {rc})")
            if out:
                st.code(out)
        st.markdown("</div>", unsafe_allow_html=True)


def _render_ai_reel_tab() -> None:
    st.subheader("AI Reel Generator (MoneyPrinterTurbo)")
    st.markdown(
        '<p class="ev-subtitle">Generate narrated reels with STYLE.md #F9FAFB/#141416 captions via '
        '<code>generate-ai-reel.ps1</code>.</p>',
        unsafe_allow_html=True,
    )

    with st.form("ai_reel_form"):
        subject = st.text_input("Topic / Subject (`-Subject`)", placeholder="Top 5 Luxury Wedding Venues in Raipur")
        script = st.text_area("Custom Script (`-Script`, optional — bypasses LLM if paired with `-Source local`)")
        c1, c2, c3 = st.columns(3)
        source = c1.selectbox("Source", ["local", "pexels", "pixabay", "coverr", "openai_image", "wavespeed", "volcengine_seedance"])
        aspect = c2.selectbox("Aspect Ratio", ["9:16", "16:9", "1:1"])
        voice = c3.text_input("Voice", value="en-IN-NeerjaNeural-Female")

        folders = [f"Stock Videos\\{f.name}" for f in _list_stock_folders()]
        materials = st.selectbox("Local Materials Folder (`-Materials`)", [""] + folders)

        music_files = _list_music_files()
        music_labels = ["(None)"] + [str(p.relative_to(STUDIO_ROOT)) for p in music_files]
        music = st.selectbox("Background Music", music_labels, index=1 if len(music_labels) > 1 else 0)
        music_vol = st.slider("Music Volume", 0.0, 0.5, 0.18, 0.02)

        c4, c5 = st.columns(2)
        word_by_word = c4.checkbox("Word-by-Word Captions (`-WordByWord`)", value=True)
        no_subs = c5.checkbox("Disable Subtitles (`-NoSubtitles`)", value=False)

        submitted = st.form_submit_button("Generate AI Reel", type="primary")

    if submitted:
        if not subject.strip() and not script.strip():
            st.warning("Provide either `-Subject` or `-Script`.")
            return
        cmd = [
            "powershell", "-ExecutionPolicy", "Bypass",
            "-File", str(STUDIO_ROOT / "generate-ai-reel.ps1"),
            "-Source", source,
            "-Aspect", aspect,
            "-Voice", voice,
            "-MusicVolume", f"{music_vol:.2f}",
        ]
        if subject.strip():
            cmd += ["-Subject", subject.strip()]
        if script.strip():
            cmd += ["-Script", script.strip()]
        if materials:
            cmd += ["-Materials", materials]
        if music != "(None)":
            cmd += ["-Music", music]
        if word_by_word:
            cmd.append("-WordByWord")
        if no_subs:
            cmd.append("-NoSubtitles")

        with st.spinner("Running MoneyPrinterTurbo..."):
            rc, out = _run_cmd(cmd)
        if rc == 0:
            st.success("AI Reel generation finished.")
        else:
            st.error(f"MoneyPrinterTurbo exited {rc}")
        if out:
            st.code(out)


def _render_pipeline_tab() -> None:
    st.subheader("Pipeline & Automation Tools")
    st.markdown(
        '<p class="ev-subtitle">Sequential 8 GB VRAM / 16 GB RAM-safe orchestration for '
        '<code>video-use</code>, <code>HyperFrames</code>, <code>ComfyUI</code>, and <code>n8n</code>/<code>Postiz</code>.</p>',
        unsafe_allow_html=True,
    )

    c1, c2 = st.columns(2, gap="large")

    with c1:
        st.markdown('<div class="ev-card">', unsafe_allow_html=True)
        st.markdown("**`video-use` Local Whisper Transcription**")
        folders = [f.name for f in _list_stock_folders()]
        v_folder = st.selectbox("Shoot folder to transcribe", [""] + folders, key="vu_folder")
        if st.button("Transcribe Folder Clips", disabled=not v_folder):
            shoot_dir = STOCK_DIR / v_folder
            clips = sorted(shoot_dir.glob("*.mp4"))
            if not clips:
                st.warning("No `.mp4` clips in selected folder.")
            else:
                logs = []
                for clip in clips:
                    rc, out = _run_cmd(
                        ["uv", "run", "python", "helpers\\transcribe.py", str(clip), "--edit-dir", str(shoot_dir / "edit")],
                        cwd=STUDIO_ROOT / "video-use",
                    )
                    logs.append(f"[{clip.name} -> exit {rc}]\n{out}")
                st.code("\n\n".join(logs))
        st.markdown("</div>", unsafe_allow_html=True)

        st.markdown('<div class="ev-card">', unsafe_allow_html=True)
        st.markdown("**`HyperFrames` Motion Graphics Render**")
        hf_dir = st.text_input("HyperFrames ProjectDir", placeholder="e.g. templates\\promo-card")
        hf_out = st.text_input("Output MP4", value="out.mp4")
        if st.button("Run HyperFrames Check & Render", disabled=not hf_dir.strip()):
            rc, out = _run_cmd([
                "powershell", "-ExecutionPolicy", "Bypass",
                "-File", str(STUDIO_ROOT / "run-pipeline.ps1"),
                "-Mode", "hyperframes",
                "-ProjectDir", hf_dir.strip(),
                "-OutFile", hf_out.strip() or "out.mp4",
            ])
            st.code(out or f"Exited {rc}")
        st.markdown("</div>", unsafe_allow_html=True)

    with c2:
        st.markdown('<div class="ev-card">', unsafe_allow_html=True)
        st.markdown("**`ComfyUI` B-Roll Server (`--highvram`, 8 GB RTX 4060)**")
        st.caption("Runs on http://127.0.0.1:8188. Models ready: FLUX.1 Schnell (Q4_K_S) & Wan 2.1 (1.3B).")
        if st.button("Launch ComfyUI in New Window"):
            subprocess.Popen(
                [
                    "powershell", "-NoExit", "-ExecutionPolicy", "Bypass",
                    "-File", str(STUDIO_ROOT / "run-pipeline.ps1"), "-Mode", "comfyui",
                ],
                cwd=str(STUDIO_ROOT),
                creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0),
            )
            st.success("Launched ComfyUI console window.")

        broll_kind = st.radio("Asset Type", ["image", "video"], horizontal=True, key="comfy_kind")
        broll_prompt = st.text_input(
            "Minimalist B-Roll Prompt (`STYLE.md` suffix auto-applied)",
            placeholder="e.g. Intimate outdoor wedding mandap at dusk, warm candlelight",
        )
        if st.button("Generate B-Roll -> Stock Videos\\ai_broll", disabled=not broll_prompt.strip()):
            with st.spinner("Generating via local ComfyUI API (ensure ComfyUI window is running)..."):
                rc, out = _run_cmd([
                    _resolve_cli("python"),
                    str(STUDIO_ROOT / "presets" / "comfy_broll.py"),
                    "--type", broll_kind,
                    "--prompt", broll_prompt.strip(),
                ])
            if rc == 0:
                st.success("Saved B-roll to `Stock Videos\\ai_broll\\`")
            else:
                st.error("ComfyUI generation failed (make sure ComfyUI is running on :8188).")
            if out:
                st.code(out[-3000:])
        st.markdown("</div>", unsafe_allow_html=True)

        st.markdown('<div class="ev-card">', unsafe_allow_html=True)
        st.markdown("**`n8n` + `Postiz` Docker Automation**")
        st.caption("Requires Docker Desktop running. n8n: `http://localhost:5678` | Postiz: `http://localhost:5000`")
        b1, b2 = st.columns(2)
        if b1.button("Start Automation Stack"):
            rc, out = _run_cmd([
                "powershell", "-ExecutionPolicy", "Bypass",
                "-File", str(STUDIO_ROOT / "run-pipeline.ps1"), "-Mode", "automation",
            ])
            if rc == 0:
                st.success("Automation stack started.")
            else:
                st.error(out)
        if b2.button("Stop Automation Stack"):
            rc, out = _run_cmd([
                "powershell", "-ExecutionPolicy", "Bypass",
                "-File", str(STUDIO_ROOT / "run-pipeline.ps1"), "-Mode", "automation", "-StopAutomation",
            ])
            st.code(out or f"Stopped (exit {rc})")
        st.markdown("</div>", unsafe_allow_html=True)


def _render_exports_tab() -> None:
    st.subheader("Exported Reels (`Exported Videos\\reels\\`)")
    reels = _list_exported_reels()
    if not reels:
        st.info("No exported `.mp4` reels yet. Render one in the Raw Reel Studio or AI Reel tab.")
        return

    for reel in reels:
        stat = reel.stat()
        size_mb = stat.st_size / (1024 * 1024)
        mtime = datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M")
        with st.expander(f"{reel.name}  —  {size_mb:.1f} MB  ({mtime})", expanded=(reel == reels[0])):
            c_vid, c_meta = st.columns([1, 1])
            with c_vid:
                st.video(str(reel))
            with c_meta:
                st.caption(f"Path: `{reel}`")
                st.download_button(
                    label="Download MP4",
                    data=reel.read_bytes(),
                    file_name=reel.name,
                    mime="video/mp4",
                    key=f"dl_{reel.name}",
                )


def main() -> None:
    st.set_page_config(
        page_title="Eventology Video Studio",
        page_icon="🎬",
        layout="wide",
        initial_sidebar_state="collapsed",
    )
    _inject_eventology_theme()

    st.markdown(
        '<h1>Eventology <span class="ev-gold">Video Studio</span></h1>',
        unsafe_allow_html=True,
    )
    st.markdown(
        '<p class="ev-subtitle">Dark-luxury minimalist reel assembly, FFmpeg color grading, '
        'and local AI pipeline orchestration.</p>',
        unsafe_allow_html=True,
    )

    tab_raw, tab_ai, tab_pipe, tab_exports = st.tabs([
        "Raw Reel Studio",
        "AI Reel (MoneyPrinterTurbo)",
        "Pipeline & Automation",
        "Exported Reels",
    ])

    with tab_raw:
        _render_raw_reel_tab()
    with tab_ai:
        _render_ai_reel_tab()
    with tab_pipe:
        _render_pipeline_tab()
    with tab_exports:
        _render_exports_tab()


if __name__ == "__main__":
    main()
