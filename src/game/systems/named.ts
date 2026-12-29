import type { Ball } from '../../physics/ball.ts';
import { type Chamber, TICK } from '../chamber.ts';
import { FUSE, PENNY_STAYS } from '../content/named.ts';
import type { Foe } from '../entities.ts';
import { strikeOut } from './blasts.ts';
import { throwOut } from './drops.ts';
import { spawn } from './foes.ts';

/** A book that is shut just now. */
export const isShut = (c: Chamber, foe: Foe): boolean => {
  const { shuts } = foe.kind;
  return shuts !== undefined && foe.frozen <= 0 && foe.held <= 0 && (c.time + foe.phase) % (shuts * 2) > shuts;
};

/** Whether a blow glances off just now, for reasons of its own. */
export const untouched = (c: Chamber, foe: Foe): boolean => isShut(c, foe) || (foe.named === 'glimmerqueen' && c.combo < 5);

/** Seconds since it came. */
export const age = (c: Chamber, foe: Foe): number => c.time - foe.born;

/** The ball has truly struck: what the named, and those with teeth, make of it. */
export function knocked(c: Chamber, ball: Ball, foe: Foe): void {
  const { rng, bus } = c.climb;
  if (foe.kind.grabs && !foe.gone && !c.grip && foe.frozen <= 0 && c.time - foe.bitten > 5) {
    foe.bitten = c.time;
    c.grip = { foe, ball, left: 1 };
    c.hold(ball, foe.x, foe.y);
    bus.emit({ type: 'grab', foe, ball });
  }
  if (!foe.named) return;
  foe.turn++;
  if (foe.named === 'penny') throwOut(c, 'gold', foe.x, foe.y, 5 + Math.floor(c.climb.stage * 0.8));
  if (foe.gone) return;
  if (foe.named === 'motherburr' && foe.turn % 3 === 0 && c.living.length < 10) spawn(c, 'burrkin', foe.x + rng.range(-50, 50), foe.y - 20);
  if (foe.named === 'erratum')
    c.soon(0.18, () => {
      if (foe.gone) return;
      const from = { x: foe.x, y: foe.y };
      foe.x = rng.range(110, c.size.right - 90);
      foe.y = rng.range(200, Math.max(260, foe.y - 10));
      bus.emit({ type: 'moved', foe, ...from });
    });
  if (foe.named === 'prickle' && c.time - foe.bitten > 1.1) {
    foe.bitten = c.time;
    const side = ball.x < foe.x ? -1 : 1;
    c.soon(0.25, () => void (foe.gone || strikeOut(c, foe, 1, 380, side)));
  }
}

/** What they do without being asked. Returns true if it stands in for walking. */
export function wilful(c: Chamber, foe: Foe): boolean {
  if (foe.named === 'penny') {
    const ball = c.world.balls.find((b) => !b.held);
    const away = ball ? Math.sign(foe.x - ball.x) || 1 : 1;
    foe.step += 90 * TICK;
    foe.x += (away * 62 + Math.sin(c.time * 2.1) * 50) * TICK;
    foe.y += Math.cos(c.time * 1.3 + foe.phase) * 46 * TICK;
    foe.x = Math.min(c.size.right - 70, Math.max(90, foe.x));
    foe.y = Math.min(c.size.hearth - 170, Math.max(200, foe.y));
    c.world.fit(foe);
    if (age(c, foe) < PENNY_STAYS) return true;
    foe.gone = true;
    c.world.bodies.delete(foe);
    c.climb.bus.emit({ type: 'escaped', foe });
    return true;
  }
  if (foe.named === 'tick' && age(c, foe) >= FUSE) {
    strikeOut(c, foe, 4, 420);
    c.harm(foe, 1e9, 'fire');
    return true;
  }
  return false;
}

/** A caught ball is chewed on, then spat towards the bats. */
export function gripTick(c: Chamber): void {
  const { grip } = c;
  if (!grip) return;
  grip.left -= TICK;
  grip.ball.x = grip.foe.x;
  grip.ball.y = grip.foe.y - 2;
  if (grip.left > 0 && !grip.foe.gone) return;
  c.grip = null;
  grip.ball.held = false;
  grip.ball.y = grip.foe.y + grip.foe.r + grip.ball.r + 2;
  grip.ball.vx = (c.size.centre + (c.climb.rng.chance(0.5) ? 62 : -62) - grip.ball.x) * 0.9;
  grip.ball.vy = 430;
  c.climb.bus.emit({ type: 'kickout', x: grip.foe.x, y: grip.foe.y });
}
