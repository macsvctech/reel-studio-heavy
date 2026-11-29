import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  EditorialEyebrow,
  ForestGrainGround,
  HairlineRule,
  TactileCard,
} from "../../shared/brand";

export type StatCounterEditorialProps = {
  eyebrow?: string;
  target?: number;
  suffix?: string;
  label?: string;
  delta?: string;
  period?: string;
};

/** Restyled from RVE `stat-counter.tsx` to `brand/BRAND.md`. */
export const StatCounterEditorial: React.FC<StatCounterEditorialProps> = ({
  eyebrow = "METRIC COUNTER",
  target = 12470,
  suffix = "",
  label = "3-Second Hook Retention Plays",
  delta = "+24.8%",
  period = "Last 28 Days · Verified",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scaleSpring = spring({ frame, fps, config: { damping: 16, stiffness: 150 } });
  const count = Math.round(
    interpolate(frame, [4, 48], [0, target], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const subOpacity = interpolate(frame, [32, 46], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ruleP = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 18, stiffness: 130 } });

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard
          style={{
            width: 900,
            padding: "64px 56px",
            textAlign: "center",
            transform: `scale(${0.92 + scaleSpring * 0.08})`,
          }}
        >
          <EditorialEyebrow style={{ marginBottom: 22 }}>{eyebrow}</EditorialEyebrow>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 132,
              lineHeight: 1.02,
              letterSpacing: -2,
              color: BRAND_COLORS.accent,
              fontVariantNumeric: "tabular-nums",
              marginBottom: 24,
            }}
          >
            {count.toLocaleString()}
            {suffix}
          </div>
          <HairlineRule progress={ruleP} width={640} style={{ margin: "0 auto 28px" }} />
          <div
            style={{
              fontFamily: BRAND_FONTS.body,
              fontSize: 38,
              lineHeight: 1.35,
              color: BRAND_COLORS.ink,
              marginBottom: 34,
            }}
          >
            {label}
          </div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 18,
              opacity: subOpacity,
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              padding: "12px 24px",
              borderRadius: BRAND_RADII.pill,
              border: `1px solid ${BRAND_COLORS.rule}`,
            }}
          >
            <span
              style={{
                fontFamily: BRAND_FONTS.mono,
                fontWeight: 600,
                fontSize: 24,
                color: BRAND_COLORS.accentSecondary,
              }}
            >
              {delta}
            </span>
            <span style={{ color: BRAND_COLORS.sage, fontSize: 22 }}>·</span>
            <span
              style={{
                fontFamily: BRAND_FONTS.mono,
                fontSize: 22,
                color: BRAND_COLORS.sage,
              }}
            >
              {period}
            </span>
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
