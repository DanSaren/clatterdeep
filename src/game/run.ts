import { Rng } from '../core/rng.ts';
import { Chamber, type Climb } from './chamber.ts';
import { type BeastId, BOONS, type BoonId, type Held } from './content/boons.ts';
import type { FoeId } from './content/foes.ts';
import { type Hero, heroOf } from './content/heroes.ts';
import { NAMED_LIST, type NamedId } from './content/named.ts';
import { CHAMBERS, onward, PLACES, type Place, STAGES } from './content/places.ts';
import type { RelicId } from './content/relics.ts';
import type { SecretId } from './content/secrets.ts';
import type { Foe, Gate, Reward } from './entities.ts';
import { Bus, type Element } from './events.ts';
import { type Choice, type Offer, offerBoons, offerMarket, offerRelics, pickRelic, randomBeast } from './offers.ts';
import type { Profile } from './profile.ts';
import { boonValue, derive, type Pack, type Stats } from './stats.ts';
import { ascend } from './systems/ascent.ts';
import { heart, throwOut } from './systems/drops.ts';
import { coffer } from './systems/props.ts';
import { cleared, planWaves } from './systems/waves.ts';
import type { PlaceId } from './tables/shape.ts';
import type { TableId } from './tables/shells.ts';

export { STAGES };
export const sparksFor = (level: number): number => 13 + level * 9;
const GLOW = 100;
/** A wound leaves a moment to breathe. */
const MERCY = 0.9;
/** Halves mended by whoever would rather sit down than be blessed. */
const REST = 2;
/** A second look costs this, and every further one as much again. */
const LOOK = 20;

export interface Tale {
  won: boolean;
  score: number;
  stage: number;
  seconds: number;
  felled: number;
  combo: number;
  embers: number;
  damage: Partial<Record<Element, number>>;
  named: NamedId[];
}

/** A climb between two chambers, as plain numbers and words. */
export interface Saved {
  readonly version: 1;
  readonly seed: number;
  readonly mark: number;
  readonly hero: Hero['id'];
  readonly toll: number;
  readonly talents: Profile['talents'];
  readonly dread: boolean;
  readonly relics: [RelicId, number][];
  readonly boons: [BoonId, Held][];
  readonly fed: number;
  readonly counts: Counts;
}

/** Everything that is only counted, and so can be written down as it is. */
interface Counts {
  stage: number;
  route: PlaceId[];
  seconds: number;
  hearts: number;
  maxHearts: number;
  gold: number;
  level: number;
  sparks: number;
  charge: number;
  points: number;
  looks: number;
  paid: number;
  again: number;
  felled: Partial<Record<FoeId, number>>;
  felledTotal: number;
  bestCombo: number;
  damage: Partial<Record<Element, number>>;
  kindness: number;
  /** Chambers since somebody with a name was met, who that was, and who fell. */
  unmet: number;
  met: NamedId[];
  named: NamedId[];
  doorWoken: boolean;
  /** Coffers the secrets of this place have given. */
  coffers: SecretId[];
  courted: boolean;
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
  readonly n: Counts;
  /** Blessings earned but not yet chosen. */
  owed = 0;
  offers: Offer[] = [];
  tale: Tale | null = null;
  ease = false;
  launches = false;
  /** The climb as it stood when this chamber began. */
  saved: Saved;
  private mercy = 0;
  private gate: Gate | null = null;
  private wasReady = false;

  constructor(profile: Pick<Profile, 'hero' | 'toll' | 'talents'>, seed: number, from: Saved | null = null) {
    this.seed = seed;
    this.rng = new Rng(from?.mark ?? seed);
    this.hero = heroOf(from?.hero ?? profile.hero);
    this.toll = from?.toll ?? profile.toll;
    const talents = { ...(from?.talents ?? profile.talents) };
    this.pack = { hero: this.hero, talents, relics: new Map(from?.relics), boons: new Map(from?.boons), fed: from?.fed ?? 0 };
    this.stats = derive(this.pack);
    const hearts = this.hero.hearts * 2 + (talents.vigour ?? 0);
    this.n = from
      ? structuredClone(from.counts)
      : {
          stage: 0,
          route: ['moss'],
          seconds: 0,
          hearts,
          maxHearts: hearts,
          gold: (talents.purse ?? 0) * 25,
          level: 1,
          sparks: 0,
          charge: 0,
          points: 0,
          looks: talents.omen ?? 0,
          paid: 0,
          again: talents.second ?? 0,
          felled: {},
          felledTotal: 0,
          bestCombo: 0,
          damage: {},
          kindness: 0,
          unmet: 0,
          met: [],
          named: [],
          doorWoken: false,
          coffers: [],
          courted: false,
        };
    this.saved = this.save(from?.dread ?? false);
    this.chamber = this.build(from?.dread ?? false);
  }

