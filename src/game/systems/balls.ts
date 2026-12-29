import type { Vec } from '../../core/vec.ts';
import type { Ball } from '../../physics/ball.ts';
import { GRAVITY } from '../../physics/world.ts';
import { type Chamber, TICK } from '../chamber.ts';
import type { Gate } from '../entities.ts';
import { GATE_WIDTH, type Size } from '../tables/shape.ts';
import { whirled } from './secrets.ts';

/** The spring is as strong as its table is tall: the gentlest pull still brings a ball over the top. */
export const launchSpeed = (size: Size, power: number): number => Math.sqrt((1330 + 370 * power) ** 2 + 2.3 * GRAVITY * size.dy);

export function launchBall(c: Chamber, power: number): void {
  const ball = c.waiting;
  if (!ball) return;
  ball.held = false;
  ball.vy = -launchSpeed(c.size, power);
  c.waiting = null;
  c.draw = 0;
  c.drawing = false;
  c.autoLaunch = 0;
  c.safe = Math.max(c.safe, c.climb.stats.save * (c.climb.toll >= 4 ? 0.5 : 1));
  c.fresh = 0;
  c.climb.bus.emit({ type: 'launch', power });
  if (!c.twinned && c.climb.relic('twin')) {
    c.twinned = true;
    for (let i = 0; i < c.climb.relic('twin'); i++) c.addBall(c.size.centre + i * 30, 130, 40 - i * 80, 60);
  }
}

/** Looks after every ball: the plunger, the shrine, the track, the gates and the fall. */
export function ballsTick(c: Chamber): void {
  if (c.waiting) {
    if (c.climb.launches && !c.drawing && c.autoLaunch <= 0) c.autoLaunch = 1.1;
    if (c.drawing) c.draw = Math.min(1, c.draw + TICK * 1.5);
    if (c.autoLaunch > 0) {
      if (!c.chant) c.autoLaunch -= TICK;
      if (c.autoLaunch <= 0) launchBall(c, 0.8);
    }
  }
  if (!c.chant) shrine(c);
  c.world.pull = c.phase === 'quiet' && c.quiet > 9 ? updraught(c) : null;
  if (c.phase === 'quiet' && c.quiet > CARRY) carry(c);
  for (const ball of [...c.world.balls]) {
    if (ball.held || ball.ride) continue;
    if (enters(c, ball)) return;
    lean(c, ball);
    rouse(c, ball);
    lane(c, ball);
    mouth(c, ball);
    spinners(c, ball);
    sideLane(c, ball);
    if (c.bulwark > 0 && ball.y > c.size.bar && Math.abs(ball.x - c.size.centre) < 128 && ball.vy > 0) {
      ball.y = c.size.bar;
      ball.vy = -1180;
      ball.vx += (c.size.centre - ball.x) * 0.8;
      c.shard(ball.x, c.size.bar - 12, 4, 1.1);
      c.climb.bus.emit({ type: 'bounce', x: ball.x });
    } else if (ball.y > c.size.drain) drain(c, ball);
  }
}

/** A ball that never left the launch lane goes back on the plunger. */
function lane(c: Chamber, ball: Ball): void {
  if (ball.x < c.size.lane || ball.y < c.size.launch[1] - 8 || ball.vy < -20 || c.waiting) return;
  ball.held = true;
  [ball.x, ball.y] = c.size.launch;
  ball.vx = 0;
  ball.vy = 0;
  c.waiting = ball;
  c.draw = 0;
}

/** A shot flies this long before gravity has it back. */
const FLIGHT = 1.1;

/**
 * The lamp in the ball leans towards what it is meant for: hardly at first, then more with every
 * shot in a row that met nothing. It bends the way, it never adds speed.
 */
function lean(c: Chamber, ball: Ball): void {
  const mind = c.mind(ball);
  mind.flown += TICK;
  if (mind.met || mind.flown > FLIGHT || ball.vy > -120) return;
  const way = Math.atan2(ball.vy, ball.vx);
  const reach = 0.3 + Math.min(4, c.dry) * 0.14;
  let least = reach;
  for (const goal of goals(c)) {
    if (goal.y > ball.y - 30) continue;
    const off = Math.atan2(goal.y - ball.y, goal.x - ball.x) - way;
    if (Math.abs(off) < Math.abs(least)) least = off;
  }
  if (least === reach) return;
  const most = (0.22 + Math.min(4, c.dry) * 0.5) * TICK;
  const angle = Math.max(-most, Math.min(most, least));
  const { vx, vy } = ball;
  ball.vx = vx * Math.cos(angle) - vy * Math.sin(angle);
  ball.vy = vx * Math.sin(angle) + vy * Math.cos(angle);
}

