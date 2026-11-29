// Reusable editorial argument motions. See usage.json for cue and placement context.
import { useCurrentFrame } from 'remotion';
import type { ReactNode } from 'react';
import { center, enter, Mono, Note, PunchStage, Serif, usePunchTheme, type PunchProps } from './stage';

type HitProps = PunchProps & { hit?: number };

function YesArtwork({ word, qualifier, p }: { word: string; qualifier: string; p: number }) {
  const c = usePunchTheme();
  return <div style={{ height: '100%', ...center, flexDirection: 'column', position: 'relative' }}>
    <div style={{ overflow: 'hidden', padding: '0 18px' }}><Serif style={{ fontSize: 216, letterSpacing: '-.09em', transform: `translateX(${-87 * p}px)` }}>{word}</Serif></div>
    <div style={{ position: 'absolute', left: 285, bottom: 61, borderTop: `3px solid ${c.brass}`, width: 480 * p, overflow: 'hidden' }}>
      <Serif style={{ color: c.brass, fontSize: 54, padding: '14px 0', width: 475 }}>{qualifier}</Serif>
    </div>
  </div>;
}

/** Let a reaction change meaning when its hidden qualifier appears. */
export function QualifiedYes({ word = 'YES', qualifier = 'Show me.', hit = 12, ...props }: HitProps & { word?: string; qualifier?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tag="A CLICK ISN’T TRUST" {...props}><YesArtwork word={word} qualifier={qualifier} p={enter(f, hit, hit + 14)} /></PunchStage>;
}

function AnchorArtwork({ question, topics, p }: { question: string; topics: readonly string[]; p: number }) {
  const c = usePunchTheme();
  return <div style={{ height: '100%', position: 'relative', display: 'grid', placeItems: 'center' }}>
    <div aria-hidden style={{ position: 'absolute', inset: '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', transform: `translateY(${-154 * p}px)` }}>
      {topics.slice(0, 5).map((topic, i) => <div key={i} style={{ color: c.muted, fontFamily: c.fonts.mono, fontSize: 30, borderBottom: `1px solid ${c.line}`, paddingBottom: 14 }}>{topic}</div>)}
    </div>
    <div style={{ position: 'relative', width: '100%', background: c.bg, padding: '32px 36px', borderLeft: `9px solid ${c.brass}` }}>
      <Mono>VIEWER QUESTION</Mono><Serif style={{ fontSize: 65, marginTop: 12 }}>{question}</Serif>
    </div>
  </div>;
}

/** Keep the viewer's question still while irrelevant context slides away. */
export function QuestionAnchor({ question = 'What do I say first?', topics = ['MY BACKSTORY', 'HOW I GOT HERE', 'MY WHOLE PROCESS', 'MY SETUP', 'ONE LAST THING'], hit = 8, ...props }: HitProps & { question?: string; topics?: readonly string[] }) {
  const f = useCurrentFrame();
  return <PunchStage tag="KEEP THEIR QUESTION IN FRAME" {...props}><AnchorArtwork question={question} topics={topics} p={enter(f, hit, hit + 29)} /></PunchStage>;
}

function BaitArtwork({ promised, delivered, f, hit }: { promised: string; delivered: string; f: number; hit: number }) {
  const c = usePunchTheme();
  const missed = f >= hit;
  const jolt = missed ? 22 * (1 - enter(f, hit, hit + 11)) : 0;
  return <div style={{ padding: '30px 0', transform: `translateX(${jolt}px)` }}>
    <Mono>THE PROMISE</Mono><Serif style={{ fontSize: 54, margin: '15px 0 38px' }}>{promised}</Serif>
    <div style={{ borderTop: `2px solid ${c.brass}`, paddingTop: 30 }}>
      <Mono>WHAT THE VIDEO DELIVERS</Mono><Serif style={{ fontSize: 63, marginTop: 14, color: missed ? c.muted : c.ink }}>{missed ? delivered : promised}</Serif>
    </div>
    {missed && <Mono style={{ display: 'inline-block', marginTop: 36, border: `2px solid ${c.brass}`, padding: '9px 16px' }}>≠ SAME ANSWER</Mono>}
  </div>;
}

/** Pin the promise in place while the lower answer cuts to the wrong topic. */
export function BaitCut({ promised = 'What to send a sponsor', delivered = 'Why sponsors matter', hit = 18, ...props }: HitProps & { promised?: string; delivered?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tag="DON’T CHANGE THE QUESTION" {...props}><BaitArtwork promised={promised} delivered={delivered} f={f} hit={hit} /></PunchStage>;
}

function ClaimArtwork({ overclaim, precise, evidence, evidenceLabel, p }: { overclaim: string; precise: string; evidence?: ReactNode; evidenceLabel: string; p: number }) {
  const c = usePunchTheme();
  return <div style={{ marginTop: 27, borderLeft: `4px solid ${c.brass}`, padding: '8px 26px 18px', textAlign: 'left' }}>
    <Mono>ONLY CLAIM WHAT YOU CAN SHOW</Mono>
    <div style={{ position: 'relative', height: 174, marginTop: 24, overflow: 'hidden' }}>
      <Serif style={{ position: 'absolute', inset: 0, fontSize: 62, textWrap: 'wrap', transform: `translateY(${-100 * p}%)` }}>{overclaim}</Serif>
      <Serif style={{ position: 'absolute', inset: 0, fontSize: 62, textWrap: 'wrap', color: c.brass, transform: `translateY(${100 * (1 - p)}%)` }}>{precise}</Serif>
    </div>
    <div style={{ borderTop: `1px solid ${c.line}`, paddingTop: 18, minHeight: 110 }}>
      <Mono>{evidence ? 'SOURCE' : 'ILLUSTRATIVE EXAMPLE'}</Mono>
      {evidence ?? <Note style={{ marginTop: 8 }}>{evidenceLabel}</Note>}
    </div>
  </div>;
}

/** Swap an overclaim for the smallest claim the supplied proof supports. */
export function ClaimTrim({ overclaim = '“This gets sales.”', precise = '“People asked for the link.”', evidenceLabel = 'Example proof: link requests.', evidence, hit = 16, ...props }: HitProps & { overclaim?: string; precise?: string; evidence?: ReactNode; evidenceLabel?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tone="paper" tag="PROOF / NOT PROMISE" {...props}><ClaimArtwork overclaim={overclaim} precise={precise} evidence={evidence} evidenceLabel={evidenceLabel} p={enter(f, hit, hit + 13)} /></PunchStage>;
}

function FootnoteArtwork({ headline, condition, p }: { headline: string; condition: string; p: number }) {
  const c = usePunchTheme();
  return <div style={{ position: 'relative', height: '100%', overflow: 'hidden', paddingTop: 58 }}>
    <Serif style={{ fontSize: 158, transform: `translateY(${-42 * p}px) scale(${1 - .24 * p})`, transformOrigin: 'left center' }}>{headline}<b style={{ color: c.brass }}>*</b></Serif>
    <div style={{ position: 'absolute', width: '100%', top: 421 - 205 * p, borderTop: `3px solid ${c.brass}`, paddingTop: 17, background: c.bg }}>
      <Mono>* THE ACTUAL TERM</Mono>
      <Serif style={{ fontSize: 60 * (.55 + .45 * p), marginTop: 14, color: c.ink }}>{condition}</Serif>
    </div>
  </div>;
}

/** Lift a material condition to the same emphasis as the offer. */
export function FootnoteLift({ headline = 'FREE', condition = 'Email required', hit = 15, ...props }: HitProps & { headline?: string; condition?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tone="paper" tag="MAKE THE TERMS VISIBLE" {...props}><FootnoteArtwork headline={headline} condition={condition} p={enter(f, hit, hit + 16)} /></PunchStage>;
}

function PressArtwork({ asks, f, hit }: { asks: readonly string[]; f: number; hit: number }) {
  const c = usePunchTheme();
  const options = asks.length ? asks.slice(0, 4) : ['Get it'];
  const index = Math.min(options.length - 1, Math.floor(Math.max(0, f - hit + 14) / 14));
  const snap = f >= hit ? Math.exp(-((f - hit) % 14) / 3) : 0;
  return <div style={{ height: '100%', ...center, flexDirection: 'column', gap: 37 }}>
    <div style={{ display: 'flex', gap: 12 }}>{options.map((_, i) => <div key={i} style={{ width: 120, height: 7, background: i <= index ? c.brass : c.line }} />)}</div>
    <div style={{ padding: '28px 50px', minWidth: 600, textAlign: 'center', border: `3px solid ${c.brass}`, background: c.panel, transform: `scale(${1 - .065 * snap})` }}>
      <Serif style={{ fontSize: 65 }}>{options[index]}</Serif>
    </div>
    <Mono>ASK {index + 1} OF {options.length}</Mono>
  </div>;
}

/** Repeated press in the same spot reveals extra demands, one at a time. */
export function FrictionPress({ asks = ['Get the guide', 'Create account', 'Check your inbox'], hit = 14, ...props }: HitProps & { asks?: readonly string[] }) {
  const f = useCurrentFrame();
  return <PunchStage tag="EVERY EXTRA STEP IS ANOTHER ASK" {...props}><PressArtwork asks={asks} f={f} hit={hit} /></PunchStage>;
}

function VerbsArtwork({ distractors, winner, p, q }: { distractors: readonly [string, string]; winner: string; p: number; q: number }) {
  const c = usePunchTheme();
  return <div style={{ position: 'relative', width: '100%', height: '100%', ...center }}>
    {distractors.map((word, i) => <Serif key={i} style={{ position: 'absolute', top: 98 + i * 252, color: c.muted, opacity: 1 - q,
      fontSize: 93, textDecoration: q > 0 ? 'line-through' : undefined, transform: `translateX(${(i === 0 ? -1 : 1) * (178 * (1 - p) + q * 450)}px) rotate(${i === 0 ? -7 : 7}deg)` }}>{word}</Serif>)}
    <Serif style={{ zIndex: 1, textAlign: 'center', color: c.brass, transform: `scale(${1 + .1 * q})`, fontSize: 92 }}>{winner}</Serif>
  </div>;
}

/** Let three commands compete, then remove everything except one actionable verb. */
export function VerbCollision({ distractors = ['Follow', 'Book a call'], winner = 'Copy the line', hit = 21, ...props }: HitProps & { distractors?: readonly [string, string]; winner?: string }) {
  const f = useCurrentFrame();
  return <PunchStage tag="ONE NEXT STEP" {...props}><VerbsArtwork distractors={distractors} winner={winner} p={enter(f, 0, hit)} q={enter(f, hit, hit + 13)} /></PunchStage>;
}
