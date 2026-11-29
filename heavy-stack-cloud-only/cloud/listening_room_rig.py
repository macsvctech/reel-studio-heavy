"""The Listening Seat: a real Cycles chair plate and an identical-picture A/B reverse."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

from build_master_rigs import clear_scene, configure_scene_cinema, make_brushed_brass_material


def material(name, color, roughness, metallic=0.0, fabric=False):
    result = bpy.data.materials.new(name)
    result.diffuse_color = color
    result.use_nodes = True
    tree = result.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if fabric:
        bsdf.inputs["Sheen Weight"].default_value = 0.33
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 145
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.24
        bump.inputs["Distance"].default_value = 0.013
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return result


def cube(name, xyz, size, radius, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    obj = bpy.context.object
    obj.name, obj.scale = name, size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bev = obj.modifiers.new("Soft edges", "BEVEL")
    bev.width, bev.segments = radius, 5
    obj.modifiers.new("Weighted highlights", "WEIGHTED_NORMAL")
    obj.data.materials.append(mat)
    obj.parent = parent
    return obj


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(name, pos, target, color, energy, size):
    bpy.ops.object.light_add(type="AREA", location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.data.energy, obj.data.color, obj.data.size = energy, color, size
    aim(obj, target)


def configure():
    clear_scene()
    scene = bpy.context.scene
    configure_scene_cinema(scene, samples=24)
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
    active = [dev.name for dev in prefs.devices if dev.use]
    if not active:
        raise RuntimeError("OptiX is required for The Listening Seat rig")
    print(f"[cycles] OptiX: {', '.join(active)}", flush=True)
    scene.cycles.device = "GPU"
    scene.cycles.use_persistent_data = True
    scene.cycles.seed = 41
    if hasattr(scene.cycles, "denoising_use_gpu"):
        scene.cycles.denoising_use_gpu = True
    scene.render.image_settings.color_depth = "8"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("Studio ambient")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.09, 0.15, 0.12, 1)
    scene.world.node_tree.nodes.get("Background").inputs[1].default_value = 0.32
    brass = make_brushed_brass_material()
    velvet = material("Pine velvet", (0.026, 0.116, 0.064, 1), 0.78, fabric=True)
    edge = material("Sage dyed piping", (0.075, 0.21, 0.13, 1), 0.68, fabric=True)
    base = material("Oiled walnut", (0.087, 0.047, 0.029, 1), 0.41)

    root = bpy.data.objects.new("Listener pivot", None)
    scene.collection.objects.link(root)
    cube("Seat frame", (0, 0.10, 0.61), (1.56, 1.42, 0.21), 0.095, base, root)
    cube("Cushion", (0, -0.02, 0.80), (1.38, 1.20, 0.32), 0.16, velvet, root)
    cube("Cushion seam", (0, -0.592, 0.80), (1.16, 0.038, 0.038), 0.017, edge, root)
    back = cube("Curved back", (0, 0.54, 1.51), (1.48, 0.35, 1.52), 0.17, velvet, root)
    back.rotation_euler.x = math.radians(-10)
    inset = cube("Inset back", (0, 0.36, 1.54), (1.28, 0.22, 1.29), 0.11, edge, root)
    inset.rotation_euler.x = back.rotation_euler.x
    for side in (-1, 1):
        for y in (-0.48, 0.61):
            leg = cube("Brass heel", (side * 0.62, y, 0.32), (0.15, 0.16, 0.62), 0.028, brass, root)
            leg.rotation_euler.y = side * math.radians(-7)
        cube("Arm support", (side * 0.754, -0.25, 0.97), (0.078, 0.085, 0.58), 0.032, brass, root)
        cube("Rounded brass arm", (side * 0.78, 0.02, 1.26), (0.102, 1.32, 0.092), 0.04, brass, root)
        cube("Velvet arm cap", (side * 0.78, -0.16, 1.31), (0.147, 0.74, 0.104), 0.048, velvet, root)

    light("Warm letterbox key", (-3.1, -4.0, 4.6), (0, 0, 1.15), (1.0, 0.86, 0.68), 580, 4.0)
    light("Brass rim", (2.5, 1.9, 3.4), (0, 0, 1.15), (1.0, 0.72, 0.42), 530, 2.1)
    light("Cool fill", (3.1, -2.0, 3.4), (0, 0, 1.15), (0.59, 0.86, 0.80), 210, 3.5)
    bpy.ops.object.camera_add(location=(2.4, -7.7, 2.42))
    camera = bpy.context.object
    camera.data.lens = 53
    aim(camera, (0, 0.16, 1.02))
    scene.camera = camera
    return scene, root, camera, brass


def render(out: Path, frames: int):
    scene, root, camera, brass = configure()
    out.mkdir(parents=True, exist_ok=True)
    insert = out / "chair-plates"
    insert.mkdir(exist_ok=True)
    # The shoulder sees only an edge of this asset. Use the same chair in the reveal.
    scene.render.resolution_x, scene.render.resolution_y = 580, 680
    camera.location = (2.6, -7.8, 2.45)
    camera.data.lens = 53
    aim(camera, (0, 0.10, 1.16))
    for number in range(0, frames, 2):
        relative = number - 12
        recoil = 0 if relative < 0 else math.sin(min(1, relative / 10) * math.pi / 2) * math.exp(-relative / 25)
        root.location.y = 0.60 * recoil
        root.rotation_euler.z = math.radians(-12 - 23 * recoil)
        root.rotation_euler.x = math.radians(7 * recoil)
        scene.frame_set(number + 1)
        scene.render.filepath = str(insert / f"{number:03d}.png")
        bpy.ops.render.render(write_still=True)

    scene.render.resolution_x, scene.render.resolution_y = 1080, 1920
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    scene.cycles.samples = 48
    root.rotation_euler = (0, 0, math.radians(-7))
    root.location.y = 0.0
    stage = material("Pine acoustic plaster", (0.016, 0.043, 0.031, 1), 0.86)
    panels = material("Soft absorbing panels", (0.024, 0.061, 0.043, 1), 0.88, fabric=True)
    cube("Infinite floor", (0, 0, -0.09), (200, 200, 0.16), 0.065, stage)
    cube("Rear wall", (0, 4.1, 3.1), (16, 0.25, 6.4), 0.05, stage)
    for i in range(-10, 11):
        cube(f"Acoustic rib {i}", (i * 0.37, 3.9, 2.5), (0.20, 0.21, 5.1), 0.04, panels)
    for x in (-1.18, 1.18):
        cube("Floor inlay", (x, 0.9, 0.002), (0.024, 8.5, 0.015), 0.004, brass)
    camera.location = (2.05, -6.90, 2.35)
    camera.data.lens = 51
    camera.data.dof.use_dof = True
    camera.data.dof.focus_distance = 7.3
    camera.data.dof.aperture_fstop = 3.2
    aim(camera, (0, 0.15, 1.16))
    scene.render.filepath = str(out / "listening-seat.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    render(Path(sys.argv[1]), int(sys.argv[2]))
