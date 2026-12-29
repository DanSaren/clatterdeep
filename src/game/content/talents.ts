/** What the hearth remembers between climbs. Bought with embers. */
export type TalentId = 'vigour' | 'edge' | 'purse' | 'grace' | 'favour' | 'wick' | 'haggle' | 'steady' | 'omen' | 'second';

export interface Talent {
  readonly id: TalentId;
  readonly name: string;
  readonly costs: readonly number[];
  readonly text: (rank: number) => string;
  /** Ranks bought in the row above before this one opens. */
  readonly row: number;
  /** Picture borrowed from the relics and blessings. */
  readonly icon: string;
}

export const TALENTS: readonly Talent[] = [
  {
    id: 'vigour',
    name: 'Stout Rivets',
    row: 0,
    costs: [12, 35, 90],
    text: (n) => `Begin with ${n === 1 ? 'half a heart' : `${n} half hearts`} more.`,
    icon: 'relic-tinheart',
  },
  { id: 'edge', name: 'Honed Rim', row: 0, costs: [10, 25, 50, 90, 140], text: (n) => `+${n * 5}% damage.`, icon: 'relic-whetstone' },
  { id: 'purse', name: 'Spare Change', row: 0, costs: [8, 20, 45], text: (n) => `Begin with ${n * 25} gold.`, icon: 'relic-luckycoin' },
  {
    id: 'grace',
    name: 'Soft Landing',
    row: 1,
    costs: [15, 40, 80],
    text: (n) => `A fresh ball is safe for ${n * 1.5} seconds longer.`,
    icon: 'relic-feather',
  },
  {
    id: 'wick',
    name: 'Long Wick',
    row: 1,
    costs: [15, 40, 80],
    text: (n) => `Begin every chamber with the lantern at least ${n * 20}% full.`,
    icon: 'relic-oil',
  },
  {
    id: 'steady',
    name: 'Steady Hands',
    row: 1,
    costs: [20, 50],
    text: (n) => `Nudging tilts the table ${n * 20}% less.`,
    icon: 'ram-nudge',
  },
  {
    id: 'favour',
    name: 'Old Friends',
    row: 2,
    costs: [30, 70, 130],
    text: (n) => `Blessings are ${n * 12}% more likely to be rare.`,
    icon: 'owl-gift',
  },
  {
    id: 'haggle',
    name: 'Magpie’s Cousin',
    row: 2,
    costs: [25, 60],
    text: (n) => `Everything costs ${n * 12}% less gold.`,
    icon: 'relic-lodestone',
  },
  {
    id: 'omen',
    name: 'Second Look',
    row: 3,
    costs: [60, 120],
    text: (n) => `Turn down an offer ${n === 1 ? 'once' : 'twice'} each climb and see another.`,
    icon: 'relic-mirror',
  },
  {
    id: 'second',
    name: 'Not Yet',
    row: 3,
    costs: [200],
    text: () => 'Once each climb, rise from your last fall with one heart.',
    icon: 'relic-quill',
  },
];

/** Ranks needed in total before a row opens. */
export const ROW_NEEDS = [0, 3, 7, 12] as const;
