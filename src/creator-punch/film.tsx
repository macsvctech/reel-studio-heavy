import type { ComponentType } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { BRAND_COLORS, BRAND_FONTS, BrandWatermark, SOUND_LEADS } from '../shared/brand';
import {
  BaitCut, CarryPrint, ClaimTrim, FootnoteLift, FrictionPress, GiveAndTake, MotionStrip,
  QualifiedYes, QuestionAnchor, RuleStencil, ShadowFirst, SmallTrigger, TearOut, VerbCollision,
  PunchBrandProvider, usePunchTheme, V2_TEMPLATE_USAGE, type PunchBrand, type PunchProps,
} from '../templates/v2';
import meta from './beats.json';

export type CreatorSound = 'tick-soft.mp3' | 'bass-tap.mp3' | 'tape-pull.mp3' | 'whoosh-soft.mp3';
type Beat = {
  id: string; name: string; chapter: string; frames: number; line: string; use: string; hit: number;
  Component: ComponentType<PunchProps & { hit?: number }>;
  cue?: { file: CreatorSound; frame: number; volume: number };
};
type TemplateId = keyof typeof V2_TEMPLATE_USAGE;
const graphics: Record<TemplateId, Beat['Component']> = {
  'qualified-yes': QualifiedYes, 'question-anchor': QuestionAnchor, 'tear-out': TearOut, 'bait-cut': BaitCut,
  'shadow-first': ShadowFirst, 'claim-trim': ClaimTrim, 'carry-print': CarryPrint, 'small-trigger': SmallTrigger,
  'give-and-take': GiveAndTake, 'footnote-lift': FootnoteLift, 'friction-press': FrictionPress, 'verb-collision': VerbCollision,
  'motion-strip': MotionStrip, 'rule-stencil': RuleStencil,
};
const isSound = (file: string): file is CreatorSound => ['tick-soft.mp3', 'bass-tap.mp3', 'tape-pull.mp3', 'whoosh-soft.mp3'].includes(file);
const isTemplateId = (id: string): id is TemplateId => Object.hasOwn(V2_TEMPLATE_USAGE, id);
export const CREATOR_BEATS: readonly Beat[] = meta.map((item) => {
  if (!isTemplateId(item.id)) throw new Error(`Missing v2 template: ${item.id}`);
  const { name, line, use } = V2_TEMPLATE_USAGE[item.id];
  return {
    ...item, name, line, use,
    Component: graphics[item.id],
    cue: item.cue && isSound(item.cue.file) ? { ...item.cue, file: item.cue.file } : undefined,
  };
});
export const getCreatorBeats = (ids?: readonly string[]) => ids?.length ? CREATOR_BEATS.filter(({ id }) => ids.includes(id)) : CREATOR_BEATS;
export const creatorDuration = (ids?: readonly string[]) => getCreatorBeats(ids).reduce((sum, item) => sum + item.frames, 0);
export const CREATOR_DURATION = creatorDuration();

export type CreatorFilmProps = {
  brand?: PunchBrand;
  ids?: readonly string[];
  sound?: boolean;
  showWatermark?: boolean;
  faceGuide?: boolean;
  audioSources?: Record<CreatorSound, string>;
};

function FaceGuide() {
  return <AbsoluteFill style={{ background: BRAND_COLORS.bgSoft, pointerEvents: 'none' }}>
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" aria-label="Illustrative talking-head framing, not footage">
      <path d="M112 1576C126 1135 235 965 420 924H660C845 965 954 1135 968 1576Z" fill={BRAND_COLORS.forest} stroke={BRAND_COLORS.ruleGold} strokeWidth="3" />
      <ellipse cx="540" cy="722" rx="172" ry="212" fill={BRAND_COLORS.surfaceElevated} stroke={BRAND_COLORS.ruleGold} strokeWidth="3" />
      <path d="M217 679H862" stroke={BRAND_COLORS.sage} strokeWidth="2" strokeDasharray="8 9" />
      <text x="540" y="654" textAnchor="middle" fill={BRAND_COLORS.ink} fontFamily={BRAND_FONTS.mono} fontSize="25">ILLUSTRATIVE EYE LINE</text>
    </svg>
  </AbsoluteFill>;
}

export function CreatorPunchFilm({ brand, ...props }: CreatorFilmProps) {
  return <PunchBrandProvider brand={brand}><CreatorPunchContent {...props} /></PunchBrandProvider>;
}

function CreatorPunchContent({ ids, sound = true, showWatermark = true, faceGuide = false, audioSources }: Omit<CreatorFilmProps, 'brand'>) {
  const selection = getCreatorBeats(ids);
  const theme = usePunchTheme();
  return <AbsoluteFill>
    {faceGuide && <FaceGuide />}
    {selection.map(({ id, Component, frames, chapter, hit, name, cue }, i) => {
      const start = selection.slice(0, i).reduce((sum, beat) => sum + beat.frames, 0);
      const offset = cue ? Math.max(0, cue.frame - SOUND_LEADS[cue.file].leadFrames) : 0;
      return <Sequence key={id} from={start} durationInFrames={frames} name={name} premountFor={0}>
        <Component tag={chapter} hit={hit} layout={faceGuide ? 'overlay' : 'insert'} />
        {!faceGuide && <div style={{ position: 'absolute', left: 90, top: 1483, fontFamily: theme.fonts.mono, fontSize: 23, letterSpacing: '.13em', color: theme.muted }}>
          {String(CREATOR_BEATS.findIndex((item) => item.id === id) + 1).padStart(2, '0')} / {name.toUpperCase()}
        </div>}
        {sound && cue && <Sequence from={offset} durationInFrames={Math.min(frames - offset, SOUND_LEADS[cue.file].durationFrames + 1)}>
          <Audio src={audioSources?.[cue.file] ?? staticFile(`sound pack/${cue.file}`)} volume={cue.volume} />
        </Sequence>}
      </Sequence>;
    })}
    <BrandWatermark enabled={showWatermark} />
  </AbsoluteFill>;
}
