"""Ephemeral CPU host for the independent Phase 2 Brand Lab; no rendering."""

from __future__ import annotations

import json
import secrets
import sys
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

import modal


app = modal.App("reel-studio-brand-phase2-review")
volume = modal.Volume.from_name("reel-studio-cache")
stack = Path(__file__).resolve().parents[1] if modal.is_local() else None
worker = "/opt/brand-phase2-host"
cache = Path("/cache/brand-phase2")
port = 4173
review_seconds = 1200
image = modal.Image.debian_slim(python_version="3.11")
if stack is not None:
    image = (image.add_local_file(stack / "cloud/brand_phase2_host.py", f"{worker}/brand_phase2_host.py")
             .add_local_dir(stack / "cloud/brand_phase2_ui", f"{worker}/brand_phase2_ui"))


@app.function(image=image, cpu=1, memory=512, volumes={"/cache": volume}, timeout=1320, scaledown_window=2)
def serve(bundle: str, token: str):
    sys.path.insert(0, worker)
    from brand_phase2_host import BUNDLE, make_server

    if not BUNDLE.fullmatch(bundle):
        raise ValueError("Invalid Phase 2 bundle ID")
    volume.reload()

    def persist(review: dict) -> dict:
        now = datetime.now(timezone.utc)
        name = f"round-1-{now:%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}.json"
        directory = cache / "reviews" / bundle
        directory.mkdir(parents=True, exist_ok=True)
        review = {**review, "submittedAt": now.isoformat()}
        (directory / name).write_text(json.dumps(review, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        volume.commit()
        return {"name": name, "review": review}

    with modal.forward(port) as tunnel:
        server, done, result = make_server(cache / bundle, token, tunnel.url.rstrip("/"), persist, port)
        with server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                expires = (datetime.now(timezone.utc) + timedelta(seconds=review_seconds)).isoformat()
                yield {"url": f"{tunnel.url.rstrip('/')}/?token={token}", "expires": expires}
                if done.wait(review_seconds):
                    yield result
            finally:
                server.shutdown()


@app.local_entrypoint()
def main() -> None:
    assert stack is not None
    sys.path.insert(0, str(stack / "cloud"))
    from brand_phase2_host import publish_local

    folder = stack.parent / "out/brand-phase2"
    manifest = publish_local(folder)
    for event in serve.remote_gen(manifest["bundle"], secrets.token_urlsafe(24)):
        if "url" in event:
            print(f"Phase 2 Brand Lab: {event['url']}", flush=True)
            print(f"[phase2] CPU-only playback. Expires on submit or {event['expires']}.", flush=True)
        else:
            path = folder / "reviews" / event["name"]
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(event["review"], indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            print(f"[phase2] Review saved: {path}", flush=True)
