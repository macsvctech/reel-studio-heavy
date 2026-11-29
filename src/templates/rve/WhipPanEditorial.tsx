import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  EditorialEyebrow,
  ForestGrainGround,
  ParchmentPaperGround,
} from "../../shared/brand";

export type WhipPanEditorialProps = {
  panStartFrame?: number;
  panDuration?: number;
  sceneA?: React.ReactNode;
  sceneB?: React.ReactNode;
};

/** Restyled from RVE `whip-pan.tsx` to `brand/BRAND.md` (Deep Pine -> Warm Parchment). */
export const WhipPanEditorial: React.FC<WhipPanEditorialProps> = ({
  panStartFrame = 32,
  panDuration = 14,
  sceneA,
  sceneB,
}) => {
  const frame = useCurrentFrame();
  const panEnd = panStartFrame + panDuration;
  const mid = (panStartFrame + panEnd) / 2;

  const txA = interpolate(frame, [panStartFrame, panEnd], [0, -1080], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const txB = interpolate(frame, [panStartFrame, panEnd], [1080, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const stretchX = interpolate(frame, [panStartFrame, mid, panEnd], [1, 1.45, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: BRAND_COLORS.bg, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translateX(${txA}px) scaleX(${stretchX})` }}>
        {sceneA ?? (
          <ForestGrainGround showGrid>
            <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px", textAlign: "center" }}>
              <EditorialEyebrow style={{ marginBottom: 16 }}>SCENE A // DEEP PINE</EditorialEyebrow>
              <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 78, color: BRAND_COLORS.ink }}>
                Setup{" "}
                <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                  Beat
                </span>
              </div>
            </AbsoluteFill>
          </ForestGrainGround>
        )}
      </AbsoluteFill>

      <AbsoluteFill style={{ transform: `translateX(${txB}px) scaleX(${stretchX})` }}>
        {sceneB ?? (
          <ParchmentPaperGround ruled>
            <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px", textAlign: "center" }}>
              <EditorialEyebrow color={BRAND_COLORS.forest} style={{ marginBottom: 16 }}>
                SCENE B // PARCHMENT PAYOFF
              </EditorialEyebrow>
              <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 78, color: BRAND_COLORS.bg }}>
                Whip-Pan{" "}
                <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.forest }}>
                  Reveal
                </span>
              </div>
            </AbsoluteFill>
          </ParchmentPaperGround>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
