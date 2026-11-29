import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND_COLORS, BRAND_FONTS, BRAND_RADII, BRAND_SHADOWS } from "./tokens";
import { EditorialEyebrow, HairlineRule, TactileCard, TactileOrb } from "./surfaces";

export type CaptionWord = { text: string; emph?: boolean };

/**
 * Brand caption component:
 * - Follows TikTok SVG paintOrder="stroke" readability rules
 * - Optional italic Libre Baskerville emphasis word in warm brass (#d3b277)
 * - Automatic dark/light ground inversion via `lightGround`
 */
export const BrandCaption: React.FC<{
  words: CaptionWord[];
  y: number;
  lightGround?: boolean;
  size?: number;
  width?: number;
  height?: number;
  topLabel?: string;
}> = ({ words, y, lightGround = false, size = 78, width = 1080, height = 1920, topLabel }) => {
  const fill = lightGround ? BRAND_COLORS.bg : BRAND_COLORS.ink;
  const stroke = lightGround ? BRAND_COLORS.paper : "#000000";
  const emphColor = lightGround ? BRAND_COLORS.forest : BRAND_COLORS.accent;

  return (
    <svg
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {topLabel ? (
        <text
          x={width / 2}
          y={y - Math.round(size * 1.15)}
          textAnchor="middle"
          fontFamily={BRAND_FONTS.headingItalic}
          fontStyle="italic"
          fontWeight={700}
          fontSize={Math.round(size * 0.64)}
          letterSpacing={1}
          fill={emphColor}
          stroke={stroke}
          strokeWidth={Math.round(size * 0.085)}
          strokeLinejoin="round"
          style={{ paintOrder: "stroke" }}
        >
          {topLabel}
        </text>
      ) : null}
      <text x={width / 2} y={y} textAnchor="middle" style={{ paintOrder: "stroke" }}>
        {words.map((w, i) => {
          const space = i > 0 ? " " : "";
          return w.emph ? (
            <tspan
              key={i}
              fontFamily={BRAND_FONTS.headingItalic}
              fontStyle="italic"
              fontWeight={700}
              fontSize={Math.round(size * 1.16)}
              letterSpacing={-0.5}
              fill={emphColor}
              stroke={lightGround ? BRAND_COLORS.paper : "#000000"}
              strokeWidth={lightGround ? 8 : 9}
              strokeLinejoin="round"
            >
              {space + w.text}
            </tspan>
          ) : (
            <tspan
              key={i}
              fontFamily={BRAND_FONTS.sans}
              fontWeight={800}
              fontSize={size}
              letterSpacing={-2}
              fill={fill}
              stroke={stroke}
              strokeWidth={size * (10 / 78)}
              strokeLinejoin="round"
            >
              {space + w.text}
            </tspan>
          );
        })}
      </text>
    </svg>
  );
};

export type BrandHookVariant = "parchment" | "forest" | "plain";

const HOOK_FONT_SIZE = 74;
const HOOK_LINE_H = 102;
const RADIUS = 12;

export const hookPath = (widths: number[], cx: number, top: number, lh = HOOK_LINE_H, r = RADIUS) => {
  const ws = widths.map((w, i) => {
    const near = widths.filter((v, j) => Math.abs(j - i) === 1 && Math.abs(v - w) < 4 * r);
    return Math.max(w, ...near);
  });
  const right: [number, number][] = [];
  ws.forEach((w, i) => {
    const y0 = top + i * lh;
    right.push([cx + w / 2, y0], [cx + w / 2, y0 + lh]);
  });
  const pts: [number, number][] = [];
  for (const p of right) {
    const last = pts[pts.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    pts.push(p);
  }
  const clean = pts.filter((p, i) => {
    const a = pts[i - 1];
    const b = pts[i + 1];
    return !(a && b && a[0] === p[0] && b[0] === p[0]);
  });
  const left = clean.map(([x, y]) => [2 * cx - x, y] as [number, number]).reverse();
  const poly = [...clean, ...left];
  const n = poly.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const a = poly[(i - 1 + n) % n];
    const b = poly[(i + 1) % n];
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const rr = Math.min(r, la / 2, lb / 2);
    const ix = p[0] + ((a[0] - p[0]) / la) * rr;
    const iy = p[1] + ((a[1] - p[1]) / la) * rr;
    const ox = p[0] + ((b[0] - p[0]) / lb) * rr;
    const oy = p[1] + ((b[1] - p[1]) / lb) * rr;
    d += `${i === 0 ? "M" : "L"}${ix},${iy} Q${p[0]},${p[1]} ${ox},${oy} `;
  }
  return d + "Z";
};

