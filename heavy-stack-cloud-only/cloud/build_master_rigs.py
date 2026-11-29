#!/usr/bin/env python3
"""
Headless Blender 5.3 / 5.2.3 LTS `bpy` rig builder & plate renderer (RunPod Linux GPU ONLY).

Builds 3 reusable, parameter-driven `.blend` studio rigs at 1080x1920 @ 30fps:
  1. glass_stat_card.blend        — Dispersion refractive glass stat card with brass accents
  2. editorial_3d_callout.blend   — Matte editorial stone + brushed dark metal callout slab
  3. luxury_spatial_title.blend   — Floating extruded spatial title rig with warm rim light

Features:
  - World-lit by downloaded Poly Haven CC0 4K HDRIs
  - OpenColorIO / AgX color management (`view_transform = 'AgX'`)
  - Transparent film background (`film_transparent = True`)
  - Cycles GPU (OPTIX/CUDA fallback) + OpenImageDenoise
  - Smooth Bezier camera animation curves
  - Alpha-capable plate outputs ONLY: QuickTime ProRes 4444 (`.mov`) or VP9 RGBA (`.webm`)
  - 3-Pass Visual-Diff QC mode (`--qc-pass 1..3`) rendering frame `mid` at 64 samples
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path
from typing import Any

import bpy  # type: ignore


WIDTH = 1080
HEIGHT = 1920
FPS = 30
SAFE_Y_MIN = 285
SAFE_Y_MAX = 1635


def parse_blender_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Build & render 3D master rigs in headless Blender.")
    parser.add_argument("--repo-dir", default="/workspace/reel-studio-v2")
    parser.add_argument("--assets-dir", default="/workspace/taste-assets")
    parser.add_argument("--render-rig", default="", help="Rig name to render instead of building all 3")
    parser.add_argument("--spec", default="", help="Optional JSON spec overriding text/metric/colors")
    parser.add_argument("--qc-pass", type=int, default=0, help="1..3 renders 64-sample hero still qc_pass_<N>.png")
    parser.add_argument("--format", choices=["mov", "webm"], default="mov", help="Alpha plate container")
    return parser.parse_args(argv)


def configure_scene_cinema(scene: bpy.types.Scene, samples: int = 128) -> None:
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.cycles.device = "GPU"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.resolution_percentage = 100
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = 90
    scene.render.film_transparent = True

    # AgX / OpenColorIO
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        try:
            scene.view_settings.view_transform = "Filmic"
        except Exception:
            pass
    scene.view_settings.exposure = 0.0

    # Output image defaults (RGBA PNG frames compiled to ProRes 4444 .mov or VP9 .webm)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"


def require_optix() -> None:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    enabled = [device.name for device in prefs.devices if device.use]
    if not enabled:
        raise RuntimeError("Cycles could not detect an OptiX GPU; CPU rendering is disabled")
    print("[blender] OptiX: " + ", ".join(enabled), flush=True)


def setup_world_hdri(scene: bpy.types.Scene, assets_dir: Path, preferred_stem: str) -> None:
    world = bpy.data.worlds.get("StudioWorld") or bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.15
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    hdri_path = assets_dir / "hdris" / f"{preferred_stem}_4k.exr"
    if not hdri_path.exists():
        candidates = sorted((assets_dir / "hdris").glob("*.exr"))
        hdri_path = candidates[0] if candidates else hdri_path

    if hdri_path.exists():
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(hdri_path), check_existing=True)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.08, 0.14, 0.11, 1.0)


def make_glass_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("DispersionGlass")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.94, 0.96, 0.93, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.06
        bsdf.inputs["IOR"].default_value = 1.52
        if "Transmission Weight" in bsdf.inputs:
            bsdf.inputs["Transmission Weight"].default_value = 0.92
        elif "Transmission" in bsdf.inputs:
            bsdf.inputs["Transmission"].default_value = 0.92
    return mat


def make_brushed_brass_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("BrushedBrass")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.827, 0.698, 0.467, 1.0)  # #d3b277
        bsdf.inputs["Metallic"].default_value = 0.96
        bsdf.inputs["Roughness"].default_value = 0.24
    return mat


def make_editorial_stone_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("EditorialStone")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.086, 0.141, 0.114, 1.0)  # Deep forest stone
        bsdf.inputs["Roughness"].default_value = 0.62
    return mat


def make_parchment_ink_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("ParchmentInk")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.957, 0.945, 0.882, 1.0)  # #f4f1e1
        bsdf.inputs["Roughness"].default_value = 0.38
    return mat


def add_bezier_camera(scene: bpy.types.Scene, start_loc: tuple[float, float, float], end_loc: tuple[float, float, float]) -> bpy.types.Object:
    cam_data = bpy.data.cameras.new("StudioCamera")
    cam_data.lens = 50.0
    cam_obj = bpy.data.objects.new("StudioCamera", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    target = bpy.data.objects.new("CameraTarget", None)
    target.location = (0.0, 0.0, 0.0)
    scene.collection.objects.link(target)

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    cam_obj.location = start_loc
    cam_obj.keyframe_insert(data_path="location", frame=1)
    cam_obj.location = end_loc
    cam_obj.keyframe_insert(data_path="location", frame=90)

    anim = cam_obj.animation_data
    if anim and anim.action and anim.action_slot:
        for layer in anim.action.layers:
            for strip in layer.strips:
                bag = strip.channelbag(anim.action_slot)
                if bag is None:
                    continue
                for fc in bag.fcurves:
                    for kp in fc.keyframe_points:
                        kp.interpolation = "BEZIER"
                        kp.handle_left_type = "AUTO_CLAMPED"
                        kp.handle_right_type = "AUTO_CLAMPED"
    return cam_obj


def add_key_rim_lights(scene: bpy.types.Scene) -> None:
    key_data = bpy.data.lights.new("KeyArea", type="AREA")
    key_data.energy = 180.0
    key_data.size = 3.0
    key_obj = bpy.data.objects.new("KeyArea", key_data)
    key_obj.location = (2.6, -2.8, 2.2)
    scene.collection.objects.link(key_obj)

    rim_data = bpy.data.lights.new("BrassRim", type="AREA")
    rim_data.energy = 240.0
    rim_data.color = (1.0, 0.86, 0.62)
    rim_data.size = 2.0
    rim_obj = bpy.data.objects.new("BrassRim", rim_data)
    rim_obj.location = (-2.4, 2.2, 1.8)
    scene.collection.objects.link(rim_obj)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_bevel_box(name: str, scale: tuple[float, float, float], location: tuple[float, float, float], mat: bpy.types.Material) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.03
    bev.segments = 4
    obj.data.materials.append(mat)
    return obj


def add_3d_text(name: str, body: str, size: float, location: tuple[float, float, float], mat: bpy.types.Material) -> bpy.types.Object:
    bpy.ops.object.text_add(location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.body = body
    obj.data.align_x = "CENTER"
    obj.data.align_y = "CENTER"
    obj.data.size = size
    obj.data.extrude = 0.025
    obj.data.bevel_depth = 0.005
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    obj.data.materials.append(mat)
    return obj


def build_glass_stat_card(out_blend: Path, assets_dir: Path, spec: dict[str, Any] | None = None) -> None:
    clear_scene()
    scene = bpy.context.scene
    configure_scene_cinema(scene, samples=128)
    setup_world_hdri(scene, assets_dir, "studio_small_09")
    add_key_rim_lights(scene)
    add_bezier_camera(scene, (-0.35, -4.4, 0.12), (0.0, -4.1, 0.05))

    glass = make_glass_material()
    brass = make_brushed_brass_material()
    ink = make_parchment_ink_material()

    card = add_bevel_box("GlassCard", (1.85, 0.08, 1.05), (0.0, 0.0, 0.1), glass)
    add_bevel_box("BrassRule", (1.45, 0.09, 0.025), (0.0, -0.02, -0.24), brass)

    headline = (spec or {}).get("metric", "94%")
    sub = (spec or {}).get("label", "CLEAN RETENTION")
    add_3d_text("HeroMetric", headline, 0.42, (0.0, -0.06, 0.22), ink)
    add_3d_text("HeroSub", sub, 0.11, (0.0, -0.06, -0.06), brass)

    card.rotation_euler = (0.0, 0.0, math.radians(-5.0))
    card.keyframe_insert(data_path="rotation_euler", frame=1)
    card.rotation_euler = (0.0, 0.0, math.radians(3.0))
    card.keyframe_insert(data_path="rotation_euler", frame=90)

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))


def build_editorial_3d_callout(out_blend: Path, assets_dir: Path, spec: dict[str, Any] | None = None) -> None:
    clear_scene()
    scene = bpy.context.scene
    configure_scene_cinema(scene, samples=128)
    setup_world_hdri(scene, assets_dir, "photo_studio_loft_hall")
    add_key_rim_lights(scene)
    add_bezier_camera(scene, (0.3, -4.5, 0.2), (0.0, -4.15, 0.05))

    stone = make_editorial_stone_material()
    brass = make_brushed_brass_material()
    ink = make_parchment_ink_material()

    add_bevel_box("StoneSlab", (2.0, 0.14, 0.85), (0.0, 0.0, 0.05), stone)
    add_bevel_box("LeftBrassSpine", (0.04, 0.16, 0.72), (-0.92, -0.02, 0.05), brass)

    title = (spec or {}).get("title", "THE REAL SHIFT")
    caption = (spec or {}).get("subtitle", "01 / STUDIO PROOF")
    add_3d_text("CalloutTitle", title, 0.21, (0.04, -0.09, 0.14), ink)
    add_3d_text("CalloutSub", caption, 0.095, (0.04, -0.09, -0.14), brass)

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))


def build_luxury_spatial_title(out_blend: Path, assets_dir: Path, spec: dict[str, Any] | None = None) -> None:
    clear_scene()
    scene = bpy.context.scene
    configure_scene_cinema(scene, samples=128)
    setup_world_hdri(scene, assets_dir, "moonless_golf")
    add_key_rim_lights(scene)
    add_bezier_camera(scene, (0.0, -4.7, -0.15), (0.0, -4.0, 0.05))

    brass = make_brushed_brass_material()
    ink = make_parchment_ink_material()

    title = (spec or {}).get("title", "BUILT IN SILENCE")
    eyebrow = (spec or {}).get("eyebrow", "REEL STUDIO")
    add_3d_text("SpatialEyebrow", eyebrow, 0.10, (0.0, 0.0, 0.36), brass)
    add_3d_text("SpatialTitle", title, 0.28, (0.0, 0.0, 0.02), ink)
    add_bevel_box("HorizonRule", (1.6, 0.04, 0.015), (0.0, 0.0, -0.22), brass)

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))


def render_alarm_plate(output: Path) -> None:
    """Render a full-resolution, transparent ALARM/waveform rig without external assets."""
    from mathutils import Vector

    clear_scene()
    scene = bpy.context.scene
    configure_scene_cinema(scene, samples=32)
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    if not any(device.use for device in prefs.devices):
        raise RuntimeError("Cycles could not detect an OptiX GPU; CPU rendering is disabled")
    scene.cycles.device = "GPU"
    if hasattr(scene.cycles, "denoising_use_gpu"):
        scene.cycles.denoising_use_gpu = True
    scene.render.resolution_x = 900
    scene.render.resolution_y = 320
    scene.render.image_settings.color_depth = "8"
    scene.cycles.seed = 19
    setup_world_hdri(scene, Path("/nonexistent"), "")

    def aim(obj, target):
        obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.object.camera_add(location=(0.40, -7.0, 1.15))
    camera = bpy.context.object
    aim(camera, (0, 0, 0))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 6.0
    scene.camera = camera
    for position, power, color, size in [
        ((-3, -4, 5), 850, (1.0, 0.90, 0.78), 4.5),
        ((3, 1, 3), 1150, (1.0, 0.73, 0.48), 2.8),
        ((2, -4, -1), 160, (0.72, 0.86, 1.0), 4.0),
    ]:
        bpy.ops.object.light_add(type="AREA", location=position)
        lamp = bpy.context.object
        lamp.data.energy, lamp.data.color, lamp.data.size = power, color, size
        aim(lamp, (0, 0, 0))

    letter = add_3d_text("Alarm", "ALARM", 1.25, (0, -0.10, 0.23), make_parchment_ink_material())
    letter.data.font = bpy.data.fonts.load("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
    letter.data.extrude, letter.data.bevel_depth, letter.data.bevel_resolution = 0.10, 0.018, 4
    brass = make_brushed_brass_material()
    for i in range(39):
        x = (i - 19) * 0.123
        envelope = 0.28 + 0.60 * math.exp(-((i - 19) / 9) ** 2)
        height = 0.027 + envelope * (0.08 + 0.14 * abs(math.sin(i * 1.39)))
        add_bevel_box(f"Waveform {i:02}", (0.026, 0.065, height), (x, 0.04, -0.56), brass)
    scene.render.filepath = str(output)
    print("[blender] OptiX: " + ", ".join(device.name for device in prefs.devices if device.use), flush=True)
    bpy.ops.render.render(write_still=True)


def render_rig(rig_name: str, repo_dir: Path, assets_dir: Path, spec: dict[str, Any] | None, qc_pass: int, fmt: str) -> None:
    rigs_dir = repo_dir / "heavy-stack-cloud-only" / "templates" / "rigs"
    blend_path = rigs_dir / f"{rig_name}.blend"
    builders = {
        "glass_stat_card": build_glass_stat_card,
        "editorial_3d_callout": build_editorial_3d_callout,
        "luxury_spatial_title": build_luxury_spatial_title,
    }
    if rig_name not in builders:
        raise ValueError(f"Unknown rig '{rig_name}'. Choices: {list(builders.keys())}")

    builders[rig_name](blend_path, assets_dir, spec)
    require_optix()
    scene = bpy.context.scene
    plate_dir = repo_dir / "public" / "plates-3d" / rig_name
    plate_dir.mkdir(parents=True, exist_ok=True)

    if qc_pass > 0:
        if qc_pass > 3:
            raise ValueError("Visual-Diff QC enforces max 3 passes (--qc-pass 1..3).")
        configure_scene_cinema(scene, samples=64)
        scene.frame_set((scene.frame_start + scene.frame_end) // 2)
        out_png = plate_dir / f"qc_pass_{qc_pass}.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        print(f"[blender] QC Pass {qc_pass}/3 rendered (64 samples): {out_png}")
        return

    configure_scene_cinema(scene, samples=128)
    frames_dir = plate_dir / "_frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(frames_dir / "frame_")
    bpy.ops.render.render(animation=True)

    if fmt == "mov":
        out_plate = plate_dir / f"{rig_name}_rgba.mov"
        cmd = [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-framerate", str(FPS),
            "-i", str(frames_dir / "frame_%04d.png"),
            "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le",
            str(out_plate),
        ]
    else:
        out_plate = plate_dir / f"{rig_name}_rgba.webm"
        cmd = [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-framerate", str(FPS),
            "-i", str(frames_dir / "frame_%04d.png"),
            "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "18",
            str(out_plate),
        ]
    subprocess.run(cmd, check=True)
    print(f"[blender] Alpha plate ready: {out_plate}")


def main() -> int:
    args = parse_blender_args()
    repo_dir = Path(args.repo_dir)
    assets_dir = Path(args.assets_dir)
    rigs_dir = repo_dir / "heavy-stack-cloud-only" / "templates" / "rigs"

    spec_data = None
    if args.spec:
        spec_path = Path(args.spec)
        spec_data = json.loads(spec_path.read_text(encoding="utf-8")) if spec_path.exists() else json.loads(args.spec)

    if args.render_rig:
        render_rig(args.render_rig, repo_dir, assets_dir, spec_data, args.qc_pass, args.format)
        return 0

    build_glass_stat_card(rigs_dir / "glass_stat_card.blend", assets_dir)
    build_editorial_3d_callout(rigs_dir / "editorial_3d_callout.blend", assets_dir)
    build_luxury_spatial_title(rigs_dir / "luxury_spatial_title.blend", assets_dir)
    print(f"[blender] Built all 3 starter .blend rigs in {rigs_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
