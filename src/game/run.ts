import { Rng } from '../core/rng.ts';
import { Chamber, type Climb } from './chamber.ts';
import { type BeastId, BOONS, type BoonId } from './content/boons.ts';
import type { FoeId } from './content/foes.ts';
import { type Hero, heroOf } from './content/heroes.ts';
import { CHAMBERS, PLACES, type Place } from './content/places.ts';
import type { RelicId } from './content/relics.ts';
import type { Foe, Gate, Reward } from './entities.ts';
import { Bus, type Element } from './events.ts';
import { type Choice, type Offer, offerBoons, offerMarket, offerRelics, pickRelic, randomBeast } from './offers.ts';
import type { Profile } from './profile.ts';
import { boonValue, derive, type Pack, type Stats } from './stats.ts';
import { heart } from './systems/drops.ts';
import { cleared, planWaves } from './systems/waves.ts';
import { GATES } from './tables/shape.ts';

export const STAGES = PLACES.length * CHAMBERS;
export const sparksFor = (level: number): number => 9 + level * 6;
const GLOW = 100;
/** A wound leaves a moment to breathe. */
const MERCY = 0.9;
/** Halves mended by whoever would rather sit down than be blessed. */
const REST = 3;

export interface Tale {
  won: boolean;
  score: number;
  stage: number;
  seconds: number;
  felled: number;
  combo: number;
  embers: number;
  damage: Partial<Record<Element, number>>;
}

/** One climb, from the bottom of the mountain to the bell or to the last fall. */
export class Run implements Climb {
  readonly bus = new Bus();
  readonly rng: Rng;
  readonly seed: number;
  readonly hero: Hero;
  readonly pack: Pack;
  readonly toll: number;
  stats: Stats;
  chamber: Chamber;
  stage = 0;
  seconds = 0;
  /** Counted in halves. */
  hearts: number;
  maxHearts: number;
  gold: number;
  level = 1;
  sparks = 0;
  /** Blessings earned but not yet chosen. */
  owed = 0;
  charge = 0;
  points = 0;
  offers: Offer[] = [];
  looks: number;
  again: number;
  tale: Tale | null = null;
  readonly felledCount: Partial<Record<FoeId, number>> = {};
  private felledTotal = 0;
  private bestCombo = 0;
  private readonly damage: Partial<Record<Element, number>> = {};
  private mercy = 0;
  private gate: Gate | null = null;
  private wasReady = false;
  /** Grows with every foe felled, faster for the wounded; full, it leaves a heart behind. */
  private kindness = 0;

  constructor(profile: Profile, seed: number) {
    this.seed = seed;
    this.rng = new Rng(seed);
    this.hero = heroOf(profile.hero);
    this.toll = profile.toll;
    this.pack = { hero: this.hero, talents: { ...profile.talents }, relics: new Map(), boons: new Map(), fed: 0 };
    this.stats = derive(this.pack);
    this.maxHearts = this.hero.hearts * 2 + (profile.talents.vigour ?? 0);
    this.hearts = this.maxHearts;
    this.gold = (profile.talents.purse ?? 0) * 25;
    this.looks = profile.talents.omen ?? 0;
    this.again = profile.talents.second ?? 0;
    this.chamber = this.build(false);
  }

  get heroId(): string {
    return this.hero.id;
  }
  get place(): Place {
    return PLACES[Math.min(PLACES.length - 1, Math.floor(this.stage / CHAMBERS))] as Place;
  }
  get hurt(): number {
    return 1 - this.hearts / this.maxHearts;
  }
  get offer(): Offer | null {
    return this.offers[0] ?? null;
  }
  get ready(): boolean {
    return this.charge >= GLOW;
  }
  /** How awake the deep is: a number that only ever grows. */
  get threat(): number {
    return this.stage * 0.42 + this.seconds / 260;
  }

  tick(): void {
    if (this.offer || this.tale) return;
    this.seconds += 1 / 60;
    this.mercy = Math.max(0, this.mercy - 1 / 60);
    this.chamber.bless(this.owed > 0);
    this.chamber.tick();
    this.bestCombo = Math.max(this.bestCombo, this.chamber.bestCombo);
    if (this.chamber.phase === 'play' && cleared(this.chamber)) this.quieten();
  }

