import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const dir = new URL('../out/creator-punch/', import.meta.url);
const sounds = ['tick-soft.mp3', 'bass-tap.mp3', 'tape-pull.mp3', 'whoosh-soft.mp3'];
const audio = Object.fromEntries(await Promise.all(sounds.map(async (name) => {
  const bytes = await readFile(new URL(`../public/sound pack/${name}`, import.meta.url));
  return [name, `data:audio/mpeg;base64,${bytes.toString('base64')}`];
})));
const result = await build({
  absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
  entryPoints: ['src/creator-punch/storyboard.tsx'],
  outfile: 'storyboard.js',
  bundle: true,
  write: false,
  jsx: 'automatic',
  minify: true,
  target: 'chrome120',
  define: { 'process.env.NODE_ENV': '"production"', __STORYBOARD_AUDIO__: JSON.stringify(audio) },
});
const js = result.outputFiles.find(({ path }) => path.endsWith('.js'))?.text;
const css = result.outputFiles.find(({ path }) => path.endsWith('.css'))?.text;
if (!js || !css) throw new Error('Missing storyboard JS or CSS');
await mkdir(dir, { recursive: true });
await writeFile(new URL('storyboard.html', dir), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Creator Punch Kit — Motion Storyboard</title><style>${css}</style></head>
<body><div id="root"></div><noscript>Enable JavaScript to play the motion previews.</noscript><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`, 'utf8');
console.log('Storyboard ready: out/creator-punch/storyboard.html');
