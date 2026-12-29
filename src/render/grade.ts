import { SHELLS, type ShellId } from '../game/tables/shells.ts';
import type { Depth } from './assets.ts';
import { COS, px, py, SIN } from './view.ts';

/** One step of the depth picture, in units. */
const FINE = 1 / 64;

/** How far each place's floor steps back, so that whatever stands on it stands out. */
const FLOOR: Record<ShellId, { readonly gain: number; readonly tint: readonly [number, number, number] }> = {
  moss: { gain: 0.54, tint: [0.92, 1, 1.1] },
  forge: { gain: 0.6, tint: [1, 0.94, 1.06] },
  frost: { gain: 0.4, tint: [0.84, 0.94, 1.14] },
};
/** The mountain around the table is only a frame. */
const OUTSIDE: Record<ShellId, number> = { moss: 0.62, forge: 0.66, frost: 0.44 };
/** Walls and rails keep their light: they are what the ball answers to. */
const WALLS: Record<ShellId, number> = { moss: 0.98, forge: 1.04, frost: 0.76 };

const step = (lo: number, hi: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** The playing field as white on nothing, a little soft at the edge. */
function field(id: ShellId, width: number, height: number, scale: number): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  // A quarter of the size is plenty for a soft edge.
  canvas.width = Math.ceil(width / 4);
  canvas.height = Math.ceil(height / 4);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const k = scale / 4;
  ctx.beginPath();
  for (const [x, y] of SHELLS[id].bounds) ctx.lineTo(px(x) * k, py(y) * k);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  // The wall at the head of the table, with its doors, belongs to the field too.
  ctx.fillRect(px(140) * k, 50 * k, 316 * k, (py(120) - 50) * k);
  const whole = document.createElement('canvas');
  whole.width = width;
  whole.height = height;
  const soft = whole.getContext('2d') as CanvasRenderingContext2D;
  soft.imageSmoothingQuality = 'high';
  soft.drawImage(canvas, 0, 0, canvas.width * 4, canvas.height * 4);
  return soft.getImageData(0, 0, width, height).data;
}

/**
 * Sets the light on a table: the floor goes dark, cool and quiet, the walls stay as they were painted,
 * and the mountain around it sinks into the night. Done once for each size of the screen.
 */
export function gradeTable(id: ShellId, canvas: HTMLCanvasElement, depth: Depth, scale: number): void {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const { width, height } = canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const inside = field(id, width, height, scale);
  const { gain, tint } = FLOOR[id];
  const [outer, wall] = [OUTSIDE[id], WALLS[id]];
  // The middle grey the cracks of the floor are drawn towards.
  const mid = id === 'frost' ? 128 : 84;
  for (let j = 0; j < height; j++) {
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

/** The body of every sprite in one colour, without its shadow. */
export function silhouette(canvas: HTMLCanvasElement, colour: string): HTMLCanvasElement {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const n = Number.parseInt(colour.slice(1), 16);
  for (let i = 0; i < data.length; i += 4) {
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
export function brighten(canvas: HTMLCanvasElement, gain: number, colour: number): void {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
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
