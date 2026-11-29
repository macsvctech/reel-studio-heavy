import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { BRAND_COLORS, BRAND_FONTS, BRAND_RADII, BRAND_SHADOWS } from "../../brand/tokens";
import {
  EditorialEyebrow,
  EmbossedStage,
  ForestGrainGround,
  HairlineRule,
  ParchmentPaperGround,
  TactileCard,
} from "../../brand/surfaces";
import {
  BrandCaption,
  BrandTextHook,
  EditorialKineticTitle,
  PullQuotePage,
  TimecodeTitleCard,
} from "../../brand/typography";
import {
  ClientDmCard,
  EditorialLineChart,
  ProofStatCard,
  TactileBarChart,
} from "../../brand/graphs";
import {
  HairlineIrisTransition,
  SparingFaceOverlay,
  SplitPaneLayout,
  TalkingHeadBrollSplit,
  TwoThirdsPanelBrand,
} from "../../brand/layouts";

export type BrandLabSampleMeta = {
  id: number;
  num: string;
  category:
    | "Backgrounds"
    | "Title styles"
    | "Graphs"
    | "Screen layouts"
    | "Full-screen moments"
    | "Transitions"
    | "Sounds";
  title: string;
  soundNote: string;
  tokensUsed: string;
  summary: string;
};

export const SAMPLE_FRAMES = 90;

const SfxHit: React.FC<{ from: number; file: string; volume?: number }> = ({
  from,
  file,
  volume = 0.72,
}) => (
  <Sequence from={Math.max(0, from)} durationInFrames={Math.max(1, SAMPLE_FRAMES - Math.max(0, from))}>
    <Audio src={staticFile(`sound pack/${file}`)} volume={volume} />
  </Sequence>
);

// 01. Forest Grain Ground
const Sample01: React.FC = () => {
  const frame = useCurrentFrame();
  const ruleP = spring({ frame, fps: 30, config: { damping: 18, stiffness: 120 } });
  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <EditorialEyebrow style={{ marginBottom: 20 }}>BACKGROUND 01 // PRIMARY DARK</EditorialEyebrow>
        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 70,
            textAlign: "center",
            color: BRAND_COLORS.ink,
            lineHeight: 1.15,
          }}
        >
          Deep Pine{" "}
          <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
            Grain
          </span>
        </div>
        <HairlineRule progress={ruleP} width={600} style={{ marginTop: 28, marginBottom: 28 }} />
        <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 24, color: BRAND_COLORS.sage }}>
          #0d1f17 → #16241d · animated 3f film grain
        </div>
      </AbsoluteFill>
      <BrandCaption
        y={1380}
        words={[{ text: "clean" }, { text: "dark", emph: true }, { text: "ground" }]}
      />
    </ForestGrainGround>
  );
};

// 02. Warm Parchment Paper Plate
const Sample02: React.FC = () => {
  const frame = useCurrentFrame();
  const pop = spring({ frame, fps: 30, config: { damping: 18, stiffness: 140 } });
  return (
    <ParchmentPaperGround ruled>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <EditorialEyebrow color={BRAND_COLORS.forest} style={{ marginBottom: 20 }}>
          BACKGROUND 02 // PAPER CONTRAST
        </EditorialEyebrow>
        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 70,
            textAlign: "center",
            color: BRAND_COLORS.bg,
            lineHeight: 1.15,
            transform: `translateY(${(1 - pop) * 32}px)`,
          }}
        >
          Warm{" "}
          <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.forest }}>
            Parchment
          </span>
        </div>
        <HairlineRule darkInk progress={pop} width={600} style={{ marginTop: 28, marginBottom: 28 }} />
        <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 24, color: BRAND_COLORS.forest }}>
          #f4f1e1 → #eae4ce · ruled folio contrast
        </div>
      </AbsoluteFill>
      <BrandCaption
        y={1380}
        lightGround
        words={[{ text: "ink" }, { text: "flips", emph: true }, { text: "on paper" }]}
      />
    </ParchmentPaperGround>
  );
};

