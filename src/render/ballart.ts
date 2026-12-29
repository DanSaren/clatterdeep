import type { Ball } from '../physics/ball.ts';
import { type Depth, NEAR_STEPS, type PlaceArt, surface } from './assets.ts';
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

/**
 * Paints balls point by point: a skin that really rolls, light from the same sun as everything
 * else, the colours of the floor mirrored in the iron, and walls that hide what is behind them.
 */
export class BallPainter {
  private readonly skins: Uint8ClampedArray;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private image: ImageData;
  private size = 0;

  constructor(skins: HTMLImageElement) {
    const [sheet, ctx] = surface(skins.width, skins.height);
    ctx.drawImage(skins, 0, 0);
    this.skins = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
    [this.canvas, this.ctx] = surface(1, 1);
    this.image = this.ctx.createImageData(1, 1);
  }

  private resize(size: number): void {
    if (this.size === size) return;
    this.size = size;
    [this.canvas, this.ctx] = surface(size, size);
    this.image = this.ctx.createImageData(size, size);
  }

  /** `cx`, `cy` is the middle of the ball in the picture, in units. */
  draw(
    to: CanvasRenderingContext2D,
    skin: number,
    spin: Ball['spin'],
    cx: number,
    cy: number,
    r: number,
    scale: number,
    place: { art: PlaceArt; near: number } | null,
    aura: Light = PLAIN,
  ): void {
    const size = Math.ceil(r * 2 * scale) + 2;
    this.resize(size);
    const left = Math.round(cx * scale - size / 2);
    const top = Math.round(cy * scale - size / 2);
    this.paint(skin, spin, left / scale - cx, top / scale - cy, left / scale, top / scale, r, scale, place, aura);
    this.ctx.putImageData(this.image, 0, 0);
    to.drawImage(this.canvas, left, top);
  }

  private paint(
    skin: number,
    m: Ball['spin'],
    ox: number,
    oy: number,
    px: number,
    py: number,
    r: number,
    scale: number,
    place: { art: PlaceArt; near: number } | null,
    aura: Light,
  ): void {
    const { size, skins } = this;
    const { data } = this.image;
    const step = 1 / scale;
    const depth: Depth | null = place?.art.depth ?? null;
    const floor = place?.art.floor ?? null;
    const row0 = skin * SKIN_H;
    let at = 0;
    for (let j = 0; j < size; j++) {
      const v = (oy + (j + 0.5) * step) / r;
      for (let i = 0; i < size; i++, at += 4) {
        const u = (ox + (i + 0.5) * step) / r;
        const d2 = u * u + v * v;
        const edge = (1 - Math.sqrt(d2)) * r * scale;
        if (edge < -0.5) {
          data[at + 3] = 0;
          continue;
        }
        const w = Math.sqrt(Math.max(0, 1 - d2));
        let cover = edge < 0.5 ? edge + 0.5 : 1;
        if (depth && place) {
          const x = (px + (i + 0.5) * step) | 0;
          const y = (py + (j + 0.5) * step) | 0;
          if (
            x >= 0 &&
            y >= 0 &&
            x < depth.width &&
            y < depth.height &&
            (depth.near[y * depth.width + x] as number) > (place.near + w * r + 1.2) * NEAR_STEPS
          )
            cover = 0;
        }
        if (cover === 0) {
          data[at + 3] = 0;
          continue;
        }
        // From the eye back to the table, then back through the roll to the skin.
        const ty = v * COS + w * SIN;
        const tz = -v * SIN + w * COS;
        const sx = (m[0] as number) * u + (m[3] as number) * ty + (m[6] as number) * tz;
        const sy = (m[1] as number) * u + (m[4] as number) * ty + (m[7] as number) * tz;
        const sz = (m[2] as number) * u + (m[5] as number) * ty + (m[8] as number) * tz;
        const lon = (((Math.atan2(sy, sx) / 6.2832 + 1) * SKIN_W) | 0) % SKIN_W;
        const lat = Math.min(SKIN_H - 1, ((Math.acos(sz < -1 ? -1 : Math.min(sz, 1)) / Math.PI) * SKIN_H) | 0);
        const s = ((row0 + lat) * SKIN_W + lon) * 4;
        const lit = u * LIGHT[0] + v * LIGHT[1] + w * LIGHT[2];
        const light = 0.62 + 0.92 * Math.max(lit, 0) + 0.12 * tz;
        const half = u * HALF[0] + v * HALF[1] + w * HALF[2];
        const shine = half > 0.8 ? ((half - 0.8) * 5) ** 6 * 255 : 0;
        // The lower half mirrors the floor, the upper a cold sky.
        const mirror = tz < 0.15 ? 0.3 : 0.3 * (1 - (tz - 0.15) / 0.85);
        let fr = 120;
        let fg = 130;
        let fb = 160;
        if (floor && depth) {
          const fx = Math.min(floor.width - 1, Math.max(0, ((px + (i + 0.5) * step + u * 34) / depth.width) * floor.width)) | 0;
          const fy = Math.min(floor.height - 1, Math.max(0, ((py + (j + 0.5) * step + v * 34) / depth.height) * floor.height)) | 0;
          const f = (fy * floor.width + fx) * 4;
          fr = floor.data[f] as number;
          fg = floor.data[f + 1] as number;
          fb = floor.data[f + 2] as number;
        }
        // The spirit inside shines through at the rim, so the ball can be found on any floor.
        const rim = w < 0.62 ? ((0.62 - w) / 0.62) ** 1.4 : 0;
        const glow = skin === 2 ? Math.max(0, ((skins[s] as number) - 150) / 105) * 0.55 : 0;
        const l = Math.max(light, glow * 1.9);
        const own = l * (1 - mirror * 0.4);
        data[at] = (skins[s] as number) * own + fr * mirror + shine + rim * aura[0];
        data[at + 1] = (skins[s + 1] as number) * own + fg * mirror + shine * 0.97 + rim * aura[1];
        data[at + 2] = (skins[s + 2] as number) * own + fb * mirror + shine * 0.9 + rim * aura[2];
        data[at + 3] = cover * 255;
      }
    }
  }
}
