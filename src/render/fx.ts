import { TAU } from '../core/vec.ts';
import { surface } from './assets.ts';
import { px, py } from './view.ts';

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  readonly full: number;
  readonly size: number;
  readonly colour: string;
  readonly weight: number;
  /** Lights add to the picture, dust covers it. */
  readonly bright: boolean;
}
interface Wave {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  life: number;
  readonly full: number;
  readonly colour: string;
}
interface Bolt {
  readonly points: readonly (readonly [number, number])[];
  life: number;
  readonly seed: number;
}
interface Word {
  readonly text: string;
  readonly colour: string;
  readonly size: number;
  x: number;
  y: number;
  life: number;
  readonly full: number;
}
interface Flash {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly colour: string;
  life: number;
  readonly full: number;
}

const MOST = 260;

/** Soft round lights, one picture for each colour. */
const lights = new Map<string, HTMLCanvasElement>();
export function light(colour: string): HTMLCanvasElement {
  let found = lights.get(colour);
  if (!found) {
    const [canvas, ctx] = surface(96, 96);
    const fade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    const [r, g, b] = rgb(colour);
    for (const [at, a] of [
      [0, 0.95],
      [0.12, 0.62],
      [0.35, 0.24],
      [0.65, 0.07],
      [1, 0],
    ] as const)
      fade.addColorStop(at, `rgba(${r},${g},${b},${a})`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 96, 96);
    found = canvas;
    lights.set(colour, found);
  }
  return found;
}

const rgb = (c: string): readonly [number, number, number] => [
  Number.parseInt(c.slice(1, 3), 16),
  Number.parseInt(c.slice(3, 5), 16),
  Number.parseInt(c.slice(5, 7), 16),
];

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

/** Everything that lives for a moment. */
export class Effects {
  private motes: Mote[] = [];
  private waves: Wave[] = [];
  private bolts: Bolt[] = [];
  private words: Word[] = [];
  private flashes: Flash[] = [];
  /** Leaves out the numbers of every blow. */
  quiet = false;

  clear(): void {
    this.motes = [];
    this.waves = [];
    this.bolts = [];
    this.words = [];
    this.flashes = [];
  }

