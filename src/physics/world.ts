import type { Shell, Wall } from '../game/tables/shape.ts';
import { type Ball, roll, turn } from './ball.ts';
import { Flipper } from './flipper.ts';
import { nearest } from './geometry.ts';

export const STEP = 1 / 480;
export const GRAVITY = 820;
export const TOP_SPEED = 2300;
const CELL = 40;

/** Anything round the ball can run into: bumpers, stones, creatures. */
export interface Body {
  x: number;
  y: number;
  r: number;
  /** Share of the speed that is given back. */
  bounce: number;
  /** Speed added on every touch. */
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
}

const FEEL: Record<Wall['kind'] | 'rock', Feel> = {
  rock: { give: 0.56, tires: 0.18, grip: 0.12 },
  guide: { give: 0.4, tires: 0.12, grip: 0.04 },
  rubber: { give: 0.86, tires: 0.3, grip: 0.3 },
  stone: { give: 0.64, tires: 0.2, grip: 0.12 },
  post: { give: 0.4, tires: 0.1, grip: 0.05 },
  lane: { give: 0.36, tires: 0.1, grip: 0.02 },
};
const BAT: Feel = { give: 0.52, tires: 0.17, grip: 0.38 };
const ROUND: Feel = { give: 1, tires: 0.12, grip: 0.16 };
const SLING_KICK = 560;
/** Below this a touch is dead, so that a ball can lie still; up to the second it wakes little by little. */
const DEAD = 40;
const AWAKE = 130;
/** A ball no wider than this fits the launch lane. */
const LANE_FIT = 15;

/** Balls, flippers and walls. Knows nothing of hearts or gold. */
export class World {
  readonly flippers: Flipper[];
  readonly bodies = new Set<Body>();
  balls: Ball[] = [];
  gravity = GRAVITY;
  flipperPower = 1;
  /** Bumpers, slings and creatures kick harder while a combo runs. */
  spirit = 1;
  /** Pulls every free ball, for updraughts and open gates. */
  pull: ((ball: Ball) => readonly [number, number]) | null = null;
  private readonly contacts: Contacts;
  private readonly columns: number;
  private readonly rows: number;
  private readonly cells: Segment[][];
  /** Beyond this lies the lane of the plunger. */
  private readonly wall: number;
  private rest = 0;

  constructor(shell: Shell, contacts: Contacts) {
    this.contacts = contacts;
    const { size } = shell;
    this.columns = Math.ceil(size.width / CELL) + 1;
    this.rows = Math.ceil(size.height / CELL) + 1;
    this.cells = Array.from({ length: this.columns * this.rows }, () => []);
    this.wall = size.wall;
    this.flippers = shell.flippers.map((spec) => new Flipper(spec));
    this.chain(shell.bounds, 0, true, null);
    for (const wall of shell.walls) this.chain(wall.points, wall.thick, wall.closed ?? false, wall);
  }

  private chain(points: Shell['bounds'], thick: number, closed: boolean, wall: Wall | null): void {
    const count = closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i++) {
      const [ax, ay] = points[i] as readonly [number, number];
      const [bx, by] = points[(i + 1) % points.length] as readonly [number, number];
      const segment = { ax, ay, bx, by, thick, wall, kicks: wall?.kick?.edge === i };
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
      this.rest -= STEP;
      this.step();
    }
  }

  private step(): void {
    for (const flipper of this.flippers) flipper.step(STEP, this.flipperPower);
    // Contacts may add or remove balls, so walk over the list as it was.
    const balls = this.balls;
    for (let i = 0; i < balls.length; i++) {
      const ball = balls[i] as Ball;
      if (ball.held) continue;
      if (ball.ride) this.follow(ball);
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

  private move(ball: Ball): void {
    ball.vy += this.gravity * STEP;
    const pull = this.pull?.(ball);
    if (pull) {
      ball.vx += pull[0] * STEP;
      ball.vy += pull[1] * STEP;
    }
    const speed = Math.hypot(ball.vx, ball.vy);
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
      ball.twist *= 1 - 1.1 * STEP;
    }
    this.hitWalls(ball);
    for (const flipper of this.flippers) this.hitFlipper(ball, flipper);
    for (const body of this.bodies) this.hitBody(ball, body);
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
      const feel = FEEL[s.wall?.kind ?? 'rock'];
      bounce(ball, nx, ny, 0, 0, feel);
      if (kicked) {
        // Two slings face each other: each answer is weaker, or a ball would dance between them for ever.
        const more = Math.max(0, SLING_KICK * this.spirit * 0.62 ** ball.slung++ - into * feel.give);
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
    const d = Math.hypot(nx, ny);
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
    const into = bounce(ball, nx, ny, sx, sy, BAT);
    if (into > 0 && (Math.abs(flipper.omega) > 2 || into > 120)) this.contacts.flipper(ball, flipper, into, t);
  }

  private hitBody(ball: Ball, body: Body): void {
    let nx = ball.x - body.x;
    let ny = ball.y - body.y;
    const reach = ball.r + body.r;
    if (nx > reach || nx < -reach || ny > reach || ny < -reach) return;
    const d = Math.hypot(nx, ny);
    if (d >= reach || d === 0) return;
    nx /= d;
    ny /= d;
    const into = -(ball.vx * nx + ball.vy * ny);
    const bounces = into <= 0 || this.contacts.body(ball, body, Math.max(into, Math.hypot(ball.vx, ball.vy) * 0.5));
    if (!bounces || ball.held) return;
    ball.x = body.x + nx * reach;
    ball.y = body.y + ny * reach;
    if (into <= 0) return;
    ball.slung = 0;
    bounce(ball, nx, ny, 0, 0, ROUND, body.bounce);
    // The kick is never quite straight, so a ball cannot be caught between two of them.
    const askew = Math.sin(ball.x * 12.9 + ball.y * 78.2) * 0.12;
    const kick = body.kick * this.spirit;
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
