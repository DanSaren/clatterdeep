import { lerp, TAU } from '../core/vec.ts';
import type { Chamber } from '../game/chamber.ts';
import { BEASTS, BOONS } from '../game/content/boons.ts';
import type { HeroId } from '../game/content/heroes.ts';
import type { Run } from '../game/run.ts';
import type { Ball } from '../physics/ball.ts';
import { type PlaceArt, surface } from './assets.ts';
import type { BallPainter, Light } from './ballart.ts';
import { light, rgb } from './shapes.ts';
import { COS, px, py, SIN } from './view.ts';

/** What burns inside each hero. */
const SPIRIT: Record<HeroId, string> = { warden: '#ffe0a0', fletcher: '#ffc070', lampwright: '#ff9c40', tambour: '#ff9ac8' };
/** The colour a combo burns in: every step of ten or so it grows hotter. */
export const HEAT = ['#ffe0a0', '#ffc23c', '#7cf0ff', '#a58cff', '#ff7ad0', '#ff5a5a', '#ffffff'] as const;
const STEPS = [10, 20, 35, 50, 75, 100] as const;
export function heatOf(combo: number): number {
  let heat = 0;
  while (heat < STEPS.length && combo >= (STEPS[heat] as number)) heat++;
  return heat;
}

/** Places a ball has been, sixty times a second. */
const LENGTH = 15;
interface Trail {
  readonly at: Float32Array;
  head: number;
  count: number;
}
/** The two bands of a tail: how wide, how strong, how far back. */
const BANDS = [
  [1, 0.34, 1],
  [0.5, 0.4, 0.62],
] as const;
/** The edges of a tail while it is worked out: left and right, x and y. */
const edge = new Float32Array(LENGTH * 4);

/** The light at the rim, for each colour it can have. */
const auras = new Map<string, Light>();
function auraOf(colour: string): Light {
  let aura = auras.get(colour);
  if (!aura) {
    const [r, g, b] = rgb(colour);
    aura = [r * 0.95, g * 0.95, b * 0.95];
    auras.set(colour, aura);
  }
  return aura;
}

/** The ball and everything it carries: its light, its tail, and the wisps of those who bless it. */
export class BallView {
  private readonly trails = new Map<number, Trail>();
  private readonly painter: BallPainter;
  private readonly shadow: HTMLCanvasElement;
  /** The colours of the beasts, worked out again whenever the hero has changed. */
  private wisps: readonly string[] = [];
  private of: Run['stats'] | null = null;

