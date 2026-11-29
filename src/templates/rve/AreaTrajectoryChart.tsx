import React, { useId } from "react";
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

export type AreaPoint = { label: string; y: number };

export type AreaTrajectoryChartProps = {
  eyebrow?: string;
  title?: string;
  caption?: string;
  points?: AreaPoint[];
};

const DEFAULT_POINTS: AreaPoint[] = [
  { label: "0s", y: 24 },
  { label: "5s", y: 42 },
  { label: "10s", y: 38 },
  { label: "15s", y: 63 },
  { label: "20s", y: 58 },
  { label: "25s", y: 78 },
  { label: "30s", y: 92 },
];

/** Restyled from RVE `area-chart.tsx` to `brand/BRAND.md`. */
export const AreaTrajectoryChart: React.FC<AreaTrajectoryChartProps> = ({
  eyebrow = "GROWTH TRAJECTORY",
  title = "Completion Rate After Cut-Tightening",
  caption = "Measured across 7 consecutive reels without changing camera gear.",
  points = DEFAULT_POINTS,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const chartW = 796;
  const chartH = 420;
  const padX = 56;
  const padY = 52;

  const xScale = (idx: number) => (idx / (points.length - 1)) * (chartW - padX * 2) + padX;
  const yScale = (val: number) => chartH - padY - (val / 100) * (chartH - padY * 2);

  const linePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${xScale(i)} ${yScale(pt.y)}`)
    .join(" ");
  const areaPath = `${linePath} L ${xScale(points.length - 1)} ${chartH - padY} L ${xScale(0)} ${chartH - padY} Z`;

  const clipWidth = interpolate(frame, [6, 54], [0, chartW - padX * 2], {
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
              fontSize: 46,
              lineHeight: 1.2,
              color: BRAND_COLORS.ink,
              marginBottom: 30,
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
              padding: "20px 10px",
            }}
          >
            <svg width={chartW} height={chartH}>
              <defs>
                <linearGradient id={`area-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BRAND_COLORS.accent} stopOpacity="0.42" />
                  <stop offset="100%" stopColor={BRAND_COLORS.accent} stopOpacity="0" />
                </linearGradient>
                <clipPath id={`area-clip-${uid}`}>
                  <rect x={padX} y={0} width={clipWidth} height={chartH} />
                </clipPath>
              </defs>

              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line
                    x1={padX}
                    y1={yScale(v)}
                    x2={chartW - padX}
                    y2={yScale(v)}
                    stroke="rgba(122, 150, 132, 0.16)"
                    strokeWidth={1}
                  />
                  <text
                    x={padX - 14}
                    y={yScale(v) + 6}
                    textAnchor="end"
                    fill={BRAND_COLORS.sage}
                    fontFamily={BRAND_FONTS.mono}
                    fontSize={16}
                  >
                    {v}
                  </text>
                </g>
              ))}

              {points.map((pt, i) => (
                <text
                  key={pt.label}
                  x={xScale(i)}
                  y={chartH - padY + 32}
                  textAnchor="middle"
                  fill={BRAND_COLORS.inkMuted}
                  fontFamily={BRAND_FONTS.mono}
                  fontSize={18}
                >
                  {pt.label}
                </text>
              ))}

              <path d={areaPath} fill={`url(#area-grad-${uid})`} clipPath={`url(#area-clip-${uid})`} />
              <path
                d={linePath}
                fill="none"
                stroke={BRAND_COLORS.accent}
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                clipPath={`url(#area-clip-${uid})`}
              />

              {points.map((pt, i) => {
                const p = spring({
                  frame: Math.max(0, frame - (8 + i * 7)),
                  fps,
                  config: { damping: 14, stiffness: 180 },
                });
                return (
                  <circle
                    key={`pt-${i}`}
                    cx={xScale(i)}
                    cy={yScale(pt.y)}
                    r={7 * p}
                    fill={BRAND_COLORS.paper}
                    stroke={BRAND_COLORS.accent}
                    strokeWidth={3}
                    opacity={p}
                  />
                );
              })}
            </svg>
          </div>

          <div
            style={{
              marginTop: 26,
              borderLeft: `3px solid ${BRAND_COLORS.accent}`,
              paddingLeft: 20,
              fontFamily: BRAND_FONTS.body,
              fontSize: 28,
              color: BRAND_COLORS.inkMuted,
            }}
          >
            {caption}
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