// 03. Tactile Embossed Pine Surface
const Sample03: React.FC = () => {
  const frame = useCurrentFrame();
  const pop = spring({ frame: Math.max(0, frame - 8), fps: 30, config: { damping: 16, stiffness: 150 } });
  return (
    <EmbossedStage>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 110px" }}>
        <TactileCard style={{ width: 820, transform: `scale(${0.92 + pop * 0.08})` }}>
          <EditorialEyebrow style={{ marginBottom: 14 }}>BACKGROUND 03 // TACTILE STAGE</EditorialEyebrow>
          <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 56, color: BRAND_COLORS.ink, marginBottom: 18 }}>
            Embossed Pine{" "}
            <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
              Depth
            </span>
          </div>
          <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 32, lineHeight: 1.45, color: BRAND_COLORS.inkMuted }}>
            Dual-tone forest bevels and slow brass rim sheen without artificial center glow blobs.
          </div>
        </TactileCard>
      </AbsoluteFill>
    </EmbossedStage>
  );
};

// 04. Rebuilt (Round 2): Kinetic Horizontal Editorial Move-In
const Sample04: React.FC = () => (
  <ForestGrainGround showGrid>
    <EditorialKineticTitle
      eyebrow="TITLE 01 // KINETIC MOVE-IN (R2)"
      leadLine="Every cut lands"
      payoffLine="on the beat."
      subhead="Horizontal split slide + brass underline sweep + soft bass tap"
    />
    <SfxHit from={18} file="bass-tap.mp3" volume={0.55} />
  </ForestGrainGround>
);

// 05. Tactile Pill Hook (IG Native Unified Outline)
const Sample05: React.FC = () => {
  const frame = useCurrentFrame();
  const isForest = frame >= 45;
  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div
          style={{
            position: "absolute",
            top: 250,
            fontFamily: BRAND_FONTS.mono,
            fontSize: 22,
            color: BRAND_COLORS.sage,
          }}
        >
          {isForest ? 'VARIANT "FOREST" (#1a2a22 + #d3b277)' : 'VARIANT "PARCHMENT" (#f4f1e1 + #0d1f17)'}
        </div>
      </AbsoluteFill>
      <BrandTextHook
        lines={["How to make a", "scroll-stopping hook"]}
        widths={[612, 742]}
        top={340}
        variant={isForest ? "forest" : "parchment"}
      />
      <TactileCard style={{ position: "absolute", left: 110, top: 680, width: 860 }}>
        <EditorialEyebrow style={{ marginBottom: 12 }}>TITLE 02 // UNIFIED HOOK PATH</EditorialEyebrow>
        <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 34, lineHeight: 1.45, color: BRAND_COLORS.ink }}>
          Single SVG outline around stacked lines so inside corners flare outward instead of pinching.
        </div>
      </TactileCard>
      <SfxHit from={45} file="pop.mp3" volume={0.75} />
    </ForestGrainGround>
  );
};

// 06. Chapter Timecode & Tactile Orb Folio
const Sample06: React.FC = () => (
  <ForestGrainGround showGrid>
    <TimecodeTitleCard
      indexLabel="01 / ESSAY FOLIO"
      title="Notes on Slow Craft in Fast Feeds"
      lead="Measured frame anchors, literary serif pacing, and warm brass restraint."
      orbText="Essay"
    />
    <SfxHit from={12} file="pop.mp3" volume={0.78} />
  </ForestGrainGround>
);

// 07. Tactile Debossed Bar Proof
const Sample07: React.FC = () => (
  <ForestGrainGround showGrid>
    <TactileBarChart
      eyebrow="GRAPH 01 // SINGLE-SCALE PROOF"
      title="3-Second Hold Rate by Opening Style"
      maxVal={100}
      items={[
        { label: "Measured Hook + Serif Card", value: 78, unit: "%", accent: true },
        { label: "Two-Thirds Screen Split", value: 64, unit: "%" },
        { label: "Uncut Talking Head", value: 41, unit: "%" },
      ]}
    />
    <SfxHit from={16} file="pop.mp3" volume={0.62} />
    <SfxHit from={34} file="pop.mp3" volume={0.62} />
  </ForestGrainGround>
);

