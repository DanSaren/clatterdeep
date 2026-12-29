export type FoeId =
  | 'burrkin'
  | 'shellback'
  | 'puffcap'
  | 'glimmoth'
  | 'cinderling'
  | 'gobsmith'
  | 'keggit'
  | 'wheezer'
  | 'rimeling'
  | 'barrowman'
  | 'sleetwing'
  | 'candlewidow'
  | 'gnarl'
  | 'maw'
  | 'belleater';

export interface FoeKind {
  readonly id: FoeId;
  readonly name: string;
  readonly hp: number;
  /** Units per second, downhill. */
  readonly speed: number;
  readonly radius: number;
  readonly sparks: number;
  readonly gold: number;
  /** Share of a wave's budget it takes up. */
  readonly cost: number;
  /** Blows that glance off before the body is hurt. */
  readonly guard?: number;
  /** Lobs something at a flipper this often, in seconds. */
  readonly spits?: number;
  /** Sways from side to side by this much while it comes. */
  readonly sways?: number;
  /** Goes off when it dies, or when it arrives. */
  readonly bursts?: boolean;
  /** Stands up once more unless struck while it lies there. */
  readonly rises?: boolean;
  /** Mends others this often, in seconds. */
  readonly mends?: number;
  readonly guardian?: Guardian;
  readonly lore: string;
}

export interface Guardian {
  readonly title: string;
  /** Seconds between heavy blows, and how long the warning lasts. */
  readonly every: number;
  readonly warning: number;
  /** Share of its life that must be struck off during the warning to stop the blow. */
  readonly stagger: number;
  readonly brood: FoeId;
  readonly broodSize: number;
  readonly spits: number;
  readonly blow: string;
}

const list: readonly FoeKind[] = [
  {
    id: 'burrkin',
    name: 'Burrkin',
    hp: 20,
    speed: 20,
    radius: 20,
    sparks: 2,
    gold: 3,
    cost: 1,
    lore: 'Fell from a tree that fell long ago. Still cross about it.',
  },
  {
    id: 'shellback',
    name: 'Shellback',
    hp: 32,
    speed: 14,
    radius: 25,
    sparks: 4,
    gold: 5,
    cost: 2,
    guard: 2,
    lore: 'Two good knocks open the shell.',
  },
  {
    id: 'puffcap',
    name: 'Puffcap',
    hp: 24,
    speed: 12,
    radius: 21,
    sparks: 3,
    gold: 4,
    cost: 2,
    spits: 6.5,
    lore: 'Its spores gum up a flipper. Roll them flat on the way down.',
  },
  {
    id: 'glimmoth',
    name: 'Glimmoth',
    hp: 13,
    speed: 26,
    radius: 19,
    sparks: 2,
    gold: 3,
    cost: 1,
    sways: 70,
    lore: 'Loves a lamp. Yours will do.',
  },
  {
    id: 'cinderling',
    name: 'Cinderling',
    hp: 24,
    speed: 23,
    radius: 20,
    sparks: 2,
    gold: 3,
    cost: 1,
    lore: 'A coal that refused to go out.',
  },
  {
    id: 'gobsmith',
    name: 'Gobsmith',
    hp: 36,
    speed: 16,
    radius: 24,
    sparks: 4,
    gold: 7,
    cost: 2,
    guard: 2,
    lore: 'The bucket was the best helmet in the shop.',
  },
  {
    id: 'keggit',
    name: 'Keggit',
    hp: 18,
    speed: 29,
    radius: 20,
    sparks: 3,
    gold: 4,
    cost: 1.5,
    bursts: true,
    lore: 'Break it among its friends, never on your doorstep.',
  },
  {
    id: 'wheezer',
    name: 'Wheezer',
    hp: 34,
    speed: 10,
    radius: 26,
    sparks: 4,
    gold: 5,
    cost: 2,
    spits: 5.5,
    lore: 'A kettle with opinions, all of them hot.',
  },
  { id: 'rimeling', name: 'Rimeling', hp: 26, speed: 22, radius: 21, sparks: 2, gold: 3, cost: 1, lore: 'Prickly. Melts for nobody.' },
  {
    id: 'barrowman',
    name: 'Barrowman',
    hp: 34,
    speed: 17,
    radius: 22,
    sparks: 5,
    gold: 6,
    cost: 2,
    guard: 1,
    rises: true,
    lore: 'Gets up once more. Strike him while he is down.',
  },
  {
    id: 'sleetwing',
    name: 'Sleetwing',
    hp: 18,
    speed: 30,
    radius: 21,
    sparks: 3,
    gold: 4,
    cost: 1.5,
    sways: 95,
    lore: 'Rides the draught between the peaks.',
  },
  {
    id: 'candlewidow',
    name: 'Candlewidow',
    hp: 30,
    speed: 11,
    radius: 20,
    sparks: 5,
    gold: 6,
    cost: 2.5,
    mends: 4,
    lore: 'Her light mends the others. Put it out first.',
  },
  {
    id: 'gnarl',
    name: 'Old Gnarl',
    hp: 520,
    speed: 0,
    radius: 50,
    sparks: 30,
    gold: 60,
    cost: 0,
    guardian: {
      title: 'who remembers the forest',
      every: 13,
      warning: 4,
      stagger: 0.09,
      brood: 'burrkin',
      broodSize: 3,
      spits: 0,
      blow: 'raises his fists',
    },
    lore: 'He was here before the mine, and the mine was rude.',
  },
  {
    id: 'maw',
    name: 'Mother Maw',
    hp: 1300,
    speed: 0,
    radius: 54,
    sparks: 40,
    gold: 80,
    cost: 0,
    guardian: {
      title: 'the furnace that learned hunger',
      every: 12,
      warning: 3.8,
      stagger: 0.085,
      brood: 'keggit',
      broodSize: 3,
      spits: 7,
      blow: 'opens her mouth',
    },
    lore: 'They fed her coal, then doors, then questions.',
  },
  {
    id: 'belleater',
    name: 'The Bell-Eater',
    hp: 2900,
    speed: 0,
    radius: 52,
    sparks: 0,
    gold: 100,
    cost: 0,
    guardian: {
      title: 'who swallowed the morning',
      every: 11,
      warning: 3.6,
      stagger: 0.08,
      brood: 'sleetwing',
      broodSize: 3,
      spits: 6,
      blow: 'draws a cold breath',
    },
    lore: 'No bell, no dawn. No dawn, no end to the night shift.',
  },
];

export const FOES = Object.fromEntries(list.map((f) => [f.id, f])) as Record<FoeId, FoeKind>;

/** Now and then one of them is something more. */
export type Affix = 'swift' | 'stout' | 'gilded' | 'warded';
export const AFFIXES: Record<Affix, { readonly name: string; readonly colour: string; readonly hp: number }> = {
  swift: { name: 'Swift', colour: '#7ce8ff', hp: 1.5 },
  stout: { name: 'Stout', colour: '#ff6a4c', hp: 3 },
  gilded: { name: 'Gilded', colour: '#ffd45a', hp: 1.8 },
  warded: { name: 'Warded', colour: '#c08cff', hp: 1.6 },
};
