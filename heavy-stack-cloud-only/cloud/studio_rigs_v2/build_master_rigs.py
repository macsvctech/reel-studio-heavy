#!/usr/bin/env python3
"""Cloud-only Cycles OptiX master rigs and straight-alpha plate renderer."""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

if sys.platform != "linux":
    raise SystemExit("Run the Blender worker on the Linux cloud GPU via cloud_session.py, not on Windows.")

# Importing the standalone bpy wheel registers Blender's native mesh modules.
import bpy  # type: ignore
import bmesh  # type: ignore
from bpy_extras.object_utils import world_to_camera_view  # type: ignore
from mathutils import Vector  # type: ignore

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bootstrap_taste_assets import studio_hdri_path, verified_studio_exr
from studio_rig_spec import MASTER_RIGS, parse_job, read_spec, rig_text

WIDTH = 1080
HEIGHT = 1920
FPS = 30
SAFE_Y_MIN = 285
SAFE_Y_MAX = 1635
FRAME_END = 90
MASTER_LOOK = "AgX - High Contrast"
KEY_COLOR = (1.0, 0.84, 0.68)
RIM_COLOR = (0.63, 0.79, 1.0)
FFMPEG = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostats", "-nostdin"]


def parse_blender_args() -> argparse.Namespace:
    # Supports both `python build_master_rigs.py …` (pinned Modal bpy wheel)
    # and `blender --background --python … -- …` (existing cloud pipeline).
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser(description="Build & render 3D master rigs in headless Blender.")
    parser.add_argument("--repo-dir", default="/workspace/reel-studio-v2")
    parser.add_argument("--assets-dir", default="/weights")
    parser.add_argument("--render-rig", default="", help="Rig name to render instead of building all 3")
    parser.add_argument("--spec", default="", help="Optional inline JSON or path overriding rig text and job settings")
    parser.add_argument("--qc-pass", type=int, choices=range(4), help="1..3 renders a 64-sample mid-frame still")
    parser.add_argument("--format", choices=["mov", "webm"], help="Alpha plate container")
    return parser.parse_args(argv)


def _configure_output(scene: bpy.types.Scene, samples: int) -> None:
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.device = "GPU"
    scene.render.resolution_x = WIDTH
    scene.render.resolution_y = HEIGHT
    scene.render.resolution_percentage = 100
    scene.render.fps = FPS
    scene.render.fps_base = 1.0
    scene.frame_start = 1
    scene.frame_end = FRAME_END
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"


def configure_scene_cinema(scene: bpy.types.Scene, samples: int = 128) -> None:
    """Compatibility for the Listening Room chair, which selects its own devices and lighting."""
    _configure_output(scene, samples)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.0


def configure_master_scene(scene: bpy.types.Scene, samples: int = 128) -> None:
    _configure_output(scene, samples)
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    enabled = [device.name for device in prefs.devices if device.use and device.type == "OPTIX"]
    if not enabled:
        raise RuntimeError("No OptiX device found; CPU and CUDA fallback are disabled for studio rigs")
    print(f"[blender] OptiX: {', '.join(enabled)}", flush=True)
    scene.cycles.denoising_use_gpu = True
    scene.cycles.seed = 41
    scene.cycles.use_persistent_data = True
    scene.cycles.film_transparent_glass = True
    scene.cycles.film_transparent_roughness = 0.2
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = MASTER_LOOK
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.5


def setup_world_hdri(scene: bpy.types.Scene, assets_dir: Path, asset_id: str, strength: float) -> None:
    path = studio_hdri_path(assets_dir, asset_id)
    if not verified_studio_exr(path, asset_id):
        raise RuntimeError(f"Missing or corrupt verified 2K studio EXR: {path}. Prefetch the studio pack on the cloud first.")
    if not 0.25 <= strength <= 0.4:
        raise ValueError("Studio HDRI fill must be in [0.25, 0.4]")
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.name = "Controlled studio fill"
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.name = "Verified Poly Haven EXR"
    env.image = bpy.data.images.load(str(path), check_existing=True)
    if tuple(env.image.size) != (2048, 1024):
        raise RuntimeError(f"Expected a 2048×1024 studio panorama: {path}")
    env.image.pack()  # Each returned .blend is self-contained; /weights is only the build cache.
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])


