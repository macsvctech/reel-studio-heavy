# Transition showcase — type occupies the scene

Source: `SnapReels.Net_AQMqoFtoR95bNK8XXmWfgsEJlcaCrkbAFyKhniUiJIy0WQpV1CV3o9G27iuUxOUKzo5auNWRGrEluImeviYFd1G69q5sqfqqGk0wSo8.mp4`. 31.576s, 24fps. Cut values are detected at scene score 0.22; frame samples show visible design, not a claim about how the creator made each layer.

| Source interval | Visible structure |
| --- | --- |
| 00:01–00:02 | Profile/foreground silhouettes break an oversized arc of dense red text. Small white words and gaps keep the face legible. |
| 00:03–00:05.250 | New room with a bold headline tied to the set; the transition takes over the canvas briefly with giant `FIRST`. Detected edges at 2.500, 3.4167 and 5.250. |
| 00:06–00:08 | Registration of the main subject persists through a warm/cool room split. A short contrast phrase changes, not every layer at once. |
| 00:09–00:19 | Successive practical-feeling occluder, crash, whip and roll moves, each paired with a single large transition word. Visible cut activity at 9.3333, 11.7917, 12.6667, 17.2083 and 18.4583. |
| 00:21–00:25 | Warm desk shot and large `ARC` type, then a dark transition into the overhead set reveal. |
| 00:26–00:28 | Close talking-head return. Large words accumulate beside the face on opposite sides while the mouth/eyes retain their own clean area. |

**Rebuild in our stack:** Run Modal SAM3/BEN2 with foreground refinement for actual foreground occlusion. Grade exactly once, scene behind text slightly darker, type on an SVG arc or in 2–3 big condensed words, and return the aligned alpha foreground in front. Prefer stepped type over a floating easing curve; render the wipe off a real frame edge or actual hand only while it covers the splice. If a generated set or impossible camera move is actually necessary, use separately verified Modal LTX-2.5 first/last verified frames with plate continuity; do not fake that the demo camera or audio has changed. Use depth only for parallax/defocus where needed. The original advertises generative production, but its models, palette and exact scene transitions are not our recipe. For the audio reel one spatial hero moment followed by clean original evidence matters more than an arbitrary six-transition montage.
