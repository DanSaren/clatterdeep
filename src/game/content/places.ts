import type { Layout, PlaceId, Prop, PropKind, Shell } from '../tables/shape.ts';
import type { TableId } from '../tables/shells.ts';
import type { FoeId } from './foes.ts';

export interface Place {
  readonly id: PlaceId;
  readonly name: string;
  readonly line: string;
  /** In order of appearance: later ones wait for later chambers. */
  readonly foes: readonly FoeId[];
  readonly guardian: FoeId;
  /** The table of its first chambers and of its guardian, and another one in between. */
  readonly tables: readonly [TableId, TableId];
  /** Seconds between two beats: its music, its chants and every drummer keep to it. */
  readonly beat: number;
}

export const PLACES: Record<PlaceId, Place> = {
  moss: {
    id: 'moss',
    name: 'The Mosshollow',
    line: 'Roots above, water below, and something in between.',
    foes: ['burrkin', 'glimmoth', 'shellback', 'puffcap'],
    guardian: 'gnarl',
    tables: ['moss', 'rootshaft'],
    beat: 0.45,
  },
  library: {
    id: 'library',
    name: 'The Sunken Library',
    line: 'Every book in it is overdue.',
    foes: ['inkling', 'pagewing', 'tomeling', 'shushling'],
    guardian: 'bookwyrm',
    tables: ['library', 'reading'],
    beat: 0.42,
  },
  garden: {
    id: 'garden',
    name: 'The Moonlit Garden',
    line: 'Nobody waters it. It drinks on its own.',
    foes: ['thornling', 'humblewick', 'snapjaw', 'lullabell'],
    guardian: 'rosamund',
    tables: ['garden', 'walk'],
    beat: 0.4,
  },
  forge: {
    id: 'forge',
    name: 'The Sleepless Forge',
    line: 'The dwarves left. The fires did not.',
    foes: ['cinderling', 'keggit', 'gobsmith', 'wheezer'],
    guardian: 'maw',
    tables: ['forge', 'casting'],
    beat: 0.37,
  },
  frost: {
    id: 'frost',
    name: 'The Bell Summit',
    line: 'It has been the same night up here for years.',
    foes: ['rimeling', 'sleetwing', 'barrowman', 'candlewidow'],
    guardian: 'belleater',
    tables: ['frost', 'stair'],
    beat: 0.53,
  },
};
export const PLACE_LIST: readonly Place[] = Object.values(PLACES);

/** Chambers in a place, the guardian's included, and places in a climb. */
export const CHAMBERS = 5;
export const LEGS = 4;
export const STAGES = LEGS * CHAMBERS;

/** Where the way leads on from here: up through the middle there is a choice, the ends are always the same. */
export function onward(route: readonly PlaceId[]): readonly PlaceId[] {
  if (route.length === LEGS - 1) return ['frost'];
  const open: PlaceId[] = route.length === 1 ? ['library', 'garden'] : ['forge', 'library', 'garden'];
  return open.filter((id) => !route.includes(id));
}

const at = (kind: PropKind, ...points: (readonly [number, number])[]): Prop[] => points.map(([x, y]) => ({ kind, x, y }));

/** Written for the smallest table. Every layout fits every table, and may be turned left for right. */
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
  {
    name: 'diamond',
    props: [
      ...at('bumper', [298, 430], [236, 520], [360, 520], [298, 610]),
      ...at('chest', [138, 690]),
      ...at('torch', [150, 540], [446, 540]),
    ],
  },
  {
    name: 'gauntlet',
    props: [
      ...at('bumper', [150, 470], [446, 470], [220, 590], [376, 590]),
      ...at('rune', [262, 440], [298, 420], [334, 440]),
      ...at('crack', [298, 700]),
    ],
  },
];

export const LAIR: Layout = {
  name: 'lair',
  props: [...at('bumper', [150, 540], [446, 540]), ...at('rune', [226, 664], [298, 690], [370, 664])],
};

export const flip = (layout: Layout): Layout => ({ name: layout.name, props: layout.props.map((p) => ({ ...p, x: 596 - p.x })) });

/** A layout set down on a table, together with what always stands there. */
export const laid = (layout: Layout, shell: Shell): Layout => ({
  name: layout.name,
  props: [...shell.extras, ...layout.props.map((p) => ({ ...p, x: p.x + shell.size.dx / 2, y: p.y + shell.size.dy * 0.9 }))],
});
