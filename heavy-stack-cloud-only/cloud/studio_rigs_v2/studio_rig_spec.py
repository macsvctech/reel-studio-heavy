"""Shared, lightweight job validation; safe to import without Blender."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

MASTER_RIGS = {
    "glass_stat_card": {"metric": "94%", "label": "CLEAN RETENTION"},
    "editorial_3d_callout": {"title": "THE REAL SHIFT", "subtitle": "01 / STUDIO PROOF"},
    "luxury_spatial_title": {"eyebrow": "REEL STUDIO", "title": "BUILT IN SILENCE"},
}


def read_spec(raw: str, cwd: Path) -> dict[str, Any]:
    if not raw.strip():
        return {}
    if raw.lstrip().startswith("{"):
        data = json.loads(raw)
    else:
        data = json.loads((cwd / raw).read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError("The Blender spec must be one JSON object")
    return data


def parse_job(spec: dict[str, Any]) -> tuple[tuple[str, ...], int, str]:
    rig = spec.get("rig", "glass_stat_card")
    qc_pass = spec.get("qc_pass", 0)
    fmt = spec.get("format", "mov")
    if not isinstance(rig, str) or (rig != "all" and rig not in MASTER_RIGS):
        raise ValueError(f"Choose a master rig: {', '.join(MASTER_RIGS)}, or 'all' for QC stills")
    if type(qc_pass) is not int or not 0 <= qc_pass <= 3:
        raise ValueError("qc_pass must be an integer 0 (animation) or 1–3 (hero still)")
    if rig == "all" and not qc_pass:
        raise ValueError("Set qc_pass to 1–3 to review all three rigs together")
    if fmt not in ("mov", "webm"):
        raise ValueError("Only alpha-capable 'mov' (ProRes 4444) or 'webm' (VP9) are supported")
    rigs = tuple(MASTER_RIGS) if rig == "all" else (rig,)
    for name in rigs:
        rig_text(name, spec)
    return rigs, qc_pass, fmt


def rig_text(name: str, spec: dict[str, Any] | None) -> dict[str, str]:
    values = {}
    for key, default in MASTER_RIGS[name].items():
        value = (spec or {}).get(key, default)
        if (not isinstance(value, str) or not value.strip() or len(value) > 64
                or any(not c.isprintable() for c in value)):
            raise ValueError(f"{key} must be one line of 1–64 printable characters")
        values[key] = value.strip()
    return values
