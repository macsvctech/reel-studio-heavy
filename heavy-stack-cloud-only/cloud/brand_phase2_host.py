"""Package or privately serve only Heavy Stack Brand Lab Phase 02 artifacts."""

from __future__ import annotations

import json
import re
import secrets
import threading
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Callable
from urllib.parse import parse_qs, urlsplit


UI = Path(__file__).resolve().with_name("brand_phase2_ui")
LAB = "heavy-stack-brand-phase2"
BUNDLE = re.compile(r"[0-9a-f]{20}")
ASSET = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|mp4|mov)")
BOUNDED_RANGE = re.compile(r"bytes=(\d{0,18})-(\d{0,18})")
MIME = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8", ".jpg": "image/jpeg", ".mp4": "video/mp4",
        ".mov": "video/quicktime", ".json": "application/json"}


def load_bundle(root: Path) -> tuple[dict, dict[str, Path]]:
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    if not BUNDLE.fullmatch(manifest["bundle"]):
        raise ValueError("Expected a verified Phase 2 bundle ID")
    proofs = manifest["proofs"]
    if [row["id"] for row in proofs] != ["occlusion", "stage", "depth", "planes", "plate", "tone"]:
        raise ValueError("Expected exactly six verified Phase 2 proofs")
    names = {"passes.jpg", "signal-rotor-alpha.mov"}
    for row in proofs:
        for label in ("aFile", "bFile"):
            names.add(f"{row[label]}.jpg")
            if not row.get("still"):
                names.add(f"{row[label]}.mp4")
    if names != set(manifest["files"]) or not all(ASSET.fullmatch(name) for name in names):
        raise ValueError("The Phase 2 media list does not match its proofs")
    files = {f"/media/{name}": root / "media" / name for name in names}
    for name in ("verification.json", "phase2-contact.jpg"):
        files[f"/{name}"] = root / name
    if not all(file.is_file() and file.stat().st_size > 0 for file in files.values()):
        raise FileNotFoundError(f"The verified Phase 2 bundle is incomplete: {root}")
    return manifest, files


def index_bytes(manifest: dict, hosted: bool) -> bytes:
    template = (UI / "index.html").read_text(encoding="utf-8")
    embedded = json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return (template.replace("__PHASE2_MODE__", "hosted" if hosted else "local")
            .replace("__PHASE2_MANIFEST__", embedded)).encode()


def publish_local(root: Path) -> dict:
    manifest, _ = load_bundle(root)
    for name, content in (("lab.css", (UI / "lab.css").read_bytes()),
                          ("lab.js", (UI / "lab.js").read_bytes()),
                          ("index.html", index_bytes(manifest, hosted=False))):
        pending = root / f".{name}.part"
        pending.write_bytes(content)
        pending.replace(root / name)
    return manifest


def validate_review(data: object, manifest: dict) -> dict:
    if not isinstance(data, dict) or (data.get("lab"), data.get("bundle"), data.get("revision"), data.get("round")) != (
            LAB, manifest["bundle"], manifest["revision"], 1):
        raise ValueError("This review belongs to a different lab, bundle, or round")
    ids = {row["id"] for row in manifest["proofs"]}
    proofs, general = data.get("proofs"), data.get("general")
    if not isinstance(general, str) or len(general) > 3000 or not isinstance(proofs, dict) or set(proofs) != ids:
        raise ValueError("The review must include these six proofs and valid notes")
    votes = {}
    for row in manifest["proofs"]:
        id_ = row["id"]
        item = proofs[id_]
        if not isinstance(item, dict) or item.get("rating") not in ("Keep", "Maybe", "Drop"):
            raise ValueError("Rate each proof Keep, Maybe, or Drop")
        note = item.get("note")
        if not isinstance(note, str) or len(note) > 1500:
            raise ValueError("Invalid proof note")
        votes[id_] = {"rating": item["rating"], "note": note}
    return {"lab": LAB, "bundle": manifest["bundle"], "revision": manifest["revision"],
            "round": 1, "general": general, "proofs": votes}


