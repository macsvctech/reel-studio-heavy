import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND_COLORS, BRAND_FONTS, BRAND_RADII, BRAND_SHADOWS } from "./tokens";

export const FilmGrainOverlay: React.FC<{ opacity?: number; dark?: boolean }> = ({
  opacity = 0.065,
  dark = true,
}) => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 3) % 12;
  const shiftX = (seed * 37) % 140;
  const shiftY = (seed * 53) % 140;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity, mixBlendMode: dark ? "screen" : "multiply" }}>
      <svg width="1080" height="1920" style={{ width: "100%", height: "100%" }}>
        <filter id={`brand-grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" seed={seed + 1} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect
          x={-shiftX}
          y={-shiftY}
          width={1280}
          height={2120}
          filter={`url(#brand-grain-${seed})`}
        />
      </svg>
    </AbsoluteFill>
  );
};

export const ForestGrainGround: React.FC<{
  showGrid?: boolean;
  gridOpacity?: number;
  children?: React.ReactNode;
}> = ({ showGrid = true, gridOpacity = 0.08, children }) => {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 90], [0, 36]);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${BRAND_COLORS.bg} 0%, ${BRAND_COLORS.bgSoft} 54%, #0b1912 100%)`,
      }}
    >
      {showGrid ? (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: gridOpacity, pointerEvents: "none" }}
        >
          {Array.from({ length: 12 }).map((_, i) => {
            const x = i * 90 + 45;
            return (
              <line
                key={`vx-${i}`}
                x1={x}
                y1={0}
                x2={x}
                y2={1920}
                stroke={BRAND_COLORS.sage}
                strokeWidth={1}
              />
            );
          })}
          {Array.from({ length: 22 }).map((_, i) => {
            const y = i * 96 + (drift % 96);
            return (
              <line
                key={`hy-${i}`}
                x1={0}
                y1={y}
                x2={1080}
                y2={y}
                stroke={BRAND_COLORS.sage}
                strokeWidth={1}
              />
            );
          })}
        </svg>
      ) : null}
      <FilmGrainOverlay opacity={0.07} dark />
      {children}
    </AbsoluteFill>
  );
};

export const ParchmentPaperGround: React.FC<{
  ruled?: boolean;
  children?: React.ReactNode;
}> = ({ ruled = true, children }) => {
  const frame = useCurrentFrame();
  const ruleReveal = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${BRAND_COLORS.paper} 0%, ${BRAND_COLORS.paperAlt} 100%)`,
      }}
    >
      {ruled ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <rect
            x={54}
            y={54}
            width={972}
            height={1812}
            rx={24}
            fill="none"
            stroke="rgba(22, 58, 42, 0.14)"
            strokeWidth={1.5}
          />
          <line
            x1={90}
            y1={285}
            x2={90 + 900 * ruleReveal}
            y2={285}
            stroke="rgba(154, 119, 60, 0.35)"
            strokeWidth={1.5}
          />
          <line
            x1={90}
            y1={1635}
            x2={90 + 900 * ruleReveal}
            y2={1635}
            stroke="rgba(154, 119, 60, 0.35)"
            strokeWidth={1.5}
          />
          {Array.from({ length: 16 }).map((_, i) => (
            <line
              key={i}
              x1={90}
              y1={360 + i * 78}
              x2={990}
              y2={360 + i * 78}
              stroke="rgba(22, 58, 42, 0.065)"
              strokeWidth={1}
            />
          ))}
        </svg>
      ) : null}
      <FilmGrainOverlay opacity={0.055} dark={false} />
      {children}
    </AbsoluteFill>
  );
};

export const EmbossedStage: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const settle = spring({ frame, fps, config: { damping: 20, stiffness: 130 } });
  const sheenX = interpolate(frame, [8, 72], [-420, 1280], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <ForestGrainGround showGrid={false}>
      <div
        style={{
          position: "absolute",
          left: 56,
          top: 230,
          width: 968,
          height: 1460,
          borderRadius: 36,
          background: BRAND_COLORS.bgSoft,
          boxShadow: BRAND_SHADOWS.deboss,
          border: `1px solid ${BRAND_COLORS.rule}`,
          overflow: "hidden",
          transform: `scale(${0.97 + settle * 0.03})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 34,
            borderRadius: 28,
            background: BRAND_COLORS.surface,
            boxShadow: BRAND_SHADOWS.emboss,
            border: "1px solid rgba(211, 178, 119, 0.14)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: sheenX,
              width: 260,
              background: "linear-gradient(90deg, transparent, rgba(211, 178, 119, 0.08), transparent)",
              transform: "skewX(-18deg)",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>
      {children}
    </ForestGrainGround>
  );
};

