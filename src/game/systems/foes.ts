import { type Chamber, TICK } from '../chamber.ts';
import { AFFIXES, type Affix, FOES, type FoeId, GUARDIAN_LIFE } from '../content/foes.ts';
import { NAMED, type NamedId } from '../content/named.ts';
import { CHAMBERS } from '../content/places.ts';
import type { Foe } from '../entities.ts';
import { strikeOut } from './blasts.ts';
import { gripTick, wilful } from './named.ts';
import { Chant } from './rhythm.ts';

const DIG = 0.9;
/** A foe at the hearth lifts its arm this long before it strikes. */
export const LIFT = 1;
const REST = 3.6;
const DOWN = 3;
const SUMMIT = 15;

export function toughness(c: Chamber): number {
  const { stage, seconds, toll } = c.climb;
  return (1 + 0.17 * stage + 0.052 * stage * stage) * (1 + seconds / 1500) * (toll >= 1 ? 1.25 : 1);
}

export function spawn(c: Chamber, id: FoeId, x: number, y: number, affix: Affix | null = null, named: NamedId | null = null): Foe {
  const kind = FOES[id];
  const own = named ? NAMED[named] : null;
  // Guardians are weighed by how far up they sit.
  const life = GUARDIAN_LIFE[Math.min(GUARDIAN_LIFE.length - 1, Math.floor(c.climb.stage / CHAMBERS))] as number;
  const tough = kind.guardian ? life * (1 + c.climb.seconds / 2400) * (c.climb.toll >= 1 ? 1.25 : 1) : toughness(c);
  const hp = kind.hp * tough * (affix ? AFFIXES[affix].hp : 1) * (own?.hp ?? 1);
  const foe: Foe = {
    id: c.nextId(),
    kind,
    affix,
    named,
    x,
    y,
    r: kind.radius * (affix ? 1.18 : 1) * (own?.size ?? 1),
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
    turn: 0,
    born: c.time,
    bitten: -9,
    gone: false,
    hurt: 9,
  };
  c.foes.push(foe);
  c.world.bodies.add(foe);
  if (kind.sings) foe.spitIn = 3;
  c.climb.bus.emit({ type: 'spawn', foe });
  if (named) c.climb.bus.emit({ type: 'named', foe });
  return foe;
}

export function foesTick(c: Chamber): void {
  // While somebody chants, everybody listens.
  if (c.chant) {
    for (const foe of c.foes) foe.hurt += TICK;
    c.foes = c.foes.filter((f) => !f.gone);
    return;
  }
  gripTick(c);
  const { stats, toll, stage } = c.climb;
  const pace = stats.slow * (toll >= 2 ? 1.17 : 1) * (1.08 + Math.min(0.32, stage * 0.016));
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
    if (foe.named && wilful(c, foe)) continue;
    if (foe.kind.guardian) guardian(c, foe);
    else if (foe.state === 'lies') {
      if (foe.t > DOWN) {
        foe.hp = foe.maxHp * 0.5;
        enter(foe, 'walks');
      }
    } else if (foe.state === 'strikes') hearth(c, foe);
    else walk(c, foe, pace);
    if (foe.kind.spits && foe.state === 'walks') spit(c, foe, foe.kind.spits);
    if (foe.kind.sings && foe.state === 'walks') sing(c, foe, foe.kind.sings);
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
  const own = foe.named ? NAMED[foe.named].pace : 1;
  // One that rests and darts, and one that takes root where the fight is.
  const mood = foe.kind.darts ? ((foe.t + foe.phase) % 2.2 < 1.45 ? 0.1 : 1.9) : 1;
  const rooted = foe.kind.grabs && foe.y > c.size.hearth - 330;
  const speed =
    (rooted ? 0 : 1) * mood * own * foe.kind.speed * pace * chilled * (foe.affix === 'swift' ? 1.55 : foe.affix === 'stout' ? 0.8 : 1);
  foe.step += speed * TICK;
  const stopped = c.drift > 0 && foe.y > c.size.hearth - 70;
  if (!stopped) foe.y += speed * TICK;
  if (foe.kind.sways) foe.x += Math.cos(foe.step * 0.045 + foe.phase) * foe.kind.sways * TICK;
  // Down the middle, where the hearth is, and round whatever stands there.
  const aim = c.size.centre + Math.sin(foe.phase * 9) * 118;
  foe.x += Math.sign(aim - foe.x) * Math.min(Math.abs(aim - foe.x), speed * 0.35 * TICK);
  for (const prop of c.props) if (!prop.gone && prop.r > 0) part(foe, prop.x, prop.y, prop.r + foe.r * 0.7, 1);
  for (const other of c.foes) if (other !== foe && !other.gone) part(foe, other.x, other.y, (foe.r + other.r) * 0.82, 0.25);
  c.world.fit(foe);
  if (foe.y >= c.size.hearth) enter(foe, 'strikes');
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
  // At the summit even the small ones hit hard, and a name always does.
  strikeOut(c, foe, foe.kind.bursts || foe.named || c.climb.stage >= SUMMIT ? 2 : 1, 400);
  if (foe.kind.bursts && !foe.named) c.harm(foe, 1e9, 'fire');
}

