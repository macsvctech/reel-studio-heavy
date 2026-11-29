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
import { BRAND_COLORS, BrandCaption, BrandWatermark, ForestGrainGround, ParchmentPaperGround, SOUND_LEADS } from "../shared/brand";
import { TextHighlightSweep } from "../templates/rve";
import { REEL_DURATION_FRAMES, getActiveCaption } from "./captions";
import {
  AmazonPayStage,
  FloatingBrandPlate,
  HeathrowSplitFlapStage,
  HgvFiftyKStage,
  HgvParchmentStage,
  NoInterviewStamp,
  OpeningColdHook,
  OpeningPayClimb,
} from "./beats";

type SfxCue = {
  at: number;
  file: "bass-tap.mp3" | "thump.mp3" | "tick-soft.mp3" | "tape-pull.mp3" | "whoosh-soft.mp3";
  volume: number;
};

/**
 * Locked Brand Sound Pack cues anchored to the 1781f (59.37s) graded & trimmed clip.
 * thump.mp3 reserved strictly for the 3 peak pay hits (£50,000+ @ f96, £29/hr @ f404, £1,000/wk @ f1591).
 */
const SFX_CUES: SfxCue[] = [
  // Beat 01: Singular Hook (f0-29) -> Early Face (f29-59) -> Salary Climb (f59-141) -> Face (f141)
  { at: 0, file: "bass-tap.mp3", volume: 0.58 },
  { at: 29, file: "tick-soft.mp3", volume: 0.72 }, // Early face cut
  { at: 59, file: "tick-soft.mp3", volume: 0.78 }, // "30,"
  { at: 80, file: "tick-soft.mp3", volume: 0.78 }, // "40,"
  { at: 96, file: "thump.mp3", volume: 0.56 }, // "50,000" peak #1
  { at: 141, file: "bass-tap.mp3", volume: 0.58 }, // Hard cut onto "working night shift"

  // Beat 02: Amazon Warehouse (f239 - f679)
  { at: 239, file: "tick-soft.mp3", volume: 0.75 }, // Cut directly onto "Amazon Warehouse"
  { at: 270, file: "bass-tap.mp3", volume: 0.58 }, // Unbordered 50/50 split enter
  { at: 304, file: "tick-soft.mp3", volume: 0.8 }, // "£16.82"
  { at: 404, file: "thump.mp3", volume: 0.58 }, // "£29" peak #2
  { at: 508, file: "whoosh-soft.mp3", volume: 0.36 }, // Exit split
  { at: 575, file: "tick-soft.mp3", volume: 0.7 }, // Cut @ "And you don't need..."
  { at: 635, file: "bass-tap.mp3", volume: 0.56 }, // "interview"

  // Beat 03: Warburtons -> Paid HGV Driver (f679 - f1308)
  { at: 691, file: "tick-soft.mp3", volume: 0.74 }, // "Warburtons"
  { at: 884, file: "tape-pull.mp3", volume: 0.5 }, // 7f pull into HyperFrames shader
  { at: 890, file: "bass-tap.mp3", volume: 0.58 }, // Shader -> Parchment Dawn
  { at: 983, file: "tick-soft.mp3", volume: 0.72 }, // Cut @ "to do the HGV course"
  { at: 1035, file: "tick-soft.mp3", volume: 0.8 }, // "pay for it"
  { at: 1199, file: "bass-tap.mp3", volume: 0.6 }, // Cut 7 -> Monumental £50,000 parchment climax

  // Beat 04: Heathrow Airport Security (f1308 - f1619)
  { at: 1308, file: "bass-tap.mp3", volume: 0.58 }, // Cut 8 -> Heathrow logo
  { at: 1424, file: "tick-soft.mp3", volume: 0.78 }, // "25"
  { at: 1468, file: "bass-tap.mp3", volume: 0.56 }, // Cut 9 -> 0° Split-Flap board
  { at: 1525, file: "tick-soft.mp3", volume: 0.76 }, // "22," flap flip
  { at: 1534, file: "tick-soft.mp3", volume: 0.76 }, // "21" flap flip
  { at: 1591, file: "thump.mp3", volume: 0.6 }, // "a grand a week" peak #3

  // Beat 05: Closing Conviction -> Cold Cut (f1619 - f1781)
  { at: 1619, file: "whoosh-soft.mp3", volume: 0.36 }, // Exit split
  { at: 1742, file: "tape-pull.mp3", volume: 0.5 }, // 7f pull into closing statement
  { at: 1749, file: "bass-tap.mp3", volume: 0.6 }, // "You're more likely..."
  { at: 1772, file: "tick-soft.mp3", volume: 0.8 }, // "hired."
];

