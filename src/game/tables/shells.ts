import { arc, type Point } from '../../core/vec.ts';
import { bounds, flippers, hood, low, lowerThird, midFlipper, mirror, stone } from './common.ts';
import {
  type FlipperSpec,
  type PlaceId,
  type Prop,
  type PropKind,
  type RailSpec,
  type Shell,
  type Size,
  sized,
  type Wall,
} from './shape.ts';

type Track = RailSpec['path'];

/** The curved wall that makes an orbit of the upper left corner. */
const orbit = (foot = 392): Point[] => [[76, foot], ...arc(154, 210, 78, 180, 248)];
const orbitRight = (size: Size, foot = 392): Wall => stone([[size.right - 52, foot], ...mirror(size, arc(154, 210, 78, 180, 226))]);

/** Rock that leads whatever falls along the left wall to the inlane, not past it. */
const outcrop = (size: Size, top: number, waist = 60): Point[] => {
  const down = low(size);
  return [
    [24, top],
    [waist - 6, top + 90],
    [60, Math.max(top + 180, 690 + down)],
    [60, 772 + down],
    [24, 846 + down],
  ];
};
/** The same on the right, where the wall of the launch lane stands. */
const ledge = (size: Size, top: number, corner: number): Wall => {
  const { right } = size;
  const down = low(size);
  return stone(
    [
      [right, top],
      [right - 31, corner],
      [right - 31, 766 + down],
      [right, 832 + down],
    ],
    5,
    30,
  );
};
/** The shoulder a short bat hangs on. */
const shoulderLeft = (y: number): Point[] => [
  [24, y - 120],
  [54, y - 60],
  [54, y - 28],
  [24, y + 50],
];
/** A track from its mouth over to the right wall and down to the inlane. */
const trackRight = (size: Size, x: number, y: number): Track => {
  const { right } = size;
  const end = 836 + low(size);
  const from = y + 88;
  const at = (t: number): number => from + (end - from) * t;
  const over = right - 52;
  return [
    [x, y + 30, 4],
    [x, y - 6, 16],
    [x + 6, y - 54, 40],
    [Math.min(x + 32, over - 60), y - 90, 50],
    [over - 14 - (over - x) * 0.18, y - 96, 52],
    [over + 14, y - 68, 50],
    [over + 20, y - 12, 48],
    [over + 12, at(0.12), 44],
    [over, at(0.36), 40],
    [over + 4, at(0.6), 34],
    [right - 56, at(0.84), 22],
    [right - 65, end, 6],
  ];
};
const trackLeft = (size: Size, x: number, y: number): Track =>
  trackRight(size, size.centre * 2 - x, y).map(([a, b, z], i) => [i === 11 ? 90 : size.centre * 2 - a, b, z] as const);

const burrows = (size: Size, low = 290): Point[] => {
  const { centre } = size;
  return [
    [centre - 66, 170],
    [centre, 150],
    [centre + 66, 170],
    [centre, 230],
    [centre - 50, low],
    [centre + 46, low],
  ];
};

const at = (kind: PropKind, ...points: Point[]): Prop[] => points.map(([x, y]) => ({ kind, x, y }));

interface Plan {
  readonly place: PlaceId;
  readonly size?: Size;
  /** What juts out of the left wall. */
  readonly left: (size: Size) => Point[];
  readonly walls: (size: Size) => Wall[];
  readonly shrine: Point;
  /** The mouth of the track, and the side it runs down. */
  readonly mouth: Point;
  readonly runs: 'left' | 'right';
  readonly bats?: (size: Size) => FlipperSpec[];
  readonly spinners: (size: Size) => Shell['spinners'];
  readonly extras?: (size: Size) => Prop[];
  /** Tracks drawn by hand before there was a rule for them. */
  readonly path?: Track;
  readonly burrows?: readonly Point[];
}

function table(id: string, plan: Plan): Shell {
  const size = plan.size ?? sized();
  const [sx, sy] = plan.shrine;
  const [mx, my] = plan.mouth;
  return {
    id,
    place: plan.place,
    size,
    bounds: bounds(size, plan.left(size)),
    walls: [...lowerThird(size), hood('shrine', sx, sy), hood('mouth', mx, my), ...plan.walls(size)],
    flippers: [...flippers(size), ...(plan.bats?.(size) ?? [])],
    rail: { path: plan.path ?? (plan.runs === 'left' ? trackLeft : trackRight)(size, mx, my) },
    shrine: [sx, sy + 4],
    spinners: plan.spinners(size),
    burrows: plan.burrows ?? burrows(size),
    extras: plan.extras?.(size) ?? [],
  };
}

