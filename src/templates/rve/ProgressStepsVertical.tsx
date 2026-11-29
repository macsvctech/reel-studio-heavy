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

export type StepItem = { title: string; detail: string };

export type ProgressStepsVerticalProps = {
  eyebrow?: string;
  title?: string;
  steps?: StepItem[];
};

const DEFAULT_STEPS: StepItem[] = [
  { title: "Ingest & Measure", detail: "H.264 30fps + word transcript + cut map" },
  { title: "Brand Frame Plan", detail: "Anchor graphics to exact spoken words" },
  { title: "Storyboard Review", detail: "Keep / Maybe / Drop per beat in browser" },
  { title: "Verify & Ship", detail: "Check framing, voice gain 1.0x & render MP4" },
];

/** Restyled from RVE `progress-steps.tsx` to `brand/BRAND.md` (vertical 9:16 layout). */
export const ProgressStepsVertical: React.FC<ProgressStepsVerticalProps> = ({
  eyebrow = "SEQUENTIAL WORKFLOW",
  title = "Four-Step Reel Pipeline",
  steps = DEFAULT_STEPS,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const framesPerStep = 18;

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

          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {steps.map((step, i) => {
              const start = 4 + i * framesPerStep;
              const fillP = interpolate(frame, [start, start + 11], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              const pop = spring({
                frame: Math.max(0, frame - start),
                fps,
                config: { damping: 13, stiffness: 190 },
              });
              const lineP =
                i < steps.length - 1
                  ? interpolate(frame, [start + 8, start + framesPerStep], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    })
                  : 0;

              return (
                <div key={step.title} style={{ display: "flex", gap: 24, alignItems: "stretch" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 64 }}>
                    <div
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 999,
                        background:
                          fillP > 0.15
                            ? `linear-gradient(180deg, #e5c98e, ${BRAND_COLORS.accent})`
                            : BRAND_COLORS.bg,
                        border: `2px solid ${fillP > 0.15 ? BRAND_COLORS.accent : BRAND_COLORS.rule}`,
                        boxShadow: fillP > 0.15 ? BRAND_SHADOWS.card : BRAND_SHADOWS.deboss,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: BRAND_FONTS.mono,
                        fontWeight: 700,
                        fontSize: 26,
                        color: fillP > 0.15 ? BRAND_COLORS.bg : BRAND_COLORS.sage,
                        transform: `scale(${0.86 + pop * 0.14})`,
                        flexShrink: 0,
                      }}
                    >
                      0{i + 1}
                    </div>
                    {i < steps.length - 1 ? (
                      <div
                        style={{
                          width: 3,
                          height: 44,
                          background: BRAND_COLORS.bg,
                          margin: "6px 0",
                          position: "relative",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: "100%",
                            height: `${lineP * 100}%`,
                            background: BRAND_COLORS.accent,
                          }}
                        />
                      </div>
                    ) : null}
                  </div>

                  <div
                    style={{
                      flex: 1,
                      background: BRAND_COLORS.bg,
                      boxShadow: BRAND_SHADOWS.deboss,
                      borderRadius: BRAND_RADII.md,
                      border: `1px solid ${fillP > 0.2 ? BRAND_COLORS.ruleGold : BRAND_COLORS.rule}`,
                      padding: "16px 22px",
                      marginBottom: i < steps.length - 1 ? 16 : 0,
                      opacity: 0.35 + fillP * 0.65,
                      transform: `translateX(${(1 - pop) * 20}px)`,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: BRAND_FONTS.heading,
                        fontWeight: 700,
                        fontSize: 30,
                        color: BRAND_COLORS.ink,
                        marginBottom: 4,
                      }}
                    >
                      {step.title}
                    </div>
                    <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 24, color: BRAND_COLORS.inkMuted }}>
                      {step.detail}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
