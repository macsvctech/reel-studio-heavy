import type { FC } from "react";
import {
  AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence,
  staticFile, useCurrentFrame,
} from "remotion";
import { CAPTION_CHUNKS } from "../audio-vs-video/captions";
import {
  BRAND_COLORS, BRAND_FONTS, BrandCaption, BrandWatermark, EditorialEyebrow,
} from "../shared/brand";
import { LowerThirdEditorial } from "../templates/rve/LowerThirdEditorial";
import { RuleStencil } from "../templates/v2/kept";
import plan from "./plan.json";

const TRACK = "recordings/audio_vs_video.mp4";
const ASSETS = "listening-seat";
const DEMO_FROM = plan.sourceFrames;
const DEMO_PASS = plan.demo.framesPerPass;
const TAKEAWAY_FROM = DEMO_FROM + DEMO_PASS * 2;
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type ListeningSeatProps = {
  waveform?: number[];
  showWatermark?: boolean;
  showVfx?: boolean;
};

const VideoLayer: FC<{ file: string }> = ({ file }) => (
  <AbsoluteFill>
    <OffthreadVideo src={staticFile(file)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  </AbsoluteFill>
);

const Captions: FC<{ sourceFrame: number; y?: number }> = ({ sourceFrame, y = 1478 }) => {
  const group = CAPTION_CHUNKS.find((chunk) => sourceFrame >= chunk.from && sourceFrame < chunk.to);
  if (!group) return null;
  return <BrandCaption words={group.words} y={y} size={68} />;
};

const PromiseMark: FC = () => {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 14], [-34, 0], { ...CLAMP, easing: Easing.out(Easing.cubic) });
  const alpha = interpolate(f, [0, 3, 55, 68], [0.22, 1, 1, 0], CLAMP);
  return (
    <div style={{ position: "absolute", left: 90, top: 302, transform: `translateX(${x}px)`, opacity: alpha,
      display: "flex", gap: 16, alignItems: "center", color: BRAND_COLORS.ink, background: "#0d1f17e8",
      borderLeft: `3px solid ${BRAND_COLORS.accent}`, padding: "12px 19px" }}>
      <span style={{ font: `500 20px ${BRAND_FONTS.mono}`, color: BRAND_COLORS.accent }}>01 /</span>
      <span style={{ font: `700 31px ${BRAND_FONTS.heading}` }}>Same line. Two mixes.</span>
    </div>
  );
};

const ReflexMark: FC = () => {
  const f = useCurrentFrame();
  const motion = interpolate(f, [0, 24], [0, 1], { ...CLAMP, easing: Easing.out(Easing.cubic) });
  const opacity = interpolate(f, [0, 8, 36, 54], [0.25, 1, 0.70, 0], CLAMP);
  return (
    <svg aria-hidden="true" width={234} height={164} viewBox="0 0 234 164" style={{ position: "absolute", top: 372, left: 90, opacity }}>
      <path d="M4 126H202 M26 146H138" stroke={BRAND_COLORS.ruleGold} strokeWidth={2}/>
      {[0, 1, 2].map((i) => <path key={i} d="M28 98 Q103 23 181 98" pathLength={1} fill="none"
        stroke={BRAND_COLORS.accent} strokeWidth={3 - i * 0.4} strokeLinecap="round"
        strokeDasharray={`${Math.max(0, motion - i * 0.2)} 1`} opacity={1 - i * .25}
        transform={`translate(${i * 11} ${i * -12})`} />)}
      <text x={5} y={155} fill={BRAND_COLORS.ink} fontSize={18} letterSpacing={2} fontFamily={BRAND_FONTS.mono}>REFLEX /</text>
    </svg>
  );
};