def make_brushed_brass_material() -> bpy.types.Material:
    mat = bpy.data.materials.new("BrushedBrass")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.827, 0.698, 0.467, 1.0)  # #d3b277
        bsdf.inputs["Metallic"].default_value = 0.96
        bsdf.inputs["Roughness"].default_value = 0.24
    return mat


def principled(name: str, color: tuple[float, float, float, float], roughness: float):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = color
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    return mat, bsdf


def make_frosted_glass() -> bpy.types.Material:
    mat, bsdf = principled("FrostedOpticalGlass", (0.92, 0.97, 0.96, 1.0), 0.13)
    bsdf.inputs["IOR"].default_value = 1.45
    bsdf.inputs["Transmission Weight"].default_value = 1.0
    return mat


def make_dark_metal() -> bpy.types.Material:
    mat, bsdf = principled("BrushedDarkAnodizedMetal", (0.055, 0.068, 0.072, 1.0), 0.31)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Anisotropic"].default_value = 0.62
    # Long strokes in the object's local X direction; change roughness rather
    # than cutting deep scratches into an otherwise clean machined surface.
    nt = mat.node_tree
    coord = nt.nodes.new("ShaderNodeTexCoord")
    stretch = nt.nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (4.0, 120.0, 120.0)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.0
    noise.inputs["Detail"].default_value = 2.0
    remap = nt.nodes.new("ShaderNodeMapRange")
    remap.inputs["To Min"].default_value = 0.25
    remap.inputs["To Max"].default_value = 0.38
    nt.links.new(coord.outputs["Object"], stretch.inputs[0])
    nt.links.new(stretch.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], remap.inputs["Value"])
    nt.links.new(remap.outputs["Result"], bsdf.inputs["Roughness"])
    return mat


def make_soft_ink(*, accent: bool = False) -> bpy.types.Material:
    name = "SoftEmissionBrassMark" if accent else "SoftEmissionParchment"
    color = (0.64, 0.37, 0.15, 1.0) if accent else (0.91, 0.84, 0.7, 1.0)
    mat, bsdf = principled(name, color, 0.37)
    bsdf.inputs["Emission Color"].default_value = color
    bsdf.inputs["Emission Strength"].default_value = 0.20 if accent else 0.12
    return mat


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def looked_at(obj: bpy.types.Object, point: tuple[float, float, float]) -> None:
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def ease_keys(obj: bpy.types.Object) -> None:
    animation = obj.animation_data
    for layer in animation.action.layers:
        for strip in layer.strips:
            bag = strip.channelbag(animation.action_slot)
            if bag is not None:
                for curve in bag.fcurves:
                    for key in curve.keyframe_points:
                        key.interpolation = "BEZIER"
                        key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"


def add_tracked_camera(scene: bpy.types.Scene, focus: bpy.types.Object, *, wide: bool = False) -> None:
    data = bpy.data.cameras.new("95 mm studio lens")
    data.type = "PERSP"
    data.lens = 95.0
    data.sensor_fit = "HORIZONTAL" if wide else "VERTICAL"
    data.sensor_width = data.sensor_height = 36.0
    data.dof.use_dof = True
    data.dof.focus_object = focus
    data.dof.aperture_fstop = 2.4
    data.dof.aperture_blades = 9
    camera = bpy.data.objects.new("Studio camera", data)
    scene.collection.objects.link(camera)
    scene.camera = camera

    aim = bpy.data.objects.new("Frame center", None)
    aim.location = (0.0, -0.08, 0.0)
    scene.collection.objects.link(aim)
    track = camera.constraints.new(type="TRACK_TO")
    track.target = aim
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    positions = ((-0.6, -16.8, 0.62), (0.2, -16.4, 0.43)) if wide else (
        (-0.68, -12.75, 0.40), (0.42, -12.20, 0.26),
    )
    for frame, pos in zip((1, FRAME_END), positions):
        camera.location = pos
        camera.keyframe_insert(data_path="location", frame=frame)
    ease_keys(camera)


def aim_area(scene, name, position, power, color, width, height, target):
    data = bpy.data.lights.new(name, type="AREA")
    data.shape = "RECTANGLE"
    data.energy, data.color, data.size, data.size_y = power, color, width, height
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    looked_at(obj, target)


