import { lerp } from '../../core/vec.ts';
import { type Chamber, TICK } from '../chamber.ts';
import type { Blast, Foe } from '../entities.ts';

/** A flipper raised this shortly before a blow lands throws it back, and so does one a moment late. */
export const EARLY = 0.34;
const LATE = 0.12;
/** The notes of a chant want better timing. */
export const NOTE = 0.17;

/** A blow is a wave that rolls downhill: there is always time to answer it. */
export function strikeOut(c: Chamber, foe: Foe, halves: number, speed: number, side: Blast['side'] = 0): Blast {
  const y = foe.y + foe.r * 0.6;
  const x1 = side === -1 || side === 1 ? c.size.centre + side * 66 : foe.x;
  const blast: Blast = {
    foe,
    x: foe.x,
    y,
    from: y,
    x0: foe.x,
    x1,
    speed,
    halves,
    wide: foe.kind.guardian !== undefined && side === 0,
    side,
    tight: false,
    gone: false,
  };
  c.blasts.push(blast);
  if (side === 0) c.climb.bus.emit({ type: 'blow', foe });
  return blast;
}

/** Seconds until it reaches the bats. */
export const until = (c: Chamber, blast: Blast): number => (c.size.line - blast.y) / blast.speed;

/** How early a flipper may be raised for it. */
export const early = (c: Chamber, blast: Blast): number =>
  (blast.tight ? NOTE : EARLY) * (c.climb.boon('hare-gift') ? 1.35 : 1) * (c.climb.ease ? 1.4 : 1);

export function blastsTick(c: Chamber): void {
  for (let i = 0; i < 2; i++) c.raised[i] = (c.raised[i] as number) + TICK;
  for (const blast of c.blasts) {
    blast.y += blast.speed * TICK;
    blast.x = lerp(blast.x0, blast.x1, Math.min(1, (blast.y - blast.from) / (c.size.line - blast.from)));
    const left = until(c, blast);
    const room = early(c, blast);
    if (left > (blast.tight ? room : 0)) continue;
    if (answers(c, blast, room)) parry(c, blast);
    else if (left < -(blast.tight ? room * 0.85 : LATE)) land(c, blast);
  }
  if (c.blasts.some((b) => b.gone)) c.blasts = c.blasts.filter((b) => !b.gone);
}

const isUp = (c: Chamber, side: -1 | 1): boolean => c.world.flippers.some((f) => f.spec.side === side && f.pressed);
const fresh = (c: Chamber, side: -1 | 1, room: number): boolean => (c.raised[side < 0 ? 0 : 1] as number) < room && isUp(c, side);

function answers(c: Chamber, blast: Blast, room: number): boolean {
  const left = fresh(c, -1, room);
  const right = fresh(c, 1, room);
  const yes = blast.side === 0 ? left || right : blast.side === 2 ? left && right : blast.side < 0 ? left : right;
  // One stroke answers one note.
  if (yes && blast.tight) {
    if (blast.side !== 1) c.raised[0] = 9;
    if (blast.side !== -1) c.raised[1] = 9;
  }
  return yes;
}

function parry(c: Chamber, blast: Blast): void {
  const { climb } = c;
  blast.gone = true;
  c.ring(blast.tight ? 60 : 120);
  if (climb.relic('drum')) c.ring(60);
  climb.bus.emit({ type: 'parry', x: blast.x, wide: blast.wide, note: blast.tight });
  if (blast.tight) c.chant?.answer();
  else climb.glow(6);
  climb.glow(climb.boon('hare-bounty'));
  const { foe } = blast;
  const force = climb.stats.might * (1 + climb.relic('drum')) * (1 + climb.boon('hare-gift'));
  const count = blast.wide ? 4 : 1;
  for (let i = 0; i < count; i++) {
    const off = i - (count - 1) / 2;
    c.fling(
      'lamp',
      blast.x + off * 50,
      c.size.line - 20,
      force * (blast.tight ? 0.7 : 1.1),
      !foe || foe.gone ? null : foe,
      off * 140,
      -520,
    );
  }
  c.thrownBack();
}

/** Bats held up, but too early to throw it back, still take the worst of it. A missed note is a missed note. */
function land(c: Chamber, blast: Blast): void {
  blast.gone = true;
  if (blast.tight) {
    c.chant?.miss();
    c.climb.bus.emit({ type: 'missed', x: blast.x });
    if (blast.halves) c.climb.wound(blast.halves);
    return;
  }
  const braced = blast.side === 1 || blast.side === -1 ? isUp(c, blast.side) : isUp(c, -1) || isUp(c, 1);
  const halves = braced ? Math.floor(blast.halves / 2) : blast.halves;
  if (braced) c.climb.bus.emit({ type: 'brace', x: blast.x });
  if (halves > 0) c.climb.wound(halves);
}
