import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND_COLORS, BRAND_FONTS, BRAND_RADII, BRAND_SHADOWS } from "./tokens";
import { EditorialEyebrow, ForestGrainGround, ParchmentPaperGround, TactileCard, TactileOrb } from "./surfaces";
import { BrandCaption, BrandTextHook } from "./typography";

/** Stylized speaker placeholder showing safe vertical framing landmarks. */
const SpeakerPlaceholder: React.FC<{ topOffset?: number; label?: string }> = ({
  topOffset = 0,
  label = "TALKING HEAD TAKE",
}) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      top: topOffset,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      background: `radial-gradient(circle at 50% 34%, ${BRAND_COLORS.forest} 0%, ${BRAND_COLORS.bg} 78%)`,
    }}
  >
    {/* Head & shoulders silhouette */}
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <circle cx={540} cy={660} r={168} fill="#1f4433" stroke={BRAND_COLORS.ruleGold} strokeWidth={2} />
      <path
        d="M220,1360 C235,960 365,865 540,865 C715,865 845,960 860,1360 Z"
        fill="#193829"
        stroke={BRAND_COLORS.rule}
        strokeWidth={2}
      />
      {/* Windscreen mic indicator */}
      <rect x={498} y={1285} width={84} height={122} rx={42} fill="#0e1612" stroke={BRAND_COLORS.sage} strokeWidth={2} />
      <text x={540} y={668} textAnchor="middle" fill={BRAND_COLORS.sage} fontFamily={BRAND_FONTS.mono} fontSize={22}>
        {label}
      </text>
    </svg>
  </div>
);

