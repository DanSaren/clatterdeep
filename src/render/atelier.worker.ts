import { rush } from '../core/work.ts';
import { type Cutout, type Image, type Job, makeSheet, makeTable, type SheetWork, type TableWork } from './atelier.ts';

/** The workshop beside the game. One job after the other, as they come in; what is finished is handed over, not copied. */

/** Nobody has to be let through in here. */
rush(true);

/** A canvas becomes a picture that can go anywhere, and cannot be changed any more. */
const seal = (image: Image): ImageBitmap =>
  image instanceof ImageBitmap ? image : (image as unknown as OffscreenCanvas).transferToImageBitmap();

async function work(job: Job): Promise<[SheetWork | TableWork, Transferable[]]> {
  if (job.kind === 'sheet') {
    const { frames, copies } = await makeSheet(job);
    const sealed = Object.entries(copies).map(([tint, image]) => [tint, seal(image as Image)] as const);
    return [{ frames, copies: Object.fromEntries(sealed) as SheetWork['copies'] }, sealed.map(([, image]) => image)];
  }
  const made = await makeTable(job);
  const cutouts = made.cutouts.map((cut): Cutout => ({ ...cut, image: seal(cut.image) }));
  const done = { ...made, cutouts, table: seal(made.table), rail: { ...made.rail, image: seal(made.rail.image) } };
  return [done, [done.table, done.rail.image, ...cutouts.map((cut) => cut.image as ImageBitmap), done.depth.near.buffer]];
}

let last = Promise.resolve();
self.onmessage = ({ data: { id, job } }: MessageEvent<{ id: number; job: Job }>) => {
  last = last.then(async () => {
    try {
      const [done, handed] = await work(job);
      self.postMessage({ id, done }, { transfer: handed });
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  });
};