def add_key_rim_lights(scene: bpy.types.Scene) -> None:
    aim_area(scene, "Warm softbox key", (-3.2, -4.1, 3.4), 590, KEY_COLOR, 3.5, 4.1, (0, 0, 0.1))
    aim_area(scene, "Cool strip rim", (2.4, 1.35, 2.65), 720, RIM_COLOR, 1.1, 3.4, (0.14, 0, 0.1))


def finish_mesh(obj: bpy.types.Object, width: float) -> None:
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50.0))
    bev = obj.modifiers.new("Machined edge · 6 segments", "BEVEL")
    bev.width = width
    bev.segments = 6
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(38.0)
    bev.harden_normals = True
    normals = obj.modifiers.new("Planar face normals", "WEIGHTED_NORMAL")
    normals.keep_sharp = True


def add_bevel_box(name, dimensions, location, mat, width):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dimensions
    finish_mesh(obj, width)
    obj.data.materials.append(mat)
    return obj


def add_3d_text(name, body, size, location, mat, *, width, depth, edge, serif=False, side=None):
    bpy.ops.object.text_add(location=location)
    obj = bpy.context.active_object
    obj.name = name
    fontfile = "DejaVuSerif.ttf" if serif else "DejaVuSans-Bold.ttf"
    obj.data.font = bpy.data.fonts.load(f"/usr/share/fonts/truetype/dejavu/{fontfile}", check_existing=True)
    obj.data.body, obj.data.size, obj.data.extrude = body, size, depth
    obj.data.align_x, obj.data.align_y = "CENTER", "CENTER"
    obj.data.resolution_u = 16
    obj.data.space_character = 1.05
    obj.data.materials.append(mat)
    bpy.context.view_layer.update()
    if obj.dimensions.x > width:
        scale = width / obj.dimensions.x
        obj.data.size *= scale
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    obj["label_source"] = body  # Renderable mesh; regenerate wording through the JSON spec.
    # Font extrusion is tiled for rendering. Weld the coincident cap and wall
    # vertices so the actual mesh bevel has shared edges to work on.
    mesh = bmesh.new()
    try:
        mesh.from_mesh(obj.data)
        bmesh.ops.remove_doubles(mesh, verts=list(mesh.verts), dist=0.00001)
        bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
        mesh.to_mesh(obj.data)
    finally:
        mesh.free()
    if side is not None:
        obj.data.materials.append(side)
        for face in obj.data.polygons:
            face.material_index = int(face.normal.z < 0.85)
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    finish_mesh(obj, edge)
    return obj


def glass_stat_card(text, metal, ink, accent):
    glass = make_frosted_glass()
    add_bevel_box("Frosted face", (2.04, 0.10, 1.26), (0, 0, 0), glass, 0.038)
    add_bevel_box("Inset anodized backing", (1.78, 0.12, 1.02), (0, 0.11, 0), metal, 0.04)
    add_bevel_box("Lower rail", (1.54, 0.039, 0.023), (0, -0.069, -0.16), accent, 0.005)
    add_3d_text("Metric label", text["label"], 0.138, (0, -0.077, -0.36), ink,
                width=1.64, depth=0.012, edge=0.003)
    return add_3d_text("Hero metric", text["metric"], 0.51, (0, -0.096, 0.14), ink,
                       width=1.7, depth=0.037, edge=0.009, serif=True, side=metal)


def editorial_3d_callout(text, metal, ink, accent):
    add_bevel_box("Machined callout", (2.10, 0.19, 0.99), (0, 0.05, 0), metal, 0.054)
    add_bevel_box("Frosted register", (0.098, 0.06, 0.64), (-0.89, -0.031, 0), make_frosted_glass(), 0.020)
    add_bevel_box("Register light", (0.033, 0.029, 0.24), (-0.89, -0.071, 0), accent, 0.011)
    add_bevel_box("Recess rule", (1.52, 0.035, 0.012), (0.10, -0.048, -0.058), accent, 0.004)
    add_3d_text("Callout index", text["subtitle"], 0.121, (0.10, -0.069, -0.23), ink,
                width=1.54, depth=0.013, edge=0.003)
    return add_3d_text("Callout title", text["title"], 0.26, (0.10, -0.086, 0.17), ink,
                       width=1.64, depth=0.033, edge=0.007, serif=True, side=metal)


