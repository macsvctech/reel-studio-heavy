#!/usr/bin/env bash
# ==============================================================================
# suicide_watchdog.sh — Server-Side Zero-Burn GCP Auto-Delete Failsafe
# Runs inside the Linux GCP Compute Engine VM. Even if local Wi-Fi drops or
# the Windows laptop sleeps, this timer deletes the VM completely at
# MAX_POD_MINUTES (default: 90) via `gcloud compute instances delete`
# (and falls back to `sudo poweroff`, which paired with
# `--instance-termination-action=DELETE` and `--max-run-duration` deletes the VM).
# ==============================================================================
set -euo pipefail

MAX_POD_MINUTES="${MAX_POD_MINUTES:-90}"
GCP_ZONE="${GCP_ZONE:-}"
GCP_PROJECT_ID="${GCP_PROJECT_ID:-}"

if [[ -z "$GCP_ZONE" ]]; then
  GCP_ZONE="$(curl -fsSL -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/zone 2>/dev/null | awk -F/ '{print $NF}' || true)"
fi

SLEEP_SECONDS=$(( MAX_POD_MINUTES * 60 ))
echo "[watchdog] Armed for host=$(hostname) zone=${GCP_ZONE:-unknown}: auto-DELETE in ${MAX_POD_MINUTES}m (${SLEEP_SECONDS}s)."

sleep "$SLEEP_SECONDS"

echo "[watchdog] MAX_POD_MINUTES (${MAX_POD_MINUTES}m) reached! Deleting GCP VM $(hostname)..."
if [[ -n "$GCP_ZONE" ]] && command -v gcloud >/dev/null 2>&1; then
  PROJECT_FLAG=()
  if [[ -n "$GCP_PROJECT_ID" ]]; then
    PROJECT_FLAG=(--project="$GCP_PROJECT_ID")
  fi
  gcloud compute instances delete "$(hostname)" --zone="$GCP_ZONE" "${PROJECT_FLAG[@]}" --quiet || true
fi

# Fallback: triggers --instance-termination-action=DELETE on Spot/max-run-duration VMs
sudo poweroff || poweroff || true
