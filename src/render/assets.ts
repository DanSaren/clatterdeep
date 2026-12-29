import { FOES } from '../game/content/foes.ts';
import type { PlaceId, Shell } from '../game/tables/shape.ts';
import { SHELLS, type TableId } from '../game/tables/shells.ts';
import { brighten, gradeTable, silhouette, turnHue } from './grade.ts';
import { COS, px, py, SIN } from './view.ts';

const urls = import.meta.glob<string>('../assets/*.webp', { eager: true, query: '?url', import: 'default' });
const lists = import.meta.glob<Atlas>('../assets/*.json', { eager: true, import: 'default' });

export const assetUrl = (name: string): string => {
  const url = urls[`../assets/${name}.webp`];
  if (!url) throw new Error(`No picture called ${name}`);
  return url;
};

export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Top left corner relative to the foot, in table units. */
  readonly ox: number;
  readonly oy: number;
}
interface Atlas {
  readonly scale: number;
  readonly frames: Record<string, Frame>;
}
export const atlasList = (name: string): Atlas => lists[`../assets/${name}.json`] as Atlas;

/** Pixels to a unit in every painted picture. */
const PAINTED = 2;

export function surface(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return [canvas, canvas.getContext('2d') as CanvasRenderingContext2D];
}

const pictures = new Map<string, Promise<HTMLImageElement>>();
export function picture(name: string): Promise<HTMLImageElement> {
  let found = pictures.get(name);
  if (!found) {
    found = new Promise((done, fail) => {
      const image = new Image();
      image.onload = () => done(image);
      image.onerror = () => fail(new Error(`The picture ${name} did not load`));
      image.src = assetUrl(name);
    });
    pictures.set(name, found);
  }
  return found;
}

