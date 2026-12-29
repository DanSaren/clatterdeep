import { TAU } from '../core/vec.ts';
import { type Sheet, surface } from './assets.ts';
import { beam, circle, drifter, glint, type Kind, light } from './shapes.ts';
import { COS, px, py } from './view.ts';

interface Passing {
  life: number;
  readonly full: number;
}
interface Mote extends Passing {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  readonly size: number;
  readonly colour: string;
  readonly weight: number;
  readonly kind: Kind;
  readonly turn: number;
}
interface Ring extends Passing {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly colour: string;
}
interface Bolt extends Passing {
  readonly points: readonly (readonly [number, number])[];
  readonly seed: number;
}
interface Word extends Passing {
  readonly text: string;
  readonly colour: string;
  readonly size: number;
  readonly x: number;
  y: number;
}
interface Glint extends Ring {
  readonly turn: number;
}
/** Somebody who has just left: the light goes up, the body stays behind. */
interface Soul extends Passing {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}
/** Something won, held up for all to see. */
interface Trophy extends Passing {
  readonly icon: string;
  readonly x: number;
  readonly y: number;
  readonly colour: string;
}

const MOST = 300;

/** Words over the table are drawn once and then only copied. */
const words = new Map<string, HTMLCanvasElement>();
function word(text: string, colour: string, size: number): HTMLCanvasElement {
  const key = `${text}|${colour}|${size}`;
  let found = words.get(key);
  if (!found) {
    if (words.size > 240) words.clear();
    const font = `700 ${size}px Grenze, serif`;
    const [, probe] = surface(1, 1);
    probe.font = font;
    const [canvas, ctx] = surface(probe.measureText(text).width + size * 0.6, size * 1.4);
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.22);
    ctx.strokeStyle = 'rgba(16,10,18,.92)';
    ctx.strokeText(text, size * 0.3, size * 0.7);
    ctx.fillStyle = colour;
    ctx.fillText(text, size * 0.3, size * 0.7);
    found = canvas;
    words.set(key, found);
  }
  return found;
}

export interface Spray {
  readonly size?: number;
  readonly life?: number;
  readonly weight?: number;
  readonly kind?: Kind;
  /** How much of the speed goes up instead of out. */
  readonly up?: number;
}

/** Everything that lives for a moment. */
export class Effects {
  private motes: Mote[] = [];
  private waves: Ring[] = [];
  private flashes: Ring[] = [];
  private circles: Ring[] = [];
  private pillars: Ring[] = [];
  private glints: Glint[] = [];
  private bolts: Bolt[] = [];
  private words: Word[] = [];
  private souls: Soul[] = [];
  private trophies: Trophy[] = [];
  private time = 0;
  /** Leaves out the numbers of every blow. */
  quiet = false;
  /** Dims whatever flashes. */
  calm = false;

  /** What was just won may be carried over into the next chamber. */
  clear(keepTrophies = false): void {
    for (const list of this.all) if (!(keepTrophies && list === this.trophies)) list.length = 0;
  }

  private get all(): Passing[][] {
    const { motes, waves, flashes, circles, pillars, glints, bolts, words, souls, trophies } = this;
    return [motes, waves, flashes, circles, pillars, glints, bolts, words, souls, trophies];
  }

