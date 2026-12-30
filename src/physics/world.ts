import type { Shell, Wall } from '../game/tables/shape.ts';
import { type Ball, roll, turn } from './ball.ts';
import { Flipper } from './flipper.ts';
import { nearest } from './geometry.ts';

export const STEP = 1 / 480;
export const GRAVITY = 820;
export const TOP_SPEED = 2000;
const CELL = 40;
/** Steps between two looks around, and how far a ball can come in that time, with room to spare. */
const SIGHT = 8;
const AFAR = (TOP_SPEED * 1.2 * SIGHT) / 480 + 8;

/** Anything round the ball can run into: bumpers, stones, creatures. */
export interface Body {
  x: number;
  y: number;
  r: number;
  /** Share of the speed that is given back. */
  bounce: number;
  /** Speed added by a touch: all of it to a slow ball, less to a quick one. */
  kick: number;
}

/** How a surface answers a ball. */
interface Feel {
  /** Share of the speed given back by a soft touch. */
  readonly give: number;
  /** How much of that is lost at 1000 units a second: rubber tires, steel does not. */
  readonly tires: number;
  /** Friction: turns sliding into spin, and spin into a new direction. */
  readonly grip: number;
}

/** What the rules want to know about. */
export interface Contacts {
  /** Whether a body is there for this ball at all, or lets it roll through. */
  solid(ball: Ball, body: Body): boolean;
  /** Says whether the ball bounces off (true) or ploughs through (false). */
  body(ball: Ball, body: Body, speed: number): boolean;
  wall(ball: Ball, wall: Wall | null, speed: number, kicked: boolean): void;
  /** `at` is the place along the bat, from the pivot (0) to the tip (1). */
  flipper(ball: Ball, flipper: Flipper, speed: number, at: number): void;
}

interface Segment {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly thick: number;
  readonly wall: Wall | null;
  readonly kicks: boolean;
  readonly feel: Feel;
}

const FEEL: Record<Wall['kind'] | 'rock', Feel> = {
  rock: { give: 0.5, tires: 0.18, grip: 0.1 },
  guide: { give: 0.28, tires: 0.12, grip: 0.04 },
  rubber: { give: 0.76, tires: 0.3, grip: 0.2 },
  stone: { give: 0.64, tires: 0.2, grip: 0.12 },
  post: { give: 0.4, tires: 0.1, grip: 0.05 },
  lane: { give: 0.36, tires: 0.1, grip: 0.02 },
};
/** The sides of a sling that do not kick guide a ball down to the bat. */
const FLANK: Feel = { give: 0.26, tires: 0.1, grip: 0.04 };
const BAT: Feel = { give: 0.5, tires: 0.17, grip: 0.3 };
const ROUND: Feel = { give: 1, tires: 0.12, grip: 0.16 };
/** How fast a ball leaves a sling: touched softly, and struck hard. */
const SLING = [330, 520] as const;
const HARD = 600;
/** A body takes this much of its kick from a ball that comes at full speed: whatever comes in, the way out feels alike. */
const FULL = 1500;
/** Spin wears off quickly, so that a ball goes where the eye expects it. */
const WEAR = 2.6;
/** No honest touch goes deeper than this in one step. Whatever does has grown up under the ball, and lets it out gently. */
const DEEP = 5;
const EASE = 1.1;
/** Below this a touch is dead, so that a ball can lie still; up to the second it wakes little by little. */
const DEAD = 40;
const AWAKE = 130;
/** A ball no wider than this fits the launch lane. */
const LANE_FIT = 15;
/** How high a ball floats on its way to the doors. */
const HOVER = 34;

/** Balls, flippers and walls. Knows nothing of hearts or gold. */
export class World {
  readonly flippers: Flipper[];
  readonly bodies = new Set<Body>();
  balls: Ball[] = [];
  gravity = GRAVITY;
  flipperPower = 1;
  /** Bumpers, slings and creatures kick harder while a combo runs. */
  spirit = 1;
  private readonly contacts: Contacts;
  private readonly columns: number;
  private readonly rows: number;
  private readonly cells: Segment[][];
  /** Beyond this lies the lane of the plunger. */
  private readonly wall: number;
  private readonly left: number;
  private readonly floor: number;
  private rest = 0;
  /** Bodies within reach of the ball that is being moved, and whose turn it is. */
  private readonly near: Body[] = [];

