#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""Generate 100% original geometric AYASCELL Browser branding assets (stdlib only)."""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

BRAND_DIR = Path(__file__).resolve().parent.parent / "changes" / "browser" / "branding" / "ayascell"
CONTENT_DIR = BRAND_DIR / "content"

# Palette: deep graphite + dark charcoal + AYASCELL orange.
STANDARD = {
    "bg": (0x14, 0x14, 0x16, 255),
    "border": (0x2B, 0x2B, 0x31, 255),
    "accent": (0xFF, 0x6B, 0x1A, 255),
}
PRIVATE = {
    "bg": (0x1E, 0x1E, 0x24, 255),
    "border": (0x3D, 0x3D, 0x4A, 255),
    "accent": (0xFF, 0x8C, 0x42, 255),
}


def sd_rounded_box(px: float, py: float, half: float, radius: float) -> float:
    qx = abs(px - 0.5) - (half - radius)
    qy = abs(py - 0.5) - (half - radius)
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - radius


def sd_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = max(0.0, min(1.0, (pax * bax + pay * bay) / denom)) if denom else 0.0
    return math.hypot(pax - bax * h, pay - bay * h)


def sd_diamond(px: float, py: float, cx: float, cy: float, r: float) -> float:
    return (abs(px - cx) + abs(py - cy) - r) / math.sqrt(2.0)


def sample_emblem(u: float, v: float, palette: dict[str, tuple[int, int, int, int]], private: bool) -> tuple[int, int, int, int]:
    # Outer rounded square badge.
    d_box = sd_rounded_box(u, v, half=0.45, radius=0.11)
    if d_box > 0.0:
        return (0, 0, 0, 0)

    # Subtle hairline border inside the badge edge.
    if d_box > -0.025:
        return palette["border"]

    # Original geometric AYASCELL "A" chevron (left leg, right leg, center diamond).
    stroke = 0.068
    d_left = sd_segment(u, v, 0.50, 0.23, 0.26, 0.76) - stroke
    d_right = sd_segment(u, v, 0.50, 0.23, 0.74, 0.76) - stroke
    d_mark = min(d_left, d_right)

    if private:
        # Subtle inner crossbar ring indicator for private browsing mode.
        d_cross = sd_segment(u, v, 0.36, 0.62, 0.64, 0.62) - 0.042
        d_mark = min(d_mark, d_cross)
    else:
        d_core = sd_diamond(u, v, 0.50, 0.60, 0.095)
        d_mark = min(d_mark, d_core)

    # Keep apex cleanly cropped inside the badge.
    if d_mark <= 0.0 and d_box <= -0.055:
        return palette["accent"]

    return palette["bg"]


def render_rgba(size: int, palette: dict[str, tuple[int, int, int, int]], private: bool = False, ss: int = 4) -> bytes:
    """Render square RGBA bitmap with ss x ss supersampling."""
    out = bytearray(size * size * 4)
    inv_ss = 1.0 / (ss * ss)
    idx = 0
    for y in range(size):
        for x in range(size):
            r_acc = g_acc = b_acc = a_acc = 0.0
            for sy in range(ss):
                v = (y + (sy + 0.5) / ss) / size
                for sx in range(ss):
                    u = (x + (sx + 0.5) / ss) / size
                    pr, pg, pb, pa = sample_emblem(u, v, palette, private)
                    af = pa / 255.0
                    r_acc += pr * af
                    g_acc += pg * af
                    b_acc += pb * af
                    a_acc += pa
            alpha = a_acc * inv_ss
            if alpha > 0.0:
                af_sum = (a_acc / 255.0) * inv_ss
                out[idx] = min(255, int(round((r_acc * inv_ss) / af_sum)))
                out[idx + 1] = min(255, int(round((g_acc * inv_ss) / af_sum)))
                out[idx + 2] = min(255, int(round((b_acc * inv_ss) / af_sum)))
                out[idx + 3] = min(255, int(round(alpha)))
            idx += 4
    return bytes(out)


def encode_png(width: int, height: int, rgba: bytes) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(kind + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def encode_ico(entries: list[tuple[int, bytes]]) -> bytes:
    """Write PNG-compressed multi-resolution ICO file."""
    header = struct.pack("<HHH", 0, 1, len(entries))
    offset = 6 + 16 * len(entries)
    dirs = bytearray()
    payload = bytearray()
    for size, png_data in entries:
        dim = 0 if size >= 256 else size
        dirs.extend(struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(png_data), offset))
        payload.extend(png_data)
        offset += len(png_data)
    return header + bytes(dirs) + bytes(payload)


def write_png(path: Path, size: int, palette: dict[str, tuple[int, int, int, int]], private: bool = False) -> bytes:
    ss = 4 if size <= 150 else 2
    data = encode_png(size, size, render_rgba(size, palette, private=private, ss=ss))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return data