const Reverse: FC<{ label: string; condition: string; waveform: number[] }> = ({ label, condition, waveform }) => {
  const frame = useCurrentFrame();
  const cursor = interpolate(frame, [0, DEMO_PASS - 1], [92, 988], CLAMP);
  const speechFrame = plan.demo.excerptFrom + frame - 1;
  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
      {/* Intentionally identical including the background framing through the two conditions. */}
      <Img src={staticFile(`${ASSETS}/listening-seat.png`)} style={{ width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#0d1f176e, transparent 29%, transparent 55%, #0d1f17c0)" }} />
      <div style={{ position: "absolute", top: 308, left: 90, right: 90 }}>
        <EditorialEyebrow color={BRAND_COLORS.accent} style={{ letterSpacing: ".19em", marginBottom: 20 }}>THE LISTENING SEAT / {label}</EditorialEyebrow>
        <div style={{ color: BRAND_COLORS.ink, font: `700 76px ${BRAND_FONTS.heading}`, letterSpacing: "-.06em", lineHeight: 1.1 }}>
          {condition}
        </div>
        <div style={{ marginTop: 18, color: BRAND_COLORS.inkMuted, font: `500 23px ${BRAND_FONTS.mono}`, letterSpacing: ".1em" }}>
          SAME LINE · MATCHED LOUDNESS
        </div>
      </div>
      <svg width={1080} height={130} viewBox="0 0 1080 130" role="img" aria-label="Same source waveform on both passes"
        style={{ position: "absolute", inset: "1265px 0 auto" }}>
        <line x1={90} x2={990} y1={62} y2={62} stroke={BRAND_COLORS.ruleGold} strokeWidth={1}/>
        {waveform.map((amplitude, i) => {
          const h = 2 + Math.pow(amplitude, .55) * 46;
          const x = 92 + (i * 896) / Math.max(waveform.length - 1, 1);
          return <line key={i} x1={x} x2={x} y1={62 - h} y2={62 + h} stroke={BRAND_COLORS.accent}
            strokeOpacity={x <= cursor ? .88 : .31} strokeWidth={3} strokeLinecap="round"/>;
        })}
        <line x1={cursor} x2={cursor} y1={7} y2={117} stroke={BRAND_COLORS.ink} strokeWidth={2}/>
      </svg>
      {speechFrame >= plan.demo.excerptFrom && speechFrame < plan.demo.excerptTo ? <Captions sourceFrame={speechFrame} y={1510} /> : null}
    </AbsoluteFill>
  );
};

export const ListeningSeat: FC<ListeningSeatProps> = ({ waveform = [], showWatermark = true, showVfx = true }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
      <Sequence durationInFrames={plan.sourceFrames} name="Original take at 1×">
        <VideoLayer file={TRACK} />
        <Audio src={staticFile(TRACK)} />
      </Sequence>
      {showVfx ? <>
        <Sequence from={plan.insert.from} durationInFrames={plan.insert.to - plan.insert.from} name="OptiX chair behind the matte">
          <VideoLayer file={`${ASSETS}/behind-shoulder.mp4`} />
        </Sequence>
        <Sequence from={plan.depth.from} durationInFrames={plan.depth.to - plan.depth.from} name="Depth-controlled atmosphere">
          <VideoLayer file={`${ASSETS}/room-depth.mp4`} />
        </Sequence>
      </> : null}
      <Sequence from={54} durationInFrames={69} name="Early promise"><PromiseMark /></Sequence>
      <Sequence from={201} durationInFrames={104} name="RVE title study">
        <LowerThirdEditorial transparentGround eyebrow="EXHIBIT / 01" name="The first alarm" role="A reflex, not a decision" top={1070} />
      </Sequence>
      <Sequence from={558} durationInFrames={55} name="On the spoken flinch"><ReflexMark /></Sequence>
      {frame < plan.sourceFrames ? <Captions sourceFrame={frame} /> : null}
      <Sequence from={DEMO_FROM} durationInFrames={DEMO_PASS} name="A: Added room reflections">
        <Reverse label="A" condition="Added echo" waveform={waveform} />
        <Audio src={staticFile(`${ASSETS}/demo-echo.wav`)} />
      </Sequence>
      <Sequence from={DEMO_FROM + DEMO_PASS} durationInFrames={DEMO_PASS} name="B: Source recording">
        <Reverse label="B" condition="Source" waveform={waveform} />
        <Audio src={staticFile(`${ASSETS}/demo-source.wav`)} />
      </Sequence>
      <Sequence from={TAKEAWAY_FROM} durationInFrames={plan.totalFrames - TAKEAWAY_FROM} name="One useful fix">
        <RuleStencil line1="Words blur?" line2="Move the mic closer." />
      </Sequence>
      <BrandWatermark enabled={showWatermark} />
    </AbsoluteFill>
  );
};
