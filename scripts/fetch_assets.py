"""Fetch real Pixabay stock or run the cloud-only LTX-2.5 worker."""

import argparse
from decimal import Decimal, InvalidOperation
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
GEN = ROOT / "public" / "gen-clips"
MODEL = "Lightricks/LTX-2.5-Diffusers"
SPACE = "Lightricks/LTX-2.5"


def settings():
    data = {}
    path = ROOT / ".env"
    if path.is_file():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            if match := re.fullmatch(r"\s*(?:export\s+)?([A-Za-z_][\w]*)\s*=\s*(.*)", line):
                key, value = match.groups()
                value = value.strip()
                if value[:1] in {'"', "'"}:
                    value = value[1:].partition(value[0])[0]
                else:
                    value = re.split(r"\s+#", value, maxsplit=1)[0]
                data[key] = value
    return {**data, **os.environ}


def needs(items):
    print("WHAT I NEED FROM YOU:")
    for item in items:
        print(f"- {item}")
    if not items:
        print("- Nothing. Credential checks passed.")
    return int(bool(items))


def pix_query(key, query, video=False):
    url = "https://pixabay.com/api/" + ("videos/" if video else "")
    params = dict(key=key, q=query, safesearch="true", per_page=5)
    if not video:
        params["image_type"] = "photo"
    request = Request(url + "?" + urlencode(params), headers={"User-Agent": "reel-studio-heavy/1.0", "Accept": "application/json"})
    with urlopen(request, timeout=15) as result:
        return json.load(result)["hits"]


def check(cfg):
    missing = []
    try:
        if bool(cfg.get("MODAL_TOKEN_ID")) != bool(cfg.get("MODAL_TOKEN_SECRET")):
            raise RuntimeError()
        result = subprocess.run([sys.executable, "-m", "modal", "app", "list"], cwd=ROOT,
                                env={**os.environ, **{k: v for k, v in cfg.items() if k.startswith("MODAL_") and v}},
                                capture_output=True, timeout=25)
        if result.returncode:
            raise RuntimeError()
        print("Modal: authenticated")
    except (OSError, RuntimeError, subprocess.TimeoutExpired):
        missing.append("Authenticate the thin venv with `python -m modal setup`, or set both Modal token values in .env.")

    token = cfg.get("HF_TOKEN")
    if not token:
        missing.append("Set HF_TOKEN in .env and accept the licenses for Lightricks/LTX-2.5 and LTX-2.5-Diffusers.")
    else:
        for repo in (SPACE, MODEL):
            try:
                req = Request(f"https://huggingface.co/api/models/{repo}/auth-check",
                              headers={"Authorization": f"Bearer {token}"})
                with urlopen(req, timeout=12):
                    print(f"Hugging Face: access to {repo} confirmed")
            except HTTPError as exc:
                missing.append(f"Confirm HF_TOKEN has read access and accept the license at https://huggingface.co/{repo} (HTTP {exc.code}).")
            except (OSError, ValueError):
                missing.append(f"Restore network access to Hugging Face and rerun the check for {repo}.")

    key = cfg.get("PIXABAY_API_KEY")
    if not key:
        missing.append("Add PIXABAY_API_KEY to .env for stock textures and footage.")
    else:
        try:
            pix_query(key, "paper texture")
            print("Pixabay: API key accepted")
        except HTTPError as exc:
            missing.append(f"Verify the Pixabay key or API limits (HTTP {exc.code}).")
        except (OSError, ValueError, KeyError):
            missing.append("Restore network access to Pixabay and rerun the check.")
    return needs(missing)


