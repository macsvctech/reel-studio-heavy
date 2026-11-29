"""Private, scoped Modal preview server; no Color Lab."""

from __future__ import annotations

import http.cookies
import json
import re
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit


def make_server(board: Path, page: Path, study: Path | None, token: str, port: int = 4174, *,
                brand_lab: Path | None = None, project: str = "audio-vs-video-60",
                beat_ids: tuple[str, ...] = tuple(f"{i:02d}" for i in range(1, 8)), round_number: int = 1):
    done = threading.Event()
    result = {}
    cookie = "storyboard_review"
    token_bytes = token.encode()
    media = board / "storyboard-clips"
    files = {"/": page, "/storyboard.html": page}
    if study is not None:
        files["/hyperframes-callout.html"] = study
    master = "listening-seat-60-preview.mp4" if project == "audio-vs-video-60" else "preview.mp4"
    files[f"/{master}"] = board / master
    extras = ("matte-pass.mp4", "depth-pass.mp4", "room-0.jpg", "room-1.jpg") if project == "audio-vs-video-60" else (("rule-study.mp4",) if round_number == 1 else ())
    for name in (*extras, *[f"beat-{i}.mp4" for i in beat_ids]):
        files[f"/storyboard-clips/{name}"] = media / name
    if not all(file.is_file() for file in files.values()):
        raise RuntimeError("The full preview and its checked storyboard assets are not published yet")
    if brand_lab is not None and (brand_lab / "brand-lab.html").is_file():
        files["/brand-lab/"] = brand_lab / "brand-lab.html"
        for clip in (brand_lab / "clips").glob("*.mp4"):
            files[f"/brand-lab/clips/{clip.name}"] = clip
        if (brand_lab / "notes.json").is_file():
            files["/api/state"] = brand_lab / "notes.json"
    mime = {".html": "text/html; charset=utf-8", ".mp4": "video/mp4", ".jpg": "image/jpeg", ".json": "application/json"}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            # Access URLs carry an ephemeral bearer token; don't log query strings.
            pass

        def auth(self, query: str) -> tuple[bool, bool]:
            try:
                own = parse_qs(query, max_num_fields=16).get("token", [""])[0].encode()
                if secrets.compare_digest(own, token_bytes):
                    return True, True
                values = http.cookies.SimpleCookie(self.headers.get("Cookie", ""))
                return cookie in values and secrets.compare_digest(values[cookie].value.encode(), token_bytes), False
            except (ValueError, http.cookies.CookieError):
                return False, False

        def json_response(self, status: int, value: dict):
            data = json.dumps(value).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def do_POST(self):
            url = urlsplit(self.path)
            allowed, _ = self.auth(url.query)
            if not allowed:
                return self.json_response(401, {"error": "Open the private review link first"})
            if url.path != "/api/review":
                return self.json_response(404, {"error": "Not found"})
            if self.headers.get_content_type() != "application/json":
                return self.json_response(415, {"error": "Expected a JSON review"})
            try:
                size = int(self.headers.get("Content-Length", 0))
                if not 0 < size <= 60_000:
                    return self.json_response(413, {"error": "Oversize or empty review"})
                body = json.loads(self.rfile.read(size))
                if body.get("project") != project or body.get("round") != round_number:
                    raise ValueError("Wrong project or round")
                beats = body["beats"]
                if set(beats) != set(beat_ids):
                    raise ValueError("Incomplete beat list")
                if any(v["rating"] not in ("", "Keep", "Maybe", "Drop") or not isinstance(v["note"], str) for v in beats.values()):
                    raise ValueError("Invalid beat notes")
            except (TypeError, ValueError, AttributeError, KeyError):
                return self.json_response(400, {"error": "Invalid review format"})
            result.update(body)
            self.json_response(200, {"ok": True})
            done.set()

        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            url = urlsplit(self.path)
            allowed, set_cookie = self.auth(url.query)
            if not allowed:
                return self.json_response(401, {"error": "Open the private review link first"})
            file = files.get(url.path)
            if file is None:
                return self.json_response(404, {"error": "Not found"})
            size = file.stat().st_size
            first, last = 0, size - 1
            range_header = self.headers.get("Range") if file.suffix == ".mp4" else None
            if range_header:
                match = re.fullmatch(r"bytes=(\d{0,18})-(\d{0,18})", range_header)
                if match and (match[1] or match[2]):
                    if match[1]:
                        first = int(match[1])
                        last = min(int(match[2]), last) if match[2] else last
                    else:
                        first = max(0, size - int(match[2]))
                else:
                    first = size
                if first >= size or last < first:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            self.send_response(206 if range_header else 200)
            if set_cookie:
                self.send_header("Set-Cookie", f"{cookie}={token}; Path=/; Secure; HttpOnly; SameSite=Strict")
            if range_header:
                self.send_header("Content-Range", f"bytes {first}-{last}/{size}")
            if file.suffix == ".mp4":
                self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Type", mime[file.suffix])
            self.send_header("Content-Length", str(last - first + 1))
            self.send_header("Cache-Control", "private, no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            if self.command == "HEAD":
                return
            try:
                with file.open("rb") as body:
                    body.seek(first)
                    remaining = last - first + 1
                    while remaining:
                        chunk = body.read(min(65536, remaining))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass  # A reviewer chose another shot or scrubbed the video.

    return ThreadingHTTPServer(("0.0.0.0", port), Handler), done, result
