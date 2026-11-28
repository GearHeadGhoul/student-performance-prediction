"""Saving Matplotlib figures plus a manifest the API exposes to the website."""

from __future__ import annotations

import json

import matplotlib

matplotlib.use("Agg")  # headless rendering for scripts and servers
import matplotlib.pyplot as plt  # noqa: E402

from app import config

MANIFEST = config.FIGURES_DIR / "manifest.json"


def _load() -> list[dict]:
    if MANIFEST.exists():
        return json.loads(MANIFEST.read_text(encoding="utf-8"))
    return []


def reset_group(group: str) -> None:
    config.FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    kept = [f for f in _load() if f["group"] != group]
    for f in _load():
        if f["group"] == group:
            (config.FIGURES_DIR / f["file"]).unlink(missing_ok=True)
    MANIFEST.write_text(json.dumps(kept, indent=2), encoding="utf-8")


def save(fig, name: str, title: str, caption: str, group: str) -> None:
    config.FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    file = f"{name}.png"
    fig.savefig(config.FIGURES_DIR / file, dpi=130, bbox_inches="tight")
    plt.close(fig)
    entries = [f for f in _load() if f["file"] != file]
    entries.append({"file": file, "title": title, "caption": caption, "group": group})
    MANIFEST.write_text(json.dumps(entries, indent=2), encoding="utf-8")
    print(f"  saved figure {file}")