  spray(x: number, y: number, z: number, count: number, colour: string, speed: number, options: Spray = {}): void {
    const { size = 2.2, life = 0.5, weight = 500, kind = 'spark', up = 1 } = options;
    for (let i = 0; i < count && this.motes.length < MOST; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.35 + Math.random() * 0.65);
      const full = life * (0.6 + Math.random() * 0.6);
      this.motes.push({
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: speed * up * (0.3 + Math.random() * 0.9),
        life: full,
        full,
        size: size * (0.6 + Math.random() * 0.7),
        colour,
        weight,
        kind,
        turn: Math.random() * TAU,
      });
    }
  }

  wave(x: number, y: number, r: number, colour: string, full = 0.4): void {
    this.waves.push({ x, y, r, life: full, full, colour });
  }
  bolt(points: Bolt['points']): void {
    this.bolts.push({ points, life: 0.24, full: 0.24, seed: Math.random() * 100 });
  }
  flash(x: number, y: number, r: number, colour: string, full = 0.25): void {
    this.flashes.push({ x, y, r, colour, life: full, full });
  }
  /** A ring of runes that turns on the floor. */
  circle(x: number, y: number, r: number, colour: string, full = 1): void {
    this.circles.push({ x, y, r, colour, life: full, full });
  }
  pillar(x: number, y: number, r: number, colour: string, full = 0.9): void {
    this.pillars.push({ x, y, r, colour, life: full, full });
  }
  glint(x: number, y: number, r: number, colour: string, full = 0.16): void {
    this.glints.push({ x, y, r, colour, life: full, full, turn: Math.random() * 1.5 });
  }
  soul(name: string, x: number, y: number, size: number, full = 0.5): void {
    this.souls.push({ name, x, y, size, life: full, full });
  }
  trophy(icon: string, x: number, y: number, colour: string, full = 1.5): void {
    this.trophies.push({ icon, x, y, colour, life: full, full });
  }
  /** `x`, `y` in picture units. */
  say(text: string, x: number, y: number, colour: string, size = 17, full = 0.75): void {
    if (this.quiet && /^\d/.test(text)) return;
    if (this.words.length > 26) this.words.shift();
    this.words.push({ text, colour, size, x, y, life: full, full });
  }

  tick(dt: number): void {
    this.time += dt;
    for (const m of this.motes) {
      m.vz -= m.weight * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      if (m.kind !== 'spark' && m.kind !== 'dust') {
        // Light things are carried by the air.
        m.vx *= 0.97;
        m.vy *= 0.97;
      }
      if (m.z < 0 && m.weight > 0) {
        m.z = 0;
        m.vz *= -0.4;
        m.vx *= 0.6;
        m.vy *= 0.6;
      }
    }
    for (const w of this.words) w.y -= 34 * dt * (0.4 + w.life / w.full);
    for (const list of this.all) {
      let kept = 0;
      for (const e of list) {
        e.life -= dt;
        if (e.life > 0) list[kept++] = e;
      }
      list.length = kept;
    }
  }

  /** What lies on the floor, under everybody's feet. */
  under(ctx: CanvasRenderingContext2D, scale: number): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const c of this.circles) {
      const t = 1 - c.life / c.full;
      const grown = 1 - (1 - Math.min(1, t * 3.2)) ** 3;
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.2) * 0.9;
      stamp(ctx, circle(c.colour), c.x, c.y, c.r * (0.4 + 0.6 * grown), this.time * 0.9 + t, scale);
    }
    for (const f of this.flashes) {
      ctx.globalAlpha = (f.life / f.full) ** 1.5 * (this.calm ? 0.4 : 1);
      const r = f.r * scale;
      ctx.drawImage(light(f.colour), px(f.x) * scale - r, py(f.y, 8) * scale - r * 0.86, r * 2, r * 1.72);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  draw(ctx: CanvasRenderingContext2D, scale: number, local: Sheet, icons: Sheet | null): void {
    this.dust(ctx, scale);
    for (const s of this.souls) {
      const t = 1 - s.life / s.full;
      ctx.globalAlpha = (1 - t) ** 1.4 * 0.85;
      local.draw(ctx, s.name, px(s.x), py(s.y, t * t * 90), s.size * (1 - t * 0.35), s.size * (1 + t * 0.5), 'pale');
    }
    ctx.globalCompositeOperation = 'lighter';
    this.sparks(ctx, scale);
    for (const p of this.pillars) {
      const t = 1 - p.life / p.full;
      const w = p.r * (t < 0.12 ? t / 0.12 : 1 - ((t - 0.12) / 0.88) ** 2) * scale;
      const h = p.r * 9 * scale;
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.8) * (this.calm ? 0.45 : 1);
      ctx.drawImage(beam(p.colour), px(p.x) * scale - w, py(p.y) * scale - h * 0.95, w * 2, h);
    }
    for (const g of this.glints) {
      const t = g.life / g.full;
      const r = g.r * (1.15 - t * 0.35) * scale;
      ctx.globalAlpha = Math.min(1, t * 1.6) * (this.calm ? 0.4 : 1);
      ctx.save();
      ctx.translate(px(g.x) * scale, py(g.y, 14) * scale);
      ctx.rotate(g.turn);
      ctx.drawImage(glint(g.colour), -r, -r, r * 2, r * 2);
      ctx.restore();
    }
    for (const w of this.waves) {
      const t = 1 - w.life / w.full;
      const r = w.r * (0.25 + 0.75 * (1 - (1 - t) ** 3)) * scale;
      ctx.strokeStyle = w.colour;
      ctx.beginPath();
      ctx.ellipse(px(w.x) * scale, py(w.y, 4) * scale, r, r * COS, 0, 0, TAU);
      for (const [width, a] of [
        [2.6, 0.25],
        [1, 0.85],
      ] as const) {
        ctx.globalAlpha = (1 - t) * a;
        ctx.lineWidth = (1 + 5 * (1 - t)) * width * scale;
        ctx.stroke();
      }
    }
    for (const b of this.bolts) this.fork(ctx, b, scale);
    ctx.globalCompositeOperation = 'source-over';
    if (icons) for (const p of this.trophies) this.raise(ctx, p, scale, icons);
    for (const w of this.words) {
      const t = w.life / w.full;
      ctx.globalAlpha = Math.min(1, t * 2.4);
      const image = word(w.text, w.colour, Math.round(w.size * scale));
      const pop = 1 + Math.max(0, t - 0.82) * 2.4;
      const [x, y] = [w.x * scale - (image.width * pop) / 2, w.y * scale - (image.height * pop) / 2];
      ctx.drawImage(image, x, y, image.width * pop, image.height * pop);
    }
    ctx.globalAlpha = 1;
  }

  private dust(ctx: CanvasRenderingContext2D, scale: number): void {
    for (const m of this.motes) {
      if (m.kind !== 'dust' && m.kind !== 'leaf') continue;
      const left = m.life / m.full;
      const x = px(m.x) * scale;
      const y = py(m.y, m.z) * scale;
      if (m.kind === 'leaf') {
        ctx.globalAlpha = Math.min(1, left * 2);
        const r = m.size * 1.6 * scale;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(m.turn + Math.sin(m.life * 7 + m.turn) * 0.8);
        ctx.drawImage(drifter('leaf', m.colour, 0), -r, -r, r * 2, r * 2);
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = left * 0.62;
      ctx.fillStyle = m.colour;
      ctx.beginPath();
      ctx.arc(x, y, m.size * (1.3 - left * 0.3) * scale, 0, TAU);
      ctx.fill();
    }
  }

  private sparks(ctx: CanvasRenderingContext2D, scale: number): void {
    ctx.lineCap = 'round';
    for (const m of this.motes) {
      if (m.kind === 'dust' || m.kind === 'leaf') continue;
      const left = m.life / m.full;
      const x = px(m.x) * scale;
      const y = py(m.y, m.z) * scale;
      ctx.globalAlpha = Math.min(1, left * 1.6);
      if (m.kind === 'spark') {
        // A streak along its way: quick ones are long, spent ones are points.
        ctx.strokeStyle = m.colour;
        ctx.lineWidth = m.size * (0.35 + left * 0.75) * scale;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(px(m.x - m.vx * 0.045) * scale, py(m.y - m.vy * 0.045, m.z - m.vz * 0.045) * scale + 0.1);
        ctx.stroke();
        continue;
      }
      const r = m.size * (m.kind === 'ember' ? 2.4 : 1.7) * (0.5 + left * 0.5) * scale;
      const image = drifter(m.kind, m.colour, Math.floor(m.turn * 9));
      if (m.kind === 'ember') ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
      else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(m.turn * (m.kind === 'flake' ? 1 + left : 0.1));
        ctx.drawImage(image, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }
  }

  private raise(ctx: CanvasRenderingContext2D, p: Trophy, scale: number, icons: Sheet): void {
    const t = 1 - p.life / p.full;
    const pop = t < 0.18 ? 1 + 2.7 * (t / 0.18 - 1) ** 3 + 1.7 * (t / 0.18 - 1) ** 2 : 1;
    const gone = Math.min(1, (1 - t) * 4);
    const y = p.y - 70 * (1 - (1 - Math.min(1, t * 2)) ** 3);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = gone * 0.8;
    const r = 62 * pop * scale;
    ctx.drawImage(light(p.colour), px(p.x) * scale - r, py(y) * scale - r, r * 2, r * 2);
    ctx.save();
    ctx.translate(px(p.x) * scale, py(y) * scale);
    ctx.rotate(this.time * 0.8);
    const g = 70 * pop * scale;
    ctx.globalAlpha = gone * 0.5;
    ctx.drawImage(glint(p.colour), -g, -g, g * 2, g * 2);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = gone;
    icons.draw(ctx, p.icon, px(p.x), py(y), Math.max(0.01, pop) * 0.72);
  }

  private fork(ctx: CanvasRenderingContext2D, b: Bolt, scale: number): void {
    const t = b.life / b.full;
    ctx.beginPath();
    // A new crooked way every few frames, as lightning does.
    let n = Math.floor(b.life * 40) + b.seed;
    const jag = () => ((Math.sin(n++ * 91.7) * 43758.5) % 1) * 14;
    b.points.forEach(([x, y], i) => {
      const [tx, ty] = [px(x), py(y, 14)];
      if (i === 0) {
        ctx.moveTo(tx * scale, ty * scale);
        return;
      }
      const from = b.points[i - 1] as readonly [number, number];
      const [fx, fy] = [px(from[0]), py(from[1], 14)];
      for (let k = 1; k < 5; k++) {
        const [kx, ky] = [fx + ((tx - fx) * k) / 5 + jag(), fy + ((ty - fy) * k) / 5 + jag()];
        ctx.lineTo(kx * scale, ky * scale);
        // Now and then a twig that leads nowhere.
        if (k % 2 === 0) {
          ctx.lineTo((kx + jag() * 1.6) * scale, (ky + jag() * 1.6) * scale);
          ctx.moveTo(kx * scale, ky * scale);
        }
      }
      ctx.lineTo(tx * scale, ty * scale);
    });
    ctx.lineJoin = 'round';
    for (const [width, colour, a] of [
      [11, '#3c62ff', 0.4],
      [4.5, '#8fb8ff', 0.75],
      [1.8, '#ffffff', 1],
    ] as const) {
      ctx.globalAlpha = a * Math.min(1, t * 1.5);
      ctx.lineWidth = width * scale;
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
  }
}

/** Lays a picture flat on the slope of the table, turned about its middle. */
export function stamp(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  x: number,
  y: number,
  r: number,
  turn: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(px(x) * scale, py(y) * scale);
  ctx.scale(1, COS);
  ctx.rotate(turn);
  ctx.drawImage(image, -r * scale, -r * scale, r * 2 * scale, r * 2 * scale);
  ctx.restore();
}
