import type { Ball } from '../../physics/ball.ts';
import { type Chamber, type Mind, TICK } from '../chamber.ts';
import type { Foe } from '../entities.ts';
import type { Element } from '../events.ts';
import { heart } from './drops.ts';

/** Lightning from foe to foe. */
function lightning(c: Chamber, x: number, y: number, first: Foe, leaps: number, damage: number, struck = new Set<Foe>()): void {
  const { climb } = c;
  const hurt = damage * (1 + climb.boon('ram-gift'));
  const fire = climb.boon('ram-vixen');
  const points: [number, number][] = [[x, y]];
  let foe: Foe | null = first;
  for (let i = 0; foe && i < leaps + (climb.boon('ram-gift') ? 1 : 0); i++) {
    struck.add(foe);
    points.push([foe.x, foe.y]);
    c.harm(foe, hurt, 'storm');
    if (fire) ignite(c, foe, fire);
    foe = c.nearest(foe.x, foe.y, struck, 190);
  }
  climb.bus.emit({ type: 'bolt', points });
}

/** Fire takes the stronger flame and begins its time anew. */
function ignite(c: Chamber, foe: Foe, value: number): void {
  if (foe.gone) return;
  const rate = c.climb.stats.might * value * (1 + c.climb.boon('vixen-gift'));
  foe.burn.rate = Math.max(foe.burn.left > 0 ? foe.burn.rate : 0, rate);
  foe.burn.left = 4;
  if (foe.frozen > 0) steam(c, foe);
}

function steam(c: Chamber, foe: Foe): void {
  const value = c.climb.boon('vixen-owl');
  if (!value) return;
  foe.frozen = 0;
  foe.burn.left = 0;
  c.burst(foe.x, foe.y, 90, c.climb.stats.might * value, 'fire');
}

export function chill(c: Chamber, foe: Foe, count: number): void {
  if (foe.gone || foe.frozen > 0) return;
  foe.chill += count;
  foe.chillLeft = 4;
  if (foe.chill < 4) return;
  foe.chill = 0;
  // Guardians are too large to freeze for long.
  foe.frozen = (1.2 + 0.8 * Math.max(1, c.climb.boon('owl-strike'))) * (foe.kind.guardian ? 0.3 : 1);
  c.climb.bus.emit({ type: 'frozen', foe });
  if (foe.burn.left > 0) steam(c, foe);
}

/** Whether a ball rolls right through somebody. */
export const ploughs = (mind: Mind, foe: Foe): boolean => mind.plough > 0 && !foe.kind.guardian;

/** A ball meets a foe. Says whether it bounces off. */
export function strike(c: Chamber, ball: Ball, foe: Foe, speed: number): boolean {
  const { climb } = c;
  const { stats, bus, rng } = climb;
  if (foe.state === 'digs') return false;
  const mind = c.mind(ball);
  if (foe.hurt < 0.07 && foe.hp > 0) return !ploughs(mind, foe);
  c.ring(25);
  if (foe.guard > 0) {
    const broke = climb.heroId === 'warden' || mind.charged || mind.plough > 0;
    foe.guard = broke ? 0 : foe.guard - 1;
    foe.hurt = 0;
    bus.emit({ type: 'glance', foe, x: (ball.x + foe.x) / 2, y: (ball.y + foe.y) / 2, broke: foe.guard === 0 });
    if (!broke) return true;
  }
  let damage = stats.might * Math.min(2, Math.max(0.65, 0.45 + speed / 900)) * (1 + c.combo * stats.comboMight);
  if (foe.hp >= foe.maxHp) damage *= 1 + climb.relic('tusk') * 0.6;
  if (mind.plough > 0) damage *= 1 + climb.boon('toad-flip');
  if (mind.sprung) damage *= 1 + climb.relic('spring') * 0.5;
  damage *= 1 + climb.relic('candle') * 0.07 * climb.missing;
  damage *= 1 + climb.relic('nest') * Math.min(0.4, climb.gold / 800);
  if (c.fresh < 3 * climb.relic('pebble')) damage *= 2;
  c.fresh++;
  mind.sprung = false;
  if (mind.charged) {
    mind.charged = false;
    damage *= 1 + climb.boon('ram-flip');
    foe.held = Math.max(foe.held, 1.2);
    bus.emit({ type: 'burst', x: foe.x, y: foe.y, r: 60, element: 'storm' });
  }
  const crit = rng.chance(stats.crit);
  if (crit) damage *= 2;
  climb.glow(0.8);

  const forked = climb.boon('ram-strike');
  const kindle = climb.boon('vixen-strike');
  if (kindle) ignite(c, foe, kindle);
  if (climb.boon('owl-strike')) chill(c, foe, 1);
  c.harm(foe, damage, 'iron', true, crit);
  const offbeat = climb.boon('hare-strike');
  if (offbeat && c.combo % 4 === 0 && !foe.gone) c.soon(0.14, () => c.harm(foe, damage * offbeat, 'beat'));
  if (forked) {
    const next = c.nearest(foe.x, foe.y, new Set([foe]), 190);
    if (next) lightning(c, foe.x, foe.y, next, 2, damage * forked, new Set([foe]));
  }
  if (rng.chance(1 - 0.82 ** climb.relic('splinter'))) {
    const next = c.nearest(foe.x, foe.y, new Set([foe]));
    if (next) c.fling('rune', foe.x, foe.y, stats.might * 0.9, next, 0, -200);
  }
  // What falls no longer stands in the way.
  return !foe.gone && !ploughs(mind, foe);
}

