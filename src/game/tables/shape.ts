import type { Point } from '../../core/vec.ts';

/**
 * The table lies on a slope: x to the right, y towards the player, z up from the wood.
 * Every table has the same head, the same bats and the same lane; what lies between may be wider or taller.
 */
export interface Size {
  /** How much wider and taller than the smallest table. */
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly left: number;
  readonly right: number;
  readonly centre: number;
  /** The lane of the plunger: its wall, its inner edge, its middle, and where a ball waits. */
  readonly wall: number;
  readonly lane: number;
  readonly launch: Point;
  /** Where foes strike from, where the bats meet a blow, where a wall of light stands, and the end. */
  readonly hearth: number;
  readonly line: number;
  readonly bar: number;
  readonly drain: number;
  /** The seal in the floor. */
  readonly seal: Point;
  readonly gates: readonly Point[];
}

/** Rubber and rails run down to the bats at this slope, however wide the table. */
export const SLOPE = 60 / 117;

export function sized(dx = 0, dy = 0): Size {
  const centre = 298 + dx / 2;
  return {
    dx,
    dy,
    width: 640 + dx,
    height: 1180 + dy,
    top: 80,
    left: 24,
    right: 572 + dx,
    centre,
    wall: 578 + dx,
    lane: 584 + dx,
    launch: [600 + dx, 1096 + dy],
    hearth: 800 + dy,
    line: 1004 + dy,
    bar: 1092 + dy,
    drain: 1150 + dy,
    seal: [centre, 608 + dy * 0.62],
    gates: [
      [centre - 108, 80],
      [centre, 80],
      [centre + 108, 80],
    ],
  };
}

export const BALL_RADIUS = 14;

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

export type PlaceId = 'moss' | 'library' | 'garden' | 'forge' | 'frost';

export interface Shell {
  readonly id: string;
  readonly place: PlaceId;
  readonly size: Size;
  /** What stands on this table whatever else is laid out. */
  readonly extras: readonly Prop[];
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
