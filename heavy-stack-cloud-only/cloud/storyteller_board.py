"""Prepare source excerpts and render the Storyteller review cut on Modal."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from remote_pipeline import task_color

FPS = 30
FF = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]


def sec(frames: int) -> str:
    return f"{frames / FPS:.9f}"


def run(*args: str) -> None:
    subprocess.run(FF + list(args), check=True)


def stream(path: Path, selector: str = "v:0") -> dict:
    raw = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", selector,
                                   "-show_streams", "-of", "json", str(path)])
    return json.loads(raw)["streams"][0]


def verify_proof(source: Path, movie: Path, plan: dict) -> dict:
    import numpy as np

    rate = 12000

    def pcm(path, start, duration):
        raw = subprocess.check_output(FF + ["-ss", sec(start), "-i", str(path), "-t", sec(duration),
                                            "-vn", "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"])
        return np.frombuffer(raw, dtype="<f4").astype(np.float64)

    ab, mix = (next(beat for beat in plan["beats"] if beat["id"] == name) for name in ("02", "03"))
    end = ab["to"] - ab["from"]
    switch = ab["compare"]
    report = {}
    for name, beat, start, stop in (("A", ab, 4, switch-4), ("B", ab, switch+4, end-4),
                                    ("quiet-to-loud", mix, 4, mix["to"]-mix["from"]-4)):
        raw = pcm(source, beat["sourceFrame"]+start, stop-start)
        review = pcm(movie, beat["from"]+start, stop-start)
        n = min(len(raw), len(review)); raw, review = raw[:n], review[:n]
        limit = int(rate*.025)
        # Assess lag on the strongest local speech/mix region, then compare the full proof window.
        peaks = np.convolve(raw*raw, np.ones(rate//5), mode="valid")[::rate//5]
        origin = min(max(int(peaks.argmax()) * (rate//5), limit), n-rate//5-limit)
        lag = int(np.correlate(review[origin-limit:origin+rate//5+limit], raw[origin:origin+rate//5]).argmax())-limit
        a = raw[limit:n-limit]; b = review[limit+lag:n-limit+lag]
        db = float(20*np.log10(np.linalg.norm(b)/np.linalg.norm(a)))
        corr = float(np.dot(a,b)/(np.linalg.norm(a)*np.linalg.norm(b)))
        report[name] = {"offset_ms": round(1000*lag/rate, 2), "relative_gain_db": round(db, 2), "correlation": round(corr, 4)}
        if abs(lag) > rate*.015 or abs(db) > .8 or corr < .93:
            raise RuntimeError(f"Source proof audio changed in {name}: {report[name]}")
    return report


def trace_levels(audio: Path, start: int, stop: int) -> list[float]:
    import numpy as np

    # 48 kHz divides exactly into 30 fps. Stereo RMS preserves actual channel energy.
    raw = subprocess.check_output(FF + ["-i", str(audio), "-ac", "2", "-ar", "48000", "-f", "f32le", "-"])
    samples = np.frombuffer(raw, dtype="<f4").reshape(-1, 2)
    levels = []
    for frame in range(start, stop):
        a, b = max(0, (frame - 2) * 1600), (frame + 1) * 1600
        power = max(1e-9, float(np.mean(samples[a:b].astype(np.float64) ** 2)))
        levels.append(round(10 * np.log10(power), 2))
    return levels


def render(root: Path, project: str, source: Path, out: Path, *, round_number: int = 1) -> None:
    base = root / "src" / project
    plan = json.loads((base / ("round-2-plan.json" if round_number == 2 else "plan.json")).read_text())
    grade = root / "out" / project / "color-lab/grade.json"
    assets = root / "public/storyteller-review"
    clips = out / "storyboard-clips"
    stills = out / "stills"
    for folder in (assets, clips, stills):
        folder.mkdir(parents=True, exist_ok=True)
    footage = plan["beats"]
    current = 0
    for beat in footage:
        name = beat["id"]
        frames = beat["to"] - beat["from"]
        if beat["from"] != current or frames <= 0:
            raise ValueError(f"Non-contiguous beat {name}")
        current += frames
        video, audio = assets / f"plate-{name}.mp4", assets / f"audio-{name}.wav"
        offset = beat["sourceFrame"]
        if beat.get("preservePicture"):
            run("-ss", sec(offset), "-i", str(source), "-t", sec(frames), "-an", "-r", "30", "-c:v", "libx264",
                "-crf", "17", "-preset", "fast", "-pix_fmt", "yuv420p", str(video))
        else:
            task_color(source, root, str(grade), destination=video, start_sec=offset/FPS, duration_sec=frames/FPS)
        run("-ss", sec(offset), "-i", str(source), "-t", sec(frames), "-map", "0:a:0", "-vn", "-c:a", "pcm_s24le", str(audio))
        if int(stream(video)["nb_frames"]) != frames or abs(float(stream(audio, "a:0")["duration"]) - frames/FPS) > .001:
            raise RuntimeError(f"Plate or native audio length does not match beat {name}")
    props = []
    if round_number == 2:
        import shutil

        spatial = Path(f"/cache/storyboard/{project}/round-2-spatial")
        checked = json.loads((spatial / "spatial.json").read_text())
        for w in plan["spatial"]:
            name = w["id"]
            beat = next(b for b in footage if b["id"] == w["beat"])
            window = checked["windows"][name]
            if (window["fromSourceFrame"], window["frames"], window["crop"]) != (beat["sourceFrame"]+w["from"], w["to"]-w["from"], w["crop"]):
                raise RuntimeError(f"Spatial media for {name} is stale; run storyteller-spatial again")
            directory = assets / "spatial"
            shutil.copytree(spatial / name, directory / name, dirs_exist_ok=True)
            shutil.copyfile(spatial / f"{name}.mp4", directory / f"{name}.mp4")
        trace = plan["trace"]
        levels = trace_levels(assets / f"audio-{trace['beat']}.wav", trace["from"], trace["to"])
        gesture = json.loads((base / "round-2-gesture.json").read_text())
        payload = out / "render-props.json"
        payload.write_text(json.dumps({"levels":levels,"gesture":gesture}))
        props = [f"--props={payload}"]
    else:
        run("-ss", sec(plan["proofFrame"]), "-i", str(source), "-frames:v", "1", "-vf", "scale=640:-2",
            "-q:v", "2", str(assets / "proof.jpg"))

    print(f"[storyteller] Rendering {current} frames on Modal (review resolution, one worker)", flush=True)
    movie = out / "preview.mp4"
    entry = "round-2-entry" if round_number == 2 else "review-entry"
    jobs = [("StorytellerRound2", movie)] if round_number == 2 else [("StorytellerReview", movie), ("StorytellerRveStudy", clips / "rule-study.mp4")]
    for comp, target in jobs:
        subprocess.run([str(root / "node_modules/.bin/remotion"), "render", f"src/{project}/{entry}.tsx",
                        comp, str(target), "--scale=0.5", "--codec=h264", "--audio-bitrate=256k", "--crf=21",
                        "--concurrency=1", "--browser-executable=/usr/bin/chromium", "--log=warn", *props], cwd=root, check=True)
    video = stream(movie)
    if (video["width"], video["height"], video["avg_frame_rate"], int(video["nb_frames"])) != (540, 960, "30/1", current):
        raise RuntimeError(f"Storyboard geometry/timing mismatch: {video}")
    proof = verify_proof(source, movie, plan)
    print(f"[storyteller] Native audio check: {proof}", flush=True)
    for beat in footage:
        name, start, end = beat["id"], beat["from"], beat["to"]
        run("-ss", sec(start), "-i", str(movie), "-t", sec(end-start), "-c:v", "libx264", "-preset", "fast",
            "-crf", "19", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", str(clips / f"beat-{name}.mp4"))
        for frame in sorted({start, *beat.get("checks", []), (start+end)//2}):
            run("-ss", sec(frame), "-i", str(movie), "-frames:v", "1", str(stills / f"f{frame:04d}.png"))
    subset = {k: video[k] for k in ("width", "height", "avg_frame_rate", "nb_frames", "duration")}
    report = {"video": subset, "proofAudio": proof}
    if round_number == 2:
        report["spatial"] = checked
        report["nativeTrace"] = {"rangeDbfs":[min(levels),max(levels)], "frames":len(levels), "scaleDbfs":[-48,0]}
    (out / "verification.json").write_text(json.dumps(report, indent=2) + "\n")