  private save(dread: boolean): Saved {
    const { pack } = this;
    return structuredClone({
      version: 1,
      seed: this.seed,
      mark: this.rng.mark,
      hero: this.hero.id,
      toll: this.toll,
      talents: pack.talents,
      dread,
      relics: [...pack.relics],
      boons: [...pack.boons],
      fed: pack.fed,
      counts: this.n,
    });
  }

  // What is counted, by its everyday names.

  get stage(): number {
    return this.n.stage;
  }
  get seconds(): number {
    return this.n.seconds;
  }
  get hearts(): number {
    return this.n.hearts;
  }
  set hearts(halves: number) {
    this.n.hearts = halves;
  }
  get maxHearts(): number {
    return this.n.maxHearts;
  }
  get gold(): number {
    return this.n.gold;
  }
  set gold(gold: number) {
    this.n.gold = gold;
  }
  get level(): number {
    return this.n.level;
  }
  get sparks(): number {
    return this.n.sparks;
  }
  get charge(): number {
    return this.n.charge;
  }
  get points(): number {
    return this.n.points;
  }
  get looks(): number {
    return this.n.looks;
  }
  get felledCount(): Partial<Record<FoeId, number>> {
    return this.n.felled;
  }
  get missing(): number {
    return this.n.maxHearts - this.n.hearts;
  }
  get route(): readonly PlaceId[] {
    return this.n.route;
  }

  get heroId(): string {
    return this.hero.id;
  }
  get place(): Place {
    return PLACES[this.n.route[Math.floor(this.stage / CHAMBERS)] ?? 'frost'];
  }
  /** The table of a stage in this place: its two tables take turns, and the guardian sits at the first. */
  tableOf(stage: number): TableId {
    return this.place.tables[(stage % CHAMBERS) % 2] as TableId;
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
    return this.stage * 0.34 + this.seconds / 300;
  }

  tick(): void {
    if (this.offer || this.tale) return;
    this.n.seconds += 1 / 60;
    this.mercy = Math.max(0, this.mercy - 1 / 60);
    this.chamber.bless(this.owed > 0);
    this.chamber.tick();
    this.n.bestCombo = Math.max(this.n.bestCombo, this.chamber.bestCombo);
    if (this.chamber.phase === 'play' && cleared(this.chamber)) this.quieten();
  }

  /** The button that draws the plunger also spends the lantern once it is full. */
  use(): void {
    if (!this.ready || this.offer || this.tale || this.chamber.waiting || this.chamber.chant) return;
    this.n.charge = 0;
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
    this.n.points += Math.round(points);
  }
  tally(element: Element, amount: number): void {
    if (amount < 1e6) this.n.damage[element] = (this.n.damage[element] ?? 0) + amount;
  }
  earn(gold: number): void {
    this.gold += gold;
  }
  glow(amount: number): void {
    // A solo spends light, it does not earn it.
    if (amount > 0 && this.chamber.chant?.ours) return;
    // Several balls share one light, or they would call each other for ever.
    const balls = Math.max(1, this.chamber.world.balls.filter((b) => !b.held).length);
    const more = amount < 0 ? amount : (amount * this.stats.fill) / balls;
    this.n.charge = Math.max(0, Math.min(GLOW, this.n.charge + more));
    if (!this.ready) this.wasReady = false;
    if (this.ready && !this.wasReady) {
      this.wasReady = true;
      this.bus.emit({ type: 'ready' });
    }
  }
  spark(value: number): void {
    this.n.sparks += value;
    while (this.sparks >= sparksFor(this.level)) {
      this.n.sparks -= sparksFor(this.level);
      this.n.level++;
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
    } else if (this.n.again > 0) {
      this.n.again--;
      this.rise(2);
    } else this.end(false);
  }