  /** The button that draws the plunger also spends the lantern once it is full. */
  use(): void {
    if (!this.ready || this.offer || this.tale || this.chamber.waiting) return;
    this.charge = 0;
    this.wasReady = false;
    this.chamber.ability();
  }

  // What the chamber may ask of the climb.

  boon(id: BoonId): number {
    return boonValue(this.pack, id);
  }
  relic(id: RelicId): number {
    return this.pack.relics.get(id) ?? 0;
  }
  score(points: number): void {
    this.points += Math.round(points);
  }
  tally(element: Element, amount: number): void {
    if (amount < 1e6) this.damage[element] = (this.damage[element] ?? 0) + amount;
  }
  earn(gold: number): void {
    this.gold += gold;
  }
  glow(amount: number): void {
    // Several balls share one light, or they would call each other for ever.
    const balls = Math.max(1, this.chamber.world.balls.filter((b) => !b.held).length);
    this.charge = Math.min(GLOW, this.charge + (amount * this.stats.fill) / balls);
    if (this.ready && !this.wasReady) {
      this.wasReady = true;
      this.bus.emit({ type: 'ready' });
    }
  }
  spark(value: number): void {
    this.sparks += value;
    while (this.sparks >= sparksFor(this.level)) {
      this.sparks -= sparksFor(this.level);
      this.level++;
      this.owed++;
      this.bus.emit({ type: 'level', level: this.level });
      this.mend(1);
      this.chamber.surge();
    }
  }
  mend(halves: number): void {
    const before = this.hearts;
    this.hearts = Math.min(this.maxHearts, this.hearts + halves);
    if (this.hearts > before) this.bus.emit({ type: 'mend', halves: this.hearts - before });
  }

  wound(halves: number): void {
    if (this.mercy > 0 || this.tale) return;
    this.mercy = MERCY;
    if (this.chamber.hide > 0) {
      this.chamber.hide--;
      this.bus.emit({ type: 'wound', halves, blocked: true });
      return;
    }
    this.hearts -= halves;
    this.bus.emit({ type: 'wound', halves, blocked: false });
    if (this.hearts > 0) return;
    const quills = this.relic('quill');
    if (quills) {
      if (quills > 1) this.pack.relics.set('quill', quills - 1);
      else this.pack.relics.delete('quill');
      this.rise(6);
    } else if (this.again > 0) {
      this.again--;
      this.rise(2);
    } else this.end(false);
  }

  private rise(halves: number): void {
    this.hearts = Math.min(this.maxHearts, halves);
    this.mercy = 3;
    this.bus.emit({ type: 'rise' });
  }

  felled(foe: Foe): void {
    this.felledCount[foe.kind.id] = (this.felledCount[foe.kind.id] ?? 0) + 1;
    this.felledTotal++;
    this.kindness += 0.02 + 0.09 * this.hurt;
    if (this.kindness >= 1 && this.hurt > 0) {
      this.kindness = 0;
      this.chamber.drops.push(heart(foe.x, foe.y));
    }
    const every = Math.max(5, 14 - (this.relic('fang') - 1) * 3);
    if (this.relic('fang') && this.felledTotal % every === 0) this.mend(1);
    if (this.relic('anvil') && this.felledTotal % 12 === 0) {
      this.pack.fed += 0.04 * this.relic('anvil');
      this.stats = derive(this.pack);
    }
  }

  addRelic(id: RelicId, x = 298, y = 400): void {
    this.pack.relics.set(id, this.relic(id) + 1);
    if (id === 'tinheart') {
      this.maxHearts += 2;
      this.hearts += 2;
    }
    if (id === 'boot') this.chamber.boots++;
    this.refresh();
    this.bus.emit({ type: 'relic', relic: id, x, y });
  }

  private refresh(): void {
    this.stats = derive(this.pack);
    this.chamber.world.flipperPower = this.stats.flippers;
    for (const ball of this.chamber.world.balls) ball.r = this.stats.ball;
  }

  visitShrine(): void {
    this.bus.emit({ type: 'shrine' });
    if (this.owed > 0) this.bless('shrine');
  }

