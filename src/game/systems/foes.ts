import { type Chamber, HEARTH, TICK } from '../chamber.ts';
import { AFFIXES, type Affix, FOES, type FoeId } from '../content/foes.ts';
import type { Foe } from '../entities.ts';
import { strikeOut } from './blasts.ts';

const DIG = 0.9;
/** A foe at the hearth lifts its arm this long before it strikes. */
export const LIFT = 1;
const REST = 3.6;
const DOWN = 3;
const SUMMIT = 10;

export function toughness(c: Chamber): number {
  const { stage, seconds, toll } = c.climb;
  return (1 + 0.12 * stage + 0.045 * stage * stage) * (1 + seconds / 1500) * (toll >= 1 ? 1.25 : 1);
}

export function spawn(c: Chamber, id: FoeId, x: number, y: number, affix: Affix | null = null): Foe {
  const kind = FOES[id];
  // Guardians are weighed for their own place already.
  const tough = kind.guardian ? (1 + c.climb.seconds / 1500) * (c.climb.toll >= 1 ? 1.25 : 1) : toughness(c);
  const hp = kind.hp * tough * (affix ? AFFIXES[affix].hp : 1);
  const foe: Foe = {
    id: c.nextId(),
    kind,
    affix,
    x,
    y,
    r: kind.radius * (affix ? 1.18 : 1),
    // Everything down here is a bumper at heart.
    bounce: 0.8,
    kick: kind.guardian ? 300 : 260,
    hp,
    maxHp: hp,
    guard: (kind.guard ?? 0) + (affix === 'warded' ? 2 : 0),
    state: 'digs',
    t: 0,
    step: 0,
    phase: c.climb.rng.range(0, 6),
    burn: { rate: 0, left: 0 },
    chill: 0,
    chillLeft: 0,
    frozen: 0,
    held: 0,
    spitIn: kind.spits ? c.climb.rng.range(2.5, kind.spits) : 0,
    taken: 0,
    blowIn: 9,
    broodIn: 4,
    roarAt: 0.66,
    risen: false,
    gone: false,
    hurt: 9,
  };
  c.foes.push(foe);
  c.world.bodies.add(foe);
  c.climb.bus.emit({ type: 'spawn', foe });
  return foe;
}

export function foesTick(c: Chamber): void {
  const { stats, toll, stage } = c.climb;
  const pace = stats.slow * (toll >= 2 ? 1.17 : 1) * (1 + Math.min(0.3, stage * 0.014));
  for (const foe of c.foes) {
    if (foe.gone) continue;
    foe.t += TICK;
    foe.hurt += TICK;
    if (foe.state === 'digs') {
      if (foe.t >= (foe.kind.guardian ? 1.6 : DIG)) enter(foe, 'walks');
      continue;
    }
    if (foe.frozen > 0) {
      foe.frozen -= TICK;
      foe.t -= TICK;
      continue;
    }
    if (foe.held > 0) {
      foe.held -= TICK;
      if (foe.state !== 'winds') foe.t -= TICK;
      if (foe.state !== 'lies') continue;
    }
    if (foe.kind.guardian) guardian(c, foe);
    else if (foe.state === 'lies') {
      if (foe.t > DOWN) {
        foe.hp = foe.maxHp * 0.5;
        enter(foe, 'walks');
      }
    } else if (foe.state === 'strikes') hearth(c, foe);
    else walk(c, foe, pace);
    if (foe.kind.spits && foe.state === 'walks') spit(c, foe, foe.kind.spits);
    if (foe.kind.mends && !foe.gone) mend(c, foe, foe.kind.mends);
  }
  if (c.foes.some((f) => f.gone)) c.foes = c.foes.filter((f) => !f.gone);
}

function enter(foe: Foe, state: Foe['state']): void {
  foe.state = state;
  foe.t = 0;
}

function walk(c: Chamber, foe: Foe, pace: number): void {
  const chilled = foe.chill > 0 ? 0.6 : 1;
  const speed = foe.kind.speed * pace * chilled * (foe.affix === 'swift' ? 1.55 : foe.affix === 'stout' ? 0.8 : 1);
  foe.step += speed * TICK;
  const stopped = c.drift > 0 && foe.y > HEARTH - 70;
  if (!stopped) foe.y += speed * TICK;
  if (foe.kind.sways) foe.x += Math.cos(foe.step * 0.045 + foe.phase) * foe.kind.sways * TICK;
  // Down the middle, where the hearth is, and round whatever stands there.
  const aim = 298 + Math.sin(foe.phase * 9) * 118;
  foe.x += Math.sign(aim - foe.x) * Math.min(Math.abs(aim - foe.x), speed * 0.35 * TICK);
  for (const prop of c.props) if (!prop.gone && prop.r > 0) part(foe, prop.x, prop.y, prop.r + foe.r * 0.7, 1);
  for (const other of c.foes) if (other !== foe && !other.gone) part(foe, other.x, other.y, (foe.r + other.r) * 0.82, 0.25);
  c.world.fit(foe);
  if (foe.y >= HEARTH) enter(foe, 'strikes');
}

