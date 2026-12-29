import type { GameEvent } from '../game/events.ts';
import type { PlaceId } from '../game/tables/shape.ts';
import { assetUrl, surface } from '../render/assets.ts';
import { drifter, light } from '../render/shapes.ts';
import { h } from './dom.ts';

/** What the air is full of, and what blinks in the dark. */
const AIR: Record<
  PlaceId,
  { readonly colour: string; readonly rise: number; readonly kind: 'ember' | 'flake' | 'leaf'; readonly eyes: string }
> = {
  moss: { colour: '#d8ff8c', rise: -9, kind: 'ember', eyes: '#ffe060' },
  library: { colour: '#ffdc98', rise: -5, kind: 'ember', eyes: '#c8b0ff' },
  garden: { colour: '#ffb0d8', rise: 17, kind: 'leaf', eyes: '#ffb0e0' },
  forge: { colour: '#ff9440', rise: -34, kind: 'ember', eyes: '#ff7a3c' },
  frost: { colour: '#e4f2ff', rise: 24, kind: 'flake', eyes: '#8ce4ff' },
};
/** Pictures a second. Scenery is looked past, not at. */
const RATE = 12;
const FINE = 0.5;
const COUNT = 9;

interface Speck {
  x: number;
  y: number;
  turn: number;
  pace: number;
}

/** The mountain on both sides of the page: a tall piece of the place, and a little life in front of it. */
export class Flanks {
  readonly root = h('div.flanks', { 'aria-hidden': 'true' });
  private readonly sides = [h('div.flank.west'), h('div.flank.east')] as const;
  private readonly canvases = [surface(1, 1)[0], surface(1, 1)[0]] as const;
  private readonly specks: Speck[] = [];
  /** Only the picture, for machines that have enough to do. */
  private still = false;
  private place: PlaceId | null = null;
  private wide = 0;
  private high = 0;
  private time = 0;
  private rest = 0;
  /** Shines for a moment when something great happens in the middle. */
  private glow = 0;
  private hue = '#ffcf6a';

  constructor() {
    this.sides.forEach((side, i) => {
      side.append(h('i'), this.canvases[i] as HTMLCanvasElement);
    });
    this.root.append(...this.sides);
    for (let i = 0; i < COUNT * 2; i++)
      this.specks.push({ x: Math.random(), y: Math.random(), turn: Math.random() * 6, pace: 0.6 + Math.random() * 0.8 });
  }

  show(place: PlaceId): void {
    if (place === this.place) return;
    this.place = place;
    for (const side of this.sides) (side.firstElementChild as HTMLElement).style.backgroundImage = `url(${assetUrl(`flank-${place}`)})`;
  }

  /** `margin` is the room beside the panels. Where there is none, there is nothing. */
  resize(margin: number): void {
    this.wide = margin < 70 ? 0 : Math.min(300, margin + 46);
    this.high = innerHeight;
    this.root.hidden = this.wide === 0;
    this.root.style.setProperty('--flank', `${this.wide}px`);
    for (const canvas of this.canvases) {
      canvas.width = Math.max(1, this.wide * FINE);
      canvas.height = this.high * FINE;
    }
  }

  halt(still: boolean): void {
    this.still = still;
    this.root.classList.toggle('still', still);
  }

  /** Whether anything moves here. */
  get alive(): boolean {
    return this.wide > 0 && !this.still;
  }

  hear(e: GameEvent): void {
    const flare = (hue: string, strength: number): void => {
      this.hue = hue;
      this.glow = Math.max(this.glow, strength);
    };
    if (e.type === 'surge') flare('#ffcf6a', 1);
    else if (e.type === 'peal') flare('#8cf0ff', 0.6);
    else if (e.type === 'sung' && e.hits === e.of) flare('#ffe08a', 1);
    else if (e.type === 'windup' || e.type === 'named') flare('#ff5a3c', 0.8);
    else if (e.type === 'wound' && !e.blocked) flare('#ff3a3a', 0.7);
    else if (e.type === 'over') flare(e.won ? '#ffe9a8' : '#6a7cff', 1);
  }

  tick(dt: number): void {
    if (!this.alive || !this.place) return;
    this.rest += dt;
    if (this.rest < 1 / RATE) return;
    const step = Math.min(0.2, this.rest);
    this.rest = 0;
    this.time += step;
    this.glow = Math.max(0, this.glow - step * 0.9);
    const air = AIR[this.place];
    for (const s of this.specks) {
      s.y += (air.rise * s.pace * step) / this.high;
      s.x += (Math.sin(this.time * s.pace + s.turn) * 7 * step) / this.wide;
      if (s.y < -0.03) s.y = 1.03;
      if (s.y > 1.03) s.y = -0.03;
    }
    this.canvases.forEach((canvas, side) => {
      this.paint(canvas, side, air);
    });
  }

  private paint(canvas: HTMLCanvasElement, side: number, air: (typeof AIR)[PlaceId]): void {
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const { wide, high, time } = this;
    ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, wide, high);
    ctx.globalCompositeOperation = 'lighter';
    if (this.glow > 0.02) {
      ctx.globalAlpha = this.glow * 0.5;
      const r = wide * 1.5;
      ctx.drawImage(light(this.hue), (side ? 0 : wide) - r, high * 0.46 - r * 1.3, r * 2, r * 2.6);
    }
    for (let i = side * COUNT; i < (side + 1) * COUNT; i++) {
      const s = this.specks[i] as Speck;
      const r = (air.kind === 'ember' ? 9 : 6) * s.pace;
      ctx.globalAlpha = 0.35 + 0.4 * Math.sin(time * 1.4 * s.pace + s.turn) ** 2;
      ctx.drawImage(
        air.kind === 'ember' ? light(air.colour) : drifter(air.kind, air.colour, 0),
        s.x * wide - r,
        s.y * high - r,
        r * 2,
        r * 2,
      );
    }
    // Somebody is always watching. They blink, and then they are somewhere else.
    const turn = Math.floor(time / 7 + side * 0.5);
    const at = (time / 7 + side * 0.5) % 1;
    const own = (n: number): number => (((Math.sin(turn * 91.3 + side * 47.1 + n * 311.7) * 43758.5) % 1) + 1) % 1;
    if (own(1) < 0.62 && at > 0.1 && at < 0.8) {
      const open = at > 0.42 && at < 0.45 ? 0.1 : Math.min(1, (at - 0.1) * 14, (0.8 - at) * 14);
      const [x, y] = [wide * (0.25 + own(2) * 0.5), high * (0.16 + own(3) * 0.7)];
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = air.eyes;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + s * 7, y, 3.6, Math.max(0.4, 3.4 * open), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
