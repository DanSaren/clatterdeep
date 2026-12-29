import type { Ball } from '../physics/ball.ts';
import type { BeastId, BoonId } from './content/boons.ts';
import type { RelicId } from './content/relics.ts';
import type { Drop, Foe, Gate, PropState } from './entities.ts';

export type Element = 'iron' | 'storm' | 'fire' | 'frost' | 'moss' | 'arrow' | 'rune' | 'lamp';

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
  | { type: 'parry'; x: number; wide: boolean }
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
  | { type: 'blessed'; boon: BoonId; beast: BeastId }
  | { type: 'secret' }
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
