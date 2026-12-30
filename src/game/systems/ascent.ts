import type { Ball } from '../../physics/ball.ts';
import { GRAVITY } from '../../physics/world.ts';
import { type Chamber, TICK } from '../chamber.ts';
import { GATE_WIDTH } from '../tables/shape.ts';
import { takeAll } from './drops.ts';
import { openCoffers } from './props.ts';

/**
 * When the last foe has fallen, up is down: the ball keeps the swing it has, slows, turns, and falls
 * towards one of the doors, over everything that stands in between. Its own swing picks the door,
 * and a stroke of either bat sends it to the next one on that side.
 */

/** How hard it falls upwards, and how fast at most. */
const WEIGHT = GRAVITY;
const FASTEST = 1250;
/** So far ahead its swing is followed to find the door it is meant for. */
const SWING = 0.85;
/** Nearer than this to a door, in seconds, its mind is made up. */
const SETTLED = 0.25;
/** Room it needs to turn before the end of the table. */
const TURN = 60;
/** Strokes of both hands in turn that wake the door that was shut. */
const KNOCKS = 4;
/** Nothing should ever hold it up this long. If something does, the door comes to the ball. */
const ENOUGH = 6;

export function ascend(c: Chamber): void {
  openCoffers(c);
  c.grip = null;
  c.shrineHolds = null;
  c.knocks = 0;
  const free = c.world.balls.filter((b) => b !== c.waiting);
  // With nothing in play, the ball on the plunger goes.
  if (!free.length && c.waiting) {
    free.push(c.waiting);
    c.waiting = null;
    c.draw = 0;
    c.drawing = false;
  }
  for (const ball of free) {
    if (ball.ride) {
      const { rail, s, v } = ball.ride;
      const at = rail.place(s);
      ball.vx = at.dx * v;
      ball.vy = at.dy * v;
      ball.ride = null;
    }
    ball.held = false;
    ball.rising = true;
  }
  const first = free[0];
  if (!first) return;
  c.heading = nearestGate(c, first.x + first.vx * SWING);
  for (const ball of free) steer(c, ball);
}

export function ascentTick(c: Chamber): void {
  for (const ball of c.world.balls) {
    if (!ball.rising) continue;
    const gate = c.gates[c.heading];
    if (!gate) return;
    const there = ball.y < gate.y + ball.r + 7 && Math.abs(ball.x - gate.x) < GATE_WIDTH / 2;
    if (there || c.quiet > ENOUGH) {
      c.phase = 'leaving';
      c.hold(ball, gate.x, gate.y - 4);
      takeAll(c);
      c.settle();
      c.climb.enter(gate);
      return;
    }
    steer(c, ball);
  }
}

/** Seconds until a ball is at a height, falling upwards from where it is. */
function until(ball: Ball, y: number): number {
  const far = Math.max(0, ball.y - y);
  const up = -ball.vy;
  const time = (Math.sqrt(up * up + 2 * WEIGHT * far) - up) / WEIGHT;
  return Math.max(time, far / FASTEST, 3 * TICK);
}

/** The pull that brings a ball to its door on one smooth curve, whatever way it is going now. */
function steer(c: Chamber, ball: Ball): void {
  const gate = c.gates[c.heading];
  if (!gate) return;
  const left = until(ball, gate.y);
  ball.ax = Math.max(-6000, Math.min(6000, (2 * (gate.x - ball.x - ball.vx * left)) / (left * left)));
  if (ball.vy > 0) {
    // On its way down it turns before it reaches the end of the table.
    const room = Math.max(TURN, c.size.drain - TURN - ball.y);
    ball.ay = -Math.max(WEIGHT, (ball.vy * ball.vy) / (2 * room));
  } else ball.ay = -ball.vy < FASTEST ? -WEIGHT : (-ball.vy - FASTEST) * 3;
}

function nearestGate(c: Chamber, x: number): number {
  let best = 0;
  for (let i = 1; i < c.gates.length; i++)
    if (Math.abs((c.gates[i] as { x: number }).x - x) < Math.abs((c.gates[best] as { x: number }).x - x)) best = i;
  return best;
}

/** A stroke of a bat while the ball is on its way: the next door on that side, if there is one. */
export function veer(c: Chamber, side: -1 | 1): void {
  c.knocks = c.knocked === side ? 1 : c.knocks + 1;
  c.knocked = side;
  if (c.knocks === KNOCKS) {
    const doors = c.gates.length;
    c.climb.wakeDoor();
    // Whoever knocked goes in.
    if (c.gates.length > doors) return;
  }
  const ball = c.world.balls.find((b) => b.rising);
  const now = c.gates[c.heading];
  if (!ball || !now || until(ball, now.y) < SETTLED) return;
  let next = -1;
  c.gates.forEach((g, i) => {
    if ((g.x - now.x) * side <= 0) return;
    const best = c.gates[next];
    if (!best || Math.abs(g.x - now.x) < Math.abs(best.x - now.x)) next = i;
  });
  if (next < 0) return;
  c.heading = next;
  c.climb.bus.emit({ type: 'veer', side, gate: c.gates[next] as (typeof c.gates)[number] });
}
