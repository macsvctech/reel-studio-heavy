// Shared presentation and timing primitives for the v2 motion library.
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import { AbsoluteFill, interpolate, Easing } from 'remotion';
import { BRAND_COLORS, BRAND_FONTS, EditorialEyebrow, HairlineRule } from '../../shared/brand';

type HexColor = `#${string}`;
type PunchTone = 'pine' | 'paper';
type PunchFonts = Record<keyof typeof BRAND_FONTS, string>;

export type PunchBrand = {
  colors: { dark: HexColor; light: HexColor; accent: HexColor; muted: HexColor; surface?: HexColor };
  fonts: { heading: string; body: string };
};

export type PunchProps = {
  brand?: PunchBrand;
  layout?: 'insert' | 'overlay';
  tone?: PunchTone;
  tag?: string;
  overlayTop?: number;
};

type PunchTheme = { bg: string; panel: string; ink: string; muted: string; brass: string; line: string; light: boolean; fonts: PunchFonts };
const pine: PunchTheme = { bg: BRAND_COLORS.bg, panel: BRAND_COLORS.surface, ink: BRAND_COLORS.ink, muted: BRAND_COLORS.sage, brass: BRAND_COLORS.accent, line: BRAND_COLORS.ruleGold, light: false, fonts: BRAND_FONTS };
const paper: PunchTheme = {
  bg: BRAND_COLORS.paper, panel: BRAND_COLORS.paperAlt, ink: BRAND_COLORS.bg, muted: BRAND_COLORS.forest,
  brass: '#6e501f', line: '#9a773c54', light: true, fonts: BRAND_FONTS,
};
const Brand = createContext<PunchBrand | undefined>(undefined);
const Theme = createContext<PunchTheme | undefined>(undefined);

function resolveTheme(brand: PunchBrand | undefined, tone: PunchTone): PunchTheme {
  if (!brand) return tone === 'paper' ? paper : pine;
  const { colors, fonts } = brand;
  const light = tone === 'paper';
  const bg = light ? colors.light : colors.dark;
  const ink = light ? colors.dark : colors.light;
  const mix = (a: string, weight: number, b: string) => `color-mix(in srgb, ${a} ${weight}%, ${b})`;
  const accent = mix(colors.accent, light ? 50 : 78, ink);
  return {
    bg, ink, light,
    panel: !light && colors.surface ? colors.surface : mix(bg, 92, ink),
    muted: mix(colors.muted, 52, ink),
    brass: accent,
    line: mix(accent, 40, 'transparent'),
    fonts: { heading: fonts.heading, headingItalic: fonts.heading, body: fonts.body, bodyItalic: fonts.body, sans: fonts.body, mono: fonts.body },
  };
}

/** Theme every v2 stage below this provider. An individual stage can override it. */
export function PunchBrandProvider({ brand, children }: { brand?: PunchBrand; children: ReactNode }) {
  const inherited = useContext(Brand);
  return <Brand.Provider value={brand ?? inherited}>{children}</Brand.Provider>;
}

export function usePunchTheme(): PunchTheme {
  const theme = useContext(Theme);
  const brand = useContext(Brand);
  return theme ?? resolveTheme(brand, 'pine');
}

export const enter = (f: number, start: number, end: number) => interpolate(f, [start, Math.max(start + 1, end)], [0, 1], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic),
});
export const center: CSSProperties = { display: 'flex', justifyContent: 'center', alignItems: 'center' };

export function PunchStage({ brand: override, layout = 'insert', tone = 'pine', tag, overlayTop = 1000, children }: PunchProps & { children: ReactNode }) {
  const inherited = useContext(Brand);
  const brand = override ?? inherited;
  const colors = resolveTheme(brand, tone);
  const overlay = layout === 'overlay';
  const top = Math.max(285, Math.min(1030, overlayTop));
  const ruleStyle = brand ? { background: `linear-gradient(90deg, transparent, ${colors.line}, transparent)` } : undefined;
  return <Brand.Provider value={brand}><Theme.Provider value={colors}>
    <AbsoluteFill style={{ pointerEvents: 'none', color: colors.ink, background: overlay ? 'transparent' : colors.bg }}>
      {!overlay && <>
        <div style={{ position: 'absolute', left: 90, top: 408 }}><EditorialEyebrow color={colors.brass} style={{ fontFamily: colors.fonts.sans }}>{tag ?? 'CREATOR PUNCH KIT'}</EditorialEyebrow></div>
        <div style={{ position: 'absolute', left: 90, top: 475 }}><HairlineRule width={830} darkInk={colors.light} style={ruleStyle} /></div>
        <div style={{ position: 'absolute', left: 90, top: 1438 }}><HairlineRule width={830} darkInk={colors.light} style={ruleStyle} /></div>
      </>}
      <div data-punch-stage={layout} style={{ position: 'absolute', left: 90, top: overlay ? top : 605, width: 900, height: 590,
        padding: '22px 28px', background: overlay ? colors.bg : undefined, border: overlay ? `1px solid ${colors.line}` : undefined, overflow: 'hidden' }}>
        {children}
      </div>
    </AbsoluteFill>
  </Theme.Provider></Brand.Provider>;
}

export function Mono({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const c = usePunchTheme();
  return <span style={{ color: c.brass, fontFamily: c.fonts.mono, fontWeight: 600, fontSize: 23, letterSpacing: '.075em', ...style }}>{children}</span>;
}

export function Serif({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const { fonts } = usePunchTheme();
  return <div style={{ fontFamily: fonts.heading, fontWeight: 700, fontSize: 72, lineHeight: 1.07, letterSpacing: '-.045em', textWrap: 'balance', ...style }}>{children}</div>;
}

export function Note({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const c = usePunchTheme();
  return <div style={{ color: c.muted, fontFamily: c.fonts.body, fontSize: 36, lineHeight: 1.2, ...style }}>{children}</div>;
}