/** The same stroke touches the ball several times; it counts once. */
const STROKE = 0.18;

/**
 * A flipper has struck the ball. Every stroke throws light at whatever has come furthest down,
 * so good hands count even when the ball goes astray. `at` is the place on the bat.
 */
export function flipped(c: Chamber, ball: Ball, speed: number, at: number): void {
  const { climb } = c;
  const { might } = climb.stats;
  const mind = c.mind(ball);
  const again = mind.flown < STROKE;
  if (!again && !mind.met) c.dry++;
  mind.flown = 0;
  mind.met = false;
  if (again) return;
  const clean = speed > 900 && at > 0.42 && at < 0.9;
  climb.bus.emit({ type: 'shot', ball, speed, clean });
  if (c.combo) c.comboLeft = Math.max(c.comboLeft, 2.2);
  if (climb.boon('ram-flip')) mind.charged = true;
  if (climb.relic('spring')) mind.sprung = true;
  if (climb.boon('vixen-flip')) mind.trail = 2;
  if (climb.boon('toad-flip')) mind.plough = 1;
  const lowest = c.lowest();
  if (lowest) {
    const damage = might * (0.22 + 0.28 * Math.min(1, speed / 1500)) * (1 + climb.relic('glove') * 0.5);
    const lights = (clean ? 2 + climb.relic('lens') : 1) * (1 + climb.relic('moon'));
    const second = c.lowest(new Set([lowest])) ?? lowest;
    for (let i = 0; i < lights; i++)
      c.fling('lamp', ball.x, ball.y - 8, damage, i % 2 ? second : lowest, (i % 2 ? 1 : -1) * (140 + i * 40), -560);
  }
  const near = c.nearest(ball.x, ball.y);
  const icicles = climb.boon('owl-flip');
  if (icicles) for (const s of [-1, 0, 1]) c.fling('frost', ball.x, ball.y - 10, might * icicles, near, s * 260, -620);
  if (climb.heroId === 'fletcher') c.fling('arrow', ball.x, ball.y - 10, might * 0.6, near, 78, -620);
}

/** A bumper has been hit. */
export function bumped(c: Chamber, x: number, y: number): void {
  const { climb } = c;
  const { might } = climb.stats;
  const caps = climb.boon('ram-bump');
  const near = caps ? c.nearest(x, y) : null;
  const echo = climb.boon('hare-bump');
  if (echo && c.time - c.bumpedAt < 1) c.burst(x, y, 88, might * echo, 'beat');
  c.bumpedAt = c.time;
  if (near) lightning(c, x, y, near, 1, might * caps);
  const coals = climb.boon('vixen-bump');
  if (coals) {
    for (let i = 0; i < 3; i++) {
      const a = climb.rng.range(-2.6, -0.5);
      const foe = climb.rng.pick(c.living.length ? c.living : [null]);
      c.fling('fire', x, y, might * coals, foe, Math.cos(a) * 340, Math.sin(a) * 340);
    }
  }
  const snap = climb.boon('owl-bump');
  if (snap) {
    climb.bus.emit({ type: 'burst', x, y, r: snap, element: 'frost' });
    for (const foe of c.living) if (Math.hypot(foe.x - x, foe.y - y) < snap + foe.r) chill(c, foe, 2);
  }
  if (climb.rng.chance(climb.boon('toad-bump'))) c.drops.push(heart(x, y));
}