  private rise(halves: number): void {
    this.hearts = Math.min(this.maxHearts, halves);
    this.mercy = 3;
    this.bus.emit({ type: 'rise' });
  }

  felled(foe: Foe): void {
    const { n } = this;
    n.felled[foe.kind.id] = (n.felled[foe.kind.id] ?? 0) + 1;
    n.felledTotal++;
    n.kindness += 0.003 + 0.032 * this.hurt;
    if (n.kindness >= 1 && this.hurt > 0) {
      n.kindness = 0;
      this.chamber.drops.push(heart(foe.x, foe.y));
    }
    const every = Math.max(5, 14 - (this.relic('fang') - 1) * 3);
    if (this.relic('fang') && n.felledTotal % every === 0) this.mend(1);
    if (this.relic('anvil') && n.felledTotal % 12 === 0) {
      this.pack.fed += 0.05 * this.relic('anvil');
      this.stats = derive(this.pack);
    }
    if (foe.named) this.honour(foe, foe.named);
  }

  /** Whoever fells somebody with a name takes something home. */
  private honour(foe: Foe, id: NamedId): void {
    const { n } = this;
    n.named.push(id);
    this.addRelic(pickRelic(this.rng, this.stats, this.stage + 3, 'fine'), foe.x, foe.y);
    this.chamber.drops.push(heart(foe.x, foe.y));
    if (n.named.length < 3 || n.courted) return;
    n.courted = true;
    this.secret('court');
    this.chamber.soon(1.6, () => this.addRelic(pickRelic(this.rng, this.stats, this.stage + 3, 'epic'), this.chamber.size.centre, 420));
  }

  secret(id: SecretId): void {
    this.bus.emit({ type: 'secret', id });
  }

  /** Each secret keeps one coffer in every place. After that it is good for some gold. */
  reward(id: SecretId, x: number, y: number): void {
    this.secret(id);
    const { n, chamber } = this;
    if (n.coffers.includes(id)) throwOut(chamber, 'gold', x, y, 14 + this.stage * 2);
    else {
      n.coffers.push(id);
      coffer(chamber, x, y);
    }
  }

  wakeDoor(): void {
    const { chamber, n } = this;
    const free = chamber.size.gates.find(([x]) => !chamber.gates.some((g) => g.x === x));
    if (!free || n.doorWoken || chamber.waves.guardian) return;
    n.doorWoken = true;
    chamber.gates = [...chamber.gates, { x: free[0], y: free[1], reward: { kind: 'hidden' } }];
    chamber.heading = chamber.gates.length - 1;
    this.secret('hidden');
  }

  addRelic(id: RelicId, x = this.chamber.size.centre, y = 400): void {
    this.pack.relics.set(id, this.relic(id) + 1);
    if (id === 'tinheart') {
      this.n.maxHearts += 2;
      this.n.hearts += 2;
    }
    if (id === 'boot') this.chamber.boots++;
    if (id === 'anchor') this.chamber.anchors++;
    this.refresh();
    this.bus.emit({ type: 'relic', relic: id, x, y });
  }

  private refresh(): void {
    this.stats = derive(this.pack);
    this.chamber.drums = this.chamber.listens();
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
    chamber.chant = null;
    this.mend(this.boon('toad-bounty'));
    this.score(500 * (this.stage + 1));
    if (this.stage === STAGES - 1) {
      this.end(true);
      return;
    }
    chamber.gates = this.doors().map((reward, i, all) => {
      const places = all.length === 1 ? [1] : all.length === 2 ? [0, 2] : [0, 1, 2];
      const [x, y] = chamber.size.gates[places[i] as number] as readonly [number, number];
      return { x, y, reward };
    });
    ascend(chamber);
    this.bus.emit({ type: 'quiet', gates: chamber.gates });
  }