const getTalkingHeadScale = (frame: number): number => {
  // Early face retention push (f29 - f59)
  if (frame >= 29 && frame < 59) {
    return interpolate(frame, [29, 59], [1.03, 1.06], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }
  // "working night shift" (f141 - f239)
  if (frame >= 141 && frame < 239) {
    return interpolate(frame, [141, 239], [1.0, 1.045], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.sin),
    });
  }
  // "interview for Amazon" (f575 - f679)
  if (frame >= 575 && frame < 679) {
    if (frame < 635) return 1.0;
    return interpolate(frame, [635, 643], [1.0, 1.055], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }
  // Heathrow £25/hr emphasis (f1424 - f1468)
  if (frame >= 1424 && frame < 1468) {
    return interpolate(frame, [1424, 1432], [1.0, 1.055], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  }
  // Closing talking head (f1619 - f1749)
  if (frame >= 1619 && frame < 1749) {
    return interpolate(frame, [1619, 1749], [1.0, 1.045], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.sin),
    });
  }
  return 1.0;
};

export type KadzNightJobsReelProps = {
  hideCaptions?: boolean;
  showWatermark?: boolean;
};

export const KadzNightJobsReel: React.FC<KadzNightJobsReelProps> = ({
  hideCaptions = false,
  showWatermark = true,
}) => {
  const frame = useCurrentFrame();
  const is5050Split =
    (frame >= 270 && frame < 508) || (frame >= 1468 && frame < 1619);
  const isHgvAsymSplit = frame >= 912 && frame < 1199;

  const talkZoom = getTalkingHeadScale(frame);
  const activeCaption = hideCaptions ? null : getActiveCaption(frame);

  // Full-bleed unbordered speaker placement in split sections:
  // - 50/50 split (y960..y1920): center face cleanly inside y960..y1700 (above IG bottom UI)
  // - HGV 42/58 split (y806..y1920): center face cleanly inside y806..y1760
  const videoContainerStyle: React.CSSProperties | undefined = is5050Split
    ? {
        left: 0,
        top: 960,
        width: 1080,
        height: 960,
        overflow: "hidden",
        background: BRAND_COLORS.bg,
      }
    : isHgvAsymSplit
      ? {
          left: 0,
          top: 806,
          width: 1080,
          height: 1114,
          overflow: "hidden",
          background: BRAND_COLORS.paper,
        }
      : undefined;

  const videoStyle: React.CSSProperties = is5050Split
    ? {
        position: "absolute",
        left: 0,
        top: -195,
        width: 1080,
        height: 1920,
        transform: "scale(0.88)",
        transformOrigin: "540px 540px",
      }
    : isHgvAsymSplit
      ? {
          position: "absolute",
          left: 0,
          top: -135,
          width: 1080,
          height: 1920,
          transform: "scale(0.95)",
          transformOrigin: "540px 540px",
        }
      : {
          position: "absolute",
          left: 0,
          top: 0,
          width: 1080,
          height: 1920,
          transform: `scale(${talkZoom})`,
          transformOrigin: "540px 440px",
        };

  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
      {/* Soft side/ground backing when split video is slightly scaled (<1.0) so edges remain seamless */}
      {is5050Split ? (
        <div style={{ position: "absolute", left: 0, top: 960, width: 1080, height: 960, overflow: "hidden" }}>
          <ForestGrainGround />
        </div>
      ) : null}
      {isHgvAsymSplit ? (
        <div style={{ position: "absolute", left: 0, top: 806, width: 1080, height: 1114, overflow: "hidden" }}>
          <ParchmentPaperGround />
        </div>
      ) : null}

      {/* Single persistent OffthreadVideo across all 1781 frames (audio untouched at 1.0). */}
      <AbsoluteFill style={videoContainerStyle}>
        <OffthreadVideo
          src={staticFile("recordings/kadz_night_jobs.mp4")}
          volume={1}
          style={videoStyle}
        />
      </AbsoluteFill>

      {/* Beat 01a (f0 - f29): Singular cold hook ("So believe it or not.") */}
      <Sequence durationInFrames={29}>
        <OpeningColdHook />
      </Sequence>

      {/* Beat 01c (f59 - f141): Single-figure climb (£30k -> £40k -> £50k+) */}
      <Sequence from={59} durationInFrames={82}>
        <OpeningPayClimb />
      </Sequence>

      {/* Beat 02a (f239 - f270): Official Amazon SVG logo plate */}
      <Sequence from={239} durationInFrames={31}>
        <FloatingBrandPlate
          logoSrc="logos/amazon-light.svg"
          logoWidth={290}
          label="Night shift"
          totalFrames={31}
        />
      </Sequence>

      {/* Beat 02b (f270 - f508): Unbordered 50/50 split — Amazon £16.82 -> £29/hr */}
      <Sequence from={270} durationInFrames={238}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden" }}>
          <AmazonPayStage />
        </div>
        <div style={{ position: "absolute", left: 0, top: 958, width: 1080, height: 4, background: BRAND_COLORS.accent }} />
      </Sequence>

      {/* Beat 02c (f606 - f679): "No experience. No interview." stamp */}
      <Sequence from={606} durationInFrames={73}>
        <NoInterviewStamp totalFrames={73} />
      </Sequence>

      {/* Beat 03a (f679 - f888): Official Warburtons SVG logo plate */}
      <Sequence from={679} durationInFrames={209}>
        <FloatingBrandPlate
          logoSrc="logos/warburtons-brand.svg"
          logoWidth={280}
          label="Night driver"
          totalFrames={209}
          lightPlate
        />
      </Sequence>

      {/* Beat 03b (f912 - f1199): Unrounded Top-42% / Bottom-58% Parchment Dawn split */}
      <Sequence from={912} durationInFrames={287}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 806, overflow: "hidden" }}>
          <HgvParchmentStage />
        </div>
        <div style={{ position: "absolute", left: 0, top: 804, width: 1080, height: 4, background: BRAND_COLORS.forest }} />
      </Sequence>

      {/* Beat 03 HyperFrames WebGL Shader (f885 - f923): Domain-warp pine -> parchment on "paid training" */}
      <Sequence from={885} durationInFrames={38}>
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <OffthreadVideo
            src={staticFile("hyperframes/brand-lab-shader.mp4")}
            trimBefore={20}
            trimAfter={58}
            muted
          />
        </AbsoluteFill>
      </Sequence>

      {/* Beat 03c (f1199 - f1308): Full-screen Warm Parchment monumental £50,000 a year */}
      <Sequence from={1199} durationInFrames={109}>
        <HgvFiftyKStage />
      </Sequence>

      {/* Beat 04a (f1308 - f1468): Official Heathrow SVG logo plate */}
      <Sequence from={1308} durationInFrames={160}>
        <FloatingBrandPlate
          logoSrc="logos/heathrow-brand.svg"
          logoWidth={280}
          label="£25 / hour"
          totalFrames={160}
        />
      </Sequence>

      {/* Beat 04b (f1468 - f1619): Unbordered 50/50 split — 0° Orthographic Split-Flap Board */}
      <Sequence from={1468} durationInFrames={151}>
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden" }}>
          <HeathrowSplitFlapStage />
        </div>
        <div style={{ position: "absolute", left: 0, top: 958, width: 1080, height: 4, background: BRAND_COLORS.accent }} />
      </Sequence>

      {/* Beat 05 (f1749 - f1781): Closing clean typography (zero eyebrow/footer) */}
      <Sequence from={1749} durationInFrames={32}>
        <TextHighlightSweep
          eyebrow=""
          attribution=""
          fontSize={92}
          stepFrames={4}
          words={[
            { text: "You're" },
            { text: "more" },
            { text: "likely" },
            { text: "to" },
            { text: "get", emphasize: true },
            { text: "hired.", emphasize: true },
          ]}
        />
      </Sequence>

      {/* BrandCaption (boosted size 88; y765 on HGV split, y915 on 50/50 splits, y1340 full-frame) */}
      {activeCaption ? (
        <BrandCaption
          words={activeCaption.words}
          y={activeCaption.y}
          size={activeCaption.size}
          lightGround={activeCaption.lightGround}
          topLabel={activeCaption.topLabel}
        />
      ) : null}

      {/* Default Overlay Watermark (anshuman3kdka.in) */}
      <BrandWatermark enabled={showWatermark} />

      {/* Openverse Instrumental Music Bed: 14 - Hip Hop (Bruno Delorenzo) */}
      <Audio
        src={staticFile("music pack/14 - Hip Hop (Bruno Delorenzo).mp3")}
        trimBefore={0}
        volume={(f) => {
          const base = interpolate(f, [0, 130, 141], [0.14, 0.14, 0.09], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const fadeIn = interpolate(f, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const fadeOut = interpolate(f, [REEL_DURATION_FRAMES - 30, REEL_DURATION_FRAMES - 1], [1, 0], {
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
          <Sequence
            key={`${cue.at}-${cue.file}-${idx}`}
            from={from}
            durationInFrames={Math.max(1, REEL_DURATION_FRAMES - from)}
          >
            <Audio src={staticFile(`sound pack/${cue.file}`)} volume={cue.volume} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
