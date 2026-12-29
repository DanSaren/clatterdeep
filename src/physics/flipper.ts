import type { FlipperSpec } from '../game/tables/shape.ts';

const RAISE = 3000;
const DROP = 900;
const TOP_SPEED = 23;
const BASE_RADIUS = 11;
const TIP_RADIUS = 7;

/** A bat on a pivot. Angles are measured so that raising is the same sum for both sides. */
export class Flipper {
  readonly spec: FlipperSpec;
  pressed = false;
  /** Lift from rest to raised, 0 to 1. */
  lift = 0;
  /** Turning speed in radians per second, in screen coordinates. */
  omega = 0;
  private speed = 0;
  private readonly sweep: number;

  constructor(spec: FlipperSpec) {
    this.spec = spec;
    this.sweep = ((spec.rest - spec.up) * Math.PI) / 180;
  }

  /** Direction from pivot to tip, in screen coordinates. */
  get angle(): number {
    const { rest, up, side } = this.spec;
    const a = ((rest + (up - rest) * this.lift) * Math.PI) / 180;
    return side === -1 ? a : Math.PI - a;
  }

  radiusAt(t: number): number {
    return BASE_RADIUS + (TIP_RADIUS - BASE_RADIUS) * t;
  }

  step(dt: number, power: number): void {
    const before = this.lift;
    this.speed += (this.pressed ? RAISE * power : -DROP) * dt;
    const top = TOP_SPEED * power;
    if (this.speed > top) this.speed = top;
    if (this.speed < -top * 0.6) this.speed = -top * 0.6;
    this.lift += (this.speed * dt) / this.sweep;
    if (this.lift >= 1 || this.lift <= 0) {
      this.lift = this.lift >= 1 ? 1 : 0;
      this.speed = 0;
    }
    const turned = ((this.lift - before) * this.sweep) / dt;
    this.omega = this.spec.side === -1 ? -turned : turned;
  }
}
