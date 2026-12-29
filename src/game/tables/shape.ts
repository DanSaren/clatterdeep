import type { Point } from '../../core/vec.ts';

/** The table lies on a slope: x to the right, y towards the player, z up from the wood. */
export const TABLE = { width: 640, height: 1180, top: 80, left: 24, right: 572, centre: 298 } as const;
export const BALL_RADIUS = 13;

export type WallKind = 'guide' | 'rubber' | 'stone' | 'post' | 'lane';

/** A chain of thick lines. What the ball touches is the line plus its thickness. */
export interface Wall {
  readonly kind: WallKind;
  readonly points: readonly Point[];
  readonly thick: number;
  readonly height: number;
  readonly closed?: boolean;
  /** Kicks the ball away, like the rubber of a slingshot. Names the edge that kicks. */
  readonly kick?: { readonly edge: number; readonly side: -1 | 1 };
  /** Hoods are more than walls: something happens inside. */
  readonly role?: 'shrine' | 'mouth';
  /** The way a ball may pass freely. */
  readonly oneWay?: Point;
}

export interface FlipperSpec {
  readonly side: -1 | 1;
  readonly x: number;
  readonly y: number;
  readonly length: number;
  /** Angles in degrees at rest and raised, zero pointing away from the pivot. */
  readonly rest: number;
  readonly up: number;
}

/** A raised track. The ball enters at the first point and leaves at the last. */
export interface RailSpec {
  readonly path: readonly (readonly [x: number, y: number, z: number])[];
}

export interface Shell {
  readonly id: string;
  /** Everything outside this line is mountain. */
  readonly bounds: readonly Point[];
  readonly walls: readonly Wall[];
  readonly flippers: readonly FlipperSpec[];
  readonly rail: RailSpec;
  readonly shrine: Point;
  readonly spinners: readonly { readonly x: number; readonly y: number; readonly width: number }[];
  /** Where creatures may dig themselves out of the ground. */
  readonly burrows: readonly Point[];
}

export const GATES: readonly Point[] = [
  [190, 80],
  [298, 80],
  [406, 80],
];
export const GATE_WIDTH = 60;

export type PropKind = 'bumper' | 'rune' | 'torch' | 'chest' | 'crack';

export interface Prop {
  readonly kind: PropKind;
  readonly x: number;
  readonly y: number;
}

/** What stands on a table in one chamber. */
export interface Layout {
  readonly name: string;
  readonly props: readonly Prop[];
}
