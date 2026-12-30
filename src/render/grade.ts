import { breathe } from '../core/work.ts';
import type { PlaceId, Shell } from '../game/tables/shape.ts';
import type { Depth } from './atelier.ts';
import { COS, px, py, SIN } from './view.ts';

/** For pictures that are read back point by point: they stay where the processor can reach them. */
export function workbench(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  // The two kinds of canvas do the same things; only the page knows the first one.
  if (typeof document === 'undefined') {
    const canvas = new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement;
    return [canvas, canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D];
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D];
}

/** One step of the depth picture, in units. */
const FINE = 1 / 64;

/** How far each place's floor steps back, so that whatever stands on it stands out. */
const FLOOR: Record<PlaceId, { readonly gain: number; readonly tint: readonly [number, number, number] }> = {
  moss: { gain: 0.54, tint: [0.92, 1, 1.1] },
  forge: { gain: 0.6, tint: [1, 0.94, 1.06] },
  frost: { gain: 0.4, tint: [0.84, 0.94, 1.14] },
  library: { gain: 0.5, tint: [0.94, 0.92, 1.2] },
  garden: { gain: 0.42, tint: [0.9, 0.9, 1.16] },
};
/** The mountain around the table is only a frame. */
const OUTSIDE: Record<PlaceId, number> = { moss: 0.62, forge: 0.66, frost: 0.44, library: 0.66, garden: 0.68 };
/** Walls and rails keep their light: they are what the ball answers to. */
const WALLS: Record<PlaceId, number> = { moss: 0.98, forge: 1.04, frost: 0.76, library: 1.02, garden: 0.82 };

const step = (lo: number, hi: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** The playing field as white on nothing, a little soft at the edge. */
function field(shell: Shell, width: number, height: number, scale: number): Uint8ClampedArray {
  // A quarter of the size is plenty for a soft edge.
  const [canvas, ctx] = workbench(Math.ceil(width / 4), Math.ceil(height / 4));
  const k = scale / 4;
  ctx.beginPath();
  for (const [x, y] of shell.bounds) ctx.lineTo(px(x) * k, py(y) * k);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  // The wall at the head of the table, with its doors, belongs to the field too.
  ctx.fillRect(px(shell.size.centre - 158) * k, 50 * k, 316 * k, (py(120) - 50) * k);
  const [, soft] = workbench(width, height);
  soft.imageSmoothingQuality = 'high';
  soft.drawImage(canvas, 0, 0, canvas.width * 4, canvas.height * 4);
  return soft.getImageData(0, 0, width, height).data;
}

/**
 * Sets the light on a table: the floor goes dark, cool and quiet, the walls stay as they were painted,
 * and the mountain around it sinks into the night. Done once for each size of the screen.
 */
export async function gradeTable(shell: Shell, canvas: HTMLCanvasElement, depth: Depth, scale: number): Promise<void> {
  const id = shell.place;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const { width, height } = canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  await breathe();
  const inside = field(shell, width, height, scale);
  const { gain, tint } = FLOOR[id];
  const [outer, wall] = [OUTSIDE[id], WALLS[id]];
  // The middle grey the cracks of the floor are drawn towards.
  const mid = id === 'frost' ? 128 : 84;
  for (let j = 0; j < height; j++) {
    if (j % 16 === 0) await breathe();
    const v = Math.min(depth.height - 1, Math.floor(j / scale));
    const ground = ((v + 0.5 - py(0)) / COS) * SIN;
    // Brightest in the middle, where most of the fight is.
    const down = (j / height - 0.46) * 1.5;
    for (let i = 0; i < width; i++) {
      const at = (j * width + i) * 4;
      const u = Math.min(depth.width - 1, Math.floor(i / scale));
      const high = ((depth.near[v * depth.width + u] as number) * FINE - ground) * COS;
      const r = data[at] as number;
      const g = data[at + 1] as number;
      const b = data[at + 2] as number;
      const grey = r * 0.3 + g * 0.59 + b * 0.11;
      const within = (inside[at + 3] as number) / 255;
      const side = (i / width - 0.47) * 1.7;
      const pool = 1.16 - 0.34 * Math.min(1, side * side + down * down);
      const tall = step(3, 11, high);
      const low = 1 - tall;
      // Less contrast and less colour on the floor, none taken from the walls.
      const calm = 0.34 * low * within;
      const pale = 0.3 * low * within;
      const lit = within * (tall * wall + low * gain * pool) + (1 - within) * outer;
      const flat = mid * calm;
      const keep = 1 - calm;
      const cool = low * within;
      data[at] = ((r + (grey - r) * pale) * keep + flat) * lit * (1 + (tint[0] - 1) * cool);
      data[at + 1] = ((g + (grey - g) * pale) * keep + flat) * lit * (1 + (tint[1] - 1) * cool);
      data[at + 2] = ((b + (grey - b) * pale) * keep + flat) * lit * (1 + (tint[2] - 1) * cool);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Sprites carry their shadow with them; whatever is thinner than this belongs to it. */
const SOLID = 190;

/** Points at a stretch, before the page gets a turn. */
const STRETCH = 1 << 18;

/** The body of every sprite in one colour, without its shadow. */
export async function silhouette(canvas: HTMLCanvasElement, colour: string): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const n = Number.parseInt(colour.slice(1), 16);
  for (let i = 0; i < data.length; i += 4) {
    if (i % STRETCH === 0) await breathe();
    const a = data[i + 3] as number;
    data[i] = n >> 16;
    data[i + 1] = (n >> 8) & 255;
    data[i + 2] = n & 255;
    data[i + 3] = a <= SOLID ? 0 : ((a - SOLID) * 255) / (255 - SOLID);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Lifts sprites out of the dusk they were painted in: more light, more colour. */
export async function brighten(canvas: HTMLCanvasElement, gain: number, colour: number): Promise<void> {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    if (i % STRETCH === 0) await breathe();
    // Shadows are painted in as thin black: they stay as they are.
    if ((data[i + 3] as number) < SOLID) continue;
    const r = data[i] as number;
    const g = data[i + 1] as number;
    const b = data[i + 2] as number;
    const grey = r * 0.3 + g * 0.59 + b * 0.11;
    data[i] = (grey + (r - grey) * colour) * gain + 5;
    data[i + 1] = (grey + (g - grey) * colour) * gain + 5;
    data[i + 2] = (grey + (b - grey) * colour) * gain + 7;
  }
  ctx.putImageData(image, 0, 0);
}

/** Turns the colours of a picture round the wheel, by degrees: another coat for the same body. */
export function turnHue(data: Uint8ClampedArray, degrees: number): void {
  const a = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const m = [
    0.299 + 0.701 * c + 0.168 * s,
    0.587 - 0.587 * c + 0.33 * s,
    0.114 - 0.114 * c - 0.497 * s,
    0.299 - 0.299 * c - 0.328 * s,
    0.587 + 0.413 * c + 0.035 * s,
    0.114 - 0.114 * c + 0.292 * s,
    0.299 - 0.3 * c + 1.25 * s,
    0.587 - 0.588 * c - 1.05 * s,
    0.114 + 0.886 * c - 0.203 * s,
  ] as const;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const r = data[i] as number;
    const g = data[i + 1] as number;
    const b = data[i + 2] as number;
    data[i] = m[0] * r + m[1] * g + m[2] * b;
    data[i + 1] = m[3] * r + m[4] * g + m[5] * b;
    data[i + 2] = m[6] * r + m[7] * g + m[8] * b;
  }
}
