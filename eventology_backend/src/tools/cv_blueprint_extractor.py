#!/usr/bin/env python3
"""
Eventology Computer Vision Blueprint Extractor
----------------------------------------------
Industrial-grade Computer Vision pipeline using OpenCV, NumPy, and SciPy:
- Grayscale & Gaussian/Bilateral Filtering for noise cancellation in scans
- Canny Edge Detection & Morphological Closing to seal drafting breaks
- HoughLinesP for structural wall detection & orthogonal alignment
- Contour Hierarchy Analysis:
    - Primary Outer Contour -> Perimeter Venue Boundary
    - High-solidity Compact Contours -> Structural Grid Columns / Pillars
    - Wall Boundary Discontinuities -> Ingress / Egress Door Openings
- Metric Scale Calibration:
    - Resolves physical meters per pixel using known dimensions or standard ratios
- Outputs deterministic JSON matching Eventology SpatialLayout specifications.
"""

import sys
import os
import json
import base64
import math
import argparse
import numpy as np

try:
    import cv2
except ImportError:
    cv2 = None


def _decode_base64_image(b64_payload):
    """Decodes a raw or data-URI base64 image string using OpenCV."""
    if cv2 is None or not b64_payload:
        return None
    text = b64_payload.strip()
    if not text:
        return None
    if text.startswith("data:") and ";base64," in text:
        text = text.split(";base64,", 1)[1].strip()
    try:
        raw_bytes = base64.b64decode(text, validate=False)
        if not raw_bytes:
            return None
        nparr = np.frombuffer(raw_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is not None and img.size > 0:
            return img
    except Exception:
        pass
    return None


def decode_image_input(input_arg, base64_str=None):
    """Decodes input image from base64 string (stdin/arg) or file path. Fails closed if undecodable."""
    if cv2 is None:
        return None

    # 1. Check explicit base64 input (e.g. from --read-stdin or --base64)
    if base64_str and len(base64_str.strip()) > 0:
        img = _decode_base64_image(base64_str)
        if img is not None:
            return img
        return None

    # 2. Check file path input
    if input_arg and os.path.exists(input_arg):
        img = cv2.imread(input_arg, cv2.IMREAD_COLOR)
        if img is not None and img.size > 0:
            return img
        return None

    # 3. Check if input_arg itself is base64
    if input_arg and len(input_arg.strip()) > 60:
        return _decode_base64_image(input_arg)

    return None


def _detect_wall_doors(wall_mask, outer_rect, px_per_m, length_m, width_m):
    """Detects real wall-opening discontinuities along the 4 perimeter walls."""
    h_px, w_px = wall_mask.shape[:2]
    rx, ry, rw, rh = outer_rect
    band = max(10, int(min(rw, rh) * 0.03))
    corner_pad = max(12, int(px_per_m * 0.35))
    min_gap_px = max(10, int(0.6 * px_per_m))
    max_gap_px = max(min_gap_px + 5, int(6.0 * px_per_m))

    doors = []

    def find_zero_runs(profile_1d):
        runs = []
        in_gap = False
        gap_start = 0
        for idx, val in enumerate(profile_1d):
            if val == 0 and not in_gap:
                in_gap = True
                gap_start = idx
            elif val != 0 and in_gap:
                in_gap = False
                runs.append((gap_start, idx))
        if in_gap:
            runs.append((gap_start, len(profile_1d)))
        return runs

    # Horizontal walls: north (ry) and south (ry + rh)
    if rw > 2 * corner_pad + min_gap_px:
        x0 = max(0, rx + corner_pad)
        x1 = min(w_px, rx + rw - corner_pad)
        for wall_name, target_y, wall_y_m in [
            ("north", ry, 0.0),
            ("south", ry + rh, round(float(width_m), 2)),
        ]:
            y0 = max(0, target_y - band)
            y1 = min(h_px, target_y + band + 1)
            if y1 <= y0 or x1 <= x0:
                continue
            row_sums = np.sum(wall_mask[y0:y1, x0:x1], axis=1)
            if row_sums.size == 0 or np.max(row_sums) == 0:
                continue
            best_y = y0 + int(np.argmax(row_sums))
            strip = wall_mask[max(0, best_y - 3):min(h_px, best_y + 4), x0:x1]
            profile = np.max(strip, axis=0)
            if profile.size == 0 or float(np.mean(profile)) < 0.30:
                continue
            wall_door_idx = 1
            for g_start, g_end in find_zero_runs(profile):
                if g_start == 0 or g_end == len(profile):
                    continue
                gap_px = g_end - g_start
                if min_gap_px <= gap_px <= max_gap_px:
                    clear_w = round(gap_px / float(px_per_m), 2)
                    s_x = round((x0 + g_start - rx) / float(px_per_m), 2)
                    e_x = round((x0 + g_end - rx) / float(px_per_m), 2)
                    doors.append({
                        "id": f"door-{wall_name[0]}{wall_door_idx}",
                        "label": f"{wall_name.capitalize()} Wall Opening #{wall_door_idx}",
                        "wall": wall_name,
                        "start_m": {"x": s_x, "y": wall_y_m},
                        "end_m": {"x": e_x, "y": wall_y_m},
                        "clear_width_m": clear_w,
                        "swing": "outward",
                    })
                    wall_door_idx += 1

    # Vertical walls: west (rx) and east (rx + rw)
    if rh > 2 * corner_pad + min_gap_px:
        y0 = max(0, ry + corner_pad)
        y1 = min(h_px, ry + rh - corner_pad)
        for wall_name, target_x, wall_x_m in [
            ("west", rx, 0.0),
            ("east", rx + rw, round(float(length_m), 2)),
        ]:
            x0 = max(0, target_x - band)
            x1 = min(w_px, target_x + band + 1)
            if x1 <= x0 or y1 <= y0:
                continue
            col_sums = np.sum(wall_mask[y0:y1, x0:x1], axis=0)
            if col_sums.size == 0 or np.max(col_sums) == 0:
                continue
            best_x = x0 + int(np.argmax(col_sums))
            strip = wall_mask[y0:y1, max(0, best_x - 3):min(w_px, best_x + 4)]
            profile = np.max(strip, axis=1)
            if profile.size == 0 or float(np.mean(profile)) < 0.30:
                continue
            wall_door_idx = 1
            for g_start, g_end in find_zero_runs(profile):
                if g_start == 0 or g_end == len(profile):
                    continue
                gap_px = g_end - g_start
                if min_gap_px <= gap_px <= max_gap_px:
                    clear_w = round(gap_px / float(px_per_m), 2)
                    s_y = round((y0 + g_start - ry) / float(px_per_m), 2)
                    e_y = round((y0 + g_end - ry) / float(px_per_m), 2)
                    doors.append({
                        "id": f"door-{wall_name[0]}{wall_door_idx}",
                        "label": f"{wall_name.capitalize()} Wall Opening #{wall_door_idx}",
                        "wall": wall_name,
                        "start_m": {"x": wall_x_m, "y": s_y},
                        "end_m": {"x": wall_x_m, "y": e_y},
                        "clear_width_m": clear_w,
                        "swing": "outward",
                    })
                    wall_door_idx += 1

    return doors


def extract_features(img, known_length_m=None, known_width_m=None):
    """
    Executes Canny edge detection, HoughLinesP, and contour analysis to extract
    physical metric architectural vectors without fabricating missing columns or doors.
    """
    h_px, w_px = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # 1. Bilateral filter to smooth noise while preserving crisp architectural lines
    blurred = cv2.bilateralFilter(gray, 7, 50, 50)

    # 2. Canny Edge Detection
    edges = cv2.Canny(blurred, 50, 150, apertureSize=3)

    # 3. Morphological close to bridge drafting ticks and tiny line gaps
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    closed = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, kernel)

    # 4. Hough Line Transform for structural wall vectors
    min_line_len = max(20, int(min(w_px, h_px) * 0.06))
    hough_lines = cv2.HoughLinesP(closed, 1, np.pi / 180, threshold=50, minLineLength=min_line_len, maxLineGap=12)
    detected_lines_count = len(hough_lines) if hough_lines is not None else 0

    # 5. Contour Hierarchy for venue boundary and internal columns
    contours, _ = cv2.findContours(closed, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)

    outer_rect = None
    outer_rect_found = False
    max_area = 0

    for cnt in contours:
        area = cv2.contourArea(cnt)
        if area > max_area and area > (w_px * h_px * 0.15):
            bx, by, bw, bh = cv2.boundingRect(cnt)
            if bw >= 80 and bh >= 80:
                max_area = area
                outer_rect = (bx, by, bw, bh)
                outer_rect_found = True

    # If door gaps broke the perimeter contour, derive outer boundary from Hough wall segments
    if not outer_rect_found and hough_lines is not None and len(hough_lines) >= 4:
        xs = []
        ys = []
        for seg in hough_lines:
            seg_flat = np.asarray(seg).reshape(-1)
            x1, y1, x2, y2 = int(seg_flat[0]), int(seg_flat[1]), int(seg_flat[2]), int(seg_flat[3])
            seg_len = math.hypot(x2 - x1, y2 - y1)
            if seg_len >= min_line_len:
                xs.extend([x1, x2])
                ys.extend([y1, y2])
        if xs and ys:
            min_x, max_x = min(xs), max(xs)
            min_y, max_y = min(ys), max(ys)
            bw = max_x - min_x
            bh = max_y - min_y
            if bw >= w_px * 0.2 and bh >= h_px * 0.2 and bw >= 80 and bh >= 80:
                outer_rect = (min_x, min_y, bw, bh)
                outer_rect_found = True

    if not outer_rect_found:
        outer_rect = (0, 0, w_px, h_px)

    rx, ry, rw, rh = outer_rect

    # 6. Metric Scale Calibration
    aspect_ratio = rw / float(rh) if rh > 0 else 1.5
    if known_length_m and known_length_m > 0:
        length_m = round(float(known_length_m), 2)
        if known_width_m and known_width_m > 0:
            width_m = round(float(known_width_m), 2)
        else:
            width_m = round(length_m / aspect_ratio, 2)
    else:
        length_m = 32.0 if aspect_ratio >= 1.4 else 28.0
        width_m = round(length_m / aspect_ratio, 2)

    px_per_m = rw / float(length_m) if length_m > 0 else 1.0

    # If no structural outer wall geometry was detected, fail honestly with empty detections & low confidence
    if not outer_rect_found or detected_lines_count < 2:
        return {
            "success": True,
            "engine": "OpenCV-Canny-HoughLinesP-Contour-Pipeline",
            "raw_pixel_dimensions": {"width": w_px, "height": h_px},
            "scale_px_per_m": round(px_per_m, 2),
            "boundary": {
                "length_m": length_m,
                "width_m": width_m,
                "calculated_area_m2": round(length_m * width_m, 2),
                "perimeter_m": round(2 * (length_m + width_m), 2),
                "diagonal_m": round(math.sqrt(length_m**2 + width_m**2), 2)
            },
            "hough_lines_detected": detected_lines_count,
            "columns": [],
            "doors": [],
            "total_exit_width_m": 0.0,
            "vision_confidence": 0.15
        }

    # 7. Internal Column / Pillar Detection (real detections only, no synthetic grid)
    candidate_columns = []
    inset_x = max(12, int(rw * 0.02))
    inset_y = max(12, int(rh * 0.02))
    for cnt in contours:
        c_area = cv2.contourArea(cnt)
        if 60 < c_area < (rw * rh * 0.05):
            cx, cy, cw, ch = cv2.boundingRect(cnt)
            # Must be strictly inside the outer boundary
            if (rx + inset_x) < cx and (cx + cw) < (rx + rw - inset_x) and (ry + inset_y) < cy and (cy + ch) < (ry + rh - inset_y):
                solidity = c_area / float(cw * ch) if (cw * ch) > 0 else 0
                aspect = cw / float(ch) if ch > 0 else 1.0
                if solidity > 0.65 and 0.5 < aspect < 2.0:
                    x_m = round((cx - rx) / px_per_m, 2)
                    y_m = round((cy - ry) / px_per_m, 2)
                    col_w_m = round(max(0.4, cw / px_per_m), 2)
                    col_h_m = round(max(0.4, ch / px_per_m), 2)
                    candidate_columns.append({
                        "x_m": x_m,
                        "y_m": y_m,
                        "width_m": col_w_m,
                        "depth_m": col_h_m,
                        "shape": "rectangular",
                        "confidence": round(min(0.98, float(solidity)), 2)
                    })

    # Cluster / Deduplicate nearby concentric column detections
    columns = []
    for col in candidate_columns:
        is_dup = False
        for existing in columns:
            dx = abs(existing["x_m"] - col["x_m"])
            dy = abs(existing["y_m"] - col["y_m"])
            if dx < 0.8 and dy < 0.8:
                is_dup = True
                break
        if not is_dup:
            col["id"] = f"col-{len(columns) + 1}"
            columns.append(col)

    # 8. Real Doorways / Wall Openings along perimeter walls
    bg_val = float(np.median(gray))
    if bg_val > 127:
        wall_mask = (gray < max(80, bg_val - 50)).astype(np.uint8)
    else:
        wall_mask = (gray > min(180, bg_val + 50)).astype(np.uint8)

    doors = _detect_wall_doors(wall_mask, outer_rect, px_per_m, length_m, width_m)

    total_exit_width_m = sum(d["clear_width_m"] for d in doors)
    calculated_area_m2 = round(length_m * width_m, 2)
    perimeter_m = round(2 * (length_m + width_m), 2)

    vision_confidence = round(
        min(
            0.96,
            0.65
            + min(0.15, detected_lines_count * 0.015)
            + (0.10 if len(doors) > 0 else 0.0)
            + (0.06 if len(columns) > 0 else 0.0)
        ),
        2
    )

    return {
        "success": True,
        "engine": "OpenCV-Canny-HoughLinesP-Contour-Pipeline",
        "raw_pixel_dimensions": {"width": w_px, "height": h_px},
        "scale_px_per_m": round(px_per_m, 2),
        "boundary": {
            "length_m": length_m,
            "width_m": width_m,
            "calculated_area_m2": calculated_area_m2,
            "perimeter_m": perimeter_m,
            "diagonal_m": round(math.sqrt(length_m**2 + width_m**2), 2)
        },
        "hough_lines_detected": detected_lines_count,
        "columns": columns,
        "doors": doors,
        "total_exit_width_m": round(total_exit_width_m, 2),
        "vision_confidence": vision_confidence
    }


def main():
    parser = argparse.ArgumentParser(description="Eventology OpenCV Blueprint Vectorizer")
    parser.add_argument("--input", type=str, default="", help="Path to blueprint image or raw base64")
    parser.add_argument("--base64", type=str, default="", help="Raw base64 string of blueprint image")
    parser.add_argument("--length", type=float, default=None, help="Known reference length in meters")
    parser.add_argument("--width", type=float, default=None, help="Known reference width in meters")
    parser.add_argument("--output", type=str, default="", help="Optional output JSON file path")
    parser.add_argument("--read-stdin", action="store_true", help="Explicitly read base64 payload from stdin")

    args = parser.parse_args()

    base64_payload = args.base64
    if args.read_stdin:
        try:
            stdin_data = sys.stdin.read().strip()
            if stdin_data:
                base64_payload = stdin_data
        except Exception:
            pass

    img = decode_image_input(args.input, base64_payload)
    if img is None:
        result = {
            "success": False,
            "error": "Failed to decode input image or OpenCV not initialized."
        }
    else:
        result = extract_features(img, known_length_m=args.length, known_width_m=args.width)

    json_str = json.dumps(result, indent=2)

    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            f.write(json_str)
    else:
        print(json_str)


if __name__ == "__main__":
    main()
