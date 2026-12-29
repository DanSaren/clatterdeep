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
  | 'anvil';

export interface Relic {
  readonly id: RelicId;
  readonly name: string;
  readonly rarity: Rarity;
  readonly text: string;
  readonly lore: string;
}

const list: readonly Relic[] = [
  { id: 'whetstone', name: 'Whetstone', rarity: 'common', text: '+12% damage.', lore: 'For rounding the edges off other people.' },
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
    text: 'The lantern fills 18% faster.',
    lore: 'Nobody knows where the other half went.',
  },
  {
    id: 'paw',
    name: 'Lucky Paw',
    rarity: 'common',
    text: '+7% chance of a critical blow.',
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
    text: '+45% damage to foes that are not yet hurt.',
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
    text: 'Blows have a 12% chance to loose a shard at another foe.',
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
    text: 'Foes have a 14% chance to go off when they fall.',
    lore: 'Property of the mine. Do not remove.',
  },
  { id: 'luckycoin', name: 'Lucky Coin', rarity: 'fine', text: '+30% gold.', lore: 'Two hearts, no tails.' },
  { id: 'hourglass', name: 'Slow Hourglass', rarity: 'fine', text: 'Foes walk 9% slower.', lore: 'The sand is in no hurry either.' },
  { id: 'fang', name: 'Leech Fang', rarity: 'rare', text: 'Every 14th foe that falls mends half a heart.', lore: 'Wash it first.' },
  {
    id: 'giantring',
    name: 'Giant’s Ring',
    rarity: 'rare',
    text: 'A larger, heavier ball: +22% damage.',
    lore: 'It fits a finger the size of you.',
  },
  {
    id: 'spring',
    name: 'Dwarven Spring',
    rarity: 'rare',
    text: 'Flippers snap harder. The next blow after them does 35% more.',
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
  { id: 'anvil', name: 'Hungry Anvil', rarity: 'legendary', text: 'Every 12 foes that fall add 4% damage, for good.', lore: 'Feed it.' },
];

export const RELICS = Object.fromEntries(list.map((r) => [r.id, r])) as Record<RelicId, Relic>;
export const RELIC_LIST = list;
