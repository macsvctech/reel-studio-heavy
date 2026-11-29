import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  EditorialEyebrow,
  ForestGrainGround,
  TactileCard,
} from "../../shared/brand";

export type ComparisonSplitChartProps = {
  eyebrow?: string;
  title?: string;
  beforeLabel?: string;
  beforeVal?: number;
  afterLabel?: string;
  afterVal?: number;
  unit?: string;
};

/** Restyled from RVE `comparison-chart.tsx` to `brand/BRAND.md`. */
export const ComparisonSplitChart: React.FC<ComparisonSplitChartProps> = ({
  eyebrow = "BEFORE VS AFTER",
  title = "Frame-Anchored Hook Retention",
  beforeLabel = "Raw Uncut",
  beforeVal = 34,
  afterLabel = "Edited in Brand",
  afterVal = 89,
  unit = "%",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const maxBarH = 380;

  const beforeNow = Math.round(
    interpolate(frame, [6, 36], [0, beforeVal], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  );
  const beforeH = interpolate(frame, [6, 36], [0, (beforeVal / 100) * maxBarH], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const afterNow = Math.round(
    interpolate(frame, [18, 52], [0, afterVal], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
  );
  const afterH = interpolate(frame, [18, 52], [0, (afterVal / 100) * maxBarH], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const dividerH = interpolate(frame, [0, 22], [0, 480], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard
          style={{
            width: 900,
            padding: "48px 46px",
            transform: `translateY(${(1 - cardIn) * 40}px)`,
          }}
        >
          <EditorialEyebrow style={{ marginBottom: 12 }}>{eyebrow}</EditorialEyebrow>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 48,
              lineHeight: 1.2,
              color: BRAND_COLORS.ink,
              marginBottom: 34,
            }}
          >
            {title}
          </div>

          <div
            style={{
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              borderRadius: BRAND_RADII.md,
              border: `1px solid ${BRAND_COLORS.rule}`,
              padding: "44px 36px 38px",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-around",
              height: 580,
              boxSizing: "border-box",
            }}
          >
            {/* Before column */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
              <div
                style={{
                  fontFamily: BRAND_FONTS.mono,
                  fontWeight: 600,
                  fontSize: 56,
                  color: BRAND_COLORS.sage,
                  marginBottom: 18,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {beforeNow}
                {unit}
              </div>
              <div
                style={{
                  width: 170,
                  height: beforeH,
                  borderRadius: "16px 16px 6px 6px",
                  background: `linear-gradient(180deg, ${BRAND_COLORS.sage}, ${BRAND_COLORS.forest})`,
                  border: `1px solid ${BRAND_COLORS.rule}`,
                }}
              />
              <div
                style={{
                  fontFamily: BRAND_FONTS.body,
                  fontSize: 28,
                  color: BRAND_COLORS.inkMuted,
                  marginTop: 20,
                }}
              >
                {beforeLabel}
              </div>
            </div>

            {/* Brass divider */}
            <div
              style={{
                width: 2,
                height: dividerH,
                background: `linear-gradient(180deg, transparent, ${BRAND_COLORS.accent}, transparent)`,
                alignSelf: "center",
              }}
            />

            {/* After column */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
              <div
                style={{
                  fontFamily: BRAND_FONTS.heading,
                  fontWeight: 700,
                  fontSize: 64,
                  color: BRAND_COLORS.accent,
                  marginBottom: 18,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {afterNow}
                {unit}
              </div>
              <div
                style={{
                  width: 170,
                  height: afterH,
                  borderRadius: "16px 16px 6px 6px",
                  background: `linear-gradient(180deg, #e5c98e, ${BRAND_COLORS.accent}, ${BRAND_COLORS.brassDark})`,
                  boxShadow: "0 12px 28px rgba(211, 178, 119, 0.25)",
                }}
              />
              <div
                style={{
                  fontFamily: BRAND_FONTS.body,
                  fontWeight: 600,
                  fontSize: 28,
                  color: BRAND_COLORS.ink,
                  marginTop: 20,
                }}
              >
                {afterLabel}
              </div>
            </div>
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
