// Reusable comparison and closing motions. See usage.json for cue and placement context.
import { useId, type ReactNode } from 'react';
import { useCurrentFrame } from 'remotion';
import { enter, Mono, Note, PunchStage, usePunchTheme, type PunchProps } from './stage';

type StripFrame = { label: string; detail: string; media?: ReactNode };
const sample: readonly [StripFrame, StripFrame, StripFrame] = [
  { label: 'What they saw', detail: 'A generic thumbnail' },
  { label: 'What changed', detail: 'A concrete outcome' },
  { label: 'What to test', detail: 'Show it, then ask' },
];

function StripRow({ item, i, p }: { item: StripFrame; i: number; p: number }) {
  const c = usePunchTheme();
  return <div style={{ display: 'grid', gridTemplateColumns: '194px 1fr', alignItems: 'center', gap: 34, minHeight: 156,
    borderTop: `1px solid ${c.line}`, transform: `translateX(${(1 - p) * 50}px)`, opacity: p }}>
    <div style={{ position: 'relative', height: 123, overflow: 'hidden', background: c.panel, border: `1px solid ${c.line}` }}>
      {item.media ?? <svg width="194" height="123" viewBox="0 0 194 123" aria-hidden="true">
        <path d={`M20 ${91 - 15 * i} H${102 + 20 * i} M20 ${70 - 15 * i} H${152 - 14 * i}`} stroke={c.muted} strokeWidth={4} strokeLinecap="round" />
        <circle cx={147 - 35 * i} cy={40 + 7 * i} r={12} fill={c.brass} />
      </svg>}
    </div>
    <div><Mono>0{i + 1} / {item.label}</Mono><Note style={{ color: c.ink, marginTop: 12, fontSize: 40 }}>{item.detail}</Note></div>
  </div>;
}

/** A shot-by-shot contact sheet; accepts real screenshots or clips in `media`. */
export function MotionStrip({ frames = sample, ...props }: PunchProps & { frames?: readonly [StripFrame, StripFrame, StripFrame] }) {
  const frame = useCurrentFrame();
  return <PunchStage tag="THREE MOMENTS" {...props}>
    <div style={{ paddingTop: 36 }}>{frames.map((item, i) => <StripRow key={i} item={item} i={i} p={enter(frame, i * 10, i * 10 + 17)} />)}</div>
  </PunchStage>;
}

function Stencil({ line1, line2, progress }: { line1: string; line2: string; progress: number }) {
  const id = useId();
  const c = usePunchTheme();
  const x = 30 + 780 * progress;
  return <svg width="844" height="530" viewBox="0 0 844 530" role="img" aria-label={`${line1} ${line2}`}>
    <defs><clipPath id={id}><rect x={26} y={97} width={790 * progress} height={346} /></clipPath></defs>
    <path d="M30 104H810 M30 430H810" stroke={c.line} />
    <g clipPath={`url(#${id})`}>
      <text x={422} y={240} textAnchor="middle" fontFamily={c.fonts.heading} fontSize="86" fontWeight="700"
        textLength={Math.min(758, line1.length * 52)} lengthAdjust="spacingAndGlyphs" fill={c.ink}>{line1}</text>
      <text x={422} y={353} textAnchor="middle" fontFamily={c.fonts.headingItalic} fontSize="93" fontStyle="italic"
        textLength={Math.min(758, line2.length * 48)} lengthAdjust="spacingAndGlyphs" fill={c.brass}>{line2}</text>
    </g>
    {progress < 1 && <path d={`M${x} 103v328`} stroke={c.brass} strokeWidth="4" />}
  </svg>;
}

/** Two-line mask reveal for the one phrase worth holding on. */
export function RuleStencil({ line1 = 'Keep the', line2 = 'promise.', ...props }: PunchProps & { line1?: string; line2?: string }) {
  const frame = useCurrentFrame();
  return <PunchStage tone="paper" tag="THE TAKEAWAY" {...props}><Stencil line1={line1} line2={line2} progress={enter(frame, 0, 29)} /></PunchStage>;
}
