import { TAU } from '../core/vec.ts';
import { surface } from './assets.ts';

/** Small pictures made of light, drawn once for each colour and then only copied. */
export const rgb = (c: string): readonly [number, number, number] => [
  Number.parseInt(c.slice(1, 3), 16),
  Number.parseInt(c.slice(3, 5), 16),
  Number.parseInt(c.slice(5, 7), 16),
];

/** Paints a picture for a colour the first time it is asked for. The colour itself is the key: nothing is glued together sixty times a second. */
function each(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, colour: string) => void): (colour: string) => HTMLCanvasElement {
  const made = new Map<string, HTMLCanvasElement>();
  return (colour) => {
    let found = made.get(colour);
    if (!found) {
      const [canvas, ctx] = surface(w, h);
      paint(ctx, colour);
      found = canvas;
      made.set(colour, found);
    }
    return found;
  };
}

const FALLOFF = [
  [0, 0.95],
  [0.12, 0.62],
  [0.35, 0.24],
  [0.65, 0.07],
  [1, 0],
] as const;

/** A soft round light. */
export const light = each(96, 96, (ctx, colour) => {
  const fade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  const [r, g, b] = rgb(colour);
  for (const [at, a] of FALLOFF) fade.addColorStop(at, `rgba(${r},${g},${b},${a})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 96, 96);
});

/** A beam that stands on the floor and fades towards the sky. */
export const beam = each(48, 128, (ctx, colour) => {
  const [r, g, b] = rgb(colour);
  for (let x = 0; x < 48; x++) {
    const side = 1 - Math.abs(x - 23.5) / 24;
    const a = side ** 2.4 * 0.75 + (side > 0.86 ? 0.25 : 0);
    const up = ctx.createLinearGradient(0, 0, 0, 128);
    up.addColorStop(0, `rgba(${r},${g},${b},0)`);
    up.addColorStop(0.75, `rgba(${r},${g},${b},${a * 0.8})`);
    up.addColorStop(0.94, `rgba(${(r + 255) / 2},${(g + 255) / 2},${(b + 255) / 2},${a})`);
    up.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = up;
    ctx.fillRect(x, 0, 1, 128);
  }
});

/** Four long points and four short ones: what the eye sees when metal strikes. */
export const glint = each(96, 96, (ctx, colour) => {
  ctx.translate(48, 48);
  for (const [size, tone] of [
    [1, colour],
    [0.62, '#ffffff'],
  ] as const) {
    ctx.fillStyle = tone;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const r = (i % 4 === 0 ? 47 : i % 2 === 0 ? 24 : 7) * size;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.fill();
  }
});

/** Signs of the old tongue: a staff with a few strokes each. */
const SIGNS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [
    [0, -5, 0, 5],
    [0, -5, 3, -2],
    [0, -1, 3, 2],
  ],
  [
    [-2, -5, -2, 5],
    [2, -5, 2, 5],
    [-2, -2, 2, 2],
  ],
  [
    [0, -5, 0, 5],
    [-3, -2, 0, -5],
    [0, -5, 3, -2],
  ],
  [
    [-3, -5, 3, 5],
    [3, -5, -3, 5],
  ],
  [
    [2, -5, -2, 0],
    [-2, 0, 2, 5],
  ],
  [
    [0, -5, 0, 5],
    [-3, 0, 3, -3],
  ],
];

/** A ring of runes, drawn in light on the floor. */
export const circle = each(256, 256, (ctx, colour) => {
  ctx.translate(128, 128);
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  const ring = (r: number, width: number, a: number): void => {
    ctx.globalAlpha = a;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  };
  ring(120, 8, 0.16);
  ring(120, 2.5, 1);
  ring(92, 2, 0.9);
  ring(52, 1.6, 0.6);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  // Two triangles, one upon the other.
  for (const turn of [0, Math.PI / 3]) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) ctx.lineTo(Math.cos(turn + (i * TAU) / 3) * 92, Math.sin(turn + (i * TAU) / 3) * 92);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * TAU);
    ctx.translate(0, -106);
    ctx.scale(1.5, 1.5);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of SIGNS[(i * 5) % SIGNS.length] as (typeof SIGNS)[number]) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
    ctx.restore();
  }
});

export type Kind = 'spark' | 'dust' | 'ember' | 'flake' | 'leaf' | 'sign';

type Drifting = Exclude<Kind, 'spark' | 'dust'>;

const flake = each(40, 40, (ctx, colour) => {
  ctx.translate(20, 20);
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16);
    ctx.moveTo(-4.5, -13);
    ctx.lineTo(0, -8.5);
    ctx.lineTo(4.5, -13);
    ctx.stroke();
  }
});

const leaf = each(40, 40, (ctx, colour) => {
  ctx.translate(20, 20);
  ctx.fillStyle = colour;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(13, -3, 0, 16);
  ctx.quadraticCurveTo(-13, -3, 0, -16);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(0, 14);
  ctx.stroke();
});

const signs = SIGNS.map((strokes) =>
  each(40, 40, (ctx, colour) => {
    ctx.translate(20, 20);
    ctx.strokeStyle = colour;
    ctx.lineCap = 'round';
    ctx.scale(2.6, 2.6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of strokes) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }),
);

/** Things that drift. Sparks and dust are drawn without a picture. */
export const drifter = (kind: Drifting, colour: string, n: number): HTMLCanvasElement => {
  if (kind === 'ember') return light(colour);
  if (kind === 'flake') return flake(colour);
  if (kind === 'leaf') return leaf(colour);
  return (signs[n % signs.length] as typeof leaf)(colour);
};
