import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  ForestGrainGround,
  HairlineRule,
  ParchmentPaperGround,
} from "../shared/brand";

/**
 * Beat 01a (f0 - f29): Singular huge cold hook ("So believe it or not.") with zero extra clutter.
 */
export const OpeningColdHook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const settle = spring({ frame, fps, config: { damping: 14, stiffness: 280 } });
  const scale = interpolate(settle, [0, 1], [1.05, 1.0]);

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <div
          style={{
            width: 880,
            textAlign: "center",
            transform: `scale(${scale})`,
          }}
        >
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 106,
              lineHeight: 1.14,
              letterSpacing: -2,
              color: BRAND_COLORS.ink,
            }}
          >
            So believe
            <br />
            it or{" "}
            <span
              style={{
                fontFamily: BRAND_FONTS.headingItalic,
                fontStyle: "italic",
                color: BRAND_COLORS.accent,
              }}
            >
              not.
            </span>
          </div>
        </div>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};

/**
 * Beat 01c (f59 - f141): Single-figure full-bleed escalation (£30,000 -> £40,000 -> £50,000+)
 * Zero card box, zero tech/meta jargon, plain spoken words straight from the speaker.
 */
export const OpeningPayClimb: React.FC = () => {
  const frame = useCurrentFrame(); // local f0 = global f59
  const { fps } = useVideoConfig();

  const is40 = frame >= 21 && frame < 37; // global f80..f95
  const is50 = frame >= 37; // global f96..f140

  const stepStart = is50 ? 37 : is40 ? 21 : 0;
  const pop = spring({
    frame: Math.max(0, frame - stepStart),
    fps,
    config: { damping: 11, stiffness: 290 },
  });
  const sweep = interpolate(frame, [37, 50], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const amount = is50 ? "£50,000+" : is40 ? "£40,000" : "£30,000";

  return (
    <ForestGrainGround showGrid>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px" }}>
        <div style={{ width: 880, textAlign: "center" }}>
          <div style={{ position: "relative", display: "inline-block" }}>
            {is50 ? (
              <span
                style={{
                  position: "absolute",
                  left: -14,
                  right: -14,
                  bottom: 10,
                  height: 28,
                  borderRadius: BRAND_RADII.sm,
                  background: "rgba(211, 178, 119, 0.24)",
                  transformOrigin: "left center",
                  transform: `scaleX(${sweep})`,
                }}
              />
            ) : null}
            <div
              style={{
                position: "relative",
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: is50 ? 156 : is40 ? 148 : 140,
                lineHeight: 1.04,
                letterSpacing: -3,
                fontVariantNumeric: "tabular-nums",
                color: is50 ? BRAND_COLORS.accent : BRAND_COLORS.ink,
                transform: `scale(${0.92 + pop * 0.08})`,
              }}
            >
              {amount}
            </div>
          </div>

          <HairlineRule
            progress={is50 ? 1 : 0.45}
            width={560}
            style={{ margin: "34px auto 30px" }}
          />

          <div
            style={{
              fontFamily: BRAND_FONTS.body,
              fontWeight: 500,
              fontSize: 48,
              lineHeight: 1.3,
              color: BRAND_COLORS.inkMuted,
            }}
          >
            a year on night shift
          </div>
          <div
            style={{
              marginTop: 10,
              fontFamily: BRAND_FONTS.headingItalic,
              fontStyle: "italic",
              fontSize: 40,
              color: BRAND_COLORS.accent,
              opacity: is50 ? 1 : 0.72,
            }}
          >
            no skill, no qualification
          </div>
        </div>
      </AbsoluteFill>
    </ForestGrainGround>
  );
};

/**
 * Clean floating logo + plain spoken label anchored in the safe lower band (y1445) below captions (y1340).
 */
export const FloatingBrandPlate: React.FC<{
  logoSrc: string;
  logoWidth: number;
  label: string;
  totalFrames: number;
  lightPlate?: boolean;
}> = ({ logoSrc, logoWidth, label, totalFrames, lightPlate = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 250 } });
  const exit = interpolate(frame, [Math.max(0, totalFrames - 6), totalFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 96,
        top: 1455,
        width: 888,
        pointerEvents: "none",
        opacity: exit,
        transform: `translateY(${(1 - enter) * 26}px) scale(${0.95 + enter * 0.05})`,
      }}
    >
      <div
        style={{
          background: lightPlate ? BRAND_COLORS.paper : "rgba(13, 31, 23, 0.92)",
          border: `2px solid ${lightPlate ? BRAND_COLORS.forest : BRAND_COLORS.accent}`,
          borderRadius: BRAND_RADII.lg,
          boxShadow: BRAND_SHADOWS.card,
          padding: "22px 34px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
        }}
      >
        <Img
          src={staticFile(logoSrc)}
          style={{
            width: logoWidth,
            height: "auto",
            display: "block",
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 38,
            color: lightPlate ? BRAND_COLORS.bg : BRAND_COLORS.ink,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
};

/**
 * Clean spoken-word two-line punch in the lower band (f606 - f679): "No experience. No interview."
 */
export const NoInterviewStamp: React.FC<{ totalFrames: number }> = ({ totalFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 260 } });
  const line2 = spring({ frame: Math.max(0, frame - 26), fps, config: { damping: 11, stiffness: 280 } });
  const exit = interpolate(frame, [Math.max(0, totalFrames - 5), totalFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 90,
        top: 1445,
        width: 900,
        textAlign: "center",
        pointerEvents: "none",
        opacity: exit,
      }}
    >
      <div
        style={{
          display: "inline-block",
          background: "rgba(13, 31, 23, 0.9)",
          border: `2px solid ${BRAND_COLORS.accent}`,
          borderRadius: BRAND_RADII.lg,
          boxShadow: BRAND_SHADOWS.card,
          padding: "22px 42px",
          transform: `scale(${0.92 + pop * 0.08})`,
        }}
      >
        <div
          style={{
            fontFamily: BRAND_FONTS.sans,
            fontWeight: 800,
            fontSize: 44,
            letterSpacing: -0.5,
            color: BRAND_COLORS.ink,
          }}
        >
          No experience.
        </div>
        <div
          style={{
            fontFamily: BRAND_FONTS.headingItalic,
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: 52,
            color: BRAND_COLORS.accent,
            marginTop: 4,
            opacity: line2,
            transform: `translateY(${(1 - line2) * 14}px)`,
          }}
        >
          No interview.
        </div>
      </div>
    </div>
  );
};

