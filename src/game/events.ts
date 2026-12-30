import type { Ball } from '../physics/ball.ts';
import type { BeastId, BoonId } from './content/boons.ts';
import type { Rarity } from './content/rarity.ts';
import type { RelicId } from './content/relics.ts';
import type { SecretId } from './content/secrets.ts';
import type { Drop, Foe, Gate, PropState } from './entities.ts';

export type Element = 'iron' | 'storm' | 'fire' | 'frost' | 'moss' | 'arrow' | 'rune' | 'lamp' | 'beat';

/** What happened. Pictures, sounds and words each make of it what they like. */
export type GameEvent =
  | { type: 'hit'; foe: Foe; x: number; y: number; amount: number; crit: boolean; element: Element; direct: boolean }
  | { type: 'glance'; foe: Foe; x: number; y: number; broke: boolean }
  | { type: 'fall'; foe: Foe; element: Element }
  | { type: 'lies'; foe: Foe }
  | { type: 'spawn'; foe: Foe }
  | { type: 'windup'; foe: Foe; seconds: number }
  | { type: 'blow'; foe: Foe }
  | { type: 'staggered'; foe: Foe }
  | { type: 'roar'; foe: Foe }
  | { type: 'spit'; x: number; y: number }
  | { type: 'gummed'; flipper: number }
  | { type: 'frozen'; foe: Foe }
  | { type: 'mended'; foe: Foe }
  | { type: 'bumper'; prop: PropState; ball: Ball }
  | { type: 'rune'; prop: PropState; all: boolean }
  | { type: 'torch'; prop: PropState; all: boolean }
  | { type: 'chest'; prop: PropState; opened: boolean; price: number }
  | { type: 'crack'; prop: PropState; broke: boolean }
  | { type: 'sling'; x: number; y: number; side: number }
  | { type: 'wall'; x: number; y: number; speed: number }
  | { type: 'flip'; side: number; up: boolean }
  | { type: 'shot'; ball: Ball; speed: number; clean: boolean }
  | { type: 'parry'; x: number; wide: boolean; note: boolean }
  | { type: 'chant'; foe: Foe | null; seconds: number }
  | { type: 'call'; foe: Foe | null; side: -1 | 1 | 2; step: number }
  | { type: 'missed'; x: number }
  | { type: 'sung'; foe: Foe | null; hits: number; of: number }
  | { type: 'drum'; side: -1 | 1; count: number; x: number; y: number }
  | { type: 'named'; foe: Foe }
  | { type: 'escaped'; foe: Foe }
  | { type: 'moved'; foe: Foe; x: number; y: number }
  | { type: 'grab'; foe: Foe; ball: Ball }
  | { type: 'fly'; x: number; y: number }
  | { type: 'brace'; x: number }
  | { type: 'peal'; tier: number; count: number; x: number; y: number }
  | { type: 'surge'; x: number; y: number; r: number }
  | { type: 'launch'; power: number }
  | { type: 'rail'; ball: Ball }
  | { type: 'spinner'; index: number; speed: number }
  | { type: 'shrine' }
  | { type: 'shutter'; x: number; y: number }
  | { type: 'kickout'; x: number; y: number }
  | { type: 'drain'; saved: boolean }
  | { type: 'kickback'; x: number; y: number }
  | { type: 'bounce'; x: number }
  | { type: 'wound'; halves: number; blocked: boolean }
  | { type: 'mend'; halves: number }
  | { type: 'rise' }
  | { type: 'gather'; drop: Drop }
  | { type: 'level'; level: number }
  | { type: 'relic'; relic: RelicId; x: number; y: number }
  | { type: 'blessed'; boon: BoonId; beast: BeastId; rarity: Rarity }
  | { type: 'secret'; id: SecretId }
  | { type: 'ability'; hero: string }
  | { type: 'ready' }
  | { type: 'nudge'; dx: number; dy: number }
  | { type: 'tilt' }
  | { type: 'bolt'; points: readonly (readonly [number, number])[] }
  | { type: 'burst'; x: number; y: number; r: number; element: Element }
  | { type: 'echo'; x: number; y: number; r: number }
  | { type: 'combo'; count: number }
  | { type: 'chamber'; stage: number }
  | { type: 'quiet'; gates: readonly Gate[] }
  | { type: 'veer'; side: -1 | 1; gate: Gate }
  | { type: 'gate'; gate: Gate }
  | { type: 'offer'; beast: BeastId | null }
  | { type: 'over'; won: boolean };

export type Listener = (event: GameEvent) => void;

export class Bus {
  private readonly listeners = new Set<Listener>();

  on(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: GameEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}
