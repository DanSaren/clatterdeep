/**
 * Paints the game's pictures: `npm run art`, or `npm run art -- moss icons` for some groups only.
 * Needs Rust and ffmpeg. The results are part of the repository, so building the game needs neither.
 */
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { constants, cpus, setPriority } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('./art/', import.meta.url));
const work = `${here}target/out/`;
const assets = fileURLToPath(new URL('../src/assets/', import.meta.url));

const PLACES = ['moss', 'library', 'garden', 'forge', 'frost'];
const TABLES = ['moss', 'rootshaft', 'library', 'reading', 'garden', 'walk', 'forge', 'casting', 'frost', 'stair'];

const JOBS: Record<string, string[]> = {
  ...Object.fromEntries(TABLES.map((id) => [`table-${id}`, ['table', id]])),
  ...Object.fromEntries(PLACES.map((id) => [id, ['atlas', id]])),
  ...Object.fromEntries(PLACES.map((id) => [`flank-${id}`, ['flank', id]])),
  things: ['atlas', 'things'],
  icons: ['atlas', 'icons'],
  interface: ['interface'],
  title: ['title'],
  sign: ['sign'],
};

const run = (command: string, args: string[]): Promise<void> =>
  new Promise((done, fail) => {
    spawn(command, args, { cwd: here, stdio: 'inherit' }).on('exit', (code) =>
      code === 0 ? done() : fail(new Error(`${command} ${args}`)),
    );
  });

// Painting takes every core for minutes: whatever else goes on here comes first.
setPriority(constants.priority.PRIORITY_LOW);
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOBS);
execFileSync('node', ['tables.ts'], { cwd: here, stdio: 'inherit' });
execFileSync('cargo', ['build', '--release', '--quiet'], { cwd: here, stdio: ['ignore', 'inherit', 'ignore'] });
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(assets, { recursive: true });
// The painter uses every core by itself, so the groups go one after the other.
for (const name of wanted) {
  const started = Date.now();
  await run('target/release/clatterdeep-art', [...(JOBS[name] as string[]), work]);
  console.log(`${name}: ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

/** Pictures are packed lossy but large; the depth of the tables has to stay exact. */
const pack = async (file: string): Promise<void> => {
  const exact = file.startsWith('near-');
  const quality = exact ? ['-lossless', '1', '-pix_fmt', 'bgra'] : ['-quality', file.startsWith('table-') ? '88' : '92'];
  await run('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    work + file,
    '-c:v',
    'libwebp',
    ...quality,
    '-compression_level',
    '5',
    assets + file.replace('.png', '.webp'),
  ]);
};
const files = readdirSync(work);
for (const file of files.filter((f) => f.endsWith('.json'))) copyFileSync(work + file, assets + file);
// The sign becomes the icons of the page and of the desktop app.
if (files.includes('sign.png')) {
  const project = fileURLToPath(new URL('../', import.meta.url));
  for (const size of [192, 1024])
    await run('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      `${work}sign.png`,
      '-vf',
      `scale=${size}:-1:flags=lanczos`,
      `${project}public/icon-${size}.png`,
    ]);
  execFileSync('npx', ['tauri', 'icon', `${work}sign.png`, '--output', 'src-tauri/icons'], { cwd: project, stdio: 'ignore' });
  // Phones and the Windows store are not among the places it goes.
  for (const extra of readdirSync(`${project}src-tauri/icons`))
    if (/^(android|ios|Square|StoreLogo|64x64)/.test(extra)) rmSync(`${project}src-tauri/icons/${extra}`, { recursive: true });
}
const queue = files.filter((f) => f.endsWith('.png') && f !== 'sign.png');
await Promise.all(
  cpus().map(async () => {
    for (let next = queue.pop(); next; next = queue.pop()) await pack(next);
  }),
);
