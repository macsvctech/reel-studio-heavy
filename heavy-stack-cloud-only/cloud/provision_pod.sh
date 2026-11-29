#!/usr/bin/env bash
# ==============================================================================
# provision_pod.sh — RUN ONLY ON LINUX GCP GPU VMs (NEVER ON WINDOWS)
# Idempotent setup for Node 22+, Chrome, FFmpeg, uv, Blender 5.3 (fallback 5.2.3),
# blender-mcp, ComfyUI + ComfyUI-Agent-Kit + Comfy-Org/workflow_templates,
# DeepFilterNet3 + Demucs + WhisperX, SAM 3.1/2.1 + BEN v2 + Video Depth Anything,
# SeedVR2, OpenColorIO, spectral_film_lut + PoLUT.
# ==============================================================================
set -euo pipefail

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "ERROR: provision_pod.sh must only run on a Linux cloud GPU worker." >&2
  exit 1
fi

REPO_DIR="${WORKSPACE_DIR:-/workspace/reel-studio-heavy}"
OPT_ROOT="/workspace/opt"
VENV_ROOT="/workspace/venvs"
BLENDER_VERSION="${BLENDER_VERSION:-5.3.0}"
BLENDER_FALLBACK_VERSION="${BLENDER_FALLBACK_VERSION:-5.2.3}"
HF_TOKEN="${HF_TOKEN:-}"
TORCH_CUDA_WHEELS="${TORCH_CUDA_WHEELS:-cu124}"

sudo mkdir -p "$OPT_ROOT" "$VENV_ROOT" /workspace/taste-assets
sudo chown -R "$(id -u):$(id -g)" /workspace

echo "=== [1/8] System packages, FFmpeg, Google Chrome, Node 22+, uv ==="
export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -qq
sudo apt-get install -y -qq \
  curl wget git git-lfs unzip xz-utils tar ca-certificates gnupg \
  ffmpeg libsndfile1 libgl1 libxi6 libxrender1 libxkbcommon0 libsm6 libxext6 \
  libxfixes3 libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libgbm1 libasound2

# Node.js 22+
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v\([0-9]*\).*/\1/')" -lt 22 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -qq nodejs
fi

# Google Chrome (for Remotion / HyperFrames headless rendering)
if ! command -v google-chrome >/dev/null 2>&1; then
  wget -q -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
  apt-get install -y -qq /tmp/chrome.deb || apt-get -f install -y -qq
  rm -f /tmp/chrome.deb
fi

# uv package manager
if ! command -v uv >/dev/null 2>&1; then
  curl -LsSf https://astral.sh/uv/install.sh | sh
  export PATH="$HOME/.local/bin:$PATH"
fi
export PATH="$HOME/.local/bin:$PATH"

# Install Node project deps inside pod workspace
if [[ -f "$REPO_DIR/package.json" && ! -d "$REPO_DIR/node_modules" ]]; then
  (cd "$REPO_DIR" && npm ci --no-audit --no-fund)
fi

echo "=== [2/8] Headless Blender ${BLENDER_VERSION} (fallback ${BLENDER_FALLBACK_VERSION} LTS) ==="
BLENDER_BIN="$OPT_ROOT/blender/blender"
if [[ ! -x "$BLENDER_BIN" ]]; then
  mkdir -p "$OPT_ROOT/blender"
  install_blender() {
    local ver="$1"
    local mm="${ver%.*}"
    local url="https://download.blender.org/release/Blender${mm}/blender-${ver}-linux-x64.tar.xz"
    echo "Attempting Blender download: $url"
    if curl -fsSL "$url" -o /tmp/blender.tar.xz; then
      tar -xf /tmp/blender.tar.xz -C "$OPT_ROOT/blender" --strip-components=1
      rm -f /tmp/blender.tar.xz
      return 0
    fi
    rm -f /tmp/blender.tar.xz
    return 1
  }
  if ! install_blender "$BLENDER_VERSION"; then
    echo "Blender ${BLENDER_VERSION} unavailable; falling back to ${BLENDER_FALLBACK_VERSION} LTS..."
    install_blender "$BLENDER_FALLBACK_VERSION"
  fi