def luxury_spatial_title(text, metal, ink, accent):
    add_bevel_box("Floating horizon", (1.95, 0.05, 0.044), (0, 0.04, -0.235), metal, 0.015)
    add_bevel_box("Horizon inlay", (0.65, 0.027, 0.014), (0, -0.004, -0.235), accent, 0.004)
    add_3d_text("Spatial eyebrow", text["eyebrow"], 0.122, (0, -0.055, 0.33), accent,
                width=1.47, depth=0.018, edge=0.004)
    return add_3d_text("Spatial title", text["title"], 0.31, (0, -0.075, 0.033), ink,
                       width=2.06, depth=0.055, edge=0.008, serif=True, side=metal)


BUILDERS = {
    "glass_stat_card": (glass_stat_card, "studio_small_09", 0.32),
    "editorial_3d_callout": (editorial_3d_callout, "studio_small_03", 0.28),
    "luxury_spatial_title": (luxury_spatial_title, "studio_small_08", 0.36),
}


def animate_assembly(scene: bpy.types.Scene) -> None:
    root = bpy.data.objects.new("Linked plate assembly", None)
    scene.collection.objects.link(root)
    for obj in list(scene.objects):
        if obj.type == "MESH":
            obj.parent = root
    for frame, yaw in ((1, 6.0), (FRAME_END, -6.0)):
        root.rotation_euler.z = math.radians(yaw)
        root.keyframe_insert(data_path="rotation_euler", frame=frame)
    ease_keys(root)


def validate_materials(meshes) -> dict[str, dict[str, float]]:
    used = {mat.name: mat for obj in meshes for mat in obj.data.materials if mat is not None}
    materials = {}
    for name, mat in sorted(used.items()):
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        roughness = bsdf.inputs["Roughness"]
        transmission = bsdf.inputs["Transmission Weight"].default_value
        if name == "FrostedOpticalGlass":
            ior = bsdf.inputs["IOR"].default_value
            if transmission != 1 or abs(ior - 1.45) > 1e-5 or roughness.is_linked or not 0.08 <= roughness.default_value <= 0.18:
                raise RuntimeError(f"{name}: expected a fixed frosted glass shader")
            materials[name] = {"ior": round(ior, 3), "roughness": round(roughness.default_value, 3)}
        elif transmission != 0:
            raise RuntimeError(f"{name}: only the frosted shader may use transmission")
        elif name == "BrushedDarkAnodizedMetal":
            anisotropy = bsdf.inputs["Anisotropic"].default_value
            if bsdf.inputs["Metallic"].default_value != 1 or not roughness.is_linked or anisotropy <= 0:
                raise RuntimeError(f"{name}: missing brushed-metal response")
            materials[name] = {"anisotropy": round(anisotropy, 3)}
        elif name in {"SoftEmissionParchment", "SoftEmissionBrassMark"}:
            emission = bsdf.inputs["Emission Strength"].default_value
            if not 0 < emission <= 0.25:
                raise RuntimeError(f"{name}: emission must remain soft")
            materials[name] = {"emission": round(emission, 3)}
        else:
            raise RuntimeError(f"Unexpected studio material: {name}")
    return materials


