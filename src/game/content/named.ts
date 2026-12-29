import type { PlaceId } from '../tables/shape.ts';
import type { FoeId } from './foes.ts';

/** Those the others tell stories about. Each breaks one rule of its own. */
export type NamedId = 'penny' | 'motherburr' | 'erratum' | 'prickle' | 'tick' | 'sexton' | 'glimmerqueen';

export interface Named {
  readonly id: NamedId;
  readonly name: string;
  readonly title: string;
  readonly body: FoeId;
  /** Where it lives; nowhere means anywhere. */
  readonly home: PlaceId | null;
  readonly hp: number;
  readonly pace: number;
  readonly size: number;
  /** Turns the colours of its body, in degrees, and lights it. */
  readonly hue: number;
  readonly colour: string;
  /** What to know before the first blow. */
  readonly rule: string;
  readonly lore: string;
}

const list: readonly Named[] = [
  {
    id: 'penny',
    name: 'Penny Pockets',
    title: 'who owes everybody',
    body: 'burrkin',
    home: null,
    hp: 5,
    pace: 1,
    size: 1.15,
    hue: 24,
    colour: '#ffd84a',
    rule: 'Runs from the ball and loses gold with every knock. Gone in 20 seconds.',
    lore: 'She has never stolen a thing. It simply follows her home.',
  },
  {
    id: 'motherburr',
    name: 'Old Mother Burr',
    title: 'and all her children',
    body: 'burrkin',
    home: 'moss',
    hp: 9,
    pace: 0.55,
    size: 1.6,
    hue: -30,
    colour: '#c8e860',
    rule: 'Every third knock shakes a burrkin out of her.',
    lore: 'She has counted them. There is always one more.',
  },
  {
    id: 'erratum',
    name: 'The Erratum',
    title: 'see page 404',
    body: 'inkling',
    home: 'library',
    hp: 7,
    pace: 0.8,
    size: 1.45,
    hue: 120,
    colour: '#ff70c8',
    rule: 'After every blow it is somewhere else.',
    lore: 'It was corrected in the second edition. It disagreed.',
  },
  {
    id: 'prickle',
    name: 'Sir Prickle',
    title: 'knight of the wrong rose',
    body: 'thornling',
    home: 'garden',
    hp: 9,
    pace: 0.6,
    size: 1.5,
    hue: 200,
    colour: '#8cf0a8',
    rule: 'Answers a blow with a blow. Raise your flipper on the side it comes from.',
    lore: 'He will not strike first. It would not be proper.',
  },
  {
    id: 'tick',
    name: 'Tick',
    title: 'who is nearly out of it',
    body: 'keggit',
    home: 'forge',
    hp: 8,
    pace: 0.5,
    size: 1.6,
    hue: 260,
    colour: '#ff5a3c',
    rule: 'Goes off after 18 seconds. Put it out before that.',
    lore: 'The clock was a gift. Nobody has asked from whom.',
  },
  {
    id: 'sexton',
    name: 'The Sexton',
    title: 'who buries nothing for long',
    body: 'barrowman',
    home: 'frost',
    hp: 9,
    pace: 0.5,
    size: 1.45,
    hue: 90,
    colour: '#9cffb0',
    rule: 'Whoever falls near him gets up again, once.',
    lore: 'He keeps a tidy yard and a very short list.',
  },
  {
    id: 'glimmerqueen',
    name: 'The Moth Queen',
    title: 'of somebody else’s lamp',
    body: 'glimmoth',
    home: null,
    hp: 7,
    pace: 0.7,
    size: 1.7,
    hue: 70,
    colour: '#e0b0ff',
    rule: 'Only a combo of 5 or more can touch her.',
    lore: 'She wants your light. She would settle for all of it.',
  },
];

export const NAMED = Object.fromEntries(list.map((n) => [n.id, n])) as Record<NamedId, Named>;
export const NAMED_LIST = list;
/** Seconds Penny stays, and seconds on the clock of Tick. */
export const PENNY_STAYS = 20;
export const FUSE = 18;
