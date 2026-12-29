import { type Chamber, TICK } from '../chamber.ts';
import { heart, throwOut } from './drops.ts';

/** Seconds it takes from one side to the other. */
const CROSSING = 9;

/** The golden fly comes once, crosses the table in curls, and is gone. */
export function flyTick(c: Chamber): void {
  if (!c.fly && c.flyAt > 0 && c.phase === 'play' && !c.chant && c.time > c.flyAt && c.time - c.flyAt < 1) {
    c.fly = { x: 30, y: 420, t: 0, gone: false };
    c.climb.bus.emit({ type: 'fly', x: 30, y: 420 });
  }
  const { fly } = c;
  if (!fly || fly.gone || c.chant) return;
  fly.t += TICK;
  const way = fly.t / CROSSING;
  fly.x = 30 + way * (c.size.right - 40) + Math.sin(fly.t * 3.1) * 36;
  fly.y = c.size.seal[1] - 90 + Math.sin(fly.t * 1.7) * 130 + Math.cos(fly.t * 4.3) * 24;
  if (way > 1) {
    fly.gone = true;
    return;
  }
  for (const ball of c.world.balls) {
    if (ball.held || ball.ride || Math.hypot(ball.x - fly.x, ball.y - fly.y) > ball.r + 20) continue;
    fly.gone = true;
    c.climb.secret('lanternfly');
    c.ring(300);
    c.climb.glow(100);
    throwOut(c, 'spark', fly.x, fly.y, 14 + c.climb.stage);
    throwOut(c, 'gold', fly.x, fly.y, 15 + c.climb.stage * 2);
    if (c.climb.hurt > 0) c.drops.push(heart(fly.x, fly.y));
    return;
  }
}

/** The same spinner, three times in a few breaths. */
export function whirled(c: Chamber, index: number, x: number, y: number): void {
  c.whirls[index] ??= [];
  const passes = c.whirls[index] as number[];
  passes.push(c.time);
  while (passes.length && c.time - (passes[0] as number) > 6) passes.shift();
  if (passes.length < 3) return;
  passes.length = 0;
  if (c.whirled) return;
  c.whirled = true;
  c.climb.secret('whirligig');
  throwOut(c, 'gold', x, y + 40, 25 + c.climb.stage * 3);
}
