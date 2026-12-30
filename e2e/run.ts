/** Plays the built game in a real browser. `node e2e/run.ts keys menus` runs only some parts. */
import assert from 'node:assert/strict';
import type { Page } from 'puppeteer-core';
import type { App } from '../src/ui/app.ts';
import { launch, serve, sleep, watchErrors } from './harness.ts';

type Win = { clatterdeep: App };
const state = <T>(page: Page, read: (app: App) => T): Promise<T> => page.evaluate(`(${read})(window.clatterdeep)`) as Promise<T>;
const press = (page: Page, name: string): Promise<void> =>
  page.evaluate((name: string) => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith(name));
    if (!button) throw new Error(`No button ${name}`);
    button.click();
  }, name);
const until = async (what: string, check: () => Promise<boolean>, seconds = 12): Promise<void> => {
  for (let i = 0; i < seconds * 10; i++) {
    if (await check()) return;
    await sleep(100);
  }
  throw new Error(`Waited in vain: ${what}`);
};

const DEALT = 800;

const parts: Record<string, (page: Page) => Promise<void>> = {
  /** Launching, flipping, nudging and pausing with real keys. */
  async keys(page) {
    await page.keyboard.press('Enter');
    assert.equal(await state(page, (app) => app.mode), 'play');
    await until('the lesson about launching', () =>
      page.evaluate(() => document.querySelector('.tip.shown')?.textContent?.startsWith('Hold Space') ?? false),
    );
    await page.keyboard.down('Space');
    await sleep(500);
    await page.keyboard.up('Space');
    await until('the ball in play', () => state(page, (app) => app.run.chamber.world.balls.some((b) => b.x < 560)));
    await page.keyboard.down('KeyA');
    await sleep(120);
    assert.deepEqual(await state(page, (app) => app.run.chamber.world.flippers.map((f) => f.pressed)), [true, false]);
    await page.keyboard.down('ArrowRight');
    await sleep(120);
    assert.deepEqual(await state(page, (app) => app.run.chamber.world.flippers.map((f) => f.lift)), [1, 1]);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('KeyW');
    await sleep(60);
    assert.ok((await state(page, (app) => app.run.chamber.tilt)) > 0.2);
    await page.keyboard.press('Escape');
    assert.equal(await state(page, (app) => app.mode), 'pause');
    const before = await state(page, (app) => app.run.seconds);
    await sleep(400);
    assert.equal(await state(page, (app) => app.run.seconds), before);
    await press(page, 'Climb on');
    await sleep(400);
    assert.ok((await state(page, (app) => app.run.seconds)) > before);
  },

  /** Both mouse buttons at once: each holds its own flipper, whichever comes first and whichever is let go first. */
  async mouse(page) {
    await press(page, 'Climb');
    await until('the table', () => state(page, (app) => app.mode === 'play'));
    await page.mouse.move(640, 400);
    const held = async (left: boolean, right: boolean): Promise<void> => {
      await sleep(80);
      assert.deepEqual(await state(page, (app) => app.run.chamber.world.flippers.slice(0, 2).map((f) => f.pressed)), [left, right]);
    };
    for (const first of ['left', 'right'] as const) {
      const second = first === 'left' ? 'right' : 'left';
      await page.mouse.down({ button: first });
      await held(first === 'left', first === 'right');
      await page.mouse.down({ button: second });
      await held(true, true);
      await page.mouse.move(660, 420);
      await held(true, true);
      await page.mouse.up({ button: first });
      await held(second === 'left', second === 'right');
      await page.mouse.down({ button: first });
      await held(true, true);
      await page.mouse.up({ button: second });
      await held(first === 'left', first === 'right');
      await page.mouse.up({ button: first });
      await held(false, false);
    }
  },

  /** Each slider turns down what its name says and nothing else, measured in the sound itself. */
  async volume(page) {
    await press(page, 'Climb');
    await until('the table', () => state(page, (app) => app.mode === 'play'));
    await page.keyboard.press('Escape');
    await press(page, 'Settings');
    /** How loud the music and one struck sound are right now. */
    const levels = (): Promise<{ music: number; sounds: number }> =>
      page.evaluate(async () => {
        const { sound } = (window as never as { clatterdeep: { sound: Ears } }).clatterdeep;
        type Ears = { context: AudioContext; effects: AudioNode; music: { out: AudioNode }; click(): void };
        const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
        const loudest = async (node: AudioNode, each: () => void): Promise<number> => {
          const ear = sound.context.createAnalyser();
          ear.fftSize = 16384;
          node.connect(ear);
          const heard = new Float32Array(ear.fftSize);
          let most = 0;
          await wait(500);
          for (let i = 0; i < 8; i++) {
            each();
            await wait(200);
            ear.getFloatTimeDomainData(heard);
            for (const v of heard) most = Math.max(most, Math.abs(v));
          }
          node.disconnect(ear);
          return most;
        };
        const [music, sounds] = await Promise.all([loudest(sound.music.out, () => {}), loudest(sound.effects, () => sound.click())]);
        return { music, sounds };
      });
    const slide = async (name: string, times: number): Promise<void> => {
      const slider = await page.evaluateHandle(
        (name) => [...document.querySelectorAll('label')].find((l) => l.textContent === name)?.querySelector('input') as HTMLInputElement,
        name,
      );
      await slider.focus();
      for (let i = 0; i < times; i++) await page.keyboard.press('ArrowLeft');
    };
    const before = await levels();
    assert.ok(before.music > 0.01 && before.sounds > 0.01, `something is heard: ${JSON.stringify(before)}`);
    await slide('Music', 6);
    const softer = await levels();
    assert.ok(softer.music < before.music * 0.6, `softer music: ${JSON.stringify({ before, softer })}`);
    assert.ok(softer.sounds > before.sounds * 0.8, `sounds as before: ${JSON.stringify({ before, softer })}`);
    await slide('Music', 10);
    const silent = await levels();
    assert.ok(silent.music < 1e-4, `no music: ${JSON.stringify(silent)}`);
    assert.ok(silent.sounds > before.sounds * 0.8, `sounds without music: ${JSON.stringify({ before, silent })}`);
    console.log(
      `  music ${[before, softer, silent].map((l) => l.music.toFixed(3)).join(' > ')}, sounds stay at ${silent.sounds.toFixed(3)}`,
    );
  },

  /** A blessing is chosen with the flipper keys; the climb goes on through a door. */
  async climb(page) {
    await press(page, 'Climb');
    await page.evaluate(() => {
      const { run } = (window as never as Win).clatterdeep;
      run.owed = 1;
      run.jump(0, true);
    });
    await until('open doors', () => state(page, (app) => app.run.chamber.phase === 'quiet'));
    await page.evaluate(() => {
      const { run } = (window as never as Win).clatterdeep;
      const gate = run.chamber.gates[0];
      if (gate) run.enter(gate);
    });
    await page.waitForSelector('.veil:not([hidden]) .card');
    // The cards are dealt first, and a chosen one has its moment.
    await sleep(DEALT);
    await page.keyboard.press('KeyD');
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.card')].findIndex((c) => c.classList.contains('marked'))), 1);
    await page.keyboard.press('Space');
    await until('the blessing', () => state(page, (app) => app.run.pack.boons.size === 1));
    // Whatever the door itself gives: step back past the first card to the last button, and leave.
    for (let i = 0; i < 4 && (await state(page, (app) => app.run.offer !== null)); i++) {
      await sleep(DEALT);
      await page.keyboard.press('KeyA');
      await page.keyboard.press('Space');
    }
    assert.equal(await state(page, (app) => app.run.stage), 1);
    assert.equal(await state(page, (app) => app.run.pack.boons.size), 1);
  },

  /** Falling, embers, and what they buy, still there after the page is loaded again. */
  async embers(page) {
    await press(page, 'Climb');
    await page.evaluate(() => {
      const { run } = (window as never as Win).clatterdeep;
      run.jump(6);
      run.end(false);
    });
    await page.waitForSelector('.screen.end');
    assert.match(await page.evaluate(() => document.querySelector('.screen.end')?.textContent ?? ''), /Fletcher has woken/);
    await press(page, 'Hearth');
    await page.evaluate(() => (document.querySelector('.talent:enabled') as HTMLElement).click());
    await page.reload();
    await page.waitForSelector('.screen.title');
    assert.equal(await state(page, (app) => app.profile.talents.vigour), 1);
    assert.ok(await state(page, (app) => app.profile.heroes.includes('fletcher')));
    for (const name of ['Book', 'Settings']) {
      await press(page, name);
      await page.waitForSelector('.sheet');
      await press(page, 'Back');
    }
  },

  /** Every place at its busiest: how long a picture takes. */
  /** A climb is left in the middle, the page is closed, and it goes on in the same chamber. */
  async later(page) {
    await press(page, 'Climb');
    await page.evaluate(() => {
      const { run } = (window as never as Win).clatterdeep;
      run.addRelic('lens');
      run.jump(0, true);
      const gate = run.chamber.gates[0];
      if (gate) run.enter(gate);
      while (run.offer) run.decline();
    });
    assert.equal(await state(page, (app) => app.run.stage), 1);
    const before = await state(page, (app) => app.run.chamber.layoutName);
    await page.keyboard.press('Escape');
    await press(page, 'Leave for later');
    assert.equal(await state(page, (app) => app.mode), 'title');
    await page.reload();
    await page.waitForSelector('.screen.title');
    await press(page, 'Climb on');
    assert.equal(await state(page, (app) => app.run.stage), 1);
    assert.equal(await state(page, (app) => app.run.relic('lens')), 1);
    assert.equal(await state(page, (app) => app.run.chamber.layoutName), before);
  },

  /** The pictures of the table are slow to come: the title is there all the same, and the climb waits for them. */
  async slow(page) {
    await page.setRequestInterception(true);
    let open = false;
    const held: (() => void)[] = [];
    page.on('request', (r) => {
      const go = () => void r.continue().catch(() => {});
      if (open || !/table-/.test(r.url())) go();
      else held.push(go);
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.screen.title');
    await press(page, 'Climb');
    await until('word that the table is coming', () => page.evaluate(() => document.querySelector('.waiting.shown') !== null));
    await page.keyboard.down('Space');
    await sleep(500);
    await page.keyboard.up('Space');
    assert.equal(await state(page, (app) => app.run.seconds), 0);
    assert.ok(await state(page, (app) => app.run.chamber.waiting !== null));
    open = true;
    for (const go of held) go();
    await until('the table', () => state(page, (app) => app.run.seconds > 0));
    assert.equal(await page.evaluate(() => document.querySelector('.waiting.shown')), null);
  },

  /** A guardian chants, and real keys answer: left, right, left, right. */
  async chant(page) {
    await press(page, 'Climb');
    await page.evaluate(() => {
      const app = (window as never as Win).clatterdeep;
      app.demo(4, 3);
      const foe = app.run.chamber.foes.find((f) => f.kind.guardian);
      if (!foe) throw new Error('No guardian');
      foe.turn = 1;
      foe.blowIn = 0.1;
      Object.assign(foe, { hp: 1e6, maxHp: 1e6 });
    });
    await until('the chant', () => state(page, (app) => app.run.chamber.chant !== null));
    const notes = await state(page, (app) => app.run.chamber.chant?.of ?? 0);
    assert.ok(notes >= 4);
    let hits = 0;
    const from = Date.now();
    while (Date.now() - from < 12000) {
      const next = await state(page, (app) => {
        const c = app.run.chamber;
        if (!c.chant) return null;
        const [b] = c.blasts.filter((x) => x.tight).sort((x, y) => y.y - x.y);
        return { hits: c.chant.hits, side: b?.side ?? 0, left: b ? (c.size.line - b.y) / b.speed : 9 };
      });
      if (!next) break;
      hits = Math.max(hits, next.hits);
      if (next.left > 0.12) continue;
      const key = next.side === 1 ? 'KeyD' : 'KeyA';
      await page.keyboard.down(key);
      await sleep(60);
      await page.keyboard.up(key);
    }
    // A test sees the table through a keyhole: most of the beats are enough.
    assert.ok(hits >= notes / 2, `${hits} of ${notes}`);
    await until('the ball back in play', () => state(page, (app) => app.run.chamber.world.balls.some((b) => !b.held)));
  },

  async speed(page) {
    await press(page, 'Climb');
    for (const stage of [4, 9, 14]) {
      await page.evaluate((stage: number) => (window as never as Win).clatterdeep.demo(stage, 25), stage);
      await sleep(900);
      const times = await page.evaluate(async () => {
        const app = (window as never as Win).clatterdeep;
        const scene = (app as never as { scene: { draw(a: number): void } }).scene;
        const from = performance.now();
        for (let i = 0; i < 60; i++) scene.draw(0.5);
        const draw = (performance.now() - from) / 60;
        const start = performance.now();
        for (let i = 0; i < 300; i++) if (!app.run.offer) app.run.tick();
        return { draw, tick: (performance.now() - start) / 300 };
      });
      console.log(`  stage ${stage + 1}: a picture ${times.draw.toFixed(2)} ms, a tick ${times.tick.toFixed(2)} ms`);
      assert.ok(times.draw + times.tick < 12, 'too slow for 60 pictures a second');
    }
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(parts);
const site = await serve();
const browser = await launch();
let failed = 0;
for (const name of wanted) {
  // Each part starts with an empty store, as a new player would.
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.setViewport({ width: 1280, height: 800 });
  const started = Date.now();
  try {
    await page.goto(site.url);
    await page.waitForSelector('.screen.title');
    await (parts[name] as (page: Page) => Promise<void>)(page);
    assert.deepEqual(errors, []);
    console.log(`ok   ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failed++;
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : error}`);
  }
  await context.close();
}
await browser.close();
site.close();
process.exit(failed ? 1 : 0);
