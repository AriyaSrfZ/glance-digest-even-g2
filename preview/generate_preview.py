#!/usr/bin/env python3
"""Render 576x288 preview frames of the Glance Digest glasses UI.

These are PREVIEW renders (not simulator footage): they draw the same text
states src/main.ts produces, using live posts from the local backend, in the
G2's monochrome-green style. Used only because the Even Hub simulator
binary cannot run in this VM (missing libwebkit2gtk-4.1).
"""

import json
import textwrap
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 576, 288
BG = (0, 0, 0)
FG = (124, 252, 144)
DIM = (60, 140, 80)
OUT = Path(__file__).parent

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
]


def font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def rel(iso):
    try:
        then = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except Exception:
        return ""
    mins = max(0, int((datetime.now(timezone.utc) - then).total_seconds() // 60))
    if mins < 60:
        return f"{mins}m ago"
    hours = round(mins / 60)
    if hours < 24:
        return f"{hours}h ago"
    return f"{round(hours / 24)}d ago"


def snippet(text, n=30):
    clean = " ".join(text.split())
    return clean if len(clean) <= n else clean[: n - 1] + "…"


def frame(lines, name):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    f = font(19)
    y = 14
    for text, dim in lines:
        d.text((16, y), text, font=f, fill=DIM if dim else FG)
        y += 26
    img.save(OUT / name)
    return img


def main():
    with urllib.request.urlopen("http://localhost:8787/api/digest?channel=telegram") as r:
        data = json.load(r)
    posts = data["posts"][:5]
    print("source:", data["source"], "posts:", len(posts))

    loading = frame(
        [("Glance Digest", False), ("", False), ("Loading latest posts…", False)],
        "preview-loading.png",
    )

    list_lines = [("Glance Digest · @telegram", False), ("", False)]
    for i, p in enumerate(posts[:3]):
        list_lines.append((f"{'>' if i == 0 else ' '} {snippet(p['text'])}", False))
        list_lines.append((f"  {rel(p['datetime'])}", True))
    list_lines += [("", False), ("Tap: open · Double-tap: exit", True)]
    list_img = frame(list_lines, "preview-list.png")

    detail_lines = [(f"@telegram · {rel(posts[0]['datetime'])}", False), ("", False)]
    for line in textwrap.wrap(" ".join(posts[0]["text"].split()), 34)[:6]:
        detail_lines.append((line, False))
    detail_lines += [("", False), (f"Tap: next (1/{len(posts)}) · Double-tap: back", True)]
    detail_img = frame(detail_lines, "preview-detail.png")

    loading.save(
        OUT / "preview-demo.gif",
        save_all=True,
        append_images=[list_img, detail_img, list_img],
        duration=[900, 1600, 2200, 1200],
        loop=0,
    )
    print("wrote preview-loading.png preview-list.png preview-detail.png preview-demo.gif")


if __name__ == "__main__":
    main()