  spray(
    x: number,
    y: number,
    z: number,
    count: number,
    colour: string,
    speed: number,
    options: { size?: number; life?: number; weight?: number; bright?: boolean; up?: number } = {},
  ): void {
    const { size = 2.2, life = 0.5, weight = 500, bright = true, up = 1 } = options;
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
        bright,
      });
    }
  }

  wave(x: number, y: number, r: number, colour: string, full = 0.4): void {
    this.waves.push({ x, y, r, life: full, full, colour });
  }
  bolt(points: Bolt['points']): void {
    this.bolts.push({ points, life: 0.22, seed: Math.random() * 100 });
  }
  flash(x: number, y: number, r: number, colour: string, full = 0.25): void {
    this.flashes.push({ x, y, r, colour, life: full, full });
  }
  /** `x`, `y` in picture units. */
  say(text: string, x: number, y: number, colour: string, size = 17, full = 0.75): void {
    if (this.quiet && /^\d/.test(text)) return;
    if (this.words.length > 26) this.words.shift();
    this.words.push({ text, colour, size, x, y, life: full, full });
  }

  tick(dt: number): void {
    for (const m of this.motes) {
      m.life -= dt;
      m.vz -= m.weight * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      if (m.z < 0 && m.weight > 0) {
        m.z = 0;
        m.vz *= -0.4;
        m.vx *= 0.6;
        m.vy *= 0.6;
      }
    }
    for (const w of this.words) {
      w.life -= dt;
      w.y -= 34 * dt * (0.4 + w.life / w.full);
    }
    for (const list of [this.waves, this.bolts, this.flashes]) for (const e of list) e.life -= dt;
    this.motes = this.motes.filter((e) => e.life > 0);
    this.waves = this.waves.filter((e) => e.life > 0);
    this.bolts = this.bolts.filter((e) => e.life > 0);
    this.words = this.words.filter((e) => e.life > 0);
    this.flashes = this.flashes.filter((e) => e.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D, scale: number): void {
    for (const bright of [false, true]) {
      ctx.globalCompositeOperation = bright ? 'lighter' : 'source-over';
      for (const m of this.motes) {
        if (m.bright !== bright) continue;
        const left = m.life / m.full;
        const size = m.size * (bright ? 0.4 + left * 0.8 : 1.3 - left * 0.3) * scale;
        const x = px(m.x) * scale;
        const y = py(m.y, m.z) * scale;
        ctx.globalAlpha = bright ? Math.min(1, left * 1.6) : left * 0.55;
        ctx.fillStyle = m.colour;
        if (bright) ctx.fillRect(x - size / 2, y - size / 2, size, size);
        else {
          ctx.beginPath();
          ctx.arc(x, y, size, 0, TAU);
          ctx.fill();
        }
      }
    }
    for (const f of this.flashes) {
      ctx.globalAlpha = (f.life / f.full) ** 1.5;
      const r = f.r * scale;
      ctx.drawImage(light(f.colour), px(f.x) * scale - r, py(f.y, 8) * scale - r * 0.86, r * 2, r * 1.72);
    }
    for (const w of this.waves) {
      const t = 1 - w.life / w.full;
      const r = w.r * (0.25 + 0.75 * (1 - (1 - t) ** 3)) * scale;
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = w.colour;
      ctx.lineWidth = (1 + 5 * (1 - t)) * scale;
      ctx.beginPath();
      ctx.ellipse(px(w.x) * scale, py(w.y, 4) * scale, r, r * 0.82, 0, 0, TAU);
      ctx.stroke();
    }
    for (const b of this.bolts) this.fork(ctx, b, scale);
    ctx.globalCompositeOperation = 'source-over';
    for (const w of this.words) {
      const t = w.life / w.full;
      ctx.globalAlpha = Math.min(1, t * 2.4);
      const image = word(w.text, w.colour, Math.round(w.size * scale));
      const pop = 1 + Math.max(0, t - 0.82) * 2.4;
      ctx.drawImage(
        image,
        w.x * scale - (image.width * pop) / 2,
        w.y * scale - (image.height * pop) / 2,
        image.width * pop,
        image.height * pop,
      );
    }
    ctx.globalAlpha = 1;
  }

  private fork(ctx: CanvasRenderingContext2D, b: Bolt, scale: number): void {
    const t = b.life / 0.22;
    ctx.beginPath();
    // A new crooked way every few frames, as lightning does.
    let n = Math.floor(b.life * 40) + b.seed;
    const jag = () => (((Math.sin(n++ * 91.7) * 43758.5) % 1) + 0) * 13;
    b.points.forEach(([x, y], i) => {
      const [tx, ty] = [px(x), py(y, 14)];
      if (i === 0) {
        ctx.moveTo(tx * scale, ty * scale);
        return;
      }
      const [fx, fy] = [px((b.points[i - 1] as readonly [number, number])[0]), py((b.points[i - 1] as readonly [number, number])[1], 14)];
      for (let k = 1; k < 5; k++) ctx.lineTo((fx + ((tx - fx) * k) / 5 + jag()) * scale, (fy + ((ty - fy) * k) / 5 + jag()) * scale);
      ctx.lineTo(tx * scale, ty * scale);
    });
    ctx.lineJoin = 'round';
    for (const [width, colour, a] of [
      [9, '#3c62ff', 0.35],
      [4, '#8fb8ff', 0.7],
      [1.6, '#ffffff', 1],
    ] as const) {
      ctx.globalAlpha = a * Math.min(1, t * 1.5);
      ctx.lineWidth = width * scale;
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
  }
}
