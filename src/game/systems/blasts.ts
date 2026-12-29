import { type Chamber, TICK } from '../chamber.ts';
import type { Blast, Foe } from '../entities.ts';

/** Where a blow meets the bats. */
export const LINE = 1004;
/** A flipper raised this shortly before a blow lands throws it back, and so does one a moment late. */
export const EARLY = 0.34;
const LATE = 0.12;

/** A blow is a wave that rolls downhill: there is always time to answer it. */
export function strikeOut(c: Chamber, foe: Foe, halves: number, speed: number): void {
  const blast: Blast = {
    foe,
    x: foe.x,
    y: foe.y + foe.r * 0.6,
    from: foe.y,
    speed,
    halves,
    wide: foe.kind.guardian !== undefined,
    gone: false,
  };
  c.blasts.push(blast);
  c.climb.bus.emit({ type: 'blow', foe });
}

/** Seconds until it reaches the bats. */
export const until = (blast: Blast): number => (LINE - blast.y) / blast.speed;

export function blastsTick(c: Chamber): void {
  for (let i = 0; i < 2; i++) c.raised[i] = (c.raised[i] as number) + TICK;
  for (const blast of c.blasts) {
    blast.y += blast.speed * TICK;
    const left = until(blast);
    if (left > 0) continue;
    if (c.raised.some((since, i) => since < EARLY && isUp(c, i === 0 ? -1 : 1))) parry(c, blast);
    else if (left < -LATE) land(c, blast);
  }
  if (c.blasts.some((b) => b.gone)) c.blasts = c.blasts.filter((b) => !b.gone);
}

const isUp = (c: Chamber, side: -1 | 1): boolean => c.world.flippers.some((f) => f.spec.side === side && f.pressed);

function parry(c: Chamber, blast: Blast): void {
  const { climb } = c;
  blast.gone = true;
  c.ring(120);
  climb.glow(6);
  climb.bus.emit({ type: 'parry', x: blast.x, wide: blast.wide });
  const { foe } = blast;
  for (let i = 0; i < (blast.wide ? 4 : 1); i++)
    c.fling(
      'lamp',
      blast.x + (i - 1.5) * (blast.wide ? 50 : 0),
      LINE - 20,
      climb.stats.might * 1.1,
      foe.gone ? null : foe,
      (i - 1.5) * 140,
      -520,
    );
}

/** Bats held up, but too early to throw it back, still take the worst of it. */
function land(c: Chamber, blast: Blast): void {
  blast.gone = true;
  const braced = isUp(c, -1) || isUp(c, 1);
  const halves = braced ? Math.floor(blast.halves / 2) : blast.halves;
  if (braced) c.climb.bus.emit({ type: 'brace', x: blast.x });
  if (halves > 0) c.climb.wound(halves);
}
