import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  BrandCaption,
  BrandTextHook,
  EditorialEyebrow,
  ForestGrainGround,
  ParchmentPaperGround,
  TactileCard,
  type CaptionWord,
} from "../../shared/brand";

const Sfx: React.FC<{ from: number; file: string; volume?: number }> = ({
  from,
  file,
  volume = 0.72,
}) => {
  const { durationInFrames } = useVideoConfig();
  const start = Math.max(0, from);
  if (start >= durationInFrames) return null;
  return (
    <Sequence from={start} durationInFrames={durationInFrames - start}>
      <Audio src={staticFile(`sound pack/${file}`)} volume={volume} />
    </Sequence>
  );
};

type SoundProps = { sound?: boolean };
type CardCopy = { eyebrow?: string; title?: React.ReactNode; description?: React.ReactNode };

export type WaveformCutMarkersProps = SoundProps & CardCopy & {
  bars?: readonly number[];
  gapIndices?: readonly number[];
  cutFrame?: number;
  markers?: readonly { frame: number; label: string }[];
};

const DEFAULT_BARS = [24, 58, 86, 48, 92, 62, 10, 8, 9, 10, 74, 96, 68, 82, 9, 8, 10, 64, 90, 72, 42];
const DEFAULT_MARKERS = [
  { frame: 18, label: 'f18 · "every"' },
  { frame: 46, label: 'f46 · "exact"' },
  { frame: 66, label: 'f66 · "frame"' },
];

