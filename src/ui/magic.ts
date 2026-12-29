import { surface } from '../render/assets.ts';
import { glint, light } from '../render/shapes.ts';

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly full: number;
  readonly size: number;
  readonly colour: string;
  readonly star: boolean;
}

/** Soft light needs few points, and few points are quickly painted. */
const FINE = 0.5;
/** Embers rise no further to the sides than the panel they come from. */
const WIDE = 960;
/** Seconds between two pictures. */
const BEAT = 1 / 26;

/**
 * Light that drifts and bursts over a piece of the page. Whatever lies under such a canvas is painted
 * again with every picture, so each one is no larger than it must be, and gone when it is empty.
 */
export class Magic {
  readonly canvas: HTMLCanvasElement = surface(1, 1)[0];
  private motes: Mote[] = [];
  private colours: readonly string[] = [];
  private last = 0;
  private width = 0;
  private height = 0;
  private running = false;
  /** A calm page keeps its light still. */
  calm = false;

  constructor(name: string) {
    this.canvas.className = `magic ${name}`;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.hidden = true;
  }

  /** Covers the page from the top down to `height`. With colours, embers keep rising from its lower edge. */
  spread(height: number, colours: readonly string[] = []): void {
    this.motes = [];
    this.colours = colours;
    this.width = colours.length ? Math.min(innerWidth, WIDE) : innerWidth;
    this.height = height;
    this.canvas.width = this.width * FINE;
    this.canvas.height = height * FINE;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${height}px`;
    if (colours.length) this.run();
  }

  stop(): void {
    this.running = false;
    this.motes = [];
    this.canvas.hidden = true;
  }

  burst(x: number, y: number, colour: string, count: number, speed: number): void {
    for (let i = 0; i < count && this.motes.length < 160; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.2 + Math.random() * 0.8);
      this.add(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.4 + Math.random() * 0.6, 6 + Math.random() * 13, colour, Math.random() < 0.35);
    }
    this.run();
  }

  private run(): void {
    if (this.running || this.calm) return;
    this.running = true;
    this.canvas.hidden = false;
    this.last = performance.now();
    requestAnimationFrame((now) => this.frame(now));
  }

  private add(x: number, y: number, vx: number, vy: number, life: number, size: number, colour: string, star: boolean): void {
    this.motes.push({ x, y, vx, vy, life, full: life, size, colour, star });
  }

  private frame(now: number): void {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    if (dt < BEAT * 0.8) {
      requestAnimationFrame((next) => this.frame(next));
      return;
    }
    this.last = now;
    const { width, height, colours } = this;
    const ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    if (colours.length && this.motes.length < 60 && Math.random() < dt * 26) {
      const colour = colours[Math.floor(Math.random() * colours.length)] as string;
      const x = width * (0.04 + Math.random() * 0.92);
      this.add(
        x,
        height + 8,
        (Math.random() - 0.5) * 30,
        -60 - Math.random() * 90,
        2.4 + Math.random() * 2,
        5 + Math.random() * 11,
        colour,
        false,
      );
    }
    ctx.globalCompositeOperation = 'lighter';
    let kept = 0;
    for (const m of this.motes) {
      m.life -= dt;
      if (m.life <= 0) continue;
      this.motes[kept++] = m;
      const drag = 1 - dt * (m.full < 2 ? 2.2 : 0.1);
      m.vx = m.vx * drag + Math.sin(now / 700 + m.size) * dt * 14;
      m.vy = m.vy * drag - dt * 14;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const t = m.life / m.full;
      ctx.globalAlpha = Math.min(1, t * 2, (1 - t) * 8);
      const r = m.size * (0.5 + t * 0.5);
      ctx.drawImage(m.star ? glint(m.colour) : light(m.colour), m.x - r, m.y - r, r * 2, r * 2);
    }
    this.motes.length = kept;
    if (kept || colours.length) requestAnimationFrame((next) => this.frame(next));
    else this.stop();
  }
}
