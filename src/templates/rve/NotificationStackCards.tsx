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

export type AlertItem = {
  tag: string;
  title: string;
  body: string;
  time: string;
  highlight?: boolean;
  delay: number;
};

export type NotificationStackCardsProps = {
  eyebrow?: string;
  heading?: string;
  items?: AlertItem[];
};

const DEFAULT_ALERTS: AlertItem[] = [
  {
    tag: "01",
    title: "Raw Take Dropped",
    body: "IMG_4821.MOV transcoded to 30fps H.264.",
    time: "00:00",
    delay: 4,
  },
  {
    tag: "02",
    title: "Cuts & Framing Mapped",
    body: "14 cuts found · eye-line y640 · mic top y1320.",
    time: "00:08",
    delay: 22,
  },
  {
    tag: "03",
    title: "Storyboard Ready for Review",
    body: "6 motion beats rendered with bass & tick foley.",
    time: "00:42",
    highlight: true,
    delay: 40,
  },
];

/** Restyled from RVE `notification-pop.tsx` to `brand/BRAND.md`. */
export const NotificationStackCards: React.FC<NotificationStackCardsProps> = ({
  eyebrow = "PIPELINE STATUS FEED",
  heading = "Live Edit Milestones",
  items = DEFAULT_ALERTS,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <div style={{ width: 900 }}>
          <div style={{ marginBottom: 32, opacity: headerIn, transform: `translateY(${(1 - headerIn) * 20}px)` }}>
            <EditorialEyebrow style={{ marginBottom: 10 }}>{eyebrow}</EditorialEyebrow>
            <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 52, color: BRAND_COLORS.ink }}>
              {heading}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {items.map((item) => {
              const p = spring({
                frame: Math.max(0, frame - item.delay),
                fps,
                config: { damping: 15, stiffness: 185 },
              });
              const slideX = interpolate(p, [0, 1], [160, 0]);
              return (
                <TactileCard
                  key={item.tag}
                  style={{
                    padding: "28px 32px",
                    border: `1px solid ${item.highlight ? BRAND_COLORS.accent : BRAND_COLORS.rule}`,
                    background: item.highlight ? BRAND_COLORS.surfaceElevated : BRAND_COLORS.surface,
                    transform: `translateX(${slideX}px) scale(${0.95 + p * 0.05})`,
                    opacity: p,
                    display: "flex",
                    alignItems: "center",
                    gap: 24,
                  }}
                >
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: BRAND_RADII.md,
                      background: item.highlight ? BRAND_COLORS.accent : BRAND_COLORS.bg,
                      boxShadow: item.highlight ? BRAND_SHADOWS.card : BRAND_SHADOWS.deboss,
                      border: `1px solid ${item.highlight ? BRAND_COLORS.accent : BRAND_COLORS.ruleGold}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: BRAND_FONTS.mono,
                      fontWeight: 700,
                      fontSize: 26,
                      color: item.highlight ? BRAND_COLORS.bg : BRAND_COLORS.accent,
                      flexShrink: 0,
                    }}
                  >
                    {item.tag}
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                      <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 32, color: BRAND_COLORS.ink }}>
                        {item.title}
                      </div>
                      <div style={{ fontFamily: BRAND_FONTS.mono, fontSize: 20, color: BRAND_COLORS.sage }}>
                        {item.time}
                      </div>
                    </div>
                    <div style={{ fontFamily: BRAND_FONTS.body, fontSize: 26, color: BRAND_COLORS.inkMuted }}>
                      {item.body}
                    </div>
                  </div>
                </TactileCard>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};
