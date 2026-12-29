/**
 * Takes pictures of the built game, all in one browser:
 *
 *   node tools/shot.ts title.png=title fight.png=3:12 shop.png=6:3:market tall.png=title@500x900
 *
 * After the `=` comes `title`, the first word of a button on the title screen, or a stage number with
 * some seconds of play and, if wanted, what should be open then: offer, market, relics, quiet or over.
 */

import { launch, serve, sleep, watchErrors } from '../e2e/harness.ts';
import type { App } from '../src/ui/app.ts';

const site = await serve();
const browser = await launch();
const page = await browser.newPage();
const errors = watchErrors(page);
for (const wish of process.argv.slice(2)) {
  const [out = 'shot.png', rest = 'title'] = wish.split('=');
  const [what = 'title', size = '1600x900'] = rest.split('@');
  const [width = 1600, height = 900] = size.split('x').map(Number);
  await page.setViewport({ width, height });
  await page.goto(site.url);
  await page.waitForSelector('.screen.title');
  await page.evaluate(() => document.fonts.ready);
  if (what === 'title') await sleep(1500);
  else if (/^\d/.test(what)) {
    const [stage, seconds, then = ''] = what.split(':');
    // The game runs without a screen up to the moment wanted, then shows it.
    await page.evaluate(
      (stage: number, seconds: number, then: string) => {
        const app = (window as never as { clatterdeep: App }).clatterdeep;
        app.climb(4242);
        app.demo(stage, seconds, then);
      },
      Number(stage),
      Number(seconds),
      then,
    );
    await sleep(then === 'over' ? 4500 : 900);
  } else {
    await page.evaluate(
      (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith(name))?.click(),
      what,
    );
    await sleep(500);
  }
  await page.screenshot({ path: out as `${string}.png` });
}
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
site.close();