export function nudged(c: Chamber, balls: readonly Ball[]): void {
  const { climb } = c;
  const { might } = climb.stats;
  const thunder = climb.boon('ram-nudge');
  if (thunder)
    for (const foe of climb.rng.shuffle(c.living).slice(0, 3))
      lightning(c, foe.x + climb.rng.range(-40, 40), foe.y - 220, foe, 1, might * thunder);
  const flash = climb.boon('vixen-nudge');
  if (flash)
    for (const ball of balls) {
      c.burst(ball.x, ball.y, 100, might * flash, 'fire');
      for (const foe of c.living) if (Math.hypot(foe.x - ball.x, foe.y - ball.y) < 100 + foe.r) ignite(c, foe, 0.4);
    }
  const drift = climb.boon('owl-nudge');
  if (drift) c.drift = Math.max(c.drift, drift);
  const stamp = climb.boon('hare-nudge');
  if (stamp) {
    climb.bus.emit({ type: 'burst', x: c.size.centre, y: c.size.hearth, r: 240, element: 'beat' });
    for (const foe of [...c.living]) {
      if (!foe.kind.guardian && foe.state !== 'digs') {
        foe.y = Math.max(190, foe.y - 70);
        if (foe.state === 'strikes') {
          foe.state = 'walks';
          foe.t = 0;
        }
      }
      c.harm(foe, might * stamp, 'beat');
    }
  }
  const roots = climb.boon('toad-nudge');
  if (roots) for (const foe of c.living) foe.held = Math.max(foe.held, foe.kind.guardian ? 0 : roots);
}

/** Lightning out of a clear sky, for whoever comes first. */
function strikeDown(c: Chamber, damage: number): void {
  const foe = c.lowest();
  if (foe) lightning(c, foe.x + c.climb.rng.range(-40, 40), foe.y - 220, foe, 2, damage);
}

const chillLowest = (c: Chamber): void => {
  for (const foe of [...c.living].sort((a, b) => b.y - a.y).slice(0, 3)) chill(c, foe, 1);
};

/** A stroke of the drum, in time. */
export function drummed(c: Chamber, x: number, y: number): void {
  const { climb } = c;
  const { might } = climb.stats;
  const roll = climb.boon('hare-flip') + (climb.heroId === 'tambour' ? 0.14 : 0);
  if (roll) c.fling('beat', x, y - 16, might * roll, c.lowest(), 0, -480);
  if (climb.boon('ram-hare') && c.cadence.count % 4 === 0) strikeDown(c, might * climb.boon('ram-hare'));
  if (climb.boon('owl-hare')) chillLowest(c);
  if (climb.boon('toad-hare') && c.cadence.count === 8 && !c.hopped) {
    c.hopped = true;
    climb.mend(1);
  }
}

/** A blow has been thrown back. */
export function answered(c: Chamber): void {
  const { climb } = c;
  const dance = climb.boon('vixen-hare');
  if (dance) for (const foe of c.living) ignite(c, foe, dance);
  if (climb.boon('ram-hare')) strikeDown(c, climb.stats.might * climb.boon('ram-hare'));
  if (climb.boon('owl-hare')) chillLowest(c);
}

/** Every hit of a combo comes past here. */
export function rang(c: Chamber): void {
  const bells = c.climb.relic('echobell');
  if (!bells || c.combo % 10 !== 0) return;
  const ball = c.world.balls.find((b) => !b.held);
  if (!ball) return;
  c.climb.bus.emit({ type: 'echo', x: ball.x, y: ball.y, r: 170 });
  for (const foe of c.living) if (Math.hypot(foe.x - ball.x, foe.y - ball.y) < 170) c.harm(foe, c.climb.stats.might * 0.9 * bells, 'rune');
}

