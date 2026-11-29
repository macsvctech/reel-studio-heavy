#!/usr/bin/env python3
"""
Cloud Labs Launcher (`cloud_labs_server.py`) — GCP Linux GPU VM ONLY.

Starts our 3 Node.js labs bound to 127.0.0.1 inside the GCP VM:
  - Brand Lab  127.0.0.1:4173
  - Storyboard 127.0.0.1:4174
  - Color Lab  127.0.0.1:4175

Access from Windows via `cloud_session.py labs`, which opens a single
`gcloud compute ssh` tunnel forwarding :4173, :4174, :4175, and :8188
directly to Windows `http://127.0.0.1:<port>` with zero public exposure
and zero proxy timeouts.
"""

from __future__ import annotations

import os
import signal
import subprocess
import time
from pathlib import Path
from typing import Any


REPO_DIR = Path(os.environ.get("WORKSPACE_DIR", "/workspace/reel-studio-v2")).resolve()

LAB_SERVICES = [
    ("Brand Lab", 4173, ["node", "scripts/brand-lab-server.mjs", "4173"]),
    ("Storyboard", 4174, ["node", "scripts/studio-server.mjs", "4174"]),
    ("Color Lab", 4175, ["node", "scripts/color-lab-server.mjs", "4175"]),
]


def main() -> int:
    children: list[tuple[str, subprocess.Popen[bytes]]] = []

    def _shutdown(_signum: int, _frame: Any) -> None:
        for _, proc in children:
            proc.terminate()
        raise SystemExit(0)

    signal.signal(signal.SIGINT, _shutdown)
    signal.signal(signal.SIGTERM, _shutdown)

    print(f"[cloud_labs] Starting local-loopback Labs inside GCP VM (repo={REPO_DIR})...", flush=True)
    for name, port, cmd in LAB_SERVICES:
        proc = subprocess.Popen(cmd, cwd=str(REPO_DIR))
        children.append((name, proc))
        print(f"[cloud_labs] {name:<12} listening on 127.0.0.1:{port} (tunnel via `cloud_session.py labs`)", flush=True)

    while True:
        time.sleep(5)


if __name__ == "__main__":
    raise SystemExit(main())
