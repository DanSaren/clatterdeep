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
  | 'inkling'
  | 'blot'
  | 'pagewing'
  | 'tomeling'
  | 'shushling'
  | 'thornling'
  | 'humblewick'
  | 'snapjaw'
  | 'lullabell'
  | 'gnarl'
  | 'maw'
  | 'belleater'
  | 'bookwyrm'
  | 'rosamund';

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
  /** Falls apart into two of these. */
  readonly splits?: FoeId;
  /** Opens and shuts like a book, this many seconds each way. Shut, nothing gets through. */
  readonly shuts?: number;
  /** While it is about, combos end sooner and the lantern leaks. */
  readonly hushes?: boolean;
  /** Stands its ground after a while, catches the ball and spits it back. */
  readonly grabs?: boolean;
  /** Sings two notes this often, in seconds: one for each flipper. */
  readonly sings?: number;
  /** Rests, then darts. */
  readonly darts?: boolean;
  readonly guardian?: Guardian;
  readonly lore: string;
}

export interface Guardian {
  readonly title: string;
  /** What it does in turn: one heavy blow, two at once upon the other, or a chant. */
  readonly turns: readonly ('blow' | 'double' | 'chant')[];
  /**
   * Its rhythms, the second one for when it is angry. A word is half a beat:
   * L and R for a side, B for both, a dot for silence.
   */
  readonly chants: readonly [string, string];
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
    id: 'inkling',
    name: 'Inkling',
    hp: 24,
    speed: 20,
    radius: 21,
    sparks: 2,
    gold: 2,
    cost: 1.2,
    splits: 'blot',
    lore: 'Spilt once, and has been in every sentence since.',
  },
  {
    id: 'blot',
    name: 'Blot',
    hp: 9,
    speed: 30,
    radius: 14,
    sparks: 1,
    gold: 1,
    cost: 0.4,
    lore: 'What is left when an Inkling changes its mind.',
  },
  {
    id: 'pagewing',
    name: 'Pagewing',
    hp: 18,
    speed: 25,
    radius: 20,
    sparks: 2,
    gold: 3,
    cost: 1.2,
    sways: 60,
    shuts: 2.2,
    lore: 'Hit it while it is open. Shut, it has nothing to say.',
  },
  {
    id: 'tomeling',
    name: 'Tomeling',
    hp: 46,
    speed: 12,
    radius: 25,
    sparks: 5,
    gold: 6,
    cost: 2.2,
    guard: 3,
    lore: 'Three clasps, eleven hundred pages, one opinion.',
  },
  {
    id: 'shushling',
    name: 'Shushling',
    hp: 26,
    speed: 14,
    radius: 21,
    sparks: 4,
    gold: 5,
    cost: 2,
    hushes: true,
    lore: 'Combos die young near her, and lanterns go dim. Quiet, please.',
  },
  {
    id: 'thornling',
    name: 'Thornling',
    hp: 25,
    speed: 23,
    radius: 20,
    sparks: 2,
    gold: 3,
    cost: 1,
    lore: 'A rosebud with a stick and a grudge.',
  },
  {
    id: 'humblewick',
    name: 'Humblewick',
    hp: 15,
    speed: 44,
    radius: 19,
    sparks: 2,
    gold: 3,
    cost: 1.2,
    darts: true,
    lore: 'Too fat to fly. It has not been told, and nobody wants to be the one.',
  },
  {
    id: 'snapjaw',
    name: 'Snapjaw',
    hp: 38,
    speed: 15,
    radius: 25,
    sparks: 4,
    gold: 6,
    cost: 2,
    grabs: true,
    lore: 'Catches whatever is round, chews on it, and thinks better of it.',
  },
  {
    id: 'lullabell',
    name: 'Lullabell',
    hp: 28,
    speed: 11,
    radius: 21,
    sparks: 5,
    gold: 6,
    cost: 2.4,
    sings: 7,
    lore: 'Two notes, left and right. Answer both, or doze off.',
  },
  {
    id: 'gnarl',
    name: 'Old Gnarl',
    hp: 1,
    speed: 0,
    radius: 50,
    sparks: 30,
    gold: 60,
    cost: 0,
    guardian: {
      title: 'who remembers the forest',
      turns: ['blow', 'chant'],
      chants: ['L . R . L . R .', 'L . R . L R L .'],
      every: 12,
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
    hp: 1.05,
    speed: 0,
    radius: 54,
    sparks: 40,
    gold: 80,
    cost: 0,
    guardian: {
      title: 'the furnace that learned hunger',
      turns: ['double', 'chant', 'blow'],
      chants: ['L . L . R . R . B .', 'L L . R R . L . R . B .'],
      every: 11,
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
    id: 'bookwyrm',
    name: 'The Bookwyrm',
    hp: 0.95,
    speed: 0,
    radius: 52,
    sparks: 40,
    gold: 80,
    cost: 0,
    guardian: {
      title: 'who has read the ending',
      turns: ['chant', 'blow', 'chant'],
      chants: ['L . R . L R L .', 'L R L . R L R .'],
      every: 10.5,
      warning: 3.8,
      stagger: 0.085,
      brood: 'inkling',
      broodSize: 2,
      spits: 0,
      blow: 'draws breath to read aloud',
    },
    lore: 'It was going to stop after this chapter. That was a hundred years ago.',
  },
  {
    id: 'rosamund',
    name: 'Rosamund',
    hp: 1,
    speed: 0,
    radius: 50,
    sparks: 40,
    gold: 80,
    cost: 0,
    guardian: {
      title: 'the rose who was promised a visit',
      turns: ['blow', 'chant', 'double'],
      // In three, as a waltz should be.
      chants: ['L . . R . . L . . R . .', 'L . R L . . R . L R . . B . .'],
      every: 11,
      warning: 3.8,
      stagger: 0.085,
      brood: 'thornling',
      broodSize: 3,
      spits: 7,
      blow: 'spreads her thorns',
    },
    lore: 'She set the table. She is still setting it.',
  },
  {
    id: 'belleater',
    name: 'The Bell-Eater',
    hp: 1.1,
    speed: 0,
    radius: 52,
    sparks: 0,
    gold: 100,
    cost: 0,
    guardian: {
      title: 'who swallowed the morning',
      turns: ['chant', 'blow', 'double'],
      chants: ['L . R L . R L . R . B .', 'L R L . R L R . L . R . B . B .'],
      every: 10,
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

/** Life of a guardian, by how far up its place lies in this climb. */
export const GUARDIAN_LIFE = [720, 2650, 7400, 16800] as const;

export const FOES = Object.fromEntries(list.map((f) => [f.id, f])) as Record<FoeId, FoeKind>;

/** Now and then one of them is something more. */
export type Affix = 'swift' | 'stout' | 'gilded' | 'warded';
export const AFFIXES: Record<Affix, { readonly name: string; readonly colour: string; readonly hp: number }> = {
  swift: { name: 'Swift', colour: '#7ce8ff', hp: 1.5 },
  stout: { name: 'Stout', colour: '#ff6a4c', hp: 3 },
  gilded: { name: 'Gilded', colour: '#ffd45a', hp: 1.8 },
  warded: { name: 'Warded', colour: '#c08cff', hp: 1.6 },
};