  private doors(): Reward[] {
    const { rng, stage } = this;
    const step = stage % CHAMBERS;
    if (step === CHAMBERS - 1) return onward(this.n.route).map((to): Reward => ({ kind: 'guardian', to }));
    const kinds: [Reward, number][] = [
      [{ kind: 'relic' }, 3],
      [{ kind: 'gold', amount: 45 + stage * 7 }, 1.2],
      [{ kind: 'heart', halves: 3 }, 0.5 + this.hurt * 4],
      [{ kind: 'market' }, this.gold > 45 ? 2 : 0.3],
      [{ kind: 'dread' }, stage >= 1 && step < CHAMBERS - 2 ? 1.6 : 0],
    ];
    const first: Reward = { kind: 'beast', beast: randomBeast(rng) };
    // Before a guardian there is always a place to rest and one to spend.
    if (step === CHAMBERS - 2) return rng.shuffle<Reward>([{ kind: 'heart', halves: 3 }, { kind: 'market' }, first]);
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
        this.mend(3);
        this.n.route.push(gate.reward.to);
        this.n.coffers = [];
        this.push({ source: 'guardian', beast: null, choices: offerRelics(rng, stats, stage + 4, 'rare') });
        break;
      case 'hidden':
        this.push({ source: 'guardian', beast: null, choices: offerRelics(rng, stats, stage + 6, 'rare') });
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
      this.bus.emit({
        type: 'blessed',
        boon: choice.boon,
        beast: BOONS[choice.boon].beasts[0] as BeastId,
        rarity: BOONS[choice.boon].slot === 'pact' ? 'legendary' : choice.held.rarity,
      });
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

  /** What a second look costs just now: nothing, for those who learnt it at the hearth. */
  get lookPrice(): number {
    return this.n.looks > 0 ? 0 : LOOK * (this.n.paid + 1);
  }

  /** Turns an offer down and asks for another. */
  look(): boolean {
    const { offer, n } = this;
    const price = this.lookPrice;
    if (!offer || offer.source === 'market' || this.gold < price) return false;
    if (n.looks > 0) n.looks--;
    else {
      n.gold -= price;
      n.paid++;
    }
    offer.choices =
      offer.choices[0]?.kind === 'boon'
        ? offerBoons(this.rng, this.pack, this.stats, this.stage, offer.beast)
        : offerRelics(this.rng, this.stats, this.stage, offer.source === 'guardian' ? 'rare' : 'common');
    return true;
  }

  private nextOffer(): void {
    this.offers.shift();
    if (this.offer) this.bus.emit({ type: 'offer', beast: this.offer.beast });
    else if (this.gate) this.onward();
  }

  private onward(): void {
    const dread = this.gate?.reward.kind === 'dread';
    this.gate = null;
    this.n.stage++;
    this.saved = this.save(dread);
    this.chamber = this.build(dread);
    this.bus.emit({ type: 'chamber', stage: this.stage });
  }

  private build(dread: boolean): Chamber {
    const waves = planWaves(this.rng, this.place, this.stage, this.toll, dread, this.visitor());
    const chamber = new Chamber(this, this.place, this.tableOf(this.stage), waves);
    const wick = (this.pack.talents.wick ?? 0) * 20;
    this.n.charge = Math.max(this.charge, wick);
    return chamber;
  }

  /** Now and then somebody with a name is about, and the longer nobody was, the likelier it is. */
  private visitor(): NamedId | null {
    const { n, rng } = this;
    if (n.stage < 1 || n.stage % CHAMBERS === CHAMBERS - 1) return null;
    const open = NAMED_LIST.filter((x) => !n.met.includes(x.id) && (x.home === null || x.home === this.place.id));
    if (!open.length || !rng.chance(0.03 + n.unmet * 0.045)) {
      n.unmet++;
      return null;
    }
    n.unmet = 0;
    // Those who live here come before those who only pass through.
    const { id } = rng.weighted(open, (x) => (x.home ? 2 : 1));
    n.met.push(id);
    return id;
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
    this.n.stage = stage;
    while (this.n.route.length <= stage / CHAMBERS) this.n.route.push(this.rng.pick(onward(this.n.route)));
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
    const embers = Math.round((this.stage * 3 + guardians * 14 + this.n.felledTotal / 12 + (won ? 30 : 0)) * (1 + this.toll * 0.2));
    this.tale = {
      won,
      score: this.points,
      stage: this.stage,
      seconds: this.seconds,
      felled: this.n.felledTotal,
      combo: this.n.bestCombo,
      embers,
      damage: this.n.damage,
      named: this.n.named,
    };
    this.bus.emit({ type: 'over', won });
  }
}

/** Slots a hero has filled, for the belt on the screen. */
export const slotOf = (id: BoonId): string => BOONS[id].slot;