  private bless(source: Offer['source']): void {
    this.owed--;
    this.push({ source, beast: null, choices: offerBoons(this.rng, this.pack, this.stats, this.stage, null) });
  }

  private push(offer: Offer): void {
    if (!offer.choices.length) return;
    this.offers.push(offer);
    if (this.offers.length === 1) this.bus.emit({ type: 'offer', beast: offer.beast });
  }

  // Doors.

  /** The last foe has fallen: breathe, mend, and open the way on. */
  private quieten(): void {
    const { chamber } = this;
    chamber.phase = 'quiet';
    chamber.missiles = [];
    chamber.blasts = [];
    this.mend(1 + this.boon('toad-bounty'));
    this.score(500 * (this.stage + 1));
    if (this.stage === STAGES - 1) {
      this.end(true);
      return;
    }
    chamber.gates = this.doors().map((reward, i, all) => {
      const places = all.length === 1 ? [1] : all.length === 2 ? [0, 2] : [0, 1, 2];
      const [x, y] = GATES[places[i] as number] as readonly [number, number];
      return { x, y, reward };
    });
    this.bus.emit({ type: 'quiet', gates: chamber.gates });
  }

  private doors(): Reward[] {
    const { rng, stage } = this;
    const step = stage % CHAMBERS;
    if (step === CHAMBERS - 1) return [{ kind: 'guardian' }];
    const kinds: [Reward, number][] = [
      [{ kind: 'relic' }, 3],
      [{ kind: 'gold', amount: 45 + stage * 7 }, 1.2],
      [{ kind: 'heart', halves: 4 }, 0.5 + this.hurt * 4],
      [{ kind: 'market' }, this.gold > 45 ? 2 : 0.3],
      [{ kind: 'dread' }, stage >= 1 && step < CHAMBERS - 2 ? 1.6 : 0],
    ];
    const first: Reward = { kind: 'beast', beast: randomBeast(rng) };
    // Before a guardian there is always a place to rest and one to spend.
    if (step === CHAMBERS - 2) return rng.shuffle<Reward>([{ kind: 'heart', halves: 4 }, { kind: 'market' }, first]);
    const count = rng.chance(0.45) ? 3 : 2;
    const picked: Reward[] = [first];
    while (picked.length < count) {
      const left = kinds.filter(([r]) => !picked.includes(r));
      picked.push(rng.weighted(left, (k) => k[1])[0]);
    }
    return rng.shuffle(picked);
  }

  enter(gate: Gate): void {
    this.gate = gate;
    this.bus.emit({ type: 'gate', gate });
    while (this.owed > 0) this.bless('gate');
    const { rng, stats, stage, pack } = this;
    switch (gate.reward.kind) {
      case 'beast':
        this.push({
          source: 'gate',
          beast: gate.reward.beast,
          choices: offerBoons(rng, pack, { ...stats, luck: stats.luck + 0.3 }, stage + 2, gate.reward.beast),
        });
        break;
      case 'relic':
        this.push({ source: 'gate', beast: null, choices: offerRelics(rng, stats, stage, 'common') });
        break;
      case 'guardian':
        this.mend(4);
        this.push({ source: 'guardian', beast: null, choices: offerRelics(rng, stats, stage + 4, 'rare') });
        break;
      case 'market':
        this.push({ source: 'market', beast: null, choices: offerMarket(rng, stats, stage) });
        break;
      case 'gold':
        this.earn(Math.round(gate.reward.amount * stats.gold));
        break;
      case 'heart':
        this.mend(gate.reward.halves);
        break;
      case 'dread':
        this.addRelic(pickRelic(rng, stats, stage + 2, 'fine'));
        break;
    }
    if (!this.offer) this.onward();
  }

  pick(index: number): void {
    const { offer } = this;
    const choice = offer?.choices[index];
    if (!offer || !choice) return;
    if (offer.source === 'market') {
      this.buy(choice);
      return;
    }
    if (choice.kind === 'boon') {
      if (choice.replaces) this.pack.boons.delete(choice.replaces);
      this.pack.boons.set(choice.boon, choice.held);
      if (choice.boon === 'toad-gift') this.chamber.hide = Math.max(this.chamber.hide, this.boon('toad-gift'));
      this.refresh();
      this.bus.emit({ type: 'blessed', boon: choice.boon, beast: BOONS[choice.boon].beasts[0] as BeastId });
    } else if (choice.kind === 'relic') this.addRelic(choice.relic);
    this.nextOffer();
  }

