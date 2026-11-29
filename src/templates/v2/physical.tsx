// Reusable physical-metaphor motions. See usage.json for cue and placement context.
import { useCurrentFrame } from 'remotion';
import { enter, Mono, PunchStage, Serif, usePunchTheme, type PunchProps } from './stage';

type HitProps = PunchProps & { hit?: number };
const PAPER = 'M46 97H792V240L771 257L748 243L721 260L697 248L672 264L645 250L623 262L595 249L567 267L539 251L512 265L483 250L451 267L422 249L397 264L369 252L341 265L311 250L282 267L256 251L227 262L198 248L169 267L145 251L115 264L86 248L46 267Z';

function TornArtwork({ cut, keep, p }: { cut: string; keep: string; p: number }) {
  const c = usePunchTheme();
  return <svg width="844" height="535" viewBox="0 0 844 535" role="img" aria-label={`Remove ${cut}. Keep ${keep}.`}>
    <path d="M46 267L86 248L115 264L145 251L169 267L198 248L227 262L256 251L282 267L311 250L341 265L369 252L397 264L422 249L451 267L483 250L512 265L539 251L567 267L595 249L623 262L645 250L672 264L697 248L721 260L748 243L771 257L792 240V449H46Z" fill={c.panel} stroke={c.line} strokeWidth="2" />
    <text x="422" y="365" fill={c.ink} fontFamily={c.fonts.heading} fontSize="67" textAnchor="middle" textLength="635" lengthAdjust="spacingAndGlyphs">{keep}</text>
    <path d={`M65 278H${65 + 690 * p}`} stroke={c.brass} strokeWidth="3" strokeDasharray="3 9" />
    <g transform={`translate(${p * 440} ${-p * 270}) rotate(${p * -17} 421 175)`} opacity={1 - p * .81}>
      <path d={PAPER} fill={c.ink} /><path d="M46 97H792" stroke={c.brass} strokeWidth="4" />
      <text x="422" y="203" fill={c.bg} fontFamily={c.fonts.heading} fontSize="68" fontWeight="700" textAnchor="middle" textLength="495" lengthAdjust="spacingAndGlyphs">{cut}</text>
    </g>
  </svg>;
}

