import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND_COLORS, BRAND_FONTS, BRAND_RADII, BRAND_SHADOWS } from "./tokens";
import { EditorialEyebrow, HairlineRule, TactileCard } from "./surfaces";

export type BarSeriesItem = { label: string; value: number; unit: string; accent?: boolean };

export const TactileBarChart: React.FC<{
  eyebrow: string;
  title: string;
  items: BarSeriesItem[];
  maxVal: number;
}> = ({ eyebrow, title, items, maxVal }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <TactileCard
        style={{
          width: 900,
          padding: "48px 46px",
          transform: `translateY(${(1 - cardIn) * 44}px)`,
        }}
      >
        <EditorialEyebrow style={{ marginBottom: 14 }}>{eyebrow}</EditorialEyebrow>
        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 48,
            lineHeight: 1.2,
            color: BRAND_COLORS.ink,
            marginBottom: 40,
          }}
        >
          {title}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          {items.map((item, idx) => {
            const p = spring({
              frame: Math.max(0, frame - (10 + idx * 10)),
              fps,
              config: { damping: 16, stiffness: 130 },
            });
            const pct = Math.min(1, (item.value / maxVal) * p);
            const shownVal = Math.round(item.value * p);
            return (
              <div key={item.label}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: BRAND_FONTS.body,
                      fontSize: 30,
                      color: item.accent ? BRAND_COLORS.ink : BRAND_COLORS.inkMuted,
                    }}
                  >
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontFamily: BRAND_FONTS.mono,
                      fontWeight: 600,
                      fontSize: 32,
                      color: item.accent ? BRAND_COLORS.accent : BRAND_COLORS.sage,
                    }}
                  >
                    {shownVal}
                    {item.unit}
                  </span>
                </div>
                <div
                  style={{
                    height: 36,
                    borderRadius: BRAND_RADII.pill,
                    background: BRAND_COLORS.bg,
                    boxShadow: BRAND_SHADOWS.deboss,
                    border: `1px solid ${BRAND_COLORS.rule}`,
                    padding: 5,
                    boxSizing: "border-box",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${Math.max(4, pct * 100)}%`,
                      borderRadius: BRAND_RADII.pill,
                      background: item.accent
                        ? `linear-gradient(90deg, ${BRAND_COLORS.brassDark}, ${BRAND_COLORS.accent})`
                        : `linear-gradient(90deg, ${BRAND_COLORS.forest}, ${BRAND_COLORS.sage})`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </TactileCard>
    </AbsoluteFill>
  );
};

export const EditorialLineChart: React.FC<{
  eyebrow: string;
  title: string;
  callout: string;
}> = ({ eyebrow, title, callout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const draw = interpolate(frame, [6, 56], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pinPop = spring({ frame: Math.max(0, frame - 42), fps, config: { damping: 13, stiffness: 200 } });

  const pts: [number, number][] = [
    [40, 310],
    [160, 290],
    [280, 260],
    [400, 210],
    [520, 155],
    [640, 92],
    [760, 52],
  ];
  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  const areaD = `${pathD} L760,340 L40,340 Z`;
  const totalLen = 840;

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <TactileCard style={{ width: 900, padding: "48px 46px" }}>
        <EditorialEyebrow style={{ marginBottom: 12 }}>{eyebrow}</EditorialEyebrow>
        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 46,
            lineHeight: 1.2,
            color: BRAND_COLORS.ink,
            marginBottom: 32,
          }}
        >
          {title}
        </div>

        <div
          style={{
            background: BRAND_COLORS.bg,
            boxShadow: BRAND_SHADOWS.deboss,
            borderRadius: BRAND_RADII.md,
            padding: "24px 20px",
            border: `1px solid ${BRAND_COLORS.rule}`,
          }}
        >
          <svg width={800} height={360} viewBox="0 0 800 360">
            <defs>
              <linearGradient id="brassArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={BRAND_COLORS.accent} stopOpacity="0.28" />
                <stop offset="100%" stopColor={BRAND_COLORS.accent} stopOpacity="0" />
              </linearGradient>
              <clipPath id="revealClip">
                <rect x={0} y={0} width={40 + 720 * draw} height={360} />
              </clipPath>
            </defs>

            {[80, 160, 240, 320].map((y) => (
              <line key={y} x1={40} y1={y} x2={760} y2={y} stroke="rgba(122,150,132,0.16)" strokeWidth={1} />
            ))}

            <path d={areaD} fill="url(#brassArea)" clipPath="url(#revealClip)" />
            <path
              d={pathD}
              fill="none"
              stroke={BRAND_COLORS.accent}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={totalLen}
              strokeDashoffset={totalLen * (1 - draw)}
            />

            <g transform={`translate(520, 155) scale(${pinPop})`}>
              <circle r={18} fill={BRAND_COLORS.accentSoft} stroke={BRAND_COLORS.accent} strokeWidth={2} />
              <circle r={8} fill={BRAND_COLORS.accent} />
            </g>
          </svg>
        </div>

        <div
          style={{
            marginTop: 28,
            borderLeft: `3px solid ${BRAND_COLORS.accent}`,
            paddingLeft: 22,
            fontFamily: BRAND_FONTS.body,
            fontSize: 30,
            color: BRAND_COLORS.inkMuted,
            opacity: pinPop,
          }}
        >
          {callout}
        </div>
      </TactileCard>
    </AbsoluteFill>
  );
};

export const ProofStatCard: React.FC<{
  eyebrow: string;
  statTarget: number;
  suffix: string;
  claim: string;
  highlightText: string;
  source: string;
}> = ({ eyebrow, statTarget, suffix, claim, highlightText, source }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 16, stiffness: 160 } });
  const countP = interpolate(frame, [4, 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ruleP = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 18, stiffness: 120 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <TactileCard
        style={{
          width: 900,
          padding: "58px 54px",
          transform: `scale(${0.92 + pop * 0.08})`,
        }}
      >
        <EditorialEyebrow style={{ marginBottom: 16 }}>{eyebrow}</EditorialEyebrow>
        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 164,
            lineHeight: 1.0,
            color: BRAND_COLORS.accent,
            marginBottom: 18,
          }}
        >
          {Math.round(statTarget * countP)}
          {suffix}
        </div>
        <HairlineRule progress={ruleP} width={780} style={{ marginBottom: 28 }} />
        <div
          style={{
            fontFamily: BRAND_FONTS.body,
            fontSize: 38,
            lineHeight: 1.48,
            color: BRAND_COLORS.ink,
            marginBottom: 30,
          }}
        >
          {claim}{" "}
          <span
            style={{
              background: "rgba(211, 178, 119, 0.22)",
              color: BRAND_COLORS.accent,
              padding: "3px 12px",
              borderRadius: 6,
              whiteSpace: "nowrap",
              display: "inline-block",
            }}
          >
            {highlightText}
          </span>
        </div>
        <div
          style={{
            display: "inline-block",
            fontFamily: BRAND_FONTS.mono,
            fontSize: 21,
            color: BRAND_COLORS.sage,
            background: BRAND_COLORS.bg,
            boxShadow: BRAND_SHADOWS.deboss,
            padding: "10px 18px",
            borderRadius: BRAND_RADII.pill,
          }}
        >
          SOURCE // {source}
        </div>
      </TactileCard>
    </AbsoluteFill>
  );
};

export const PromptMockupCard: React.FC<{
  prompt: string;
  outputTitle: string;
  outputLines: string[];
}> = ({ prompt, outputTitle, outputLines }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chars = Math.min(prompt.length, Math.floor(interpolate(frame, [4, 42], [0, prompt.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const outPop = spring({ frame: Math.max(0, frame - 46), fps, config: { damping: 15, stiffness: 180 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <TactileCard style={{ width: 900, padding: "44px 44px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
          <div style={{ width: 12, height: 12, borderRadius: 99, background: BRAND_COLORS.accent }} />
          <div style={{ width: 12, height: 12, borderRadius: 99, background: BRAND_COLORS.sage }} />
          <div style={{ width: 12, height: 12, borderRadius: 99, background: BRAND_COLORS.moss }} />
          <EditorialEyebrow style={{ marginLeft: 12, fontSize: 18 }}>WORKFLOW PROMPT</EditorialEyebrow>
        </div>

        <div
          style={{
            background: BRAND_COLORS.bg,
            boxShadow: BRAND_SHADOWS.deboss,
            borderRadius: BRAND_RADII.md,
            padding: "28px 28px",
            border: `1px solid ${BRAND_COLORS.rule}`,
            fontFamily: BRAND_FONTS.mono,
            fontSize: 28,
            lineHeight: 1.5,
            color: BRAND_COLORS.ink,
            minHeight: 132,
            marginBottom: 28,
          }}
        >
          <span style={{ color: BRAND_COLORS.accent }}>&gt; </span>
          {prompt.slice(0, chars)}
          <span style={{ opacity: frame % 16 < 8 ? 1 : 0, color: BRAND_COLORS.accent }}>_</span>
        </div>

        <div
          style={{
            background: BRAND_COLORS.surfaceElevated,
            borderRadius: BRAND_RADII.md,
            padding: "28px 30px",
            border: `1px solid ${BRAND_COLORS.ruleGold}`,
            transform: `translateY(${(1 - outPop) * 28}px) scale(${0.96 + outPop * 0.04})`,
            opacity: outPop,
          }}
        >
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 34,
              color: BRAND_COLORS.accent,
              marginBottom: 14,
            }}
          >
            {outputTitle}
          </div>
          {outputLines.map((line, i) => (
            <div
              key={i}
              style={{
                fontFamily: BRAND_FONTS.body,
                fontSize: 28,
                lineHeight: 1.45,
                color: BRAND_COLORS.ink,
              }}
            >
              • {line}
            </div>
          ))}
        </div>
      </TactileCard>
    </AbsoluteFill>
  );
};

export const ClientDmCard: React.FC<{
  clientName: string;
  incomingText: string;
  replyText: string;
  clipMeta: string;
}> = ({ clientName, incomingText, replyText, clipMeta }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 155 } });
  const msgIn = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 175 } });
  const typing = frame >= 24 && frame < 44;
  const replyIn = spring({ frame: Math.max(0, frame - 44), fps, config: { damping: 15, stiffness: 185 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <TactileCard
        style={{
          width: 900,
          padding: "42px 42px",
          transform: `translateY(${(1 - cardIn) * 40}px)`,
        }}
      >
        {/* DM Header with anonymized handle */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingBottom: 24,
            borderBottom: `1px solid ${BRAND_COLORS.rule}`,
            marginBottom: 28,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 999,
                background: BRAND_COLORS.forest,
                border: `1.5px solid ${BRAND_COLORS.ruleGold}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: BRAND_FONTS.headingItalic,
                fontStyle: "italic",
                fontSize: 26,
                color: BRAND_COLORS.accent,
              }}
            >
              C
            </div>
            <div>
              <div style={{ fontFamily: BRAND_FONTS.sans, fontWeight: 700, fontSize: 28, color: BRAND_COLORS.ink }}>
                {clientName}{" "}
                <span
                  style={{
                    fontFamily: BRAND_FONTS.mono,
                    fontSize: 20,
                    color: BRAND_COLORS.sage,
                    filter: "blur(4px)",
                    marginLeft: 6,
                  }}
                >
                  @clienthandle
                </span>
              </div>
              <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 20, color: BRAND_COLORS.sage }}>
                CLIENT DM · 2m ago
              </div>
            </div>
          </div>
          <div
            style={{
              fontFamily: BRAND_FONTS.mono,
              fontSize: 20,
              color: BRAND_COLORS.accent,
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              padding: "8px 16px",
              borderRadius: BRAND_RADII.pill,
            }}
          >
            {clipMeta}
          </div>
        </div>

        {/* Incoming Client Message */}
        <div
          style={{
            background: BRAND_COLORS.bg,
            boxShadow: BRAND_SHADOWS.deboss,
            border: `1px solid ${BRAND_COLORS.rule}`,
            borderRadius: "20px 20px 20px 6px",
            padding: "26px 30px",
            maxWidth: "88%",
            marginBottom: 24,
            transform: `translateY(${(1 - msgIn) * 24}px)`,
            opacity: msgIn,
          }}
        >
          <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 32, lineHeight: 1.42, color: BRAND_COLORS.ink }}>
            {incomingText}
          </div>
        </div>

        {/* Typing indicator or Editor reply */}
        {typing ? (
          <div
            style={{
              alignSelf: "flex-end",
              marginLeft: "auto",
              display: "inline-flex",
              gap: 10,
              background: BRAND_COLORS.surfaceElevated,
              padding: "18px 26px",
              borderRadius: "20px 20px 6px 20px",
              border: `1px solid ${BRAND_COLORS.ruleGold}`,
            }}
          >
            {[0, 1, 2].map((dot) => (
              <div
                key={dot}
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 99,
                  background: BRAND_COLORS.accent,
                  opacity: 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.35 - dot * 0.9)),
                }}
              />
            ))}
          </div>
        ) : frame >= 44 ? (
          <div
            style={{
              marginLeft: "auto",
              background: `linear-gradient(180deg, #e5c98e, ${BRAND_COLORS.accent})`,
              borderRadius: "20px 20px 6px 20px",
              padding: "26px 30px",
              maxWidth: "86%",
              boxShadow: BRAND_SHADOWS.card,
              transform: `translateY(${(1 - replyIn) * 26}px) scale(${0.95 + replyIn * 0.05})`,
              opacity: replyIn,
            }}
          >
            <div style={{ fontFamily: BRAND_FONTS.sans, fontWeight: 700, fontSize: 30, lineHeight: 1.38, color: BRAND_COLORS.bg }}>
              {replyText}
            </div>
          </div>
        ) : null}
      </TactileCard>
    </AbsoluteFill>
  );
};