/**
 * Beat 02 Top 50% (f270 - f508, local f0..f238): Official Amazon SVG logo + £16.82 -> £29/hr pay jump.
 * Zero bar charts, zero tech/meta jargon, big crisp mobile type above y915 BrandCaption.
 */
export const AmazonPayStage: React.FC = () => {
  const frame = useCurrentFrame(); // local f0 = global f270
  const { fps } = useVideoConfig();

  const logoIn = spring({ frame, fps, config: { damping: 15, stiffness: 220 } });
  const baseIn = spring({ frame: Math.max(0, frame - 28), fps, config: { damping: 13, stiffness: 240 } }); // lands ~f304 "£16.82"
  const otIn = spring({ frame: Math.max(0, frame - 128), fps, config: { damping: 11, stiffness: 260 } }); // lands ~f404 "£29"
  const sweep = interpolate(frame, [128, 145], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const showOvertime = frame >= 126;

  return (
    <ForestGrainGround showGrid>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 290,
          width: 900,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <Img
          src={staticFile("logos/amazon-light.svg")}
          style={{
            width: 340,
            height: "auto",
            transform: `scale(${0.9 + logoIn * 0.1})`,
            marginBottom: 24,
          }}
        />

        <HairlineRule progress={logoIn} width={720} style={{ marginBottom: 34 }} />

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: 44,
            width: 880,
          }}
        >
          <div style={{ opacity: 0.35 + baseIn * 0.65, transform: `translateY(${(1 - baseIn) * 24}px)` }}>
            <div
              style={{
                fontFamily: BRAND_FONTS.body,
                fontSize: 40,
                color: BRAND_COLORS.inkMuted,
                marginBottom: 8,
              }}
            >
              Nighttime pay
            </div>
            <div
              style={{
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: 108,
                lineHeight: 1.0,
                letterSpacing: -2,
                color: BRAND_COLORS.ink,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              £16.82
            </div>
          </div>

          <div
            style={{
              fontFamily: BRAND_FONTS.headingItalic,
              fontStyle: "italic",
              fontSize: 64,
              color: BRAND_COLORS.accent,
              paddingBottom: 18,
              opacity: showOvertime ? otIn : 0.2,
            }}
          >
            →
          </div>

          <div
            style={{
              position: "relative",
              opacity: showOvertime ? 0.35 + otIn * 0.65 : 0.18,
              transform: `scale(${showOvertime ? 0.9 + otIn * 0.1 : 0.94})`,
            }}
          >
            <div
              style={{
                fontFamily: BRAND_FONTS.body,
                fontSize: 40,
                color: showOvertime ? BRAND_COLORS.accent : BRAND_COLORS.sage,
                marginBottom: 8,
              }}
            >
              Work over that
            </div>
            <div style={{ position: "relative", display: "inline-block" }}>
              {showOvertime ? (
                <span
                  style={{
                    position: "absolute",
                    left: -10,
                    right: -10,
                    bottom: 6,
                    height: 20,
                    borderRadius: BRAND_RADII.sm,
                    background: "rgba(211, 178, 119, 0.25)",
                    transformOrigin: "left center",
                    transform: `scaleX(${sweep})`,
                  }}
                />
              ) : null}
              <div
                style={{
                  position: "relative",
                  fontFamily: BRAND_FONTS.heading,
                  fontWeight: 700,
                  fontSize: 124,
                  lineHeight: 1.0,
                  letterSpacing: -2,
                  color: showOvertime ? BRAND_COLORS.accent : BRAND_COLORS.sage,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                £29
                <span style={{ fontSize: 46, fontFamily: BRAND_FONTS.body }}>/hr</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ForestGrainGround>
  );
};

/**
 * Beat 03 Top 42% Parchment Dawn Stage (f912 - f1199, local f0..f287):
 * Unrounded full-bleed Warm Parchment top band (strictly respecting BRAND.md's retired rounded panel rule).
 * Warburtons SVG logo -> HGV course -> "They pay for it."
 */
export const HgvParchmentStage: React.FC = () => {
  const frame = useCurrentFrame(); // local f0 = global f912
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 200 } });
  const courseIn = spring({ frame: Math.max(0, frame - 88), fps, config: { damping: 13, stiffness: 230 } }); // ~f1000 "HGV course"
  const paidIn = spring({ frame: Math.max(0, frame - 120), fps, config: { damping: 11, stiffness: 250 } }); // ~f1032 "they will pay for it"

  return (
    <ParchmentPaperGround ruled>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 354,
          width: 900,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          transform: `translateY(${(1 - enter) * -22}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 28,
            marginBottom: 18,
          }}
        >
          <Img
            src={staticFile("logos/warburtons-brand.svg")}
            style={{ width: 290, height: "auto", display: "block" }}
          />
          <span
            style={{
              fontFamily: BRAND_FONTS.headingItalic,
              fontStyle: "italic",
              fontSize: 52,
              color: BRAND_COLORS.forest,
              opacity: courseIn,
            }}
          >
            →
          </span>
          <span
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 54,
              color: BRAND_COLORS.bg,
              opacity: 0.35 + courseIn * 0.65,
              transform: `translateX(${(1 - courseIn) * 20}px)`,
            }}
          >
            HGV course
          </span>
        </div>

        <HairlineRule progress={enter} width={720} darkInk style={{ marginBottom: 18 }} />

        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 78,
            lineHeight: 1.12,
            color: BRAND_COLORS.bg,
            opacity: 0.3 + paidIn * 0.7,
            transform: `scale(${0.94 + paidIn * 0.06})`,
          }}
        >
          They{" "}
          <span
            style={{
              fontFamily: BRAND_FONTS.headingItalic,
              fontStyle: "italic",
              color: BRAND_COLORS.forest,
              textDecoration: "underline",
              textDecorationColor: BRAND_COLORS.accent,
              textUnderlineOffset: "10px",
            }}
          >
            pay for it.
          </span>
        </div>
      </div>
    </ParchmentPaperGround>
  );
};

/**
 * Beat 03 Climax (f1199 - f1308): Full-screen Warm Parchment monumental £50,000 a year (zero card box).
 */
export const HgvFiftyKStage: React.FC = () => {
  const frame = useCurrentFrame(); // local f0 = global f1199
  const { fps } = useVideoConfig();

  const pop = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 11, stiffness: 240 } }); // hits f1220 "50,000"
  const ruleP = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 16, stiffness: 160 } });

  return (
    <ParchmentPaperGround ruled>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 380,
          width: 900,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <Img
          src={staticFile("logos/warburtons-brand.svg")}
          style={{ width: 270, height: "auto", marginBottom: 34 }}
        />

        <div
          style={{
            fontFamily: BRAND_FONTS.heading,
            fontWeight: 700,
            fontSize: 164,
            lineHeight: 1.02,
            letterSpacing: -3,
            color: BRAND_COLORS.bg,
            fontVariantNumeric: "tabular-nums",
            transform: `scale(${0.88 + pop * 0.12})`,
          }}
        >
          £50,000
        </div>

        <div
          style={{
            fontFamily: BRAND_FONTS.headingItalic,
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: 64,
            color: BRAND_COLORS.brassDark,
            marginTop: 12,
          }}
        >
          a year on night shifts
        </div>

        <HairlineRule progress={ruleP} width={560} darkInk style={{ margin: "32px auto 26px" }} />

        <div
          style={{
            fontFamily: BRAND_FONTS.body,
            fontWeight: 600,
            fontSize: 44,
            color: BRAND_COLORS.forest,
          }}
        >
          Paid training included
        </div>
      </div>
    </ParchmentPaperGround>
  );
};

/**
 * Beat 04 Top 50% (f1468 - f1619, local f0..f151): Dead-on 0° Orthographic Mechanical Split-Flap Board.
 * Zero oblique perspective skew so mobile cap height stays massive (152px), with genuine rotateX flap flip
 * + center split-flap seam + directional brass rim light locking "£1,000 a week" at local f123 (global f1591).
 */
export const HeathrowSplitFlapStage: React.FC = () => {
  const frame = useCurrentFrame(); // local f0 = global f1468
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 210 } });

  // 3 orthographic flap states synced to spoken beats:
  // State 0 (f0..f56): £25 / hr (from previous line)
  // State 1 (f57..f119): £21–£22 / hr ("22, 21 per hour" @ global f1525..f1587)
  // State 2 (f120..f151): £1,000 a week ("a grand a week" @ global f1591)
  const stage = frame >= 118 ? 2 : frame >= 56 ? 1 : 0;
  const stageStart = stage === 2 ? 118 : stage === 1 ? 56 : 0;
  const localFlip = frame - stageStart;

  const flapDrop = interpolate(localFlip, [0, 9], [90, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lockPop = spring({
    frame: Math.max(0, localFlip - 4),
    fps,
    config: { damping: 11, stiffness: 260 },
  });

  const mainValue = stage === 2 ? "£1,000" : stage === 1 ? "£21–£22" : "£25";
  const unitText = stage === 2 ? "a week" : "per hour";
  const subLabel = stage === 2 ? "A grand a week" : stage === 1 ? "Doing overtime" : "Night rate";
  const isGrand = stage === 2;

  return (
    <ForestGrainGround showGrid>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 354,
          width: 900,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          transform: `translateY(${(1 - enter) * -24}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: 860,
            marginBottom: 18,
          }}
        >
          <Img src={staticFile("logos/heathrow-brand.svg")} style={{ width: 250, height: "auto" }} />
          <span
            style={{
              fontFamily: BRAND_FONTS.body,
              fontWeight: 600,
              fontSize: 40,
              color: isGrand ? BRAND_COLORS.accent : BRAND_COLORS.inkMuted,
            }}
          >
            {subLabel}
          </span>
        </div>

        {/* 0° Orthographic Split-Flap Housing (top-down directional brass rim light) */}
        <div
          style={{
            width: 860,
            borderRadius: BRAND_RADII.lg,
            background: "linear-gradient(180deg, #1b2e24 0%, #0b1711 100%)",
            borderTop: `2px solid ${isGrand ? BRAND_COLORS.accent : "rgba(244, 241, 225, 0.25)"}`,
            borderLeft: `1.5px solid ${isGrand ? BRAND_COLORS.ruleGold : BRAND_COLORS.rule}`,
            borderRight: `1.5px solid ${isGrand ? BRAND_COLORS.ruleGold : BRAND_COLORS.rule}`,
            borderBottom: "3px solid #050c08",
            boxShadow: "0 24px 48px rgba(0, 0, 0, 0.55), inset 0 2px 0 rgba(211, 178, 119, 0.16)",
            padding: "36px 36px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Mechanical horizontal split seam */}
          <div
            style={{
              position: "absolute",
              left: 24,
              right: 24,
              top: "50%",
              height: 4,
              background: "#050b08",
              boxShadow: "0 1px 0 rgba(255,255,255,0.08)",
              zIndex: 3,
              pointerEvents: "none",
            }}
          />

          {/* Side hinge notches */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: "50%",
              width: 14,
              height: 26,
              marginTop: -13,
              background: "#070f0b",
              borderRadius: "0 6px 6px 0",
              zIndex: 4,
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 0,
              top: "50%",
              width: 14,
              height: 26,
              marginTop: -13,
              background: "#070f0b",
              borderRadius: "6px 0 0 6px",
              zIndex: 4,
            }}
          />

          <div
            style={{
              perspective: 1200,
              transform: `rotateX(${flapDrop}deg) scale(${0.96 + lockPop * 0.04})`,
              transformOrigin: "center center",
            }}
          >
            <div
              style={{
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: isGrand ? 156 : 138,
                lineHeight: 1.0,
                letterSpacing: -3,
                fontVariantNumeric: "tabular-nums",
                color: isGrand ? BRAND_COLORS.accent : BRAND_COLORS.ink,
              }}
            >
              {mainValue}
            </div>
            <div
              style={{
                fontFamily: BRAND_FONTS.headingItalic,
                fontStyle: "italic",
                fontWeight: 700,
                fontSize: 48,
                color: isGrand ? BRAND_COLORS.ink : BRAND_COLORS.sage,
                marginTop: 14,
              }}
            >
              {unitText}
            </div>
          </div>
        </div>
      </div>
    </ForestGrainGround>
  );
};
