import type { RailSpec } from '../game/tables/shape.ts';

/** Where a ball is on a raised track. */
export interface Ride {
  readonly rail: RailTrack;
  /** Distance travelled along it. */
  s: number;
  v: number;
}

export interface Ball {
  readonly id: number;
  x: number;
  y: number;
  /** Height above the wood; only rails lift a ball. */
  z: number;
  vx: number;
  vy: number;
  /** Turning about its own upright axis, in radians per second: what a glancing blow leaves behind. */
  twist: number;
  /** Slings in a row, with nothing else in between. */
  slung: number;
  /** Kicks in a row since a bat last had it: the table calms down by itself. */
  kicked: number;
  r: number;
  /** Held balls do not move: in a shrine, in a gate, or on the plunger. */
  held: boolean;
  ride: Ride | null;
  /** On its way up to the doors: weight pulls it along (ax, ay), and nothing stands in its way. */
  rising: boolean;
  ax: number;
  ay: number;
  /** The rolling surface as a rotation matrix, row by row. Only for looks. */
  readonly spin: Float32Array;
}

export function newBall(id: number, x: number, y: number, r: number): Ball {
  return {
    id,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    twist: 0,
    slung: 0,
    kicked: 0,
    r,
    held: false,
    ride: null,
    rising: false,
    ax: 0,
    ay: 0,
    spin: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
  };
}

/** Rolls the surface along with the way travelled. */
export function roll(ball: Ball, dx: number, dy: number): void {
  const way = Math.sqrt(dx * dx + dy * dy);
  if (way < 1e-4) return;
  const angle = way / ball.r;
  // The axis lies on the table, square to the direction of travel.
  const ax = -dy / way;
  const ay = dx / way;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  const m = ball.spin;
  for (let col = 0; col < 3; col++) {
    const a = m[col] as number;
    const b = m[3 + col] as number;
    const d = m[6 + col] as number;
    m[col] = (t * ax * ax + c) * a + t * ax * ay * b + s * ay * d;
    m[3 + col] = t * ax * ay * a + (t * ay * ay + c) * b - s * ax * d;
    m[6 + col] = -s * ay * a + s * ax * b + c * d;
  }
}

/** Turns the surface about the upright axis. */
export function turn(ball: Ball, angle: number): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const m = ball.spin;
  for (let col = 0; col < 3; col++) {
    const a = m[col] as number;
    const b = m[3 + col] as number;
    m[col] = c * a - s * b;
    m[3 + col] = s * a + c * b;
  }
}

/** A rail measured out, so that a ball can be placed at any distance along it. */
export class RailTrack {
  readonly length: number;
  private readonly path: RailSpec['path'];
  private readonly at: number[] = [0];

  constructor(spec: RailSpec) {
    this.path = smooth(spec.path);
    for (let i = 1; i < this.path.length; i++) {
      const [ax, ay] = this.path[i - 1] as readonly [number, number, number];
      const [bx, by] = this.path[i] as readonly [number, number, number];
      this.at.push((this.at[i - 1] as number) + Math.hypot(bx - ax, by - ay));
    }
    this.length = this.at[this.at.length - 1] as number;
  }

  place(s: number): { x: number; y: number; z: number; dx: number; dy: number } {
    let i = 1;
    while (i < this.path.length - 1 && (this.at[i] as number) < s) i++;
    const [ax, ay, az] = this.path[i - 1] as readonly [number, number, number];
    const [bx, by, bz] = this.path[i] as readonly [number, number, number];
    const span = (this.at[i] as number) - (this.at[i - 1] as number) || 1;
    const t = Math.min(1, Math.max(0, (s - (this.at[i - 1] as number)) / span));
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, z: az + (bz - az) * t, dx: (bx - ax) / span, dy: (by - ay) / span };
  }
}

/** Rounds the corners of a path (Catmull-Rom). The art uses the same points. */
export function smooth(path: RailSpec['path'], pieces = 6): [number, number, number][] {
  const out: [number, number, number][] = [];
  const at = (i: number) => path[Math.min(path.length - 1, Math.max(0, i))] as readonly [number, number, number];
  for (let i = 0; i < path.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces;
      const point = [0, 1, 2].map((d) => {
        const [a, b, c, e] = [p0[d], p1[d], p2[d], p3[d]] as [number, number, number, number];
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t);
      });
      out.push(point as [number, number, number]);
    }
  }
  out.push([...at(path.length - 1)]);
  return out;
}
