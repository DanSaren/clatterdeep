import type { Body } from '../physics/world.ts';
import type { BeastId } from './content/boons.ts';
import type { Affix, FoeKind } from './content/foes.ts';
import type { NamedId } from './content/named.ts';
import type { RelicId } from './content/relics.ts';
import type { Element } from './events.ts';
import type { PlaceId, PropKind } from './tables/shape.ts';

export interface Foe extends Body {
  readonly id: number;
  readonly kind: FoeKind;
  readonly affix: Affix | null;
  readonly named: NamedId | null;
  hp: number;
  readonly maxHp: number;
  guard: number;
  /** digging out, walking, striking at the hearth, lying down, winding up a heavy blow */
  state: 'digs' | 'walks' | 'strikes' | 'lies' | 'winds';
  /** Seconds in this state. */
  t: number;
  /** Way walked, for the legs. */
  step: number;
  readonly phase: number;
  burn: { rate: number; left: number };
  chill: number;
  chillLeft: number;
  frozen: number;
  held: number;
  spitIn: number;
  /** Damage taken during the present windup. */
  taken: number;
  /** For guardians: next heavy blow, next brood, life share of the next roar. */
  blowIn: number;
  broodIn: number;
  roarAt: number;
  risen: boolean;
  /** Which of its turns a guardian takes next; knocks taken, for those who count them. */
  turn: number;
  born: number;
  /** When it last bit, or struck back. */
  bitten: number;
  gone: boolean;
  /** Seconds since it was last hurt, for the picture. */
  hurt: number;
}

export interface PropState extends Body {
  readonly id: number;
  readonly kind: PropKind;
  /** Runes: struck. Torches: burning. Chests: open. Cracks: broken. */
  done: boolean;
  hits: number;
  /** Seconds since it was last touched. */
  touched: number;
  /** Seconds until it returns to what it was. */
  resets: number;
  /** When a rune was struck. */
  woke: number;
  /** A chest that asks no gold. */
  free: boolean;
  gone: boolean;
}

export type DropKind = 'spark' | 'gold' | 'heart';
export interface Drop {
  readonly kind: DropKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  value: number;
  age: number;
  homing: boolean;
  gone: boolean;
}

/** Something in the air: ours seek foes, theirs seek flippers. */
export interface Missile {
  readonly ours: boolean;
  readonly element: Element;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  /** Foe or flipper it is after. */
  target: number;
  age: number;
  gone: boolean;
}

/** A blow on its way down to the flippers. */
export interface Blast {
  /** Nobody, when it is the hero's own music. */
  readonly foe: Foe | null;
  x: number;
  y: number;
  readonly from: number;
  /** Where it starts across the table, and where it is going. */
  readonly x0: number;
  readonly x1: number;
  readonly speed: number;
  readonly halves: number;
  /** A guardian's reaches from wall to wall. */
  readonly wide: boolean;
  /** The flipper that must answer: left, right, both, or any. */
  readonly side: -1 | 1 | 2 | 0;
  /** A note of a chant has less room for error. */
  readonly tight: boolean;
  gone: boolean;
}

/** Burning ground. */
export interface Patch {
  x: number;
  y: number;
  r: number;
  rate: number;
  left: number;
}

export type Reward =
  | { kind: 'beast'; beast: BeastId }
  | { kind: 'relic' }
  | { kind: 'gold'; amount: number }
  | { kind: 'heart'; halves: number }
  | { kind: 'market' }
  | { kind: 'dread' }
  | { kind: 'hidden' }
  | { kind: 'guardian'; to: PlaceId };

export interface Gate {
  readonly x: number;
  readonly y: number;
  readonly reward: Reward;
}

/** Something golden that crosses a chamber once. */
export interface Lanternfly {
  x: number;
  y: number;
  t: number;
  gone: boolean;
}

export type Found = RelicId;
