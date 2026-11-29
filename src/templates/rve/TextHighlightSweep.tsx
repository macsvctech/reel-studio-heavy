import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  EditorialEyebrow,
  ForestGrainGround,
} from "../../shared/brand";

export type HighlightWord = { text: string; emphasize?: boolean };

export type TextHighlightSweepProps = {
  eyebrow?: string;
  words?: HighlightWord[];
  attribution?: string;
  fontSize?: number;
  stepFrames?: number;
};

const DEFAULT_WORDS: HighlightWord[] = [
  { text: "Words" },
  { text: "appear" },
  { text: "once,", emphasize: true },
  { text: "anchored" },
  { text: "to" },
  { text: "your" },
  { text: "exact", emphasize: true },
  { text: "frame.", emphasize: true },
];

/** Restyled from RVE `text-highlight.tsx` to `brand/BRAND.md`. */
export const TextHighlightSweep: React.FC<TextHighlightSweepProps> = ({
  eyebrow = "SEQUENTIAL EMPHASIS // CAPTIONS OFF",
  words = DEFAULT_WORDS,
  attribution = "RULE OF CRAFT · NO DUPLICATE CAPTIONS",
  fontSize = 66,
  stepFrames = 7,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const blockIn = spring({ frame, fps, config: { damping: 18, stiffness: 145 } });

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 96px" }}>
        <div
          style={{
            width: 888,
            borderLeft: `4px solid ${BRAND_COLORS.accent}`,
            paddingLeft: 42,
            transform: `translateY(${(1 - blockIn) * 32}px)`,
          }}
        >
          {eyebrow ? <EditorialEyebrow style={{ marginBottom: 28 }}>{eyebrow}</EditorialEyebrow> : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "18px 16px", alignItems: "baseline" }}>
            {words.map((w, i) => {
              const start = 2 + i * stepFrames;
              const sweep = interpolate(frame, [start, start + 9], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              const activeOpacity = interpolate(frame, [start - 2, start + 5], [0.42, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });

              return (
                <span
                  key={`${w.text}-${i}`}
                  style={{
                    position: "relative",
                    display: "inline-block",
                    fontFamily: w.emphasize ? BRAND_FONTS.headingItalic : BRAND_FONTS.heading,
                    fontStyle: w.emphasize ? "italic" : "normal",
                    fontWeight: 700,
                    fontSize,
                    lineHeight: 1.24,
                    color: w.emphasize ? BRAND_COLORS.accent : BRAND_COLORS.ink,
                    padding: w.emphasize ? "4px 16px" : "4px 4px",
                    opacity: activeOpacity,
                  }}
                >
                  {w.emphasize ? (
                    <span
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 4,
                        bottom: 4,
                        width: `${sweep * 100}%`,
                        background: "rgba(211, 178, 119, 0.24)",
                        borderBottom: `3px solid ${BRAND_COLORS.accent}`,
                        borderRadius: BRAND_RADII.sm,
                        zIndex: 0,
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        position: "absolute",
                        left: 0,
                        bottom: 6,
                        width: `${sweep * 100}%`,
                        height: 4,
                        background: "rgba(211, 178, 119, 0.35)",
                      }}
                    />
                  )}
                  <span style={{ position: "relative", zIndex: 1 }}>{w.text}</span>
                </span>
              );
            })}
          </div>
          {attribution ? (
            <div
              style={{
                marginTop: 34,
                fontFamily: BRAND_FONTS.mono,
                fontSize: 21,
                color: BRAND_COLORS.sage,
                letterSpacing: "0.08em",
              }}
            >
              — {attribution}
            </div>
          ) : null}
        </div>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