/** Brings a picture to the size of the screen once, so that every frame only has to copy it. */
function fit(image: HTMLImageElement, scale: number): HTMLCanvasElement {
  const k = scale / PAINTED;
  const [canvas, ctx] = surface(image.width * k, image.height * k);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export type Tint = 'plain' | 'ice' | 'pale' | 'dark';
const TINTS: Record<Exclude<Tint, 'plain'>, readonly [colour: string, strength: number]> = {
  ice: ['#78cdff', 0.6],
  pale: ['#fff8e6', 0.88],
  dark: ['#181428', 0.6],
};

/** How a sprite is set off from what lies behind it. */
interface Edge {
  /** Gets a dark line all around. */
  readonly ink: (name: string) => boolean;
  /** Gets a line of light along its upper edge as well. */
  readonly rim: (name: string) => boolean;
  readonly light: string;
}

/** A sheet of sprites at the size of the screen, with coloured copies made when first needed. */
export class Sheet {
  readonly scale: number;
  private readonly frames: Record<string, Frame> = {};
  private readonly copies: Partial<Record<Tint, HTMLCanvasElement>>;
  private readonly coats = new Map<string, HTMLCanvasElement>();

  constructor(name: string, image: HTMLImageElement, scale: number, edge?: Edge) {
    this.scale = scale;
    const painted = atlasList(name).frames;
    const k = scale / PAINTED;
    // Laid out anew, so that every sprite has room for its outline and none bleeds into the next.
    const room = edge ? Math.ceil(2.4 * scale) + 1 : 1;
    const width = Math.ceil(image.width * k) + 64;
    let [x, y, row] = [0, 0, 0];
    for (const [id, f] of Object.entries(painted).sort((a, b) => b[1].h - a[1].h)) {
      const w = Math.ceil(f.w * k) + room * 2;
      const h = Math.ceil(f.h * k) + room * 2;
      if (x + w > width) {
        x = 0;
        y += row;
        row = 0;
      }
      this.frames[id] = { x, y, w, h, ox: f.ox - room / scale, oy: f.oy - room / scale };
      x += w;
      row = Math.max(row, h);
    }
    const height = y + row;
    const lay = (keep: (id: string) => boolean): HTMLCanvasElement => {
      const [canvas, ctx] = surface(width, height);
      ctx.imageSmoothingQuality = 'high';
      for (const [id, f] of Object.entries(painted)) {
        const at = this.frames[id] as Frame;
        if (keep(id)) ctx.drawImage(image, f.x, f.y, f.w, f.h, at.x + room, at.y + room, f.w * k, f.h * k);
      }
      return canvas;
    };
    const plain = lay(() => true);
    if (!edge) {
      this.copies = { plain };
      return;
    }
    brighten(plain, 1.2, 1.16);
    const [whole, ctx] = surface(width, height);
    const ink = silhouette(lay(edge.ink), '#0a0710');
    const reach = 1.7 * scale;
    for (let i = 0; i < 12; i++) ctx.drawImage(ink, Math.cos((i * Math.PI) / 6) * reach, Math.sin((i * Math.PI) / 6) * reach);
    ctx.drawImage(silhouette(lay(edge.rim), edge.light), -0.35 * scale, -1.05 * scale);
    ctx.drawImage(plain, 0, 0);
    this.copies = { plain: whole };
  }

  has(name: string): boolean {
    return name in this.frames;
  }

  private copy(tint: Tint): HTMLCanvasElement {
    const plain = this.copies.plain as HTMLCanvasElement;
    if (tint === 'plain') return plain;
    let copy = this.copies[tint];
    if (!copy) {
      const [colour, a] = TINTS[tint];
      const [mask, first] = surface(plain.width, plain.height);
      first.drawImage(plain, 0, 0);
      silhouette(mask, colour);
      const [canvas, ctx] = surface(plain.width, plain.height);
      ctx.drawImage(plain, 0, 0);
      ctx.globalAlpha = a;
      ctx.drawImage(mask, 0, 0);
      copy = canvas;
      this.copies[tint] = copy;
    }
    return copy;
  }

  /** One body in other colours, painted when it is first needed. Its sprites keep their places. */
  coat(body: string, hue: number): string {
    const key = `${body}|${hue}`;
    if (this.coats.has(key)) return key;
    const plain = this.copies.plain as HTMLCanvasElement;
    const [canvas, ctx] = surface(plain.width, plain.height);
    const from = plain.getContext('2d') as CanvasRenderingContext2D;
    for (const [name, f] of Object.entries(this.frames)) {
      if (!name.startsWith(`${body}-`)) continue;
      const image = from.getImageData(f.x, f.y, f.w, f.h);
      turnHue(image.data, hue);
      ctx.putImageData(image, f.x, f.y);
    }
    this.coats.set(key, canvas);
    return key;
  }

  /** Draws a sprite with its foot at a point of the picture, in units. */
  draw(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, sx = 1, sy = sx, tint: Tint = 'plain', coat = ''): void {
    const f = this.frames[name];
    if (!f) return;
    const { scale } = this;
    const image = (tint === 'plain' && this.coats.get(coat)) || this.copy(tint);
    if (sx === 1 && sy === 1) {
      // Whole pixels: a plain copy, as sharp as it was painted.
      ctx.drawImage(image, f.x, f.y, f.w, f.h, Math.round((x + f.ox) * scale), Math.round((y + f.oy) * scale), f.w, f.h);
    } else ctx.drawImage(image, f.x, f.y, f.w, f.h, (x + f.ox * sx) * scale, (y + f.oy * sy) * scale, f.w * sx, f.h * sy);
  }
}

/** What lies flat in the floor, or is part of a wall, needs no outline. */
const FLAT = /^(arrow|door|crack|plunger|rune-2)/;
const CREATURE = new RegExp(`^(${Object.keys(FOES).join('|')}|critter)-`);
const LOCAL: Edge = { ink: (id) => !FLAT.test(id), rim: (id) => CREATURE.test(id), light: '#ffe9c4' };
const THINGS: Edge = { ink: (id) => !FLAT.test(id), rim: () => false, light: '#ffffff' };

/** How near each point of a table is to the eye, at one point to a unit. Walls hide balls with it. */
export interface Depth {
  readonly width: number;
  readonly height: number;
  readonly near: Uint16Array;
}
export const NEAR_STEPS = 64;

function readDepth(image: HTMLImageElement): Depth {
  const [canvas, ctx] = surface(image.width, image.height);
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const near = new Uint16Array(canvas.width * canvas.height);
  for (let i = 0; i < near.length; i++) near[i] = ((data[i * 4] as number) << 8) | (data[i * 4 + 1] as number);
  return { width: canvas.width, height: canvas.height, near };
}

/** Everything needed to show one place at one size. */
export interface PlaceArt {
  readonly id: TableId;
  readonly place: PlaceId;
  readonly scale: number;
  readonly table: HTMLCanvasElement;
  readonly rail: HTMLCanvasElement;
  readonly local: Sheet;
  readonly things: Sheet;
  readonly depth: Depth;
  readonly cutouts: readonly Cutout[];
  /** The colours of the floor, a few points across, for reflections in the ball. */
  readonly floor: { readonly width: number; readonly height: number; readonly data: Uint8ClampedArray };
}

/** A piece of the table that stands high enough for somebody to walk behind. */
export interface Cutout {
  readonly image: HTMLCanvasElement;
  readonly x: number;
  readonly y: number;
  /** Where on the table it stands, for the order of drawing. */
  readonly foot: number;
}

/** Lifts the shrine and the mouth of the track out of the finished picture, by their height. */
function cutouts(shell: Shell, table: HTMLCanvasElement, depth: Depth, scale: number): Cutout[] {
  return shell.walls
    .filter((wall) => wall.role)
    .map((wall) => {
      const xs = wall.points.map((p) => p[0]);
      const ys = wall.points.map((p) => p[1]);
      const [left, right] = [Math.min(...xs) - 12, Math.max(...xs) + 12];
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      // The lantern on the roof reaches 75 units up.
      const x = Math.round(px(left) * scale);
      const y = Math.round(py(top, 75) * scale);
      const [image, ctx] = surface((right - left) * scale, py(bottom + 12) * scale - y);
      ctx.drawImage(table, -x, -y);
      const pixels = ctx.getImageData(0, 0, image.width, image.height);
      for (let j = 0; j < image.height; j++)
        for (let i = 0; i < image.width; i++) {
          const [u, v] = [Math.floor((x + i) / scale), Math.floor((y + j) / scale)];
          const near = (depth.near[v * depth.width + u] ?? 0) / NEAR_STEPS;
          const ground = ((v + 0.5 - py(0)) / COS) * SIN;
          if ((near - ground) * COS < 5) pixels.data[(j * image.width + i) * 4 + 3] = 0;
        }
      ctx.putImageData(pixels, 0, 0);
      return { image, x, y, foot: top + 24 };
    });
}

const depths = new Map<TableId, Depth>();
export const NIGHT = '#0b0a0f';

/** Sprites at the size of the screen; a place keeps its own as long as the size stays. */
const sheets = new Map<string, Sheet>();
async function sheet(name: string, scale: number, edge: Edge): Promise<Sheet> {
  const key = `${name}@${scale}`;
  const found = sheets.get(key);
  if (found) return found;
  const made = new Sheet(name, await picture(name), scale, edge);
  for (const [old, x] of sheets) if (x.scale !== scale || (sheets.size > 3 && !old.startsWith('things'))) sheets.delete(old);
  sheets.set(key, made);
  return made;
}

/** The last few tables stay ready: a place goes back and forth between two. */
const ready = new Map<string, Promise<PlaceArt>>();
export function loadTable(id: TableId, scale: number): Promise<PlaceArt> {
  const key = `${id}@${scale}`;
  let found = ready.get(key);
  if (!found) {
    found = paintTable(id, scale);
    found.catch(() => ready.delete(key));
  }
  ready.delete(key);
  ready.set(key, found);
  for (const old of ready.keys()) if (ready.size > 3) ready.delete(old);
  return found;
}

async function paintTable(id: TableId, scale: number): Promise<PlaceArt> {
  const shell: Shell = SHELLS[id];
  const { place } = shell;
  const [table, rail, near, local, things] = await Promise.all([
    picture(`table-${id}`),
    picture(`rail-${id}`),
    picture(`near-${id}`),
    sheet(place, scale, LOCAL),
    sheet('things', scale, THINGS),
  ]);
  const depth = depths.get(id) ?? readDepth(near);
  depths.set(id, depth);
  const base = fit(table, scale);
  gradeTable(shell, base, depth, scale);
  shadeEdges(base);
  const [small, ctx] = surface(44, 64);
  ctx.drawImage(base, 0, 0, small.width, small.height);
  return {
    id,
    place,
    scale,
    table: base,
    rail: fit(rail, scale),
    local,
    things,
    depth,
    cutouts: cutouts(shell, base, depth, scale),
    floor: { width: small.width, height: small.height, data: ctx.getImageData(0, 0, small.width, small.height).data },
  };
}

/** The mountain fades into the night of the page, so the picture has no border. */
function shadeEdges(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const { width: w, height: h } = canvas;
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const side = w * 0.05;
  for (const [x0, y0, x1, y1] of [
    [0, 0, side, 0],
    [w, 0, w - side, 0],
    [0, 0, 0, side],
    [0, h, 0, h - side],
  ] as const) {
    const fade = ctx.createLinearGradient(x0, y0, x1, y1);
    fade.addColorStop(0, NIGHT);
    fade.addColorStop(0.35, 'rgba(11,10,15,.62)');
    fade.addColorStop(1, 'rgba(11,10,15,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  }
}