/** Slides out of a circle, a little to the side when it is dead ahead. */
function part(foe: Foe, x: number, y: number, reach: number, firm: number): void {
  const dx = foe.x - x || (foe.phase > 3 ? 0.5 : -0.5);
  const dy = foe.y - y;
  const d = Math.hypot(dx, dy);
  if (d >= reach) return;
  const push = (reach - d) * firm;
  foe.x += (dx / d) * push + (Math.abs(dx) < 6 && dy < 0 ? Math.sign(dx) * 0.6 : 0);
  foe.y += (dy / d) * push;
}

function hearth(c: Chamber, foe: Foe): void {
  const since = foe.t % (LIFT + REST);
  if (since - TICK >= LIFT || since < LIFT) return;
  // At the summit even the small ones hit hard.
  strikeOut(c, foe, foe.kind.bursts || c.climb.stage >= SUMMIT ? 2 : 1, 400);
  if (foe.kind.bursts) c.harm(foe, 1e9, 'fire');
}

function spit(c: Chamber, foe: Foe, every: number): void {
  foe.spitIn -= TICK;
  if (foe.spitIn > 0) return;
  foe.spitIn = every;
  const target = c.climb.rng.below(2);
  c.missiles.push({ ours: false, element: 'iron', x: foe.x, y: foe.y + 6, vx: 0, vy: 90, damage: 0, target, age: 0, gone: false });
  c.climb.bus.emit({ type: 'spit', x: foe.x, y: foe.y });
}

function mend(c: Chamber, foe: Foe, every: number): void {
  const beat = Math.floor(foe.t / every) !== Math.floor((foe.t - TICK) / every);
  if (!beat || foe.state !== 'walks') return;
  for (const other of c.living) {
    if (other === foe || other.hp >= other.maxHp || Math.hypot(other.x - foe.x, other.y - foe.y) > 170) continue;
    other.hp = Math.min(other.maxHp, other.hp + other.maxHp * 0.25);
    c.climb.bus.emit({ type: 'mended', foe: other });
  }
}

function guardian(c: Chamber, foe: Foe): void {
  const g = foe.kind.guardian as NonNullable<Foe['kind']['guardian']>;
  const { bus, rng, toll } = c.climb;
  const warning = g.warning * (toll >= 5 ? 0.75 : 1);
  foe.step += 14 * TICK;
  // It leans from side to side, never far enough to shut the lanes beside it.
  if (foe.state === 'walks') foe.x = 298 + Math.sin(c.time * 0.35) * 16;
  if (foe.state === 'winds') {
    if (foe.taken >= foe.maxHp * g.stagger) {
      foe.held = 2.4;
      foe.blowIn = g.every;
      enter(foe, 'walks');
      bus.emit({ type: 'staggered', foe });
    } else if (foe.t >= warning) {
      foe.blowIn = g.every * (foe.hp < foe.maxHp / 2 ? 0.8 : 1);
      enter(foe, 'walks');
      strikeOut(c, foe, 2, 440);
    }
    return;
  }
  if (foe.hp < foe.maxHp * foe.roarAt) {
    foe.roarAt -= 0.33;
    foe.broodIn = Math.min(foe.broodIn, 0.6);
    bus.emit({ type: 'roar', foe });
    for (const ball of c.world.balls) {
      if (ball.held || ball.ride) continue;
      const d = Math.hypot(ball.x - foe.x, ball.y - foe.y) || 1;
      if (d < 260) {
        ball.vx += ((ball.x - foe.x) / d) * 480;
        ball.vy += ((ball.y - foe.y) / d) * 480;
      }
    }
  }
  foe.blowIn -= TICK;
  if (foe.blowIn <= 0) {
    foe.taken = 0;
    enter(foe, 'winds');
    bus.emit({ type: 'windup', foe, seconds: warning });
    return;
  }
  foe.broodIn -= TICK;
  if (foe.broodIn <= 0) {
    foe.broodIn = 15;
    if (c.living.length < 7)
      for (let i = 0; i < g.broodSize; i++)
        spawn(c, g.brood, 298 + (i - (g.broodSize - 1) / 2) * 90 + rng.range(-12, 12), 340 + rng.range(0, 50));
  }
  if (g.spits) spit(c, foe, g.spits);
}
