import { breathe, rest } from '../core/work.ts';
import { FOES } from '../game/content/foes.ts';
import type { Shell } from '../game/tables/shape.ts';
import { SHELLS, type TableId } from '../game/tables/shells.ts';
import { brighten, gradeTable, silhouette, workbench } from './grade.ts';
import { COS, px, py, SIN } from './view.ts';

/**
 * Where pictures are made ready for the screen: brought to size, graded, outlined, tinted. All of it
 * is slow, so it happens in a workshop of its own (`atelier.worker.ts`) while the game goes on.
 * Nothing in here may touch the page.
 */

/** Pixels to a unit in every painted picture. */
export const PAINTED = 2;
export const NIGHT = '#0b0a0f';
/** Creatures stand on the table this much larger than they were painted: the sheet has them at that size already. */
export const GROWN = 1.24;

/** Anything that can be drawn and has a size. */
export type Image = HTMLCanvasElement | ImageBitmap;

export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Top left corner relative to the foot, in table units, at the size it is drawn. */
  readonly ox: number;
  readonly oy: number;
}

export type Tint = 'plain' | 'ice' | 'pale' | 'dark';
const TINTS: Record<Exclude<Tint, 'plain'>, readonly [colour: string, strength: number]> = {
  ice: ['#78cdff', 0.6],
  pale: ['#fff8e6', 0.88],
  dark: ['#181428', 0.6],
};

/** What lies flat in the floor, or is part of a wall, needs no outline. */
const FLAT = /^(arrow|door|crack|plunger|rune-2)/;
const SMALL = new RegExp(
  `^(${Object.values(FOES)
    .filter((f) => !f.guardian)
    .map((f) => f.id)
    .join('|')})-`,
);
const grown = (id: string): number => (SMALL.test(id) ? GROWN : 1);
const CREATURE = new RegExp(`^(${Object.keys(FOES).join('|')}|critter)-`);

/** How the sprites of a sheet are set off from what lies behind them: not at all, or with a line of light above the creatures. */
export type Edge = 'none' | 'things' | 'creatures';

export interface SheetJob {
  readonly kind: 'sheet';
  readonly image: Blob;
  readonly frames: Record<string, Frame>;
  readonly scale: number;
  readonly edge: Edge;
}
export interface SheetWork {
  readonly frames: Record<string, Frame>;
  readonly copies: Partial<Record<Tint, Image>> & { readonly plain: Image };
}

export interface TableJob {
  readonly kind: 'table';
  readonly id: TableId;
  readonly scale: number;
  readonly table: Blob;
  readonly rail: Blob;
  readonly near: Blob;
}
export interface TableWork {
  readonly table: Image;
  /** Only the part of the track that is there at all, and where it lies. */
  readonly rail: Placed;
  readonly depth: Depth;
  readonly cutouts: readonly Cutout[];
  /** The colours of the floor, a few points across, for reflections in the ball. */
  readonly floor: { readonly width: number; readonly height: number; readonly data: Uint8ClampedArray };
  /** The rock beside the table, for the page around it. */
  readonly around: Blob;
}
export type Job = SheetJob | TableJob;

/** How near each point of a table is to the eye, at one point to a unit. Walls hide balls with it. */
export interface Depth {
  readonly width: number;
  readonly height: number;
  readonly near: Uint16Array<ArrayBuffer>;
}
export const NEAR_STEPS = 64;

/** A picture and where it lies, in points of the screen. */
export interface Placed {
  readonly image: Image;
  readonly x: number;
  readonly y: number;
}

/** A piece of the table that stands high enough for somebody to walk behind. */
export interface Cutout extends Placed {
  /** Where on the table it stands, for the order of drawing. */
  readonly foot: number;
}

