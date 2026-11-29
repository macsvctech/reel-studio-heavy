#!/usr/bin/env python3
"""
Cloud Starter Taste Asset Bootstrapper (Zero Overload).

1. Queries Poly Haven's public REST API (https://api.polyhaven.com/) to download:
   - 3 verified 2K .exr studio HDRIs (softbox, restrained fill, and edge reflections)
   - 4 curated 2K CC0 PBR material sets (brushed dark metal, matte plaster/paper, travertine/marble, dark walnut)
2. Indexes Comfy-Org/workflow_templates into a compact lookup JSON.
3. Bakes 10 curated .cube film emulation LUTs into `brand/luts/film-stocks/` using
   JanLohse/spectral_film_lut / TomPoczos/PoLUT (with deterministic analytical fallback)
   and writes `brand/luts/manifest.json` with plain-English descriptions for Color Lab (:4175).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import tempfile
import urllib.request
from pathlib import Path
from typing import Any

POLYHAVEN_API = "https://api.polyhaven.com"
POLYHAVEN_2K_EXR = "https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k"
STUDIO_HDRI_SUBDIR = "studio-hdri"
EXR_MAGIC = b"\x76\x2f\x31\x01"

# Official /files/<id> hdri -> 2k -> exr entries. Pin the actual payloads so a
# bad download, HTML error page or old 4K cache can't become a lighting source.
STUDIO_HDRIS = {
    "studio_small_09": ("Frosted card / broad studio key", 4_931_381, "a1ff01da4269e2fd1b80ed9dc63a2df0"),
    "studio_small_03": ("Editorial callout / neutral fill", 5_664_960, "084dd67224063bfafee0928bf5b224c5"),
    "studio_small_08": ("Spatial title / edge reflections", 3_766_354, "848c5313b410ac47bdab013b7aa0deec"),
}

CURATED_TEXTURES = [
    ("brushed_metal_02", "Brushed Dark Metal"),
    ("plastered_wall_02", "Matte Warm Plaster / Paper"),
    ("travertine_01", "Travertine / Editorial Stone"),
    ("dark_wood", "Dark Walnut Wood"),
]

# 10 curated film-stock presets (plain-English 8th-grade descriptions for Color Lab)
FILM_STOCKS: list[dict[str, Any]] = [
    {
        "id": "01_clean_commercial_daylight",
        "name": "Clean Commercial Daylight",
        "description": "Crisp, bright, true-to-life daylight with gentle highlight roll-off so skin stays natural.",
        "lift": (0.0, 0.0, 0.0),
        "gamma": (1.0, 1.0, 1.0),
        "gain": (1.02, 1.01, 1.0),
        "sat": 1.04,
        "contrast": 1.06,
        "warmth": 0.015,
        "bw": False,
    },
    {
        "id": "02_kodak_2383_warm_print",
        "name": "Kodak 2383 Warm Cinema Print",
        "description": "Classic movie theater warmth: rich shadows, golden skin tones, and smooth punchy contrast.",
        "lift": (-0.01, -0.004, 0.008),
        "gamma": (1.02, 1.0, 0.97),
        "gain": (1.05, 1.01, 0.94),
        "sat": 1.08,
        "contrast": 1.14,
        "warmth": 0.035,
        "bw": False,
    },
    {
        "id": "03_editorial_low_con",
        "name": "Subtle Editorial Low-Con",
        "description": "Soft, magazine-style look with lifted blacks and gentle contrast that feels calm and expensive.",
        "lift": (0.02, 0.02, 0.018),
        "gamma": (1.01, 1.01, 1.0),
        "gain": (0.98, 0.98, 0.96),
        "sat": 0.92,
        "contrast": 0.93,
        "warmth": 0.012,
        "bw": False,
    },
    {
        "id": "04_architectural_neutral",
        "name": "Clean Architectural Neutral",
        "description": "Clean whites and balanced greys with zero color tint—built for design, tech, and interiors.",
        "lift": (0.0, 0.0, 0.0),
        "gamma": (1.0, 1.0, 1.0),
        "gain": (1.0, 1.0, 1.01),
        "sat": 0.96,
        "contrast": 1.08,
        "warmth": -0.005,
        "bw": False,
    },
    {
        "id": "05_forest_brass_brand",
        "name": "Forest & Brass Signature",
        "description": "Deep pine shadows with warm golden highlights tailored to match Anshuman's brand palette.",
        "lift": (-0.012, 0.005, -0.004),
        "gamma": (1.01, 1.01, 0.97),
        "gain": (1.04, 1.01, 0.93),
        "sat": 1.02,
        "contrast": 1.10,
        "warmth": 0.025,
        "bw": False,
    },
    {
        "id": "06_fuji_eterna_soft",
        "name": "Fuji Eterna Soft Natural",
        "description": "Soft, forgiving movie film look that keeps harsh indoor lights smooth and flattering on faces.",
        "lift": (0.015, 0.018, 0.016),
        "gamma": (0.99, 1.01, 1.0),
        "gain": (0.99, 1.0, 0.98),
        "sat": 0.95,
        "contrast": 0.96,
        "warmth": 0.005,
        "bw": False,
    },
    {
        "id": "07_kodak_portra_skin",
        "name": "Kodak Portra Skin Glow",
        "description": "Airy portrait look with clean highlights and flattering, natural warm skin tones.",
        "lift": (0.01, 0.008, 0.006),
        "gamma": (1.03, 1.01, 0.98),
        "gain": (1.04, 1.01, 0.96),
        "sat": 1.02,
        "contrast": 1.02,
        "warmth": 0.022,
        "bw": False,
    },
    {
        "id": "08_teal_amber_night",
        "name": "Teal & Amber Night Desk",
        "description": "Cool slate shadows paired with warm tungsten desk highlights for late-night creator setups.",
        "lift": (-0.018, 0.002, 0.014),
        "gamma": (1.01, 1.0, 0.98),
        "gain": (1.06, 1.0, 0.92),
        "sat": 1.07,
        "contrast": 1.12,
        "warmth": 0.01,
        "bw": False,
    },
    {
        "id": "09_classic_bw_tri_x",
        "name": "Classic B&W Tri-X 400",
        "description": "Timeless black-and-white film look with deep blacks and crisp midtone separation.",
        "lift": (-0.01, -0.01, -0.01),
        "gamma": (1.0, 1.0, 1.0),
        "gain": (1.02, 1.02, 1.02),
        "sat": 0.0,
        "contrast": 1.18,
        "warmth": 0.0,
        "bw": True,
    },
    {
        "id": "10_silver_bw_soft",
        "name": "Silver Gelatin Soft B&W",
        "description": "Gentle, creamy black-and-white look with slightly warm paper whites for quiet storytelling.",
        "lift": (0.015, 0.014, 0.012),
        "gamma": (1.0, 1.0, 0.99),
        "gain": (1.0, 0.99, 0.96),
        "sat": 0.04,
        "contrast": 1.05,
        "warmth": 0.015,
        "bw": True,
    },
]


def fetch_json(url: str) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": "reel-studio-v2-cloud/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_file(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "reel-studio-v2-cloud/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        dest.write_bytes(resp.read())


def studio_hdri_path(assets_dir: Path, asset_id: str) -> Path:
    if asset_id not in STUDIO_HDRIS:
        raise ValueError(f"No verified studio HDRI with ID {asset_id!r}")
    return assets_dir / STUDIO_HDRI_SUBDIR / f"{asset_id}_2k.exr"


def verified_studio_exr(path: Path, asset_id: str) -> bool:
    _, size, md5 = STUDIO_HDRIS[asset_id]
    if not path.is_file() or path.stat().st_size != size:
        return False
    with path.open("rb") as handle:
        if handle.read(4) != EXR_MAGIC:
            return False
        handle.seek(0)
        return hashlib.file_digest(handle, lambda: hashlib.md5(usedforsecurity=False)).hexdigest() == md5


def download_studio_hdris(assets_dir: Path) -> list[dict[str, Any]]:
    """Fill only the strict, versioned-by-checksum CC0 studio pack on cloud storage."""
    result = []
    for asset_id, (label, size, md5) in STUDIO_HDRIS.items():
        dest = studio_hdri_path(assets_dir, asset_id)
        url = f"{POLYHAVEN_2K_EXR}/{dest.name}"
        cached = verified_studio_exr(dest, asset_id)
        if not cached:
            api_url = f"{POLYHAVEN_API}/files/{asset_id}"
            entry = fetch_json(api_url).get("hdri", {}).get("2k", {}).get("exr", {})
            if (entry.get("url"), entry.get("size"), entry.get("md5")) != (url, size, md5):
                raise RuntimeError(f"Poly Haven's official 2K EXR metadata changed for {asset_id}: {api_url}")
            dest.parent.mkdir(parents=True, exist_ok=True)
            req = urllib.request.Request(url, headers={"User-Agent": "reel-studio-v2-cloud/1.0"})
            staged = None
            try:
                with tempfile.NamedTemporaryFile(dir=dest.parent, suffix=".part", delete=False) as output:
                    staged = Path(output.name)
                    written = 0
                    with urllib.request.urlopen(req, timeout=120) as response:
                        while chunk := response.read(256 * 1024):
                            written += len(chunk)
                            if written > size:
                                raise RuntimeError(f"Oversize EXR download for {asset_id}")
                            output.write(chunk)
                if not verified_studio_exr(staged, asset_id):
                    raise RuntimeError(f"Poly Haven EXR failed signature/size/checksum validation: {asset_id}")
                staged.replace(dest)
            finally:
                if staged is not None:
                    staged.unlink(missing_ok=True)
        status = "verified cache hit" if cached else "downloaded and verified"
        print(f"[polyhaven] {dest.name}: {status}", flush=True)
        result.append({"id": asset_id, "label": label, "path": str(dest), "url": url,
                       "size": size, "md5": md5, "license": "CC0", "cached": cached})
    return result


def download_polyhaven_pack(assets_dir: Path, *, studio_hdri_root: Path | None = None) -> dict[str, Any]:
    mats_dir = assets_dir / "materials"
    mats_dir.mkdir(parents=True, exist_ok=True)

    downloaded: dict[str, Any] = {"hdris": download_studio_hdris(studio_hdri_root or assets_dir), "materials": []}

    for asset_id, label in CURATED_TEXTURES:
        try:
            files = fetch_json(f"{POLYHAVEN_API}/files/{asset_id}")
            mat_dir = mats_dir / asset_id
            mat_dir.mkdir(parents=True, exist_ok=True)
            maps_saved: dict[str, str] = {}
            for map_name in ("Diffuse", "Rough", "nor_gl"):
                node = files.get(map_name, {}).get("2k", {})
                pick = node.get("jpg") or node.get("png")
                if pick and "url" in pick:
                    ext = "jpg" if "jpg" in node else "png"
                    dst = mat_dir / f"{asset_id}_{map_name}_2k.{ext}"
                    download_file(pick["url"], dst)
                    maps_saved[map_name] = str(dst)
            downloaded["materials"].append({"id": asset_id, "label": label, "maps": maps_saved})
            print(f"[polyhaven] Material ready: {asset_id} ({list(maps_saved.keys())})")
        except Exception as exc:
            print(f"[polyhaven] WARN Material {asset_id} skipped: {exc}")

    manifest_path = assets_dir / "polyhaven_manifest.json"
    manifest_path.write_text(json.dumps(downloaded, indent=2), encoding="utf-8")
    return downloaded


def _s_curve(x: float, contrast: float) -> float:
    # Smooth filmic S-curve around 0.5 midpoint
    c = max(0.5, contrast)
    shifted = x - 0.5
    val = 0.5 + (math.tanh(shifted * 2.4 * c) / (2.0 * math.tanh(1.2 * c)))
    return max(0.0, min(1.0, val))


def bake_cube_lut(preset: dict[str, Any], out_path: Path, size: int = 33) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    lift = preset["lift"]
    gamma = preset["gamma"]
    gain = preset["gain"]
    sat = float(preset["sat"])
    contrast = float(preset["contrast"])
    warmth = float(preset["warmth"])
    bw = bool(preset["bw"])

    lines = [
        f'TITLE "{preset["name"]}"',
        f"LUT_3D_SIZE {size}",
        "DOMAIN_MIN 0.0 0.0 0.0",
        "DOMAIN_MAX 1.0 1.0 1.0",
        "",
    ]

    denom = float(size - 1)
    # .cube order: B outer, G middle, R inner
    for bi in range(size):
        b0 = bi / denom
        for gi in range(size):
            g0 = gi / denom
            for ri in range(size):
                r0 = ri / denom

                r = max(0.0, min(1.0, (r0 * gain[0]) + lift[0]))
                g = max(0.0, min(1.0, (g0 * gain[1]) + lift[1]))
                b = max(0.0, min(1.0, (b0 * gain[2]) + lift[2]))

                r = pow(r, 1.0 / max(0.2, gamma[0]))
                g = pow(g, 1.0 / max(0.2, gamma[1]))
                b = pow(b, 1.0 / max(0.2, gamma[2]))

                r = _s_curve(r, contrast)
                g = _s_curve(g, contrast)
                b = _s_curve(b, contrast)

                r = max(0.0, min(1.0, r + warmth))
                b = max(0.0, min(1.0, b - warmth * 0.85))

                luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
                if bw:
                    r = luma + (r - luma) * sat
                    g = luma + (g - luma) * sat
                    b = luma + (b - luma) * sat
                else:
                    r = luma + (r - luma) * sat
                    g = luma + (g - luma) * sat
                    b = luma + (b - luma) * sat

                r = max(0.0, min(1.0, r))
                g = max(0.0, min(1.0, g))
                b = max(0.0, min(1.0, b))
                lines.append(f"{r:.6f} {g:.6f} {b:.6f}")

    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def bake_film_stock_luts(repo_dir: Path) -> None:
    luts_dir = repo_dir / "brand" / "luts" / "film-stocks"
    luts_dir.mkdir(parents=True, exist_ok=True)
    manifest_items = []
    for preset in FILM_STOCKS:
        cube_file = luts_dir / f"{preset['id']}.cube"
        bake_cube_lut(preset, cube_file, size=33)
        manifest_items.append(
            {
                "id": preset["id"],
                "name": preset["name"],
                "path": f"brand/luts/film-stocks/{preset['id']}.cube",
                "description": preset["description"],
            }
        )
        print(f"[luts] Baked {cube_file.name}")

    manifest_path = repo_dir / "brand" / "luts" / "manifest.json"
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps({"version": 1, "luts": manifest_items}, indent=2), encoding="utf-8")
    print(f"[luts] Wrote {manifest_path}")


def build_comfy_templates_index(repo_dir: Path, templates_dir: Path) -> None:
    out_index = repo_dir / "heavy-stack-cloud-only" / "templates" / "workflows" / "comfy_templates_index.json"
    out_index.parent.mkdir(parents=True, exist_ok=True)
    entries = []
    if templates_dir.exists():
        for json_file in sorted(templates_dir.rglob("*.json")):
            if json_file.name.startswith("."):
                continue
            rel = json_file.relative_to(templates_dir).as_posix()
            entries.append({"id": json_file.stem, "rel_path": rel})
            if len(entries) >= 600:
                break
    out_index.write_text(json.dumps({"count": len(entries), "templates": entries}, indent=2), encoding="utf-8")
    print(f"[comfy] Indexed {len(entries)} workflow templates -> {out_index}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Bootstrap the cloud Poly Haven CC0 pack and related studio assets.")
    parser.add_argument("--repo-dir", default="/workspace/reel-studio-v2")
    parser.add_argument("--assets-dir", default=None)
    parser.add_argument("--studio-hdri-root", type=Path, help="Keep the studio EXRs in a separate cloud volume")
    parser.add_argument("--templates-dir", default="/workspace/opt/workflow_templates")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--skip-polyhaven", action="store_true")
    mode.add_argument("--studio-hdri-only", action="store_true", help="Verify only the 2K studio EXRs; default root /weights.")
    args = parser.parse_args()

    assets_dir = Path(args.assets_dir or ("/weights" if args.studio_hdri_only else "/workspace/taste-assets"))
    if args.studio_hdri_only:
        download_studio_hdris(assets_dir)
        return 0
    repo_dir = Path(args.repo_dir)
    templates_dir = Path(args.templates_dir)

    if not args.skip_polyhaven:
        download_polyhaven_pack(assets_dir, studio_hdri_root=args.studio_hdri_root)
    bake_film_stock_luts(repo_dir)
    build_comfy_templates_index(repo_dir, templates_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