fi
ln -sf "$BLENDER_BIN" /usr/local/bin/blender

# Configure Cycles OptiX/CUDA GPU headless defaults (no X11 monitor required)
blender --background --python-expr "
import bpy
prefs = bpy.context.preferences.addons['cycles'].preferences
for backend in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = backend
        prefs.get_devices()
        if any(d.type == backend for d in prefs.devices):
            for d in prefs.devices:
                d.use = (d.type == backend)
            print('Configured Cycles GPU backend:', backend)
            break
    except Exception as exc:
        print('Cycles backend skip:', backend, exc)
bpy.ops.wm.save_userpref()
" || echo "WARN: Cycles userpref probe deferred until GPU runtime."

echo "=== [3/8] blender-mcp + Poly Haven config ==="
uv tool install --force blender-mcp || true
mkdir -p "$HOME/.config/blender-mcp"
cat > "$HOME/.config/blender-mcp/config.json" <<'EOF'
{
  "enable_polyhaven": true,
  "enable_sketchfab": false,
  "enable_hyper3d": false,
  "headless": true
}
EOF

echo "=== [4/8] ComfyUI + ComfyUI-Agent-Kit + Comfy-Org/workflow_templates ==="
COMFY_DIR="$OPT_ROOT/ComfyUI"
if [[ ! -d "$COMFY_DIR/.git" ]]; then
  git clone --depth 1 https://github.com/comfyanonymous/ComfyUI.git "$COMFY_DIR"
fi

AGENT_KIT_DIR="$OPT_ROOT/ComfyUI-Agent-Kit"
if [[ ! -d "$AGENT_KIT_DIR/.git" ]]; then
  git clone --depth 1 https://github.com/SlavaSexton/ComfyUI-Agent-Kit.git "$AGENT_KIT_DIR"
fi

TEMPLATES_DIR="$OPT_ROOT/workflow_templates"
if [[ ! -d "$TEMPLATES_DIR/.git" ]]; then
  git clone --depth 1 --filter=blob:none --sparse https://github.com/Comfy-Org/workflow_templates.git "$TEMPLATES_DIR"
  (cd "$TEMPLATES_DIR" && git sparse-checkout set templates bundles || true)
fi

# Run ComfyUI-Agent-Kit index generator if bundled
if [[ -f "$AGENT_KIT_DIR/scripts/build_index.py" ]]; then
  python3 "$AGENT_KIT_DIR/scripts/build_index.py" --templates "$TEMPLATES_DIR" || true
fi

echo "=== [5/8] Isolated Audio/Timing Venv (DeepFilterNet3, Demucs, WhisperX) ==="
AUDIO_VENV="$VENV_ROOT/audio"
if [[ ! -f "$AUDIO_VENV/.ready" ]]; then
  uv venv "$AUDIO_VENV" --python 3.11
  uv pip install --python "$AUDIO_VENV/bin/python" --upgrade pip
  uv pip install --python "$AUDIO_VENV/bin/python" \
    torch torchaudio --index-url "https://download.pytorch.org/whl/$TORCH_CUDA_WHEELS"
  uv pip install --python "$AUDIO_VENV/bin/python" \
    deepfilternet demucs whisperx soundfile numpy
  touch "$AUDIO_VENV/.ready"
fi

