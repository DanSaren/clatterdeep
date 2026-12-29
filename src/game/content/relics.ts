import type { Rarity } from './rarity.ts';

export type RelicId =
  | 'whetstone'
  | 'feather'
  | 'lodestone'
  | 'coil'
  | 'tinheart'
  | 'paw'
  | 'oil'
  | 'tusk'
  | 'boot'
  | 'splinter'
  | 'echobell'
  | 'fang'
  | 'fuse'
  | 'luckycoin'
  | 'hourglass'
  | 'twin'
  | 'giantring'
  | 'quill'
  | 'spring'
  | 'mirror'
  | 'crown'
  | 'anvil'
  | 'glove'
  | 'candle'
  | 'pebble'
  | 'thread'
  | 'lens'
  | 'drum'
  | 'bottle'
  | 'nest'
  | 'anchor'
  | 'jar'
  | 'shears'
  | 'die'
  | 'bellows'
  | 'moon'
  | 'choir';

export interface Relic {
  readonly id: RelicId;
  readonly name: string;
  readonly rarity: Rarity;
  readonly text: string;
  readonly lore: string;
}

const list: readonly Relic[] = [
  { id: 'whetstone', name: 'Whetstone', rarity: 'common', text: '+18% damage.', lore: 'For rounding the edges off other people.' },
  {
    id: 'feather',
    name: 'Goose Feather',
    rarity: 'common',
    text: 'A fresh ball is safe from falling 3 seconds longer.',
    lore: 'Falls slower than iron. Good example to set.',
  },
  {
    id: 'lodestone',
    name: 'Lodestone',
    rarity: 'common',
    text: 'Sparks and gold come from 45% further away.',
    lore: 'It wants everything. So do you.',
  },
  {
    id: 'coil',
    name: 'Copper Coil',
    rarity: 'common',
    text: 'The lantern fills 25% faster.',
    lore: 'Nobody knows where the other half went.',
  },
  {
    id: 'paw',
    name: 'Lucky Paw',
    rarity: 'common',
    text: '+10% chance of a critical blow.',
    lore: 'Three rabbits somewhere are doing very well.',
  },
  {
    id: 'oil',
    name: 'Lamp Oil',
    rarity: 'common',
    text: 'Combos last a second longer, and count for more.',
    lore: 'Smells of long shifts.',
  },
  {
    id: 'tusk',
    name: 'Boar Tusk',
    rarity: 'common',
    text: '+60% damage to foes that are not yet hurt.',
    lore: 'Introduce yourself properly.',
  },
  {
    id: 'tinheart',
    name: 'Tin Heart',
    rarity: 'fine',
    text: 'One more heart, and it comes filled.',
    lore: 'Made by a tinker for someone who needed it.',
  },
  {
    id: 'boot',
    name: 'Kickback Boot',
    rarity: 'fine',
    text: 'Once in every chamber, a side lane kicks the ball back into play.',
    lore: 'Left foot only.',
  },
  {
    id: 'splinter',
    name: 'Rune Splinter',
    rarity: 'fine',
    text: 'Blows have an 18% chance to loose a shard at another foe.',
    lore: 'It still knows half a word.',
  },
  {
    id: 'echobell',
    name: 'Echo Bell',
    rarity: 'fine',
    text: 'Every tenth hit of a combo rings out over everything near the ball.',
    lore: 'You hear it a moment before it rings.',
  },
  {
    id: 'fuse',
    name: 'Old Fuse',
    rarity: 'fine',
    text: 'Foes have a 20% chance to go off when they fall.',
    lore: 'Property of the mine. Do not remove.',
  },
  { id: 'luckycoin', name: 'Lucky Coin', rarity: 'fine', text: '+40% gold.', lore: 'Two hearts, no tails.' },
  { id: 'hourglass', name: 'Slow Hourglass', rarity: 'fine', text: 'Foes walk 12% slower.', lore: 'The sand is in no hurry either.' },
  { id: 'fang', name: 'Leech Fang', rarity: 'rare', text: 'Every 14th foe that falls mends half a heart.', lore: 'Wash it first.' },
  {
    id: 'giantring',
    name: 'Giant’s Ring',
    rarity: 'rare',
    text: 'A larger, heavier ball: +30% damage.',
    lore: 'It fits a finger the size of you.',
  },
  {
    id: 'spring',
    name: 'Dwarven Spring',
    rarity: 'rare',
    text: 'Flippers snap harder. The next blow after them does 50% more.',
    lore: 'Tested on a volunteer. Once.',
  },
  {
    id: 'mirror',
    name: 'Moon Mirror',
    rarity: 'rare',
    text: 'Bumpers have a 35% chance to count twice.',
    lore: 'The other you is having a better day.',
  },
  {
    id: 'twin',
    name: 'Twin Marble',
    rarity: 'epic',
    text: 'A second ball joins the first launch of every chamber.',
    lore: 'They have never agreed on which came first.',
  },
  {
    id: 'quill',
    name: 'Phoenix Quill',
    rarity: 'epic',
    text: 'Once: when your last heart goes out, rise with three.',
    lore: 'Still warm. Do not write with it.',
  },
  {
    id: 'crown',
    name: 'Crown of the Deep',
    rarity: 'legendary',
    text: '+2% damage for every hit in the current combo.',
    lore: 'Heavy, and it hums.',
  },
  { id: 'anvil', name: 'Hungry Anvil', rarity: 'legendary', text: 'Every 12 foes that fall add 5% damage, for good.', lore: 'Feed it.' },
  {
    id: 'glove',
    name: 'Stoker’s Glove',
    rarity: 'common',
    text: 'The light your flippers throw does 50% more.',
    lore: 'The other one is still in the furnace.',
  },
  {
    id: 'candle',
    name: 'Stub of a Candle',
    rarity: 'common',
    text: 'Blows do 7% more for every empty half heart.',
    lore: 'Brightest at the end. They all say so.',
  },
  {
    id: 'pebble',
    name: 'Skipping Stone',
    rarity: 'common',
    text: 'The first 3 hits after a launch do double damage.',
    lore: 'Seven skips, once. There were no witnesses.',
  },
  {
    id: 'thread',
    name: 'Red Thread',
    rarity: 'common',
    text: '+4% damage for every blessing you hold.',
    lore: 'It ties things together. It does not say which.',
  },
  { id: 'lens', name: 'Burning Lens', rarity: 'fine', text: 'A clean shot throws one more light.', lore: 'Ants hate it.' },
  {
    id: 'drum',
    name: 'Toy Drum',
    rarity: 'fine',
    text: 'What you throw back does double, and rings the combo twice.',
    lore: 'Given to a child by an enemy of the family.',
  },
  {
    id: 'bottle',
    name: 'Skeleton Key',
    rarity: 'fine',
    text: 'Chests open for half the gold.',
    lore: 'Belonged to a skeleton. He was very good about it.',
  },
  {
    id: 'nest',
    name: 'Magpie’s Nest',
    rarity: 'fine',
    text: 'Blows do 1% more for every 8 gold you carry, up to 40%.',
    lore: 'Spend it or wear it.',
  },
  {
    id: 'anchor',
    name: 'Little Anchor',
    rarity: 'rare',
    text: 'Once in every chamber, a ball that falls comes back.',
    lore: 'For a very small ship, or a very large worry.',
  },
  {
    id: 'jar',
    name: 'Jar with a Moth',
    rarity: 'rare',
    text: 'Every 2 seconds a moth of light strikes the nearest foe for 70% damage.',
    lore: 'It thinks the ball is the moon. Do not tell it.',
  },
  {
    id: 'shears',
    name: 'Silver Shears',
    rarity: 'rare',
    text: 'Foes with less than a sixth of their life left fall at a touch.',
    lore: 'One cut, no comment.',
  },
  {
    id: 'die',
    name: 'Loaded Die',
    rarity: 'epic',
    text: 'Every offer shows one more choice.',
    lore: 'It only ever rolls what you deserve.',
  },
  {
    id: 'bellows',
    name: 'Bellows Heart',
    rarity: 'epic',
    text: 'Every time a combo rings, at 10, 20, 35 and on, the lantern fills by half.',
    lore: 'Breathes in when nobody looks.',
  },
  {
    id: 'moon',
    name: 'The Second Moon',
    rarity: 'legendary',
    text: 'Your flippers throw every light twice.',
    lore: 'There was always room for another.',
  },
  {
    id: 'choir',
    name: 'Choir of Small Bells',
    rarity: 'legendary',
    text: 'A combo never ends. It only halves.',
    lore: 'They have been holding that note since spring.',
  },
];

export const RELICS = Object.fromEntries(list.map((r) => [r.id, r])) as Record<RelicId, Relic>;
export const RELIC_LIST = list;