// Skill Demo 01: Silence Cut & Word-Anchored Beat Sync
export const WaveformCutMarkers: React.FC<WaveformCutMarkersProps> = ({
  bars = DEFAULT_BARS, gapIndices = [6, 7, 8, 9, 14, 15, 16], cutFrame = 26,
  markers = DEFAULT_MARKERS, sound = false,
  eyebrow = "SKILL 01 // INGEST & FRAME MAP", title = "Cut Dead Air, Pin to Spoken Words", description,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cutP = spring({ frame: Math.max(0, frame - cutFrame), fps, config: { damping: 16, stiffness: 170 } });
  const gapScale = interpolate(cutP, [0, 1], [1, 0.12]);

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard style={{ width: 900, padding: "48px 44px" }}>
          <EditorialEyebrow style={{ marginBottom: 12 }}>{eyebrow}</EditorialEyebrow>
          <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 48, color: BRAND_COLORS.ink, marginBottom: 16 }}>
            {title}
          </div>
          <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 28, color: BRAND_COLORS.inkMuted, marginBottom: 34 }}>
            {description ?? <>Pauses over 0.10s collapse cleanly; every graphic locks onto a word&apos;s exact{" "}
              <span style={{ color: BRAND_COLORS.accent }}>startMs</span> frame.</>}
          </div>

          <div
            style={{
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              borderRadius: BRAND_RADII.md,
              border: `1px solid ${BRAND_COLORS.rule}`,
              padding: "40px 26px",
              marginBottom: 28,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 150 }}>
              {bars.map((h, i) => {
                const dead = gapIndices.includes(i);
                return (
                  <div
                    key={i}
                    style={{
                      width: dead ? Math.max(4, 24 * gapScale) : 26,
                      height: dead ? 18 : h * 1.35,
                      borderRadius: 6,
                      background: dead ? "rgba(179, 66, 99, 0.55)" : BRAND_COLORS.accent,
                      opacity: dead ? interpolate(cutP, [0, 1], [0.9, 0.2]) : 1,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            {markers.map((item) => {
              const p = spring({ frame: Math.max(0, frame - item.frame), fps, config: { damping: 14, stiffness: 190 } });
              return (
                <div
                  key={`${item.frame}-${item.label}`}
                  style={{
                    fontFamily: BRAND_FONTS.mono,
                    fontSize: 22,
                    color: BRAND_COLORS.bg,
                    background: BRAND_COLORS.accent,
                    padding: "10px 18px",
                    borderRadius: BRAND_RADII.pill,
                    transform: `scale(${0.75 + p * 0.25})`,
                    opacity: p,
                  }}
                >
                  {item.label}
                </div>
              );
            })}
          </div>
        </TactileCard>
      </AbsoluteFill>
      {sound && <>
        <Sfx from={cutFrame} file="bass-tap.mp3" volume={0.62} />
        {markers.map(({ frame, label }) => <Sfx key={`${frame}-${label}`} from={frame} file="tick-soft.mp3" volume={0.85} />)}
      </>}
    </ForestGrainGround>
  );
};

// Skill Demo 02: Adaptive TikTok Captions + Dark/Light Contrast Flip
export type CaptionToneFlipProps = SoundProps & {
  chunks?: readonly { from: number; until?: number; words: CaptionWord[] }[];
  lightFrom?: number;
  y?: number;
  darkContent?: React.ReactNode;
  lightContent?: React.ReactNode;
};

const DEFAULT_CHUNKS: NonNullable<CaptionToneFlipProps["chunks"]> = [
  { from: 0, words: [{ text: "white" }, { text: "ink" }, { text: "on" }, { text: "pine", emph: true }] },
  { from: 24, words: [{ text: "measures" }, { text: "band" }, { text: "tone", emph: true }] },
  { from: 45, words: [{ text: "flips" }, { text: "automatically", emph: true }] },
  { from: 68, words: [{ text: "on" }, { text: "light" }, { text: "paper", emph: true }] },
];

export const CaptionToneFlip: React.FC<CaptionToneFlipProps> = ({
  chunks = DEFAULT_CHUNKS, lightFrom = 45, y = 1380, darkContent, lightContent, sound = false,
}) => {
  const frame = useCurrentFrame();
  const isLight = frame >= lightFrom;
  const chunk = chunks.reduce<(typeof chunks)[number] | undefined>(
    (active, next) => next.from <= frame && (!active || active.from <= next.from) ? next : active,
    undefined,
  );

  return (
    <>
      {isLight ? (
        <ParchmentPaperGround ruled>
          {lightContent === undefined ? <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px", textAlign: "center" }}>
            <EditorialEyebrow color={BRAND_COLORS.forest} style={{ marginBottom: 16 }}>
              SKILL 02 // CAPTION TONE MEASURED (&gt;140 LUM)
            </EditorialEyebrow>
            <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 64, color: BRAND_COLORS.bg, marginBottom: 22 }}>
              Ink Flips on{" "}
              <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.forest }}>
                Parchment
              </span>
            </div>
            <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 24, color: BRAND_COLORS.forest }}>
              fill #0d1f17 · paper outline · 1–3 lowercase words
            </div>
          </AbsoluteFill> : lightContent}
        </ParchmentPaperGround>
      ) : (
        <ForestGrainGround showGrid>
          {darkContent === undefined ? <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px", textAlign: "center" }}>
            <EditorialEyebrow style={{ marginBottom: 16 }}>SKILL 02 // TIKTOK SVG STROKE CAPTION</EditorialEyebrow>
            <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 64, color: BRAND_COLORS.ink, marginBottom: 22 }}>
              PaintOrder{" "}
              <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                Precision
              </span>
            </div>
            <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 24, color: BRAND_COLORS.sage }}>
              Inter 800 + Libre Baskerville italic brass emphasis
            </div>
          </AbsoluteFill> : darkContent}
        </ForestGrainGround>
      )}
      {chunk && (chunk.until === undefined || frame < chunk.until) && (
        <BrandCaption y={y} lightGround={isLight} words={chunk.words} />
      )}
      {sound && <Sfx from={lightFrom} file="tick-soft.mp3" volume={0.8} />}
    </>
  );
};

// Skill Demo 03: Screen Studio Camera Move + Cursor Ring
export type ScreenCameraCursorProps = SoundProps & Omit<CardCopy, "description"> & {
  children?: React.ReactNode;
  camera?: { zoom: number; x: number; y: number; endFrame: number; origin?: string };
  cursor?: { from: [number, number]; to: [number, number]; startFrame: number; endFrame: number; clickFrame: number } | null;
};

