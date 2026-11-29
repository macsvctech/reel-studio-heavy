import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  EditorialEyebrow,
  ForestGrainGround,
} from "../../shared/brand";

export type FolioCardItem = {
  eyebrow: string;
  title: string;
  metric: string;
  rotation: number;
  xOffset: number;
  yOffset: number;
  delay: number;
  accent?: boolean;
};

export type PhotoStackEditorialProps = {
  heading?: string;
  cards?: FolioCardItem[];
};

const DEFAULT_CARDS: FolioCardItem[] = [
  {
    eyebrow: "REEL 01 · HOOK",
    title: "Why Slow Edits Lose Viewers",
    metric: "142K views",
    rotation: -6,
    xOffset: -195,
    yOffset: 24,
    delay: 0,
  },
  {
    eyebrow: "REEL 02 · CASE STUDY",
    title: "Client Brand Kit in 3 Rounds",
    metric: "68% hold",
    rotation: 5,
    xOffset: 195,
    yOffset: 10,
    delay: 14,
  },
  {
    eyebrow: "REEL 03 · FEATURED",
    title: "Frame-Exact AI Workflow",
    metric: "310K views",
    rotation: -1,
    xOffset: 0,
    yOffset: -36,
    delay: 28,
    accent: true,
  },
];

/** Restyled from RVE `photo-stack.tsx` to `brand/BRAND.md` within IG 4:5 safe band. */
export const PhotoStackEditorial: React.FC<PhotoStackEditorialProps> = ({
  heading = "PROOF STACK // RECENT REELS",
  cards = DEFAULT_CARDS,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 320 }}>
        <EditorialEyebrow style={{ marginBottom: 40 }}>{heading}</EditorialEyebrow>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 60 }}>
        {cards.map((card) => {
          const pop = spring({
            frame: Math.max(0, frame - card.delay),
            fps,
            config: { damping: 14, stiffness: 165 },
          });
          return (
            <div
              key={card.eyebrow}
              style={{
                position: "absolute",
                width: 430,
                height: 540,
                borderRadius: BRAND_RADII.md,
                background: card.accent ? BRAND_COLORS.paper : BRAND_COLORS.surface,
                border: `2px solid ${card.accent ? BRAND_COLORS.accent : BRAND_COLORS.ruleGold}`,
                boxShadow: BRAND_SHADOWS.card,
                padding: "36px 32px",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                transform: `translate(${card.xOffset}px, ${card.yOffset + (1 - pop) * 70}px) rotate(${card.rotation}deg) scale(${0.84 + pop * 0.16})`,
                opacity: pop,
              }}
            >
              <div>
                <EditorialEyebrow
                  color={card.accent ? BRAND_COLORS.forest : BRAND_COLORS.accentSecondary}
                  style={{ fontSize: 18, marginBottom: 16 }}
                >
                  {card.eyebrow}
                </EditorialEyebrow>
                <div
                  style={{
                    fontFamily: BRAND_FONTS.heading,
                    fontWeight: 700,
                    fontSize: 40,
                    lineHeight: 1.22,
                    color: card.accent ? BRAND_COLORS.bg : BRAND_COLORS.ink,
                  }}
                >
                  {card.title}
                </div>
              </div>

              <div
                style={{
                  borderTop: `1px solid ${card.accent ? "rgba(13,31,23,0.18)" : BRAND_COLORS.rule}`,
                  paddingTop: 18,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    fontFamily: BRAND_FONTS.mono,
                    fontWeight: 600,
                    fontSize: 26,
                    color: card.accent ? BRAND_COLORS.forest : BRAND_COLORS.accent,
                  }}
                >
                  {card.metric}
                </span>
                <span
                  style={{
                    fontFamily: BRAND_FONTS.mono,
                    fontSize: 18,
                    color: card.accent ? BRAND_COLORS.forest : BRAND_COLORS.sage,
                  }}
                >
                  9:16 REEL
                </span>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