/** Brings a picture to the size of the screen once, so that every frame only has to copy it. */
function fit(image: ImageBitmap, scale: number): HTMLCanvasElement {
  const k = scale / PAINTED;
  const [canvas, ctx] = workbench(image.width * k, image.height * k);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Cuts away the empty margin: what is not copied costs nothing. */
function trim(canvas: HTMLCanvasElement): Placed {
  const { width, height } = canvas;
  const { data } = (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      if ((data[(j * width + i) * 4 + 3] as number) === 0) continue;
      left = Math.min(left, i);
      right = Math.max(right, i + 1);
      top = Math.min(top, j);
      bottom = Math.max(bottom, j + 1);
    }
  const [image, ctx] = workbench(right - left, bottom - top);
  ctx.drawImage(canvas, -left, -top);
  return { image, x: left, y: top };
}

export async function makeSheet({ image: blob, frames: painted, scale, edge }: SheetJob): Promise<SheetWork> {
  const image = await createImageBitmap(blob);
  const frames: Record<string, Frame> = {};
  const k = scale / PAINTED;
  // Laid out anew, so that every sprite has room for its outline and none bleeds into the next.
  const room = edge !== 'none' ? Math.ceil(2.4 * scale) + 1 : 1;
  const width = Math.ceil(image.width * k) + 64;
  let [x, y, row] = [0, 0, 0];
  for (const [id, f] of Object.entries(painted).sort((a, b) => b[1].h - a[1].h)) {
    const g = grown(id);
    const w = Math.ceil(f.w * k * g) + room * 2;
    const h = Math.ceil(f.h * k * g) + room * 2;
    if (x + w > width) {
      x = 0;
      y += row;
      row = 0;
    }
    frames[id] = { x, y, w, h, ox: f.ox * g - room / scale, oy: f.oy * g - room / scale };
    x += w;
    row = Math.max(row, h);
  }
  const height = y + row;
  const plate = async (keep: (id: string) => boolean): Promise<HTMLCanvasElement> => {
    const [canvas, ctx] = workbench(width, height);
    ctx.imageSmoothingQuality = 'high';
    for (const [id, f] of Object.entries(painted)) {
      await breathe();
      const at = frames[id] as Frame;
      if (!keep(id)) continue;
      const size = k * grown(id);
      ctx.drawImage(image, f.x, f.y, f.w, f.h, at.x + room, at.y + room, f.w * size, f.h * size);
    }
    return canvas;
  };
  const plain = await plate(() => true);
  if (edge === 'none') return { frames, copies: { plain } };
  await brighten(plain, 1.2, 1.16);
  const [whole, ctx] = workbench(width, height);
  const ink = await silhouette(await plate((id) => !FLAT.test(id)), '#0a0710');
  const reach = 1.7 * scale;
  for (let i = 0; i < 12; i++) {
    await breathe();
    ctx.drawImage(ink, Math.cos((i * Math.PI) / 6) * reach, Math.sin((i * Math.PI) / 6) * reach);
  }
  if (edge === 'creatures') {
    const rim = await silhouette(await plate((id) => CREATURE.test(id)), '#ffe9c4');
    ctx.drawImage(rim, -0.35 * scale, -1.05 * scale);
  }
  ctx.drawImage(plain, 0, 0);
  const copies: SheetWork['copies'] = { plain: whole };
  for (const tint of ['pale', 'ice', 'dark'] as const) copies[tint] = await dye(whole, tint);
  return { frames, copies };
}

/** The same sprites in one light: struck, frozen, or asleep. */
async function dye(plain: HTMLCanvasElement, tint: Exclude<Tint, 'plain'>): Promise<HTMLCanvasElement> {
  const [colour, a] = TINTS[tint];
  await rest();
  const [mask, first] = workbench(plain.width, plain.height);
  first.drawImage(plain, 0, 0);
  await silhouette(mask, colour);
  const [canvas, ctx] = workbench(plain.width, plain.height);
  ctx.drawImage(plain, 0, 0);
  ctx.globalAlpha = a;
  ctx.drawImage(mask, 0, 0);
  return canvas;
}

async function readDepth(image: ImageBitmap): Promise<Depth> {
  const [canvas, ctx] = workbench(image.width, image.height);
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const near = new Uint16Array(canvas.width * canvas.height);
  for (let i = 0; i < near.length; i++) {
    if (i % 65536 === 0) await breathe();
    near[i] = ((data[i * 4] as number) << 8) | (data[i * 4 + 1] as number);
  }
  return { width: canvas.width, height: canvas.height, near };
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
      const [image, ctx] = workbench((right - left) * scale, py(bottom + 12) * scale - y);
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

/** The rock beside the table, a few points wide: stretched over the page it is soft by itself. */
function backdrop(table: HTMLCanvasElement): Promise<Blob> {
  const [canvas, ctx] = workbench(24, 16);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(table, 0, table.height * 0.1, table.width, table.height * 0.8, 0, 0, 24, 16);
  ctx.fillStyle = 'rgba(11,10,15,.74)';
  ctx.fillRect(0, 0, 24, 16);
  // In two steps, so that no single point keeps its corners.
  const [middle, first] = workbench(96, 60);
  first.imageSmoothingQuality = 'high';
  first.drawImage(canvas, 0, 0, 96, 60);
  const [large, soft] = workbench(640, 400);
  soft.imageSmoothingQuality = 'high';
  soft.drawImage(middle, 0, 0, 640, 400);
  const sheet: HTMLCanvasElement | OffscreenCanvas = large;
  if ('convertToBlob' in sheet) return (sheet as unknown as OffscreenCanvas).convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  return new Promise((done, fail) => {
    large.toBlob((blob) => (blob ? done(blob) : fail(new Error('No backdrop'))), 'image/jpeg', 0.8);
  });
}

export async function makeTable({ id, scale, ...blobs }: TableJob): Promise<TableWork> {
  const shell: Shell = SHELLS[id];
  const near = await createImageBitmap(blobs.near, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const depth = await readDepth(near);
  const painted = await createImageBitmap(blobs.table);
  await rest();
  const table = fit(painted, scale);
  await rest();
  await gradeTable(shell, table, depth, scale);
  shadeEdges(table);
  await breathe();
  const [small, ctx] = workbench(44, 64);
  ctx.drawImage(table, 0, 0, small.width, small.height);
  const pieces = cutouts(shell, table, depth, scale);
  await rest();
  const track = await createImageBitmap(blobs.rail);
  await rest();
  const rail = trim(fit(track, scale));
  for (const used of [near, painted, track]) used.close();
  return {
    table,
    rail,
    depth,
    cutouts: pieces,
    floor: { width: small.width, height: small.height, data: ctx.getImageData(0, 0, small.width, small.height).data },
    around: await backdrop(table),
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