  private buy(choice: Choice): void {
    if (choice.kind === 'boon' || choice.sold || this.gold < choice.price) return;
    this.gold -= choice.price;
    choice.sold = true;
    if (choice.kind === 'relic') this.addRelic(choice.relic);
    else this.mend(choice.halves);
  }

  /** Walking on without a blessing is worth a little gold, or a rest. */
  decline(instead: 'gold' | 'rest' = 'gold'): void {
    if (!this.offer) return;
    if (this.offer.source !== 'market') {
      if (instead === 'rest') this.mend(REST);
      else this.earn(15);
    }
    this.nextOffer();
  }

  /** The talent Second Look. */
  look(): void {
    const { offer } = this;
    if (!offer || this.looks <= 0 || offer.source === 'market') return;
    this.looks--;
    const boons = offer.choices[0]?.kind === 'boon';
    offer.choices = boons
      ? offerBoons(this.rng, this.pack, this.stats, this.stage, offer.beast)
      : offerRelics(this.rng, this.stats, this.stage, offer.source === 'guardian' ? 'rare' : 'common');
  }

  private nextOffer(): void {
    this.offers.shift();
    if (this.offer) this.bus.emit({ type: 'offer', beast: this.offer.beast });
    else if (this.gate) this.onward();
  }

  private onward(): void {
    const dread = this.gate?.reward.kind === 'dread';
    this.gate = null;
    this.stage++;
    this.chamber = this.build(dread);
    this.bus.emit({ type: 'chamber', stage: this.stage });
  }

  private build(dread: boolean): Chamber {
    const chamber = new Chamber(this, this.place, planWaves(this.rng, this.place, this.stage, this.toll, dread));
    const wick = (this.pack.talents.wick ?? 0) * 20;
    this.charge = Math.max(this.charge, wick);
    return chamber;
  }

  /** For tests and pictures: starts a stage anew, or strikes down whatever is on it. */
  jump(stage: number, fell = false): void {
    if (fell) {
      this.chamber.waves.groups = [];
      this.chamber.waves.begun = true;
      for (const foe of this.chamber.foes) foe.gone = true;
      this.chamber.world.bodies.forEach((b) => 'maxHp' in b && this.chamber.world.bodies.delete(b));
      this.chamber.foes = [];
      this.tick();
      return;
    }
    if (stage === this.stage) return;
    this.stage = stage;
    this.chamber = this.build(false);
    this.bus.emit({ type: 'chamber', stage });
  }

  /** For tests and pictures: puts an offer on the table. */
  present(what: 'offer' | 'market' | 'relics' | 'any'): void {
    const { rng, pack, stats, stage } = this;
    if (what === 'any') this.push({ source: 'shrine', beast: null, choices: offerBoons(rng, pack, stats, stage, null) });
    else if (what === 'offer') this.push({ source: 'gate', beast: 'vixen', choices: offerBoons(rng, pack, stats, stage + 6, 'vixen') });
    else if (what === 'market') this.push({ source: 'market', beast: null, choices: offerMarket(rng, stats, stage) });
    else this.push({ source: 'guardian', beast: null, choices: offerRelics(rng, stats, stage + 4, 'rare') });
  }

  /** Giving up counts as a fall. */
  end(won: boolean): void {
    if (this.tale) return;
    const guardians = Math.floor(this.stage / CHAMBERS) + (won ? 1 : 0);
    const embers = Math.round((this.stage * 3 + guardians * 14 + this.felledTotal / 12 + (won ? 30 : 0)) * (1 + this.toll * 0.2));
    this.tale = {
      won,
      score: this.points,
      stage: this.stage,
      seconds: this.seconds,
      felled: this.felledTotal,
      combo: this.bestCombo,
      embers,
      damage: this.damage,
    };
    this.bus.emit({ type: 'over', won });
  }
}

/** Slots a hero has filled, for the belt on the screen. */
export const slotOf = (id: BoonId): string => BOONS[id].slot;