export const ScreenCameraCursor: React.FC<ScreenCameraCursorProps> = ({
  children, sound = false,
  title = "Eased Zoom + Pan (≤25 px/f Verified)", eyebrow = "SKILL 03 // SCREEN STUDIO CAMERA",
  camera = { zoom: 1.22, x: -72, y: -18, endFrame: 38 },
  cursor = { from: [260, 440], to: [660, 340], startFrame: 8, endFrame: 42, clickFrame: 44 },
}) => {
  const frame = useCurrentFrame();
  const move = (start: number, end: number, from: number, to: number, easing: (t: number) => number) =>
    interpolate(frame, [start, Math.max(start + 1, end)], [from, to], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing,
    });
  const zoom = move(0, camera.endFrame, 1, camera.zoom, Easing.inOut(Easing.sin));
  const panX = move(0, camera.endFrame, 0, camera.x, Easing.inOut(Easing.sin));
  const panY = move(0, camera.endFrame, 0, camera.y, Easing.inOut(Easing.sin));
  const cursorAt = (axis: 0 | 1) => cursor ? move(cursor.startFrame, cursor.endFrame, cursor.from[axis], cursor.to[axis], Easing.inOut(Easing.cubic)) : 0;
  const cursorX = cursorAt(0);
  const cursorY = cursorAt(1);
  const ringPulse = cursor && frame >= cursor.clickFrame ? Math.max(0, 1 - (frame - cursor.clickFrame) / 22) : 0;

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <div style={{ width: 900 }}>
          <EditorialEyebrow style={{ marginBottom: 14 }}>{eyebrow}</EditorialEyebrow>
          <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 44, color: BRAND_COLORS.ink, marginBottom: 24 }}>
            {title}
          </div>

          <div
            style={{
              position: "relative",
              width: 900,
              height: 680,
              borderRadius: BRAND_RADII.lg,
              overflow: "hidden",
              background: BRAND_COLORS.bg,
              border: `1.5px solid ${BRAND_COLORS.ruleGold}`,
              boxShadow: BRAND_SHADOWS.card,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                padding: children === undefined ? 36 : 0,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                transformOrigin: camera.origin ?? "640px 300px",
              }}
            >
              {children === undefined ? <><div style={{ display: "flex", gap: 10 }}>
                <div style={{ width: 14, height: 14, borderRadius: 99, background: BRAND_COLORS.accent }} />
                <div style={{ width: 14, height: 14, borderRadius: 99, background: BRAND_COLORS.sage }} />
                <div style={{ width: 14, height: 14, borderRadius: 99, background: BRAND_COLORS.moss }} />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
                <TactileCard style={{ padding: 26 }}>
                  <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 18, color: BRAND_COLORS.sage, marginBottom: 8 }}>
                    TRANSCRIPT
                  </div>
                  <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 26, color: BRAND_COLORS.ink }}>
                    &ldquo;...when I say 68%, pop the proof card...&rdquo;
                  </div>
                </TactileCard>
                <TactileCard
                  style={{
                    padding: 26,
                    border: `2px solid ${cursor && frame >= cursor.clickFrame ? BRAND_COLORS.accent : BRAND_COLORS.rule}`,
                    background: BRAND_COLORS.surfaceElevated,
                  }}
                >
                  <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 18, color: BRAND_COLORS.accent, marginBottom: 8 }}>
                    EXPORT TARGET
                  </div>
                  <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 30, color: BRAND_COLORS.ink }}>
                    Render 1080×1920
                  </div>
                </TactileCard>
              </div>

              <div
                style={{
                  background: BRAND_COLORS.surface,
                  borderRadius: BRAND_RADII.md,
                  border: `1px solid ${BRAND_COLORS.rule}`,
                  padding: "20px 26px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontFamily: BRAND_FONTS.mono, fontSize: 20, color: BRAND_COLORS.sage }}>
                  CAM CHECK · MAX 14.2 PX/FRAME
                </span>
                <span style={{ fontFamily: BRAND_FONTS.mono, fontSize: 20, color: BRAND_COLORS.accent }}>
                  BLEED SAFE
                </span>
              </div>
              </> : children}
            </div>

            {cursor && <svg width={900} height={680} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {ringPulse > 0 ? (
                <circle
                  cx={cursorX}
                  cy={cursorY}
                  r={18 + (1 - ringPulse) * 42}
                  fill="none"
                  stroke={BRAND_COLORS.accent}
                  strokeWidth={4}
                  opacity={ringPulse}
                />
              ) : null}
              <circle cx={cursorX} cy={cursorY} r={18} fill="none" stroke={BRAND_COLORS.accent} strokeWidth={3} />
              <path
                d={`M${cursorX},${cursorY} L${cursorX + 26},${cursorY + 34} L${cursorX + 10},${cursorY + 36} L${cursorX + 2},${cursorY + 52} Z`}
                fill={BRAND_COLORS.paper}
                stroke={BRAND_COLORS.bg}
                strokeWidth={2}
              />
            </svg>}
          </div>
        </div>
      </AbsoluteFill>
      {sound && cursor && <Sfx from={cursor.clickFrame} file="tick-soft.mp3" volume={0.88} />}
    </ForestGrainGround>
  );
};

