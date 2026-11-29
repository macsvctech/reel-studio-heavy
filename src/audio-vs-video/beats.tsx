import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BRAND_COLORS,
  BRAND_FONTS,
  BRAND_RADII,
  BRAND_SHADOWS,
  ForestGrainGround,
  ParchmentPaperGround,
  TactileCard,
  TactileOrb,
} from "../shared/brand";

/**
 * Beat 01 (f0 - f190): Simple, exact spoken-word graphic covering the baked 16:9 blue blueprint.
 * Act A (f0 - f53): "Your ears are quicker than your eyes."
 *   - "Your ears" card + large pulsing ear/soundwave SVG (locks @ f20 "quicker")
 *   - "Your eyes" card + large eye SVG opening second (@ f39 "eyes")
 * Act B (f54 - f190): "You react to a sound faster than you react to a flash of light."
 *   - Track 1: "A sound" (fires @ f80, locks "Faster" @ f96)
 *   - Track 2: "A flash of light" (fires @ f152, arrives @ f172)
 *   - Fast 7f brass hairline iris cut-open (f183 - f190) directly onto his talking head at f190.
 */
export const OpeningSpeedSpecimen: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const isActB = frame >= 54;
  const actBIn = spring({
    frame: Math.max(0, frame - 54),
    fps,
    config: { damping: 10, stiffness: 300, mass: 0.72 },
  });

  // Act A snappy pop-in springs (already moving at f0, Card 2 pops on "than your eyes")
  const card1In = spring({ frame, fps, config: { damping: 10, stiffness: 280, mass: 0.7 } });
  const card2In = spring({ frame: Math.max(0, frame - 26), fps, config: { damping: 11, stiffness: 260, mass: 0.75 } });
  const earPulse1 = interpolate(frame, [5, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const earPulse2 = interpolate(frame, [18, 38], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const earLock = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 9, stiffness: 290, mass: 0.65 } });
  const quickerPop = spring({ frame: Math.max(0, frame - 20), fps, config: { damping: 9, stiffness: 320, mass: 0.6 } });
  const eyeOpen = interpolate(frame, [28, 42], [0.12, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.6)),
  });

  // Act B tracks (f54..f190) — fast, high-impact travel & lock kick
  const soundTravel = interpolate(frame, [80, 95], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.exp),
  });
  const soundLock = spring({ frame: Math.max(0, frame - 95), fps, config: { damping: 9, stiffness: 310, mass: 0.6 } });
  const soundKick =
    frame >= 95 && frame < 110
      ? interpolate(frame, [95, 98, 110], [1, 1.032, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : 1;
  const lightTravel = interpolate(frame, [150, 172], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lightLock = spring({ frame: Math.max(0, frame - 170), fps, config: { damping: 12, stiffness: 240 } });

  // Fast 8f iris wipe with outward pull + brass ring opening onto his face at cut f190
  const irisP = interpolate(frame, [182, 190], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const irisHoleR = irisP * 1380;
  const coverPullScale = 1 + irisP * 0.12;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        transform: irisP > 0 ? `scale(${coverPullScale})` : undefined,
        transformOrigin: "540px 720px",
        WebkitMaskImage:
          irisP > 0
            ? `radial-gradient(circle at 540px 720px, transparent ${irisHoleR}px, black ${irisHoleR + 2}px)`
            : undefined,
        maskImage:
          irisP > 0
            ? `radial-gradient(circle at 540px 720px, transparent ${irisHoleR}px, black ${irisHoleR + 2}px)`
            : undefined,
      }}
    >
      <ForestGrainGround showGrid>
        {/* Safe band: x90..990, y300..1210 (leaves y1240..1635 clear for BrandCaption @ y1360) */}
        <div style={{ position: "absolute", left: 90, top: 300, width: 900 }}>
          {!isActB ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
              {/* Card 1: Your ears (Quicker) */}
              <TactileCard
                style={{
                  padding: "40px 44px",
                  border: `1.5px solid ${BRAND_COLORS.ruleGold}`,
                  transform: `translateY(${(1 - card1In) * 44}px) scale(${0.86 + card1In * 0.14})`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 28 }}>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontFamily: BRAND_FONTS.heading,
                        fontWeight: 700,
                        fontSize: 66,
                        lineHeight: 1.1,
                        color: BRAND_COLORS.ink,
                        marginBottom: 18,
                      }}
                    >
                      Your{" "}
                      <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                        ears
                      </span>
                    </div>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 12,
                        background: BRAND_COLORS.bg,
                        boxShadow: BRAND_SHADOWS.deboss,
                        padding: "12px 24px",
                        borderRadius: BRAND_RADII.pill,
                        border: `1px solid ${BRAND_COLORS.ruleGold}`,
                        transform: `scale(${0.75 + quickerPop * 0.25})`,
                      }}
                    >
                      <span style={{ width: 14, height: 14, borderRadius: 99, background: BRAND_COLORS.accent }} />
                      <span style={{ fontFamily: BRAND_FONTS.sans, fontWeight: 700, fontSize: 28, color: BRAND_COLORS.accent }}>
                        Quicker
                      </span>
                    </div>
                  </div>

                  {/* Large Ear / Dual Acoustic Shockwave Icon */}
                  <svg width={246} height={246} viewBox="0 0 246 246" style={{ flexShrink: 0 }}>
                    <circle cx={123} cy={123} r={104} fill={BRAND_COLORS.bg} stroke={BRAND_COLORS.rule} strokeWidth={2.5} />
                    <circle
                      cx={123}
                      cy={123}
                      r={34 + earPulse1 * 72}
                      fill="none"
                      stroke={BRAND_COLORS.accent}
                      strokeWidth={5}
                      opacity={1 - earPulse1 * 0.85}
                    />
                    <circle
                      cx={123}
                      cy={123}
                      r={30 + earPulse2 * 82}
                      fill="none"
                      stroke={BRAND_COLORS.paper}
                      strokeWidth={3}
                      opacity={frame >= 18 ? 1 - earPulse2 * 0.9 : 0}
                    />
                    <circle
                      cx={123}
                      cy={123}
                      r={104}
                      fill="none"
                      stroke={BRAND_COLORS.accent}
                      strokeWidth={10}
                      strokeDasharray={654}
                      strokeDashoffset={654 * (1 - Math.min(1, earLock))}
                      strokeLinecap="round"
                      transform="rotate(-90 123 123)"
                    />
                    <path
                      d="M 102 90 C 102 68, 146 68, 148 96 C 150 118, 126 126, 126 146 C 126 160, 110 168, 102 158"
                      fill="none"
                      stroke={BRAND_COLORS.accent}
                      strokeWidth={7}
                      strokeLinecap="round"
                    />
                    <circle cx={120} cy={122} r={9} fill={BRAND_COLORS.paper} />
                  </svg>
                </div>
              </TactileCard>

              {/* Card 2: Your eyes (Slower) */}
              <TactileCard
                debossed
                style={{
                  padding: "38px 44px",
                  opacity: interpolate(frame, [24, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                  transform: `translateY(${(1 - card2In) * 48}px) scale(${0.88 + card2In * 0.12})`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 28 }}>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontFamily: BRAND_FONTS.heading,
                        fontWeight: 700,
                        fontSize: 60,
                        lineHeight: 1.12,
                        color: BRAND_COLORS.inkMuted,
                        marginBottom: 18,
                      }}
                    >
                      Your eyes
                    </div>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 10,
                        background: BRAND_COLORS.surface,
                        padding: "11px 22px",
                        borderRadius: BRAND_RADII.pill,
                        border: `1px solid ${BRAND_COLORS.rule}`,
                      }}
                    >
                      <span style={{ fontFamily: BRAND_FONTS.sans, fontWeight: 600, fontSize: 26, color: BRAND_COLORS.sage }}>
                        Slower
                      </span>
                    </div>
                  </div>

                  {/* Large Shuttered Eye Icon */}
                  <svg width={246} height={246} viewBox="0 0 246 246" style={{ flexShrink: 0 }}>
                    <circle cx={123} cy={123} r={100} fill={BRAND_COLORS.surface} stroke={BRAND_COLORS.rule} strokeWidth={2.5} />
                    <path
                      d={`M 34 123 Q 123 ${123 - 84 * eyeOpen} 212 123 Q 123 ${123 + 84 * eyeOpen} 34 123 Z`}
                      fill={BRAND_COLORS.bg}
                      stroke={BRAND_COLORS.sage}
                      strokeWidth={6}
                    />
                    <circle cx={123} cy={123} r={30 * Math.max(0.1, eyeOpen)} fill={BRAND_COLORS.sage} />
                  </svg>
                </div>
              </TactileCard>
            </div>
          ) : (
            /* Act B (f54-f190): Sound faster than a flash of light */
            <TactileCard
              style={{
                padding: "50px 46px",
                transform: `translateY(${(1 - actBIn) * 32}px) scale(${(1.08 - actBIn * 0.08) * soundKick})`,
              }}
            >
              <div
                style={{
                  fontFamily: BRAND_FONTS.heading,
                  fontWeight: 700,
                  fontSize: 58,
                  lineHeight: 1.18,
                  color: BRAND_COLORS.ink,
                  marginBottom: 38,
                }}
              >
                You react{" "}
                <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                  faster
                </span>
              </div>

              {/* Track 1: A sound */}
              <div
                style={{
                  background: BRAND_COLORS.bg,
                  boxShadow: BRAND_SHADOWS.deboss,
                  borderRadius: BRAND_RADII.md,
                  padding: "30px 32px",
                  border: `1.5px solid ${soundTravel > 0 ? BRAND_COLORS.ruleGold : BRAND_COLORS.rule}`,
                  marginBottom: 28,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <svg width={44} height={44} viewBox="0 0 44 44">
                      <path d="M8 17 H15 L25 9 V35 L15 27 H8 Z" fill={BRAND_COLORS.accent} />
                      <path d="M30 14 C35 19, 35 25, 30 30" fill="none" stroke={BRAND_COLORS.accent} strokeWidth={3.5} strokeLinecap="round" />
                      <path d="M35 10 C42 17, 42 27, 35 34" fill="none" stroke={BRAND_COLORS.accent} strokeWidth={3.5} strokeLinecap="round" />
                    </svg>
                    <span style={{ fontFamily: BRAND_FONTS.heading, fontSize: 38, fontWeight: 700, color: BRAND_COLORS.ink }}>
                      A sound
                    </span>
                  </div>
                  <span style={{ fontFamily: BRAND_FONTS.sans, fontWeight: 700, fontSize: 26, color: BRAND_COLORS.accent }}>
                    {soundTravel >= 0.95 ? "Faster" : soundTravel > 0 ? "First" : ""}
                  </span>
                </div>

                <div style={{ position: "relative", height: 52, display: "flex", alignItems: "center" }}>
                  <div style={{ width: "100%", height: 14, borderRadius: 99, background: BRAND_COLORS.surface }} />
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      height: 14,
                      width: `${soundTravel * 100}%`,
                      borderRadius: 99,
                      background: `linear-gradient(90deg, ${BRAND_COLORS.brassDark}, ${BRAND_COLORS.accent})`,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: `calc(${soundTravel * 100}% - 22px)`,
                      width: 44,
                      height: 44,
                      borderRadius: 99,
                      background: BRAND_COLORS.accent,
                      boxShadow: "0 0 26px rgba(211, 178, 119, 0.58)",
                      transform: `scale(${0.85 + soundLock * 0.24})`,
                      opacity: soundTravel > 0 ? 1 : 0.35,
                    }}
                  />
                </div>
              </div>

              {/* Track 2: A flash of light */}
              <div
                style={{
                  background: BRAND_COLORS.bg,
                  boxShadow: BRAND_SHADOWS.deboss,
                  borderRadius: BRAND_RADII.md,
                  padding: "30px 32px",
                  border: `1px solid ${BRAND_COLORS.rule}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <svg width={44} height={44} viewBox="0 0 44 44">
                      <circle cx={22} cy={22} r={9} fill={BRAND_COLORS.sage} />
                      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                        <line
                          key={deg}
                          x1={22}
                          y1={5}
                          x2={22}
                          y2={10}
                          stroke={BRAND_COLORS.sage}
                          strokeWidth={3}
                          strokeLinecap="round"
                          transform={`rotate(${deg} 22 22)`}
                        />
                      ))}
                    </svg>
                    <span style={{ fontFamily: BRAND_FONTS.heading, fontSize: 36, fontWeight: 700, color: BRAND_COLORS.inkMuted }}>
                      A flash of light
                    </span>
                  </div>
                  <span style={{ fontFamily: BRAND_FONTS.sans, fontWeight: 600, fontSize: 24, color: BRAND_COLORS.sage }}>
                    {lightTravel >= 0.95 ? "Second" : ""}
                  </span>
                </div>

                <div style={{ position: "relative", height: 52, display: "flex", alignItems: "center" }}>
                  <div style={{ width: "100%", height: 14, borderRadius: 99, background: BRAND_COLORS.surface }} />
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      height: 14,
                      width: `${lightTravel * 100}%`,
                      borderRadius: 99,
                      background: `linear-gradient(90deg, ${BRAND_COLORS.forest}, ${BRAND_COLORS.sage})`,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: `calc(${lightTravel * 100}% - 19px)`,
                      width: 38,
                      height: 38,
                      borderRadius: 99,
                      background: BRAND_COLORS.paper,
                      border: `4px solid ${BRAND_COLORS.sage}`,
                      transform: `scale(${0.85 + lightLock * 0.15})`,
                      opacity: lightTravel > 0 ? 1 : 0.28,
                    }}
                  />
                </div>
              </div>
            </TactileCard>
          )}
        </div>
      </ForestGrainGround>

      {irisP > 0 && irisP < 1 ? (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <circle cx={540} cy={720} r={irisHoleR} fill="none" stroke={BRAND_COLORS.accent} strokeWidth={7} />
          <circle
            cx={540}
            cy={720}
            r={Math.max(0, irisHoleR - 28)}
            fill="none"
            stroke="rgba(211,178,119,0.45)"
            strokeWidth={2.5}
          />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Beat 02 Sparing Card (f286 - f395): Below-chin card using only his exact words.
 * Positioned at y1000..1195 (below chin y920, above caption baseline y1360).
 *   - f323 ("close your eyes") -> "Close your eyes" strikes through
 *   - f357 ("can't") -> "Can't close your ears" lights up bright brass
 */
export const AlarmStatusPill: React.FC = () => {
  const frame = useCurrentFrame(); // 0 = f286, dur = 109f (ends f395)
  const { fps } = useVideoConfig();

  const popIn = spring({ frame, fps, config: { damping: 16, stiffness: 195 } });
  const popOut = frame > 96 ? interpolate(frame, [96, 109], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const s = popIn * popOut;

  const eyesClosed = frame >= 37; // f323 ("close your eyes")
  const earsLocked = frame >= 71; // f357 ("can't close your ears")

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 1000,
          width: 900,
          transform: `translateY(${(1 - s) * 44}px) scale(${0.94 + s * 0.06})`,
          opacity: s,
        }}
      >
        <TactileCard
          style={{
            padding: "26px 34px",
            border: `1.5px solid ${earsLocked ? BRAND_COLORS.accent : BRAND_COLORS.ruleGold}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 22,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
            <div
              style={{
                fontFamily: BRAND_FONTS.sans,
                fontWeight: 600,
                fontSize: 28,
                padding: "11px 22px",
                borderRadius: BRAND_RADII.pill,
                background: BRAND_COLORS.bg,
                boxShadow: BRAND_SHADOWS.deboss,
                color: eyesClosed ? BRAND_COLORS.sage : BRAND_COLORS.inkMuted,
                textDecoration: eyesClosed ? "line-through" : "none",
                alignSelf: "flex-start",
              }}
            >
              Close your eyes
            </div>
            <div
              style={{
                fontFamily: BRAND_FONTS.sans,
                fontWeight: 700,
                fontSize: 30,
                padding: "12px 24px",
                borderRadius: BRAND_RADII.pill,
                background: earsLocked ? BRAND_COLORS.accent : BRAND_COLORS.bg,
                color: earsLocked ? BRAND_COLORS.bg : BRAND_COLORS.accent,
                border: `1.5px solid ${BRAND_COLORS.accent}`,
                alignSelf: "flex-start",
              }}
            >
              Can&apos;t close your ears
            </div>
          </div>
          <TactileOrb label="Alarm" size={124} scale={0.95 + popIn * 0.05} />
        </TactileCard>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Beat 03 (f734 - f876): Warm Parchment 3-Row Card using his exact spoken words.
 * Anchors:
 *   - "clips,"   @ rel f22 (abs f756)
 *   - "distorts" @ rel f46 (abs f780)
 *   - "jumps"    @ rel f68 (abs f802)
 *   - "alarm."   @ rel f131 (abs f865)
 */
export const ThreeFaultsParchmentPlate: React.FC = () => {
  const frame = useCurrentFrame(); // 0 = f734
  const { fps } = useVideoConfig();

  const ch1 = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 16, stiffness: 185 } });
  const ch2 = spring({ frame: Math.max(0, frame - 46), fps, config: { damping: 16, stiffness: 185 } });
  const ch3 = spring({ frame: Math.max(0, frame - 68), fps, config: { damping: 16, stiffness: 185 } });
  const alarmStamp = spring({ frame: Math.max(0, frame - 131), fps, config: { damping: 13, stiffness: 220 } });

  const channels = [
    {
      num: "01",
      title: "Clips",
      p: ch1,
      path: "M 14 54 L 50 14 L 108 14 L 144 54 L 180 94 L 238 94 L 274 54 L 310 14 L 368 14 L 404 54",
      ceiling: true,
    },
    {
      num: "02",
      title: "Distorts",
      p: ch2,
      path: "M 14 54 L 38 12 L 58 84 L 84 16 L 106 90 L 132 10 L 160 96 L 188 14 L 218 88 L 248 12 L 278 92 L 310 18 L 342 84 L 372 16 L 404 54",
      ceiling: false,
    },
    {
      num: "03",
      title: "Jumps in volume",
      p: ch3,
      path: "M 14 54 L 160 54 L 174 48 L 188 62 L 204 6 L 222 102 L 240 8 L 258 98 L 276 12 L 296 92 L 320 26 L 344 76 L 372 48 L 404 54",
      ceiling: false,
    },
  ];

  return (
    <ParchmentPaperGround ruled>
      <div style={{ position: "absolute", left: 90, top: 295, width: 900 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22, gap: 16 }}>
          <div
            style={{
              fontFamily: BRAND_FONTS.heading,
              fontWeight: 700,
              fontSize: 58,
              lineHeight: 1.12,
              color: BRAND_COLORS.bg,
            }}
          >
            Setting off that{" "}
            <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.forest }}>
              alarm
            </span>
          </div>

          <div
            style={{
              fontFamily: BRAND_FONTS.sans,
              fontWeight: 700,
              fontSize: 24,
              padding: "10px 22px",
              borderRadius: BRAND_RADII.pill,
              background: alarmStamp > 0.1 ? BRAND_COLORS.bg : "rgba(22, 58, 42, 0.1)",
              color: alarmStamp > 0.1 ? BRAND_COLORS.accentSecondary : BRAND_COLORS.forest,
              border: `2px solid ${alarmStamp > 0.1 ? BRAND_COLORS.accentSecondary : "rgba(22, 58, 42, 0.25)"}`,
              transform: `scale(${0.92 + alarmStamp * 0.08})`,
              flexShrink: 0,
            }}
          >
            Alarm
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {channels.map((ch) => {
            const active = ch.p > 0.05;
            return (
              <div
                key={ch.num}
                style={{
                  background: BRAND_COLORS.bg,
                  borderRadius: BRAND_RADII.md,
                  padding: "26px 30px",
                  boxShadow: BRAND_SHADOWS.paperCard,
                  border: `1.5px solid ${active ? BRAND_COLORS.accent : BRAND_COLORS.rule}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 24,
                  opacity: 0.34 + ch.p * 0.66,
                  transform: `translateY(${(1 - ch.p) * 18}px)`,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 46, lineHeight: 1.15, color: BRAND_COLORS.ink }}>
                    {ch.title}
                  </div>
                </div>

                {/* Large waveform icon well */}
                <div
                  style={{
                    width: 424,
                    height: 116,
                    background: BRAND_COLORS.bgSoft,
                    boxShadow: BRAND_SHADOWS.deboss,
                    borderRadius: BRAND_RADII.sm,
                    border: `1px solid ${BRAND_COLORS.rule}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width={416} height={108} viewBox="0 0 416 108">
                    <line x1={12} y1={54} x2={404} y2={54} stroke="rgba(122,150,132,0.22)" strokeWidth={1.5} />
                    {ch.ceiling ? (
                      <>
                        <line x1={12} y1={14} x2={404} y2={14} stroke={BRAND_COLORS.accentSecondary} strokeWidth={2} strokeDasharray="6 6" />
                        <line x1={12} y1={94} x2={404} y2={94} stroke={BRAND_COLORS.accentSecondary} strokeWidth={2} strokeDasharray="6 6" />
                      </>
                    ) : null}
                    <path
                      d={ch.path}
                      fill="none"
                      stroke={active ? BRAND_COLORS.accent : BRAND_COLORS.sage}
                      strokeWidth={5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={980}
                      strokeDashoffset={980 * (1 - ch.p)}
                    />
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ParchmentPaperGround>
  );
};

/**
 * Beat 05 Top-50% Graphic (f1125 - f1280): Simple spoken-word cognitive work card.
 * Positioned strictly inside y295..y825 so it clears the IG top crop (y285)
 * AND BrandCaption @ y915.
 * Anchors:
 *   - "muddy"  @ rel f25 (abs f1150)
 *   - "echoey" @ rel f47 (abs f1172)
 *   - "harder" @ rel f104 (abs f1229)
 *   - "pull"   @ rel f121 (abs f1246)
 */
export const CognitiveLoadSplitTop: React.FC = () => {
  const frame = useCurrentFrame(); // 0 = f1125, dur = 155
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 17, stiffness: 175 } });
  const muddyOn = frame >= 23;
  const echoOn = frame >= 45;
  const strainP = interpolate(frame, [52, 108], [0.22, 0.88], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const pullLock = spring({ frame: Math.max(0, frame - 118), fps, config: { damping: 15, stiffness: 185 } });

  return (
    <ForestGrainGround showGrid>
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 298,
          width: 900,
          transform: `translateY(${(1 - cardIn) * -28}px)`,
        }}
      >
        <TactileCard style={{ padding: "36px 40px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
            <div style={{ display: "flex", gap: 16 }}>
              <div
                style={{
                  fontFamily: BRAND_FONTS.sans,
                  fontWeight: 700,
                  fontSize: 30,
                  padding: "10px 24px",
                  borderRadius: BRAND_RADII.pill,
                  background: BRAND_COLORS.bg,
                  boxShadow: BRAND_SHADOWS.deboss,
                  color: muddyOn ? BRAND_COLORS.accentSecondary : BRAND_COLORS.sage,
                  border: `1.5px solid ${muddyOn ? BRAND_COLORS.accentSecondary : BRAND_COLORS.rule}`,
                }}
              >
                Muddy
              </div>
              <div
                style={{
                  fontFamily: BRAND_FONTS.sans,
                  fontWeight: 700,
                  fontSize: 30,
                  padding: "10px 24px",
                  borderRadius: BRAND_RADII.pill,
                  background: BRAND_COLORS.bg,
                  boxShadow: BRAND_SHADOWS.deboss,
                  color: echoOn ? BRAND_COLORS.accentSecondary : BRAND_COLORS.sage,
                  border: `1.5px solid ${echoOn ? BRAND_COLORS.accentSecondary : BRAND_COLORS.rule}`,
                }}
              >
                Echoey
              </div>
            </div>

            {/* Brain wave icon */}
            <svg width={56} height={56} viewBox="0 0 56 56">
              <circle cx={28} cy={28} r={24} fill={BRAND_COLORS.bg} stroke={BRAND_COLORS.ruleGold} strokeWidth={2} />
              <path
                d="M12 28 H18 L22 18 L28 38 L34 22 L38 28 H44"
                fill="none"
                stroke={BRAND_COLORS.accent}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div
            style={{
              fontFamily: BRAND_FONTS.sans,
              fontWeight: 700,
              fontSize: 28,
              color: BRAND_COLORS.inkMuted,
              marginBottom: 14,
            }}
          >
            Brain works harder
          </div>

          <div
            style={{
              height: 36,
              borderRadius: BRAND_RADII.pill,
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              border: `1px solid ${BRAND_COLORS.rule}`,
              padding: 5,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${strainP * 100}%`,
                borderRadius: BRAND_RADII.pill,
                background: `linear-gradient(90deg, ${BRAND_COLORS.sage}, ${BRAND_COLORS.accent}, ${BRAND_COLORS.accentSecondary})`,
              }}
            />
          </div>

          <div
            style={{
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              borderRadius: BRAND_RADII.md,
              padding: "22px 28px",
              border: `1.5px solid ${pullLock > 0.2 ? BRAND_COLORS.ruleGold : BRAND_COLORS.rule}`,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontFamily: BRAND_FONTS.heading,
                fontWeight: 700,
                fontSize: 48,
                color: BRAND_COLORS.ink,
                filter: `blur(${Math.max(0, (1 - pullLock) * 2.5)}px)`,
              }}
            >
              Pull the{" "}
              <span style={{ fontFamily: BRAND_FONTS.headingItalic, fontStyle: "italic", color: BRAND_COLORS.accent }}>
                words
              </span>{" "}
              out
            </span>
          </div>
        </TactileCard>
      </div>
    </ForestGrainGround>
  );
};

/**
 * Beat 06 Closing Sparing Card (f1340 - f1405): Below-chin fatigue bar.
 * Simple spoken words: "Frustrating" (@ f1340) -> "Tiring" (@ f1361),
 * exiting cleanly at f1405 before "with something that tires them."
 */
export const EnduranceDrainBadge: React.FC = () => {
  const frame = useCurrentFrame(); // 0 = f1340, dur = 65f (ends f1405)
  const { fps } = useVideoConfig();

  const popIn = spring({ frame, fps, config: { damping: 16, stiffness: 195 } });
  const popOut = frame > 53 ? interpolate(frame, [53, 65], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const s = popIn * popOut;

  const isTiring = frame >= 21; // f1361 ("tiring,")
  const pct = Math.round(
    interpolate(frame, [0, 21, 45], [68, 36, 18], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 130,
          top: 1020,
          width: 820,
          transform: `translateY(${(1 - s) * 40}px) scale(${0.94 + s * 0.06})`,
          opacity: s,
        }}
      >
        <TactileCard style={{ padding: "26px 32px", border: `1.5px solid ${BRAND_COLORS.ruleGold}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontFamily: BRAND_FONTS.heading, fontWeight: 700, fontSize: 38, color: BRAND_COLORS.ink }}>
              {isTiring ? "Tiring" : "Frustrating"}
            </div>
            <span style={{ fontFamily: BRAND_FONTS.mono, fontWeight: 600, fontSize: 30, color: BRAND_COLORS.accentSecondary }}>
              {pct}%
            </span>
          </div>
          <div
            style={{
              height: 28,
              borderRadius: BRAND_RADII.pill,
              background: BRAND_COLORS.bg,
              boxShadow: BRAND_SHADOWS.deboss,
              padding: 4,
              border: `1px solid ${BRAND_COLORS.rule}`,
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${pct}%`,
                borderRadius: BRAND_RADII.pill,
                background: `linear-gradient(90deg, ${BRAND_COLORS.accentSecondary}, ${BRAND_COLORS.accent})`,
              }}
            />
          </div>
        </TactileCard>
      </div>
    </AbsoluteFill>
  );
};
