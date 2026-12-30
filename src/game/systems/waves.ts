import type { Rng } from '../../core/rng.ts';
import { type Chamber, TICK } from '../chamber.ts';
import { AFFIXES, type Affix, FOES, type FoeId } from '../content/foes.ts';
import { NAMED, type NamedId } from '../content/named.ts';
import { CHAMBERS, type Place } from '../content/places.ts';
import { spawn } from './foes.ts';

/** Who is still to come in this chamber. */
export interface Waves {
  readonly guardian: FoeId | null;
  groups: { foe: FoeId; affix: Affix | null; named?: NamedId }[][];
  readonly total: number;
  nextIn: number;
  begun: boolean;
}

/** Seconds between two groups, fewer the higher up, and how many may be about before the next one waits. */
const every = (stage: number): number => 6.4 - stage * 0.1;
const crowd = (stage: number): number => 10 + Math.floor(stage / 5);

export function planWaves(rng: Rng, place: Place, stage: number, toll: number, dread: boolean, named: NamedId | null = null): Waves {
  const step = stage % CHAMBERS;
  if (step === CHAMBERS - 1)
    return { guardian: place.guardian, groups: [[{ foe: place.guardian, affix: null }]], total: 1, nextIn: 1, begun: false };
  const known = place.foes.slice(0, 2 + step);
  let budget = 16.5 + stage * 2.6;
  const groups: Waves['groups'] = [];
  const chance = (0.03 + stage * 0.008) * (toll >= 3 ? 2 : 1);
  while (budget > 0) {
    const size = rng.range(3.4, 5.2 + stage * 0.12);
    const group: Waves['groups'][number] = [];
    for (let spent = 0; spent < size && budget > 0; ) {
      const foe = rng.pick(known);
      group.push({ foe, affix: rng.chance(chance) ? rng.pick(Object.keys(AFFIXES) as Affix[]) : null });
      spent += FOES[foe].cost;
      budget -= FOES[foe].cost;
    }
    groups.push(group);
  }
  if (dread) {
    // The bargain of the dread gate: a champion at the head of two groups.
    const heads = rng.shuffle(groups).slice(0, 2);
    for (const group of heads) (group[0] as { affix: Affix | null }).affix = rng.pick(Object.keys(AFFIXES) as Affix[]);
  }
  if (named) groups.splice(Math.min(1, groups.length), 0, [{ foe: NAMED[named].body, affix: null, named }]);
  return { guardian: null, groups, total: groups.reduce((n, g) => n + g.length, 0), nextIn: 1.2, begun: false };
}

/** Foes wait politely until the first ball is in play. */
export function wavesTick(c: Chamber): void {
  const { waves } = c;
  if (c.phase !== 'play' || c.chant) return;
  if (!waves.begun) {
    if (c.waiting) return;
    waves.begun = true;
  }
  const alive = c.living.length;
  if (!waves.groups.length) {
    if (alive && !(waves.guardian && !c.living.some((f) => f.kind.guardian))) return;
    // When a guardian falls, its brood loses heart.
    for (const foe of c.living) c.harm(foe, 1e9, 'iron');
    return;
  }
  waves.nextIn -= TICK * (alive === 0 ? 3 : 1);
  if (waves.nextIn > 0 || alive > crowd(c.climb.stage)) return;
  const group = waves.groups.shift() as Waves['groups'][number];
  waves.nextIn = every(c.climb.stage);
  if (waves.guardian) {
    spawn(c, waves.guardian, c.size.centre, 226);
    return;
  }
  const spots = c.climb.rng.shuffle(c.shell.burrows);
  group.forEach((g, i) => {
    const [x, y] = spots[i % spots.length] as readonly [number, number];
    spawn(c, g.foe, x, y, g.affix, g.named ?? null);
  });
}

export const cleared = (c: Chamber): boolean => c.waves.begun && !c.waves.groups.length && !c.living.length;
