import { clamp, lerp, TAU } from '../core/vec.ts';
import type { Chamber } from '../game/chamber.ts';
import { BEASTS } from '../game/content/boons.ts';
import { AFFIXES } from '../game/content/foes.ts';
import { FUSE, NAMED } from '../game/content/named.ts';
import { CHAMBERS, PLACES } from '../game/content/places.ts';
import type { Foe, PropState, Reward } from '../game/entities.ts';
import type { Run } from '../game/run.ts';
import { LIFT } from '../game/systems/foes.ts';
import { age, isShut, untouched } from '../game/systems/named.ts';
import { chestPrice } from '../game/systems/props.ts';
import type { Ball } from '../physics/ball.ts';
import { air, beat, blows, Emblem } from './ambience.ts';
import { loadTable, type PlaceArt, picture, Sheet, surface, type Tint } from './assets.ts';
import { BallPainter } from './ballart.ts';
import { BallView } from './ballview.ts';
import { Critters } from './critters.ts';
import { Effects, stamp } from './fx.ts';
import { react } from './reactions.ts';
import { beam, circle, light } from './shapes.ts';
import { COS, pictureOf, px, py, WINDOW } from './view.ts';

export const REWARD_ART: Record<Reward['kind'], { icon: string; label: string; colour: string }> = {
  beast: { icon: '', label: '', colour: '#ffffff' },
  relic: { icon: 'relic-splinter', label: 'Relics', colour: '#d58cff' },
  gold: { icon: 'purse', label: 'Gold', colour: '#ffd45a' },
  heart: { icon: 'life-2', label: 'Rest', colour: '#ff7a7a' },
  market: { icon: 'relic-luckycoin', label: 'Market', colour: '#ffc060' },
  dread: { icon: 'relic-fang', label: 'Dread', colour: '#ff5a3c' },
  guardian: { icon: 'relic-crown', label: 'Onward', colour: '#ffe9a8' },
  hidden: { icon: 'relic-moon', label: 'Hidden', colour: '#c0a8ff' },
};

/** The rock beside the table, a few points wide: stretched over the page it is soft by itself. */
function backdrop(table: HTMLCanvasElement): string {
  const [canvas, ctx] = surface(24, 16);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(table, 0, table.height * 0.1, table.width, table.height * 0.8, 0, 0, 24, 16);
  ctx.fillStyle = 'rgba(11,10,15,.74)';
  ctx.fillRect(0, 0, 24, 16);
  // In two steps, so that no single point keeps its corners.
  const [middle, first] = surface(96, 60);
  first.imageSmoothingQuality = 'high';
  first.drawImage(canvas, 0, 0, 96, 60);
  const [large, soft] = surface(640, 400);
  soft.imageSmoothingQuality = 'high';
  soft.drawImage(middle, 0, 0, 640, 400);
  return large.toDataURL('image/jpeg', 0.8);
}

/** What a door gives, in as few words as fit under it. */
function promise(reward: Reward): string {
  switch (reward.kind) {
    case 'beast':
      return 'a blessing';
    case 'relic':
      return 'one of three';
    case 'gold':
      return `${reward.amount} pieces`;
    case 'heart':
      return `${reward.halves / 2} hearts`;
    case 'market':
      return 'spend gold';
    case 'dread':
      return 'relic, then champions';
    case 'hidden':
      return 'something kept';
    default:
      return 'and a rare relic';
  }
}

/** The light a bumper gives when it is struck. */
const BUMP = { moss: '#ff8a3c', forge: '#ff8a3c', frost: '#6cc8ff', library: '#7cc8ff', garden: '#ff8ad0' } as const;

interface Actor {
  readonly y: number;
  readonly paint: () => void;
}

/** Draws one climb. It listens, it never decides. */
export class Scene {
  readonly canvas: HTMLCanvasElement;
  readonly fx = new Effects();
  readonly spin: number[] = [];
  art: PlaceArt | null = null;
  icons: Sheet | null = null;
  shake = 0;
  tiltX = 0;
  tiltY = 0;
  /** Seconds since the scene began; keeps lamps and legs moving. */
  time = 0;
  shrineGlow = 0;
  /** Called with a dim picture of the surroundings whenever another table is laid out. */
  onPlace: (backdrop: string) => void = () => {};
  private balls: BallView | null = null;
  private readonly emblem = new Emblem();
  private readonly critters = new Critters();
  /** How far the eye has gone down a tall table, in units of the picture, and how quickly it goes. */
  private cam = 0;
  private camSpeed = 0;
  /** From 1 to 0: the dark before a table that has just been laid out. */
  private dusk = 0;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly before = new Map<number, { x: number; y: number; z: number }>();
  private scale = 0;
  private wanted = '';
  private run: Run | null = null;
  private off: () => void = () => {};
  private readonly shadow: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    const [shadow, ctx] = surface(64, 64);
    const fade = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    fade.addColorStop(0, 'rgba(10,8,16,.62)');
    fade.addColorStop(0.6, 'rgba(10,8,16,.3)');
    fade.addColorStop(1, 'rgba(10,8,16,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
    this.shadow = shadow;
  }

