import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { BRAND_COLORS, BrandCaption, BrandWatermark, SOUND_LEADS } from "../shared/brand";
import { TextHighlightSweep, WhipPanEditorial } from "../templates/rve";
import { REEL_DURATION_FRAMES, getActiveCaption } from "./captions";
import {
  AlarmStatusPill,
  CognitiveLoadSplitTop,
  EnduranceDrainBadge,
  OpeningSpeedSpecimen,
  ThreeFaultsParchmentPlate,
} from "./beats";

type SfxCue = {
  at: number;
  file: "bass-tap.mp3" | "thump.mp3" | "tick-soft.mp3" | "tape-pull.mp3" | "whoosh-soft.mp3";
  volume: number;
};

/**
 * Locked Brand Sound Pack cues anchored to exact tightened word startMs or cuts (1463f / 48.77s).
 * Retired files (pop.mp3, riser.mp3, whoosh-loud.mp3) are strictly excluded.
 */
const SFX_CUES: SfxCue[] = [
  // Beat 01: Speed-of-Threat Specimen (f0 - f190)
  { at: 7, file: "tick-soft.mp3", volume: 0.75 }, // "ears"
  { at: 20, file: "bass-tap.mp3", volume: 0.55 }, // "quicker"
  { at: 54, file: "whoosh-soft.mp3", volume: 0.42 }, // Act B transition ("You react...")
  { at: 80, file: "tick-soft.mp3", volume: 0.78 }, // "sound"
  { at: 96, file: "bass-tap.mp3", volume: 0.58 }, // "faster"
  { at: 183, file: "tape-pull.mp3", volume: 0.54 }, // 7f reverse sub-pull into cut f190
  { at: 190, file: "bass-tap.mp3", volume: 0.62 }, // Cut onto talking head + music drop

  // Beat 02: Talking Head + Gold-Point Quick Zooms (f190 - f734)
  { at: 286, file: "bass-tap.mp3", volume: 0.52 }, // "alarm" (zoom + status card)
  { at: 357, file: "tick-soft.mp3", volume: 0.72 }, // "can't"
  { at: 457, file: "tick-soft.mp3", volume: 0.68 }, // Cut @ "Tigers," (quick zoom)
  { at: 562, file: "thump.mp3", volume: 0.48 }, // "flinch"

  // Beat 03: Warm Parchment 3-Row Card (f734 - f876)
  { at: 727, file: "tape-pull.mp3", volume: 0.5 }, // 7f reverse pull into whip-pan
  { at: 734, file: "bass-tap.mp3", volume: 0.58 }, // Cut @ f734 -> whip-pan onto parchment
  { at: 756, file: "tick-soft.mp3", volume: 0.8 }, // "clips,"
  { at: 780, file: "tick-soft.mp3", volume: 0.8 }, // "distorts"
  { at: 802, file: "tick-soft.mp3", volume: 0.8 }, // "jumps"
  { at: 865, file: "bass-tap.mp3", volume: 0.55 }, // "alarm."

  // Beat 04: Cut f980 -> TextHighlightSweep (f980 - f1023)
  { at: 980, file: "thump.mp3", volume: 0.62 }, // Real cut onto "fuck this"
  { at: 998, file: "tick-soft.mp3", volume: 0.75 }, // "scrolling"

  // Beat 05: 50/50 Split (f1125 - f1280)
  { at: 1125, file: "bass-tap.mp3", volume: 0.55 }, // Cut @ f1125 -> enter 50/50 split
  { at: 1229, file: "tick-soft.mp3", volume: 0.75 }, // "harder" -> Brain works harder
  { at: 1280, file: "whoosh-soft.mp3", volume: 0.38 }, // Cut @ f1280 -> exit split

  // Beat 06: Closing Gold-Point Zoom + Fatigue Bar (f1340 - f1405)
  { at: 1340, file: "tick-soft.mp3", volume: 0.74 }, // "frustrating," (zoom + badge)
  { at: 1361, file: "tick-soft.mp3", volume: 0.74 }, // "tiring,"
];

