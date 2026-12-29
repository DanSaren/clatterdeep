import type { Chamber } from '../game/chamber.ts';
import { PEALS } from '../game/chamber.ts';
import { EARLY, LINE, until } from '../game/systems/blasts.ts';
import type { ShellId } from '../game/tables/shells.ts';
import { surface } from './assets.ts';
import { HEAT, heatOf } from './ballview.ts';
import { drifter, light } from './shapes.ts';
import { COS, px, py } from './view.ts';

/** Fireflies in the hollow, embers in the forge, snow on the summit: few, slow, and never in the way. */
export function air(ctx: CanvasRenderingContext2D, place: ShellId, time: number, scale: number): void {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    // Each has its own way, worked out from its number: nothing to remember, nothing to throw away.
    const own = (n: number): number => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5) % 1) + 1) % 1;
    const pace = 0.6 + own(1) * 0.8;
    let x = own(2) * 540 + 30;
    let y = own(3) * 860 + 50;
    let size = 4 + own(4) * 4;
    let a = 0.5;
    let colour = '#e8ff9c';
    if (place === 'moss') {
      x += Math.sin(time * 0.31 * pace + i) * 60;
      y += Math.cos(time * 0.23 * pace + i * 2) * 44;
      a = Math.max(0, Math.sin(time * 1.1 * pace + i * 1.7)) ** 2 * 0.8;
      size += 2;
    } else if (place === 'forge') {
      colour = i % 3 ? '#ff8a34' : '#ffc860';
      const t = (own(5) + time * 0.06 * pace) % 1;
      y = 900 - t * 860;
      x += Math.sin(time * 1.3 * pace + i) * 16;
      a = Math.sin(t * Math.PI) * (0.55 + 0.25 * Math.sin(time * 9 + i));
    } else {
      colour = '#dcefff';
      const t = (own(5) + time * 0.045 * pace) % 1;
      y = t * 880 + 20;
      x += Math.sin(time * 0.6 * pace + i) * 34;
      a = Math.sin(t * Math.PI) * 0.62;
    }
    ctx.globalAlpha = a;
    const image = place === 'frost' && i % 2 ? drifter('flake', colour, 0) : light(colour);
    const r = size * scale;
    ctx.drawImage(image, x * scale - r, y * scale - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const NAMES = ['', 'Ringing', 'Chiming', 'Pealing', 'Thundering', 'The mountain hears', 'The bell answers'] as const;
export const pealName = (tier: number): string => NAMES[Math.min(NAMES.length - 1, tier + 1)] as string;

/** The ring that is carved into the floor, and where. */
const MIDDLE = { x: 298, y: 608, r: 118 };

/** The count of a combo, as light in the floor where it can be read without looking away. */
export class Emblem {
  private count = 0;
  private pop = 0;
  private shown = 0;
  private image: HTMLCanvasElement | null = null;
  private key = '';

  tick(combo: number, dt: number): void {
    if (combo > this.count) this.pop = 1;
    if (combo > 2) this.count = combo;
    else if (this.shown <= 0) this.count = 0;
    this.pop = Math.max(0, this.pop - dt * 5);
    this.shown = combo > 2 ? Math.min(1, this.shown + dt * 6) : Math.max(0, this.shown - dt * 2);
  }

  draw(ctx: CanvasRenderingContext2D, c: Chamber, scale: number): void {
    if (this.shown <= 0) return;
    const heat = heatOf(this.count);
    const colour = HEAT[heat] as string;
    const [x, y] = [px(MIDDLE.x) * scale, py(MIDDLE.y) * scale];
    const r = MIDDLE.r * scale;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = this.shown * (0.2 + heat * 0.05 + this.pop * 0.12);
    ctx.drawImage(light(colour), x - r * 1.5, y - r * 1.5 * COS, r * 3, r * 3 * COS);
    // The ring fills up towards the next peal.
    const next = PEALS.find((p) => p > this.count) ?? this.count;
    const last = [...PEALS].reverse().find((p) => p <= this.count) ?? 0;
    const share = next > last ? (this.count - last) / (next - last) : 1;
    ctx.lineCap = 'round';
    for (const [width, a] of [
      [9, 0.22],
      [2.6, 0.9],
    ] as const) {
      ctx.globalAlpha = this.shown * a;
      ctx.strokeStyle = colour;
      ctx.lineWidth = width * scale;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * COS, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
      ctx.stroke();
    }
    const size = 1 + this.pop * 0.22;
    const text = this.text(`${this.count}`, heat > 0 ? pealName(heat - 1) : 'in a row', colour, scale);
    const [w, h] = [text.width * size, text.height * size * COS];
    ctx.globalAlpha = this.shown * (0.62 + this.pop * 0.38) * Math.min(1, 0.4 + c.comboLeft);
    ctx.drawImage(text, x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private text(count: string, name: string, colour: string, scale: number): HTMLCanvasElement {
    const key = `${count}|${name}|${scale}`;
    if (this.image && this.key === key) return this.image;
    const [canvas, ctx] = surface(230 * scale, 130 * scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.font = `600 ${92 * scale}px "Grenze Gotisch", Grenze, serif`;
    ctx.fillText(count, 115 * scale, 50 * scale);
    ctx.font = `600 ${22 * scale}px Grenze, serif`;
    ctx.fillText(name, 115 * scale, 108 * scale);
    this.image = canvas;
    this.key = key;
    return canvas;
  }
}

/** The blows on their way down. They burn red, and turn gold at the moment they can be thrown back. */
export function blows(ctx: CanvasRenderingContext2D, c: Chamber, time: number, scale: number): void {
  if (!c.blasts.length) return;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const b of c.blasts) {
    const near = until(b) < EARLY * 0.8;
    const [edge, core] = near ? ['#ffb52c', '#fff6d0'] : ['#ff3a24', '#ffd0b0'];
    const half = b.wide ? 262 : 46;
    const middle = b.wide ? 298 : b.x;
    const bow = b.wide ? 70 : 16;
    const grown = Math.min(1, (b.y - b.from) / 120);
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const u = i / 8 - 1;
      const x = middle + u * half * (0.35 + 0.65 * grown);
      const y = b.y - u * u * bow + Math.sin(i * 2.1 + time * 22) * 2.4;
      ctx.lineTo(px(x) * scale, py(y, 8) * scale);
    }
    for (const [width, colour, a] of [
      [34, edge, 0.16],
      [16, edge, 0.4],
      [5, core, 0.95],
    ] as const) {
      ctx.globalAlpha = a * (0.86 + 0.14 * Math.sin(time * 30));
      ctx.lineWidth = width * scale * (b.wide ? 1 : 0.7);
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
    if (!near) continue;
    // The bats light up: now.
    for (const x of [232, 364]) {
      ctx.globalAlpha = 0.8;
      const r = 74 * scale;
      ctx.drawImage(light('#ffc23c'), px(x) * scale - r, py(LINE + 22) * scale - r * 0.7, r * 2, r * 1.4);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
