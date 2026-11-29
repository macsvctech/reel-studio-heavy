# reel-studio-heavy

Vertical reel studio for **1080x1920 @ 30fps** edits: Remotion compositions, HyperFrames scenes,
a Modal-hosted cloud GPU pipeline, locked brand kits and a taste library of proven editing recipes.

This repository is the **source** of the studio. Raw recordings, rendered outputs and local
runtimes are intentionally kept out of git.

## Layout

| Path | What it holds |
| --- | --- |
| `src/` | Remotion compositions, shared components, brand-locked motion |
| `brand/` | Personal brand kit (`BRAND.md`, theme, grade) and `brand/clients/<client>/` kits |
| `hyperframes/` | HyperFrames scenes and `rve-templates/` |
| `heavy-stack-cloud-only/` | Modal cloud GPU pipeline (`cloud_session.py`, skills, templates) |
| `scripts/` | Transcribe, asset fetch, storyboards, git sync helpers |
| `taste-vault/` | Taste library books, playbooks and reference index |
| `.agents/skills/` | Shared agent skill definitions (remotion-reel) |

## Not tracked (on purpose)

- `.env` and any `.env.*` (secrets live only on this machine)
- `public/recordings/`, `public/hyperframes/`, `public/gen-clips/` — raw inputs and renders
- `out/`, `hyperframes/**/renders/`, `staging/` — build output and scratch
- `public/music pack/`, `public/sound pack/` — junctions into `reel-studio-v2`
- `node_modules/`, `.venv/` — local runtimes (junctioned / thin)

The `pre-commit` hook refuses `.env` and any file larger than 50 MB, because GitHub rejects
blobs over 100 MB and this is a public repository.

## Commands

```console
npm run dev        # Remotion studio
npm run build      # bundle
npm run sync       # pull --rebase + push right now
```

## Git sync

Commits are pushed automatically by `.git/hooks` → `scripts/git-hooks/post-commit`, and a
Windows Scheduled Task (`ReelStudioGitSync`) pulls remote changes every 15 minutes and retries
any failed push.

Authentication uses `scripts/git-credential-gh.ps1`, which reads the token already stored by
Git Credential Manager from the Windows Credential Manager at runtime. No token is written to
disk and no credential prompt can block a background sync.

Re-create the whole setup on a fresh clone:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-git-sync.ps1
```

Sync activity is logged to `%LOCALAPPDATA%\ReelStudioGitSync\sync.log`.
