import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';

const home = resolve(import.meta.dirname, '..');
const source = join(home, 'src/audio-vs-video-storyteller');
const out = join(home, 'out/audio-vs-video-storyteller/round-2');
const read = (name) => readFileSync(join(source, name), 'utf8');
const r1 = JSON.parse(read('plan.json'));
const first = (id) => r1.beats.find((b) => b.id === id);
const beats = [
  {...first('02'), from:0, to:194, title:'Judge live A/B', note:'Two original clips, one fixed frame. The header sets a test but doesn’t give away the answer.', checks:[0,4,85,106,110,116,154,193]},
  {...first('01'), from:194, to:249, title:'The frame folds behind Vic', note:'The spoken question follows the actual evidence. The brass edge passes behind his shoulder.', checks:[194,200,207,219,227,246]},
  {...first('03'), note:'Watch the real audio trace build. The same scale makes the difference visible without changing what you hear.', checks:[272,330,410,453,501,531,702,779,789]},
  {...first('04'), note:'No graphics, music or effects on this line; facial expression carries it.', checks:[811,895,945]},
  {...first('05'), inset:[0,85], note:'The baked-in title stays whole. The big UPGRADE word behind Vic folds out on “hold.”', checks:[980,995,1040,1066,1157,1264,1274,1280,1286,1299]},
  {...first('06'), note:'One hand-drawn bracket traces his real mic-distance gesture.', checks:[1334,1367,1382,1395,1420,1435,1440,1500]},
  {...first('07'), note:'The image shutters on “closed,” his voice keeps playing, then the picture opens on “then.”', checks:[1547,1596,1599,1601,1610,1626,1629,1755]},
];
beats[0].captions = beats[0].captions.map((c) => c.from < 110 ? {...c,to:Math.min(110,c.to)} : c).filter((c) => c.to > c.from);
const spatial = [
  {id:'fold', beat:'01', from:0, to:55, crop:{x:556,width:608}},
  {id:'upgrade', beat:'05', from:280, to:318, crop:{x:580,width:608}},
];
const plan = {...r1, round:2, beats, spatial, music:{...r1.music,to:1262}, trace:{beat:'03', from:23, to:252}};
writeFileSync(join(source,'round-2-plan.json'),JSON.stringify(plan,null,2)+'\n');
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'storyboard.html'),read('storyboard.html')
  .replace('Round 1 /','Round 2 /')
  .replace('Start with the question and a real frame from the demo. Hear the two original clips back to back. Then try the eyes-closed test yourself.','Start with the real comparison. Watch the frame fold behind Vic, the recorded audio trace build, and the picture shutter on “closed.” Every move below is in the cut.')
  .replace(/  <h2 class="heading">Brand & motion<\/h2>[\s\S]+?(?=  <div class="panel" id="review">)/,'')
  .replace(/  \$\('full'\)\.onclick[\s\S]+?(?=  \$\('general'\))/,'  $(\'full\').onclick=()=>play();\n')
  .replace("project+':round1'","project+':round2'").replace('project,round:1','project,round:2')
  .replace("project+'-round1.json'","project+'-round2.json'")
  .replace("$('submit').onclick=async()=>{", "$('submit').onclick=async()=>{if(location.protocol==='file:'){$('download').click();$('status').textContent='Notes downloaded. Drop the file into chat to share your review.';return;}")
  .replace('__STORYBOARD_BEATS__',JSON.stringify(beats.map(({id,from,to,title,note})=>({id,from,to,title,note}))).replaceAll('<','\\u003c')));
