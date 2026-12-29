import type { HeroId } from './content/heroes.ts';
import type { TalentId } from './content/talents.ts';

export interface Best {
  score: number;
  stage: number;
  seconds: number;
  hero: HeroId;
  won: boolean;
}

/** What stays when a climb ends. */
export interface Profile {
  version: number;
  embers: number;
  talents: Partial<Record<TalentId, number>>;
  heroes: HeroId[];
  hero: HeroId;
  /** Highest toll opened, and the one chosen. */
  tolls: number;
  toll: number;
  climbs: number;
  wins: number;
  felled: Partial<Record<string, number>>;
  relics: string[];
  /** Secrets found, and the named who were felled, with how often. */
  secrets: string[];
  named: Partial<Record<string, number>>;
  flawless: number;
  best: Best[];
  /** Lessons already given. */
  tips: string[];
}

export const PROFILE_VERSION = 1;

export const newProfile = (): Profile => ({
  version: PROFILE_VERSION,
  embers: 0,
  talents: {},
  heroes: ['warden'],
  hero: 'warden',
  tolls: 0,
  toll: 0,
  climbs: 0,
  wins: 0,
  felled: {},
  relics: [],
  secrets: [],
  named: {},
  flawless: 0,
  best: [],
  tips: [],
});

/** Each toll adds to the ones below it. */
export const TOLLS = [
  'No toll. The bell only.',
  'Foes have a quarter more life.',
  'Foes walk a sixth faster.',
  'Champions come twice as often.',
  'A fresh ball is safe for half as long.',
  'Guardians warn for a quarter less time.',
] as const;
