import type { Layout, Prop, PropKind } from '../tables/shape.ts';
import type { ShellId } from '../tables/shells.ts';
import type { FoeId } from './foes.ts';

export interface Place {
  readonly id: ShellId;
  readonly name: string;
  readonly line: string;
  /** In order of appearance: later ones wait for later chambers. */
  readonly foes: readonly FoeId[];
  readonly guardian: FoeId;
}

export const PLACES: readonly Place[] = [
  {
    id: 'moss',
    name: 'The Mosshollow',
    line: 'Roots above, water below, and something in between.',
    foes: ['burrkin', 'glimmoth', 'shellback', 'puffcap'],
    guardian: 'gnarl',
  },
  {
    id: 'forge',
    name: 'The Sleepless Forge',
    line: 'The dwarves left. The fires did not.',
    foes: ['cinderling', 'keggit', 'gobsmith', 'wheezer'],
    guardian: 'maw',
  },
  {
    id: 'frost',
    name: 'The Bell Summit',
    line: 'It has been the same night up here for years.',
    foes: ['rimeling', 'sleetwing', 'barrowman', 'candlewidow'],
    guardian: 'belleater',
  },
];

/** Chambers in a place, the guardian's included. */
export const CHAMBERS = 5;

const at = (kind: PropKind, ...points: (readonly [number, number])[]): Prop[] => points.map(([x, y]) => ({ kind, x, y }));

/** Every layout fits every table, and every layout may be turned left for right. */
export const LAYOUTS: readonly Layout[] = [
  {
    name: 'ring',
    props: [
      ...at('bumper', [298, 420], [234, 504], [362, 504]),
      ...at('rune', [126, 650], [150, 620], [174, 590]),
      ...at('chest', [430, 706]),
    ],
  },
  {
    name: 'braziers',
    props: [...at('torch', [176, 520], [420, 520], [176, 726], [420, 726]), ...at('bumper', [240, 436], [356, 436], [298, 640])],
  },
  {
    name: 'terrace',
    props: [
      ...at('bumper', [226, 470], [298, 530], [370, 470]),
      ...at('rune', [404, 664], [426, 634], [446, 602]),
      ...at('crack', [130, 600]),
    ],
  },
  {
    name: 'hoard',
    props: [...at('chest', [150, 700], [446, 700]), ...at('bumper', [240, 440], [356, 440], [298, 530]), ...at('crack', [298, 650])],
  },
  { name: 'crossing', props: [...at('bumper', [170, 560], [424, 540], [298, 670]), ...at('torch', [238, 410], [358, 410], [298, 480])] },
  {
    name: 'garden',
    props: [
      ...at('bumper', [240, 410], [356, 410], [298, 540]),
      ...at('rune', [214, 640], [298, 690], [382, 640]),
      ...at('chest', [140, 560]),
    ],
  },
];

export const LAIR: Layout = {
  name: 'lair',
  props: [...at('bumper', [150, 540], [446, 540]), ...at('rune', [226, 664], [298, 690], [370, 664])],
};

export const flip = (layout: Layout): Layout => ({ name: layout.name, props: layout.props.map((p) => ({ ...p, x: 596 - p.x })) });