const leftSpinner = [{ x: 50, y: 330, width: 40 }];
const rightSpinner = (size: Size) => [{ x: size.right - 26, y: 330, width: 40 }];

export const SHELLS = {
  /** A green cave: an orbit round the left, a mushroom-roofed shrine, a root track down the right. */
  moss: table('moss', {
    place: 'moss',
    left: () => [
      [24, 500],
      [54, 590],
      [60, 680],
      [60, 772],
      [24, 846],
    ],
    walls: (size) => [stone(orbit()), ledge(size, 560, 640)],
    shrine: [172, 330],
    mouth: [438, 322],
    runs: 'right',
    spinners: () => leftSpinner,
    path: [
      [438, 352, 4],
      [438, 316, 16],
      [444, 268, 40],
      [470, 232, 50],
      [506, 226, 52],
      [534, 254, 50],
      [540, 310, 48],
      [532, 420, 44],
      [520, 540, 40],
      [524, 660, 34],
      [516, 760, 22],
      [507, 836, 6],
    ],
  }),
  /** A shaft where the roots go down: tall, with a short bat halfway. */
  rootshaft: table('rootshaft', {
    place: 'moss',
    size: sized(0, 270),
    left: (size) => [...shoulderLeft(668), ...outcrop(size, 800)],
    walls: (size) => [
      stone(orbit()),
      ledge(size, 860, 930),
      stone([
        [452, 560],
        [500, 610],
        [500, 660],
      ]),
    ],
    shrine: [186, 330],
    mouth: [438, 322],
    runs: 'right',
    bats: () => [midFlipper(-1, 68, 668)],
    spinners: () => leftSpinner,
    extras: () => [...at('bumper', [250, 452], [362, 452], [306, 540]), ...at('crack', [180, 560])],
  }),
  /** Shelves up to the ceiling, and three aisles between them. */
  library: table('library', {
    place: 'library',
    size: sized(0, 150),
    left: (size) => outcrop(size, 560),
    walls: (size) => [
      orbitRight(size),
      ledge(size, 680, 760),
      stone([
        [242, 420],
        [242, 512],
      ]),
      stone([
        [354, 420],
        [354, 512],
      ]),
    ],
    shrine: [424, 322],
    mouth: [158, 322],
    runs: 'left',
    spinners: rightSpinner,
    extras: () => at('bumper', [134, 524], [462, 524]),
  }),
  /** The reading room: wide, with desks on both sides. */
  reading: table('reading', {
    place: 'library',
    size: sized(150),
    left: (size) => outcrop(size, 470),
    walls: (size) => [
      stone(orbit()),
      orbitRight(size),
      ledge(size, 520, 610),
      stone([
        [150, 470],
        [186, 500],
        [186, 560],
      ]),
      stone(
        mirror(size, [
          [150, 470],
          [186, 500],
          [186, 560],
        ]),
      ),
    ],
    shrine: [236, 330],
    mouth: [520, 326],
    runs: 'right',
    spinners: (size) => [...leftSpinner, ...rightSpinner(size)],
    extras: (size) => [...at('bumper', [118, 612], [size.right - 104, 604]), ...at('torch', [size.centre, 330])],
  }),
  /** A court of roses under the moon, wider than anything before it. */
  garden: table('garden', {
    place: 'garden',
    size: sized(170),
    left: (size) => outcrop(size, 520),
    walls: (size) => [
      stone(orbit()),
      orbitRight(size),
      ledge(size, 540, 620),
      // Low hedges, bent like arms.
      stone(arc(size.centre, 470, 250, 156, 190, 10)),
      stone(arc(size.centre, 470, 250, -10, 24, 10)),
    ],
    shrine: [383 - 140, 334],
    mouth: [383 + 140, 330],
    runs: 'right',
    spinners: (size) => [...leftSpinner, ...rightSpinner(size)],
    extras: (size) => at('bumper', [size.centre, 330], [112, 640], [size.right - 100, 650]),
  }),
  /** The long walk: hedges that send the ball from side to side. */
  walk: table('walk', {
    place: 'garden',
    size: sized(0, 250),
    left: (size) => outcrop(size, 760),
    walls: (size) => [
      stone(orbit()),
      ledge(size, 700, 780),
      stone([
        [150, 500],
        [214, 536],
        [222, 580],
      ]),
      stone([
        [440, 512],
        [392, 546],
        [384, 594],
      ]),
    ],
    shrine: [172, 330],
    mouth: [420, 330],
    runs: 'right',
    spinners: () => leftSpinner,
    extras: () => [...at('bumper', [298, 440], [130, 640], [476, 420])],
  }),
  /** The dwarf city: the same ideas the other way round, and a third flipper high on the right. */
  forge: table('forge', {
    place: 'forge',
    left: () => [
      [24, 540],
      [48, 590],
      [60, 690],
      [60, 772],
      [24, 846],
    ],
    walls: (size) => [
      stone([
        [520, 396],
        [520, 250],
        [500, 214],
      ]),
      stone(
        [
          [572, 470],
          [540, 530],
          [540, 560],
          [572, 640],
        ],
        5,
        30,
      ),
      ledge(size, 662, 706),
    ],
    shrine: [424, 330],
    mouth: [158, 322],
    runs: 'left',
    bats: () => [midFlipper(1, 528, 590)],
    spinners: rightSpinner,
    path: [
      [158, 352, 4],
      [158, 316, 16],
      [150, 262, 40],
      [118, 226, 50],
      [82, 232, 52],
      [60, 272, 50],
      [56, 340, 48],
      [64, 450, 44],
      [78, 560, 40],
      [74, 670, 34],
      [82, 770, 22],
      [90, 836, 6],
    ],
  }),
  /** Where they poured the bells: a wide floor, and a short bat on the left. */
  casting: table('casting', {
    place: 'forge',
    size: sized(160, 60),
    left: (size) => [...shoulderLeft(640), ...outcrop(size, 720)],
    walls: (size) => [stone(orbit()), orbitRight(size), ledge(size, 560, 640)],
    shrine: [378 - 128, 330],
    mouth: [378 + 128, 330],
    runs: 'right',
    bats: () => [midFlipper(-1, 68, 640)],
    spinners: (size) => [...leftSpinner, ...rightSpinner(size)],
    extras: (size) => at('bumper', [128, 520], [size.right - 104, 520], [size.centre, 330]),
  }),
  /** The summit: two orbits, wide and quick. */
  frost: table('frost', {
    place: 'frost',
    left: () => [
      [24, 490],
      [56, 570],
      [52, 660],
      [60, 772],
      [24, 846],
    ],
    walls: (size) => [stone(orbit()), orbitRight(size), ledge(size, 560, 640)],
    shrine: [176, 384],
    mouth: [420, 384],
    runs: 'right',
    spinners: (size) => [...leftSpinner, ...rightSpinner(size)],
    path: [
      [420, 414, 4],
      [420, 378, 16],
      [426, 326, 40],
      [450, 294, 50],
      [484, 292, 52],
      [508, 322, 50],
      [512, 400, 48],
      [508, 520, 42],
      [520, 640, 34],
      [516, 760, 22],
      [507, 836, 6],
    ],
    burrows: [
      [232, 170],
      [298, 150],
      [364, 170],
      [298, 230],
      [240, 300],
      [356, 300],
    ],
  }),
  /** The last stair to the bell: steps of ice, tall as the wind allows. */
  stair: table('stair', {
    place: 'frost',
    size: sized(70, 280),
    left: (size) => [...shoulderLeft(700), ...outcrop(size, 850)],
    walls: (size) => [
      stone(orbit()),
      orbitRight(size),
      ledge(size, 900, 950),
      stone([
        [size.centre - 40, 540],
        [size.centre, 516],
        [size.centre + 40, 540],
      ]),
    ],
    shrine: [190, 340],
    mouth: [462, 340],
    runs: 'right',
    bats: () => [midFlipper(-1, 68, 700)],
    spinners: (size) => [...leftSpinner, ...rightSpinner(size)],
    extras: (size) => at('bumper', [size.centre - 92, 610], [size.centre + 92, 610], [size.centre, 420]),
  }),
} as const satisfies Record<string, Shell>;
export type TableId = keyof typeof SHELLS;
