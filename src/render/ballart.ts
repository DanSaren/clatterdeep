import type { Ball } from '../physics/ball.ts';
import { type Depth, NEAR_STEPS, type PlaceArt } from './assets.ts';
import { workbench } from './grade.ts';
import { COS, SIN } from './view.ts';

/** Direction to the light, in the eyes of the camera: right, down, towards the viewer. */
const LIGHT = (() => {
  const l = Math.hypot(0.56, 0.2, 0.8);
  const [x, y, z] = [-0.56 / l, 0.2 / l, 0.8 / l];
  return [x, y * COS - z * SIN, y * SIN + z * COS] as const;
})();
const HALF = (() => {
  const [x, y, z] = LIGHT;
  const l = Math.hypot(x, y, z + 1);
  return [x / l, y / l, (z + 1) / l] as const;
})();

/** Red, green and blue of the light at the rim. */
export type Light = readonly [number, number, number];
const PLAIN: Light = [70, 60, 44];

const SKIN_W = 192;
const SKIN_H = 96;

/** Where on the skin a direction lies, read from tables: an arc tangent for every point of every ball is dear. */
const EIGHTH = 256;
const ROUND = Float32Array.from({ length: EIGHTH * 2 + 1 }, (_, i) => (Math.atan(i / EIGHTH - 1) / (Math.PI * 2)) * SKIN_W);
const DOWN = Uint8Array.from({ length: 1025 }, (_, i) => Math.min(SKIN_H - 1, Math.floor((Math.acos(i / 512 - 1) / Math.PI) * SKIN_H)));

/** What is known of a ball of one size before it rolls: the shape of its light, point by point. */
interface Shape {
  readonly size: number;
  /** The points that show at all, by their place in the square. */
  readonly points: Uint16Array;
  /** Nine numbers for each: where it looks (u, ty, tz), how far it rises, light, shine, mirror, rim, and v. */
  readonly facts: Float32Array;
  readonly cover: Uint8Array;
}
const FACTS = 9;
/** A ball lies between the points of the screen. Quarters of a point are as fine as anybody can see. */
const QUARTERS = 4;

function shapeOf(size: number, r: number, scale: number, ox: number, oy: number): Shape {
  const points: number[] = [];
  const facts: number[] = [];
  const cover: number[] = [];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5 - ox) / scale / r;
      const v = (j + 0.5 - oy) / scale / r;
      const d2 = u * u + v * v;
      const edge = (1 - Math.sqrt(d2)) * r * scale;
      if (edge < -0.5) continue;
      const w = Math.sqrt(Math.max(0, 1 - d2));
      // From the eye back to the table.
      const ty = v * COS + w * SIN;
      const tz = -v * SIN + w * COS;
      const lit = u * LIGHT[0] + v * LIGHT[1] + w * LIGHT[2];
      const half = u * HALF[0] + v * HALF[1] + w * HALF[2];
      points.push(j * size + i);
      cover.push(edge < 0.5 ? (edge + 0.5) * 255 : 255);
      facts.push(
        u,
        ty,
        tz,
        w * r,
        0.62 + 0.92 * Math.max(lit, 0) + 0.12 * tz,
        half > 0.8 ? ((half - 0.8) * 5) ** 6 * 255 : 0,
        // The lower half mirrors the floor, the upper a cold sky.
        tz < 0.15 ? 0.3 : 0.3 * (1 - (tz - 0.15) / 0.85),
        // The spirit inside shines through at the rim, so the ball can be found on any floor.
        w < 0.62 ? ((0.62 - w) / 0.62) ** 1.4 : 0,
        v,
      );
    }
  return { size, points: Uint16Array.from(points), facts: Float32Array.from(facts), cover: Uint8Array.from(cover) };
}

/**
 * Paints balls point by point: a skin that really rolls, light from the same sun as everything
 * else, the colours of the floor mirrored in the iron, and walls that hide what is behind them.
 */
export class BallPainter {
  private readonly skins: Uint8ClampedArray;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private image: ImageData;
  /** Shapes for one radius at one scale, by the quarter they lie on. */
  private readonly shapes: (Shape | undefined)[] = [];
  private r = 0;
  private scale = 0;

  constructor(skins: HTMLImageElement) {
    const [sheet, ctx] = workbench(skins.width, skins.height);
    ctx.drawImage(skins, 0, 0);
    this.skins = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
    [this.canvas, this.ctx] = workbench(1, 1);
    this.image = this.ctx.createImageData(1, 1);
  }

  private fit(r: number, scale: number): number {
    const size = Math.ceil(r * 2 * scale) + 3;
    if (this.r === r && this.scale === scale) return size;
    this.r = r;
    this.scale = scale;
    this.shapes.length = 0;
    [this.canvas, this.ctx] = workbench(size, size);
    this.image = this.ctx.createImageData(size, size);
    return size;
  }