// Skill Demo 04: Behind-the-Head Person Matte Depth
export type BehindSubjectTitleProps = SoundProps & {
  title?: React.ReactNode;
  enterFrame?: number;
  titleStyle?: React.CSSProperties;
  background?: React.ReactNode;
  foreground?: React.ReactNode;
  caption?: CaptionWord[] | null;
};

export const BehindSubjectTitle: React.FC<BehindSubjectTitleProps> = ({
  title = "CRAFT", enterFrame = 6, titleStyle, background, foreground, sound = false,
  caption = [{ text: "type" }, { text: "behind", emph: true }, { text: "your head" }],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const wordSlide = spring({ frame: Math.max(0, frame - enterFrame), fps, config: { damping: 16, stiffness: 150 } });
  const shadowId = React.useId();

  return (
    <ForestGrainGround showGrid>
      {/* Layer 1: Background studio label */}
      {background === undefined ? <AbsoluteFill style={{ alignItems: "center", paddingTop: 310 }}>
        <EditorialEyebrow style={{ marginBottom: 14 }}>SKILL 04 // PERSON MATTE DEPTH</EditorialEyebrow>
        <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 22, color: BRAND_COLORS.sage }}>
          Layer 1: Take → Layer 2: Giant Serif → Layer 3: Subject Cutout (.mov)
        </div>
      </AbsoluteFill> : <AbsoluteFill>{background}</AbsoluteFill>}

      {/* Layer 2: Giant editorial word passing BEHIND the speaker cutout */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: 240, pointerEvents: "none" }}>
        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 210,
            letterSpacing: -6,
            color: BRAND_COLORS.accent,
            transform: `translateY(${(1 - wordSlide) * 140}px) scale(${0.92 + wordSlide * 0.08})`,
              opacity: wordSlide,
              ...titleStyle,
          }}
        >
          {title}
        </div>
      </AbsoluteFill>

      {/* Layer 3: Foreground person matte silhouette occluding the letters */}
      {foreground === undefined ? <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <defs>
          <filter id={shadowId} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="16" stdDeviation="20" floodColor="#000000" floodOpacity="0.55" />
          </filter>
        </defs>
        <g filter={`url(#${shadowId})`}>
          <circle cx={540} cy={780} r={178} fill="#183829" stroke={BRAND_COLORS.ruleGold} strokeWidth={2.5} />
          <path
            d="M210,1520 C225,1040 360,965 540,965 C720,965 855,1040 870,1520 Z"
            fill="#132c20"
            stroke={BRAND_COLORS.ruleGold}
            strokeWidth={2}
          />
          <rect x={496} y={1285} width={88} height={126} rx={44} fill="#0b130f" stroke={BRAND_COLORS.sage} strokeWidth={2} />
        </g>
        <text x={540} y={788} textAnchor="middle" fill={BRAND_COLORS.inkMuted} fontFamily={BRAND_FONTS.mono} fontSize={22}>
          SUBJECT MATTE
        </text>
      </svg> : <AbsoluteFill>{foreground}</AbsoluteFill>}

      {caption && <BrandCaption y={1380} words={caption} />}
      {sound && <Sfx from={enterFrame + 2} file="bass-tap.mp3" volume={0.6} />}
    </ForestGrainGround>
  );
};

