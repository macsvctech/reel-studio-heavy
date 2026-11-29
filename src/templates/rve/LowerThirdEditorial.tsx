import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  EditorialEyebrow,
  ForestGrainGround,
} from "../../shared/brand";

export type LowerThirdEditorialProps = {
  eyebrow?: string;
  name?: string;
  role?: string;
  top?: number;
  transparentGround?: boolean;
};

/** Restyled from RVE `lower-third.tsx` to `brand/BRAND.md`, placed inside the IG 4:5 safe band. */
export const LowerThirdEditorial: React.FC<LowerThirdEditorialProps> = ({
  eyebrow = "GUEST / CREATOR",
  name = "Anshuman",
  role = "Creative Technologist · anshuman3kdka.in",
  top = 1360,
  transparentGround = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const barIn = spring({ frame, fps, config: { damping: 16, stiffness: 175 } });
  const ruleW = interpolate(frame, [4, 24], [0, 260], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const textOp = interpolate(frame, [10, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const content = (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 90,
          top,
          maxWidth: 860,
        }}
      >
        <div
          style={{
            width: ruleW,
            height: 3,
            background: BRAND_COLORS.accent,
            borderRadius: 2,
            marginBottom: 12,
          }}
        />
        <div
          style={{
            display: "flex",
            background: "rgba(26, 42, 34, 0.94)",
            border: `1px solid ${BRAND_COLORS.ruleGold}`,
            borderLeft: `6px solid ${BRAND_COLORS.accent}`,
            borderRadius: `4px ${BRAND_RADII.md}px ${BRAND_RADII.md}px 4px`,
            boxShadow: BRAND_SHADOWS.card,
            padding: "24px 34px",
            transform: `translateX(${(1 - barIn) * -90}px)`,
            opacity: barIn,
          }}
        >
          <div style={{ opacity: textOp }}>
            <EditorialEyebrow style={{ fontSize: 18, marginBottom: 6 }}>{eyebrow}</EditorialEyebrow>
            <div
              style={{
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: 44,
                lineHeight: 1.15,
                color: BRAND_COLORS.ink,
              }}
            >
              {name}
            </div>
            <div
              style={{
                fontFamily: BRAND_FONTS.mono,
                fontSize: 22,
                color: BRAND_COLORS.sage,
                marginTop: 8,
              }}
            >
              {role}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );

  if (transparentGround) return content;

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: 180 }}>
        <div
          style={{
            width: 340,
            height: 340,
            borderRadius: 999,
            background: BRAND_COLORS.surface,
            border: `1.5px solid ${BRAND_COLORS.ruleGold}`,
            boxShadow: BRAND_SHADOWS.emboss,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: BRAND_FONTS.mono,
            fontSize: 22,
            color: BRAND_COLORS.sage,
          }}
        >
          SUBJECT SAFE ZONE
        </div>
      </AbsoluteFill>
      {content}
    </ForestGrainGround>
  );
};
