"""Phase 2 originals: an acoustic set and an animated, alpha-bearing signal rotor."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def scene_setup(samples, size, transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    devices = [device.name for device in prefs.devices if device.use]
    if not devices:
        raise RuntimeError("Brand Lab Phase 2 requires an active Cycles OptiX device")
    print(f"[phase2] OptiX: {', '.join(devices)}", flush=True)
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.seed = 38
    scene.render.use_persistent_data = True
    scene.render.fps = 30
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("Stage World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.13, 0.19, 0.22, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.22
    scene.world = world
    return scene


def mat(name, color, roughness, metallic=0, emit=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    nodes = material.node_tree
    bsdf = nodes.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = emit
    return material


def box(name, xyz, size, material, bevel=.025):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    obj = bpy.context.object
    obj.name, obj.scale = name, size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    edge = obj.modifiers.new("Chamfer", "BEVEL")
    edge.width, edge.segments = bevel, 3
    obj.modifiers.new("Weighted highlights", "WEIGHTED_NORMAL")
    obj.data.materials.append(material)
    return obj


def area(name, pos, target, energy, color, size):
    bpy.ops.object.light_add(type="AREA", location=pos)
    light = bpy.context.object
    light.name = name
    light.data.energy, light.data.color, light.data.size = energy, color, size
    aim(light, target)


def camera(scene, pos, target, lens):
    bpy.ops.object.camera_add(location=pos)
    cam = bpy.context.object
    cam.data.lens = lens
    aim(cam, target)
    scene.camera = cam
    return cam


def still(scene, path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def acoustic_set(out):
    scene = scene_setup(48, (720, 1280))
    charcoal = mat("Dense acoustic felt", (.022, .037, .045), .84)
    rib = mat("Blackened aluminium", (.046, .078, .084), .44, .36)
    reveal = mat("Cyan window gasket", (.12, .65, .68), .70, emit=1.4)
    rim = mat("Warm safety filament", (.94, .41, .11), .57, emit=2.8)
    box("Floor", (0, 0, -.07), (24, 24, .10), charcoal)
    box("Back wall", (0, 2.98, 2.9), (18, .22, 5.9), charcoal)
    for n in range(-17, 18):
        z = 2.4 + .15 * math.cos(n * .35)
        box(f"Acoustic baffle {n}", (n * .24, 2.69, z), (.143, .32, 4.9), rib)
    # Off-axis bands create a room, not a cropped on-camera panel. The rear
    # emitter is physically lit and stays far behind the subject in comp.
    box("Cyan window", (-2.12, 2.51, 2.61), (.037, .026, 3.55), reveal, .004)
    box("Amber threshold", (1.43, 2.59, .42), (1.25, .035, .024), rim, .004)
    area("Left window", (-3.5, .9, 3.6), (-1.7, 2.6, 1.7), 260, (.39, .78, .83), 2.2)
    area("Warm backlight", (2.8, 1.8, 3.1), (.6, 2.8, 1.35), 100, (1.0, .63, .33), 2.1)
    area("Overhead spill", (.3, -.5, 4.4), (0, 2.6, 1.7), 210, (.52, .64, .78), 3.8)
    cam = camera(scene, (1.05, -4.6, 1.65), (-.85, 2.73, 1.73), 41)
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = 7.3
    cam.data.dof.aperture_fstop = 4.2
    still(scene, out / "set.png")


def torus(name, radius, diameter, material, parent, xyz=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=diameter / 2,
                                     major_segments=80, minor_segments=16, location=xyz)
    obj = bpy.context.object
    obj.name, obj.parent = name, parent
    obj.data.materials.append(material)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def signal_rotor(out, frames):
    scene = scene_setup(20, (512, 512), True)
    titanium = mat("Bead blasted titanium", (.45, .55, .57), .28, .88)
    lacquer = mat("Glazed blue-green enamel", (.02, .38, .42), .25, .46)
    hot = mat("Hot amber status light", (1, .25, .035), .38, emit=8)
    core = mat("Ceramic core", (.018, .034, .048), .28, .35)
    pivot = bpy.data.objects.new("Rotor drive", None)
    scene.collection.objects.link(pivot)
    cage = torus("Outer casing", .96, .105, titanium, pivot)
    mid = torus("Enamel inner gimbal", .70, .13, lacquer, pivot)
    torus("Edge accent", .91, .043, hot, cage, (0, 0, .039))
    torus("Core bearing", .31, .052, titanium, pivot)
    for i in range(12):
        a = i * math.tau / 12
        block = box(f"Chamfered ring lug {i:02d}", (.975 * math.cos(a), .975 * math.sin(a), 0),
                    (.064, .062, .15), titanium, .017)
        block.parent = cage
        block.rotation_euler.z = a
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=.27)
    orb = bpy.context.object
    orb.name, orb.parent = "Ceramic oscillator", pivot
    orb.data.materials.append(core)
    for i in (-1, 1):
        torus("Core telemetry", .182, .025, hot, orb, (0, 0, .19 * i))
    camera(scene, (0, -5.75, 2.02), (0, 0, 0), 58)
    area("White strip", (-2.8, -3.2, 3.8), (0, 0, 0), 630, (.87, .97, 1), 2.8)
    area("Cyan kicker", (2.6, 1.25, 1.4), (0, 0, 0), 420, (.38, .87, 1), 2.6)
    area("Warm reflector", (1.2, -3, -1.7), (0, 0, 0), 160, (1, .59, .28), 3.0)
    plate = out / "rotor"
    plate.mkdir()
    for n in range(frames):
        scene.frame_set(n + 1)
        t = n / 15  # Exported at half cadence; the alpha master doubles to 30 fps.
        pivot.rotation_euler = (.86 + .20 * math.sin(1.8 * t), -.3 + .27 * math.sin(1.65 * t), .55 * t)
        cage.rotation_euler.y = .24 * math.sin(2.2 * t)
        mid.rotation_euler = (1.20 + 1.17 * t, .28, -.67 * t)
        orb.rotation_euler.x = -.58 * t
        still(scene, plate / f"{n:04d}.png")
        if n in (0, frames // 2, frames - 1):
            print(f"[phase2] Cycles RGBA {n + 1}/{frames}", flush=True)

    # Keep exactly the same linear render for the two output transforms.
    scene.render.resolution_x, scene.render.resolution_y = 540, 960
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    scene.cycles.samples = 48
    box("Highlight strip backdrop", (0, 1.65, .2), (9, .28, 9), mat("Dark silver", (.028, .043, .054), .73))
    cam = scene.camera
    cam.data.lens = 44
    aim(cam, (0, 0, -.05))
    bpy.ops.render.render()
    image = bpy.data.images["Render Result"]
    for transform in ("Standard", "AgX"):
        scene.view_settings.view_transform = transform
        scene.view_settings.look = "None"
        image.save_render(str(out / f"tone-{transform.lower()}.png"), scene=scene)


if __name__ == "__main__":
    destination = Path(sys.argv[1])
    destination.mkdir(parents=True, exist_ok=True)
    acoustic_set(destination)
    signal_rotor(destination, int(sys.argv[2]))
