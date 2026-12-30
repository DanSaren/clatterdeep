/**
 * Long work in small pieces. Whoever has much to do calls `breathe` now and then: as soon as a slice
 * of time is used up, the page gets a turn to draw and to listen before the work goes on.
 */

/** Milliseconds at a stretch while something moves on the screen, and while nothing does. */
const SLICE = 5;
const RUSH = 40;

let slice = SLICE;
let began = 0;

/** Somebody waits for the work and nothing moves meanwhile: larger pieces, sooner done. */
export function rush(on: boolean): void {
  slice = on ? RUSH : SLICE;
}

const idle: (then: () => void) => void =
  typeof requestIdleCallback === 'function'
    ? (then) => void requestIdleCallback(then, { timeout: 60 })
    : (then) => void setTimeout(then, 4);

export async function breathe(): Promise<void> {
  const now = performance.now();
  // A clock that has long run out belongs to earlier work.
  if (now - began > 200) began = now;
  if (now - began < slice) return;
  await rest();
}

/** Always gives the page a turn, before a piece that cannot be cut. */
export async function rest(): Promise<void> {
  await new Promise<void>((go) => (slice === RUSH ? setTimeout(go, 0) : idle(go)));
  began = performance.now();
}

let last: Promise<unknown> = Promise.resolve();
/** One piece of work after the other, so that two never share a frame. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = last.then(work, work);
  last = done.catch(() => {});
  return done;
}
