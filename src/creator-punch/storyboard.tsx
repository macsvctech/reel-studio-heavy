import { Player } from '@remotion/player';
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { CREATOR_BEATS, CREATOR_DURATION, CreatorPunchFilm, type CreatorSound } from './film';
import './storyboard.css';

declare const __STORYBOARD_AUDIO__: Record<CreatorSound, string>;
const storeKey = 'reel-studio:creator-punch:review:2';
const roundOneReplies: Record<string, string> = {
  'claim-trim': 'Round 1: fix alignment. Both headlines and the source now share the same left edge.',
  'small-trigger': 'Round 1: make it clearer. A comment bubble now points directly to a video tile.',
};
const rates = ['Keep', 'Maybe', 'Drop'] as const;
type Review = { rating?: typeof rates[number]; note?: string };
const readReview = (): Record<string, Review> => {
  try { return JSON.parse(localStorage.getItem(storeKey) ?? '{}') ?? {}; }
  catch { return {}; }
};
const time = (frame: number) => `${Math.floor(frame / 1800)}:${(frame / 30 % 60).toFixed(1).padStart(4, '0')}`;

function Storyboard() {
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState(false);
  const [sound, setSound] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [review, setReview] = useState(readReview);
  const beat = CREATOR_BEATS[index];
  const note = review[beat.id] ?? {};
  const start = CREATOR_BEATS.slice(0, index).reduce((n, item) => n + item.frames, 0);
  const rated = CREATOR_BEATS.filter(({ id }) => review[id]?.rating).length;
  const drops = CREATOR_BEATS.filter(({ id }) => review[id]?.rating === 'Drop').length;
  const [submission, setSubmission] = useState('');

  useEffect(() => {
    try { localStorage.setItem(storeKey, JSON.stringify(review)); } catch { /* Copy/export still works. */ }
  }, [review]);

  function update(patch: Review) {
    setReview((prev) => ({ ...prev, [beat.id]: { ...prev[beat.id], ...patch } }));
    setSubmission('');
  }

  function submit() {
    const notes = CREATOR_BEATS.flatMap(({ id, name }, i) => {
      const item = review[id];
      return item?.note?.trim() || item?.rating ? [`${i + 1}. ${name}: ${item.rating ?? 'Note'}${item.note?.trim() ? ` — ${item.note.trim()}` : ''}`] : [];
    });
    setSubmission(`Creator Punch Kit · round 2\n${notes.join('\n') || `Keep all ${CREATOR_BEATS.length} as previewed.`}`);
  }

  return (
    <main>
      <header className="mast">
        <div className="tag">Motion library / Volume 02 / storyboard</div>
        <h1>Creator Punch Kit.</h1>
        <p>Make the point, not just the frame, move. Pick a template by the line you’re saying, then preview it as a cutaway or over a face-safe guide.</p>
        <p>Round 2: Claim Trim aligned; Small Trigger simplified. The 12 Keep beats are unchanged.</p>
        <p className="hint">{CREATOR_BEATS.length} templates · {CREATOR_DURATION / 30}s · 9:16 · Pine / Parchment / Brass</p>
      </header>
      <div className="workspace">
        <section className="preview" aria-label="Playable motion preview">
          <div className="player">
            <Player
              key={all ? 'all' : beat.id}
              component={CreatorPunchFilm}
              inputProps={{ ids: all ? undefined : [beat.id], sound, faceGuide: overlay, audioSources: __STORYBOARD_AUDIO__ }}
              durationInFrames={all ? CREATOR_DURATION : beat.frames}
              compositionWidth={1080} compositionHeight={1920} fps={30}
              style={{ width: '100%', height: '100%' }} controls loop={!all}
            />
          </div>
          <div className="controls">
            <button className="btn" aria-pressed={!all} onClick={() => setAll(false)}>Current beat</button>
            <button className="btn" aria-pressed={all} onClick={() => setAll(true)}>Full sequence</button>
            <button className="btn" aria-pressed={overlay} onClick={() => setOverlay(!overlay)}>Face-safe guide</button>
            <button className="btn" aria-pressed={sound} onClick={() => setSound(!sound)}>Sound cues</button>
          </div>
        </section>
        <div>
          <ol className="list" aria-label="Creator motion templates">
            {CREATOR_BEATS.map(({ id, name }, i) => (
              <li key={id}><button className="btn pick" aria-pressed={!all && i === index} onClick={() => { setIndex(i); setAll(false); }}>
                <span>{String(i + 1).padStart(2, '0')}</span><span>{name}</span>
                {review[id]?.rating && <small>{review[id].rating}</small>}
              </button></li>
            ))}
          </ol>
          <section className="review" aria-label="Review current beat">
            <div className="kicker">Beat {index + 1} / {time(start)}–{time(start + beat.frames)} / frames {start}–{start + beat.frames - 1}</div>
            <h2>{beat.name}</h2>
            <blockquote>“{beat.line}”</blockquote>
            <p>{beat.use}</p>
            {roundOneReplies[beat.id] && <p className="hint">{roundOneReplies[beat.id]}</p>}
            <p className="hint">Sound: {beat.cue ? `${beat.cue.file.replace('.mp3', '')} at f${beat.cue.frame} (optional)` : 'Silence'}</p>
            <div className="ratings" role="group" aria-label={`Rate ${beat.name}`}>
              {rates.map((rating) => <button key={rating} className="btn" aria-pressed={note.rating === rating} onClick={() => update({ rating: note.rating === rating ? undefined : rating })}>{rating}</button>)}
            </div>
            <label>Note for this beat<textarea value={note.note ?? ''} onChange={(e) => update({ note: e.target.value })} placeholder="What should change?" /></label>
          </section>
          <section className="export">
            <p className="hint">{rated} / {CREATOR_BEATS.length} rated · Keep at least 10 in the video.</p>
            <button className="btn hot" onClick={submit}>Prepare review to share</button>
            {drops > CREATOR_BEATS.length - 10 && <p role="status">That leaves fewer than 10. Mark replacements in your notes.</p>}
            {submission && <><p>Copy these notes into chat, or say “render it” if it’s ready as-is.</p><textarea aria-label="Review text to copy" readOnly rows={6} value={submission} /></>}
          </section>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Storyboard />);
