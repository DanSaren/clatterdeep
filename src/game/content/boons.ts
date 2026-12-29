import type { Rarity } from './rarity.ts';

export type BeastId = 'ram' | 'vixen' | 'owl' | 'toad' | 'hare';
export type Slot = 'strike' | 'flip' | 'bump' | 'nudge' | 'gift' | 'bounty';

export interface Beast {
  readonly id: BeastId;
  readonly name: string;
  readonly title: string;
  readonly colour: string;
  readonly sayings: readonly string[];
}

export const BEASTS: Record<BeastId, Beast> = {
  ram: {
    id: 'ram',
    name: 'Thrum',
    title: 'the Ram of the Storm',
    colour: '#8fb8ff',
    sayings: ['Head first. Always head first.', 'You call that a clatter? I will show you a clatter.', 'Lightning never apologises.'],
  },
  vixen: {
    id: 'vixen',
    name: 'Cinnabar',
    title: 'the Vixen of the Hearth',
    colour: '#ff9a5c',
    sayings: [
      'Everything burns, dear. It is only a matter of manners.',
      'Leave a little fire wherever you go.',
      'I like you. You are round.',
    ],
  },
  owl: {
    id: 'owl',
    name: 'Hushwing',
    title: 'the Owl of the Long Night',
    colour: '#9fe0ff',
    sayings: [
      'Slowly. The mountain is in no hurry.',
      'I have counted every fall. There is still time.',
      'Cold is only patience you can touch.',
    ],
  },
  toad: {
    id: 'toad',
    name: 'Mossback',
    title: 'the Toad Under Everything',
    colour: '#a8dc78',
    sayings: ['Mm. Rain soon. Down here it is always soon.', 'Sit. Eat something. Then hit them.', 'All that falls feeds me. Try not to.'],
  },
  hare: {
    id: 'hare',
    name: 'Tamsin',
    title: 'the Hare of the Drum',
    colour: '#ff8ad0',
    sayings: [
      'Left. Right. Left. You had it in you all along.',
      'A mountain is only a very slow drum.',
      'Do not count. Listen, and be there when it lands.',
    ],
  },
};
export const BEAST_IDS = Object.keys(BEASTS) as BeastId[];

export const SLOT_NAME: Record<Slot | 'pact', string> = {
  strike: 'Strike',
  flip: 'Flipper',
  bump: 'Bumper',
  nudge: 'Nudge',
  gift: 'Gift',
  bounty: 'Gift',
  pact: 'Pact',
};

export type PactId =
  'ram-vixen' | 'ram-owl' | 'ram-toad' | 'vixen-owl' | 'vixen-toad' | 'owl-toad' | 'ram-hare' | 'vixen-hare' | 'owl-hare' | 'toad-hare';
export type BoonId = `${BeastId}-${Slot}` | PactId;

export interface Boon {
  readonly id: BoonId;
  readonly beasts: readonly BeastId[];
  /** One blessing fits in each slot. Gifts and pacts take none. */
  readonly slot: Slot | 'pact';
  readonly name: string;
  /** Effect at power 1; the rules multiply it. */
  readonly value: number;
  readonly text: (value: number) => string;
}

const whole = (n: number): string => Math.round(n).toString();
const percent = (n: number): string => `${Math.round(n * 100)}%`;
const boon = (id: BoonId, slot: Boon['slot'], name: string, value: number, text: Boon['text']): Boon => ({
  id,
  beasts: id.split('-').filter((w): w is BeastId => w in BEASTS),
  slot,
  name,
  value,
  text,
});