export const TactileCard: React.FC<{
  style?: React.CSSProperties;
  debossed?: boolean;
  light?: boolean;
  children: React.ReactNode;
}> = ({ style, debossed = false, light = false, children }) => {
  const bg = light ? BRAND_COLORS.paper : debossed ? BRAND_COLORS.bg : BRAND_COLORS.surface;
  const shadow = light
    ? BRAND_SHADOWS.paperCard
    : debossed
      ? BRAND_SHADOWS.deboss
      : BRAND_SHADOWS.emboss;
  const border = light
    ? "1px solid rgba(22, 58, 42, 0.16)"
    : "1px solid rgba(122, 150, 132, 0.18)";

  return (
    <div
      style={{
        background: bg,
        boxShadow: shadow,
        border,
        borderRadius: BRAND_RADII.lg,
        padding: 36,
        boxSizing: "border-box",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const EditorialEyebrow: React.FC<{
  children: React.ReactNode;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, color = BRAND_COLORS.accentSecondary, style }) => (
  <div
    style={{
      fontFamily: BRAND_FONTS.sans,
      fontWeight: 600,
      fontSize: 22,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
      color,
      ...style,
    }}
  >
    {children}
  </div>
);

export const HairlineRule: React.FC<{
  progress?: number;
  width?: number;
  darkInk?: boolean;
  style?: React.CSSProperties;
}> = ({ progress = 1, width = 760, darkInk = false, style }) => {
  const color = darkInk ? "rgba(22, 58, 42, 0.45)" : "rgba(211, 178, 119, 0.55)";
  return (
    <div
      style={{
        width: width * Math.max(0, Math.min(1, progress)),
        height: 2,
        background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
        ...style,
      }}
    />
  );
};

export const TactileOrb: React.FC<{
  label: string;
  size?: number;
  scale?: number;
  style?: React.CSSProperties;
}> = ({ label, size = 156, scale = 1, style }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: BRAND_RADII.pill,
      background: BRAND_COLORS.surface,
      boxShadow: BRAND_SHADOWS.emboss,
      border: `1.5px solid ${BRAND_COLORS.ruleGold}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      color: BRAND_COLORS.accent,
      fontFamily: BRAND_FONTS.headingItalic,
      fontStyle: "italic",
      fontSize: Math.round(size * 0.21),
      lineHeight: 1.15,
      transform: `scale(${scale})`,
      ...style,
    }}
  >
    {label}
  </div>
);

/**
 * Default preview/outreach watermark for anshuman3kdka.in.
 * Kept on by default for all edits/previews; disable only when rendering final clean output.
 */
export const BrandWatermark: React.FC<{
  enabled?: boolean;
  label?: string;
}> = ({ enabled = true, label = "anshuman3kdka.in" }) => {
  if (!enabled) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 999 }}>
      {/* Top-right IG-safe corner pill */}
      <div
        style={{
          position: "absolute",
          top: 298,
          right: 86,
          padding: "8px 18px",
          borderRadius: BRAND_RADII.pill,
          background: "rgba(13, 31, 23, 0.62)",
          border: "1px solid rgba(211, 178, 119, 0.48)",
          fontFamily: BRAND_FONTS.mono,
          fontWeight: 600,
          fontSize: 20,
          letterSpacing: "0.06em",
          color: BRAND_COLORS.paper,
          opacity: 0.78,
        }}
      >
        {label}
      </div>

      {/* Subtle un-croppable center-band mark */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 840,
          display: "flex",
          justifyContent: "center",
          transform: "rotate(-16deg)",
          fontFamily: BRAND_FONTS.mono,
          fontWeight: 600,
          fontSize: 42,
          letterSpacing: "0.14em",
          color: BRAND_COLORS.paper,
          opacity: 0.22,
          textShadow: "0 2px 12px rgba(0, 0, 0, 0.55)",
          userSelect: "none",
        }}
      >
        {label}
      </div>
    </AbsoluteFill>
  );
};
