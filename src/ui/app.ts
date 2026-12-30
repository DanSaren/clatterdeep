import { Sound } from '../audio/sound.ts';
import { Bot } from '../game/bot.ts';
import { BEASTS, BOONS } from '../game/content/boons.ts';
import { FOES } from '../game/content/foes.ts';
import { heroOf } from '../game/content/heroes.ts';
import { NAMED } from '../game/content/named.ts';
import { CHAMBERS } from '../game/content/places.ts';
import { RARITIES, RARITY_NAME, type Rarity } from '../game/content/rarity.ts';
import { RELICS } from '../game/content/relics.ts';
import { SECRETS } from '../game/content/secrets.ts';
import type { GameEvent } from '../game/events.ts';
import { newProfile, type Profile, TOLLS } from '../game/profile.ts';
import { Run, type Saved } from '../game/run.ts';
import { Input } from '../platform/input.ts';
import { isNative, toggleFullscreen } from '../platform/native.ts';
import {
  type Action,
  forgetClimb,
  loadClimb,
  loadProfile,
  loadSettings,
  type Settings,
  saveClimb,
  saveProfile,
  saveSettings,
} from '../platform/store.ts';
import { Scene } from '../render/scene.ts';
import { WINDOW } from '../render/view.ts';
import { h } from './dom.ts';
import { Flanks } from './flanks.ts';
import { Hud } from './hud.ts';
import { icon } from './icon.ts';
import { OfferView } from './offer.ts';
import { Pace } from './pace.ts';
import { endScreen, type Host, pauseScreen, titleScreen } from './screens.ts';
import { Tips } from './tips.ts';
import { tooltips } from './tooltip.ts';

const TICK = 1 / 60;
/** The least and the most a side panel takes. */
const PANEL = 216;
const PANEL_MOST = 304;
type Mode = 'title' | 'play' | 'pause' | 'end';