def validate_look(scene: bpy.types.Scene, *, portrait: bool = True) -> dict[str, Any]:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    devices = [dev for dev in prefs.devices if dev.use]
    if (prefs.compute_device_type != "OPTIX" or not devices or any(dev.type != "OPTIX" for dev in devices)
            or scene.render.engine != "CYCLES" or scene.cycles.device != "GPU"):
        raise RuntimeError("Expected Cycles with OptiX devices only")
    if (scene.view_settings.view_transform != "AgX" or scene.view_settings.look != MASTER_LOOK
            or not scene.render.film_transparent or not scene.render.use_motion_blur
            or scene.render.motion_blur_shutter != 0.5 or scene.render.image_settings.color_mode != "RGBA"):
        raise RuntimeError("The AgX, motion blur or transparent film contract was not applied")
    camera = scene.camera
    lens = camera.data
    if (lens.type != "PERSP" or not 85 <= lens.lens <= 105 or not lens.dof.use_dof
            or not 2 <= lens.dof.aperture_fstop <= 2.8 or lens.dof.focus_object is None
            or not any(track.type == "TRACK_TO" and track.target for track in camera.constraints)):
        raise RuntimeError("Expected tracked telephoto framing and DOF locked to the hero lettering")
    world = scene.world.node_tree.nodes
    image = world["Verified Poly Haven EXR"].image
    strength = world["Controlled studio fill"].inputs["Strength"].default_value
    if not image.packed_file or tuple(image.size) != (2048, 1024) or not 0.25 <= strength <= 0.4:
        raise RuntimeError("Expected a packed, verified 2K studio EXR with restrained fill")

    lights = [obj for obj in scene.objects if obj.type == "LIGHT"]
    colors = {"Warm softbox key": KEY_COLOR, "Cool strip rim": RIM_COLOR}
    if {obj.name for obj in lights} != colors.keys() or any(
        obj.data.type != "AREA" or math.dist(obj.data.color, colors[obj.name]) > 1e-5 for obj in lights
    ):
        raise RuntimeError("The studio must use an aimed warm area key and cool area rim")
    if any((obj.rotation_euler.to_quaternion() @ Vector((0, 0, -1))).dot((-obj.location).normalized()) < 0.99 for obj in lights):
        raise RuntimeError("An area light is not aimed at the plate")

    meshes = [obj for obj in scene.objects if obj.type == "MESH"]
    parts = []
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in meshes:
        bevel = next((mod for mod in obj.modifiers if mod.type == "BEVEL"), None)
        if (any(abs(scale - 1) > 1e-5 for scale in obj.scale) or bevel is None or bevel.segments < 4
                or not bevel.harden_normals or not all(face.use_smooth for face in obj.data.polygons)):
            raise RuntimeError(f"{obj.name}: scale, bevel or smooth shading contract not met")
        base_count, rounded_count = len(obj.data.polygons), len(obj.evaluated_get(deps).data.polygons)
        if not base_count or rounded_count <= base_count:
            raise RuntimeError(f"{obj.name}: mesh bevel created no rounded topology")
        parts.append({"name": obj.name, "bevel_segments": bevel.segments, "base_faces": base_count,
                      "rounded_faces": rounded_count, "text": obj.get("label_source")})

    x_min, y_min, x_max, y_max = math.inf, math.inf, -math.inf, -math.inf
    samples = (1, 12, 23, 34, 45, 56, 67, 78, FRAME_END)
    width, height = scene.render.resolution_x, scene.render.resolution_y
    for frame in samples:
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        camera_eval = camera.evaluated_get(deps)
        for obj in meshes:
            evaluated = obj.evaluated_get(deps)
            for bound in evaluated.bound_box:
                p = world_to_camera_view(scene, camera_eval, evaluated.matrix_world @ Vector(bound))
                if p.z <= 0:
                    raise RuntimeError(f"{obj.name} fell behind the studio camera")
                x, y = p.x * width, (1 - p.y) * height
                x_min, y_min, x_max, y_max = min(x_min, x), min(y_min, y), max(x_max, x), max(y_max, y)
    low, high = (SAFE_Y_MIN, SAFE_Y_MAX) if portrait else (12, height - 12)
    if not (24 <= x_min < x_max <= width - 24 and low <= y_min < y_max <= high):
        raise RuntimeError(f"Projected plate exceeds frame-safe limits: {(x_min, y_min, x_max, y_max)}")
    scene.frame_set(45)
    return {
        "blender": bpy.app.version_string, "engine": "Cycles", "compute": "OptiX",
        "devices": [dev.name for dev in devices], "look": scene.view_settings.look,
        "film_transparent": scene.render.film_transparent, "shutter_frames": scene.render.motion_blur_shutter,
        "lens_mm": lens.lens, "f_stop": round(lens.dof.aperture_fstop, 2), "focus": lens.dof.focus_object.name,
        "world_exr": Path(image.filepath).name, "world_pixels": list(image.size), "world_packed": bool(image.packed_file),
        "world_strength": round(strength, 2), "area_lights": [obj.name for obj in lights],
        "projected_bounds_xyxy": [round(n, 1) for n in (x_min, y_min, x_max, y_max)],
        "checked_frames": list(samples), "meshes": parts, "materials": validate_materials(meshes),
    }