def write_svgs() -> None:
    CONTENT_DIR.mkdir(parents=True, exist_ok=True)

    about_logo_svg = """<!-- This Source Code Form is subject to the terms of the Mozilla Public
   - License, v. 2.0. If a copy of the MPL was not distributed with this
   - file, You can obtain one at http://mozilla.org/MPL/2.0/. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="6" y="6" width="116" height="116" rx="26" fill="#141416" stroke="#2B2B31" stroke-width="4"/>
  <path d="M64 29 L33 97" fill="none" stroke="#FF6B1A" stroke-width="15" stroke-linecap="round"/>
  <path d="M64 29 L95 97" fill="none" stroke="#FF6B1A" stroke-width="15" stroke-linecap="round"/>
  <polygon points="64,65 76,77 64,89 52,77" fill="#FF6B1A"/>
</svg>
"""
    wordmark_svg = """<!-- This Source Code Form is subject to the terms of the Mozilla Public
   - License, v. 2.0. If a copy of the MPL was not distributed with this
   - file, You can obtain one at http://mozilla.org/MPL/2.0/. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 44" width="360" height="44">
  <text x="0" y="31" font-family="Segoe UI, system-ui, -apple-system, sans-serif" font-size="28" font-weight="700" letter-spacing="2" fill="#F4F4F6">AYASCELL</text>
  <text x="166" y="31" font-family="Segoe UI, system-ui, -apple-system, sans-serif" font-size="22" font-weight="500" letter-spacing="3" fill="#FF6B1A">BROWSER</text>
</svg>
"""
    document_pdf_svg = """<!-- This Source Code Form is subject to the terms of the Mozilla Public
   - License, v. 2.0. If a copy of the MPL was not distributed with this
   - file, You can obtain one at http://mozilla.org/MPL/2.0/. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <path d="M12 6 H42 L54 18 V58 H12 Z" fill="#141416" stroke="#2B2B31" stroke-width="2.5"/>
  <path d="M42 6 V18 H54" fill="none" stroke="#2B2B31" stroke-width="2.5"/>
  <rect x="18" y="36" width="28" height="14" rx="2" fill="#FF6B1A"/>
  <rect x="18" y="20" width="18" height="3" rx="1.5" fill="#F4F4F6" opacity="0.7"/>
  <rect x="18" y="27" width="28" height="3" rx="1.5" fill="#F4F4F6" opacity="0.5"/>
</svg>
"""
    (CONTENT_DIR / "about-logo.svg").write_text(about_logo_svg, encoding="utf-8")
    (CONTENT_DIR / "about-wordmark.svg").write_text(wordmark_svg, encoding="utf-8")
    (CONTENT_DIR / "firefox-wordmark.svg").write_text(wordmark_svg, encoding="utf-8")
    (CONTENT_DIR / "document_pdf.svg").write_text(document_pdf_svg, encoding="utf-8")


def main() -> None:
    png_cache: dict[int, bytes] = {}
    for size in (16, 32, 48, 64, 128, 256):
        png_cache[size] = write_png(BRAND_DIR / f"default{size}.png", size, STANDARD, private=False)

    write_png(BRAND_DIR / "VisualElements_70.png", 70, STANDARD, private=False)
    write_png(BRAND_DIR / "VisualElements_150.png", 150, STANDARD, private=False)
    write_png(BRAND_DIR / "PrivateBrowsing_70.png", 70, PRIVATE, private=True)
    write_png(BRAND_DIR / "PrivateBrowsing_150.png", 150, PRIVATE, private=True)

    write_png(CONTENT_DIR / "about.png", 210, STANDARD, private=False)
    write_png(CONTENT_DIR / "about-logo.png", 192, STANDARD, private=False)
    write_png(CONTENT_DIR / "about-logo@2x.png", 384, STANDARD, private=False)
    write_png(CONTENT_DIR / "about-logo-private.png", 192, PRIVATE, private=True)
    write_png(CONTENT_DIR / "about-logo-private@2x.png", 384, PRIVATE, private=True)

    ico_entries = [(s, png_cache[s]) for s in (16, 32, 48, 64, 128, 256)]
    std_ico = encode_ico(ico_entries)
    pb_entries = [(s, encode_png(s, s, render_rgba(s, PRIVATE, private=True, ss=4 if s <= 128 else 2))) for s in (16, 32, 48, 64, 128, 256)]
    pb_ico = encode_ico(pb_entries)

    for name in ("document.ico", "document_pdf.ico", "firefox.ico", "firefox64.ico", "newtab.ico", "newwindow.ico"):
        (BRAND_DIR / name).write_bytes(std_ico)
    (BRAND_DIR / "pbmode.ico").write_bytes(pb_ico)

    write_svgs()
    print(f"Generated AYASCELL branding assets in {BRAND_DIR}")


if __name__ == "__main__":
    main()
