export type HeroId = 'warden' | 'fletcher' | 'lampwright';

export interface Hero {
  readonly id: HeroId;
  readonly name: string;
  readonly title: string;
  readonly hearts: number;
  readonly might: number;
  readonly crit: number;
  /** Row of the skin on the sheet of balls. */
  readonly skin: number;
  readonly trait: string;
  readonly ability: { readonly name: string; readonly text: string };
  readonly unlock: string;
}

export const HEROES: readonly Hero[] = [
  {
    id: 'warden',
    name: 'Warden',
    title: 'Iron, bound in brass',
    hearts: 5,
    might: 15,
    crit: 0.05,
    skin: 0,
    trait: 'Breaks shields and shells with the first blow.',
    ability: { name: 'Bulwark', text: 'A wall of light closes the drain for 9 seconds. Every bounce off it looses 4 shards.' },
    unlock: '',
  },
  {
    id: 'fletcher',
    name: 'Fletcher',
    title: 'Bronze, spun like an arrow',
    hearts: 4,
    might: 12.5,
    crit: 0.14,
    skin: 1,
    trait: 'Every shot from a flipper also looses an arrow.',
    ability: { name: 'Volley', text: 'Twelve arrows seek out whatever walks.' },
    unlock: 'Reach the Forge',
  },
  {
    id: 'lampwright',
    name: 'Lampwright',
    title: 'A cage with a light in it',
    hearts: 3,
    might: 10.5,
    crit: 0.05,
    skin: 2,
    trait: 'Blessings are a quarter stronger.',
    ability: { name: 'Kindred Flames', text: 'The light splits: two more balls join the climb.' },
    unlock: 'Reach the Summit',
  },
];

export const heroOf = (id: HeroId): Hero => HEROES.find((h) => h.id === id) as Hero;
