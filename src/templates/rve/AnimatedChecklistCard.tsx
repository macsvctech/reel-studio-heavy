import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  EditorialEyebrow,
  ForestGrainGround,
  TactileCard,
} from "../../shared/brand";

export type ChecklistRow = { title: string; tag?: string; active?: boolean };

export type AnimatedChecklistCardProps = {
  eyebrow?: string;
  title?: string;
  items?: ChecklistRow[];
};

const DEFAULT_ITEMS: ChecklistRow[] = [
  { title: "Cut silence over 0.10 seconds", tag: "PACING", active: true },
  { title: "Pin graphic hits to word starts", tag: "SYNC" },
  { title: "Keep key text inside 4:5 band", tag: "CROP" },
  { title: "Subtract voice to verify audio", tag: "MIX" },
];

/** Restyled from RVE `animated-list.tsx` to `brand/BRAND.md`. */
export const AnimatedChecklistCard: React.FC<AnimatedChecklistCardProps> = ({
  eyebrow = "EDITORIAL CHECKLIST",
  title = "Every Beat Checked Before Export",
  items = DEFAULT_ITEMS,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });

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

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {items.map((item, i) => {
              const p = spring({
                frame: Math.max(0, frame - (4 + i * 12)),
                fps,
                config: { damping: 14, stiffness: 175 },
              });
              return (
                <div
                  key={item.title}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 18,
                    padding: "22px 24px",
                    borderRadius: BRAND_RADII.md,
                    background: item.active ? BRAND_COLORS.surfaceElevated : BRAND_COLORS.bg,
                    boxShadow: item.active ? BRAND_SHADOWS.emboss : BRAND_SHADOWS.deboss,
                    border: `1px solid ${item.active ? BRAND_COLORS.ruleGold : BRAND_COLORS.rule}`,
                    transform: `translateX(${(1 - p) * -48}px) scale(${0.92 + p * 0.08})`,
                    opacity: p,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 999,
                        background: BRAND_COLORS.accent,
                        color: BRAND_COLORS.bg,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: BRAND_FONTS.sans,
                        fontWeight: 800,
                        fontSize: 24,
                        flexShrink: 0,
                      }}
                    >
                      ✓
                    </div>
                    <span
                      style={{
                        fontFamily: BRAND_FONTS.body,
                        fontWeight: 500,
                        fontSize: 31,
                        color: BRAND_COLORS.ink,
                      }}
                    >
                      {item.title}
                    </span>
                  </div>
                  {item.tag ? (
                    <span
                      style={{
                        fontFamily: BRAND_FONTS.mono,
                        fontSize: 18,
                        color: BRAND_COLORS.accent,
                        background: "rgba(211, 178, 119, 0.14)",
                        padding: "6px 12px",
                        borderRadius: BRAND_RADII.pill,
                        border: `1px solid ${BRAND_COLORS.ruleGold}`,
                      }}
                    >
                      {item.tag}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </TactileCard>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
