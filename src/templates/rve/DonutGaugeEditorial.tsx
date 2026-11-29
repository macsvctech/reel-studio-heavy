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

export type DonutSegment = { label: string; value: number; color: string };

export type DonutGaugeEditorialProps = {
  eyebrow?: string;
  title?: string;
  centerTarget?: number;
  centerLabel?: string;
  segments?: DonutSegment[];
};

const DEFAULT_SEGMENTS: DonutSegment[] = [
  { label: "Watch to End", value: 42, color: BRAND_COLORS.accent },
  { label: "Rewatched Hook", value: 28, color: BRAND_COLORS.accentSecondary },
  { label: "Saved / Shared", value: 18, color: BRAND_COLORS.sage },
  { label: "Early Drop", value: 12, color: BRAND_COLORS.forest },
];

/** Restyled from RVE `donut-chart.tsx` to `brand/BRAND.md`. */
export const DonutGaugeEditorial: React.FC<DonutGaugeEditorialProps> = ({
  eyebrow = "AUDIENCE BREAKDOWN",
  title = "Where Viewers Stay Locked",
  centerTarget = 88,
  centerLabel = "Retained",
  segments = DEFAULT_SEGMENTS,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const cx = 260;
  const cy = 260;
  const radius = 178;
  const strokeWidth = 34;
  const circumference = 2 * Math.PI * radius;

  const centerValue = Math.round(
    interpolate(frame, [6, 48], [0, centerTarget], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  let cumulativeOffset = 0;

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard
          style={{
            width: 900,
            padding: "48px 46px",
            transform: `translateY(${(1 - cardIn) * 42}px)`,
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
              marginBottom: 32,
            }}
          >
            {title}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              borderRadius: BRAND_RADII.md,
              border: `1px solid ${BRAND_COLORS.rule}`,
              padding: "28px 24px 34px",
            }}
          >
            <svg width={520} height={520} viewBox="0 0 520 520">
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="rgba(122, 150, 132, 0.14)"
                strokeWidth={strokeWidth}
              />

              {segments.map((segment, i) => {
                const segLen = (segment.value / total) * circumference;
                const offset = cumulativeOffset;
                cumulativeOffset += segLen;

                const segProg = interpolate(frame, [i * 10, 22 + i * 10], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                });
                const drawn = Math.max(0, segLen * segProg - 10);

                return (
                  <circle
                    key={segment.label}
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={`${drawn} ${circumference - drawn}`}
                    strokeDashoffset={-offset}
                    transform={`rotate(-90 ${cx} ${cy})`}
                  />
                );
              })}

              <text
                x={cx}
                y={cy - 12}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={BRAND_COLORS.accent}
                fontFamily={BRAND_FONTS.heading}
                fontWeight={700}
                fontSize={92}
              >
                {centerValue}%
              </text>
              <text
                x={cx}
                y={cy + 52}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={BRAND_COLORS.sage}
                fontFamily={BRAND_FONTS.mono}
                fontSize={22}
                letterSpacing={3}
              >
                {centerLabel.toUpperCase()}
              </text>
            </svg>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "14px 28px",
                width: "100%",
                padding: "8px 24px 0",
              }}
            >
              {segments.map((seg, i) => {
                const op = interpolate(frame, [6 + i * 9, 16 + i * 9], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                });
                return (
                  <div
                    key={seg.label}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      opacity: op,
                      padding: "10px 14px",
                      borderRadius: BRAND_RADII.sm,
                      background: BRAND_COLORS.surface,
                      border: `1px solid ${BRAND_COLORS.rule}`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 14, height: 14, borderRadius: 99, background: seg.color }} />
                      <span style={{ fontFamily: BRAND_FONTS.body, fontSize: 24, color: BRAND_COLORS.ink }}>
                        {seg.label}
                      </span>
                    </div>
                    <span style={{ fontFamily: BRAND_FONTS.mono, fontSize: 22, color: BRAND_COLORS.accent }}>
                      {seg.value}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