def pixabay(args, cfg):
    key = cfg.get("PIXABAY_API_KEY")
    if not key:
        return needs(["Add PIXABAY_API_KEY to .env."])
    video = args.kind == "video"
    hits = pix_query(key, args.query, video)
    if not hits:
        return needs(["Try another Pixabay search or provide the source asset."])

    saved = 0
    folder = ROOT / "public" / ("recordings" if video else "textures")
    folder.mkdir(parents=True, exist_ok=True)
    for hit in hits:
        if video:
            renditions = [v for v in hit["videos"].values() if v.get("url")]
            url = max(renditions, key=lambda v: v["width"] * v["height"])["url"] if renditions else None
        else:
            url = hit.get("imageURL") or hit.get("fullHDURL") or hit.get("largeImageURL")
        if not url:
            continue
        # Pixabay CDN URLs, not arbitrary URLs from remote JSON.
        def approved(target):
            u = urlsplit(target)
            return u.scheme == "https" and u.hostname in {"cdn.pixabay.com", "images.pixabay.com", "videos.pixabay.com", "pixabay.com"}

        if not approved(url):
            continue
        suffix = ".mp4" if video else Path(urlsplit(url).path).suffix.lower()
        if suffix not in {".jpg", ".jpeg", ".png", ".webp", ".mp4"}:
            continue
        path = folder / f"pixabay-{int(hit['id'])}{suffix}"
        if not path.exists():
            with tempfile.TemporaryDirectory(dir=folder) as work:
                tmp = Path(work) / path.name
                with urlopen(url, timeout=40) as response, tmp.open("wb") as f:
                    if not approved(response.url) or not response.headers.get_content_type().startswith("video/" if video else "image/"):
                        raise ValueError("Pixabay returned an unexpected media URL or type")
                    shutil.copyfileobj(response, f)
                tmp.replace(path)
        print(f"{path.relative_to(ROOT)} | Pixabay: {hit.get('user', 'unknown')} | {hit.get('pageURL', '')}")
        saved += 1
        if saved >= args.count:
            break
    return 0 if saved else needs(["No downloadable Pixabay asset matched. Try another query or supply an asset."])


def price(seconds, cfg):
    rate = Decimal(cfg.get("MODAL_RTX_PRO_6000_USD_PER_SECOND") or "0.000842")
    fx = Decimal(cfg.get("USD_INR") or "90")
    if not all(x.is_finite() and x > 0 for x in (rate, fx)):
        raise ValueError("Set positive values for MODAL_RTX_PRO_6000_USD_PER_SECOND and USD_INR")
    return f"₹{Decimal(str(seconds)) * rate * fx:.2f} (GPU only, ₹{fx}/USD, before credits; ₹0 GPU out of pocket if credits cover it)"


def keyframe(path):
    if not path:
        return b""
    p = path.resolve(strict=True)
    if any(p.is_relative_to(ROOT / x) for x in ("build", "out")):
        raise ValueError("Copy keyframes outside build/ and out/ first")
    if p.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"} or not 0 < p.stat().st_size <= 8 * 1024 * 1024:
        raise ValueError("Each keyframe must be a PNG/JPEG/WebP of at most 8 MB")
    return p.read_bytes()


def space_video(args, cfg):
    if args.mode == "flf2v":
        raise ValueError("The official HF Space has no last-frame input. Use Modal for flf2v.")
    try:
        from gradio_client import Client, handle_file
    except ImportError:
        raise ValueError("Install optional gradio_client in the thin venv to use --space (no local ML)") from None
    print("Using the official HF Space; its precision and GPU timing are not guaranteed by this script.")
    client = Client(SPACE, token=cfg.get("HF_TOKEN") or None, verbose=False)
    result = client.predict(prompt=args.prompt, image_path=handle_file(str(args.first)) if args.first else None,
                            height=1920, width=1088, duration_s=(args.frames - 1) / 24,
                            seed=args.seed, decoder="conv", auto_len=False, randomize_seed=False,
                            do_enhance=False, api_name="/run")
    video = result[0]
    if isinstance(video, dict):
        video = video.get("video") or video.get("path")
        if isinstance(video, dict):
            video = video.get("path")
    return Path(video).read_bytes()


