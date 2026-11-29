# Documentary motion and VFX template shortlist

These are sources to pull from, not installed dependencies or claims that any source was rendered with this project. The goal is full-screen editorial scenes, real evidence inserts, and motivated 3D transitions—not a pile of lower thirds.

| Need | Editable starting point | License and integration |
| --- | --- | --- |
| Kinetic type, screenshots, editorial wipe | [HyperFrames catalog](https://hyperframes.heygen.com/examples), e.g. `headline-slam`, `vox-annotate`, `screen-flow-carousel`, `whip-pan-cut`, `code-slice-hero` | [Apache-2.0 framework](https://github.com/heygen-com/hyperframes/blob/HEAD/LICENSE); check [third-party notices](https://github.com/heygen-com/hyperframes/blob/main/CREDITS.md) for the chosen item. Use actual source clips/screens in the slots. Keep existing RVE sources intact. |
| Numbers, comparison charts, UI and evidence cards | [Opus Motion Library](https://github.com/GovinduSasanka/opus-motion-library), e.g. `number-counter`, `bar-race`, `browser-mockup` | [MIT template code](https://github.com/GovinduSasanka/opus-motion-library/blob/main/LICENSE); retain notices. The [Remotion runtime license](https://www.remotion.dev/license) is separate. Replace demo values with sourced data. |
| 2D/3D camera rails, title/lighting studies, starter plates | [ANVE Motion Pack](https://github.com/anveai/motion-pack), specifically `camera/`, `templates/` and `blender/` | Upstream lists MIT code, CC0 generated media and LUTs, with separate notices for bundled fonts and third-party assets. Adapt the camera/easing or Blender recipe on Modal; use the in-house V2 rigs first when they fit. |
| Cinematic set/move bridges, video conditioning | [Official ComfyUI LTX-2.5 templates](https://docs.ltx.io/open-source-model/integration-tools/comfy-ui/) and [advanced example graphs](https://github.com/Lightricks/ComfyUI-LTXVideo/tree/main/example_workflows/2.5) | Includes first/last-frame, union depth/canny/pose control, and in/outpainting. Workflow JSON, custom node code, LoRAs and model weights have separate terms; check matching versions and [asset compatibility](https://docs.ltx.io/open-source-model/reference/workflow-asset-compatibility) before importing. Use on Modal for isolated B-roll or set plates, not clean talking-head footage. |
| Resolve/Fusion titles (if needed) | [Reactor FrameTools Caption Pack](https://gitlab.com/WeSuckLess/Reactor/-/commit/701473f92ed9f3743420cdf458655a5e3d6f0320) | MIT pack, OFL fonts. An editable `.setting` option in Resolve, not runnable in the current Remotion/Modal pipeline. |

The closest exact-style result was [SceneYard's Iman Gadzhi collection](https://sceneyard.com/library/style/iman-gadzhi) (documentary chapters, UI tables, comments and Google-result scenes). It's a useful visual reference, **not open source**: [its terms](https://sceneyard.com/terms) prohibit sharing or redistributing the raw After Effects project files. No `.aep` packs were copied.

## What to reach for first

1. **Paper explanation:** use the local `hyperframes/rve-templates/hand-drawn-callout` as the starter, but build a full-board stop-motion explanation with one moving mark at a time.
2. **Evidence wall:** use real screenshots/clips in HyperFrames `screen-flow-carousel` or the existing Remotion `MotionStrip`. Keep the anchor title fixed while the evidence changes. Crop/dim everything but the relevant proof.
3. **Spatial type:** composite a Modal SAM2.1/SAM3 + BEN2 matte against the V2 Blender `luxury_spatial_title` or a HyperFrames headline. First check that the word reads; only then let the silhouette overlap it.
4. **Scene transformation:** choose a rail/whip move for actual layered footage; use LTX only when the cut specifically warrants a generated set or B-roll bridge. Run a short proof before committing to the shot.