// 08. Editorial Line Curve + Callout Pin
const Sample08: React.FC = () => (
  <ForestGrainGround showGrid>
    <EditorialLineChart
      eyebrow="GRAPH 02 // TRAJECTORY CURVE"
      title="Retention Across First 30 Seconds"
      callout="Inflection locks at frame 42 when visual proof replaces abstract narration."
    />
    <SfxHit from={42} file="pop.mp3" volume={0.75} />
  </ForestGrainGround>
);

// 09. Single-Figure Stat & Source Card
const Sample09: React.FC = () => (
  <ForestGrainGround showGrid>
    <ProofStatCard
      eyebrow="GRAPH 03 // PROVE THE CLAIM"
      statTarget={68}
      suffix="%"
      claim="of viewers decide within the first three seconds whether the visual craft"
      highlightText="earns their attention."
      source="CHANNEL RETENTION AUDIT · N=42"
    />
    <SfxHit from={2} file="thump.mp3" volume={0.68} />
    <SfxHit from={34} file="pop.mp3" volume={0.72} />
  </ForestGrainGround>
);

// 10. Rebuilt (Round 2): Talking Head -> Cut-in-Half B-Roll + SVG Overlay
const Sample10: React.FC = () => (
  <>
    <TalkingHeadBrollSplit />
    <SfxHit from={36} file="bass-tap.mp3" volume={0.55} />
  </>
);

// 11. 50/50 Split Pane
const Sample11: React.FC = () => (
  <>
    <SplitPaneLayout />
    <SfxHit from={4} file="pop.mp3" volume={0.68} />
  </>
);

// 12. Two-Thirds Rounded Panel + Screen Studio Camera
const Sample12: React.FC = () => (
  <>
    <TwoThirdsPanelBrand />
    <SfxHit from={45} file="pop.mp3" volume={0.65} />
  </>
);

// 13. Full-Screen Pull Quote ("Script Page")
const Sample13: React.FC = () => (
  <ForestGrainGround showGrid>
    <PullQuotePage
      lines={[
        { text: "Most edits feel noisy because" },
        { text: "nothing is given room to land.", highlight: true },
        { text: "Silence and brass do the work.", italic: true },
      ]}
      attribution="ANSHUMAN3KDKA.IN // NOTES"
    />
    <SfxHit from={26} file="whoosh-loud.mp3" volume={0.55} />
  </ForestGrainGround>
);

// 14. Rebuilt (Round 2): Client DM Revision Card (Video Editor Workflow)
const Sample14: React.FC = () => (
  <ForestGrainGround showGrid>
    <ClientDmCard
      clientName="Client Brief"
      incomingText="Hey — can we tighten the hook, cut in B-roll on the stat, and send v2 tonight?"
      replyText="Done. Tightened hook to 1.8s + cut B-roll on top. Uploading v2."
      clipMeta="v2 · 00:48"
    />
    <SfxHit from={6} file="tick-soft.mp3" volume={0.75} />
    <SfxHit from={44} file="bass-tap.mp3" volume={0.52} />
  </ForestGrainGround>
);

// 15. Rebuilt (Round 2): Sparing Face-Open Proof Card
const Sample15: React.FC = () => (
  <>
    <SparingFaceOverlay />
    <SfxHit from={18} file="bass-tap.mp3" volume={0.5} />
  </>
);

// 16. Remotion Hairline Iris & Parchment Wipe
const Sample16: React.FC = () => (
  <>
    <HairlineIrisTransition />
    <SfxHit from={25} file="whoosh-loud.mp3" volume={0.8} />
    <SfxHit from={54} file="thump.mp3" volume={0.62} />
  </>
);