def ltx(args, cfg):
    if args.dry_run:
        seconds = float(cfg.get("LTX25_EST_GPU_SECONDS") or 180)
        if not 0 < seconds <= 600:
            raise ValueError("LTX25_EST_GPU_SECONDS must be between 0 and 600")
        if args.space:
            print("Dry run: HF Space, no Modal GPU usage. Space charges/quotas not estimated.")
        elif args.prefetch_only:
            print("Dry run: CPU-only weight prefetch; 0 GPU seconds. CPU and volume storage may cost credits.")
        else:
            print(f"Dry run: assumed {seconds:g} RTX PRO 6000 seconds, {price(seconds, cfg)}. No job started.")
        return 0
    if args.space and args.prefetch_only:
        raise ValueError("Use either --space or --prefetch-only, not both")
    if not args.prefetch_only:
        if not args.prompt.strip() or (bool(args.first), bool(args.last)) != (args.mode != "t2v", args.mode == "flf2v"):
            raise ValueError("Provide --prompt; i2v also needs --first, flf2v needs --first and --last")
        if not 9 <= args.frames <= 121 or (args.frames - 1) % 8 or not 0 <= args.seed < 2**63:
            raise ValueError("Use --frames 8k+1 between 9 and 121, and a nonnegative 63-bit seed")
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}", args.name):
            raise ValueError("Use a simple --name without a file extension")
        dest = GEN / (args.name + ".mp4")
        if dest.exists():
            raise ValueError("Choose a new --name to avoid overwriting a generated asset")
        first, last = keyframe(args.first), keyframe(args.last)
    if args.space:
        data = space_video(args, cfg)
    else:
        if not args.prefetch_only:
            price(1, cfg)  # Validate the estimate inputs before spending credits.
        for k, v in cfg.items():
            if k.startswith("MODAL_") and v:
                os.environ.setdefault(k, v)
        if bool(cfg.get("MODAL_TOKEN_ID")) != bool(cfg.get("MODAL_TOKEN_SECRET")):
            raise ValueError("Supply both Modal token values in .env, or use an authenticated Modal profile")
        sys.path.insert(0, str(ROOT / "cloud"))
        import modal_ltx25 as worker
        from modal import enable_output

        with enable_output(), worker.app.run():
            cached = worker.prefetch.remote(cfg.get("HF_TOKEN", ""))
            print("LTX-2.5 cache: " + ("already ready" if cached["cached"] else "ready after CPU download"))
            if args.prefetch_only:
                print("0 GPU seconds; CPU and storage may use Modal credits.")
                return 0
            result = worker.generate.remote(args.mode, args.prompt, args.frames, args.seed, first, last)
        seconds = result["gpu_seconds"]
        print(f"GPU-backed function time: {seconds:.3f} s; estimated {price(seconds, cfg)}.")
        print("Use Modal usage/billing for billed GPU time and credit balances; this timer excludes provisioning.")
        data = result["mp4"]
    if data[4:8] != b"ftyp":
        raise ValueError("The service did not return an MP4")
    GEN.mkdir(parents=True, exist_ok=True)
    with dest.open("xb") as f:
        f.write(data)
    print(dest.relative_to(ROOT))
    return 0


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check", help="Read-only credential checks; no compute or weights")
    p = sub.add_parser("pixabay")
    p.add_argument("--query", required=True)
    p.add_argument("--kind", choices=("image", "video"), default="image")
    p.add_argument("--count", type=int, choices=range(1, 6), default=1)
    l = sub.add_parser("ltx")
    l.add_argument("--mode", choices=("t2v", "i2v", "flf2v"), default="t2v")
    l.add_argument("--prompt", default="")
    l.add_argument("--first", type=Path)
    l.add_argument("--last", type=Path)
    l.add_argument("--frames", type=int, default=49)
    l.add_argument("--seed", type=int, default=42)
    l.add_argument("--name", default="ltx25-clip")
    l.add_argument("--dry-run", action="store_true")
    l.add_argument("--prefetch-only", action="store_true")
    l.add_argument("--space", action="store_true", help="Explicit fallback: official HF Space (t2v/i2v only)")
    args = parser.parse_args()
    try:
        cfg = settings()
        return {"check": lambda: check(cfg), "ltx": lambda: ltx(args, cfg),
                "pixabay": lambda: pixabay(args, cfg)}[args.command]()
    except HTTPError as exc:
        return needs([f"The service returned HTTP {exc.code}. Check credentials, license access, or request limits."])
    except (URLError, TimeoutError):
        return needs(["Restore network access and retry."])
    except (ValueError, InvalidOperation) as exc:
        return needs([str(exc) or "Check the numeric pricing settings in .env."])
    except ModuleNotFoundError:
        return needs(["Use the existing thin .venv with Modal SDK 1.x installed."])
    except Exception as exc:
        return needs([f"The request did not complete ({type(exc).__name__}). Check the service run log before retrying."])


if __name__ == "__main__":
    sys.exit(main())
