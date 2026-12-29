import type { Rng } from '../core/rng.ts';
import { BEAST_IDS, type BeastId, BOON_LIST, BOONS, type BoonId, type Held } from './content/boons.ts';
import { RARITIES, type Rarity } from './content/rarity.ts';
import { RELIC_LIST, type RelicId } from './content/relics.ts';
import type { Pack, Stats } from './stats.ts';

export type Choice =
  | { readonly kind: 'boon'; readonly boon: BoonId; readonly held: Held; readonly was: Held | null; readonly replaces: BoonId | null }
  | { readonly kind: 'relic'; readonly relic: RelicId; readonly price: number; sold?: boolean }
  | { readonly kind: 'heart'; readonly halves: number; readonly price: number; sold?: boolean };

export interface Offer {
  readonly source: 'shrine' | 'gate' | 'market' | 'guardian';
  readonly beast: BeastId | null;
  choices: Choice[];
}

const COMMONNESS: Record<Rarity, number> = { common: 60, fine: 28, rare: 12, epic: 4, legendary: 0 };

function rollRarity(rng: Rng, stats: Stats, stage: number): Rarity {
  const better = 1 + stats.luck * 2 + stage * 0.07;
  return rng.weighted(RARITIES, (r) => COMMONNESS[r] * (r === 'common' ? 1 : better));
}

const MAX_LEVEL = 5;

/** Three blessings. Whoever already helps you is a little more likely to offer again. */
export function offerBoons(rng: Rng, pack: Pack, stats: Stats, stage: number, beast: BeastId | null, count = 3 + stats.choices): Choice[] {
  const slots = new Map<string, BoonId>();
  for (const id of pack.boons.keys()) if (!['gift', 'bounty', 'pact'].includes(BOONS[id].slot)) slots.set(BOONS[id].slot, id);
  const friends = new Set([...pack.boons.keys()].flatMap((id) => BOONS[id].beasts));
  const open = BOON_LIST.filter((b) => {
    if (beast && !b.beasts.includes(beast)) return false;
    // A pact needs both beasts at your side.
    if (b.slot === 'pact') return !pack.boons.has(b.id) && b.beasts.every((x) => friends.has(x)) && pack.boons.size >= 4;
    if ((pack.boons.get(b.id)?.level ?? 0) >= MAX_LEVEL) return false;
    // Gifts make other blessings stronger: they come once there is one to strengthen.
    if (b.slot === 'gift' && b.id !== 'toad-gift') return friends.has(b.beasts[0] as BeastId);
    return true;
  });
  const out: Choice[] = [];
  const left = [...open];
  while (out.length < count && left.length) {
    const b = rng.weighted(left, (x) => {
      if (x.slot === 'pact') return 2.2;
      const mine = pack.boons.has(x.id);
      const taken = slots.get(x.slot);
      return (mine ? 1.8 : taken ? 0.35 : 1) * (x.beasts.some((y) => friends.has(y)) ? 1.3 : 1);
    });
    left.splice(left.indexOf(b), 1);
    const was = pack.boons.get(b.id) ?? null;
    const rarity = b.slot === 'pact' ? 'legendary' : rollRarity(rng, stats, stage);
    const better = was && RARITIES.indexOf(was.rarity) > RARITIES.indexOf(rarity) ? was.rarity : rarity;
    const other = slots.get(b.slot);
    out.push({
      kind: 'boon',
      boon: b.id,
      held: b.slot === 'pact' ? { rarity: 'common', level: 1 } : { rarity: better, level: (was?.level ?? 0) + 1 },
      was,
      replaces: other && other !== b.id ? other : null,
    });
  }
  return out;
}

const PRICE: Record<Rarity, number> = { common: 40, fine: 65, rare: 100, epic: 150, legendary: 220 };

/** `floor` is the least rarity that may come. */
export function pickRelic(rng: Rng, stats: Stats, stage: number, floor: Rarity = 'common', not: ReadonlySet<RelicId> = new Set()): RelicId {
  const least = RARITIES.indexOf(floor);
  const weights: Record<Rarity, number> = {
    common: 55,
    fine: 32,
    rare: 14 + stage * 0.6,
    epic: 4 + stage * 0.4,
    legendary: 1.2 + stage * 0.2,
  };
  const pool = RELIC_LIST.filter((r) => RARITIES.indexOf(r.rarity) >= least && !not.has(r.id));
  // Weigh rarities first, so that a rarity with many relics is not more likely for it.
  const count = (r: Rarity) => pool.filter((x) => x.rarity === r).length;
  return rng.weighted(pool, (r) => ((r.rarity === 'common' ? 1 : 1 + stats.luck) * weights[r.rarity]) / count(r.rarity)).id;
}

export function offerRelics(rng: Rng, stats: Stats, stage: number, floor: Rarity, count = 3 + stats.choices): Choice[] {
  const seen = new Set<RelicId>();
  return Array.from({ length: count }, () => {
    const relic = pickRelic(rng, stats, stage, floor, seen);
    seen.add(relic);
    return { kind: 'relic', relic, price: 0 };
  });
}

export function offerMarket(rng: Rng, stats: Stats, stage: number): Choice[] {
  const dear = (1 + stage * 0.05) * stats.price;
  const goods = offerRelics(rng, stats, stage + 2, 'common', 4).map((c): Choice => {
    if (c.kind !== 'relic') return c;
    const { rarity } = RELIC_LIST.find((r) => r.id === c.relic) as (typeof RELIC_LIST)[number];
    return { ...c, price: Math.round(PRICE[rarity] * dear) };
  });
  return [...goods, { kind: 'heart', halves: 2, price: Math.round(35 * dear) }];
}

export const randomBeast = (rng: Rng): BeastId => rng.pick(BEAST_IDS);