const list: readonly Boon[] = [
  boon('ram-strike', 'strike', 'Forked Blow', 0.45, (v) => `Blows leap on to 2 more foes for ${percent(v)} of the damage.`),
  boon('ram-flip', 'flip', 'Thunderhead', 1.1, (v) => `After a flipper, the next blow stuns and strikes ${percent(v)} harder.`),
  boon('ram-bump', 'bump', 'Static Caps', 0.7, (v) => `Bumpers throw a spark at the nearest foe for ${percent(v)} damage.`),
  boon('ram-nudge', 'nudge', 'Rolling Thunder', 0.9, (v) => `A nudge calls lightning on 3 foes for ${percent(v)} damage.`),
  boon('ram-gift', 'gift', 'Long Arc', 0.35, (v) => `Lightning strikes ${percent(v)} harder and leaps once more.`),
  boon('ram-bounty', 'bounty', 'Quicksilver', 0.25, (v) => `Your lantern fills ${percent(v)} faster.`),

  boon('vixen-strike', 'strike', 'Kindle', 0.42, (v) => `Blows set foes alight: ${percent(v)} damage a second for 4 seconds.`),
  boon(
    'vixen-flip',
    'flip',
    'Comet Tail',
    1.1,
    (v) => `For 2 seconds after a flipper the ball trails fire: ${percent(v)} damage a second.`,
  ),
  boon('vixen-bump', 'bump', 'Spitting Coals', 0.55, (v) => `Bumpers spit 3 coals for ${percent(v)} damage each.`),
  boon('vixen-nudge', 'nudge', 'Flashfire', 1, (v) => `A nudge bursts around the ball for ${percent(v)} damage and burns.`),
  boon('vixen-gift', 'gift', 'Dry Tinder', 0.45, (v) => `Burning does ${percent(v)} more.`),
  boon('vixen-bounty', 'bounty', 'Wildfire', 0.6, (v) => `Burning foes pass the fire on when they fall, at ${percent(v)} strength.`),

  boon('owl-strike', 'strike', 'Rime Touch', 1, (v) => `Blows chill. The fourth chill freezes for ${v.toFixed(1)} seconds.`),
  boon('owl-flip', 'flip', 'Icicle Volley', 0.6, (v) => `A shot from a flipper sends 3 icicles ahead for ${percent(v)} damage each.`),
  boon('owl-bump', 'bump', 'Cold Snap', 90, (v) => `Bumpers chill everything within ${whole(v)} paces, twice.`),
  boon(
    'owl-nudge',
    'nudge',
    'Snowdrift',
    3,
    (v) => `A nudge raises a drift above the flippers that holds foes for ${v.toFixed(1)} seconds.`,
  ),
  boon('owl-gift', 'gift', 'Brittle', 0.4, (v) => `Frozen and chilled foes take ${percent(v)} more damage.`),
  boon('owl-bounty', 'bounty', 'Long Winter', 0.12, (v) => `Every foe walks ${percent(Math.min(0.5, v))} slower.`),

  boon('toad-strike', 'strike', 'Spore Burst', 0.9, (v) => `What you fell bursts into spores for ${percent(v)} damage around it.`),
  boon('toad-flip', 'flip', 'Heavy Stone', 0.5, (v) => `After a flipper the ball ploughs through foes for 1 second, ${percent(v)} harder.`),
  boon('toad-bump', 'bump', 'Dewfall', 0.05, (v) => `Bumpers have a ${percent(v)} chance to shake loose half a heart.`),
  boon('toad-nudge', 'nudge', 'Strangleroot', 1.5, (v) => `A nudge lifts the ball further and roots all foes for ${v.toFixed(1)} seconds.`),
  boon(
    'toad-gift',
    'gift',
    'Thick Hide',
    1,
    (v) => `The first ${whole(v) === '1' ? 'wound' : `${whole(v)} wounds`} in every chamber ${whole(v) === '1' ? 'does' : 'do'} nothing.`,
  ),
  boon(
    'toad-bounty',
    'bounty',
    'Deep Roots',
    1,
    (v) => `Mend ${whole(v) === '1' ? 'half a heart' : `${whole(v)} half hearts`} when a chamber falls quiet.`,
  ),

  boon('hare-strike', 'strike', 'Offbeat', 1, (v) => `Every fourth hit of a combo lands a second time, for ${percent(v)} of its damage.`),
  boon(
    'hare-flip',
    'flip',
    'Drumroll',
    0.24,
    (v) => `Flip left and right in time with the glow. From the third beat on, each throws a spark for ${percent(v)} damage.`,
  ),
  boon(
    'hare-bump',
    'bump',
    'Syncopation',
    0.7,
    (v) => `A bumper struck within a second of another rings out for ${percent(v)} damage around it.`,
  ),
  boon('hare-nudge', 'nudge', 'Stamp', 0.8, (v) => `A nudge stamps every foe back up the slope, for ${percent(v)} damage.`),
  boon(
    'hare-gift',
    'gift',
    'Good Ears',
    0.8,
    (v) => `More room for error in every rhythm, and what you throw back strikes ${percent(v)} harder.`,
  ),
  boon('hare-bounty', 'bounty', 'Encore', 9, (v) => `Every blow thrown back fills the lantern by ${whole(v)}%.`),

  boon('ram-vixen', 'pact', 'Stormfire', 0.5, (v) => `Lightning sets what it strikes alight at ${percent(v)} strength.`),
  boon('ram-owl', 'pact', 'Hail of Sparks', 1.2, (v) => `Lightning does ${percent(v)} more to chilled and frozen foes.`),
  boon('ram-toad', 'pact', 'Living Current', 0.35, (v) => `Every spark you gather shocks the nearest foe for ${percent(v)} damage.`),
  boon('vixen-owl', 'pact', 'Steam Burst', 1.6, (v) => `Fire on ice: freezing a burning foe bursts for ${percent(v)} damage around it.`),
  boon(
    'vixen-toad',
    'pact',
    'Ashen Bloom',
    0.8,
    (v) => `Whatever falls while burning leaves a burning patch for ${percent(v)} damage a second.`,
  ),
  boon('owl-toad', 'pact', 'Winterberry', 0.1, (v) => `Foes that fall while frozen have a ${percent(v)} chance to leave half a heart.`),
  boon(
    'ram-hare',
    'pact',
    'Thunderclap',
    1.5,
    (v) => `Every fourth beat in time, or blow thrown back, calls lightning for ${percent(v)} damage.`,
  ),
  boon('vixen-hare', 'pact', 'Fire Dance', 0.6, (v) => `Blows thrown back set every foe alight: ${percent(v)} damage a second.`),
  boon('owl-hare', 'pact', 'Slow Waltz', 1, () => 'Every beat in time, and every blow thrown back, chills the 3 lowest foes.'),
  boon('toad-hare', 'pact', 'Hop and Rest', 1, () => 'Eight beats in time mend half a heart, once in every chamber.'),
];

export const BOONS = Object.fromEntries(list.map((b) => [b.id, b])) as Record<BoonId, Boon>;
export const BOON_LIST = list;

/** What a hero carries of one blessing. */
export interface Held {
  rarity: Rarity;
  level: number;
}