function spit(c: Chamber, foe: Foe, every: number): void {
  foe.spitIn -= TICK;
  if (foe.spitIn > 0) return;
  foe.spitIn = every;
  const target = c.climb.rng.below(2);
  c.missiles.push({ ours: false, element: 'iron', x: foe.x, y: foe.y + 6, vx: 0, vy: 90, damage: 0, target, age: 0, gone: false });
  c.climb.bus.emit({ type: 'spit', x: foe.x, y: foe.y });
}

/** Two notes, one for each hand. */
function sing(c: Chamber, foe: Foe, every: number): void {
  foe.spitIn -= TICK;
  if (foe.spitIn > 0) return;
  foe.spitIn = every;
  const first = c.climb.rng.chance(0.5) ? -1 : 1;
  for (const [i, side] of ([first, -first] as const).entries())
    c.soon(i * c.place.beat * 2, () => {
      if (foe.gone || foe.frozen > 0) return;
      c.climb.bus.emit({ type: 'call', foe, side: side as -1 | 1, step: i });
      strikeOut(c, foe, 1, 330, side as -1 | 1);
    });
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
  const turn = g.turns[foe.turn % g.turns.length];
  const angry = foe.hp < foe.maxHp / 2;
  const warning = g.warning * (toll >= 5 ? 0.75 : 1) * (turn === 'chant' ? 0.55 : 1);
  foe.step += 14 * TICK;
  // It leans from side to side, never far enough to shut the lanes beside it.
  if (foe.state === 'walks') foe.x = c.size.centre + Math.sin(c.time * 0.35) * 16;
  if (foe.state === 'winds') {
    if (foe.taken >= foe.maxHp * g.stagger) {
      foe.held = 2.4;
      foe.turn++;
      foe.blowIn = g.every;
      enter(foe, 'walks');
      bus.emit({ type: 'staggered', foe });
    } else if (foe.t >= warning) {
      foe.blowIn = g.every * (angry ? 0.8 : 1);
      foe.turn++;
      enter(foe, 'walks');
      if (turn === 'chant') {
        c.chant = new Chant(c, foe, g.chants[angry ? 1 : 0], c.place.beat / 2);
        return;
      }
      strikeOut(c, foe, 2, 440);
      if (turn === 'double') c.soon(0.8, () => void (foe.gone || strikeOut(c, foe, 2, 440)));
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
        spawn(c, g.brood, c.size.centre + (i - (g.broodSize - 1) / 2) * 90 + rng.range(-12, 12), 340 + rng.range(0, 50));
  }
  if (g.spits) spit(c, foe, g.spits);
}
