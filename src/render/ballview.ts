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
export const heatOf = (combo: number): number => STEPS.filter((s) => combo >= s).length;

/** Places a ball has been, sixty times a second. */
const LENGTH = 15;
interface Trail {
  readonly at: Float32Array;
  head: number;
  count: number;
}

/** The ball and everything it carries: its light, its tail, and the wisps of those who bless it. */
export class BallView {
  private readonly trails = new Map<number, Trail>();
  private readonly painter: BallPainter;
  private readonly shadow: HTMLCanvasElement;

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
      if (ball.ride) continue;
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
    const [cx, cy] = [px(x), py(y, z + r)];
    if (z < 6) ctx.drawImage(this.shadow, (px(x) - r * 1.3 + 5) * s, (py(y) - r * 1.1) * s, r * 3 * s, r * 2.2 * s);
    this.tail(ctx, ball, cx, cy, colour, s);
    const wisps = this.wisps(run);
    this.orbit(ctx, wisps, cx, cy, r, time, s, false);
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
    const [red, green, blue] = rgb(colour);
    const aura: Light = [red * 0.95, green * 0.95, blue * 0.95];
    this.painter.draw(ctx, run.hero.skin, ball.spin, cx, cy, r, s, { art, near: y * SIN + (z + r) * COS }, aura);
    this.orbit(ctx, wisps, cx, cy, r, time, s, true);
  }

  private tail(ctx: CanvasRenderingContext2D, ball: Ball, cx: number, cy: number, colour: string, s: number): void {
    const trail = this.trails.get(ball.id);
    if (!trail || trail.count < 3) return;
    const { at, head, count } = trail;
    const seat = (i: number): readonly [number, number] => {
      const k = ((head - i + LENGTH) % LENGTH) * 2;
      return [at[k] as number, at[k + 1] as number];
    };
    const [ex, ey] = seat(count - 1);
    // A slow ball has no tail.
    if (Math.hypot(ex - cx, ey - cy) < ball.r * 1.8) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const [width, tone, a, reach] of [
      [1, colour, 0.34, 1],
      [0.5, '#fff4dc', 0.4, 0.62],
    ] as const) {
      const far = Math.max(2, Math.floor(count * reach));
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      let [bx, by] = [cx, cy];
      for (let i = 0; i < far; i++) {
        const [x, y] = i === 0 ? [cx, cy] : seat(i);
        const [nx, ny] = seat(Math.min(count - 1, i + 1));
        const [dx, dy] = [bx - nx, by - ny];
        const d = Math.hypot(dx, dy) || 1;
        const w = ball.r * width * (1 - i / far) ** 0.8;
        left.push([x - (dy / d) * w, y + (dx / d) * w]);
        right.push([x + (dy / d) * w, y - (dx / d) * w]);
        [bx, by] = [x, y];
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = tone;
      ctx.beginPath();
      for (const [x, y] of left) ctx.lineTo(x * s, y * s);
      for (const [x, y] of right.reverse()) ctx.lineTo(x * s, y * s);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** One wisp for every beast that has given something. */
  private wisps(run: Run): string[] {
    const beasts = new Set([...run.pack.boons.keys()].flatMap((id) => BOONS[id].beasts));
    return [...beasts].map((id) => BEASTS[id].colour);
  }

  private orbit(
    ctx: CanvasRenderingContext2D,
    wisps: string[],
    cx: number,
    cy: number,
    r: number,
    time: number,
    s: number,
    front: boolean,
  ): void {
    if (!wisps.length) return;
    ctx.globalCompositeOperation = 'lighter';
    wisps.forEach((colour, i) => {
      const lean = ((i % 4) - 1.5) * 0.5;
      for (let k = 0; k < 4; k++) {
        const a = time * 4.2 + (i / wisps.length) * TAU - k * 0.22;
        const depth = Math.sin(a);
        if (depth > 0 !== front) continue;
        const [ox, oy] = [Math.cos(a) * (r + 9), depth * (r + 9) * 0.42];
        const size = lerp(7.5, 3, k / 4) * (1 + depth * 0.2) * s;
        const x = (cx + ox * Math.cos(lean) - oy * Math.sin(lean)) * s;
        const y = (cy + ox * Math.sin(lean) + oy * Math.cos(lean)) * s;
        ctx.globalAlpha = 1 - k * 0.24;
        ctx.drawImage(light(colour), x - size, y - size, size * 2, size * 2);
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