  /** `cx`, `cy` is the middle of the ball in the picture, in units; `near` is how close it is to the eye. */
  draw(
    to: CanvasRenderingContext2D,
    skin: number,
    spin: Ball['spin'],
    cx: number,
    cy: number,
    r: number,
    scale: number,
    art: PlaceArt | null,
    near = 0,
    aura: Light = PLAIN,
  ): void {
    const size = this.fit(r, scale);
    // The middle, rounded to a quarter of a point, and the whole points before it.
    const qx = Math.round((cx * scale - size / 2) * QUARTERS);
    const qy = Math.round((cy * scale - size / 2) * QUARTERS);
    const left = Math.floor(qx / QUARTERS);
    const top = Math.floor(qy / QUARTERS);
    const [fx, fy] = [qx - left * QUARTERS, qy - top * QUARTERS];
    const key = fy * QUARTERS + fx;
    let shape = this.shapes[key];
    if (!shape) {
      shape = shapeOf(size, r, scale, size / 2 + fx / QUARTERS, size / 2 + fy / QUARTERS);
      this.shapes[key] = shape;
    }
    this.paint(shape, skin, spin, left, top, scale, art, near, aura);
    this.ctx.putImageData(this.image, 0, 0);
    to.drawImage(this.canvas, left, top);
  }

  private paint(
    shape: Shape,
    skin: number,
    m: Ball['spin'],
    left: number,
    top: number,
    scale: number,
    art: PlaceArt | null,
    near: number,
    aura: Light,
  ): void {
    const { skins } = this;
    const { data } = this.image;
    const { size, points, facts, cover } = shape;
    const [m0 = 1, m1 = 0, m2 = 0, m3 = 0, m4 = 1, m5 = 0, m6 = 0, m7 = 0, m8 = 1] = m;
    const [red, green, blue] = aura;
    const depth: Depth | null = art?.depth ?? null;
    const floor = art?.floor ?? null;
    const row0 = skin * SKIN_H;
    const step = 1 / scale;
    const mirrorX = depth && floor ? floor.width / depth.width : 0;
    const mirrorY = depth && floor ? floor.height / depth.height : 0;
    data.fill(0);
    for (let n = 0; n < points.length; n++) {
      const place = points[n] as number;
      const f = n * FACTS;
      const i = place % size;
      const x = (left + i + 0.5) * step;
      const y = (top + (place - i) / size + 0.5) * step;
      const rise = facts[f + 3] as number;
      if (depth) {
        const ix = x | 0;
        const iy = y | 0;
        if (
          x >= 0 &&
          y >= 0 &&
          ix < depth.width &&
          iy < depth.height &&
          (depth.near[iy * depth.width + ix] as number) > (near + rise + 1.2) * NEAR_STEPS
        )
          continue;
      }
      // Back through the roll to the skin.
      const u = facts[f] as number;
      const ty = facts[f + 1] as number;
      const tz = facts[f + 2] as number;
      const sx = m0 * u + m3 * ty + m6 * tz;
      const sy = m1 * u + m4 * ty + m7 * tz;
      const sz = m2 * u + m5 * ty + m8 * tz;
      let lon: number;
      if (sx * sx >= sy * sy) {
        lon = sx === 0 ? 0 : (ROUND[((sy / sx + 1) * EIGHTH) | 0] as number);
        if (sx < 0) lon += SKIN_W / 2;
      } else {
        lon = SKIN_W / 4 - (ROUND[((sx / sy + 1) * EIGHTH) | 0] as number);
        if (sy < 0) lon += SKIN_W / 2;
      }
      if (lon < 0) lon += SKIN_W;
      const lat = DOWN[(sz <= -1 ? 0 : sz >= 1 ? 1024 : (sz + 1) * 512) | 0] as number;
      const s = ((row0 + lat) * SKIN_W + (lon >= SKIN_W ? 0 : lon | 0)) * 4;
      const mirror = facts[f + 6] as number;
      let fr = 120;
      let fg = 130;
      let fb = 160;
      if (floor) {
        const across = Math.min(floor.width - 1, Math.max(0, (x + u * 34) * mirrorX)) | 0;
        const down = Math.min(floor.height - 1, Math.max(0, (y + (facts[f + 8] as number) * 34) * mirrorY)) | 0;
        const at = (down * floor.width + across) * 4;
        fr = floor.data[at] as number;
        fg = floor.data[at + 1] as number;
        fb = floor.data[at + 2] as number;
      }
      const light = facts[f + 4] as number;
      const glow = skin === 2 ? Math.max(0, ((skins[s] as number) - 150) / 105) * 0.55 : 0;
      const own = Math.max(light, glow * 1.9) * (1 - mirror * 0.4);
      const shine = facts[f + 5] as number;
      const rim = facts[f + 7] as number;
      const at = place * 4;
      data[at] = (skins[s] as number) * own + fr * mirror + shine + rim * red;
      data[at + 1] = (skins[s + 1] as number) * own + fg * mirror + shine * 0.97 + rim * green;
      data[at + 2] = (skins[s + 2] as number) * own + fb * mirror + shine * 0.9 + rim * blue;
      data[at + 3] = cover[n] as number;
    }
  }
}
