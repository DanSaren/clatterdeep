import { arc, type Point } from '../../core/vec.ts';
import { type FlipperSpec, TABLE, type Wall } from './shape.ts';

/** The other side of the table. */
export const mirror = (points: readonly Point[]): Point[] => points.map(([x, y]) => [TABLE.centre * 2 - x, y] as const);

const LANE_WALL = 578;
const LANE_TOP = 232;

/** The outer line of the playing field, with an outcrop on each side that keeps falling balls out of the outlanes. */
export function bounds(leftBulge: readonly Point[], corner = 130): Point[] {
  const { top, left } = TABLE;
  const right = 616;
  return [
    [left, top + corner],
    ...arc(left + corner, top + corner, corner, 180, 270),
    ...arc(right - corner, top + corner, corner, 270, 360),
    [right, 1120],
    [584, 1120],
    [584, 1010],
    [TABLE.right, 1000],
    [408, 1122],
    [408, 1176],
    [188, 1176],
    [188, 1122],
    [left, 1000],
    ...[...leftBulge].reverse(),
  ];
}

/** Slingshots, inlanes, outlanes and the launch lane are the same everywhere: hands learn them once. */
export function lowerThird(): Wall[] {
  // Its end lies flush with the hinge of the bat: over a step of a few units a slow ball would stop.
  const divider: Point[] = [
    [66, 852],
    [66, 949],
    [183, 1009],
  ];
  const sling: Point[] = [
    [116, 852],
    [116, 915],
    [166, 948],
  ];
  return [
    { kind: 'guide', points: divider, thick: 5, height: 20 },
    { kind: 'guide', points: mirror(divider), thick: 5, height: 20 },
    { kind: 'rubber', points: sling, thick: 8, height: 26, closed: true, kick: { edge: 2, side: -1 } },
    { kind: 'rubber', points: mirror(sling), thick: 8, height: 26, closed: true, kick: { edge: 2, side: 1 } },
    {
      kind: 'lane',
      points: [
        [LANE_WALL, LANE_TOP],
        [LANE_WALL, 1010],
      ],
      thick: 6,
      height: 24,
    },
    {
      kind: 'post',
      points: [
        [LANE_WALL, LANE_TOP - 4],
        [620, LANE_TOP - 34],
      ],
      thick: 2,
      height: 14,
      oneWay: [-0.5, -0.86],
    },
  ];
}

export const flippers = (): FlipperSpec[] => [
  { side: -1, x: 196, y: 1022, length: 82, rest: 27, up: -30 },
  { side: 1, x: 400, y: 1022, length: 82, rest: 27, up: -30 },
];

/** A stone hood, open towards the player. */
export const hood = (role: 'shrine' | 'mouth', x: number, y: number, half = 30, depth = 46): Wall => ({
  kind: 'stone',
  role,
  points: [[x - half, y + depth], ...arc(x, y, half, 180, 360, 20), [x + half, y + depth]],
  thick: 8,
  height: 34,
});

export const LAUNCH: Point = [600, 1096];
