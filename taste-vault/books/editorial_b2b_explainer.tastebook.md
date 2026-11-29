# TASTE BOOK: Editorial, Data & Hand-Drawn Explainers
**Book ID:** `editorial_b2b_explainer`
**Best For:** Finance/Tax educators, B2B SaaS founders, data comparisons, clear visual frameworks.
**Primary Stack:** Remotion SVG/Canvas (`rough.js`, `@remotion/paths`, `@remotion/three`) + HyperFrames WebGL/Backdrop Shaders.

## 1. Canvas, Safe Zones & Framing Discipline
- **Rule 1.1 — Strict 9:16 Safe Margins:** Every text node, chart label, and diagram arrow MUST stay inside `x: 80..1000` and `y: 285..1635` on `1080x1920`. Zero edge-bleed clipping on labels.
  - *Evidence:* `ref_10_claude_styles @ 00:00–00:14` (Framed card viewport on right with clean `1px` corner brackets + numbered index rail on left; zero cropped copy).
- **Rule 1.2 — Editorial Typography Pairing:** Pair clean tracked-out monospace/sans eyebrows (`0.12em` letter-spacing, `18–22px`) with high-character serif italics (*Instrument Serif* / *Playfair Display Italic*) for emotional hooks.
  - *Evidence:* `ref_10_claude_styles @ 00:00–00:14` (`"10 CLAUDE"` sans + `"Animation"` serif italic + `"THAT WENT VIRAL"` tracked uppercase).

## 2. Six Proven High-Retention Explainer Engines (Reusable Remotion/HyperFrames Recipes)
1. **`StrokeByStrokeNotebook` (Real-Time Pen Explainer):**
   - Cream field-notes card (`#FAF8F2`) with faint ruled border, handwritten font (*Caveat* / *Shantell Sans*), black ink illustrations drawn progressively via SVG `stroke-dashoffset`, with an angled blue pen nib tracking `getPointAtLength(progress)` in real time. Camera pans horizontally across canvas (`00:07–00:09`) and zooms out at the end (`00:11–00:14`) to reveal the complete 3-part mental model at once.
   - *Evidence:* `ref_hand_drawn_explainer @ 00:00–00:14` (`"Why we put things off"` -> `"The fix: make step one tiny"` -> full summary zoom-out).
2. **`VersusNeonComparison` (High-Contrast Financial/B2B Split):**
   - Deep obsidian card (`#0B0D12`), bold split header (`RENT vs BUY` with central circular `VS` badge), dual opposing progress bars in electric blue (`#2563EB`) vs warm amber (`#F97316`) with tabular monospace dollar readouts (`$2,100` vs `$2,850`).
   - *Evidence:* `ref_10_claude_styles @ 00:04–00:05` (`04 VERSUS`).
3. **`FrostedGlassUI` (Liquid Glass Card Over Bokeh):**
   - Animated out-of-focus warm/cool bokeh circles drifting in background + translucent container (`backdrop-filter: blur(28px) saturate(160%)`, `background: rgba(255,255,255,0.08)`, `1px solid rgba(255,255,255,0.22)` top-left specular border) with staggered list rows springing in (`80ms` stagger).
   - *Evidence:* `ref_10_claude_styles @ 00:13–00:14` (`10 FROSTED GLASS`).
4. **`Isometric3DShowcase` (Clean Hardware/Map/App Mockup — NO Toy Furniture):**
Use code with caution.
• Rendered via @remotion/three or HyperFrames Three.js (or Modal Blender ONLY with bevelled studio CAD/glass): clean floating iPhone UI card (06 APP MOCKUP @ 00:07), white minimalist 3D city blocks with glowing blue route line (07 3D MAP ROUTE @ 00:09), exploded dark hardware layers with mono callouts (05 3D TEARDOWN @ 00:06), or cyan wireframe hologram (09 HOLOGRAM @ 00:12).
5. RisographMultiplyPrint (Editorial Texture Card):
	• Warm off-white paper + overlapping cyan, magenta, and purple geometric/halftone shapes using mix-blend-mode: multiply and subtle misregistration jitter (2px).
	• Evidence: ref_10_claude_styles @ 00:10–00:11 (08 RISOGRAPH).
6. GlobeArcs & InkWash (Atmospheric Metaphor Cards):
	• Dotted dark-mode 3D globe with glowing orange bezier flight arcs (01 GLOBE ARCS @ 00:00) or layered minimal SVG ink-wash mountain silhouettes with crimson sun (02 INK WASH @ 00:02).

3. Hard Anti-Slop Bans (Enforced by Blind Reviewer)

• BAN 1: Never sculpt literal 3D rooms, chairs, or cartoon humans from Python primitives.
• BAN 2: Never stack OCIO/ACES + .cube LUTs on sRGB footage (keep skin tones natural; single subtle grade <= 0.45 intensity).
• BAN 3: Never ship text clipped off the 1080px horizontal bounds or overlapping burned-in captions.