/** Physically tear the detour away. Leave only the line worth keeping. */
export function TearOut({ cut = 'THE RECAP', keep = 'GET TO THE POINT.', hit = 14, ...props }: HitProps & { cut?: string; keep?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tag="EDIT FOR THE PAYOFF" {...props}><TornArtwork cut={cut} keep={keep} p={enter(f, hit, hit + 20)} /></PunchStage>;
}

function ShadowArtwork({ ending, opening, f, hit }: { ending: string; opening: string; f: number; hit: number }) {
  const c = usePunchTheme();
  const shadow = enter(f, 0, 10);
  const land = enter(f, hit, hit + 24);
  return <svg width="844" height="535" viewBox="0 0 844 535" role="img" aria-label={`${ending} first, then ${opening}`}>
    <path d="M37 421H807" stroke={c.line} strokeWidth="3" />
    <path d={`M214 417L${214 + 395 * shadow} ${417 - 153 * shadow}L${214 + 568 * shadow} ${417 - 153 * shadow}L${214 + 272 * shadow} 417Z`} fill={c.panel} stroke={c.brass} strokeDasharray="4 9" strokeWidth="3" />
    {shadow >= 1 && <text x="570" y="342" fill={c.brass} fontFamily={c.fonts.mono} fontSize="37" textAnchor="middle">{ending}</text>}
    <g transform={`translate(0 ${210 * (1 - land)})`}>
      <path d="M84 224H340L405 286V418H84Z" fill={c.ink} />
      <path d="M340 224V287H405" fill="none" stroke={c.bg} strokeWidth="3" />
      <text x="236" y="347" fill={c.bg} textAnchor="middle" fontFamily={c.fonts.mono} fontSize="36">{opening}</text>
    </g>
  </svg>;
}

/** Put the destination on screen before the thing that gets there. */
export function ShadowFirst({ ending = 'ENDING', opening = 'HOOK', hit = 15, ...props }: HitProps & { ending?: string; opening?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tone="paper" tag="WRITE THE PAYOFF FIRST" {...props}><ShadowArtwork ending={ending} opening={opening} f={f} hit={hit} /></PunchStage>;
}

function CarryArtwork({ source, standalone, cue, p }: { source: string; standalone: string; cue: string; p: number }) {
  const c = usePunchTheme();
  return <div style={{ position: 'relative', height: '100%' }}>
    <div style={{ position: 'absolute', top: 24, left: 20, width: 620, height: 230, border: `2px solid ${c.line}`, padding: '28px 31px' }}>
      <Mono>LONG CLIP</Mono><Serif style={{ fontSize: 49, marginTop: 18, opacity: 1 - .83 * p }}>{source}</Serif>
    </div>
    <div style={{ position: 'absolute', bottom: 28, right: 18, width: 555, height: 239, border: `2px solid ${c.brass}`, padding: '23px 34px', background: c.bg }}>
      <Mono>OUT OF CONTEXT</Mono>
      <Serif style={{ fontSize: 54, marginTop: 12, opacity: p, transform: `translateY(${34 * (1 - p)}px)` }}>{standalone}</Serif>
    </div>
    <div style={{ position: 'absolute', left: 58 + 236 * p, top: 216 + 119 * p, color: c.bg, background: c.brass,
      padding: '8px 17px', fontFamily: c.fonts.mono, fontSize: 22, fontWeight: 700, transform: `rotate(${Math.sin(Math.PI * p) * -11}deg)` }}>{cue}</div>
  </div>;
}

/** Carry the missing subject from a long clip into an excerpt that stands alone. */
export function CarryPrint({ source = '“That’s where it breaks.”', standalone = '“Approval breaks here.”', cue = 'APPROVAL PROCESS', hit = 15, ...props }: HitProps & { source?: string; standalone?: string; cue?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tag="MAKE THE SHORT STAND ALONE" {...props}><CarryArtwork source={source} standalone={standalone} cue={cue} p={enter(f, hit, hit + 25)} /></PunchStage>;
}

function TradeArtwork({ add, swap, p }: { add: string; swap: string; p: number }) {
  const c = usePunchTheme();
  const left = 239 + p * 145;
  const right = 239 - p * 145;
  return <div style={{ height: '100%', position: 'relative', paddingTop: 51 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 29px' }}><Mono>ADD</Mono><Mono>TRADE OUT</Mono></div>
    <svg width="844" height="316" viewBox="0 0 844 316" aria-hidden="true">
      <path d={`M47 146 H${47 + left} C${250 + left / 3} 146 330 190 421 190 S${540 - right / 3} 146 ${798 - right} 146 H798`}
        stroke={c.brass} strokeWidth="19" fill="none" strokeLinecap="round" />
      <path d={`M47 131V161 M${47 + left} 116V172 M${798 - right} 116V172 M798 131V161`} stroke={c.ink} strokeWidth="2.5" />
      <circle cx="421" cy="190" r="12" fill={c.bg} stroke={c.ink} strokeWidth="3" />
    </svg>
    <div style={{ position: 'absolute', top: 371, left: 20, right: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15 }}>
      <Serif style={{ fontSize: 51 }}>{add}</Serif><Serif style={{ fontSize: 51, textAlign: 'right', color: c.muted }}>{swap}</Serif>
    </div>
  </div>;
}

/** A continuous ribbon redistributes room between two commitments. */
export function GiveAndTake({ add = 'One extra cut', swap = 'One less revision', hit = 14, ...props }: HitProps & { add?: string; swap?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tag="SCOPE HAS TWO SIDES" {...props}><TradeArtwork add={add} swap={swap} p={enter(f, hit, hit + 23)} /></PunchStage>;
}

function TriggerArtwork({ input, outcome, p }: { input: string; outcome: string; p: number }) {
  const c = usePunchTheme();
  const reveal = Math.max(0, Math.min(1, (p - .28) / .72));
  return <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '234px 113px minmax(0,1fr)', gap: 12, alignItems: 'start', paddingTop: 137 }}>
    <div>
      <svg width="214" height="146" viewBox="0 0 214 146" aria-hidden="true">
        <path d="M19 12H195Q205 12 205 22V111Q205 121 195 121H55L30 139V121H19Q9 121 9 111V22Q9 12 19 12Z" stroke={c.brass} strokeWidth="4" fill={c.panel} />
        <path d="M46 56H165 M46 80H130" stroke={c.ink} strokeWidth="6" strokeLinecap="round" />
      </svg>
      <div style={{ marginTop: 21 }}><Mono style={{ fontSize: 25 }}>{input}</Mono></div>
    </div>
    <svg style={{ marginTop: 42 }} width="113" height="64" viewBox="0 0 113 64" aria-hidden="true">
      <path d="M4 32H106M84 10L106 32 84 54" fill="none" stroke={c.line} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 32H106M84 10L106 32 84 54" fill="none" stroke={c.brass} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - Math.min(1, p / .68)} />
    </svg>
    <div style={{ opacity: reveal, transform: `translateX(${25 * (1 - reveal)}px)`, transformOrigin: 'left center' }}>
      <svg width="280" height="146" viewBox="0 0 280 146" aria-hidden="true">
        <rect x="4" y="5" width="272" height="130" rx="11" fill={c.ink} />
        <path d="M120 36L170 70 120 104Z" fill={c.bg} />
      </svg>
      <Serif style={{ marginTop: 21, fontSize: 51, letterSpacing: '-.04em' }}>{outcome}</Serif>
    </div>
  </div>;
}

/** Turn a visible audience input into a video idea in the same shot. */
export function SmallTrigger({ input = 'ONE COMMENT', outcome = 'The next episode', hit = 13, ...props }: HitProps & { input?: string; outcome?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tone="paper" tag="LET THE AUDIENCE GIVE YOU THE IDEA" {...props}><TriggerArtwork input={input} outcome={outcome} p={enter(f, hit, hit + 24)} /></PunchStage>;
}