export const BrandTextHook: React.FC<{
  lines: string[];
  widths: number[];
  top: number;
  variant?: BrandHookVariant;
  cx?: number;
}> = ({ lines, widths, top, variant = "parchment", cx = 540 }) => {
  if (variant === "plain") {
    return (
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {lines.map((t, i) => (
          <text
            key={t}
            x={cx}
            y={top + i * HOOK_LINE_H + 76}
            textAnchor="middle"
            fontFamily={BRAND_FONTS.sans}
            fontWeight={600}
            fontSize={HOOK_FONT_SIZE}
            letterSpacing={-1}
            fill={BRAND_COLORS.ink}
            stroke="#000000"
            strokeWidth={10}
            strokeLinejoin="round"
            style={{ paintOrder: "stroke" }}
          >
            {t}
          </text>
        ))}
      </svg>
    );
  }

  const fill = variant === "parchment" ? BRAND_COLORS.paper : BRAND_COLORS.surface;
  const ink = variant === "parchment" ? BRAND_COLORS.bg : BRAND_COLORS.ink;
  const stroke = variant === "forest" ? BRAND_COLORS.accent : "rgba(13, 31, 23, 0.14)";

  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <path
          d={hookPath(widths, cx, top)}
          fill={fill}
          stroke={stroke}
          strokeWidth={variant === "forest" ? 2 : 1}
        />
      </svg>
      {lines.map((t, i) => (
        <div
          key={t}
          style={{
            position: "absolute",
            top: top + i * HOOK_LINE_H,
            left: cx - 540,
            width: 1080,
            height: HOOK_LINE_H,
            paddingTop: 6,
            boxSizing: "border-box",
            textAlign: "center",
            color: ink,
            fontFamily: BRAND_FONTS.sans,
            fontWeight: 600,
            fontSize: HOOK_FONT_SIZE,
            lineHeight: 1.15,
            letterSpacing: -1,
            whiteSpace: "nowrap",
            pointerEvents: "none",
          }}
        >
          {t}
        </div>
      ))}
    </>
  );
};