def make_server(root: Path, token: str, origin: str, save: Callable[[dict], dict], port: int = 4173):
    manifest, files = load_bundle(root)
    files.update({f"/{name}": UI / name for name in ("lab.css", "lab.js")})
    page = index_bytes(manifest, hosted=True)
    done = threading.Event()
    lock = threading.Lock()
    result: dict = {}
    cookie = f"phase2_{manifest['bundle']}"
    local_token = token.encode()

    class Handler(BaseHTTPRequestHandler):
        def setup(self):
            self.request.settimeout(25)
            super().setup()

        def log_message(self, *_args):
            # Access query strings contain the short-lived private token.
            return

        def end_headers(self):
            self.send_header("Cache-Control", "private, no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; "
                             "img-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
            super().end_headers()

        def authorized(self) -> bool:
            try:
                cookies = SimpleCookie(self.headers.get("Cookie", ""))
                return cookie in cookies and secrets.compare_digest(cookies[cookie].value.encode(), local_token)
            except (ValueError, CookieError):
                return False

        def reply(self, code: int, data: bytes, mime: str):
            self.send_response(code)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def json_reply(self, code: int, data: dict):
            self.reply(code, json.dumps(data).encode(), MIME[".json"])

        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            url = urlsplit(self.path)
            if url.path in ("/", "/index.html") and url.query and self.command == "GET":
                try:
                    provided = parse_qs(url.query, max_num_fields=8).get("token", [""])[0]
                except ValueError:
                    provided = ""
                if secrets.compare_digest(provided.encode(), local_token):
                    self.send_response(303)
                    self.send_header("Location", "/")
                    self.send_header("Set-Cookie", f"{cookie}={token}; Path=/; Secure; HttpOnly; SameSite=Lax")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            if not self.authorized():
                return self.json_reply(401, {"error": "Open the private Phase 2 review link first."})
            if url.path in ("/", "/index.html"):
                return self.reply(200, page, MIME[".html"])
            if url.path == "/favicon.ico":
                return self.reply(204, b"", "image/x-icon")
            file = files.get(url.path)
            if file is None:
                return self.json_reply(404, {"error": "Not part of this Phase 2 bundle."})
            # MP4 scrubbing (and resumable alpha exports) requires byte ranges.
            length = file.stat().st_size
            first, last = 0, length - 1
            range_ = self.headers.get("Range") if file.suffix in {".mp4", ".mov"} else None
            if range_:
                m = BOUNDED_RANGE.fullmatch(range_)
                if m and (m[1] or m[2]):
                    if m[1]:
                        first = int(m[1])
                        last = min(last, int(m[2])) if m[2] else last
                    elif int(m[2]):
                        first = max(0, length - int(m[2]))
                    else:
                        first = length
                else:
                    first = length
                if first >= length or last < first:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{length}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            self.send_response(206 if range_ else 200)
            if file.suffix in {".mp4", ".mov"}:
                self.send_header("Accept-Ranges", "bytes")
            if range_:
                self.send_header("Content-Range", f"bytes {first}-{last}/{length}")
            remaining = last - first + 1
            self.send_header("Content-Type", MIME[file.suffix])
            self.send_header("Content-Length", str(remaining))
            self.end_headers()
            if self.command == "HEAD":
                return
            try:
                with file.open("rb") as stream:
                    stream.seek(first)
                    while remaining and (chunk := stream.read(min(remaining, 64 * 1024))):
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
            except (ConnectionError, TimeoutError):
                pass  # A reviewer changed previews or cancelled a download.

        def do_POST(self):
            if not self.authorized() or self.headers.get("Origin") != origin:
                return self.json_reply(403, {"error": "Open and submit from the private review page."})
            if self.path != "/api/review":
                return self.json_reply(404, {"error": "Not part of this Phase 2 bundle."})
            if self.headers.get_content_type() != "application/json":
                return self.json_reply(415, {"error": "Expected a JSON review."})
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 100_000:
                    return self.json_reply(413, {"error": "Review is empty or too large."})
                review = validate_review(json.loads(self.rfile.read(size)), manifest)
            except (ValueError, TimeoutError):
                return self.json_reply(400, {"error": "Invalid Phase 2 review."})
            with lock:
                if done.is_set():
                    return self.json_reply(409, {"error": "This private session already saved a review."})
                try:
                    result.update(save(review))
                except Exception as exc:
                    print(f"[phase2] Review was not saved: {exc!r}", flush=True)
                    return self.json_reply(500, {"error": "Could not save review. Download the draft instead."})
                try:
                    self.json_reply(200, {"saved": True})
                finally:
                    done.set()

    return ThreadingHTTPServer(("0.0.0.0", port), Handler), done, result


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Assemble the offline Phase 2 Brand Lab from verified Modal outputs")
    parser.add_argument("bundle_folder", type=Path)
    output = parser.parse_args().bundle_folder
    publish_local(output)
    print(f"Phase 2 Brand Lab ready: {output / 'index.html'}")
