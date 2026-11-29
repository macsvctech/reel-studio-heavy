import React from "react";
import { AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, registerRoot, staticFile, useCurrentFrame } from "remotion";
import { BRAND_COLORS, BRAND_FONTS, BrandCaption, BrandWatermark } from "../shared/brand";
import { LowerThirdEditorial } from "../templates/rve/LowerThirdEditorial";
import planJson from "./plan.json";

type Cue = { from: number; to: number; words: string[] };
type Beat = {
  id: string;
  from: number;
  to: number;
  compare?: number;
  drops?: number[];
  inset?: number[];
  edits?: number[];
  aim?: { x: number; y: number };
  captions: Cue[];
};
const { beats, music } = planJson as { beats: Beat[]; music: { from: number; to: number } };
const audioAsset = (name: string) => staticFile(`storyteller-review/${name}`);
const plateWindow: React.CSSProperties = {
  position: "absolute", top: 650, left: 90, width: 900, height: 506,
  overflow: "hidden", background: BRAND_COLORS.bgSoft,
};

const BeatView: React.FC<{ beat: Beat }> = ({ beat }) => {
  const frame = useCurrentFrame();
  const duration = beat.to - beat.from;
  const compare = beat.compare !== undefined;
  const inset = compare || (beat.inset !== undefined && frame >= beat.inset[0] && frame < beat.inset[1]);
  const black = beat.drops !== undefined && frame >= beat.drops[0] && frame < beat.drops[1];
  const lens = (beat.edits ?? []).filter((cut) => frame >= cut).length;
  const aim = beat.aim ?? { x: 46, y: 49 };
  const scale = beat.id === "01" ? (frame < 3 ? 1 : frame < 6 ? 1.025 : 1.048) : lens % 2 ? 1.085 : 1;
  const cue = beat.captions.find(({ from, to }) => frame >= from && frame < to);
  const proof = beat.id === "01" && frame >= 4 && frame < 41;

  return <AbsoluteFill style={{ backgroundColor: BRAND_COLORS.bg }}>
    <Audio src={audioAsset(`audio-${beat.id}.wav`)} />
    <div style={inset ? plateWindow : { position: "absolute", top: 105, left: 0, right: 0, bottom: 0, overflow: "hidden", visibility: black ? "hidden" : "visible" }}>
      <OffthreadVideo muted src={audioAsset(`plate-${beat.id}.mp4`)} style={{
        width: "100%", height: "100%", objectFit: inset ? "contain" : "cover", objectPosition: `${aim.x}% ${aim.y}%`,
        transform: inset ? "none" : `scale(${scale})`, transformOrigin: "50% 0%",
      }} />
      {!inset && !black && <AbsoluteFill style={{ background: "linear-gradient(180deg,transparent 60%,rgba(5,11,8,.57) 84%,rgba(5,11,8,.67) 100%)" }} />}
    </div>
    {compare && <div style={{ position: "absolute", top: 565, left: 90, fontFamily: BRAND_FONTS.mono, fontWeight: 600, color: BRAND_COLORS.accent, fontSize: 31, letterSpacing: 3 }}>
      {frame < (beat.compare ?? 0) ? "A / FIRST CLIP" : "B / SECOND CLIP"}
    </div>}
    {proof && <div style={{
      position: "absolute", top: 1090, left: 322, width: 436, padding: 7, background: BRAND_COLORS.bg,
      border: `2px solid ${BRAND_COLORS.accent}`, boxShadow: "0 14px 32px #0008", transform: frame < 7 ? "translateY(8px)" : "none",
    }}><Img src={audioAsset("proof.jpg")} style={{ width: "100%", display: "block" }} /></div>}
    {cue && <BrandCaption y={inset ? 1314 : 1480} size={60} words={cue.words.map((text) => ({ text }))} />}
    {beat.id === "01" && duration > 5 && <Sequence from={4} durationInFrames={Math.min(10, duration-4)} layout="none">
      <Audio src={audioAsset("tick.mp3")} volume={0.052} />
    </Sequence>}
  </AbsoluteFill>;
};

const Review: React.FC = () => <AbsoluteFill>
  {beats.map((beat) => <Sequence key={beat.id} from={beat.from} durationInFrames={beat.to-beat.from} premountFor={0}>
    <BeatView beat={beat} />
  </Sequence>)}
  {music.to > music.from && <Sequence from={music.from} durationInFrames={music.to-music.from} layout="none">
    <Audio src={audioAsset("bed.mp3")} trimBefore={270} volume={(f) => 0.052 * Math.max(0, Math.min(f / 8, (music.to - music.from - f) / 14, 1))} />
  </Sequence>}
  <BrandWatermark />
</AbsoluteFill>;

const Study: React.FC = () => <AbsoluteFill style={{ backgroundColor: BRAND_COLORS.bg }}>
  <OffthreadVideo muted src={audioAsset("plate-06.mp4")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "46% 49%" }} />
  <LowerThirdEditorial transparentGround eyebrow="01 / SOUND FIRST" name="Pick the quietest room" role="Source tip · Vic" top={1300} />
  <BrandWatermark />
</AbsoluteFill>;

const StorytellerRoot: React.FC = () => <>
  <Composition id="StorytellerReview" component={Review} durationInFrames={beats[beats.length-1].to} width={1080} height={1920} fps={30} />
  <Composition id="StorytellerRveStudy" component={Study} durationInFrames={85} width={1080} height={1920} fps={30} />
</>;
registerRoot(StorytellerRoot);
