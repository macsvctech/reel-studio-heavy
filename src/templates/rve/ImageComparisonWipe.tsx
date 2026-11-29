import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  EditorialEyebrow,
  ForestGrainGround,
  ParchmentPaperGround,
  TactileCard,
} from "../../shared/brand";

export type ImageComparisonWipeProps = {
  eyebrow?: string;
  title?: string;
  beforeLabel?: string;
  beforeNote?: string;
  afterLabel?: string;
  afterNote?: string;
};

/** Restyled from RVE `image-comparison-slider.tsx` to `brand/BRAND.md`. */
export const ImageComparisonWipe: React.FC<ImageComparisonWipeProps> = ({
  eyebrow = "BEFORE / AFTER GRADE",
  title = "Raw Log vs Branded Master",
  beforeLabel = "RAW TAKE",
  beforeNote = "Unmeasured cuts · Flat gain · Generic captions",
  afterLabel = "MASTER REEL",
  afterNote = "Word-anchored beats · Brass emphasis · Verified -16 dB bed",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const dividerPct = interpolate(frame, [10, 74], [14, 88], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard
          style={{
            width: 900,
            padding: "42px 42px",
            transform: `translateY(${(1 - cardIn) * 36}px)`,
          }}
        >
          <EditorialEyebrow style={{ marginBottom: 10 }}>{eyebrow}</EditorialEyebrow>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 44,
              color: BRAND_COLORS.ink,
              marginBottom: 28,
            }}
          >
            {title}
          </div>

          <div
            style={{
              position: "relative",
              width: "100%",
              height: 680,
              borderRadius: BRAND_RADII.md,
              overflow: "hidden",
              border: `1.5px solid ${BRAND_COLORS.ruleGold}`,
              boxShadow: BRAND_SHADOWS.deboss,
            }}
          >
            {/* After layer (Warm Parchment Editorial Master) */}
            <AbsoluteFill>
              <ParchmentPaperGround ruled>
                <div style={{ position: "absolute", right: 34, top: 30, textAlign: "right" }}>
                  <EditorialEyebrow color={BRAND_COLORS.forest}>{afterLabel}</EditorialEyebrow>
                </div>
                <div
                  style={{
                    position: "absolute",
                    left: 54,
                    right: 54,
                    bottom: 44,
                    borderRadius: BRAND_RADII.md,
                    background: "rgba(22, 58, 42, 0.09)",
                    border: `2px solid ${BRAND_COLORS.forest}`,
                    padding: "28px 32px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: BRAND_FONTS.heading,
                      fontWeight: 700,
                      fontSize: 44,
                      color: BRAND_COLORS.bg,
                      marginBottom: 8,
                    }}
                  >
                    Locked Brand Grade
                  </div>
                  <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 25, color: BRAND_COLORS.forest }}>
                    {afterNote}
                  </div>
                </div>
              </ParchmentPaperGround>
            </AbsoluteFill>

            {/* Before layer (clipped on left) */}
            <AbsoluteFill
              style={{
                clipPath: `inset(0 ${100 - dividerPct}% 0 0)`,
                background: `linear-gradient(160deg, #1b221e, ${BRAND_COLORS.bg})`,
              }}
            >
              <div style={{ position: "absolute", left: 34, top: 30, textAlign: "left" }}>
                <EditorialEyebrow color={BRAND_COLORS.sage}>{beforeLabel}</EditorialEyebrow>
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 54,
                  right: 54,
                  top: 96,
                  borderRadius: BRAND_RADII.md,
                  background: "rgba(255, 255, 255, 0.04)",
                  border: `2px dashed ${BRAND_COLORS.sage}`,
                  padding: "28px 32px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontFamily: BRAND_FONTS.heading,
                    fontWeight: 700,
                    fontSize: 44,
                    color: BRAND_COLORS.inkMuted,
                    marginBottom: 8,
                  }}
                >
                  Raw Uncut Take
                </div>
                <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 25, color: BRAND_COLORS.sage }}>
                  {beforeNote}
                </div>
              </div>
            </AbsoluteFill>

            {/* Sliding brass handle */}
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${dividerPct}%`,
                width: 4,
                background: BRAND_COLORS.accent,
                transform: "translateX(-2px)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: 52,
                  height: 52,
                  borderRadius: 999,
                  background: BRAND_COLORS.bg,
                  border: `3px solid ${BRAND_COLORS.accent}`,
                  boxShadow: BRAND_SHADOWS.card,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: BRAND_FONTS.mono,
                  fontSize: 20,
                  color: BRAND_COLORS.accent,
                }}
              >
                ↔
              </div>
            </div>
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