  constructor(shell: Shell, contacts: Contacts) {
    this.contacts = contacts;
    const { size } = shell;
    this.columns = Math.ceil(size.width / CELL) + 1;
    this.rows = Math.ceil(size.height / CELL) + 1;
    this.cells = Array.from({ length: this.columns * this.rows }, () => []);
    this.wall = size.wall;
    this.left = size.left;
    this.floor = size.drain;
    this.flippers = shell.flippers.map((spec) => new Flipper(spec));
    this.chain(shell.bounds, 0, true, null);
    for (const wall of shell.walls) this.chain(wall.points, wall.thick, wall.closed ?? false, wall);
  }

  private chain(points: Shell['bounds'], thick: number, closed: boolean, wall: Wall | null): void {
    const count = closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i++) {
      const [ax, ay] = points[i] as readonly [number, number];
      const [bx, by] = points[(i + 1) % points.length] as readonly [number, number];
      const kicks = wall?.kick?.edge === i;
      const feel = wall?.kick && !kicks ? FLANK : FEEL[wall?.kind ?? 'rock'];
      const segment: Segment = { ax, ay, bx, by, thick, wall, kicks, feel };
      const reach = thick + 30;
      for (let row = this.row(Math.min(ay, by) - reach); row <= this.row(Math.max(ay, by) + reach); row++)
        for (let column = this.column(Math.min(ax, bx) - reach); column <= this.column(Math.max(ax, bx) + reach); column++) {
          const cx = (column + 0.5) * CELL;
          const cy = (row + 0.5) * CELL;
          const t = nearest(cx, cy, ax, ay, bx, by);
          if (Math.hypot(cx - ax - (bx - ax) * t, cy - ay - (by - ay) * t) < reach + CELL * 0.71)
            (this.cells[row * this.columns + column] as Segment[]).push(segment);
        }
    }
  }

  private column(x: number): number {
    return Math.min(this.columns - 1, Math.max(0, Math.floor(x / CELL)));
  }

  private row(y: number): number {
    return Math.min(this.rows - 1, Math.max(0, Math.floor(y / CELL)));
  }

  /** Advances in small fixed steps, so the result does not depend on the frame rate. */
  advance(seconds: number): void {
    this.rest += seconds;
    while (this.rest >= STEP) {
      // A few steps at a time: so far a ball sees at once.
      const steps = Math.min(SIGHT, Math.floor(this.rest / STEP + 1e-6));
      this.look();
      for (let i = 0; i < steps; i++) this.step();
      this.rest = Math.max(0, this.rest - steps * STEP);
    }
  }

  /** Of all that stands on the table, only what a ball could reach before the next look is worth measuring at every step. */
  private look(): void {
    this.near.length = 0;
    for (const body of this.bodies)
      for (const ball of this.balls) {
        if (ball.held || ball.ride || ball.rising) continue;
        const reach = ball.r + body.r + AFAR;
        if (Math.abs(ball.x - body.x) > reach || Math.abs(ball.y - body.y) > reach) continue;
        this.near.push(body);
        break;
      }
  }

  private step(): void {
    const { flippers } = this;
    for (let i = 0; i < flippers.length; i++) (flippers[i] as Flipper).step(STEP, this.flipperPower);
    // Contacts may add or remove balls, so walk over the list as it was.
    const balls = this.balls;
    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i] as Ball;
      if (ball.held) continue;
      if (ball.rising) this.rise(ball);
      else if (ball.ride) this.follow(ball);
      else this.move(ball);
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) collideBalls(balls[i] as Ball, balls[j] as Ball);
  }

  private follow(ball: Ball): void {
    const ride = ball.ride as NonNullable<Ball['ride']>;
    ride.v = Math.max(420, ride.v - 140 * STEP);
    ride.s += ride.v * STEP;
    const at = ride.rail.place(ride.s);
    roll(ball, at.x - ball.x, at.y - ball.y);
    ball.x = at.x;
    ball.y = at.y;
    ball.z = at.z;
    if (ride.s < ride.rail.length) return;
    ball.ride = null;
    ball.z = 0;
    ball.vx = at.dx * ride.v * 0.5;
    ball.vy = at.dy * ride.v * 0.5;
    ball.twist = 0;
  }

  /** Over everything that stands on the table; only its outer edge still holds. */
  private rise(ball: Ball): void {
    ball.vx += ball.ax * STEP;
    ball.vy += ball.ay * STEP;
    const dx = ball.vx * STEP;
    const dy = ball.vy * STEP;
    ball.x += dx;
    ball.y += dy;
    ball.z += (HOVER - ball.z) * 5 * STEP;
    roll(ball, dx, dy);
    const low = this.left + ball.r;
    const high = this.wall + 36 - ball.r;
    if (ball.x < low || ball.x > high) {
      ball.x = ball.x < low ? low : high;
      ball.vx *= (ball.x === low) === ball.vx < 0 ? -0.5 : 1;
    }
    if (ball.y > this.floor) {
      ball.y = this.floor;
      if (ball.vy > 0) ball.vy *= -0.3;
    }
  }

  private move(ball: Ball): void {
    ball.vy += this.gravity * STEP;
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    const drag = 1 - 0.05 * STEP;
    const limit = speed > TOP_SPEED ? TOP_SPEED / speed : drag;
    ball.vx *= limit;
    ball.vy *= limit;
    const dx = ball.vx * STEP;
    const dy = ball.vy * STEP;
    ball.x += dx;
    ball.y += dy;
    roll(ball, dx, dy);
    if (ball.twist) {
      turn(ball, ball.twist * STEP);
      ball.twist *= 1 - WEAR * STEP;
    }
    this.hitWalls(ball);
    for (let i = 0; i < this.flippers.length; i++) this.hitFlipper(ball, this.flippers[i] as Flipper);
    for (let i = 0; i < this.near.length; i++) this.hitBody(ball, this.near[i] as Body);
  }

  private hitWalls(ball: Ball): void {
    const cell = this.cells[this.row(ball.y) * this.columns + this.column(ball.x)] as Segment[];
    for (const s of cell) {
      const t = nearest(ball.x, ball.y, s.ax, s.ay, s.bx, s.by);
      let nx = ball.x - s.ax - (s.bx - s.ax) * t;
      let ny = ball.y - s.ay - (s.by - s.ay) * t;
      const r = ball.x > this.wall ? Math.min(LANE_FIT, ball.r) : ball.r;
      const reach = r + s.thick;
      const gap = nx * nx + ny * ny;
      if (gap >= reach * reach || gap === 0) continue;
      const free = s.wall?.oneWay;
      if (free && (nx * free[0] + ny * free[1] < 0 || ball.vx * free[0] + ball.vy * free[1] > 0)) continue;
      const d = Math.sqrt(gap);
      nx /= d;
      ny /= d;
      ball.x += nx * (reach - d);
      ball.y += ny * (reach - d);
      const into = -(ball.vx * nx + ball.vy * ny);
      if (into <= 0) continue;
      const kicked = s.kicks && t > 0.05 && t < 0.95 && into > 45;
      const { feel } = s;
      bounce(ball, nx, ny, 0, 0, feel);
      if (kicked) {
        // Two slings face each other: each answer is weaker, or a ball would dance between them for ever.
        const kick = SLING[0] + (SLING[1] - SLING[0]) * Math.min(1, into / HARD);
        const more = Math.max(0, kick * this.spirit * 0.62 ** ball.slung++ - into * feel.give);
        ball.vx += nx * more;
        ball.vy += ny * more;
      }
      if (into > 40) this.contacts.wall(ball, s.wall, into, kicked);
    }
  }

  private hitFlipper(ball: Ball, flipper: Flipper): void {
    const { x, y, length } = flipper.spec;
    if (Math.abs(ball.x - x) > length + 30 || Math.abs(ball.y - y) > length + 30) return;
    const angle = flipper.angle;
    const tx = x + Math.cos(angle) * length;
    const ty = y + Math.sin(angle) * length;
    const t = nearest(ball.x, ball.y, x, y, tx, ty);
    const px = x + (tx - x) * t;
    const py = y + (ty - y) * t;
    let nx = ball.x - px;
    let ny = ball.y - py;
    const d = Math.sqrt(nx * nx + ny * ny);
    const reach = ball.r + flipper.radiusAt(t);
    if (d >= reach || d === 0) return;
    nx /= d;
    ny /= d;
    ball.x += nx * (reach - d);
    ball.y += ny * (reach - d);
    // The surface itself moves: speed of the touched point.
    const cx = px + nx * flipper.radiusAt(t) - x;
    const cy = py + ny * flipper.radiusAt(t) - y;
    const sx = -flipper.omega * cy;
    const sy = flipper.omega * cx;
    ball.slung = 0;
    ball.kicked = 0;
    const into = bounce(ball, nx, ny, sx, sy, BAT);
    if (into > 0 && (Math.abs(flipper.omega) > 2 || into > 120)) this.contacts.flipper(ball, flipper, into, t);
  }

  private hitBody(ball: Ball, body: Body): void {
    let nx = ball.x - body.x;
    let ny = ball.y - body.y;
    const reach = ball.r + body.r;
    const gap = nx * nx + ny * ny;
    // Somebody may have fallen since the last look.
    if (gap >= reach * reach || gap === 0 || !this.bodies.has(body)) return;
    const d = Math.sqrt(gap);
    nx /= d;
    ny /= d;
    const into = -(ball.vx * nx + ball.vy * ny);
    const solid = this.contacts.solid(ball, body);
    if (solid && reach - d > DEEP) {
      ball.x += nx * EASE;
      ball.y += ny * EASE;
      if (into > 0) {
        ball.vx += nx * into;
        ball.vy += ny * into;
      }
      return;
    }
    if (into > 0) {
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      if (!this.contacts.body(ball, body, Math.max(into, speed * 0.5)) || ball.held) return;
    } else if (!solid) return;
    ball.x = body.x + nx * reach;
    ball.y = body.y + ny * reach;
    if (into <= 0) return;
    ball.slung = 0;
    bounce(ball, nx, ny, 0, 0, ROUND, body.bounce);
    // The first kicks are true. Only a ball that is thrown to and fro for long is sent a little askew, and ever more softly.
    const long = ball.kicked++;
    const askew = Math.sin(ball.x * 12.9 + ball.y * 78.2) * Math.min(0.14, Math.max(0, long - 2) * 0.03);
    const kick = body.kick * this.spirit * (1 - 0.5 * Math.min(1, into / FULL)) * Math.max(0.4, 1 - 0.09 * long);
    ball.vx += (nx - ny * askew) * kick;
    ball.vy += (ny + nx * askew) * kick;
  }

  /** Keeps something that walks out of the walls. Returns true if it was pushed. */
  fit(thing: { x: number; y: number; r: number }): boolean {
    let pushed = false;
    for (const s of this.cells[this.row(thing.y) * this.columns + this.column(thing.x)] as Segment[]) {
      if (s.wall?.oneWay) continue;
      const t = nearest(thing.x, thing.y, s.ax, s.ay, s.bx, s.by);
      const nx = thing.x - s.ax - (s.bx - s.ax) * t;
      const ny = thing.y - s.ay - (s.by - s.ay) * t;
      const d = Math.hypot(nx, ny);
      const reach = thing.r + s.thick;
      if (d >= reach || d === 0) continue;
      thing.x += (nx / d) * (reach - d);
      thing.y += (ny / d) * (reach - d);
      pushed = true;
    }
    return pushed;
  }
}