/** What a shot may be meant for: an open door, a waiting blessing, or whatever walks. */
function goals(c: Chamber): readonly Vec[] {
  if (c.phase === 'quiet') return c.gates;
  const foes: Vec[] = c.foes.filter((f) => !f.gone && f.state !== 'digs');
  if (!c.world.bodies.has(c.shutter)) foes.push({ x: c.shell.shrine[0], y: c.shell.shrine[1] });
  return foes;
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
    ball.vx = (c.size.centre - x) * 0.35;
    ball.vy = 240;
    c.climb.bus.emit({ type: 'kickout', x, y });
    return;
  }
  if (c.world.bodies.has(c.shutter)) return;
  for (const ball of c.world.balls) {
    if (ball.held || ball.ride || Math.hypot(ball.x - x, ball.y - y) > 17) continue;
    c.meet(ball);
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
  c.meet(ball);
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
    whirled(c, index, s.x, s.y);
    c.climb.bus.emit({ type: 'spinner', index, speed: Math.abs(ball.vy) });
  });
}

function sideLane(c: Chamber, ball: Ball): void {
  if (c.boots <= 0 || ball.y < c.size.hearth + 130 || ball.y > c.size.hearth + 200 || ball.vy < 0) return;
  if (ball.x > 61 && ball.x < c.size.right - 37) return;
  if (ball.x > c.size.right) return;
  c.boots--;
  ball.vy = -1250;
  ball.vx = 0;
  c.climb.bus.emit({ type: 'kickback', x: ball.x, y: ball.y });
}

function drain(c: Chamber, ball: Ball): void {
  c.world.balls = c.world.balls.filter((b) => b !== ball);
  if (!c.mind(ball).met) c.dry++;
  c.minds.delete(ball.id);
  const others = c.world.balls.some((b) => b !== c.waiting);
  if (others) return;
  const hauled = c.safe <= 0 && c.phase === 'play' && c.anchors > 0;
  if (hauled) c.anchors--;
  const saved = hauled || c.safe > 0 || c.phase !== 'play';
  c.climb.bus.emit({ type: 'drain', saved });
  if (!saved) {
    c.combo = 0;
    c.comboLeft = 0;
    c.climb.wound(2);
  }
  if (!c.waiting) c.newBallWaiting(saved);
}

function enters(c: Chamber, ball: Ball): boolean {
  if (c.phase !== 'quiet' || ball.y > c.size.top + ball.r + 7 || (ball.vy > -60 && c.quiet < 9)) return false;
  const gate = c.gates.find((g) => Math.abs(ball.x - g.x) < GATE_WIDTH / 2 - 4);
  if (!gate) return false;
  c.phase = 'leaving';
  c.hold(ball, gate.x, gate.y - 4);
  c.climb.enter(gate);
  return true;
}

/** Even a draught can press a ball against a stone. After this long the light simply takes it there. */
const CARRY = 13;
function carry(c: Chamber): void {
  const ball = c.world.balls.find((b) => b !== c.waiting && !b.ride);
  const gate = ball && nearGate(c, ball);
  if (!ball || !gate) return;
  const d = Math.hypot(gate.x - ball.x, gate.y - ball.y);
  c.hold(ball, ball.x, ball.y);
  if (d < 12) {
    c.phase = 'leaving';
    c.climb.enter(gate);
    return;
  }
  const way = Math.min(d, 620 * TICK);
  ball.x += ((gate.x - ball.x) / d) * way;
  ball.y += ((gate.y - ball.y) / d) * way;
}

function nearGate(c: Chamber, ball: Ball): Gate | undefined {
  let near = c.gates[0];
  for (const gate of c.gates) if (near && Math.abs(gate.x - ball.x) < Math.abs(near.x - ball.x)) near = gate;
  return near;
}

/** A ball that lies somewhere for no reason is shaken loose, as every good table does. */
function rouse(c: Chamber, ball: Ball): void {
  const mind = c.mind(ball);
  if (Math.hypot(ball.x - mind.x, ball.y - mind.y) > 8 || ball.x > c.size.lane || c.world.flippers.some((f) => f.pressed)) {
    mind.x = ball.x;
    mind.y = ball.y;
    mind.still = 0;
    return;
  }
  mind.still += TICK;
  if (mind.still < 1.6) return;
  mind.still = 0;
  ball.vx += (ball.x < c.size.centre ? 1 : -1) * 170;
  ball.vy -= 330;
  c.climb.bus.emit({ type: 'nudge', dx: 0, dy: -1 });
}

/** Nobody should have to hunt for a door: after a while the draught carries the ball there. */
function updraught(c: Chamber): (ball: Ball) => readonly [number, number] {
  const strength = Math.min(2100, 260 + (c.quiet - 9) * 190);
  return (ball) => {
    if (ball.x > c.size.lane) return [0, 0];
    const near = nearGate(c, ball);
    if (!near) return [0, 0];
    return [(near.x - ball.x) * Math.min(9, strength / 160) - ball.vx * 1.6, -strength - ball.vy * 0.4];
  };
}
