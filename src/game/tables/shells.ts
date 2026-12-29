import { arc, type Point } from '../../core/vec.ts';
import { bounds, flippers, hood, lowerThird, mirror } from './common.ts';
import type { Shell, Wall } from './shape.ts';

const orbitLeft: Point[] = [[76, 392], ...arc(154, 210, 78, 180, 248)];

/** Rock that leads whatever falls along the left wall to the inlane, not past it. */
const OUTCROP: Record<'moss' | 'forge' | 'frost', Point[]> = {
  moss: [
    [24, 500],
    [54, 590],
    [60, 680],
    [60, 772],
    [24, 846],
  ],
  forge: [
    [24, 540],
    [48, 590],
    [60, 690],
    [60, 772],
    [24, 846],
  ],
  frost: [
    [24, 490],
    [56, 570],
    [52, 660],
    [60, 772],
    [24, 846],
  ],
};
/** The same on the right, where the wall of the launch lane stands. */
const ledge = (top: number, corner: number): Wall => ({
  kind: 'stone',
  points: [
    [572, top],
    [541, corner],
    [541, 772],
    [572, 843],
  ],
  thick: 5,
  height: 30,
});

/** A green cave: an orbit round the left, a mushroom-roofed shrine, a root track down the right. */
const moss: Shell = {
  id: 'moss',
  bounds: bounds(OUTCROP.moss),
  walls: [
    ...lowerThird(),
    { kind: 'stone', points: orbitLeft, thick: 7, height: 34 },
    hood('shrine', 172, 330),
    hood('mouth', 438, 322),
    ledge(560, 640),
  ],
  flippers: flippers(),
  rail: {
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
  },
  shrine: [172, 334],
  spinners: [{ x: 50, y: 330, width: 40 }],
  burrows: [
    [232, 170],
    [298, 150],
    [364, 170],
    [298, 230],
    [250, 290],
    [346, 290],
  ],
};

/** The dwarf city: the same ideas the other way round, and a third flipper high on the right. */
const forge: Shell = {
  id: 'forge',
  bounds: bounds(OUTCROP.forge),
  walls: [
    ...lowerThird(),
    {
      kind: 'stone',
      points: [
        [520, 396],
        [520, 250],
        [500, 214],
      ],
      thick: 7,
      height: 34,
    },
    hood('shrine', 424, 330),
    hood('mouth', 158, 322),
    {
      kind: 'stone',
      points: [
        [572, 470],
        [540, 530],
        [540, 560],
        [572, 640],
      ],
      thick: 5,
      height: 30,
    },
    ledge(662, 706),
  ],
  flippers: [...flippers(), { side: 1, x: 528, y: 590, length: 58, rest: 32, up: -24 }],
  rail: {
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
  },
  shrine: [424, 334],
  spinners: [{ x: 546, y: 330, width: 40 }],
  burrows: [
    [232, 170],
    [298, 150],
    [364, 170],
    [298, 230],
    [246, 290],
    [340, 290],
  ],
};

/** The summit: two orbits, wide and quick. */
const frost: Shell = {
  id: 'frost',
  bounds: bounds(OUTCROP.frost),
  walls: [
    ...lowerThird(),
    { kind: 'stone', points: orbitLeft, thick: 7, height: 34 },
    { kind: 'stone', points: [[520, 392], ...mirror(arc(154, 210, 78, 180, 226))], thick: 7, height: 34 },
    hood('shrine', 176, 384),
    hood('mouth', 420, 384),
    ledge(560, 640),
  ],
  flippers: flippers(),
  rail: {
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
  },
  shrine: [176, 388],
  spinners: [
    { x: 50, y: 330, width: 40 },
    { x: 546, y: 330, width: 40 },
  ],
  burrows: [
    [232, 170],
    [298, 150],
    [364, 170],
    [298, 230],
    [240, 300],
    [356, 300],
  ],
};

export const SHELLS = { moss, forge, frost } as const;
export type ShellId = keyof typeof SHELLS;
