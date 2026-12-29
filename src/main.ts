import '@fontsource/grenze/latin-400.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze/latin-700.css';
import '@fontsource/grenze-gotisch/latin-600.css';
import './styles/index.css';
import { App } from './ui/app.ts';

const root = document.getElementById('app') as HTMLElement;
const app = new App(root);
// Tests drive the game through this, and so may anyone who is curious.
Object.assign(window, { clatterdeep: app });
app
  .start()
  .then(offline)
  .catch((error: unknown) => {
    root.replaceChildren(`Clatterdeep could not start: ${error instanceof Error ? error.message : error}`);
    throw error;
  });

/** Keeps the game for days without a network. First the title has to be there, and the rest can wait for the first fight. */
function offline(): void {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' || !import.meta.env.PROD) return;
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((worker) => setTimeout(() => worker.active?.postMessage('fill'), 40_000))
    .catch(() => {});
}