export const EditorialTitle: React.FC<{
  eyebrow: string;
  lines: { text: string; accent?: boolean }[];
  subhead?: string;
}> = ({ eyebrow, lines, subhead }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const ruleP = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 20, stiffness: 120 } });
  const subY = interpolate(
    spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 18, stiffness: 140 } }),
    [0, 1],
    [28, 0]
  );

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: "0 100px",
      }}
    >
      <div style={{ width: 880, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <EditorialEyebrow style={{ marginBottom: 26 }}>{eyebrow}</EditorialEyebrow>
        {lines.map((line, i) => {
          const p = spring({
            frame: Math.max(0, frame - i * 6),
            fps,
            config: { damping: 17, stiffness: 165 },
          });
          return (
            <div key={i} style={{ overflow: "hidden", paddingBottom: 10 }}>
              <div
                style={{
                  fontFamily: line.accent ? BRAND_FONTS.headingItalic : BRAND_FONTS.heading,
                  fontStyle: line.accent ? "italic" : "normal",
                  fontWeight: 700,
                  fontSize: 94,
                  lineHeight: 1.12,
                  color: line.accent ? BRAND_COLORS.accent : BRAND_COLORS.ink,
                  transform: `translateY(${(1 - p) * 115}px)`,
                }}
              >
                {line.text}
              </div>
            </div>
          );
        })}
        <HairlineRule progress={ruleP} width={520} style={{ marginTop: 28, marginBottom: 28 }} />
        {subhead ? (
          <div
            style={{
              fontFamily: BRAND_FONTS.body,
              fontSize: 38,
              lineHeight: 1.45,
              color: BRAND_COLORS.inkMuted,
              maxWidth: 760,
              transform: `translateY(${subY}px)`,
              opacity: interpolate(frame, [10, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            }}
          >
            {subhead}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

export const EditorialKineticTitle: React.FC<{
  eyebrow: string;
  leadLine: string;
  payoffLine: string;
  subhead: string;
}> = ({ eyebrow, leadLine, payoffLine, subhead }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const barH = spring({ frame, fps, config: { damping: 18, stiffness: 170 } });
  const line1 = spring({ frame: Math.max(0, frame - 3), fps, config: { damping: 18, stiffness: 185 } });
  const line2 = spring({ frame: Math.max(0, frame - 9), fps, config: { damping: 18, stiffness: 185 } });
  const sweep = interpolate(frame, [18, 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <div
        style={{
          width: 880,
          borderLeft: `4px solid ${BRAND_COLORS.accent}`,
          paddingLeft: 44,
          transform: `scaleY(${0.88 + barH * 0.12})`,
          transformOrigin: "left center",
        }}
      >
        <EditorialEyebrow style={{ marginBottom: 22 }}>{eyebrow}</EditorialEyebrow>

        <div style={{ overflow: "hidden", marginBottom: 8 }}>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 78,
              lineHeight: 1.15,
              color: BRAND_COLORS.ink,
              transform: `translateX(${(1 - line1) * -90}px)`,
              opacity: line1,
            }}
          >
            {leadLine}
          </div>
        </div>

        <div style={{ overflow: "hidden", marginBottom: 28, position: "relative", display: "inline-block" }}>
          <span
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 6,
              height: 18,
              background: "rgba(211, 178, 119, 0.25)",
              transformOrigin: "left center",
              transform: `scaleX(${sweep})`,
            }}
          />
          <div
            style={{
              position: "relative",
              fontFamily: BRAND_FONTS.headingItalic,
              fontStyle: "italic",
              fontWeight: 700,
              fontSize: 86,
              lineHeight: 1.15,
              color: BRAND_COLORS.accent,
              transform: `translateX(${(1 - line2) * 90}px)`,
              opacity: line2,
            }}
          >
            {payoffLine}
          </div>
        </div>

        <div
          style={{
            fontFamily: BRAND_FONTS.mono,
            fontSize: 24,
            color: BRAND_COLORS.sage,
            opacity: interpolate(frame, [14, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          {subhead}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const TimecodeTitleCard: React.FC<{
  indexLabel: string;
  title: string;
  lead: string;
  orbText?: string;
}> = ({ indexLabel, title, lead, orbText = "Note" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardRise = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const orbPop = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 13, stiffness: 200 } });

  const sec = Math.floor(frame / 30);
  const f = frame % 30;
  const tc = `00:01:${String(sec).padStart(2, "0")}:${String(f).padStart(2, "0")}`;

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
      <TactileCard
        style={{
          width: 900,
          padding: "56px 52px",
          transform: `translateY(${(1 - cardRise) * 60}px) scale(${0.95 + cardRise * 0.05})`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 34 }}>
          <EditorialEyebrow color={BRAND_COLORS.accent}>{indexLabel}</EditorialEyebrow>
          <div
            style={{
              fontFamily: BRAND_FONTS.mono,
              fontSize: 22,
              color: BRAND_COLORS.sage,
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              padding: "10px 18px",
              borderRadius: BRAND_RADII.pill,
              border: `1px solid ${BRAND_COLORS.rule}`,
            }}
          >
            {tc}
          </div>
        </div>

        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 64,
            lineHeight: 1.18,
            color: BRAND_COLORS.ink,
            marginBottom: 28,
          }}
        >
          {title}
        </div>

        <div
          style={{
            borderLeft: `3px solid ${BRAND_COLORS.accent}`,
            paddingLeft: 26,
            fontFamily: BRAND_FONTS.body,
            fontSize: 34,
            lineHeight: 1.5,
            color: BRAND_COLORS.inkMuted,
            marginBottom: 36,
          }}
        >
          {lead}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 22, color: BRAND_COLORS.sage }}>
            ANSHUMAN3KDKA.IN // FOLIO
          </div>
          <TactileOrb label={orbText} size={136} scale={orbPop} />
        </div>
      </TactileCard>
    </AbsoluteFill>
  );
};

export const PullQuotePage: React.FC<{
  lines: { text: string; highlight?: boolean; italic?: boolean }[];
  attribution: string;
}> = ({ lines, attribution }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const blockSlide = spring({ frame, fps, config: { damping: 18, stiffness: 135 } });
  const highlightSweep = interpolate(frame, [26, 48], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 100px" }}>
      <div
        style={{
          width: 880,
          borderLeft: `4px solid ${BRAND_COLORS.accent}`,
          paddingLeft: 44,
          transform: `translateY(${(1 - blockSlide) * 48}px)`,
        }}
      >
        <EditorialEyebrow style={{ marginBottom: 28 }}>SCRIPT PAGE</EditorialEyebrow>
        {lines.map((line, i) => {
          const lp = spring({
            frame: Math.max(0, frame - i * 8),
            fps,
            config: { damping: 18, stiffness: 145 },
          });
          return (
            <div
              key={i}
              style={{
                fontFamily: line.italic ? BRAND_FONTS.headingItalic : BRAND_FONTS.body,
                fontStyle: line.italic ? "italic" : "normal",
                fontWeight: line.italic ? 700 : 500,
                fontSize: line.italic ? 58 : 54,
                lineHeight: 1.38,
                color: line.italic ? BRAND_COLORS.accent : BRAND_COLORS.ink,
                marginBottom: 14,
                opacity: lp,
                transform: `translateY(${(1 - lp) * 20}px)`,
                position: "relative",
                display: "inline-block",
              }}
            >
              {line.highlight ? (
                <span
                  style={{
                    position: "absolute",
                    left: -8,
                    right: -8,
                    top: 6,
                    bottom: 6,
                    background: "rgba(211, 178, 119, 0.2)",
                    borderRadius: 6,
                    transformOrigin: "left center",
                    transform: `scaleX(${highlightSweep})`,
                    zIndex: -1,
                  }}
                />
              ) : null}
              {line.text}
            </div>
          );
        })}
        <div
          style={{
            marginTop: 34,
            fontFamily: BRAND_FONTS.mono,
            fontSize: 22,
            letterSpacing: "0.08em",
            color: BRAND_COLORS.sage,
          }}
        >
          — {attribution}
        </div>
      </div>
    </AbsoluteFill>
  );
};