def build_studio_rig(rig_name: str, blend: Path, assets_dir: Path, spec: dict[str, Any] | None = None) -> dict[str, Any]:
    text = rig_text(rig_name, spec)
    builder, hdri, strength = BUILDERS[rig_name]
    clear_scene()
    scene = bpy.context.scene
    configure_master_scene(scene)
    setup_world_hdri(scene, assets_dir, hdri, strength)
    add_key_rim_lights(scene)
    hero = builder(text, make_dark_metal(), make_soft_ink(), make_soft_ink(accent=True))
    animate_assembly(scene)
    add_tracked_camera(scene, hero)
    report = validate_look(scene)
    scene["rig_id"] = rig_name
    scene["text_spec_json"] = json.dumps(text, ensure_ascii=False)
    scene.render.filepath = "//renders/frame_"
    blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    return report


def render_alarm_plate(output: Path, assets_dir: Path = Path("/weights")) -> None:
    """Keep the smoke compositor's 900×320 RGBA8 contract, with strict studio lighting."""
    clear_scene()
    scene = bpy.context.scene
    configure_master_scene(scene, samples=32)
    scene.render.resolution_x, scene.render.resolution_y = 900, 320
    scene.render.image_settings.color_depth = "8"
    setup_world_hdri(scene, assets_dir, "studio_small_09", 0.32)
    add_key_rim_lights(scene)
    metal, accent = make_dark_metal(), make_soft_ink(accent=True)
    hero = add_3d_text("Alarm", "ALARM", 1.25, (0, -0.10, 0.27), make_soft_ink(),
                       width=4.7, depth=0.10, edge=0.018, side=metal)
    for i in range(39):
        x = (i - 19) * 0.123
        envelope = 0.28 + 0.60 * math.exp(-((i - 19) / 9) ** 2)
        height = 0.027 + envelope * (0.08 + 0.14 * abs(math.sin(i * 1.39)))
        add_bevel_box(f"Waveform {i:02}", (0.026, 0.065, height), (x, 0.04, -0.56), accent, 0.009)
    animate_assembly(scene)
    add_tracked_camera(scene, hero, wide=True)
    validate_look(scene, portrait=False)
    scene.render.filepath = str(output)
    bpy.ops.render.render(write_still=True)
    alpha_check(output, 900, 320, portrait=False)


def alpha_check(path: Path, width: int = WIDTH, height: int = HEIGHT, *, portrait: bool = True) -> dict[str, Any]:
    # libvpx is needed to decode VP9's separate alpha plane, not FFmpeg's native decoder.
    decoder = ["-c:v", "libvpx-vp9"] if path.suffix == ".webm" else []
    alpha = subprocess.check_output(FFMPEG + decoder + [
        "-i", str(path), "-frames:v", "1", "-vf", "format=rgba,alphaextract", "-pix_fmt", "gray", "-f", "rawvideo", "-",
    ])
    if len(alpha) != width * height:
        raise RuntimeError(f"Wrong dimensions or unreadable alpha in {path.name}")
    transparent = alpha.count(0)
    coverage = alpha.translate(bytes(255 if value >= 12 else 0 for value in range(256)))
    visible = coverage.count(255)
    if visible < width * height * 0.015 or transparent < width * height * 0.5:
        raise RuntimeError(f"Expected a nonempty plate with real transparent surroundings: {path.name}")
    first, last = coverage.index(255), coverage.rindex(255)
    top, bottom = first // width, last // width + 1
    left, right = width, 0
    for y in range(top, bottom):
        row = coverage[y * width:(y + 1) * width]
        if (x := row.find(b"\xff")) >= 0:
            left, right = min(left, x), max(right, row.rfind(b"\xff") + 1)
    if portrait and not (SAFE_Y_MIN <= top < bottom <= SAFE_Y_MAX and 0 < left < right < width):
        raise RuntimeError(f"Visible alpha lies outside the 4:5 safe band: {(left, top, right, bottom)}")
    return {"dimensions": [width, height], "alpha_bounds_xyxy": [left, top, right, bottom],
            "transparent_pixels_pct": round(100 * transparent / len(alpha), 2),
            "partial_alpha_pixels": len(alpha) - transparent - alpha.count(255)}