  constructor(painter: BallPainter) {
    this.painter = painter;
    const [shadow, ctx] = surface(64, 64);
    const fade = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
    fade.addColorStop(0, 'rgba(4,3,8,.8)');
    fade.addColorStop(0.55, 'rgba(4,3,8,.42)');
    fade.addColorStop(1, 'rgba(4,3,8,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
    this.shadow = shadow;
  }

  clear(): void {
    this.trails.clear();
  }

  /** Remembers the way of every ball. Called once a tick. */
  remember(c: Chamber): void {
    if (this.trails.size > 16) this.trails.clear();
    for (const ball of c.world.balls) {
      let trail = this.trails.get(ball.id);
      if (!trail) {
        trail = { at: new Float32Array(LENGTH * 2), head: 0, count: 0 };
        this.trails.set(ball.id, trail);
      }
      if (ball.held) {
        trail.count = 0;
        continue;
      }
      trail.head = (trail.head + 1) % LENGTH;
      trail.at[trail.head * 2] = px(ball.x);
      trail.at[trail.head * 2 + 1] = py(ball.y, ball.z + ball.r);
      trail.count = Math.min(LENGTH, trail.count + 1);
    }
  }

  private colour(c: Chamber, run: Run, ball: Ball): string {
    const mind = c.minds.get(ball.id);
    if (mind?.charged) return '#7aa8ff';
    if ((mind?.trail ?? 0) > 0) return '#ff8a30';
    if ((mind?.plough ?? 0) > 0) return '#9cff78';
    const heat = heatOf(c.combo);
    return heat ? (HEAT[heat] as string) : SPIRIT[run.hero.id];
  }

  /** The light on the floor around it. */
  pool(ctx: CanvasRenderingContext2D, c: Chamber, run: Run, scale: number): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const ball of c.world.balls) {
      if (ball.ride || ball.z > 20) continue;
      const r = ball.r * (5.4 + Math.min(1.6, c.combo * 0.03)) * scale;
      ctx.globalAlpha = 0.72;
      ctx.drawImage(light(this.colour(c, run, ball)), px(ball.x) * scale - r, py(ball.y) * scale - r * COS, r * 2, r * 2 * COS);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** `x`, `y`, `z` is where it is seen right now, between two ticks. */
  draw(
    ctx: CanvasRenderingContext2D,
    c: Chamber,
    run: Run,
    art: PlaceArt,
    ball: Ball,
    x: number,
    y: number,
    z: number,
    time: number,
  ): void {
    const s = art.scale;
    const { r } = ball;
    const colour = this.colour(c, run, ball);
    const cx = px(x);
    const cy = py(y, z + r);
    if (z < 6) ctx.drawImage(this.shadow, (px(x) - r * 1.3 + 5) * s, (py(y) - r * 1.1) * s, r * 3 * s, r * 2.2 * s);
    this.tail(ctx, ball, cx, cy, colour, s);
    if (this.of !== run.stats) {
      this.of = run.stats;
      this.wisps = wispsOf(run);
    }
    this.orbit(ctx, cx, cy, r, time, s, false);
    // A dark line between the ball and whatever lies behind it.
    ctx.fillStyle = 'rgba(8,5,12,.85)';
    ctx.beginPath();
    ctx.arc(cx * s, cy * s, (r + 1.5) * s, 0, TAU);
    ctx.fill();
    // And a close halo, so that the eye finds it at once wherever it is.
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    const h = r * 2.1 * s;
    ctx.drawImage(light(colour), cx * s - h, cy * s - h, h * 2, h * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.painter.draw(ctx, run.hero.skin, ball.spin, cx, cy, r, s, art, y * SIN + (z + r) * COS, auraOf(colour));
    this.orbit(ctx, cx, cy, r, time, s, true);
  }

  private tail(ctx: CanvasRenderingContext2D, ball: Ball, cx: number, cy: number, colour: string, s: number): void {
    const trail = this.trails.get(ball.id);
    if (!trail || trail.count < 3) return;
    const { at, head, count } = trail;
    const last = ((head - count + 1 + LENGTH) % LENGTH) * 2;
    const [wide, high] = [(at[last] as number) - cx, (at[last + 1] as number) - cy];
    // A slow ball has no tail.
    if (wide * wide + high * high < (ball.r * 1.8) ** 2) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const [width, a, reach] of BANDS) {
      const far = Math.max(2, Math.floor(count * reach));
      let bx = cx;
      let by = cy;
      for (let i = 0; i < far; i++) {
        const k = ((head - i + LENGTH) % LENGTH) * 2;
        const n = ((head - Math.min(count - 1, i + 1) + LENGTH) % LENGTH) * 2;
        const x = i === 0 ? cx : (at[k] as number);
        const y = i === 0 ? cy : (at[k + 1] as number);
        const dx = bx - (at[n] as number);
        const dy = by - (at[n + 1] as number);
        const w = (ball.r * width * (1 - i / far) ** 0.8) / (Math.sqrt(dx * dx + dy * dy) || 1);
        edge[i * 4] = (x - dy * w) * s;
        edge[i * 4 + 1] = (y + dx * w) * s;
        edge[i * 4 + 2] = (x + dy * w) * s;
        edge[i * 4 + 3] = (y - dx * w) * s;
        bx = x;
        by = y;
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = width === 1 ? colour : '#fff4dc';
      ctx.beginPath();
      for (let i = 0; i < far; i++) ctx.lineTo(edge[i * 4] as number, edge[i * 4 + 1] as number);
      for (let i = far - 1; i >= 0; i--) ctx.lineTo(edge[i * 4 + 2] as number, edge[i * 4 + 3] as number);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private orbit(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, time: number, s: number, front: boolean): void {
    const { wisps } = this;
    if (!wisps.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < wisps.length; i++) {
      const image = light(wisps[i] as string);
      const lean = ((i % 4) - 1.5) * 0.5;
      for (let k = 0; k < 4; k++) {
        const a = time * 4.2 + (i / wisps.length) * TAU - k * 0.22;
        const depth = Math.sin(a);
        if (depth > 0 !== front) continue;
        const ox = Math.cos(a) * (r + 9);
        const oy = depth * (r + 9) * 0.42;
        const size = lerp(7.5, 3, k / 4) * (1 + depth * 0.2) * s;
        const x = (cx + ox * Math.cos(lean) - oy * Math.sin(lean)) * s;
        const y = (cy + ox * Math.sin(lean) + oy * Math.cos(lean)) * s;
        ctx.globalAlpha = 1 - k * 0.24;
        ctx.drawImage(image, x - size, y - size, size * 2, size * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** One wisp for every beast that has given something. */
function wispsOf(run: Run): string[] {
  const beasts = new Set([...run.pack.boons.keys()].flatMap((id) => BOONS[id].beasts));
  return [...beasts].map((id) => BEASTS[id].colour);
}