export function fell(c: Chamber, foe: Foe, element: Element): void {
  const { climb } = c;
  const { might } = climb.stats;
  const spores = climb.boon('toad-strike');
  if (spores && element === 'iron') c.burst(foe.x, foe.y, 84, might * spores, 'moss', foe);
  if (foe.burn.left > 0) {
    const wild = climb.boon('vixen-bounty');
    if (wild)
      for (const other of c.living)
        if (Math.hypot(foe.x - other.x, foe.y - other.y) < 110) ignite(c, other, (foe.burn.rate / might) * wild);
    const ash = climb.boon('vixen-toad');
    if (ash) c.patches.push({ x: foe.x, y: foe.y, r: 46, rate: might * ash, left: 4 });
  }
  if (foe.frozen > 0 && climb.rng.chance(climb.boon('owl-toad'))) c.drops.push(heart(foe.x, foe.y));
  if (foe.kind.bursts) c.burst(foe.x, foe.y, 96, foe.maxHp * 0.9 + might, 'fire', foe);
  else if (climb.rng.chance(1 - 0.8 ** climb.relic('fuse'))) c.burst(foe.x, foe.y, 80, might * 1.6, 'fire', foe);
}

/** A gathered spark. */
export function gathered(c: Chamber, x: number, y: number): void {
  const current = c.climb.boon('ram-toad');
  const near = current ? c.nearest(x, y, undefined, 260) : null;
  if (near) lightning(c, x, y, near, 1, c.climb.stats.might * current);
}

/** Things that go on by themselves: fire, cold, arrows. */
export function tick(c: Chamber): void {
  if (c.chant) return;
  const { might } = c.climb.stats;
  const beat = Math.floor(c.time / 0.5) !== Math.floor((c.time - TICK) / 0.5);
  for (const foe of c.living) {
    if (foe.burn.left > 0) {
      foe.burn.left -= TICK;
      if (beat) c.harm(foe, foe.burn.rate * 0.5, 'fire');
    }
    if (foe.chillLeft > 0) {
      foe.chillLeft -= TICK;
      if (foe.chillLeft <= 0) foe.chill = 0;
    }
  }
  for (const patch of c.patches) patch.left -= TICK;
  // However many flames lick at somebody, only the hottest counts.
  if (beat && c.patches.length)
    for (const foe of c.living) {
      let hottest = 0;
      for (const p of c.patches) if (p.rate > hottest && Math.hypot(foe.x - p.x, foe.y - p.y) < p.r + foe.r * 0.6) hottest = p.rate;
      if (hottest) c.harm(foe, hottest * 0.5, 'fire');
    }
  c.patches = c.patches.filter((p) => p.left > 0);
  const tail = c.climb.boon('vixen-flip');
  for (const ball of c.world.balls) {
    if (ball.held) continue;
    const mind = c.mind(ball);
    mind.plough = Math.max(0, mind.plough - TICK);
    if (mind.trail <= 0) continue;
    mind.trail -= TICK;
    // One patch every tenth of a second, and never more than the eye can follow.
    if (Math.floor(mind.trail * 10) !== Math.floor((mind.trail + TICK) * 10) && c.patches.length < 40 && ball.y < 960)
      c.patches.push({ x: ball.x, y: ball.y, r: 20, rate: might * tail, left: 1.4 });
  }
  if (c.climb.relic('jar') && Math.floor(c.time / 2) !== Math.floor((c.time - TICK) / 2)) {
    const ball = c.world.balls.find((b) => !b.held);
    const foe = ball && c.nearest(ball.x, ball.y);
    if (ball && foe) c.fling('lamp', ball.x, ball.y, might * 0.7 * c.climb.relic('jar'), foe, 200, -200);
  }
  if (c.arrows > 0 && Math.floor(c.time * 9) !== Math.floor((c.time - TICK) * 9)) {
    const foe = c.living.length ? c.climb.rng.pick(c.living) : null;
    if (foe) {
      c.arrows--;
      const ball = c.world.balls.find((b) => !b.held) ?? { x: c.size.centre, y: c.size.hearth };
      c.fling('arrow', ball.x, ball.y, might * 1.5, foe, c.climb.rng.range(-400, 400), -500);
    }
  }
}