// Skill Demo 05: Full-Frame -> 50/50 Split Cut + Seam Hook
export type FullFrameToSplitProps = SoundProps & {
  cutFrame?: number;
  opener?: React.ReactNode;
  top?: React.ReactNode;
  bottom?: React.ReactNode;
  splitOverlay?: React.ReactNode;
};

export const FullFrameToSplit: React.FC<FullFrameToSplitProps> = ({
  cutFrame = 32, opener, top, bottom, splitOverlay, sound = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const isSplit = frame >= cutFrame;
  const topIn = spring({ frame: Math.max(0, frame - cutFrame), fps, config: { damping: 17, stiffness: 185 } });

  if (!isSplit) {
    if (opener !== undefined) return <AbsoluteFill>{opener}</AbsoluteFill>;
    return (
      <ForestGrainGround showGrid={false}>
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
          <circle cx={540} cy={700} r={170} fill="#1b3e2e" stroke={BRAND_COLORS.ruleGold} strokeWidth={2} />
          <path d="M230,1400 C245,980 370,895 540,895 C710,895 835,980 850,1400 Z" fill="#163225" />
          <rect x={498} y={1285} width={84} height={120} rx={42} fill="#0d1511" stroke={BRAND_COLORS.sage} strokeWidth={2} />
        </svg>
        <BrandTextHook lines={["Full-frame opener", "cuts to 50/50 split"]} widths={[635, 650]} top={310} variant="parchment" />
        <BrandCaption y={1380} words={[{ text: "starts" }, { text: "full", emph: true }, { text: "frame" }]} />
      </ForestGrainGround>
    );
  }

  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden" }}>
        {top === undefined ? <ForestGrainGround showGrid>
          <div style={{ position: "absolute", left: 90, top: 300, width: 900, transform: `translateY(${(1 - topIn) * -32}px)` }}>
            <TactileCard style={{ padding: "36px 40px" }}>
              <EditorialEyebrow style={{ marginBottom: 10 }}>SKILL 05 // AUTO-MEASURED CROP @ f{cutFrame}</EditorialEyebrow>
              <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 48, color: BRAND_COLORS.ink }}>
                Top Pane Graphic,{" "}
                <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                  Head Safe Below
                </span>
              </div>
            </TactileCard>
          </div>
        </ForestGrainGround> : <AbsoluteFill style={{ transform: `translateY(${(1 - topIn) * -32}px)` }}>{top}</AbsoluteFill>}
      </div>

      <div style={{ position: "absolute", left: 0, top: 960, width: 1080, height: 960, overflow: "hidden", background: "#11281d" }}>
        {bottom === undefined ? <svg width={1080} height={960}>
          <circle cx={540} cy={365} r={155} fill="#1b3e2e" stroke={BRAND_COLORS.ruleGold} strokeWidth={2} />
          <path d="M230,960 C245,600 370,530 540,530 C710,530 835,600 850,960 Z" fill="#163225" />
          <text x={540} y={371} textAnchor="middle" fill={BRAND_COLORS.sage} fontFamily={BRAND_FONTS.mono} fontSize={22}>
            HEADTOP &ge; 25PX BELOW SEAM
          </text>
        </svg> : bottom}
      </div>

      <div style={{ position: "absolute", left: 0, top: 958, width: 1080, height: 4, background: BRAND_COLORS.accent }} />
      {splitOverlay === undefined ? <>
        <BrandCaption y={915} words={[{ text: "snaps" }, { text: "into", emph: true }, { text: "split" }]} />
        <BrandTextHook lines={["Hook clears eyes"]} widths={[610]} top={1000} variant="forest" />
      </> : splitOverlay}
      {sound && <Sfx from={cutFrame} file="bass-tap.mp3" volume={0.62} />}
    </AbsoluteFill>
  );
};

