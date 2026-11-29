// Publish Round 1 to the same address for every review, with remote or offline notes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = join(root, "out", "audio-vs-video-60");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const plan = json(join(root, "src/audio-vs-video-60/plan.json"));
const verification = json(join(out, "verification.json"));
const clip = (id) => `storyboard-clips/beat-${id}.mp4`;
const preview = "listening-seat-60-preview.mp4";
for (const path of [preview, ...plan.beats.map(({ id }) => clip(id)), "storyboard-clips/depth-pass.mp4", "storyboard-clips/matte-pass.mp4"]) {
  if (!existsSync(join(out, path))) throw new Error(`Finish the Modal review render first: ${path}`);
}
const esc = (value) => String(value).replace(/[&<>"']/g, (letter) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[letter]);
const embedded = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
const time = (f) => `${String(Math.floor(f / 1800)).padStart(2, "0")}:${((f % 1800) / 30).toFixed(2).padStart(5, "0")}`;
const options = ["Keep", "Maybe", "Drop"];
const head = (beat) => `<span class="mono cue-no">${beat.id}</span><span><b>${esc(beat.title)}</b><small>${time(beat.from)} – ${time(beat.to)}</small></span>`;

const styles = `
  :root{color-scheme:dark;--pine:#0d1f17;--ground:#101b15;--surface:#1a2a22;--card:#20352a;--paper:#f4f1e1;--sage:#a3b6a7;--gold:#d3b277;--line:#365043} *{box-sizing:border-box}[hidden]{display:none!important}
  body{margin:0;background:var(--ground);color:var(--paper);font:16px/1.52 system-ui,sans-serif} button,input,textarea{font:inherit} a{color:var(--gold)} button,input,textarea{color:inherit}
  .wrap{max-width:1470px;margin:auto;padding:0 clamp(18px,4.6vw,74px) 48px}.mono,.tag,.heading-meta{font:600 .72rem/1.45 'JetBrains Mono',Consolas,monospace;letter-spacing:.12em;text-transform:uppercase}.tag,.gold{color:var(--gold)}
  header{border-bottom:1px solid var(--line);padding:34px 0 24px;display:flex;justify-content:space-between;align-items:end;gap:20px}h1,h2,h3,p{margin:0}h1,h2,h3{font-family:Georgia,serif;font-weight:700;line-height:1.1}h1{font-size:clamp(44px,6.8vw,92px);letter-spacing:-.06em;margin-top:10px}h2{font-size:clamp(31px,4.5vw,54px);letter-spacing:-.045em;margin:6px 0 13px}h3{font-size:26px;letter-spacing:-.025em}.muted,small{color:var(--sage)}
  .heading-meta{text-align:right;color:var(--sage);white-space:nowrap}.tabs{position:sticky;top:0;z-index:3;background:#101b15f4;backdrop-filter:blur(8px);display:flex;align-items:center;gap:16px;border-bottom:1px solid var(--line);padding:11px 0;flex-wrap:wrap}.tabs a{color:var(--sage);font-size:.82rem;text-decoration:none}.tabs a:first-child{color:var(--paper)}#status{margin-left:auto;color:var(--gold)}
  .intro{max-width:67ch;padding:25px 0}.stage{display:grid;align-items:start;grid-template-columns:minmax(300px,3fr) minmax(270px,2.25fr);gap:20px}.panel{background:var(--surface);border:1px solid var(--line);border-radius:16px;min-width:0}.player{padding:16px;text-align:center;background:radial-gradient(ellipse,#23382d 0%,#141f18 60%,#0d1b14)}.player video{max-width:100%;height:min(60vh,700px);min-height:280px;max-height:100%;aspect-ratio:9/16;background:#050805;border-radius:7px}.player-meta{display:flex;align-items:center;justify-content:space-between;margin-top:10px;gap:8px;text-align:left}
  button,.solid{display:inline-flex;justify-content:center;align-items:center;gap:6px;border:1px solid var(--line);background:var(--card);border-radius:8px;cursor:pointer;padding:7px 12px;font-size:.86rem;text-decoration:none}button:hover,.solid:hover{border-color:var(--gold)}button:focus-visible,a:focus-visible,textarea:focus-visible{outline:2px solid var(--gold);outline-offset:2px}button[aria-pressed=true],.primary{color:#142018;background:var(--gold);border-color:var(--gold);font-weight:700}
  .cue-list{list-style:none;padding:0;margin:0;border-top:1px solid var(--line)}.cue-list button{width:100%;text-align:left;justify-content:flex-start;gap:14px;border-radius:0;border:0;border-bottom:1px solid var(--line);background:transparent;padding:11px 13px}.cue-list button[aria-pressed=true]{background:#2b3e2c;color:var(--paper);box-shadow:inset 3px 0 var(--gold)}.cue-list small{display:block;font:.72rem/1.5 Consolas,monospace}.cue-list li:last-child button{border-radius:0 0 15px 15px}.cue-no{min-width:2em;color:var(--gold)}.cue-head{padding:14px 14px 11px}
  .section{margin-top:56px;scroll-margin-top:70px}.selected{padding:15px 18px;margin-top:16px;border-left:3px solid var(--gold);min-height:120px}.selected p{margin-top:7px}.cards{margin-top:13px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px}.card{padding:17px;display:grid;gap:10px;align-content:start}.card.is-watched{border-color:var(--gold)}.card .mono{font-size:.68rem}.card p{margin:0}.said{font-family:Georgia,serif;color:var(--gold);font-size:1.08rem}.rating{display:flex;gap:7px;flex-wrap:wrap}.card textarea, .review textarea{width:100%;background:#101b15;border:1px solid var(--line);border-radius:7px;padding:9px 10px;min-height:88px;resize:vertical}.card textarea::placeholder,.review textarea::placeholder{color:var(--sage)}.card .tool{color:var(--sage);font-size:.82rem}
  .bench{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px;margin-top:14px}.bench video{width:min(100%,225px);display:block;margin:auto;background:#101b15;aspect-ratio:9/16;border-radius:7px}.compare{position:relative;margin:auto;width:min(100%,225px);aspect-ratio:9/16;border-radius:7px;overflow:hidden;background:#101b15}.compare img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.compare .over{clip-path:inset(0 calc(100% - var(--split)) 0 0)}.compare .line{position:absolute;left:var(--split);width:2px;background:var(--gold);height:100%}.compare small{position:absolute;bottom:7px;background:#101b15e0;padding:4px 6px;color:var(--paper)}.compare small:first-of-type{left:6px}.compare small:last-of-type{right:6px}input[type=range]{width:min(100%,225px);margin:auto;accent-color:var(--gold)}
  .tags{display:flex;gap:8px;flex-wrap:wrap}.tags span{background:var(--ground);border:1px solid var(--line);padding:5px 7px;border-radius:5px}.samples{display:grid;gap:10px}.sample{display:flex;gap:7px;align-items:center}.sw{width:28px;height:28px;border-radius:4px;border:1px solid #7a968477;flex-shrink:0}.preview-iframe{width:100%;max-width:250px;aspect-ratio:9/16;border:1px solid var(--line);margin:auto;border-radius:7px;display:block}.review{padding:24px;display:grid;gap:12px}.review-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.sources{display:flex;gap:13px;flex-wrap:wrap;font-size:.85rem;margin-top:14px}.notice{border:1px solid var(--line);background:var(--pine);border-radius:9px;padding:10px;font-size:.9rem}
  @media(max-width:800px){.stage{grid-template-columns:1fr}header{align-items:start;flex-direction:column}.heading-meta{text-align:left}.player video{height:min(62vh,660px)}.tabs{gap:9px}.tabs a{font-size:.77rem}.mono{letter-spacing:.07em}} @media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
`;

const markup = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Listening Seat · Storyboard</title><style>${styles}</style></head>
<body><div class="wrap">
<header><div><div class="tag">Reel Studio / Heavy-stack test / Round 1</div><h1>The Listening Seat</h1></div><div class="heading-meta">60.000 s · 1,800 frames<br>1080×1920 master target<br>540×960 review cut</div></header>
<nav class="tabs" aria-label="Storyboard sections"><a href="#watch">Watch</a><a href="#beats">Rate beats</a><a href="#bench">VFX passes</a><a href="#templates">Templates</a><a href="#review">Submit notes</a><span class="mono" id="status" role="status">0 of 7 reviewed</span></nav>
<p class="intro">One seat, two ways to lose a listener. The 48.77-second take plays at 1×. For the last 11.23 seconds, hear the same line twice and leave with one fix. This is the watermarked review cut, not the final export.</p>
<section class="stage" id="watch" aria-label="Playable storyboard">
  <div class="panel player"><video id="movie" src="${preview}" controls playsinline preload="metadata" aria-label="60-second playback"></video>
  <div class="player-meta"><span class="mono" id="playing">Full 60-second cut</span><button id="full" type="button">Full cut</button></div></div>
  <div><div class="panel"><div class="cue-head"><span class="tag">Sequence / exact frames</span></div><ol class="cue-list">${plan.beats.map((beat) => `<li><button type="button" data-play="${beat.id}" aria-pressed="false">${head(beat)}</button></li>`).join("")}</ol></div>
  <div class="panel selected" id="selected"><div class="tag">What to watch for</div><p>See whether the occlusion reads, then listen at normal volume. The picture and words match between samples A and B.</p></div></div>
</section>
<section class="section" id="beats"><div class="tag">01 / Director's notes</div><h2>Keep what earns its frame.</h2><button id="unreviewed" type="button" aria-pressed="false">Unreviewed only</button>
<div class="cards">${plan.beats.map((beat) => `<article class="panel card" data-beat-card="${beat.id}"><div class="mono gold">Beat ${beat.id} / f${beat.from}–${beat.to - 1}</div><h3>${esc(beat.title)}</h3><p class="said">“${esc(beat.said)}”</p><p>${esc(beat.visual)}</p><p class="tool"><b>Sound:</b> ${esc(beat.sound)}<br><b>Tools:</b> ${esc(beat.tools)}</p><div class="rating"><button type="button" data-play="${beat.id}">Play beat</button>${options.map((opt) => `<button type="button" data-rate="${opt}" data-for="${beat.id}" aria-pressed="false">${opt}</button>`).join("")}</div><label class="mono" for="notes-${beat.id}">Notes for beat ${beat.id}</label><textarea id="notes-${beat.id}" data-note="${beat.id}" maxlength="2000" placeholder="What would you change?"></textarea></article>`).join("")}</div>
</section>
<section class="section" id="bench"><div class="tag">02 / Shot Lab · no Color Lab session</div><h2>See what the GPU actually did.</h2>
<div class="tags mono"><span>${esc(verification.prep.gpu)}</span><span>${esc(verification.prep.matte_workflow.startsWith("sam3") ? "SAM 3 + BEN2" : "SAM 2.1 + BEN2")}</span><span>OptiX / AgX on CG</span><span>Video Depth Anything</span></div>
<div class="bench">
  <article class="panel card"><span class="tag">A / Cutout pass</span><h3>Behind the shoulders</h3><video src="storyboard-clips/matte-pass.mp4" controls muted playsinline preload="metadata" aria-label="Tracked speaker matte"></video><p class="muted">White protects the speaker; black lets the chair render behind him. The final RGB comes from the original plate.</p></article>
  <article class="panel card"><span class="tag">B / Relative depth</span><h3>Where the room falls away</h3><video src="storyboard-clips/depth-pass.mp4" controls muted playsinline preload="metadata" aria-label="Video Depth Anything map"></video><p class="muted">Depth is relative, not measured in metres. The light and blur are stronger on far surfaces.</p></article>
  <article class="panel card"><span class="tag">C / Plate comparison</span><h3>Raw room vs depth pass</h3><div class="compare" id="compare" style="--split:50%"><img src="storyboard-clips/room-0.jpg" alt="Original room"><img class="over" src="storyboard-clips/room-1.jpg" alt="Depth-treated room"><span class="line"></span><small>Depth</small><small>Raw</small></div><input id="split" aria-label="Original and depth comparison" type="range" min="0" max="100" value="50"><p class="muted">Drag to see the change on the wall without regrading the face.</p></article>
</div>
<div class="notice" style="margin-top:14px"><b>Validation:</b> ${esc(verification.demo.difference_lu)} LU between the two rendered audio samples · max narration offset ${esc(verification.narration.max_abs_offset_ms)} ms in five measured windows. No restoration or film grade on the original speaking plate.</div>
<p class="sources"><a href="https://ai.meta.com/research/sam2">SAM 2</a><a href="https://huggingface.co/PramaLLC/BEN2">BEN2</a><a href="https://docs.blender.org/manual/en/latest/render/cycles/render_settings/film.html">Cycles transparency</a><a href="https://github.com/DepthAnything/Video-Depth-Anything">Video Depth Anything</a><a href="https://github.com/IceClear/SeedVR2">SeedVR2 · archival only here</a><a href="https://docs.acescentral.com/background/about-aces-2">ACES 2 · future grade</a></p>
</section>
<section class="section" id="templates"><div class="tag">03 / Locked brand & motion choices</div><h2>Pick a tool, not a new brand.</h2>
<div class="bench"><article class="panel card"><h3>Brand Lab · locked</h3><div class="samples">${[["#0d1f17","Deep pine"],["#f4f1e1","Parchment"],["#d3b277","Brass"],["#7a9684","Sage"]].map(([color, label]) => `<div class="sample"><span class="sw" style="background:${color}"></span><span>${label}</span></div>`).join("")}</div><p class="muted">Libre Baskerville, Inter and JetBrains Mono. Locked captions and watermark stay on in preview.</p><button type="button" data-play="01">Play brand captions</button></article>
<article class="panel card"><h3>Remotion / RVE</h3><p>Editorial lower third on the first direct-to-camera section. The closing RuleStencil holds one fix, not a sales CTA.</p><button type="button" data-play="02">Play the lower third</button><button type="button" data-play="07">Play RuleStencil</button></article>
<article class="panel card"><h3>HyperFrames / RVE</h3><p>A live stroke-reveal study for the reflex beat. This is an option to rate, not a baked-in render pass.</p><button type="button" id="hf-load">Play callout study</button><iframe class="preview-iframe" title="HyperFrames callout study" id="hf" sandbox="allow-scripts" hidden></iframe></article></div>
</section>
<section class="section panel review" id="review"><div class="tag">04 / Review round 1</div><h3>What should hit harder?</h3><label class="mono" for="general">Notes for the whole reel</label><textarea id="general" maxlength="5000" placeholder="Pacing, intensity, A/B comparison, anything to move or cut."></textarea><div class="review-actions"><button id="submit" class="primary" type="button">Submit review</button><button id="download" type="button">Download notes</button><span class="muted" id="save-status" role="status"></span></div></section>
</div><script>
  const beats=${embedded(plan.beats)};
  const key='reel-studio:listening-seat:round-1';
  let notes={}; try{notes=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
  const movie=document.querySelector('#movie'); const $=id=>document.getElementById(id);
  const all=document.querySelectorAll.bind(document); let unreviewed=false;
  function save(){try{localStorage.setItem(key,JSON.stringify(notes))}catch{} sync()}
  function sync(){const counts=beats.filter(beat=>notes[beat.id]?.rating).length; $('status').textContent=counts+' of '+beats.length+' reviewed';
    all('[data-rate]').forEach(b=>b.setAttribute('aria-pressed',String(notes[b.dataset.for]?.rating===b.dataset.rate)));
    all('[data-beat-card]').forEach(a=>a.hidden=unreviewed&&!!notes[a.dataset.beatCard]?.rating);
    $('unreviewed').setAttribute('aria-pressed',String(unreviewed)); }
  function play(id){ const b=beats.find(row=>row.id===id); movie.src=b?'storyboard-clips/beat-'+b.id+'.mp4':${embedded(preview)};
    $('playing').textContent=b?'Beat '+b.id+' / f'+b.from+'–'+(b.to-1):'Full 60-second cut';
    all('.cue-list [data-play]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.play===id)));
    all('[data-beat-card]').forEach(el=>el.classList.toggle('is-watched',el.dataset.beatCard===id));
    const p=$('selected').querySelector('p');p.textContent=b?b.visual+' '+b.sound:'Watch the full edit, then listen to the A/B at normal volume.';
    $('watch').scrollIntoView({block:'start'});movie.play().catch(()=>{}); }
  all('[data-play]').forEach(b=>b.onclick=()=>play(b.dataset.play)); $('full').onclick=()=>play(null);
  all('[data-rate]').forEach(b=>b.onclick=()=>{const id=b.dataset.for;const rating=b.dataset.rate;notes[id]={...notes[id],rating:notes[id]?.rating===rating?'':rating};save()});
  all('[data-note]').forEach(t=>{ const id=t.dataset.note;t.value=notes[id]?.note||'';t.oninput=()=>{notes[id]={...notes[id],note:t.value};save()}});
  $('general').value=notes.general||'';$('general').oninput=()=>{notes.general=$('general').value;save()};
  $('unreviewed').onclick=()=>{unreviewed=!unreviewed;sync()};
  $('split').oninput=e=>$('compare').style.setProperty('--split',e.target.value+'%');
  $('hf-load').onclick=()=>{const f=$('hf');f.hidden=false;f.src='hyperframes-callout.html?play=1'};
  const payload=()=>({project:'audio-vs-video-60',round:1,submittedAt:new Date().toISOString(),general:notes.general||'',beats:Object.fromEntries(beats.map(b=>[b.id,{title:b.title,rating:notes[b.id]?.rating||'',note:notes[b.id]?.note||''}]))});
  function download(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload(),null,2)],{type:'application/json'}));a.download='listening-seat-round-1.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  $('download').onclick=download;$('submit').onclick=async()=>{try{const response=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload())});if(!response.ok)throw Error('offline');$('save-status').textContent='Review saved. The private session will close.';$('submit').disabled=true}catch{download();$('save-status').textContent='Notes exported. Send the JSON or paste the beat notes.'}};
  sync();
</script></body></html>`;

// Narrow, sandboxed live adaptation of the checked-in RVE / HyperFrames study.
const study = readFileSync(join(root, "hyperframes/rve-templates/hand-drawn-callout/index.html"), "utf8")
  .replace("width=1080, height=1920", "width=device-width, initial-scale=1")
  .replace("HYPERFRAMES // HAND-DRAWN CALLOUT", "REFLEX / A LISTENING SEAT STUDY")
  .replace('Hold viewers past <span class="focus-word" id="target">3.0 sec</span> before the cut.', 'The room moves <span class="focus-word" id="target">first.</span>')
  .replace("Transparent MOV layer · composites cleanly over talking head", "Preview motion based on the RVE callout template.")
  .replace("</body>", `<div style="position:absolute;right:86px;top:298px;color:#f4f1e1;font:600 20px 'JetBrains Mono',monospace">anshuman3kdka.in</div>
  <script>function adapt(){document.body.style.transformOrigin='top left';document.body.style.transform='scale('+Math.min(innerWidth/1080,innerHeight/1920)+')'}
  document.fonts.ready.then(()=>{adapt();addEventListener('resize',adapt);if(location.search.includes('play=1')&&window.__timelines?.main)window.__timelines.main.play(0)});</script></body>`);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "storyboard.html"), markup);
writeFileSync(join(out, "hyperframes-callout.html"), study);
console.log(`Storyboard ready: ${join(out, "storyboard.html")}`);