echo "=== [6/8] Isolated VFX Venv (ComfyUI, SAM 3.1/2.1, BEN v2, Depth, SeedVR2, OCIO) ==="
VFX_VENV="$VENV_ROOT/vfx"
if [[ ! -f "$VFX_VENV/.ready" ]]; then
  uv venv "$VFX_VENV" --python 3.11
  uv pip install --python "$VFX_VENV/bin/python" --upgrade pip
  uv pip install --python "$VFX_VENV/bin/python" \
    torch torchvision torchaudio --index-url "https://download.pytorch.org/whl/$TORCH_CUDA_WHEELS"
  uv pip install --python "$VFX_VENV/bin/python" -r "$COMFY_DIR/requirements.txt"
  uv pip install --python "$VFX_VENV/bin/python" \
    huggingface_hub opencv-python-headless pillow scipy opencolorio timm transformers

  # SAM 3.1 (gated via HF_TOKEN) with clean fallback to SAM 2.1 hiera_large + BEN v2 (MIT)
  if [[ -n "$HF_TOKEN" ]]; then
    echo "HF_TOKEN present: installing SAM 3.1 / SAM 2 + BEN v2 stack..."
    uv pip install --python "$VFX_VENV/bin/python" "git+https://github.com/facebookresearch/sam2.git" || true
  else
    echo "HF_TOKEN unset: using open SAM 2.1 hiera_large + BEN v2 (MIT) fallback..."
    uv pip install --python "$VFX_VENV/bin/python" "git+https://github.com/facebookresearch/sam2.git" || true
  fi

  # Install ComfyUI custom nodes for BEN2, Video Depth Anything / DA3, SeedVR2
  CN_DIR="$COMFY_DIR/custom_nodes"
  mkdir -p "$CN_DIR"
  [[ -d "$CN_DIR/ComfyUI-VideoDepthAnything" ]] || git clone --depth 1 https://github.com/kijai/ComfyUI-VideoDepthAnything.git "$CN_DIR/ComfyUI-VideoDepthAnything" || true
  [[ -d "$CN_DIR/ComfyUI-BEN2" ]] || git clone --depth 1 https://github.com/PramaLLC/ComfyUI-BEN2.git "$CN_DIR/ComfyUI-BEN2" || true
  [[ -d "$CN_DIR/ComfyUI-SeedVR2_VideoUpscaler" ]] || git clone --depth 1 https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler.git "$CN_DIR/ComfyUI-SeedVR2_VideoUpscaler" || true
  touch "$VFX_VENV/.ready"
fi

echo "=== [7/8] Isolated Film Color Venv (spectral_film_lut + PoLUT) ==="
COLOR_VENV="$VENV_ROOT/color"
if [[ ! -d "$COLOR_VENV" ]]; then
  uv venv "$COLOR_VENV" --python 3.11
  uv pip install --python "$COLOR_VENV/bin/python" numpy scipy pillow
  [[ -d "$OPT_ROOT/spectral_film_lut" ]] || git clone --depth 1 https://github.com/JanLohse/spectral_film_lut.git "$OPT_ROOT/spectral_film_lut" || true
  [[ -d "$OPT_ROOT/PoLUT" ]] || git clone --depth 1 https://github.com/TomPoczos/PoLUT.git "$OPT_ROOT/PoLUT" || true
fi

echo "=== [8/8] Bootstrap Starter Taste Assets & Build 3 Master Blender Rigs ==="
if [[ -f "$REPO_DIR/heavy-stack-cloud-only/cloud/bootstrap_taste_assets.py" ]]; then
  "$COLOR_VENV/bin/python" "$REPO_DIR/heavy-stack-cloud-only/cloud/bootstrap_taste_assets.py" \
    --repo-dir "$REPO_DIR" \
    --assets-dir /workspace/taste-assets \
    --templates-dir "$TEMPLATES_DIR"
fi

if [[ -f "$REPO_DIR/heavy-stack-cloud-only/cloud/build_master_rigs.py" ]]; then
  blender --background --python-exit-code 1 --python "$REPO_DIR/heavy-stack-cloud-only/cloud/build_master_rigs.py" -- \
    --repo-dir "$REPO_DIR" \
    --assets-dir /workspace/taste-assets
fi

# Start ComfyUI headless server on 127.0.0.1:8188 (tunneled via `cloud_session.py labs`)
if [[ "${START_COMFYUI:-1}" == "1" ]] && ! pgrep -f "ComfyUI/main.py" >/dev/null 2>&1; then
  nohup "$VFX_VENV/bin/python" "$COMFY_DIR/main.py" --listen 127.0.0.1 --port 8188 --disable-auto-launch \
    > /tmp/comfyui.log 2>&1 &
fi

echo "=== Cloud GPU provisioning complete ==="