const getTalkingHeadScale = (frame: number): number => {
  // Snappy quick zooms (1.0 -> 1.13/1.14) on gold points, returning cleanly on next beat/cut
  // 1. "alarm system" (f286 -> ease back f310..f322)
  if (frame >= 286 && frame < 322) {
    if (frame < 310) {
      return interpolate(frame, [286, 293], [1.0, 1.12], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
    }
    return interpolate(frame, [310, 322], [1.12, 1.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
  }

  // 2. "Tigers, lions, bears, right?" (cut f457 -> cut f502)
  if (frame >= 457 && frame < 502) {
    return interpolate(frame, [457, 463], [1.0, 1.14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }

  // 3. "about to eat you, right?" (f677 -> cut f734)
  if (frame >= 677 && frame < 734) {
    return interpolate(frame, [677, 684], [1.0, 1.14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }

  // 4. "The viewer flinches," (f886 -> ease back f908..f924)
  if (frame >= 886 && frame < 924) {
    if (frame < 908) {
      return interpolate(frame, [886, 892], [1.0, 1.12], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      });
    }
    return interpolate(frame, [908, 924], [1.12, 1.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    });
  }

  // 5. "frustrating, it's tiring," (f1340 -> cut f1378)
  if (frame >= 1340 && frame < 1378) {
    return interpolate(frame, [1340, 1346], [1.0, 1.14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }

  // 0. Pull-in reveal from iris wipe at f182 -> f202
  if (frame >= 182 && frame < 204) {
    return interpolate(frame, [182, 204], [1.11, 1.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }

  // Gentle baseline drift in main talking-head section
  if (frame >= 204 && frame < 734) {
    return interpolate(frame, [204, 734], [1.0, 1.025], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.sin),
    });
  }

  return 1.0;
};

export type AudioVsVideoReelProps = {
  hideCaptions?: boolean;
  showWatermark?: boolean;
};

export const AudioVsVideoReel: React.FC<AudioVsVideoReelProps> = ({
  hideCaptions = false,
  showWatermark = true,
}) => {
  const frame = useCurrentFrame();
  const isSplit = frame >= 1125 && frame < 1280;
  const talkZoom = getTalkingHeadScale(frame);
  const activeCaption = hideCaptions ? null : getActiveCaption(frame);

  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
      {/* Single persistent OffthreadVideo across all 1463 frames (1.000x untouched voice). */}
      <AbsoluteFill
        style={
          isSplit
            ? {
                top: 960,
                height: 960,
                overflow: "hidden",
                background: BRAND_COLORS.bg,
              }
            : undefined
        }
      >
        <OffthreadVideo
          src={staticFile("recordings/audio_vs_video.mp4")}
          volume={1}
          style={{
            position: "absolute",
            left: 0,
            top: isSplit ? 12 : 0,
            width: 1080,
            height: 1920,
            transform: isSplit ? undefined : `scale(${talkZoom})`,
            transformOrigin: "540px 560px",
          }}
        />
        {isSplit ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: 28,
              background: "linear-gradient(rgba(0,0,0,0.34), rgba(0,0,0,0))",
              pointerEvents: "none",
            }}
          />
        ) : null}
      </AbsoluteFill>

      {/* Beat 01 (f0 - f190): Full-screen cover hiding baked 16:9 blue blueprint */}
      <Sequence durationInFrames={190}>
        <OpeningSpeedSpecimen />
      </Sequence>

      {/* Beat 02 Sparing Card (f286 - f395): Below-chin simple status card */}
      <Sequence from={286} durationInFrames={109}>
        <AlarmStatusPill />
      </Sequence>

      {/* Beat 03 (f734 - f876): Whip-pan onto Warm Parchment 3-row card */}
      <Sequence from={734} durationInFrames={142}>
        <WhipPanEditorial
          panStartFrame={0}
          panDuration={9}
          sceneA={<AbsoluteFill style={{ background: "transparent" }} />}
          sceneB={<ThreeFaultsParchmentPlate />}
        />
      </Sequence>

      {/* Beat 04 (f980 - f1023): Cut f980 -> RVE TextHighlightSweep ("fuck this, I'm scrolling away.") */}
      <Sequence from={980} durationInFrames={43}>
        <TextHighlightSweep
          eyebrow=""
          attribution=""
          fontSize={84}
          stepFrames={6}
          words={[
            { text: "fuck" },
            { text: "this," },
            { text: "I'm" },
            { text: "scrolling", emphasize: true },
            { text: "away.", emphasize: true },
          ]}
        />
      </Sequence>

      {/* Beat 05 Top 50% + Brass Seam (f1125 - f1280) */}
      <Sequence from={1125} durationInFrames={155}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden" }}>
          <CognitiveLoadSplitTop />
        </div>
        <div style={{ position: "absolute", left: 0, top: 958, width: 1080, height: 4, background: BRAND_COLORS.accent }} />
      </Sequence>

      {/* Beat 06 Closing Fatigue Bar (f1340 - f1405) */}
      <Sequence from={1340} durationInFrames={65}>
        <EnduranceDrainBadge />
      </Sequence>

      {/* BrandCaption (unchanged size 78; lightGround on Parchment; y915 on 50/50 split; hidden f980-f1023) */}
      {activeCaption ? (
        <BrandCaption
          words={activeCaption.words}
          y={activeCaption.y}
          lightGround={activeCaption.lightGround}
        />
      ) : null}

      {/* Default Outreach/Preview Watermark (disable only on final clean output) */}
      <BrandWatermark enabled={showWatermark} />

      {/* Openverse Music Bed: 14 - Hip Hop (Bruno Delorenzo) — pure instrumental (-17.2 dB RMS, zero vocals).
          Gain 0.10 puts the groove ~17 dB under the -18.11 dB voice RMS. */}
      <Audio
        src={staticFile("music pack/14 - Hip Hop (Bruno Delorenzo).mp3")}
        trimBefore={0}
        volume={(f) => {
          const base = interpolate(f, [0, 178, 190], [0.16, 0.16, 0.1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const fadeIn = interpolate(f, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const fadeOut = interpolate(f, [REEL_DURATION_FRAMES - 36, REEL_DURATION_FRAMES - 1], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return base * fadeIn * fadeOut;
        }}
      />

      {/* Locked Sound Pack SFX Cues */}
      {SFX_CUES.map((cue, idx) => {
        const lead = SOUND_LEADS[cue.file]?.leadFrames ?? 0;
        const from = Math.max(0, cue.at - lead);
        return (
          <Sequence key={`${cue.at}-${cue.file}-${idx}`} from={from} durationInFrames={Math.max(1, REEL_DURATION_FRAMES - from)}>
            <Audio src={staticFile(`sound pack/${cue.file}`)} volume={cue.volume} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
