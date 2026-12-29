import { arc, type Point } from '../../core/vec.ts';
import { type FlipperSpec, type Size, SLOPE, type Wall } from './shape.ts';

/** The other side of the table. */
export const mirror = (size: Size, points: readonly Point[]): Point[] => points.map(([x, y]) => [size.centre * 2 - x, y] as const);

const LANE_TOP = 232;

/** How far down the parts before the bats begin: a wider table needs a longer way at the same slope. */
export const low = (size: Size): number => size.dy - (size.dx / 2) * SLOPE;

/** The outer line of the playing field, with whatever juts out on the left. */
export function bounds(size: Size, leftBulge: readonly Point[], corner = 130): Point[] {
  const { top, left, right: inner, centre, lane, dy } = size;
  const right = lane + 32;
  return [
    [left, top + corner],
    ...arc(left + corner, top + corner, corner, 180, 270),
    ...arc(right - corner, top + corner, corner, 270, 360),
    [right, 1120 + dy],
    [lane, 1120 + dy],
    [lane, 1010 + dy],
    [inner, 1000 + low(size)],
    [centre + 110, 1122 + dy],
    [centre + 110, 1176 + dy],
    [centre - 110, 1176 + dy],
    [centre - 110, 1122 + dy],
    [left, 1000 + low(size)],
    ...[...leftBulge].reverse(),
  ];
}

/** Slingshots, inlanes, outlanes and the launch lane are the same everywhere: hands learn them once. */
export function lowerThird(size: Size): Wall[] {
  const { centre, wall, dx, dy } = size;
  const down = low(size);
  // Its end lies flush with the hinge of the bat: over a step of a few units a slow ball would stop.
  const divider: Point[] = [
    [66, 852 + down],
    [66, 949 + down],
    [centre - 115, 1009 + dy],
  ];
  const [sx, sy] = [dx / 4, dy - (dx / 4) * SLOPE];
  const sling: Point[] = [
    [116 + sx, 852 + sy],
    [116 + sx, 915 + sy],
    [166 + sx, 948 + sy],
  ];
  return [
    { kind: 'guide', points: divider, thick: 5, height: 20 },
    { kind: 'guide', points: mirror(size, divider), thick: 5, height: 20 },
    { kind: 'rubber', points: sling, thick: 8, height: 26, closed: true, kick: { edge: 2, side: -1 } },
    { kind: 'rubber', points: mirror(size, sling), thick: 8, height: 26, closed: true, kick: { edge: 2, side: 1 } },
    {
      kind: 'lane',
      points: [
        [wall, LANE_TOP],
        [wall, 1010 + dy],
      ],
      thick: 6,
      height: 24,
    },
    {
      kind: 'post',
      points: [
        [wall, LANE_TOP - 4],
        [wall + 42, LANE_TOP - 34],
      ],
      thick: 2,
      height: 14,
      oneWay: [-0.5, -0.86],
    },
  ];
}

export const flippers = (size: Size): FlipperSpec[] => [
  { side: -1, x: size.centre - 102, y: 1022 + size.dy, length: 82, rest: 27, up: -30 },
  { side: 1, x: size.centre + 102, y: 1022 + size.dy, length: 82, rest: 27, up: -30 },
];

/** A short bat halfway up. */
export const midFlipper = (side: -1 | 1, x: number, y: number): FlipperSpec => ({ side, x, y, length: 58, rest: 32, up: -24 });

/** A stone hood, open towards the player. */
export const hood = (role: 'shrine' | 'mouth', x: number, y: number, half = 30, depth = 46): Wall => ({
  kind: 'stone',
  role,
  points: [[x - half, y + depth], ...arc(x, y, half, 180, 360, 20), [x + half, y + depth]],
  thick: 8,
  height: 34,
});

/** A free piece of masonry. */
export const stone = (points: Point[], thick = 7, height = 34): Wall => ({ kind: 'stone', points, thick, height });