/**
 * Throws a ball off a surface that may itself be moving, with friction and spin: a solid ball
 * takes two sevenths of the sliding, as far as the grip allows. Returns the speed of the impact.
 */
function bounce(ball: Ball, nx: number, ny: number, sx: number, sy: number, feel: Feel, share = 1): number {
  const rx = ball.vx - sx;
  const ry = ball.vy - sy;
  const into = -(rx * nx + ry * ny);
  if (into <= 0) return 0;
  const wake = into < DEAD ? 0 : Math.min(1, (into - DEAD) / (AWAKE - DEAD));
  const give = (wake * feel.give * share) / (1 + (feel.tires * into) / 1000);
  const push = into * (1 + give);
  const slide = ry * nx - rx * ny - ball.twist * ball.r;
  const most = feel.grip * push;
  const drag = Math.max(-most, Math.min(most, (-slide * 2) / 7));
  ball.vx += nx * push - ny * drag;
  ball.vy += ny * push + nx * drag;
  ball.twist -= (2.5 * drag) / ball.r;
  return into;
}

function collideBalls(a: Ball, b: Ball): void {
  if (a.held || b.held || a.ride || b.ride) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = a.r + b.r;
  const gap = dx * dx + dy * dy;
  if (gap >= reach * reach || gap === 0) return;
  const d = Math.sqrt(gap);
  const nx = dx / d;
  const ny = dy / d;
  const half = (reach - d) / 2;
  a.x -= nx * half;
  a.y -= ny * half;
  b.x += nx * half;
  b.y += ny * half;
  const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (into <= 0) return;
  a.vx -= nx * into * 0.95;
  a.vy -= ny * into * 0.95;
  b.vx += nx * into * 0.95;
  b.vy += ny * into * 0.95;
}
