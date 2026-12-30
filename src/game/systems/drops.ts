import { type Chamber, TICK } from '../chamber.ts';
import type { Drop, DropKind, Foe } from '../entities.ts';
import { gathered } from './blessings.ts';

const CROWD = 90;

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

/** Throws things out of a place. In a crowd, pieces grow in worth instead of in number. */
export function throwOut(c: Chamber, kind: DropKind, x: number, y: number, total: number): void {
  const { rng } = c.climb;
  const pieces = Math.max(1, Math.min(total, c.drops.length > CROWD ? 1 : 8));
  for (let i = 0; i < pieces; i++) {
    const value = Math.floor(total / pieces) + (i < total % pieces ? 1 : 0);
    const a = rng.range(0, Math.PI * 2);
    const v = rng.range(30, 110);
    c.drops.push({
      kind,
      x,
      y,
      z: 12,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      vz: rng.range(120, 240),
      value,
      age: 0,
      homing: false,
      gone: false,
    });
  }
}

export function scatter(c: Chamber, foe: Foe): void {
  const rich = foe.affix === 'gilded' ? 7 : foe.affix ? 2.5 : 1;
  if (foe.kind.sparks) throwOut(c, 'spark', foe.x, foe.y, Math.round(foe.kind.sparks * (foe.affix ? 2 : 1)));
  // Gold is earned in full even when it comes in pieces.
  throwOut(c, 'gold', foe.x, foe.y, Math.max(1, Math.round(foe.kind.gold * rich * c.climb.stats.gold)));
}

export function dropsTick(c: Chamber): void {
  const { reach } = c.climb.stats;
  // All quiet: everything that lies about comes along.
  const calm = c.phase !== 'play';
  for (const d of c.drops) {
    d.age += TICK;
    d.vz -= 620 * TICK;
    d.z += d.vz * TICK;
    if (d.z < 0) {
      d.z = 0;
      d.vz = d.vz < -60 ? -d.vz * 0.45 : 0;
      d.vx *= 0.7;
      d.vy *= 0.7;
    }
    let taker: { x: number; y: number } | null = null;
    let near = d.homing || calm ? 1e9 : reach;
    if (d.age > 0.35 || calm)
      for (const ball of c.world.balls) {
        if (ball === c.waiting && !calm) continue;
        const dx = ball.x - d.x;
        const dy = ball.y - d.y;
        if (dx * dx + dy * dy >= near * near) continue;
        near = Math.sqrt(dx * dx + dy * dy);
        taker = ball;
      }
    if (taker) {
      d.homing = true;
      const speed = 260 + d.age * 260 + (calm ? 300 + c.quiet * 900 : 0);
      const gap = near || 1;
      d.vx = ((taker.x - d.x) / gap) * speed;
      d.vy = ((taker.y - d.y) / gap) * speed;
      if (near < 20 + speed * TICK) take(c, d);
    } else if (d.age > 1.2) {
      // What nobody fetches rolls down to the hearth by itself.
      d.vx *= 0.96;
      d.vy = Math.min(120, d.vy + 90 * TICK);
      if (d.y > c.size.hearth + 160) take(c, d);
    }
    d.x = Math.min(c.size.right - 12, Math.max(36, d.x + d.vx * TICK));
    d.y = Math.max(96, d.y + d.vy * TICK);
  }
  if (c.drops.some((d) => d.gone)) c.drops = c.drops.filter((d) => !d.gone);
}

/** Nothing that was earned is left behind. */
export function takeAll(c: Chamber): void {
  for (const d of c.drops) take(c, d);
}

function take(c: Chamber, d: Drop): void {
  if (d.gone) return;
  d.gone = true;
  if (d.kind === 'spark') {
    c.climb.spark(d.value);
    gathered(c, d.x, d.y);
  } else if (d.kind === 'gold') c.climb.earn(d.value);
  else c.climb.mend(d.value);
  c.climb.bus.emit({ type: 'gather', drop: d });
}