// 17. HyperFrames WebGL Domain-Warp Brass Shader
const Sample17: React.FC = () => {
  const frame = useCurrentFrame();
  const labelOut = interpolate(frame, [20, 32], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const labelIn = interpolate(frame, [52, 66], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
      <AbsoluteFill>
        <OffthreadVideo src={staticFile("hyperframes/brand-lab-shader.mp4")} muted />
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
        <div style={{ opacity: labelOut, textAlign: "center" }}>
          <EditorialEyebrow style={{ marginBottom: 14 }}>HYPERFRAMES WEBGL SHADER</EditorialEyebrow>
          <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 66, color: BRAND_COLORS.ink }}>
            Scene A: Pine
          </div>
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", pointerEvents: "none" }}>
        <div style={{ opacity: labelIn, textAlign: "center" }}>
          <EditorialEyebrow color={BRAND_COLORS.forest} style={{ marginBottom: 14 }}>
            DOMAIN-WARP BRASS RIM
          </EditorialEyebrow>
          <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 66, color: BRAND_COLORS.bg }}>
            Scene B: Parchment
          </div>
        </div>
      </AbsoluteFill>

      <SfxHit from={26} file="whoosh-loud.mp3" volume={0.85} />
      <SfxHit from={56} file="thump.mp3" volume={0.65} />
    </AbsoluteFill>
  );
};