/** Holds everything together: one climb, one scene, one page. */
export class App implements Host {
  readonly profile: Profile = loadProfile();
  readonly settings: Settings = loadSettings();
  run: Run;
  mode: Mode = 'title';
  private readonly root: HTMLElement;
  private readonly stage = h('main.stage');
  private readonly canvas = h('canvas', { 'aria-label': 'The table' });
  private readonly screens = h('div.screens');
  private readonly toasts = h('div.toasts', { 'aria-live': 'polite' });
  private readonly wound = h('div.wound');
  private readonly banner = h('div.banner');
  private readonly glory = h('div.glory', { 'aria-live': 'polite' });
  private readonly waiting = h('p.waiting', { role: 'status' }, 'The table is being laid out …');
  private readonly flanks = new Flanks();
  private readonly watch = new Pace(() => this.thrift());
  private readonly scene = new Scene(this.canvas);
  private readonly hud = new Hud();
  private readonly offer: OfferView;
  private readonly tips: Tips;
  private readonly sound: Sound;
  private readonly input: Input;
  /** Pictures shown so far, to see how smoothly it runs. */
  shown = 0;
  private beat = false;
  /** Pictures since an offer opened: nothing moves on the table behind it. */
  private still = 0;
  private hudIn = 0;
  /** Set when the picture must be drawn again although nothing moves. */
  private stale = true;
  /** Plays by itself behind the title. */
  private bot: Bot | null = null;
  private last = 0;
  private rest = 0;
  /** Time runs slower for a moment after a pause, and when the last foe falls. */
  private pace = 1;
  private freeze = 0;
  private stoppedAt = 0;
  private endIn = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.sound = new Sound(this.settings);
    this.offer = new OfferView(
      () => (this.mode === 'play' ? this.run : null),
      () => this.click(),
      (name, step) => this.sound.cue(name, step),
    );
    this.tips = new Tips(this.profile, this.settings, () => this.save());
    this.stage.append(this.canvas, this.hud.over, this.tips.root, this.toasts, this.banner, this.glory, this.wound, this.waiting);
    root.replaceChildren(this.flanks.root, this.hud.left, this.stage, this.hud.right, this.offer.root, this.screens);
    tooltips(root);
    this.input = new Input(this.settings, (action, down) => this.act(action, down), this.stage);
    window.addEventListener('keydown', (e) => {
      if (this.offer.open && /^Digit[1-9]$/.test(e.code)) this.offer.digit(Number(e.code.slice(5)));
      // Enter presses whatever a menu puts first, unless something else is chosen: that hears it by itself.
      if (e.key !== 'Enter' || e.repeat || document.activeElement?.closest('button, input, select')) return;
      if (this.offer.open) this.offer.act('use');
      else if (this.mode !== 'play') this.screens.querySelector<HTMLElement>('.main')?.click();
    });
    for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => this.sound.unlock(), { capture: true });
    if (isNative)
      window.addEventListener('keydown', (e) => {
        if (e.code === 'F11') toggleFullscreen();
      });
    window.addEventListener('resize', () => void this.fit());
    window.addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => document.hidden && this.pause());
    this.scene.onPlace = (backdrop) => {
      this.root.style.setProperty('--around', `url(${backdrop})`);
      this.flanks.show(this.run.place.id);
      // A wider table needs a wider window.
      this.lay();
      this.stale = true;
    };
    this.run = this.attract();
  }

  /** The title comes first. The table is laid out behind it as soon as its pictures are there. */
  async start(): Promise<void> {
    this.begin(this.run);
    this.title();
    this.root.removeAttribute('aria-busy');
    requestAnimationFrame((now) => {
      this.last = now;
      this.frame(now);
    });
    await this.fit();
    void this.sound.make();
  }

  // The page.

  private async fit(): Promise<void> {
    this.watch.clear();
    await this.scene.resize(this.lay(), window.devicePixelRatio || 1);
    this.watch.clear();
    this.stale = true;
  }

  /** Pictures come too slowly here: the scenery stands still from now on. Nobody plays with that. */
  private thrift(): void {
    if (!this.flanks.alive) return;
    this.settings.scenery = false;
    saveSettings(this.settings);
    this.wishes();
  }

  /** Makes room for the table and returns how high it may be. */
  private lay(): number {
    const narrow = innerWidth / innerHeight <= 1.12;
    this.root.classList.toggle('narrow', narrow);
    const units = this.scene.width;
    const room = narrow ? innerHeight - 104 : innerHeight;
    // The panels keep their size whatever the table does.
    const beside = narrow ? 0 : PANEL * 2;
    const height = Math.round(Math.min(room, ((innerWidth - beside) * WINDOW) / units));
    const table = Math.round((height * units) / WINDOW);
    this.root.style.setProperty('--table', `${table}px`);
    this.canvas.style.height = `${height}px`;
    this.canvas.style.width = `${table}px`;
    this.flanks.resize(narrow ? 0 : (innerWidth - table) / 2 - PANEL_MOST);
    return height;
  }

  open(screen: HTMLElement): void {
    this.screens.replaceChildren(screen);
  }
  private close(): void {
    this.screens.replaceChildren();
  }

  save(): void {
    saveProfile(this.profile);
  }
  changed(): void {
    saveSettings(this.settings);
    this.sound.volumes();
    this.wishes();
  }
  click(): void {
    this.sound.click();
  }
  capture(take: (code: string) => void): void {
    this.input.capture = take;
  }

  // Beginning and ending.

  /** The title screen watches an old hand at play. */
  private attract(): Run {
    const seed = (Math.random() * 1e9) | 0;
    this.bot = new Bot(seed, 0.95);
    return new Run({ ...newProfile(), hero: this.profile.hero }, seed);
  }

  private begin(run: Run): void {
    this.run = run;
    this.scene.follow(run);
    run.bus.on((e) => this.hear(e));
    void this.scene.prepare();
    this.rest = 0;
  }

  title(): void {
    this.mode = 'title';
    this.root.dataset.mode = 'title';
    if (!this.bot) this.begin(this.attract());
    this.offer.root.hidden = true;
    this.tips.clear();
    this.sound.play('moss', 0);
    void this.fit();
    this.open(titleScreen(this));
  }

  /** A climb that was left in the middle, if there is one. */
  get left(): Saved | null {
    return loadClimb();
  }

  climb(seed = (Math.random() * 2 ** 31) | 0, from: Saved | null = null): void {
    this.bot = null;
    this.mode = 'play';
    this.root.dataset.mode = 'play';
    this.close();
    this.toasts.replaceChildren();
    this.tips.clear();
    this.endIn = 0;
    this.pace = 1;
    this.input.letGo();
    if (!from) this.profile.climbs++;
    this.save();
    const run = new Run(this.profile, from?.seed ?? seed, from);
    this.begin(run);
    this.wishes();
    saveClimb(run.saved);
    void this.fit();
    this.announce();
  }

  goOn(): void {
    const { left } = this;
    if (left) this.climb(0, left);
  }

  /** What the settings mean for the rules. */
  private wishes(): void {
    this.run.ease = this.settings.ease;
    this.run.launches = this.settings.launches && !this.bot;
    this.scene.fx.calm = this.settings.calm;
    this.flanks.halt(!this.settings.scenery);
  }

  /** For tests and pictures: jumps to a stage and lets a bot play on for a while, unseen. */
  demo(stage: number, seconds: number, then = ''): void {
    const { run } = this;
    const bot = new Bot(run.seed, 0.95);
    // As strong as somebody who came here on foot.
    for (let i = 0; i < stage; i++) {
      run.present(i % 3 === 2 ? 'relics' : 'any');
      run.pick(0);
    }
    run.jump(stage);
    for (let i = 0; i < seconds * 60 && !run.tale; i++) {
      run.hearts = run.maxHearts;
      bot.step(run);
      run.tick();
    }
    if (then === 'quiet') while (run.chamber.phase === 'play') run.jump(run.stage, true);
    if (then === 'offer' || then === 'market' || then === 'relics') run.present(then);
    if (then === 'over') run.end(true);
    this.offer.show();
    this.banner.classList.remove('go');
    this.scene.fx.clear();
    this.toasts.replaceChildren();
    this.tips.clear();
  }

  pause(): void {
    if (this.mode !== 'play' || this.run.tale) return;
    this.mode = 'pause';
    this.root.dataset.mode = 'pause';
    this.input.letGo();
    this.sound.hush(true);
    this.open(
      pauseScreen(this, this.run, {
        end: () => {
          this.close();
          this.mode = 'play';
          this.root.dataset.mode = 'play';
          this.sound.hush(false);
          this.offer.root.hidden = true;
          this.run.end(false);
        },
        leave: () => {
          this.sound.hush(false);
          this.title();
        },
      }),
    );
  }

  resume(): void {
    this.close();
    this.mode = 'play';
    this.root.dataset.mode = 'play';
    this.sound.hush(false);
    this.pace = 0.15;
  }

  private finish(): void {
    const { run, profile } = this;
    const { tale } = run;
    if (!tale) return;
    forgetClimb();
    this.mode = 'end';
    this.root.dataset.mode = 'end';
    this.tips.clear();
    const news: string[] = [];
    profile.embers += tale.embers;
    for (const [id, n] of Object.entries(run.felledCount)) profile.felled[id] = (profile.felled[id] ?? 0) + n;
    for (const [open, id] of [
      [tale.stage >= CHAMBERS, 'fletcher'],
      [tale.stage >= CHAMBERS * 2, 'lampwright'],
      [profile.flawless > 0, 'tambour'],
    ] as const)
      if (open && !profile.heroes.includes(id)) {
        profile.heroes.push(id);
        news.push(`The ${heroOf(id).name} has woken, and will climb with you.`);
      }
    if (tale.won) {
      profile.wins++;
      if (run.toll === profile.tolls && profile.tolls < TOLLS.length - 1) {
        profile.tolls++;
        news.push(`The mountain sets a new toll: ${(TOLLS[profile.tolls] as string).toLowerCase()}`);
      }
    }
    profile.best = [...profile.best, { score: tale.score, stage: tale.stage, seconds: tale.seconds, hero: run.hero.id, won: tale.won }]
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    this.save();
    this.open(endScreen(this, tale, news));
  }

  // Hands.

  private act(action: Action, down: boolean): void {
    if (action === 'pause') {
      if (!down) return;
      if (this.mode === 'pause') this.resume();
      else this.pause();
      return;
    }
    if (this.mode !== 'play') {
      // The launch button presses the main button of a menu, so a gamepad is all one needs.
      const chosen = document.activeElement?.closest('button, input, select');
      if (action === 'use' && down && !chosen) this.screens.querySelector<HTMLElement>('.main')?.click();
      return;
    }
    if (this.offer.open) {
      if (down) this.offer.act(action);
      return;
    }
    const { run } = this;
    const c = run.chamber;
    if (run.tale || (down && !this.scene.ready)) return;
    if (action === 'left') c.press(-1, down);
    else if (action === 'right') c.press(1, down);
    else if (action === 'use') {
      if (!c.pull(down) && down) run.use();
    } else if (down) c.nudge(action === 'nudgeLeft' ? -1 : action === 'nudgeRight' ? 1 : 0);
  }

  // Ears.

  private hear(e: GameEvent): void {
    const { run } = this;
    if (this.bot) return;
    this.sound.hear(e);
    this.tips.hear(e, run);
    this.flanks.hear(e);
    switch (e.type) {
      case 'relic': {
        const r = RELICS[e.relic];
        if (!this.profile.relics.includes(e.relic)) this.profile.relics.push(e.relic);
        this.toast(icon(`relic-${e.relic}`, 46), r.name, r.text, r.rarity);
        this.praise(r.rarity, r.name, r.text);
        break;
      }
      case 'blessed': {
        const boon = BOONS[e.boon];
        this.praise(e.rarity, boon.name, boon.beasts.map((b) => BEASTS[b].name).join(' and '));
        break;
      }
      case 'secret': {
        const secret = SECRETS.find((x) => x.id === e.id);
        if (secret && !this.profile.secrets.includes(e.id)) {
          this.profile.secrets.push(e.id);
          this.save();
          this.toast(icon('relic-moon', 46), `Secret found: ${secret.name}`, secret.truth, 'legendary');
        }
        break;
      }
      case 'named': {
        const who = NAMED[e.foe.named as keyof typeof NAMED];
        this.freeze = 0.12;
        this.pace = 0.4;
        this.herald(who.name, who.title, who.rule, who.colour);
        break;
      }
      case 'sung':
        if (e.foe && e.hits === e.of) {
          this.profile.flawless++;
          this.save();
        }
        if (e.hits === e.of) this.freeze = 0.14;
        break;
      case 'wound':
        if (!e.blocked) this.pulse(this.wound);
        break;
      case 'offer':
        this.offer.show();
        break;
      case 'chamber':
        saveClimb(run.saved);
        void this.fit();
        this.announce();
        break;
      case 'quiet':
        // A short breath, while the ball turns round in the air.
        this.pace = 0.5;
        break;
      case 'staggered':
      case 'roar':
        this.freeze = 0.09;
        break;
      case 'parry':
        this.freeze = e.wide ? 0.12 : 0.04;
        break;
      case 'surge':
        // The world holds its breath while the light breaks out.
        this.freeze = 0.07;
        this.pace = 0.35;
        break;
      case 'hit':
        if (e.direct) this.stop(e.crit ? 0.05 : e.foe.kind.guardian ? 0.035 : 0);
        break;
      case 'fall':
        if (e.foe.named) this.profile.named[e.foe.named] = (this.profile.named[e.foe.named] ?? 0) + 1;
        this.stop(e.foe.kind.guardian ? 0.16 : 0.03);
        break;
      case 'over':
        this.pace = 0.25;
        this.endIn = e.won ? 3.4 : 1.7;
        break;
      default:
        break;
    }
  }

  /** A blow is felt when time stands still for it, but never so often that the hands lose the beat. */
  private stop(seconds: number): void {
    const now = performance.now();
    if (!this.settings.shaking || seconds <= 0 || now - this.stoppedAt < 260) return;
    this.stoppedAt = now;
    this.freeze = Math.max(this.freeze, seconds);
  }

  private pulse(element: HTMLElement): void {
    element.classList.remove('go');
    void element.offsetWidth;
    element.classList.add('go');
  }

  /** A rare find deserves that everything else waits for a moment. */
  private praise(rarity: Rarity, name: string, line: string): void {
    const worth = RARITIES.indexOf(rarity);
    if (worth < 2) return;
    this.sound.cue('glory', worth - 2);
    this.freeze = Math.max(this.freeze, 0.05 + worth * 0.03);
    this.pace = 0.35;
    this.glory.className = `glory ${rarity}`;
    this.glory.replaceChildren(h('small', {}, RARITY_NAME[rarity]), h('b', {}, name), h('p', {}, line));
    this.pulse(this.glory);
  }

  /** Somebody with a name comes in, and the name comes first. */
  private herald(name: string, title: string, rule: string, colour: string): void {
    this.banner.replaceChildren(h('h1', { '--tone': colour }, name), h('p', {}, title), h('p.rule', {}, rule));
    this.banner.classList.add('person');
    this.pulse(this.banner);
  }

  private toast(image: HTMLElement, title: string, text: string, kind: string): void {
    const toast = h(`div.toast.${kind}` as 'div', {}, image, h('div', {}, h('b', {}, title), h('p', {}, text)));
    this.toasts.append(toast);
    if (this.toasts.childElementCount > 3) this.toasts.firstElementChild?.remove();
    setTimeout(() => toast.remove(), 4600);
  }

  /** The name of a place, and of who lives at its end. */
  private announce(): void {
    const { run } = this;
    const guardian = run.chamber.waves.guardian;
    this.sound.play(run.place.id, guardian ? 1 : 0);
    if (run.stage % CHAMBERS !== 0 && !guardian) return;
    const kind = guardian ? FOES[guardian] : null;
    const [title, line] = kind?.guardian ? [kind.name, kind.guardian.title] : [run.place.name, run.place.line];
    this.banner.classList.remove('person');
    this.banner.replaceChildren(h('h1', {}, title), h('p', {}, line));
    this.pulse(this.banner);
  }

  // Time.

  private frame(now: number): void {
    requestAnimationFrame((next) => this.frame(next));
    // After a long gap the game goes on where it was, instead of racing to catch up.
    const gap = (now - this.last) / 1000;
    const dt = Math.min(0.05, gap);
    this.last = now;
    if (this.mode === 'play' && !this.offer.open) this.watch.tick(gap);
    this.input.poll();
    const { run, scene } = this;
    if (!this.settings.shaking) scene.shake = 0;
    scene.fx.quiet = !this.settings.numbers;
    // Nothing happens in the dark: the climb waits until its table can be seen.
    const running = scene.ready && (this.mode === 'play' || (this.mode === 'title' && this.bot !== null));
    if (running) {
      this.freeze = Math.max(0, this.freeze - dt);
      this.pace = Math.min(1, this.pace + dt * 1.1);
      if (this.freeze <= 0) this.rest += dt * this.pace;
      while (this.rest >= TICK) {
        this.rest -= TICK;
        if (this.bot) this.bot.step(this.run);
        if (this.run.offer && !this.bot) {
          this.rest = 0;
          this.pace = 0.35;
          break;
        }
        scene.remember();
        this.run.tick();
        scene.tick(TICK);
        if (this.bot && this.run.tale) {
          this.begin(this.attract());
          break;
        }
      }
      if (this.mode === 'play') {
        // Ten times a second is as fast as anybody reads, and panels are dear to paint.
        this.hudIn -= dt;
        if (this.hudIn <= 0) {
          this.hudIn = 0.1;
          this.hud.update(run);
        }
        this.tips.tick(run, dt);
        this.flanks.tick(dt);
        this.sound.heat(run.chamber.heat, run.offer !== null || run.chamber.chant !== null);
        if (run.tale) {
          this.endIn -= dt;
          scene.tick(dt);
          if (this.endIn <= 0) this.finish();
        }
      }
    }
    this.waiting.classList.toggle('shown', this.mode === 'play' && !scene.ready && !this.offer.open);
    // Behind the menus, every second picture will do; under a pause, none.
    this.beat = !this.beat;
    this.still = this.offer.open ? this.still + 1 : 0;
    if ((this.mode === 'play' && this.still % 6 === 0) || (this.mode === 'title' && this.beat) || this.stale) {
      this.stale = false;
      scene.draw(this.rest / TICK);
      this.shown++;
    }
  }
}
