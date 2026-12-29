import { BOONS, type BoonId, type Held } from './content/boons.ts';
import type { Hero } from './content/heroes.ts';
import { RARITY_POWER } from './content/rarity.ts';
import type { RelicId } from './content/relics.ts';
import type { Profile } from './profile.ts';
import { BALL_RADIUS } from './tables/shape.ts';

/** Everything a hero is made of during one climb. */
export interface Pack {
  readonly hero: Hero;
  readonly talents: Profile['talents'];
  readonly relics: Map<RelicId, number>;
  readonly boons: Map<BoonId, Held>;
  /** Damage the Hungry Anvil has added so far. */
  fed: number;
}

export interface Stats {
  readonly might: number;
  readonly crit: number;
  readonly reach: number;
  readonly fill: number;
  readonly save: number;
  readonly slow: number;
  readonly gold: number;
  readonly comboTime: number;
  readonly comboMight: number;
  readonly ball: number;
  readonly flippers: number;
  readonly tilt: number;
  readonly price: number;
  readonly luck: number;
  /** More cards in every offer. */
  readonly choices: number;
}

/** Strength of a blessing: rarity, then half as much again for every level. */
export const strength = (held: Held, hero: Hero): number =>
  RARITY_POWER[held.rarity] * (1 + 0.5 * (held.level - 1)) * (hero.id === 'lampwright' ? 1.25 : 1);

/** Some things only come whole. */
const WHOLE: ReadonlySet<BoonId> = new Set(['toad-gift', 'toad-bounty']);

export function worth(id: BoonId, held: Held, hero: Hero): number {
  const value = BOONS[id].value * strength(held, hero);
  return WHOLE.has(id) ? Math.max(1, Math.floor(value)) : value;
}

export function boonValue(pack: Pack, id: BoonId): number {
  const held = pack.boons.get(id);
  return held ? worth(id, held, pack.hero) : 0;
}

export function derive(pack: Pack): Stats {
  const relic = (id: RelicId) => pack.relics.get(id) ?? 0;
  const talent = (id: keyof Profile['talents']) => pack.talents[id] ?? 0;
  const might =
    1 + relic('whetstone') * 0.18 + relic('giantring') * 0.3 + relic('thread') * 0.04 * pack.boons.size + talent('edge') * 0.05 + pack.fed;
  return {
    might: pack.hero.might * might,
    crit: Math.min(0.75, pack.hero.crit + relic('paw') * 0.1),
    reach: 62 * (1 + relic('lodestone') * 0.45),
    // Two more balls are worth waiting for.
    fill: (pack.hero.id === 'lampwright' ? 0.75 : 1) + relic('coil') * 0.25 + boonValue(pack, 'ram-bounty'),
    save: 7 + relic('feather') * 3 + talent('grace') * 1.5,
    // Slowness stacks ever more weakly, so that nothing ever stands still.
    slow: 0.88 ** relic('hourglass') * (1 - Math.min(0.5, boonValue(pack, 'owl-bounty'))),
    gold: 1 + relic('luckycoin') * 0.4,
    comboTime: 3.4 + relic('oil'),
    comboMight: relic('crown') * 0.02,
    ball: BALL_RADIUS * Math.min(1.14, 1 + relic('giantring') * 0.07),
    flippers: Math.min(1.24, 1 + relic('spring') * 0.08),
    tilt: 1 - talent('steady') * 0.2,
    price: 1 - talent('haggle') * 0.12,
    luck: talent('favour') * 0.12,
    choices: Math.min(1, relic('die')),
  };
}