// Shared Audio Visualizer Frame for Samples 18–20
const SoundShowcaseCard: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  events: { at: number; label: string; color: string; dur: number }[];
}> = ({ eyebrow, title, subtitle, events }) => {
  const frame = useCurrentFrame();
  const activeEnergy = events.reduce((acc, ev) => {
    if (frame < ev.at || frame > ev.at + ev.dur + 8) return acc;
    const decay = Math.exp(-(frame - ev.at) / Math.max(3, ev.dur * 0.45));
    return Math.max(acc, decay);
  }, 0);

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard style={{ width: 900, padding: "48px 46px" }}>
          <EditorialEyebrow style={{ marginBottom: 14 }}>{eyebrow}</EditorialEyebrow>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 52,
              lineHeight: 1.18,
              color: BRAND_COLORS.ink,
              marginBottom: 16,
            }}
          >
            {title}
          </div>
          <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 30, color: BRAND_COLORS.inkMuted, marginBottom: 34 }}>
            {subtitle}
          </div>

          {/* Debossed live spectrum meter */}
          <div
            style={{
              height: 220,
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              borderRadius: BRAND_RADII.md,
              border: `1px solid ${BRAND_COLORS.rule}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              padding: "0 28px",
              marginBottom: 30,
            }}
          >
            {Array.from({ length: 24 }).map((_, i) => {
              const shape = Math.sin(((i + 0.5) / 24) * Math.PI);
              const pulse = Math.abs(Math.sin(frame * 0.45 + i * 0.7)) * 0.35;
              const h = 16 + (shape * 130 * activeEnergy + pulse * 48 * activeEnergy);
              return (
                <div
                  key={i}
                  style={{
                    width: 18,
                    height: Math.min(180, Math.round(h)),
                    borderRadius: 9,
                    background:
                      activeEnergy > 0.35
                        ? `linear-gradient(180deg, ${BRAND_COLORS.accent}, ${BRAND_COLORS.forest})`
                        : BRAND_COLORS.sage,
                  }}
                />
              );
            })}
          </div>

          {/* Cue badges */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            {events.map((ev, i) => {
              const hit = frame >= ev.at && frame <= ev.at + ev.dur + 4;
              return (
                <div
                  key={i}
                  style={{
                    fontFamily: BRAND_FONTS.mono,
                    fontSize: 22,
                    padding: "10px 18px",
                    borderRadius: BRAND_RADII.pill,
                    background: hit ? BRAND_COLORS.accent : BRAND_COLORS.bg,
                    color: hit ? BRAND_COLORS.bg : BRAND_COLORS.inkMuted,
                    border: `1px solid ${hit ? BRAND_COLORS.accent : BRAND_COLORS.rule}`,
                    transform: `scale(${hit ? 1.06 : 1})`,
                  }}
                >
                  f{ev.at} · {ev.label}
                </div>
              );
            })}
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};

// 18. Punctuation Hits (pop + thump)
const Sample18: React.FC = () => (
  <>
    <SoundShowcaseCard
      eyebrow="SOUND 01 // PUNCTUATION HITS"
      title="Badge Pop + Heavy Card Thump"
      subtitle="Zero-frame onset leads on pop.mp3 (-2.7 dB) and thump.mp3 (-1.6 dB)."
      events={[
        { at: 15, label: "pop.mp3", color: BRAND_COLORS.accent, dur: 6 },
        { at: 50, label: "thump.mp3", color: BRAND_COLORS.accentSecondary, dur: 12 },
      ]}
    />
    <SfxHit from={15} file="pop.mp3" volume={0.8} />
    <SfxHit from={50} file="thump.mp3" volume={0.8} />
  </>
);

// 19. Rebuilt (Round 3): Catchy Tape-Pull -> Bass Drop + Double Mechanical Groove
const Sample19: React.FC = () => (
  <>
    <SoundShowcaseCard
      eyebrow="SOUND 02 // RHYTHMIC POCKET (R3)"
      title="Reverse Tape-Pull → Bass Cut + Double Tick"
      subtitle="tight 7f reverse sub-pull sucks straight into a crisp bass drop and two-beat foley groove."
      events={[
        { at: 23, label: "tape-pull.mp3", color: BRAND_COLORS.sage, dur: 7 },
        { at: 30, label: "bass-tap.mp3 (drop)", color: BRAND_COLORS.accent, dur: 10 },
        { at: 46, label: "tick ×2 groove", color: BRAND_COLORS.accentSecondary, dur: 12 },
      ]}
    />
    <SfxHit from={23} file="tape-pull.mp3" volume={0.78} />
    <SfxHit from={30} file="bass-tap.mp3" volume={0.75} />
    <SfxHit from={46} file="tick-soft.mp3" volume={0.9} />
    <SfxHit from={51} file="tick-soft.mp3" volume={0.8} />
    <SfxHit from={62} file="bass-tap.mp3" volume={0.58} />
  </>
);

// 20. Rebuilt (Round 2): Organic Editor Cadence (No Whoosh, No Synth Boop)
const Sample20: React.FC = () => (
  <>
    <SoundShowcaseCard
      eyebrow="SOUND 03 // ORGANIC EDITOR CADENCE (R2)"
      title="Bass Cut → Mechanical Timeline Ticks"
      subtitle="Zero whooshes or electronic boops: warm bass cut + crisp organic ticks."
      events={[
        { at: 22, label: "bass-tap.mp3 (cut)", color: BRAND_COLORS.accent, dur: 10 },
        { at: 48, label: "tick-soft.mp3", color: BRAND_COLORS.accentSecondary, dur: 3 },
        { at: 66, label: "tick-soft.mp3", color: BRAND_COLORS.accentSecondary, dur: 3 },
      ]}
    />
    <SfxHit from={22} file="bass-tap.mp3" volume={0.58} />
    <SfxHit from={48} file="tick-soft.mp3" volume={0.85} />
    <SfxHit from={66} file="tick-soft.mp3" volume={0.85} />
  </>
);

export const SAMPLE_COMPONENTS: React.FC[] = [
  Sample01,
  Sample02,
  Sample03,
  Sample04,
  Sample05,
  Sample06,
  Sample07,
  Sample08,
  Sample09,
  Sample10,
  Sample11,
  Sample12,
  Sample13,
  Sample14,
  Sample15,
  Sample16,
  Sample17,
  Sample18,
  Sample19,
  Sample20,
];

export const BRAND_LAB_SAMPLES: BrandLabSampleMeta[] = [
  {
    id: 1,
    num: "01",
    category: "Backgrounds",
    title: "Forest Grain Ground (Primary Dark)",
    soundNote: "Silent bed",
    tokensUsed: "#0d1f17, #16241d, #7a9684 grid, stepped 3f grain, #f4f1e1 + #d3b277 caption",
    summary: "Nocturnal pine canvas with architectural sage lines and animated fractal grain so dark greens never band.",
  },
  {
    id: 2,
    num: "02",
    category: "Backgrounds",
    title: "Warm Parchment Paper Plate",
    soundNote: "Silent bed",
    tokensUsed: "#f4f1e1 → #eae4ce, #163a2a rules, dark-ink caption flip",
    summary: "Light editorial paper plate with hairline folio guides and automatic dark-ink caption contrast flip.",
  },
  {
    id: 3,
    num: "03",
    category: "Backgrounds",
    title: "Tactile Embossed Pine Stage",
    soundNote: "Silent bed",
    tokensUsed: "#16241d deboss, #1a2a22 emboss, dual bevel shadows, #d3b277 edge sheen",
    summary: "Layered Stitch tactile relief panels matching anshuman3kdka.in cards without artificial center glow blobs.",
  },
  {
    id: 4,
    num: "04",
    category: "Title styles",
    title: "Kinetic Horizontal Move-In + Brass Sweep (R2)",
    soundNote: "bass-tap.mp3 @ f18",
    tokensUsed: "Horizontal split slide, brass underline sweep, Libre Baskerville italic, zero boop",
    summary: "Rebuilt from R1 note: snappier opposing horizontal move-in with left accent bar and low-end bass tap.",
  },
  {
    id: 5,
    num: "05",
    category: "Title styles",
    title: "Unified Pill Hook (Parchment & Forest)",
    soundNote: "pop.mp3 @ f45",
    tokensUsed: "Inter 600, unified hookPath outline, #f4f1e1 / #1a2a22 variants",
    summary: "IG-native multi-line hook traced with a single continuous outline so corners flare outward smoothly.",
  },
  {
    id: 6,
    num: "06",
    category: "Title styles",
    title: "Chapter Timecode & Tactile Orb Folio",
    soundNote: "pop.mp3 @ f12",
    tokensUsed: "01 / ESSAY eyebrow, JetBrains Mono SMPTE, Source Serif 4 quote rule, TactileOrb",
    summary: "Essay-inspired title slate pairing a live debossed timecode pill with a popping italic TactileOrb seal.",
  },
  {
    id: 7,
    num: "07",
    category: "Graphs",
    title: "Tactile Debossed Bar Proof",
    soundNote: "pop.mp3 @ f16, f34",
    tokensUsed: "Debossed channels, #d3b277 brass + #7a9684 sage fills, tabular mono",
    summary: "Single-scale comparison bars inside recessed pine channels with crisp count-up numbers.",
  },
  {
    id: 8,
    num: "08",
    category: "Graphs",
    title: "Editorial Line Curve + Brass Callout Pin",
    soundNote: "pop.mp3 @ f42",
    tokensUsed: "SVG stroke-dashoffset curve, brass gradient wash, pulsing orb pin",
    summary: "Continuous path draw over ruled forest grid with a blockquote callout anchored to the inflection point.",
  },
  {
    id: 9,
    num: "09",
    category: "Graphs",
    title: "Single-Figure Stat & Citation Card",
    soundNote: "thump.mp3 @ f2 · pop.mp3 @ f34",
    tokensUsed: "164px Libre Baskerville #d3b277, Source Serif 4 claim, source pill",
    summary: "High-authority proof card for research claims: one hero stat, brass text highlight, and source attribution.",
  },
  {
    id: 10,
    num: "10",
    category: "Screen layouts",
    title: "Talking Head → Top-Half B-Roll + SVG Split (R2)",
    soundNote: "bass-tap.mp3 @ f36",
    tokensUsed: "Full-frame f0–35 → 50/50 cut @ f36, B-roll timeline + animated SVG path, seam caption",
    summary: "Rebuilt from R1 note: opens full-frame then cuts in half so B-roll and SVG motion graphics play on top.",
  },
  {
    id: 11,
    num: "11",
    category: "Screen layouts",
    title: "50/50 Split Pane (Top Graphic / Bottom Take)",
    soundNote: "pop.mp3 @ f4",
    tokensUsed: "Top y0–960 graphic, 4px #d3b277 seam, hook y1000, caption y915",
    summary: "Half-height graphic stage separated by a crisp brass seam, keeping hook below seam and captions just above.",
  },
  {
    id: 12,
    num: "12",
    category: "Screen layouts",
    title: "Two-Thirds Rounded Panel + Camera Pan",
    soundNote: "pop.mp3 @ f45",
    tokensUsed: "PANEL_TOP 1165, PANEL_R 110, eased zoom/cursor, adaptive caption flip",
    summary: "Layout 4b geometry with eased Screen Studio camera move and automatic dark/light caption inversion.",
  },
  {
    id: 13,
    num: "13",
    category: "Full-screen moments",
    title: "Script-Page Pull Quote (Words Appear Once)",
    soundNote: "whoosh-loud.mp3 @ f26",
    tokensUsed: "Source Serif 4 + Libre Baskerville italic, 4px #d3b277 rule, brass highlight",
    summary: "Literary full-screen reading beat where regular captions stay off while the highlighted payoff sweeps in.",
  },
  {
    id: 14,
    num: "14",
    category: "Full-screen moments",
    title: "Client DM Thread / Edit Request Card (R2)",
    soundNote: "tick-soft.mp3 @ f6 · bass-tap.mp3 @ f44",
    tokensUsed: "Anonymized DM header, debossed client bubble, brass editor reply pill",
    summary: "Rebuilt from R1 note: real client-to-editor DM thread replacing AI prompt box.",
  },
  {
    id: 15,
    num: "15",
    category: "Full-screen moments",
    title: "Sparing Face-Open Proof Card (R2)",
    soundNote: "bass-tap.mp3 @ f18",
    tokensUsed: "Compact card below eye-line (f18–72), exits clean back to face",
    summary: "Rebuilt from R1 note: keeps eyes and expression unobstructed while floating one brief receipt card.",
  },
  {
    id: 16,
    num: "16",
    category: "Transitions",
    title: "Remotion Hairline Iris & Parchment Wipe",
    soundNote: "whoosh-loud.mp3 @ f25 · thump.mp3 @ f54",
    tokensUsed: "Concentric #d3b277 iris rings, pine #0d1f17 → parchment #f4f1e1",
    summary: "Fast eased Remotion-native iris transition framed by double brass hairline rings.",
  },
  {
    id: 17,
    num: "17",
    category: "Transitions",
    title: "HyperFrames WebGL Domain-Warp Brass Shader",
    soundNote: "whoosh-loud.mp3 @ f26 · thump.mp3 @ f56",
    tokensUsed: "HyperFrames 1080x1920 GLSL fbm shader composite, brass rim",
    summary: "Real WebGL2 shader rendered separately in HyperFrames and composited cleanly inside Remotion.",
  },
  {
    id: 18,
    num: "18",
    category: "Sounds",
    title: "Punctuation Hits (pop + thump)",
    soundNote: "pop.mp3 @ f15 · thump.mp3 @ f50",
    tokensUsed: "0f measured onset lead, debossed spectrum meter",
    summary: "Pairs crisp pop.mp3 (-2.7 dB) for badge reveals with low-end thump.mp3 (-1.6 dB) for heavy card lands.",
  },
  {
    id: 19,
    num: "19",
    category: "Sounds",
    title: "Reverse Tape-Pull → Bass Cut + Double Tick (R3)",
    soundNote: "tape-pull @ f23 · bass-tap @ f30, f62 · tick ×2 @ f46, f51",
    tokensUsed: "7f reverse sub-suck, bass-tap drop, rhythmic double mechanical tick",
    summary: "Rebuilt from R2 note: swaps the bland breath for a catchy rhythmic tape-pull into bass drop + double tick.",
  },
  {
    id: 20,
    num: "20",
    category: "Sounds",
    title: "Organic Editor Cadence — Bass + Ticks (R2)",
    soundNote: "bass-tap.mp3 @ f22 · tick-soft.mp3 @ f48, f66",
    tokensUsed: "240Hz warm bass cut, 45ms dry mechanical tick, zero whoosh, zero boop",
    summary: "Rebuilt from R1 note: drops whooshes and electronic boops in favor of bass cuts and crisp organic ticks.",
  },
];

export const BrandLabAll: React.FC = () => (
  <AbsoluteFill style={{ background: BRAND_COLORS.bg }}>
    {SAMPLE_COMPONENTS.map((Comp, i) => (
      <Sequence key={i} from={i * SAMPLE_FRAMES} durationInFrames={SAMPLE_FRAMES}>
        <Comp />
      </Sequence>
    ))}
  </AbsoluteFill>
);