export const TalkingHeadBrollSplit: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isSplit = frame >= 36;
  const splitIn = spring({ frame: Math.max(0, frame - 36), fps, config: { damping: 17, stiffness: 185 } });
  const curveDraw = interpolate(frame, [40, 82], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  if (!isSplit) {
    return (
      <AbsoluteFill>
        <SpeakerPlaceholder label="FULL-FRAME TAKE (f0–35)" />
        <BrandTextHook
          lines={["Why pacing breaks", "before the cut"]}
          widths={[640, 560]}
          top={310}
          variant="parchment"
        />
        <BrandCaption y={1380} words={[{ text: "watch" }, { text: "the" }, { text: "setup" }]} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      {/* Top 50%: B-Roll Timeline + Animated SVG Motion Graphic */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden" }}>
        <ForestGrainGround showGrid>
          <div style={{ position: "absolute", left: 90, top: 280, width: 900 }}>
            <TactileCard
              style={{
                padding: "32px 36px",
                transform: `translateY(${(1 - splitIn) * -36}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <EditorialEyebrow>TOP 50% // B-ROLL + SVG OVERLAY</EditorialEyebrow>
                <span style={{ fontFamily: BRAND_FONTS.mono, fontSize: 20, color: BRAND_COLORS.accent }}>CUT @ f36</span>
              </div>

              {/* Simulated NLE B-roll strip + animated SVG motion overlay */}
              <div
                style={{
                  position: "relative",
                  height: 310,
                  borderRadius: BRAND_RADII.md,
                  background: BRAND_COLORS.bg,
                  boxShadow: BRAND_SHADOWS.deboss,
                  border: `1px solid ${BRAND_COLORS.rule}`,
                  overflow: "hidden",
                }}
              >
                {/* B-roll timeline tracks */}
                <div style={{ position: "absolute", left: 26, right: 26, top: 224, height: 42, display: "flex", gap: 8 }}>
                  <div style={{ flex: 2, borderRadius: 8, background: BRAND_COLORS.forest, border: `1px solid ${BRAND_COLORS.sage}` }} />
                  <div style={{ flex: 3, borderRadius: 8, background: "rgba(211, 178, 119, 0.25)", border: `1px solid ${BRAND_COLORS.accent}` }} />
                  <div style={{ flex: 2, borderRadius: 8, background: BRAND_COLORS.forest, border: `1px solid ${BRAND_COLORS.sage}` }} />
                </div>

                {/* Animated SVG trajectory + arrow callout */}
                <svg width={828} height={310} style={{ position: "absolute", inset: 0 }}>
                  <path
                    d="M 55 190 Q 260 55, 430 135 T 760 64"
                    fill="none"
                    stroke={BRAND_COLORS.accent}
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeDasharray={860}
                    strokeDashoffset={860 * (1 - curveDraw)}
                  />
                  <circle cx={430} cy={135} r={10 * splitIn} fill={BRAND_COLORS.accentSecondary} />
                  <line
                    x1={220 + curveDraw * 460}
                    y1={24}
                    x2={220 + curveDraw * 460}
                    y2={286}
                    stroke={BRAND_COLORS.ink}
                    strokeWidth={2}
                    strokeDasharray="6 6"
                  />
                </svg>
              </div>
            </TactileCard>
          </div>
        </ForestGrainGround>
      </div>

      {/* Bottom 50%: Talking Head Take */}
      <div style={{ position: "absolute", left: 0, top: 960, width: 1080, height: 960, overflow: "hidden" }}>
        <SpeakerPlaceholder topOffset={-240} label="BOTTOM 50% TAKE (f36–89)" />
      </div>

      <div style={{ position: "absolute", left: 0, top: 958, width: 1080, height: 4, background: BRAND_COLORS.accent }} />
      <BrandCaption y={915} words={[{ text: "cut" }, { text: "b-roll", emph: true }, { text: "on top" }]} />
    </AbsoluteFill>
  );
};

export const SplitPaneLayout: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 17, stiffness: 160 } });

  return (
    <AbsoluteFill>
      {/* Top 50%: Graphic / Screen Area (y0 - y960) */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 960, overflow: "hidden" }}>
        <ForestGrainGround showGrid>
          <div style={{ position: "absolute", left: 90, top: 300, width: 900 }}>
            <TactileCard style={{ padding: "40px 42px", transform: `scale(${0.94 + pop * 0.06})` }}>
              <EditorialEyebrow style={{ marginBottom: 14 }}>50/50 SPLIT TOP</EditorialEyebrow>
              <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 52, color: BRAND_COLORS.ink }}>
                Measured in{" "}
                <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                  frames
                </span>
              </div>
              <div style={{ marginTop: 18, fontFamily: BRAND_FONTS.body, fontSize: 30, color: BRAND_COLORS.inkMuted }}>
                Top band stays clear above y920 so captions never collide with cards.
              </div>
            </TactileCard>
          </div>
        </ForestGrainGround>
      </div>

      {/* Bottom 50%: Speaker Area (y960 - y1920) */}
      <div style={{ position: "absolute", left: 0, top: 960, width: 1080, height: 960, overflow: "hidden" }}>
        <SpeakerPlaceholder topOffset={-240} label="BOTTOM 50% TAKE" />
      </div>

      {/* Seam */}
      <div style={{ position: "absolute", left: 0, top: 958, width: 1080, height: 4, background: BRAND_COLORS.accent }} />

      {/* Hook below seam (y1000) and caption above seam (y920) */}
      <BrandCaption y={915} words={[{ text: "split" }, { text: "pane", emph: true }, { text: "rhythm" }]} />
      <BrandTextHook lines={["Hook sits under seam"]} widths={[786]} top={1000} variant="forest" />
    </AbsoluteFill>
  );
};

export const TwoThirdsPanelBrand: React.FC = () => {
  const frame = useCurrentFrame();
  const lightPhase = frame >= 45;

  const camZoom = interpolate(frame, [0, 42, 85], [0.92, 1.12, 1.12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const panX = interpolate(frame, [0, 42, 85], [0, -24, -24], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  const cursorX = interpolate(frame, [10, 45], [320, 660], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const cursorY = interpolate(frame, [10, 45], [520, 620], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const PANEL_TOP = 1165;
  const PANEL_R = 110;
  const W = 1080;
  const H = 1920;
  const panelPath = `M0 ${H} L0 ${PANEL_TOP + PANEL_R} Q0 ${PANEL_TOP} ${PANEL_R} ${PANEL_TOP} L${W - PANEL_R} ${PANEL_TOP} Q${W} ${PANEL_TOP} ${W} ${PANEL_TOP + PANEL_R} L${W} ${H} Z`;

  return (
    <AbsoluteFill>
      {/* Top 2/3 Graphic / Screen Capture Stage (y0 - y1400) */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1400, overflow: "hidden" }}>
        {lightPhase ? <ParchmentPaperGround ruled={false} /> : <ForestGrainGround showGrid />}
        <div
          style={{
            position: "absolute",
            left: 80,
            top: 290,
            width: 920,
            transform: `translateX(${panX}px) scale(${camZoom})`,
            transformOrigin: "540px 580px",
          }}
        >
          <TactileCard light={lightPhase} style={{ padding: "36px 40px" }}>
            <EditorialEyebrow color={lightPhase ? BRAND_COLORS.forest : BRAND_COLORS.accent}>
              SCREEN STUDIO CAMERA
            </EditorialEyebrow>
            <div
              style={{
                marginTop: 14,
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: 44,
                color: lightPhase ? BRAND_COLORS.bg : BRAND_COLORS.ink,
              }}
            >
              Eased zoom + cursor highlight
            </div>
            <div
              style={{
                marginTop: 18,
                padding: "18px 22px",
                borderRadius: BRAND_RADII.sm,
                background: lightPhase ? "rgba(22, 58, 42, 0.08)" : BRAND_COLORS.bg,
                border: `2px solid ${BRAND_COLORS.accent}`,
                fontFamily: BRAND_FONTS.mono,
                fontSize: 26,
                color: lightPhase ? BRAND_COLORS.forest : BRAND_COLORS.accent,
              }}
            >
              PANEL_TOP = 1165 · CAPTION = 1130
            </div>
          </TactileCard>
        </div>

        {/* Highlight cursor */}
        <svg width={1080} height={1400} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <circle cx={cursorX} cy={cursorY} r={26} fill="none" stroke={BRAND_COLORS.accent} strokeWidth={4} />
          <path
            d={`M${cursorX},${cursorY} L${cursorX + 26},${cursorY + 34} L${cursorX + 10},${cursorY + 36} L${cursorX + 2},${cursorY + 52} Z`}
            fill={lightPhase ? BRAND_COLORS.bg : BRAND_COLORS.ink}
            stroke={BRAND_COLORS.accent}
            strokeWidth={2}
          />
        </svg>
      </div>

      {/* Bottom 1/3 Panel with rounded top corners */}
      <AbsoluteFill style={{ filter: "drop-shadow(0 -8px 24px rgba(0,0,0,0.34))" }}>
        <AbsoluteFill style={{ clipPath: `path('${panelPath}')` }}>
          <SpeakerPlaceholder topOffset={650} label="TWO-THIRDS PANEL" />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: PANEL_TOP,
              height: 40,
              background: "linear-gradient(180deg, rgba(211,178,119,0.28), rgba(211,178,119,0))",
            }}
          />
        </AbsoluteFill>
      </AbsoluteFill>

      {/* Adaptive caption right above panel edge (y1130) */}
      <BrandCaption
        y={1130}
        lightGround={lightPhase}
        words={lightPhase ? [{ text: "light" }, { text: "ground", emph: true }] : [{ text: "dark" }, { text: "ground", emph: true }]}
      />
    </AbsoluteFill>
  );
};

export const SparingFaceOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const visible = frame >= 18 && frame <= 72;
  const popIn = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 16, stiffness: 195 } });
  const popOut = frame > 62 ? interpolate(frame, [62, 72], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const s = popIn * popOut;

  return (
    <AbsoluteFill>
      <SpeakerPlaceholder label="FACE & EYES STAY OPEN" />
      {visible ? (
        <div
          style={{
            position: "absolute",
            left: 140,
            top: 900,
            width: 800,
            background: BRAND_COLORS.paper,
            borderRadius: BRAND_RADII.sm,
            boxShadow: BRAND_SHADOWS.card,
            padding: "32px 36px",
            transform: `translateY(${(1 - s) * 65}px) scale(${0.92 + s * 0.08})`,
            opacity: s,
          }}
        >
          <EditorialEyebrow color={BRAND_COLORS.forest} style={{ marginBottom: 10 }}>
            BRIEF PROOF RECEIPT (f18–72)
          </EditorialEyebrow>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 40,
              lineHeight: 1.25,
              color: BRAND_COLORS.bg,
            }}
          >
            Floats below eye-line for 1.8s, then exits clean — never hides expression.
          </div>
        </div>
      ) : null}
      <BrandCaption
        y={1380}
        words={
          frame >= 45
            ? [{ text: "face" }, { text: "stays", emph: true }, { text: "clear" }]
            : [{ text: "use" }, { text: "cards" }, { text: "sparingly" }]
        }
      />
    </AbsoluteFill>
  );
};

export const HairlineIrisTransition: React.FC = () => {
  const frame = useCurrentFrame();
  const wipe = interpolate(frame, [24, 62], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const irisR = interpolate(frame, [24, 62], [0, 1280], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  return (
    <AbsoluteFill>
      {/* Scene A */}
      <ForestGrainGround showGrid>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <TactileOrb label="Scene A" size={240} />
        </AbsoluteFill>
      </ForestGrainGround>

      {/* Scene B revealed through iris + brass hairline ring */}
      <AbsoluteFill style={{ clipPath: `circle(${irisR}px at 540px 960px)` }}>
        <ParchmentPaperGround ruled>
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div
              style={{
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: 78,
                color: BRAND_COLORS.bg,
              }}
            >
              Scene{" "}
              <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.forest }}>
                B
              </span>
            </div>
          </AbsoluteFill>
        </ParchmentPaperGround>
      </AbsoluteFill>

      {/* Sweeping brass hairline edge */}
      {wipe > 0 && wipe < 1 ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <circle cx={540} cy={960} r={irisR} fill="none" stroke={BRAND_COLORS.accent} strokeWidth={6} />
          <circle cx={540} cy={960} r={Math.max(0, irisR - 26)} fill="none" stroke="rgba(211,178,119,0.35)" strokeWidth={2} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