def encode_alpha(input_path: Path, output: Path, frames: int) -> dict[str, Any]:
    fmt = output.suffix
    if fmt not in (".mov", ".webm"):
        raise ValueError("A studio plate must be .mov or .webm")
    encoder = (["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-alpha_bits", "16"]
               if fmt == ".mov" else ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "18"])
    subprocess.run(FFMPEG + ["-y", "-framerate", str(FPS), "-start_number", "1", "-i", str(input_path),
                            "-frames:v", str(frames), "-vf", "scale=out_color_matrix=bt709",
                            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
                            *encoder, str(output)], check=True)
    row, = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries",
        "stream=codec_name,profile,width,height,nb_read_frames,avg_frame_rate:stream_tags=alpha_mode", "-of", "json", str(output),
    ]))["streams"]
    if ((row["width"], row["height"], int(row["nb_read_frames"]), row["avg_frame_rate"]) != (WIDTH, HEIGHT, frames, "30/1")
            or (fmt == ".mov" and (row["codec_name"], row["profile"]) != ("prores", "4444"))
            or (fmt == ".webm" and (row["codec_name"] != "vp9" or row.get("tags", {}).get("alpha_mode") != "1"))):
        raise RuntimeError(f"Invalid encoded plate: {row}")
    return {"codec": row["codec_name"], "profile": row["profile"], "fps": FPS, "frames": frames, **alpha_check(output)}


def render_rig(rig_name: str, repo_dir: Path, assets_dir: Path, spec: dict[str, Any] | None, qc_pass: int, fmt: str) -> None:
    parse_job({**(spec or {}), "rig": rig_name, "qc_pass": qc_pass, "format": fmt})
    rigs_dir = repo_dir / "heavy-stack-cloud-only" / "templates" / "rigs"
    report = build_studio_rig(rig_name, rigs_dir / f"{rig_name}.blend", assets_dir, spec)
    scene = bpy.context.scene
    plate_dir = repo_dir / "public" / "plates-3d" / rig_name
    plate_dir.mkdir(parents=True, exist_ok=True)

    if qc_pass > 0:
        scene.cycles.samples = 64
        out_png = plate_dir / f"qc_pass_{qc_pass}.png"
        scene.render.filepath = str(out_png)
        bpy.ops.render.render(write_still=True)
        report.update({"qc_pass": qc_pass, "frame": scene.frame_current, "samples": scene.cycles.samples,
                       "alpha": alpha_check(out_png)})
        destination = out_png.with_suffix(".json")
        print(f"[blender] QC Pass {qc_pass}/3 rendered (64 samples): {out_png}", flush=True)
    else:
        with tempfile.TemporaryDirectory(prefix="studio-rig-frames-") as tmp:
            frames_dir = Path(tmp)
            scene.render.filepath = str(frames_dir / "frame_")
            bpy.ops.render.render(animation=True)
            out_plate = plate_dir / f"{rig_name}_rgba.{fmt}"
            report.update({"samples": scene.cycles.samples, "alpha": encode_alpha(frames_dir / "frame_%04d.png", out_plate, FRAME_END)})
        destination = out_plate.with_suffix(".json")
        print(f"[blender] Verified alpha plate ready: {out_plate}", flush=True)
    destination.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    args = parse_blender_args()
    repo_dir = Path(args.repo_dir)
    assets_dir = Path(args.assets_dir)
    rigs_dir = repo_dir / "heavy-stack-cloud-only" / "templates" / "rigs"

    spec_data = read_spec(args.spec, repo_dir)
    if args.render_rig or args.spec or args.qc_pass is not None or args.format is not None:
        if args.render_rig:
            spec_data["rig"] = args.render_rig
        if args.qc_pass is not None:
            spec_data["qc_pass"] = args.qc_pass
        if args.format is not None:
            spec_data["format"] = args.format
        rigs, qc_pass, fmt = parse_job(spec_data)
        for name in rigs:
            render_rig(name, repo_dir, assets_dir, spec_data, qc_pass, fmt)
        return 0

    for name in MASTER_RIGS:
        build_studio_rig(name, rigs_dir / f"{name}.blend", assets_dir)
    print(f"[blender] Built all 3 starter .blend rigs in {rigs_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
