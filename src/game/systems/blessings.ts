import type { Ball } from '../../physics/ball.ts';
import { type Chamber, TICK } from '../chamber.ts';
import type { Foe } from '../entities.ts';
import type { Element } from '../events.ts';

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

/** A ball meets a foe. Says whether it bounces off. */
export function strike(c: Chamber, ball: Ball, foe: Foe, speed: number): boolean {
  const { climb } = c;
  const { stats, bus, rng } = climb;
  if (foe.state === 'digs') return false;
  if (foe.hurt < 0.07 && foe.hp > 0) return true;
  const mind = c.mind(ball);
  c.ring(25);
  if (foe.guard > 0) {
    const broke = climb.heroId === 'warden' || mind.charged || mind.plough > 0;
    foe.guard = broke ? 0 : foe.guard - 1;
    foe.hurt = 0;
    bus.emit({ type: 'glance', foe, x: (ball.x + foe.x) / 2, y: (ball.y + foe.y) / 2, broke: foe.guard === 0 });
    if (!broke) return true;
  }
  let damage = stats.might * Math.min(2, Math.max(0.65, 0.45 + speed / 900)) * (1 + c.combo * stats.comboMight);
  if (foe.hp >= foe.maxHp) damage *= 1 + climb.relic('tusk') * 0.45;
  if (mind.plough > 0) damage *= 1 + climb.boon('toad-flip');
  if (mind.sprung) damage *= 1 + climb.relic('spring') * 0.35;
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
  if (forked) {
    const next = c.nearest(foe.x, foe.y, new Set([foe]), 190);
    if (next) lightning(c, foe.x, foe.y, next, 2, damage * forked, new Set([foe]));
  }
  if (rng.chance(1 - 0.88 ** climb.relic('splinter'))) {
    const next = c.nearest(foe.x, foe.y, new Set([foe]));
    if (next)
      c.missiles.push({
        ours: true,
        element: 'rune',
        x: foe.x,
        y: foe.y,
        vx: 0,
        vy: -200,
        damage: stats.might * 0.9,
        target: next.id,
        age: 0,
        gone: false,
      });
  }
  // What falls no longer stands in the way.
  return !foe.gone && !(mind.plough > 0 && !foe.kind.guardian);
}

/** A flipper has struck the ball. */
export function flipped(c: Chamber, ball: Ball, speed: number): void {
  const { climb } = c;
  const mind = c.mind(ball);
  climb.bus.emit({ type: 'shot', ball, speed });
  if (climb.boon('ram-flip')) mind.charged = true;
  if (climb.relic('spring')) mind.sprung = true;
  if (climb.boon('vixen-flip')) mind.trail = 2;
  if (climb.boon('toad-flip')) mind.plough = 1;
  const icicles = climb.boon('owl-flip');
  const loose = (element: Element, damage: number, spread: number) => {
    const foe = c.nearest(ball.x, ball.y);
    c.missiles.push({
      ours: true,
      element,
      x: ball.x,
      y: ball.y - 10,
      vx: spread * 260,
      vy: -620,
      damage,
      target: foe?.id ?? 0,
      age: 0,
      gone: false,
    });
  };
  if (icicles) for (const s of [-1, 0, 1]) loose('frost', climb.stats.might * icicles, s);
  if (climb.heroId === 'fletcher') loose('arrow', climb.stats.might * 0.6, 0.3);
}

/** A bumper has been hit. */
export function bumped(c: Chamber, x: number, y: number): void {
  const { climb } = c;
  const { might } = climb.stats;
  const caps = climb.boon('ram-bump');
  const near = caps ? c.nearest(x, y) : null;
  if (near) lightning(c, x, y, near, 1, might * caps);
  const coals = climb.boon('vixen-bump');
  if (coals) {
    for (let i = 0; i < 3; i++) {
      const a = climb.rng.range(-2.6, -0.5);
      const foe = climb.rng.pick(c.living.length ? c.living : [null]);
      c.missiles.push({
        ours: true,
        element: 'fire',
        x,
        y,
        vx: Math.cos(a) * 340,
        vy: Math.sin(a) * 340,
        damage: might * coals,
        target: foe?.id ?? 0,
        age: 0,
        gone: false,
      });
    }
  }
  const snap = climb.boon('owl-bump');
  if (snap) {
    climb.bus.emit({ type: 'burst', x, y, r: snap, element: 'frost' });
    for (const foe of c.living) if (Math.hypot(foe.x - x, foe.y - y) < snap + foe.r) chill(c, foe, 2);
  }
  if (climb.rng.chance(climb.boon('toad-bump'))) c.drops.push(heart(x, y));
}

export const heart = (x: number, y: number) => ({
  kind: 'heart' as const,
  x,
  y,
  z: 10,
  vx: 0,
  vy: 0,
  vz: 160,
  value: 1,
  age: 0,
  homing: false,
  gone: false,
});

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
  const roots = climb.boon('toad-nudge');
  if (roots) for (const foe of c.living) foe.held = Math.max(foe.held, foe.kind.guardian ? 0 : roots);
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
  else if (climb.rng.chance(1 - 0.86 ** climb.relic('fuse'))) c.burst(foe.x, foe.y, 80, might * 1.6, 'fire', foe);
}

/** A gathered spark. */
export function gathered(c: Chamber, x: number, y: number): void {
  const current = c.climb.boon('ram-toad');
  const near = current ? c.nearest(x, y, undefined, 260) : null;
  if (near) lightning(c, x, y, near, 1, c.climb.stats.might * current);
}

/** Things that go on by themselves: fire, cold, arrows. */
export function tick(c: Chamber): void {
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
  for (const patch of c.patches) {
    patch.left -= TICK;
    if (beat)
      for (const foe of c.living)
        if (Math.hypot(foe.x - patch.x, foe.y - patch.y) < patch.r + foe.r * 0.6) c.harm(foe, patch.rate * 0.5, 'fire');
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
  if (c.arrows > 0 && Math.floor(c.time * 9) !== Math.floor((c.time - TICK) * 9)) {
    const foe = c.living.length ? c.climb.rng.pick(c.living) : null;
    if (foe) {
      c.arrows--;
      const ball = c.world.balls.find((b) => !b.held) ?? { x: 298, y: 900 };
      c.missiles.push({
        ours: true,
        element: 'arrow',
        x: ball.x,
        y: ball.y,
        vx: c.climb.rng.range(-400, 400),
        vy: -500,
        damage: might * 1.5,
        target: foe.id,
        age: 0,
        gone: false,
      });
    }
  }
}
