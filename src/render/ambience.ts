import type { Chamber } from '../game/chamber.ts';
import { PEALS } from '../game/chamber.ts';
import type { Blast } from '../game/entities.ts';
import { early, until } from '../game/systems/blasts.ts';
import { ROLL } from '../game/systems/rhythm.ts';
import type { PlaceId } from '../game/tables/shape.ts';
import { surface } from './assets.ts';
import { HEAT, heatOf } from './ballview.ts';
import { drifter, light } from './shapes.ts';
import { COS, px, py } from './view.ts';

/** Each speck has its own way, worked out once from its number. */
const SPECKS = 16;
const own = Float32Array.from({ length: SPECKS * 6 }, (_, k) => {
  const [i, n] = [Math.floor(k / 6), k % 6];
  return (((Math.sin(i * 127.1 + n * 311.7) * 43758.5) % 1) + 1) % 1;
});

/** Fireflies in the hollow, embers in the forge, snow on the summit: few, slow, and never in the way. */
export function air(ctx: CanvasRenderingContext2D, place: PlaceId, time: number, scale: number, width: number, top: number): void {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < SPECKS; i++) {
    const at = i * 6;
    const pace = 0.6 + (own[at + 1] as number) * 0.8;
    let x = (own[at + 2] as number) * (width - 156) + 30;
    let y = (own[at + 3] as number) * 860 + 50;
    let size = 4 + (own[at + 4] as number) * 4;
    let a = 0.5;
    let colour = '#e8ff9c';
    if (place === 'moss') {
      x += Math.sin(time * 0.31 * pace + i) * 60;
      y += Math.cos(time * 0.23 * pace + i * 2) * 44;
      a = Math.max(0, Math.sin(time * 1.1 * pace + i * 1.7)) ** 2 * 0.8;
      size += 2;
    } else if (place === 'library') {
      // Dust in the light of a candle.
      colour = i % 4 ? '#ffe0a0' : '#c0a8ff';
      x += Math.sin(time * 0.17 * pace + i) * 40;
      y += Math.sin(time * 0.11 * pace + i * 3) * 60;
      a = 0.2 + 0.3 * Math.max(0, Math.sin(time * 0.7 * pace + i * 2.1));
      size -= 1;
    } else if (place === 'garden') {
      // Petals that let go, now and then a glow-worm among them.
      colour = i % 3 ? '#ffb0d8' : '#fff0b0';
      const t = ((own[at + 5] as number) + time * 0.035 * pace) % 1;
      y = t * 900;
      x += Math.sin(time * 0.8 * pace + i) * 46;
      a = Math.sin(t * Math.PI) * (i % 3 ? 0.5 : 0.8);
    } else if (place === 'forge') {
      colour = i % 3 ? '#ff8a34' : '#ffc860';
      const t = ((own[at + 5] as number) + time * 0.06 * pace) % 1;
      y = 900 - t * 860;
      x += Math.sin(time * 1.3 * pace + i) * 16;
      a = Math.sin(t * Math.PI) * (0.55 + 0.25 * Math.sin(time * 9 + i));
    } else {
      colour = '#dcefff';
      const t = ((own[at + 5] as number) + time * 0.045 * pace) % 1;
      y = t * 880 + 20;
      x += Math.sin(time * 0.6 * pace + i) * 34;
      a = Math.sin(t * Math.PI) * 0.62;
    }
    ctx.globalAlpha = a;
    const image =
      place === 'frost' && i % 2 ? drifter('flake', colour, 0) : place === 'garden' && i % 3 ? drifter('leaf', colour, 0) : light(colour);
    const r = size * scale;
    ctx.drawImage(image, x * scale - r, (y + top) * scale - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const NAMES = ['', 'Ringing', 'Chiming', 'Pealing', 'Thundering', 'The mountain hears', 'The bell answers'] as const;
export const pealName = (tier: number): string => NAMES[Math.min(NAMES.length - 1, tier + 1)] as string;

/** How wide the ring is that is carved into the floor. */
const RING = 118;
const HOOP = [
  [9, 0.22],
  [2.6, 0.9],
] as const;
const GOTHIC = '"Grenze Gotisch", Grenze, serif';

/** The count of a combo, as light in the floor where it can be read without looking away. */
export class Emblem {
  private count = 0;
  private pop = 0;
  private shown = 0;
  /** By colour and text. */
  private readonly stamps = new Map<string, Map<string, HTMLCanvasElement>>();
  private scale = 0;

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
    const [x, y] = [px(c.size.seal[0]) * scale, py(c.size.seal[1]) * scale];
    const r = RING * scale;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = this.shown * (0.2 + heat * 0.05 + this.pop * 0.12);
    ctx.drawImage(light(colour), x - r * 1.5, y - r * 1.5 * COS, r * 3, r * 3 * COS);
    // The ring fills up towards the next peal.
    let last = 0;
    let next = this.count;
    for (const p of PEALS) {
      if (p <= this.count) last = p;
      else {
        next = p;
        break;
      }
    }
    const share = next > last ? (this.count - last) / (next - last) : 1;
    ctx.lineCap = 'round';
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * COS, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
    for (const [width, a] of HOOP) {
      ctx.globalAlpha = this.shown * a;
      ctx.lineWidth = width * scale;
      ctx.stroke();
    }
    const size = 1 + this.pop * 0.22;
    ctx.globalAlpha = this.shown * (0.62 + this.pop * 0.38) * Math.min(1, 0.4 + c.comboLeft);
    if (this.scale !== scale) {
      this.scale = scale;
      this.stamps.clear();
    }
    // The count is put together from its figures, so that no hit has to wait for a new picture.
    const count = `${this.count}`;
    let wide = 0;
    for (let i = 0; i < count.length; i++) wide += this.stamp(count[i] as string, colour, 92, GOTHIC).width;
    let pen = x - (wide * size) / 2;
    for (let i = 0; i < count.length; i++) {
      const image = this.stamp(count[i] as string, colour, 92, GOTHIC);
      ctx.drawImage(image, pen, y - (15 * scale + image.height / 2) * size * COS, image.width * size, image.height * size * COS);
      pen += image.width * size;
    }
    const name = this.stamp(heat > 0 ? pealName(heat - 1) : 'in a row', colour, 22, 'Grenze, serif');
    ctx.drawImage(
      name,
      x - (name.width * size) / 2,
      y + (43 * scale - name.height / 2) * size * COS,
      name.width * size,
      name.height * size * COS,
    );
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** A figure or a few words, painted once in each colour. */
  private stamp(text: string, colour: string, size: number, font: string): HTMLCanvasElement {
    let texts = this.stamps.get(colour);
    if (!texts) {
      texts = new Map();
      this.stamps.set(colour, texts);
    }
    let found = texts.get(text);
    if (!found) {
      const high = size * this.scale;
      const [, probe] = surface(1, 1);
      probe.font = `600 ${high}px ${font}`;
      const [canvas, ctx] = surface(Math.ceil(probe.measureText(text).width), high * 1.3);
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colour;
      ctx.font = probe.font;
      ctx.fillText(text, 0, high * 0.65);
      found = canvas;
      texts.set(text, found);
    }
    return found;
  }
}

/** What is sung for the left hand, for the right, and for both. */
const HANDS = { '-1': '#5cd0ff', '1': '#ffa63c', '2': '#ff7ad0', '0': '#ff3a24' } as const;

/** The blows on their way down. They burn red, and turn gold at the moment they can be thrown back. */
export function blows(ctx: CanvasRenderingContext2D, c: Chamber, time: number, scale: number): void {
  if (!c.blasts.length) return;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const b of c.blasts) {
    if (b.tight) note(ctx, c, b, time, scale);
    else wave(ctx, c, b, time, scale);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function wave(ctx: CanvasRenderingContext2D, c: Chamber, b: Blast, time: number, scale: number): void {
  const near = until(c, b) < early(c, b) * 0.8;
  const [edge, core] = near ? ['#ffb52c', '#fff6d0'] : [HANDS[`${b.side}`], '#ffd0b0'];
  const half = b.wide ? c.size.right / 2 - 24 : 46;
  const middle = b.wide ? c.size.centre : b.x;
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
  if (!near) return;
  // The bats light up: now. Only the one that is asked, if one is.
  for (const side of [-1, 1] as const) {
    if (b.side !== 0 && b.side !== 2 && b.side !== side) continue;
    ctx.globalAlpha = 0.8;
    const r = 74 * scale;
    ctx.drawImage(light('#ffc23c'), px(c.size.centre + side * 66) * scale - r, py(c.size.line + 22) * scale - r * 0.7, r * 2, r * 1.4);
  }
}

/** A beat of a chant: a bead of light on its thread, and a ring that closes on the bat as it comes. */
function note(ctx: CanvasRenderingContext2D, c: Chamber, b: Blast, time: number, scale: number): void {
  const left = until(c, b);
  const now = Math.abs(left) < early(c, b);
  const colour = HANDS[`${b.side}`];
  const sides = b.side === 2 ? ([-1, 1] as const) : ([b.side as -1 | 1] as const);
  const t = Math.min(1, 1 - left / ROLL);
  for (const side of sides) {
    const x1 = c.size.centre + side * 66;
    const x = b.side === 2 ? b.x0 + (x1 - b.x0) * Math.min(1, t) : b.x;
    const [sx, sy] = [px(x) * scale, py(b.y, 10) * scale];
    const [ex, ey] = [px(x1) * scale, py(c.size.line + 6, 10) * scale];
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    const big = (now ? 58 : 40) * scale;
    ctx.globalAlpha = 1;
    ctx.drawImage(light(now ? '#ffe08a' : colour), sx - big, sy - big, big * 2, big * 2);
    // A wedge that points to the hand it is meant for.
    const r = (11 + 1.5 * Math.sin(time * 16)) * scale;
    ctx.fillStyle = now ? '#fffbe0' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(sx + side * r * 1.25, sy);
    ctx.lineTo(sx - side * r * 0.8, sy - r);
    ctx.lineTo(sx - side * r * 0.8, sy + r);
    ctx.fill();
    const ring = (16 + 62 * Math.max(0, left / ROLL)) * scale;
    ctx.globalAlpha = 0.25 + 0.7 * t;
    ctx.strokeStyle = now ? '#ffe9a0' : colour;
    ctx.lineWidth = (now ? 5 : 2.6) * scale;
    ctx.beginPath();
    ctx.ellipse(ex, ey, ring, ring * COS, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 16 * scale, 16 * scale * COS, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** For those who drum: the bat whose turn it is glows when its beat comes round. */
export function beat(ctx: CanvasRenderingContext2D, c: Chamber, scale: number): void {
  if (!c.drums || c.chant || c.phase !== 'play') return;
  const { cadence, place } = c;
  const next = cadence.side === 0 ? -1 : -cadence.side;
  // Before the first stroke the pulse simply goes on, for whoever wants to join in.
  const since = cadence.count > 0 ? cadence.since : c.time % place.beat;
  const off = Math.abs(since - place.beat) / place.beat;
  const strength = Math.max(0, 1 - off * 2.6) * (cadence.count > 1 ? 1 : 0.4);
  if (strength <= 0) return;
  const x = c.size.centre + next * 66;
  const r = 66 * scale;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = strength * 0.85;
  ctx.drawImage(light('#ff70bc'), px(x) * scale - r, py(c.size.line + 20) * scale - r * 0.7, r * 2, r * 1.4);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