// Skill Demo 06: Audio Ducking & Residual Verification
export type AudioMixMeterProps = SoundProps & CardCopy & {
  channels?: (frame: number) => readonly { label: string; db: string; pct: number; color: string }[];
  cues?: readonly { frame: number; file: string; volume?: number }[];
};

export const AudioMixMeter: React.FC<AudioMixMeterProps> = ({
  channels, sound = false, eyebrow = "SKILL 06 // VERIFY AUDIO MIX", title = "Voice Subtraction & Cue Check", description,
  cues = [{ frame: 17, file: "tape-pull.mp3", volume: 0.76 }, { frame: 24, file: "bass-tap.mp3", volume: 0.72 }, { frame: 52, file: "tick-soft.mp3", volume: 0.88 }],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const cueAt24 = frame >= 24 && frame <= 38 ? Math.exp(-(frame - 24) / 4) : 0;
  const cueAt52 = frame >= 52 && frame <= 66 ? Math.exp(-(frame - 52) / 4) : 0;
  const cueBoost = Math.max(cueAt24, cueAt52);

  const rows = channels?.(frame) ?? [
    {
      label: "Source Voice (Untouched)",
      db: "-15.0 dB · Gain 1.000x",
      pct: 78 + Math.sin(frame * 0.45) * 6,
      color: BRAND_COLORS.ink,
    },
    {
      label: "Music Bed (-16 dB Duck)",
      db: "-31.2 dB · Measured Mean",
      pct: 36 + Math.sin(frame * 0.25) * 3,
      color: BRAND_COLORS.sage,
    },
    {
      label: "SFX Cues (0f Onset Lead)",
      db: cueBoost > 0.2 ? "PEAK +12.4 dB OVER BED" : "0.04s / 0.35s Ready",
      pct: 18 + cueBoost * 70,
      color: BRAND_COLORS.accent,
    },
  ];

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard style={{ width: 900, padding: "48px 46px", transform: `translateY(${(1 - cardIn) * 38}px)` }}>
          <EditorialEyebrow style={{ marginBottom: 12 }}>{eyebrow}</EditorialEyebrow>
          <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 48, color: BRAND_COLORS.ink, marginBottom: 16 }}>
            {title}
          </div>
          <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 28, color: BRAND_COLORS.inkMuted, marginBottom: 34 }}>
            {description ?? <>Every render subtracts the original speech track to confirm voice gain stays{" "}
              <span style={{ color: BRAND_COLORS.accent }}>1.000x</span> and every sound effect lands.</>}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {rows.map((ch) => (
              <div key={ch.label}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
                  <span style={{ fontFamily: BRAND_FONTS.body, fontSize: 28, color: BRAND_COLORS.ink }}>{ch.label}</span>
                  <span style={{ fontFamily: BRAND_FONTS.mono, fontSize: 21, color: ch.color }}>{ch.db}</span>
                </div>
                <div
                  style={{
                    height: 30,
                    borderRadius: BRAND_RADII.pill,
                    background: BRAND_COLORS.bg,
                    boxShadow: BRAND_SHADOWS.deboss,
                    border: `1px solid ${BRAND_COLORS.rule}`,
                    padding: 4,
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${Math.min(100, Math.max(6, ch.pct))}%`,
                      borderRadius: BRAND_RADII.pill,
                      background: ch.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </TactileCard>
      </AbsoluteFill>
      {sound && cues.map(({ frame, file, volume }) => <Sfx key={`${frame}-${file}`} from={frame} file={file} volume={volume} />)}
    </ForestGrainGround>
  );
};