  follow(run: Run): void {
    this.off();
    this.run = run;
    this.look(true);
    this.fx.clear();
    this.before.clear();
    this.balls?.clear();
    this.off = run.bus.on((event) => react(this, run, event));
  }

  /** How wide the window on the table is, in units, for the page to make room. */
  get width(): number {
    return this.run ? pictureOf(this.run.chamber.size).width : 696;
  }

  /** Whether the pictures of the present table are there. */
  get ready(): boolean {
    return this.art !== null && this.art.id === this.run?.chamber.shell.id;
  }

  /** The top of what is seen, in units of the picture. */
  get top(): number {
    return this.cam;
  }

  /** Fits the picture into a box on the page. Resolves once the right art is there. */
  async resize(height: number, ratio: number): Promise<void> {
    const scale = Math.round(clamp((height * ratio) / WINDOW, 0.5, 2) * 200) / 200;
    this.canvas.style.height = `${height}px`;
    this.canvas.style.width = `${(height * this.width) / WINDOW}px`;
    if (scale !== this.scale) {
      this.scale = scale;
      this.art = null;
      this.wanted = '';
      this.icons = null;
    }
    await this.prepare();
  }

  /** Loads the table the climb has come to, if it is another one. */
  async prepare(): Promise<void> {
    if (!this.run || !this.scale) return;
    const { id } = this.run.chamber.shell;
    const key = `${id}@${this.scale}`;
    if (this.wanted === key) return;
    this.wanted = key;
    const { scale } = this;
    const [art, icons, skins] = await Promise.all([loadTable(id as PlaceArt['id'], scale), picture('icons'), picture('balls')]);
    if (this.wanted !== key) return;
    this.balls ??= new BallView(new BallPainter(skins));
    this.icons ??= new Sheet('icons', icons, scale);
    this.art = art;
    this.dusk = 1;
    this.canvas.width = art.table.width;
    this.canvas.height = Math.round(WINDOW * scale);
    this.look(true);
    this.onPlace(backdrop(art.table));
  }

  /** Paints the next table ahead of time, while the doors stand open. */
  ahead(): void {
    const { run } = this;
    if (!run) return;
    const step = run.stage % CHAMBERS;
    if (step < CHAMBERS - 1) void loadTable(run.tableOf(run.stage + 1), this.scale);
    else for (const g of run.chamber.gates) if (g.reward.kind === 'guardian') void loadTable(PLACES[g.reward.to].tables[0], this.scale);
  }

  /** The eye follows the ball up a tall table, and is back before the ball is. */
  private look(at_once = false): void {
    const c = this.run?.chamber;
    if (!c) return;
    const most = pictureOf(c.size).height - WINDOW;
    if (most <= 0) {
      this.cam = 0;
      return;
    }
    let low = 0;
    for (const b of c.world.balls) if (b !== c.waiting) low = Math.max(low, b.y + Math.max(0, b.vy) * 0.28);
    const top = 330;
    const wanted = c.chant || !low ? most : most * clamp((low - top) / (c.size.hearth - 60 - top), 0, 1);
    if (at_once) {
      this.cam = wanted;
      this.camSpeed = 0;
      return;
    }
    // A spring without a bounce.
    this.camSpeed += ((wanted - this.cam) * 42 - this.camSpeed * 13) / 60;
    this.cam = clamp(this.cam + this.camSpeed / 60, 0, most);
  }

  /** Remembers where the balls are, so that fast screens see them glide between two ticks. */
  remember(): void {
    for (const ball of this.run?.chamber.world.balls ?? []) {
      const seat = this.before.get(ball.id);
      if (seat) {
        seat.x = ball.x;
        seat.y = ball.y;
        seat.z = ball.z;
      } else this.before.set(ball.id, { x: ball.x, y: ball.y, z: ball.z });
    }
    if (this.before.size > 40) this.before.clear();
    if (this.run) this.balls?.remember(this.run.chamber);
  }

