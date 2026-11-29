import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";

const root = resolve(import.meta.dirname, "..");
const project = "audio-vs-video-storyteller";
const folder = join(root, "src", project);
const out = join(root, "out", project);
const raw = JSON.parse(readFileSync(join(root, "public/recordings/Is Audio Really More Important Than Video__1080p.words.json"), "utf8"));
const fps = 30;
const sf = (seconds) => Math.round(seconds * fps);
const otherStarts = new Map([[376977, 376920], [376857, 377255], [397797, 398330]]);
const ranges = [
  {id:"01", source:[655,710], aim:{x:41,y:50}, title:"Which one would you stop watching?", note:"First word immediately. A short stepped punch-in and a still from the real demo, not a replacement for the sound comparison.", checks:[4,28]},
  {id:"02", source:[162,356], compareAt:9.075733, preservePicture:true, title:"Hear the original A/B", note:"Both original clips retain their picture, native audio levels and source transition. No score or added effects under either.", checks:[60,165,166,174,232]},
  {id:"03", source:[8611,9173], aim:{x:47,y:50}, editsAt:[289.745,292.465,295.445,298.445,302.145], title:"Don’t make the viewer turn you up", note:"The real quiet-voice and loud-music example plays as recorded. The turn to “that’s your fault” stays on the face.", checks:[329,412,468,543,702,789]},
  {id:"04", source:[6923,7092], aim:{x:48,y:50}, editsAt:[233.912], title:"No camera fixes that", note:"Stay on Vic for the sharpest line. No overlay and no score."},
  {id:"05", source:[11228,11582], aim:{x:44,y:50}, insetAt:[374.7744,377.110067], editsAt:[380.877,383.717], title:"Put the camera upgrade on hold", note:"The baked-in title is shown wide so its words aren’t cut off. Then keep both qualifiers: a small channel and a small budget. The low bed drops before “on hold.”", checks:[995,1040,1066,1176,1290]},
  {id:"06", source:[11907,12120], aim:{x:40,y:50}, editsAt:[400.677], title:"Mic closer. Quiet room. Soften the echo.", note:"Let his actual mic-distance gesture carry the point. One stepped reframe into the quiet-room tip."},
  {id:"07", source:[13074,13291], aim:{x:43,y:50}, editsAt:[440.697], dropAt:[437.537,438.417], title:"Try the eyes-closed test", note:"Picture drops to deep pine on “closed”; the voice and captions stay. Face returns on “then” and holds through the final question.", checks:[1600,1610,1628,1755]},
];

function captions(start, end, breaks) {
  const words = raw.map((w) => ({...w, start:sf((otherStarts.get(w.startMs) ?? w.startMs) / 1000)-start, end:sf(w.endMs/1000)-start}))
    .filter((w) => /[\p{L}\p{N}]/u.test(w.text) && w.start >= -1 && w.start < end-start);
  const groups=[];
  let row=[];
  const close=()=>{if(row.length){groups.push(row);row=[]}};
  for (const w of words){
    const previous=row[row.length-1];
    if(previous && (row.length===3 || row.map(v=>v.text).join(" ").length+1+w.text.length>23 ||
      w.start-previous.end>8 || /[,.!?][”']?$/.test(previous.text) ||
      breaks.some(cut=>previous.start<cut && w.start>=cut))) close();
    row.push(w);
  }
  close();
  return groups.map((g,i)=>({
    from:Math.max(0,g[0].start),
    to:Math.min(end-start,g[g.length-1].end+3,groups[i+1]?.[0].start??Infinity),
    words:g.map(w=>w.text),
  })).filter(c=>c.to>c.from);
}

let total=0;
const beats=ranges.map(({source, compareAt, editsAt, insetAt, dropAt, ...b})=>{
  const [start,end]=source, from=total;
  total+=end-start;
  const relative=(a)=>a.map(t=>sf(t)-start);
  const compare=compareAt===undefined ? undefined : sf(compareAt)-start;
  const inset=insetAt&&relative(insetAt), drops=dropAt&&relative(dropAt);
  return {...b,sourceFrame:start,from,to:total,compare,inset,drops,edits:editsAt&&relative(editsAt),
    captions:captions(start,end,[...inset??[],...drops??[],...compare===undefined?[]:[compare]])};
});
const verdict=beats.find(b=>b.id==="05");
const music={from:verdict.from+sf(380.877)-verdict.sourceFrame,to:verdict.from+sf(384.077)-verdict.sourceFrame};
const plan={fps,proofFrame:sf(10.3),music,beats};
writeFileSync(join(folder,"plan.json"),JSON.stringify(plan,null,2)+"\n");
mkdirSync(out,{recursive:true});
writeFileSync(join(out,"storyboard.html"),readFileSync(join(folder,"storyboard.html"),"utf8")
  .replace("__STORYBOARD_BEATS__",JSON.stringify(beats.map(({id,from,to,title,note})=>({id,from,to,title,note}))).replaceAll("<","\\u003c")));

const study=readFileSync(join(root,"hyperframes/rve-templates/hand-drawn-callout/index.html"),"utf8")
  .replace("width=1080, height=1920","width=device-width, initial-scale=1")
  .replace("HYPERFRAMES // HAND-DRAWN CALLOUT","OPTION / HAND-DRAWN CALLOUT")
  .replace('Hold viewers past <span class="focus-word" id="target">3.0 sec</span> before the cut.',
    'Pick the <span class="focus-word" id="target">quietest room</span> you have.')
  .replace("Transparent MOV layer · composites cleanly over talking head","Motion study only · not placed over the audio proof")
  .replaceAll("#e8a365","#d3b277")
  .replace("tl.seek(0);", "tl.repeat(-1).repeatDelay(1.4).play(0);")
  .replace("</style>",`#root{transform:scale(var(--s,0.25));transform-origin:0 0}body{position:relative}.mark{position:absolute;right:86px;top:298px;border:1px solid #d3b27777;padding:8px 18px;border-radius:999px;font:600 20px 'JetBrains Mono',monospace;color:#f4f1e1c2}</style>`)
  .replace('<div class="card">','<div class="mark">anshuman3kdka.in</div><div class="card">')
  .replace('function layoutCallout()', `const resize=()=>document.documentElement.style.setProperty('--s',Math.min(innerWidth/1080,innerHeight/1920));resize();addEventListener('resize',resize);
      function layoutCallout()`)
  .replace("const cx = (r.left + r.right) / 2;", "const s=Number(document.documentElement.style.getPropertyValue('--s')); const cx = (r.left + r.right) / (2*s);")
  .replace("(r.top + r.bottom) / 2", "(r.top + r.bottom) / (2*s)")
  .replace("r.width *", "r.width / s *").replace("r.height *", "r.height / s *");
writeFileSync(join(out,"hyperframes-callout.html"),study);
console.log(`Board plan: ${total} frames / ${(total/fps).toFixed(2)} seconds`);
