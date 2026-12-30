import { inTurn, rest } from '../core/work.ts';
import type { PlaceId } from '../game/tables/shape.ts';
import { SHELLS, type TableId } from '../game/tables/shells.ts';
import {
  type Cutout,
  type Edge,
  type Frame,
  type Image,
  type Job,
  makeSheet,
  makeTable,
  type Placed,
  type SheetJob,
  type SheetWork,
  type TableJob,
  type TableWork,
  type Tint,
} from './atelier.ts';
import Workshop from './atelier.worker.ts?worker&inline';
import { turnHue, workbench } from './grade.ts';

export type { Cutout, Depth, Tint } from './atelier.ts';
export { NEAR_STEPS } from './atelier.ts';

const urls = import.meta.glob<string>('../assets/*.webp', { eager: true, query: '?url', import: 'default' });
const lists = import.meta.glob<Atlas>('../assets/*.json', { eager: true, import: 'default' });

export const assetUrl = (name: string): string => {
  const url = urls[`../assets/${name}.webp`];
  if (!url) throw new Error(`No picture called ${name}`);
  return url;
};

interface Atlas {
  readonly scale: number;
  readonly frames: Record<string, Frame>;
}
export const atlasList = (name: string): Atlas => lists[`../assets/${name}.json`] as Atlas;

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
      // Unpacked beside the game, not in the middle of a frame.
      image.onload = () =>
        void image.decode().then(
          () => done(image),
          () => done(image),
        );
      image.onerror = () => fail(new Error(`The picture ${name} did not load`));
      image.src = assetUrl(name);
    });
    pictures.set(name, found);
  }
  return found;
}

/** The same picture, still packed: the atelier unpacks it. */
async function packed(name: string): Promise<Blob> {
  const answer = await fetch(assetUrl(name));
  if (!answer.ok) throw new Error(`The picture ${name} did not load`);
  return answer.blob();
}

interface Waiting {
  readonly job: Job;
  readonly done: (work: never) => void;
  readonly fail: (error: Error) => void;
}

/** One pair of hands in the workshop. */
class Hands {
  readonly waiting = new Map<number, Waiting>();
  private readonly worker = new Workshop();

  /** `left` hears of whatever could not be done here. */
  constructor(left: (waiting: Waiting) => void) {
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; done?: never }>) => {
      const waiting = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (!waiting) return;
      if (data.done) waiting.done(data.done);
      else left(waiting);
    };
    this.worker.onerror = () => {
      const lost = [...this.waiting.values()];
      this.waiting.clear();
      this.broken = true;
      for (const waiting of lost) left(waiting);
    };
  }
  broken = false;

  take(id: number, waiting: Waiting): void {
    this.waiting.set(id, waiting);
    this.worker.postMessage({ id, job: waiting.job });
  }
}

/** Hands jobs to the workshop. Where there can be none, they are done here, a little at a time. */
class Atelier {
  /** One for the table, one for whoever walks on it. */
  private readonly hands: Hands[] = [];
  private count = 0;

  constructor() {
    if (typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('2d')) return;
    try {
      for (let i = 0; i < 2; i++) this.hands.push(new Hands((waiting) => this.here(waiting)));
    } catch {
      this.hands.length = 0;
    }
  }

  private here({ job, done, fail }: Waiting): void {
    const work = inTurn<SheetWork | TableWork>(() => (job.kind === 'sheet' ? makeSheet(job) : makeTable(job)));
    work.then((made) => done(made as never), fail);
  }

  make(job: SheetJob): Promise<SheetWork>;
  make(job: TableJob): Promise<TableWork>;
  make(job: Job): Promise<SheetWork | TableWork> {
    return new Promise((done, fail) => {
      const waiting: Waiting = { job, done, fail };
      const free = this.hands.filter((h) => !h.broken).sort((a, b) => a.waiting.size - b.waiting.size)[0];
      if (free) free.take(this.count++, waiting);
      else this.here(waiting);
    });
  }
}
let atelier: Atelier | null = null;
const workshop = (): Atelier => {
  atelier ??= new Atelier();
  return atelier;
};

/**
 * What comes from the workshop is laid down on canvases once: from those every browser copies quickest.
 * One at a time, with a turn for the page in between.
 */
async function unpack(image: Image): Promise<Image> {
  if (!(image instanceof ImageBitmap)) return image;
  await rest();
  const [canvas, ctx] = surface(image.width, image.height);
  ctx.drawImage(image, 0, 0);
  image.close();
  return canvas;
}
const placed = async <T extends Placed>(piece: T): Promise<T> => ({ ...piece, image: await unpack(piece.image) });

/** A sheet of sprites at the size of the screen, with its coloured copies. */
export class Sheet {
  readonly scale: number;
  private readonly frames: SheetWork['frames'];
  private readonly copies: SheetWork['copies'];
  private readonly coats = new Map<string, HTMLCanvasElement>();

