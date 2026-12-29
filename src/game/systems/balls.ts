import type { Ball } from '../../physics/ball.ts';
import { type Chamber, TICK } from '../chamber.ts';
import { GATE_WIDTH, TABLE } from '../tables/shape.ts';

const LANE = 584;
const DRAIN = 1150;

export function launchBall(c: Chamber, power: number): void {
  const ball = c.waiting;
  if (!ball) return;
  ball.held = false;
  ball.vy = -(1330 + 370 * power);
  c.waiting = null;
  c.draw = 0;
  c.drawing = false;
  c.autoLaunch = 0;
  c.safe = Math.max(c.safe, c.climb.stats.save * (c.climb.toll >= 4 ? 0.5 : 1));
  c.climb.bus.emit({ type: 'launch', power });
  if (!c.twinned && c.climb.relic('twin')) {
    c.twinned = true;
    for (let i = 0; i < c.climb.relic('twin'); i++) c.addBall(298 + i * 30, 130, 40 - i * 80, 60);
  }
}

/** Looks after every ball: the plunger, the shrine, the track, the gates and the fall. */
export function ballsTick(c: Chamber): void {
  if (c.waiting) {
    if (c.drawing) c.draw = Math.min(1, c.draw + TICK * 1.5);
    if (c.autoLaunch > 0) {
      c.autoLaunch -= TICK;
      if (c.autoLaunch <= 0) launchBall(c, 0.8);
    }
  }
  shrine(c);
  c.world.pull = c.phase === 'quiet' && c.quiet > 9 ? updraught(c) : null;
  for (const ball of [...c.world.balls]) {
    if (ball.held || ball.ride) continue;
    if (enters(c, ball)) return;
    lane(c, ball);
    mouth(c, ball);
    spinners(c, ball);
    sideLane(c, ball);
    if (c.bulwark > 0 && ball.y > 1092 && ball.x > 170 && ball.x < 426 && ball.vy > 0) {
      ball.y = 1092;
      ball.vy = -1180;
      ball.vx += (TABLE.centre - ball.x) * 0.8;
      c.shard(ball.x, 1080, 4, 1.1);
      c.climb.bus.emit({ type: 'bounce', x: ball.x });
    } else if (ball.y > DRAIN) drain(c, ball);
  }
}

/** A ball that never left the launch lane goes back on the plunger. */
function lane(c: Chamber, ball: Ball): void {
  if (ball.x < LANE || ball.y < 1088 || ball.vy < -20 || c.waiting) return;
  ball.held = true;
  ball.x = 600;
  ball.y = 1096;
  ball.vx = 0;
  ball.vy = 0;
  c.waiting = ball;
  c.draw = 0;
}

function shrine(c: Chamber): void {
  const [x, y] = c.shell.shrine;
  if (c.shrineHolds) {
    c.shrineHolds.left -= TICK;
    if (c.shrineHolds.left > 0) return;
    const { ball } = c.shrineHolds;
    c.shrineHolds = null;
    ball.held = false;
    ball.y = y + 44;
    // Out towards the middle, so the way down ends at a flipper.
    ball.vx = (TABLE.centre - x) * 0.35;
    ball.vy = 240;
    c.climb.bus.emit({ type: 'kickout', x, y });
    return;
  }
  if (c.world.bodies.has(c.shutter)) return;
  for (const ball of c.world.balls) {
    if (ball.held || ball.ride || Math.hypot(ball.x - x, ball.y - y) > 17) continue;
    c.hold(ball, x, y);
    c.shrineHolds = { ball, left: 0.8 };
    c.ring(100);
    c.climb.glow(8);
    c.climb.visitShrine();
    return;
  }
}

function mouth(c: Chamber, ball: Ball): void {
  const [x, y] = c.shell.rail.path[0] as readonly [number, number, number];
  if (ball.vy > -160 || Math.abs(ball.x - x) > 18 || ball.y > y + 6 || ball.y < y - 30) return;
  ball.ride = { rail: c.track, s: Math.max(0, y - ball.y), v: Math.min(1100, Math.hypot(ball.vx, ball.vy)) };
  c.ring(150);
  c.climb.glow(7);
  c.shard(x, y, 4, 0.9);
  c.climb.bus.emit({ type: 'rail', ball });
}

function spinners(c: Chamber, ball: Ball): void {
  c.shell.spinners.forEach((s, index) => {
    const before = ball.y - ball.vy * TICK;
    if (Math.abs(ball.x - s.x) > s.width / 2 || before < s.y === ball.y < s.y) return;
    c.ring(60);
    c.climb.glow(4);
    c.shard(ball.x, ball.y, 2, 0.6);
    c.climb.bus.emit({ type: 'spinner', index, speed: Math.abs(ball.vy) });
  });
}

function sideLane(c: Chamber, ball: Ball): void {
  if (c.boots <= 0 || ball.y < 930 || ball.y > 1000 || ball.vy < 0) return;
  if (ball.x > 61 && ball.x < 535) return;
  if (ball.x > TABLE.right) return;
  c.boots--;
  ball.vy = -1250;
  ball.vx = 0;
  c.climb.bus.emit({ type: 'kickback', x: ball.x, y: ball.y });
}

function drain(c: Chamber, ball: Ball): void {
  c.world.balls = c.world.balls.filter((b) => b !== ball);
  c.minds.delete(ball.id);
  const others = c.world.balls.some((b) => b !== c.waiting);
  if (others) return;
  const saved = c.safe > 0 || c.phase !== 'play';
  c.climb.bus.emit({ type: 'drain', saved });
  if (!saved) {
    c.combo = 0;
    c.comboLeft = 0;
    c.climb.wound(2);
  }
  if (!c.waiting) c.newBallWaiting(saved);
}

function enters(c: Chamber, ball: Ball): boolean {
  if (c.phase !== 'quiet' || ball.y > TABLE.top + ball.r + 7 || (ball.vy > -60 && c.quiet < 9)) return false;
  const gate = c.gates.find((g) => Math.abs(ball.x - g.x) < GATE_WIDTH / 2 - 4);
  if (!gate) return false;
  c.phase = 'leaving';
  c.hold(ball, gate.x, gate.y - 4);
  c.climb.enter(gate);
  return true;
}

/** Nobody should have to hunt for a door: after a while the draught carries the ball there. */
function updraught(c: Chamber): (ball: Ball) => readonly [number, number] {
  const strength = Math.min(2100, 260 + (c.quiet - 9) * 190);
  return (ball) => {
    if (ball.x > LANE) return [0, 0];
    let near = c.gates[0];
    for (const gate of c.gates) if (near && Math.abs(gate.x - ball.x) < Math.abs(near.x - ball.x)) near = gate;
    if (!near) return [0, 0];
    return [(near.x - ball.x) * Math.min(9, strength / 160) - ball.vx * 1.6, -strength - ball.vy * 0.4];
  };
}