  tick(dt: number): void {
    this.time += dt;
    this.fx.tick(dt);
    this.emblem.tick(this.run?.chamber.combo ?? 0, dt);
    this.dusk = Math.max(0, this.dusk - dt * 2.4);
    if (this.run) this.critters.tick(this.run.chamber, dt);
    this.look();
    this.shake = Math.max(0, this.shake - dt * 26);
    this.tiltX *= 0.86;
    this.tiltY *= 0.86;
    this.shrineGlow += ((this.run?.owed ? 1 : 0) - this.shrineGlow) * Math.min(1, dt * 5);
    for (let i = 0; i < this.spin.length; i++) this.spin[i] = (this.spin[i] as number) * 0.985;
  }

  draw(alpha: number): void {
    const { ctx, art, run } = this;
    if (!run) return;
    // Another table is being laid out: better dark for a moment than the wrong one.
    if (!art || !this.ready) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b0a0f';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    const c = run.chamber;
    const s = art.scale;
    const jolt = this.shake;
    const dx = Math.round((Math.sin(this.time * 91) * jolt * 0.5 + this.tiltX) * s);
    const dy = Math.round((Math.cos(this.time * 77) * jolt * 0.5 + this.tiltY) * s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (dx || dy) {
      ctx.fillStyle = '#0b0a0f';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    const down = Math.round(this.cam * s);
    const tall = Math.min(this.canvas.height, art.table.height - down);
    ctx.setTransform(1, 0, 0, 1, dx, dy);
    ctx.drawImage(art.table, 0, down, art.table.width, tall, 0, 0, art.table.width, tall);
    ctx.setTransform(1, 0, 0, 1, dx, dy - down);
    this.floor(c, run, art);
    this.emblem.draw(ctx, c, s);
    this.fx.under(ctx, s);
    this.balls?.pool(ctx, c, run, s);
    this.actors(c, run, art, alpha);
    this.lamps(c, art);
    air(ctx, art.place, this.time, s, art.table.width / s, this.cam);
    beat(ctx, c, s);
    blows(ctx, c, this.time, s);
    this.fly(c, art);
    this.fx.draw(ctx, s, art.local, this.icons);
    if (c.phase === 'quiet') this.signs(c);
    if (this.dusk > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = this.dusk ** 1.4;
      ctx.fillStyle = '#0b0a0f';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.globalAlpha = 1;
    }
  }

  // Layers, from the floor up.

  private floor(c: Chamber, run: Run, art: PlaceArt): void {
    const { ctx } = this;
    const [sx, sy] = c.shell.shrine;
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 5);
    this.insert(art, sx, sy + 92, run.owed > 0, pulse);
    if (this.shrineGlow > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.shrineGlow * (0.55 + 0.2 * pulse);
      stamp(ctx, circle('#ffcf6a'), sx, sy + 30, 60, this.time * 0.6, this.scale);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (c.chant) this.hush(c);
    for (const foe of c.foes) this.menace(foe);
    const mouth = c.shell.rail.path[0] as readonly [number, number, number];
    this.insert(art, mouth[0], mouth[1] + 62, c.phase === 'play' && c.living.length > 3, pulse);
    for (const g of c.gates) this.insert(art, g.x, 142, true, pulse);
    for (const p of c.patches) {
      const k = Math.min(1, p.left);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * k * (0.8 + 0.2 * Math.sin(this.time * 17 + p.x));
      this.glow('#ff7a28', p.x, p.y, 2, p.r * 1.5);
      if (Math.random() < 0.16)
        this.fx.spray(p.x, p.y, 2, 1, Math.random() < 0.5 ? '#ffb040' : '#ff6a20', p.r * 1.2, {
          life: 0.5,
          weight: -60,
          up: 0.8,
          size: 3,
          kind: 'ember',
        });
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const { centre, hearth, bar } = c.size;
    if (c.drift > 0) this.bar(centre - 182, centre + 182, hearth + 6, Math.min(1, c.drift), '#bfe8ff', '#5aa8e8');
    if (c.bulwark > 0) this.bar(centre - 108, centre + 108, bar - 2, Math.min(1, c.bulwark), '#ffe9a0', '#ffb040');
  }

  /** While somebody chants the table goes dark, and the ball hangs in a ring of light. */
  private hush(c: Chamber): void {
    const { ctx } = this;
    const { chant } = c;
    if (!chant) return;
    ctx.globalAlpha = 0.5 * chant.calm;
    ctx.fillStyle = '#07050c';
    ctx.fillRect(0, this.cam * this.scale, this.canvas.width, this.canvas.height);
    const [x, y] = c.size.seal;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = chant.calm;
    stamp(ctx, circle(chant.ours ? '#ff8ad0' : '#ffcf6a'), x, y, 116, this.time * 0.5, this.scale);
    ctx.globalAlpha = chant.calm * 0.7;
    const [w, tall] = [110 * this.scale, 330 * this.scale];
    ctx.drawImage(beam(chant.ours ? '#ff8ad0' : '#ffd890'), px(x) * this.scale - w / 2, py(y + 8) * this.scale - tall * 0.95, w, tall);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private fly(c: Chamber, art: PlaceArt): void {
    const { fly } = c;
    if (!fly || fly.gone) return;
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    this.glow('#ffd84a', fly.x, fly.y, 22, 62 + 8 * Math.sin(this.time * 9));
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const wing = Math.floor(this.time * 26) % 4;
    art.things.draw(ctx, `fly-${wing === 3 ? 1 : wing}`, px(fly.x), py(fly.y, 14), 1.25);
    if (Math.random() < 0.6) this.fx.spray(fly.x, fly.y, 26, 1, '#ffe08a', 30, { life: 0.9, weight: 40, kind: 'ember', size: 4 });
  }

  /** Everything that means harm stands in a red light. A guardian about to strike sets the floor alight. */
  private menace(foe: Foe): void {
    if (foe.gone) return;
    const { ctx } = this;
    const guard = foe.kind.guardian;
    const angry = foe.state === 'winds' || foe.state === 'strikes';
    ctx.drawImage(
      this.shadow,
      (px(foe.x) - foe.r * 1.5) * this.scale,
      (py(foe.y) - foe.r * 0.9) * this.scale,
      foe.r * 3.3 * this.scale,
      foe.r * 2 * this.scale,
    );
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (angry ? 0.75 + 0.2 * Math.sin(this.time * 18) : 0.8) * Math.min(1, foe.state === 'digs' ? foe.t : 1);
    this.glow(foe.frozen > 0 ? '#5ab4ff' : '#ff4228', foe.x, foe.y + foe.r * 0.2, 0, foe.r * (angry ? 3 : 2.5));
    if (guard && foe.state === 'winds') {
      const t = Math.min(1, foe.t / guard.warning);
      ctx.globalAlpha = 0.35 + 0.6 * t;
      stamp(ctx, circle('#ff5a34'), foe.x, foe.y + 10, 60 + 110 * t, -this.time * (0.6 + 2 * t), this.scale);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** An arrow of glass in the floor. */
  private insert(art: PlaceArt, x: number, y: number, lit: boolean, pulse: number): void {
    art.local.draw(this.ctx, 'arrow', px(x), py(y));
    if (!lit) return;
    this.ctx.globalAlpha = pulse;
    art.local.draw(this.ctx, 'arrow-lit', px(x), py(y));
    this.ctx.globalCompositeOperation = 'lighter';
    this.ctx.globalAlpha = pulse * 0.5;
    this.glow('#ffb84a', x, y, 0, 34);
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.globalAlpha = 1;
  }

  /** A wall of light or snow across the table. */
  private bar(x0: number, x1: number, y: number, k: number, core: string, edge: string): void {
    const { ctx } = this;
    const s = this.scale;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [width, colour, a] of [
      [16, edge, 0.2],
      [8, edge, 0.45],
      [3, core, 0.95],
    ] as const) {
      ctx.globalAlpha = a * k * (0.85 + 0.15 * Math.sin(this.time * 12));
      ctx.lineWidth = width * s;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const x = lerp(x0, x1, i / 12);
        const wave = Math.sin(i * 1.7 + this.time * 6) * 2.2;
        if (i) ctx.lineTo(px(x) * s, (py(y, 8) + wave) * s);
        else ctx.moveTo(px(x) * s, (py(y, 8) + wave) * s);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private glow(colour: string, x: number, y: number, z: number, r: number): void {
    const s = this.scale;
    this.ctx.drawImage(light(colour), (px(x) - r) * s, (py(y, z) - r * 0.86) * s, r * 2 * s, r * 1.72 * s);
  }

  private actors(c: Chamber, run: Run, art: PlaceArt, alpha: number): void {
    const { ctx } = this;
    for (const [x, y] of c.size.gates) if (!c.gates.some((g) => g.x === x)) art.local.draw(ctx, 'door', px(x), py(y - 7));
    const list: Actor[] = art.cutouts.map((cut) => ({ y: cut.foot, paint: () => ctx.drawImage(cut.image, cut.x, cut.y) }));
    this.critters.each((y, draw) => void list.push({ y, paint: () => draw(ctx, art) }));
    if (!run.owed && !c.shrineHolds) {
      const [x, y] = c.shell.shrine;
      list.push({ y: y + 6, paint: () => art.local.draw(ctx, 'door', px(x), py(y + 6), 0.82, 0.66) });
    }
    for (const prop of c.props) list.push({ y: prop.y, paint: () => this.prop(c, art, prop) });
    for (const foe of c.foes) if (!foe.gone) list.push({ y: foe.y, paint: () => this.foe(c, art, foe) });
    c.shell.spinners.forEach((spinner, i) => {
      const frame = Math.floor(this.time * 30 * (this.spin[i] ?? 0)) % 6;
      list.push({ y: spinner.y, paint: () => art.things.draw(ctx, `spinner-${frame}`, px(spinner.x), py(spinner.y)) });
    });
    for (const d of c.drops)
      list.push({
        y: d.y,
        paint: () => {
          const name = d.kind === 'gold' ? `coin-${Math.floor(this.time * 9 + d.x) % 6}` : d.kind === 'spark' ? 'mote' : 'heart';
          const big = d.kind === 'heart' ? 1.5 : 1 + Math.min(0.7, d.value * 0.05);
          art.things.draw(ctx, name, px(d.x), py(d.y, d.z + (d.kind === 'gold' ? 0 : 3 + Math.sin(this.time * 5 + d.x) * 2)), big);
        },
      });
    const flying: Ball[] = [];
    const rolling: Ball[] = [];
    for (const ball of c.world.balls) (ball.ride ? flying : rolling).push(ball);
    for (const ball of rolling) list.push({ y: ball.y - 4, paint: () => this.ball(c, run, art, ball, alpha) });
    c.world.flippers.forEach((flipper, i) => {
      const { spec } = flipper;
      // What rests on a bat stands behind it; what has slipped past stands in front.
      const near = rolling.reduce<Ball | null>(
        (best, b) => (Math.abs(b.x - spec.x) < spec.length + 16 && (!best || b.y > best.y) ? b : best),
        null,
      );
      const line = near ? spec.y + Math.tan(flipper.angle) * (near.x - spec.x) : spec.y;
      list.push({ y: line, paint: () => this.bat(c, art, i) });
    });
    const drawn = Math.round(c.draw * 4);
    const [lx, ly] = c.size.launch;
    list.push({ y: ly + 15, paint: () => art.things.draw(ctx, `plunger-${drawn}`, px(lx), py(ly + 17)) });
    list.sort((a, b) => a.y - b.y);
    for (const actor of list) actor.paint();
    for (const m of c.missiles) this.missile(art, m);
    ctx.drawImage(art.rail, 0, 0);
    for (const ball of flying) this.ball(c, run, art, ball, alpha);
  }

  private bat(c: Chamber, art: PlaceArt, i: number): void {
    const flipper = c.world.flippers[i] as Chamber['world']['flippers'][number];
    const { spec } = flipper;
    const name = `${spec.length > 70 ? 'bat' : 'small'}-${spec.side === -1 ? 'l' : 'r'}-${Math.round(flipper.lift * 8)}`;
    const stuck = (c.gummed[i] as number) > 0;
    const tint: Tint = c.tilted > 0 ? 'dark' : stuck && art.place === 'frost' ? 'ice' : 'plain';
    art.things.draw(this.ctx, name, px(spec.x), py(spec.y), 1, 1, tint);
    if (stuck) {
      const at = c.flipperPoint(i);
      art.local.draw(this.ctx, 'shot', px(at.x), py(at.y, 14), 1.7, 1.2);
    }
  }

  private ball(c: Chamber, run: Run, art: PlaceArt, ball: Ball, alpha: number): void {
    if (!this.balls) return;
    const seat = this.before.get(ball.id);
    const near = seat && Math.hypot(seat.x - ball.x, seat.y - ball.y) < 60;
    const x = near ? lerp(seat.x, ball.x, alpha) : ball.x;
    const y = near ? lerp(seat.y, ball.y, alpha) : ball.y;
    const z = near ? lerp(seat.z, ball.z, alpha) : ball.z;
    this.balls.draw(this.ctx, c, run, art, ball, x, y, z, this.time);
  }

  private missile(art: PlaceArt, m: Chamber['missiles'][number]): void {
    const { ctx } = this;
    const s = this.scale;
    if (!m.ours) {
      ctx.drawImage(this.shadow, (px(m.x) - 10) * s, (py(m.y) - 7) * s, 20 * s, 14 * s);
      art.local.draw(ctx, 'shot', px(m.x), py(m.y, 10 + Math.sin(m.age * 6) * 3), 1.25);
      return;
    }
    const colour = {
      storm: '#8fb8ff',
      fire: '#ff8a30',
      frost: '#9fe0ff',
      moss: '#a0e060',
      arrow: '#ffe2a0',
      rune: '#7cf0ff',
      lamp: '#ffcf6a',
      beat: '#ff8ad0',
      iron: '#ffffff',
    }[m.element];
    const speed = Math.hypot(m.vx, m.vy) || 1;
    const tail = m.element === 'arrow' ? 34 : m.element === 'lamp' ? 30 : 20;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const [x, y] = [px(m.x), py(m.y, 12)];
    const [ex, ey] = [x - (m.vx / speed) * tail, y - (m.vy / speed) * tail * COS];
    for (const [width, a] of [
      [9, 0.32],
      [3, 1],
    ] as const) {
      ctx.globalAlpha = a;
      ctx.strokeStyle = width > 5 ? colour : '#ffffff';
      ctx.lineWidth = width * s;
      ctx.beginPath();
      ctx.moveTo(x * s, y * s);
      ctx.lineTo(ex * s, ey * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.85;
    this.glow(colour, m.x, m.y, 12, 22);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private prop(c: Chamber, art: PlaceArt, prop: PropState): void {
    const { ctx } = this;
    const [x, y] = [px(prop.x), py(prop.y)];
    // A knock runs through things for a moment.
    const knock = prop.touched < 0.25 ? Math.sin(prop.touched * 50) * (0.25 - prop.touched) * 0.35 : 0;
    if (prop.kind === 'bumper') {
      art.local.draw(ctx, prop.touched < 0.09 ? 'bumper-hit' : 'bumper', x, y, 1 + knock, 1 - knock);
    } else if (prop.kind === 'rune') {
      const sign = prop.id % 4;
      art.things.draw(ctx, prop.done ? 'rune-2-0' : `rune-0-${sign}`, x, y);
      if (!prop.done) {
        ctx.globalAlpha = 0.45 + 0.45 * Math.sin(this.time * 2.4 + prop.id);
        art.things.draw(ctx, `rune-1-${sign}`, x, y);
        ctx.globalAlpha = 1;
      }
    } else if (prop.kind === 'torch') {
      art.things.draw(ctx, prop.done ? 'torch-lit' : 'torch', x + knock * 12, y);
      if (prop.done && Math.random() < 0.5)
        this.fx.spray(prop.x, prop.y, 27, 1, Math.random() < 0.5 ? '#ffc050' : '#ff7a20', 22, {
          life: 0.5,
          weight: -130,
          up: 1.4,
          size: 4,
          kind: 'ember',
        });
    } else if (prop.kind === 'chest') {
      const word = prop.free ? 'coffer' : 'chest';
      art.things.draw(ctx, `${word}-${prop.done ? 2 : 0}`, x + knock * 14, y, 1.15);
      if (!prop.done && !prop.free)
        this.label(`${chestPrice(c)}`, x, y + 13, c.climb.gold >= chestPrice(c) ? '#ffe08a' : '#a89a90', 14, 'purse');
    } else art.local.draw(ctx, 'crack', x + knock * 20, y, 1, 1 - prop.hits * 0.05);
  }

  /** Small lettering on the table, with a picture before it. */
  private label(text: string, x: number, y: number, colour: string, size: number, icon?: string): void {
    const { ctx } = this;
    const s = this.scale;
    ctx.font = `700 ${size * s}px Grenze, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = 'rgba(14,10,16,.9)';
    const shift = icon ? 6 : 0;
    ctx.strokeText(text, (x + shift) * s, y * s);
    ctx.fillStyle = colour;
    ctx.fillText(text, (x + shift) * s, y * s);
    if (icon) this.icons?.draw(ctx, icon, x + shift - size * 0.3 * text.length - 7, y + 1, 0.4);
  }

  private foe(c: Chamber, art: PlaceArt, foe: Foe): void {
    const { ctx } = this;
    const { kind } = foe;
    const s = this.scale;
    const guard = kind.guardian !== undefined;
    const own = foe.named ? NAMED[foe.named] : null;
    let sx = (foe.affix ? 1.2 : 1) * (own?.size ?? 1);
    if (!guard) sx *= 1.24;
    let sy = sx;
    let x = px(foe.x);
    const y = py(foe.y);
    let name = `${kind.id}-${Math.floor(foe.step / (guard ? 5 : 5.5) + foe.phase) % 6}`;
    if (foe.state === 'digs') {
      const t = clamp(foe.t / (guard ? 1.6 : 0.9), 0, 1);
      const back = 1 + 1.4 * (t - 1) ** 3 + 0.5 * (t - 1) ** 2;
      sy *= Math.max(0.02, back * t);
      sx *= 0.6 + 0.4 * t;
      if (Math.random() < 0.5) this.fx.spray(foe.x, foe.y + 4, 2, 1, '#6a5a48', guard ? 120 : 60, { kind: 'dust', life: 0.5, size: 4 });
    } else if (foe.state === 'strikes') {
      const beat = foe.t % (LIFT + 3.6);
      if (beat < LIFT) {
        name = `${kind.id}-strike`;
        sy *= 1 + 0.06 * Math.sin(foe.t * 24);
        x += Math.sin(foe.t * 40) * beat * 1.2;
      }
    } else if (foe.state === 'winds') {
      name = `${kind.id}-strike-${foe.t < 0.35 ? 0 : 1}`;
      x += Math.sin(foe.t * 46) * 1.6;
    } else if (foe.state === 'lies') {
      sy *= 0.4;
      sx *= 1.1;
    }
    if (kind.id === 'pagewing' && foe.state === 'walks' && isShut(c, foe)) name = 'pagewing-shut';
    // One about to go off swells with every tick of its clock.
    if (foe.named === 'tick') {
      const fuse = age(c, foe) / FUSE;
      sx *= 1 + 0.12 * fuse * Math.max(0, Math.sin(this.time * (4 + fuse * 26)));
      sy = sx;
    }
    // While somebody chants, the singer sways and the others hold their breath.
    if (c.chant?.foe === foe) sy *= 1 + 0.05 * Math.sin(c.chant.t * 9);
    // Struck things flatten, then spring back.
    if (foe.hurt < 0.22) {
      const k = Math.sin((foe.hurt / 0.22) * Math.PI) * (guard ? 0.03 : 0.16);
      sx *= 1 + k;
      sy *= 1 - k;
    }
    if (foe.affix) this.halo(foe, AFFIXES[foe.affix].colour);
    if (own) this.halo(foe, own.colour);
    const tint: Tint = foe.frozen > 0 ? 'ice' : foe.state === 'lies' ? 'dark' : foe.hurt < 0.06 ? 'pale' : 'plain';
    if (own && untouched(c, foe)) {
      ctx.globalAlpha = 0.62;
    }
    art.local.draw(ctx, name, x, y, sx, sy, tint, own ? art.local.coat(kind.id, own.hue) : '');
    ctx.globalAlpha = 1;
    if (foe.burn.left > 0 && Math.random() < 0.4)
      this.fx.spray(foe.x, foe.y, 18, 1, Math.random() < 0.5 ? '#ffb040' : '#ff6a20', 26, {
        life: 0.45,
        weight: -120,
        up: 1.2,
        size: 4,
        kind: 'ember',
      });
    if (foe.chill > 0 && Math.random() < 0.12)
      this.fx.spray(foe.x, foe.y, 26, 1, '#c8f0ff', 26, { life: 0.8, weight: 60, size: 3.4, kind: 'flake' });
    if (foe.guard > 0 && !guard) {
      // Shields are counted in studs over the head.
      for (let i = 0; i < foe.guard; i++) {
        ctx.fillStyle = '#10121a';
        ctx.fillRect((x + (i - foe.guard / 2) * 9) * s, (y - foe.r * 2.5) * s, 8 * s, 6 * s);
        ctx.fillStyle = '#b8c8dc';
        ctx.fillRect((x + (i - foe.guard / 2) * 9 + 1) * s, (y - foe.r * 2.5 + 1) * s, 6 * s, 4 * s);
      }
    } else if (!guard && foe.hp < foe.maxHp && foe.state !== 'digs') {
      const w = foe.r * (own ? 2.4 : 1.7);
      const top = y - foe.r * 2.45;
      ctx.fillStyle = 'rgba(14,10,16,.85)';
      ctx.fillRect((x - w / 2 - 1.5) * s, (top - 1.5) * s, (w + 3) * s, 7 * s);
      ctx.fillStyle = foe.state === 'lies' ? '#8fb0c8' : '#ff5a44';
      ctx.fillRect((x - w / 2) * s, top * s, w * clamp(foe.hp / foe.maxHp, 0, 1) * s, 4 * s);
    }
    if (own && foe.state !== 'digs')
      this.label(
        foe.named === 'tick' ? `${own.name}  ${Math.max(0, Math.ceil(FUSE - age(c, foe)))}` : own.name,
        x,
        y - foe.r * 2.45 - 13,
        own.colour,
        16,
      );
    if (foe.held > 0 && foe.state !== 'digs') this.stars(foe, x, y);
  }

  /** Champions stand in a ring of their own light. */
  private halo(foe: Foe, colour: string): void {
    const { ctx } = this;
    const s = this.scale;
    const r = foe.r * (1.25 + 0.06 * Math.sin(this.time * 4 + foe.phase));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.4;
    this.glow(colour, foe.x, foe.y, 0, r * 1.9);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.ellipse(px(foe.x) * s, py(foe.y) * s, r * s, r * 0.72 * s, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private stars(foe: Foe, x: number, y: number): void {
    const { ctx } = this;
    const s = this.scale;
    ctx.fillStyle = '#ffe88a';
    for (let i = 0; i < 3; i++) {
      const a = this.time * 5 + (i * TAU) / 3;
      ctx.fillRect((x + Math.cos(a) * foe.r * 0.7 - 1.5) * s, (y - foe.r * 2.3 + Math.sin(a) * 4) * s, 3.4 * s, 3.4 * s);
    }
  }

  private lamps(c: Chamber, art: PlaceArt): void {
    const { ctx } = this;
    const [sx, sy] = c.shell.shrine;
    const flicker = 0.85 + 0.1 * Math.sin(this.time * 7.3) + 0.05 * Math.sin(this.time * 19);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.32 + this.shrineGlow * 0.6) * flicker;
    this.glow('#ffb04a', sx, sy - 28, 44, 46 + this.shrineGlow * 30);
    if (this.shrineGlow > 0.02) {
      ctx.globalAlpha = this.shrineGlow * (0.5 + 0.12 * Math.sin(this.time * 3));
      const [w, tall] = [44 * this.scale, 250 * this.scale];
      ctx.drawImage(beam('#ffc860'), px(sx) * this.scale - w / 2, py(sy + 34) * this.scale - tall * 0.95, w, tall);
    }
    for (const d of c.drops) {
      if (d.kind === 'gold') continue;
      ctx.globalAlpha = d.kind === 'heart' ? 0.7 + 0.2 * Math.sin(this.time * 6) : 0.5;
      this.glow(d.kind === 'heart' ? '#ff5a7a' : '#6cf0c0', d.x, d.y, d.z + 6, d.kind === 'heart' ? 34 : 15);
    }
    ctx.globalAlpha = 0.34 * flicker;
    for (const side of [-151, 175]) this.glow('#ffb04a', c.size.centre + side, 78, 118, 34);
    for (const prop of c.props) {
      if (prop.kind === 'bumper' && prop.touched < 0.3) {
        ctx.globalAlpha = (0.3 - prop.touched) * 3.2;
        this.glow(BUMP[art.place], prop.x, prop.y, 16, 84);
      } else if (prop.kind === 'torch' && prop.done) {
        ctx.globalAlpha = 0.6 * flicker;
        this.glow('#ff9a3a', prop.x, prop.y, 28, 56);
      }
    }
    for (const g of c.gates) {
      ctx.globalAlpha = 0.75 * flicker;
      this.glow(g.reward.kind === 'beast' ? BEASTS[g.reward.beast].colour : REWARD_ART[g.reward.kind].colour, g.x, 78, 26, 56);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (c.phase === 'quiet' && Math.random() < 0.35)
      this.fx.spray(60 + Math.random() * (c.size.right - 100), 200 + Math.random() * (c.size.hearth - 100), 0, 1, '#ffe6b0', 10, {
        life: 1.4,
        weight: -80,
        size: 3,
        kind: 'ember',
      });
  }

  /** What waits behind each open door. */
  private signs(c: Chamber): void {
    if (!this.icons) return;
    for (const g of c.gates) {
      const y = py(g.y, 34) + Math.sin(this.time * 2.6 + g.x) * 2.5;
      const { icon, label } = REWARD_ART[g.reward.kind];
      const beast = g.reward.kind === 'beast' ? g.reward.beast : null;
      const place = g.reward.kind === 'guardian' ? PLACES[g.reward.to] : null;
      const big = icon === 'purse' || icon.startsWith('life') ? 1.1 : 0.56;
      this.icons.draw(this.ctx, beast ? `${beast}-gift` : place ? `place-${place.id}` : icon, px(g.x), y, big);
      this.label(beast ? BEASTS[beast].name : place ? place.name.replace('The ', '') : label, px(g.x), py(g.y) + 13, '#fff0cc', 16);
      this.label(promise(g.reward), px(g.x), py(g.y) + 27, '#d8c8a4', 12);
    }
  }
}
