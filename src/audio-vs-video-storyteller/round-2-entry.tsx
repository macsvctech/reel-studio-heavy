import React from 'react';
import {AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import {BRAND_COLORS as C, BRAND_FONTS as F, BrandCaption, BrandWatermark} from '../shared/brand';
import plan from './round-2-plan.json';

type Beat = (typeof plan.beats)[number];
type Point = [number, number];
type Gesture = {frame: number; from: Point; to: Point};
type Props = {levels: number[]; gesture: Gesture[]};
const asset = (name: string) => staticFile(`storyteller-review/${name}`);
const cap = (n: number) => Math.min(1, Math.max(0, n));
const step = (f: number, start: number, span: number, hold = 2) => cap(Math.floor((f-start)/hold)*hold/span);
const mono: React.CSSProperties = {fontFamily:F.mono, fontWeight:600, fontSize:26, letterSpacing:3, color:C.accent};
const full: React.CSSProperties = {position:'absolute', inset:0, width:'100%', height:'100%'};

const HowItSounds: React.FC<{frame:number; levels:number[]}> = ({frame, levels}) => {
  const start = plan.trace.from;
  const end = plan.trace.to;
  if (frame < start || frame >= end || !levels.length) return null;
  const w = 900, h = 138;
  const values = levels.slice(0, frame-start+1);
  const trace = values.map((db,i) => `${i === 0 ? 'M' : 'L'}${(i*w/(end-start-1)).toFixed(1)},${(h-h*cap((db+48)/48)).toFixed(1)}`).join(' ');
  return <div style={{position:'absolute',left:90,top:1155,width:w,backgroundColor:'rgba(13,31,23,.90)',padding:'17px 0 12px',borderTop:`3px solid ${C.accent}`}}>
    <div style={{...mono,display:'flex',justifyContent:'space-between',padding:'0 18px',fontSize:22}}><span>RECORDED AUDIO</span><span style={{color:C.inkMuted}}>FIXED SCALE</span></div>
    <svg width={w} height={h+20} viewBox={`0 -10 ${w} ${h+20}`} style={{display:'block'}}>
      {[.25,.5,.75,1].map(v => <path key={v} stroke={C.sage} opacity={.32} d={`M0 ${h*v} H${w}`} />)}
      <path d={trace} stroke={C.accent} strokeWidth={4} strokeLinejoin="round" fill="none" />
    </svg>
  </div>;
};

const Ink: React.FC<{frame:number; gesture:Gesture[]}> = ({frame,gesture}) => {
  if (!gesture.length || frame < gesture[0].frame || frame >= gesture.at(-1)!.frame+3) return null;
  const next = gesture.findIndex(p=>p.frame>frame);
  const a = gesture[next < 0 ? gesture.length-1 : next-1];
  const b = next < 0 ? a : gesture[next];
  const t = a === b ? 0 : step(frame,a.frame,b.frame-a.frame);
  const point = (p:Point,q:Point):Point => [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const [x0,y0] = point(a.from,b.from);
  const [x1,y1] = point(a.to,b.to);
  const s = step(frame,gesture[0].frame,8);
  const motion = `M${x0-18} ${y0} q16 -3 34 2 M${x0+16} ${y0+2} Q${Math.max(x0,x1)+48} ${(y0+y1)/2} ${x1+16} ${y1} q-16 -3 -34 -1`;
  return <svg width={1080} height={1920} style={{...full,opacity:1-step(frame,1428,9)}}>
    <path d={motion}
      pathLength={100} strokeDasharray={100} strokeDashoffset={100*(1-s)} stroke={C.bg} strokeWidth={10} fill="none" />
    <path d={motion}
      pathLength={100} strokeDasharray={100} strokeDashoffset={100*(1-s)} stroke={C.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
  </svg>;
};

const SplitSpace:React.FC<{id:string; frame:number; index:number}> = ({id,frame,index}) => {
  const fold = id === 'fold';
  const amount = step(frame,0,18);
  const park = step(frame,20,10);
  return <AbsoluteFill>
    <OffthreadVideo muted src={asset(`spatial/${id}.mp4`)} style={full} />
    {fold ? <div style={{position:'absolute',left:88+(512*amount),top:654-158*amount,width:900-520*amount,height:506+240*amount,
      border:`${4+7*(1-amount)}px solid ${C.accent}`, transformOrigin:'left center',
      transform:`perspective(800px) rotateY(${81*amount}deg)`,opacity:1-step(frame,17,8)}} />
      : index >= 4 && index < 32 && <div style={{position:'absolute', left:86, right:86, top:440,
        color:C.ink, fontFamily:F.sans, fontSize:171, fontWeight:900, textAlign:'center', lineHeight:1,
        letterSpacing:-8, backgroundColor:'rgba(13,31,23,.35)', borderBottom:`6px solid ${C.accent}`,
        transformOrigin:'50% 100%', transform:`perspective(680px) rotateX(${-86*park}deg) translateY(${16*park}px)`,
        opacity:1-step(frame,27,4)}}>UPGRADE</div>}
    <Img src={asset(`spatial/${id}/fg-${String(index).padStart(3,'0')}.png`)} style={full} />
  </AbsoluteFill>;
};

const BeatView: React.FC<Props & {beat:Beat}> = ({beat,levels,gesture}) => {
  const f = useCurrentFrame();
  const t = beat.from+f;
  const ab = beat.id === '02';
  const first = ab && f < 110;
  const wideTitle = beat.id === '05' && f < 85;
  const space = plan.spatial.find(w => w.beat === beat.id && f >= w.from && f < w.to);
  const shutStart = 1599, reopen = 1626;
  const shutter = beat.id !== '07' || t < shutStart ? 0 : t < reopen ? step(t,shutStart,4) : 1-step(t,reopen,4);
  const wide = beat.id === '03' && f >= 205 || beat.id === '06' || beat.id === '04' || beat.id === '05' && f >= 170;
  const aim = beat.id === '07' ? 43 : beat.id === '03' ? 46 : beat.id === '06' ? 51 : 46;
  const cut = 'edits' in beat ? beat.edits?.filter(x=>f>=x).length ?? 0 : 0;
  const isInset = ab || wideTitle;
  const caption = beat.captions.find(c=>f>=c.from&&f<c.to);
  const words = caption?.words.filter(word=>!(t>=1264&&t<1280&&/^upgrade\b/i.test(word)));
  const plateWindow:React.CSSProperties = isInset ? {position:'absolute',left:90,top:654,width:900,height:506} : wide ?
    {position:'absolute',left:90,top:352,width:900,height:1040,overflow:'hidden'} :
    {position:'absolute',top:90,left:0,right:0,bottom:0,overflow:'hidden'};
  return <AbsoluteFill style={{background:C.bg}}>
    <Audio src={asset(`audio-${beat.id}.wav`)} />
    {(space ? <Sequence from={space.from} durationInFrames={space.to-space.from} layout="none">
      <SplitSpace id={space.id} frame={f-space.from} index={f-space.from} />
    </Sequence> : <div style={{...plateWindow,overflow:'hidden',clipPath:shutter ? `inset(${50*shutter}% 0 ${50*shutter}% 0)` : undefined}}>
      <OffthreadVideo muted src={asset(`plate-${beat.id}.mp4`)} style={{...full,objectFit:isInset?'contain':'cover',
        objectPosition:`${aim}% 50%`,transform:!isInset&&!wide&&cut%2 ? 'scale(1.055)' : undefined,transformOrigin:'50% 2%'}} />
    </div>)}
    {ab && <>
      <div style={{position:'absolute',left:90,right:90,top:381,fontFamily:F.heading,fontWeight:700,fontSize:96,lineHeight:1.02,color:C.ink}}>
        Which would<br/>you <em style={{color:C.accent}}>skip?</em>
      </div>
      <div style={{position:'absolute',left:86,top:650,width:908,height:514,border:`4px solid ${C.accent}`,pointerEvents:'none'}} />
      <div style={{...mono,position:'absolute',left:91,top:1199}}>{first?'A / FIRST CLIP':'B / SECOND CLIP'}</div>
    </>}
    {beat.id === '03' && <HowItSounds frame={f} levels={levels} />}
    {beat.id === '06' && <Ink frame={t} gesture={gesture} />}
    {shutter>0 && <div style={{position:'absolute',left:90,right:90,top:1005,height:3,background:C.accent,opacity:shutter}} />}
    {words && words.length>0 && <BrandCaption y={ab ? 1392 : wideTitle ? 1314 : 1502} size={60} words={words.map(text=>({text}))} />}
  </AbsoluteFill>;
};

const Cut:React.FC<Props> = (props) => <AbsoluteFill>
  {plan.beats.map(beat => <Sequence key={beat.id} from={beat.from} durationInFrames={beat.to-beat.from} premountFor={0}>
    <BeatView beat={beat} {...props} />
  </Sequence>)}
  <Sequence from={plan.music.from} durationInFrames={plan.music.to-plan.music.from} layout="none">
    <Audio src={asset('bed.mp3')} trimBefore={270} volume={f=>.052*cap(f/8)*cap((plan.music.to-plan.music.from-f)/14)} />
  </Sequence>
  <Sequence from={206} durationInFrames={10} layout="none">
    <Audio src={asset('tick.mp3')} volume={.055} />
  </Sequence>
  <BrandWatermark />
</AbsoluteFill>;

registerRoot(()=><Composition id="StorytellerRound2" component={Cut} defaultProps={{levels:[],gesture:[]}} durationInFrames={1764} width={1080} height={1920} fps={30} />);