  private constructor(scale: number, { frames, copies }: SheetWork) {
    this.scale = scale;
    this.frames = frames;
    this.copies = copies;
  }

  static async load(name: string, scale: number, edge: Edge): Promise<Sheet> {
    const image = await packed(name);
    const { frames, copies } = await workshop().make({ kind: 'sheet', image, frames: atlasList(name).frames, scale, edge });
    const laid = { ...copies };
    for (const tint of Object.keys(copies) as Tint[]) laid[tint] = await unpack(copies[tint] ?? copies.plain);
    return new Sheet(scale, { frames, copies: laid });
  }

  has(name: string): boolean {
    return name in this.frames;
  }

  /** One body in other colours, painted when it is first needed. Its sprites keep their places. */
  coat(body: string, hue: number): string {
    const key = `${body}|${hue}`;
    if (this.coats.has(key)) return key;
    const { plain } = this.copies;
    const [canvas, ctx] = surface(plain.width, plain.height);
    for (const [name, f] of Object.entries(this.frames)) {
      if (!name.startsWith(`${body}-`)) continue;
      const [piece, own] = workbench(f.w, f.h);
      own.drawImage(plain, -f.x, -f.y);
      const image = own.getImageData(0, 0, f.w, f.h);
      turnHue(image.data, hue);
      own.putImageData(image, 0, 0);
      ctx.drawImage(piece, f.x, f.y);
    }
    this.coats.set(key, canvas);
    return key;
  }

  /** Draws a sprite with its foot at a point of the picture, in units. */
  draw(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, sx = 1, sy = sx, tint: Tint = 'plain', coat = ''): void {
    const f = this.frames[name];
    if (!f) return;
    const { scale } = this;
    const image = (tint === 'plain' && this.coats.get(coat)) || (this.copies[tint] ?? this.copies.plain);
    if (sx === 1 && sy === 1) {
      // Whole pixels: a plain copy, as sharp as it was painted.
      ctx.drawImage(image, f.x, f.y, f.w, f.h, Math.round((x + f.ox) * scale), Math.round((y + f.oy) * scale), f.w, f.h);
    } else ctx.drawImage(image, f.x, f.y, f.w, f.h, (x + f.ox * sx) * scale, (y + f.oy * sy) * scale, f.w * sx, f.h * sy);
  }
}

/** Everything needed to show one place at one size. */
export interface PlaceArt extends Omit<TableWork, 'around'> {
  readonly id: TableId;
  readonly place: PlaceId;
  readonly scale: number;
  readonly local: Sheet;
  readonly things: Sheet;
  /** The address of the picture for the page around the table. */
  readonly around: string;
}

/** Sprites at the size of the screen; a place keeps its own as long as the size stays. */
const sheets = new Map<string, Promise<Sheet>>();
/** The things that are the same everywhere, this place, and the two that may come next. */
const SHEETS = 4;
function sheet(name: string, scale: number, edge: Edge): Promise<Sheet> {
  const key = `${name}@${scale}`;
  const found = sheets.get(key) ?? Sheet.load(name, scale, edge);
  sheets.delete(key);
  sheets.set(key, found);
  found.catch(() => sheets.delete(key));
  for (const old of sheets.keys())
    if (!old.endsWith(`@${scale}`) || (sheets.size > SHEETS && !old.startsWith('things'))) sheets.delete(old);
  return found;
}

/** The last few tables stay ready: a place goes back and forth between two. */
const ready = new Map<string, Promise<PlaceArt>>();
export function loadTable(id: TableId, scale: number): Promise<PlaceArt> {
  const key = `${id}@${scale}`;
  let found = ready.get(key);
  if (!found) {
    found = make(id, scale);
    found.catch(() => ready.delete(key));
  }
  ready.delete(key);
  ready.set(key, found);
  for (const [old, art] of ready)
    if (ready.size > 3) {
      ready.delete(old);
      art.then(({ around }) => URL.revokeObjectURL(around)).catch(() => {});
    }
  return found;
}

async function make(id: TableId, scale: number): Promise<PlaceArt> {
  const { place } = SHELLS[id];
  const [flat, track, near] = await Promise.all([packed(`table-${id}`), packed(`rail-${id}`), packed(`near-${id}`)]);
  const [things, local, work] = await Promise.all([
    sheet('things', scale, 'things'),
    sheet(place, scale, 'creatures'),
    workshop().make({ kind: 'table', id, scale, table: flat, rail: track, near }),
  ]);
  const cutouts: Cutout[] = [];
  for (const cut of work.cutouts) cutouts.push(await placed(cut));
  const table = await unpack(work.table);
  const rail = await placed(work.rail);
  return { ...work, table, rail, cutouts, id, place, scale, things, local, around: URL.createObjectURL(work.around) };
}
