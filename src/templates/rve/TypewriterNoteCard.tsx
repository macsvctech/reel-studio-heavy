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

export type TypewriterNoteCardProps = {
  eyebrow?: string;
  header?: string;
  lines?: string[];
};

/** Restyled from RVE `typewriter-subtitle.tsx` to `brand/BRAND.md` (deterministic, no Math.random). */
export const TypewriterNoteCard: React.FC<TypewriterNoteCardProps> = ({
  eyebrow = "SCRIPT / PROMPT TERMINAL",
  header = "brief.txt",
  lines = [
    "> Cut every dead pause > 100ms.",
    "> Pin stat proof card when I say 68%.",
    "> Keep captions white on dark, dark on paper.",
  ],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 155 } });
  const joined = lines.join("\n");
  const visible = Math.floor(
    interpolate(frame, [4, 70], [0, joined.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const shownLines = joined.slice(0, visible).split("\n");

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <TactileCard
          style={{
            width: 900,
            padding: "44px 44px",
            transform: `translateY(${(1 - cardIn) * 38}px)`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
            <EditorialEyebrow>{eyebrow}</EditorialEyebrow>
            <span
              style={{
                fontFamily: BRAND_FONTS.mono,
                fontSize: 20,
                color: BRAND_COLORS.sage,
                background: BRAND_COLORS.bg,
                boxShadow: BRAND_SHADOWS.deboss,
                padding: "8px 16px",
                borderRadius: BRAND_RADII.pill,
                border: `1px solid ${BRAND_COLORS.rule}`,
              }}
            >
              {header}
            </span>
          </div>

          <div
            style={{
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              borderRadius: BRAND_RADII.md,
              border: `1px solid ${BRAND_COLORS.rule}`,
              padding: "36px 34px",
              minHeight: 360,
              display: "flex",
              flexDirection: "column",
              gap: 22,
            }}
          >
            {shownLines.map((ln, idx) => (
              <div
                key={idx}
                style={{
                  fontFamily: BRAND_FONTS.mono,
                  fontSize: 30,
                  lineHeight: 1.45,
                  color: idx === 0 ? BRAND_COLORS.accent : BRAND_COLORS.ink,
                }}
              >
                {ln}
                {idx === shownLines.length - 1 ? (
                  <span
                    style={{
                      color: BRAND_COLORS.accent,
                      opacity: frame % 14 < 7 ? 1 : 0,
                      marginLeft: 6,
                    }}
                  >
                    ▌
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
