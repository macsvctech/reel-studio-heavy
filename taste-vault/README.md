# Reference Vault and asset commands

From PowerShell in this workspace, use `.\.venv\Scripts\python.exe` for `python` below. The only local media tools are FFmpeg and FFprobe; do not install ML locally.

1. Drop MP4/MOV files into `reference-inbox/`. Run `python scripts/ref_vault.py inspect`. Open the named `frames-temp/<slug>/strip-*.jpg` pages; each tile advances one second. Scene scores are heuristic; the audio numbers are half-second peak and RMS dBFS, not LUFS.
2. Write `playbooks/<slug>.md` (>400 bytes) with exact timing, layout, layers, and how to reproduce them. Use the [Taste Library index](books/INDEX.md) to select a book, then append the reusable rules and add new filename/time evidence under `## Evidence Log` in that book. If the clip was inspected before the library migration, run `inspect` again before adding evidence.
3. Run `python scripts/ref_vault.py clean`. It deletes the inspected clip and its own scratch files only after verifying the source hash, playbook, and new evidence. Keep a copy outside the inbox if you want to retain the original.

```powershell
python scripts/fetch_assets.py check
python scripts/fetch_assets.py pixabay --query "rough paper texture"
python scripts/fetch_assets.py pixabay --kind video --query "night street tracking shot"
python scripts/fetch_assets.py ltx --dry-run
python scripts/fetch_assets.py ltx --prefetch-only
python scripts/fetch_assets.py ltx --mode t2v --name city-rain --prompt "Slow push through a rain-soaked city street at night, low amber light, natural reflections."
python scripts/fetch_assets.py ltx --mode flf2v --name whip --first keyframes/a.png --last keyframes/b.png --prompt "Whip pan right with motion blur, then settle into the final camera angle."
```

`i2v` takes `--first` only. The Modal path uses the pinned official distilled BF16 checkpoint, one CPU-only cache fill, and two GPU passes with a 2× latent upscaler. The generated canvas is 1088 × 1920 at 24 fps; crop four pixels per side for exact 1080 × 1920 without resizing. `--space` is an explicit optional fallback (install `gradio_client` only if needed); the official Space has no last-frame input or controlled BF16/GPU timing contract. Use the [Modal dashboard](https://modal.com/) for billed usage; the CLI reports observed GPU-function duration and an estimate, not a credit balance. CPU prefetch and volume storage can also use credits.
