import type { Rng } from '../core/rng.ts';
import { clamp } from '../core/vec.ts';
import { type Ball, newBall, RailTrack } from '../physics/ball.ts';
import type { Flipper } from '../physics/flipper.ts';
import { type Body, World } from '../physics/world.ts';
import type { BoonId } from './content/boons.ts';
import { flip, LAIR, LAYOUTS, laid, type Place } from './content/places.ts';
import type { RelicId } from './content/relics.ts';
import type { SecretId } from './content/secrets.ts';
import type { Blast, Drop, Foe, Gate, Lanternfly, Missile, Patch, PropState } from './entities.ts';
import type { Bus, Element } from './events.ts';
import type { Stats } from './stats.ts';
import { veer } from './systems/ascent.ts';
import { ballsTick, launchBall } from './systems/balls.ts';
import { blastsTick } from './systems/blasts.ts';
import * as blessings from './systems/blessings.ts';
import { dropsTick, heart, scatter } from './systems/drops.ts';
import { foesTick } from './systems/foes.ts';
import { missilesTick } from './systems/missiles.ts';
import { knocked, untouched } from './systems/named.ts';
import { isFlat, makeProps, propsTick, touchProp } from './systems/props.ts';
import { type Chant, drum, rhythmTick, solo } from './systems/rhythm.ts';
import { flyTick } from './systems/secrets.ts';
import { type Waves, wavesTick } from './systems/waves.ts';
import type { Shell, Size } from './tables/shape.ts';
import { SHELLS, type TableId } from './tables/shells.ts';

/** What the climb lends to each chamber: the hero's strength, purse and hearts. */
export interface Climb {
  readonly bus: Bus;
  readonly rng: Rng;
  readonly stats: Stats;
  readonly stage: number;
  readonly toll: number;
  /** Seconds climbed so far; the deep wakes with it. */
  readonly seconds: number;
  readonly heroId: string;
  /** What the player asked for: more room in every rhythm, and a plunger that minds itself. */
  readonly ease: boolean;
  readonly launches: boolean;
  gold: number;
  /** Share of the hearts that is missing. */
  readonly hurt: number;
  /** Empty half hearts. */
  readonly missing: number;
  boon(id: BoonId): number;
  relic(id: RelicId): number;
  spark(value: number): void;
  earn(gold: number): void;
  glow(amount: number): void;
  wound(halves: number): void;
  mend(halves: number): void;
  felled(foe: Foe): void;
  secret(id: SecretId): void;
  /** A secret that keeps a coffer. */
  reward(id: SecretId, x: number, y: number): void;
  /** One of the three doors that was shut. */
  wakeDoor(): void;
  addRelic(id: RelicId, x: number, y: number): void;
  tally(element: Element, amount: number): void;
  score(points: number): void;
  visitShrine(): void;
  enter(gate: Gate): void;
}

/** What a flipper or a blessing has put on a ball. */
export interface Mind {
  charged: boolean;
  sprung: boolean;
  trail: number;
  plough: number;
  /** Seconds since a flipper struck it, and whether it has met anything since. */
  flown: number;
  met: boolean;
  /** Where it was last seen to move, and how long ago. */
  x: number;
  y: number;
  still: number;
}

const isGone = (foe: Foe): boolean => foe.gone;
export const TICK = 1 / 60;
/** The mountain only pities those who have lost a good part of their hearts. */
export const SORE = 0.4;
/** Hits in a row at which the mountain answers. */
export const PEALS = [10, 20, 35, 50, 75, 100, 150, 200] as const;

/** One table with everything that happens on it. */
export class Chamber {
  readonly climb: Climb;
  readonly place: Place;
  readonly shell: Shell;
  readonly size: Size;
  readonly world: World;
  readonly track: RailTrack;
  readonly layoutName: string;
  readonly props: PropState[];
  foes: readonly Foe[] = [];
  drops: Drop[] = [];
  missiles: Missile[] = [];
  patches: Patch[] = [];
  blasts: Blast[] = [];
  gates: Gate[] = [];
  readonly minds = new Map<number, Mind>();
  waves: Waves;
  phase: 'play' | 'quiet' | 'leaving' = 'play';
  time = 0;
  /** Seconds since the last foe fell and the gates opened. */
  quiet = 0;
  /** The ball waiting on the plunger, and how far it is drawn. */
  waiting: Ball | null = null;
  draw = 0;
  drawing = false;
  autoLaunch = 0;
  /** Seconds in which a fall costs nothing. */
  safe = 0;
  combo = 0;
  comboLeft = 0;
  bestCombo = 0;
  /** Shots in a row that met nothing: the light leans towards what they missed. */
  dry = 0;
  /** Seconds since each side's flippers were raised. */
  readonly raised: [number, number] = [9, 9];
  /** Bulwark and Snowdrift. */
  bulwark = 0;
  /** What is being sung, by them or by us. */
  chant: Chant | null = null;
  /** Strokes of both hands in turn, in time. */
  readonly cadence = { count: 0, side: 0, since: 9 };
  /** Whether anybody listens to the drumming. */
  drums: boolean;
  /** Hits since the last launch, and when a bumper was last struck. */
  fresh = 9;
  bumpedAt = -9;
  anchors: number;
  mended = false;
  hopped = false;
  whirled = false;
  hundred = false;
  fly: Lanternfly | null = null;
  readonly flyAt: number;
  /** The door the ball is falling towards, and how often both hands have knocked in turn since. */
  heading = 0;
  knocks = 0;
  knocked = 0;
  /** Passes of each spinner. */
  readonly whirls: number[][] = [];
  /** A ball in somebody's teeth. */
  grip: { foe: Foe; ball: Ball; left: number } | null = null;
  drift = 0;
  /** Seconds each flipper is stuck. */
  readonly gummed: number[];
  tilt = 0;
  tilted = 0;
  nudgeIn = 0;
  boots: number;
  hide: number;
  arrows = 0;
  twinned = false;
  /** Shut unless a blessing is owed: then nothing gets in, and nothing is held up. */
  readonly shutter: Body;
  shrineHolds: { ball: Ball; left: number } | null = null;
  private ids = 1;
  private later: { left: number; act: () => void }[] = [];

  constructor(climb: Climb, place: Place, table: TableId, waves: Waves) {
    this.climb = climb;
    this.place = place;
    this.shell = SHELLS[table];
    this.size = this.shell.size;
    this.waves = waves;
    this.world = new World(this.shell, {
      solid: (ball, body) => {
        if (body === this.shutter) return true;
        if (!('maxHp' in body)) return !isFlat(body as PropState);
        const foe = body as Foe;
        return foe.state !== 'digs' && !blessings.ploughs(this.mind(ball), foe);
      },
      body: (ball, body, speed) => {
        if (body === this.shutter) {
          this.climb.bus.emit({ type: 'shutter', x: body.x, y: body.y });
          this.climb.glow(1.5);
          this.meet(ball);
          return true;
        }
        const foe = body as Foe;
        this.meet(ball);
        if (!('maxHp' in foe)) return touchProp(this, ball, body as PropState, speed);
        if (foe.state !== 'digs' && untouched(this, foe)) return this.glance(foe, ball);
        const before = foe.hp;
        const bounces = blessings.strike(this, ball, foe, speed);
        if (foe.hp < before) knocked(this, ball, foe);
        return bounces;
      },
      wall: (ball, _, speed, kicked) => {
        if (kicked) {
          this.climb.bus.emit({ type: 'sling', x: ball.x, y: ball.y, side: ball.x < this.size.centre ? -1 : 1 });
          this.climb.score(10);
          this.climb.glow(0.6);
          if (ball.slung < 4) this.shard(ball.x, ball.y, 1, 0.2);
        } else if (speed > 220) this.climb.bus.emit({ type: 'wall', x: ball.x, y: ball.y, speed });
      },
      flipper: (ball, flipper, speed, at) => {
        if (Math.abs(flipper.omega) > 4) blessings.flipped(this, ball, speed, at);
      },
    });
    this.world.flipperPower = climb.stats.flippers;
    this.track = new RailTrack(this.shell.rail);
    const plain = waves.guardian ? LAIR : climb.rng.pick(LAYOUTS);
    const layout = laid(!waves.guardian && climb.rng.chance(0.5) ? flip(plain) : plain, this.shell);
    this.layoutName = layout.name;
    this.props = makeProps(layout.props, () => this.nextId());
    for (const prop of this.props) this.world.bodies.add(prop);
    const [x, y] = this.shell.shrine;
    this.shutter = { x, y: y + 6, r: 17, bounce: 0.75, kick: 160 };
    this.world.bodies.add(this.shutter);
    this.gummed = this.world.flippers.map(() => 0);
    this.boots = climb.relic('boot');
    this.hide = climb.boon('toad-gift');
    this.anchors = climb.relic('anchor');
    this.drums = this.listens();
    this.flyAt = !waves.guardian && climb.rng.chance(0.3) ? climb.rng.range(12, 34) : -1;
    this.newBallWaiting();
  }

  nextId(): number {
    return this.ids++;
  }

  newBallWaiting(auto = false): void {
    const ball = newBall(this.nextId(), ...this.size.launch, this.climb.stats.ball);
    ball.held = true;
    this.world.balls.push(ball);
    this.waiting = ball;
    this.draw = 0;
    this.autoLaunch = auto ? 0.7 : 0;
  }

  /** Another ball in the middle of play. */
  addBall(x: number, y: number, vx: number, vy: number): Ball {
    const ball = newBall(this.nextId(), x, y, this.climb.stats.ball);
    ball.vx = vx;
    ball.vy = vy;
    this.world.balls.push(ball);
    return ball;
  }

  mind(ball: Ball): Mind {
    let mind = this.minds.get(ball.id);
    if (!mind) {
      mind = { charged: false, sprung: false, trail: 0, plough: 0, flown: 9, met: true, x: ball.x, y: ball.y, still: 0 };
      this.minds.set(ball.id, mind);
    }
    return mind;
  }

  tick(): void {
    this.time += TICK;
    rhythmTick(this);
    this.due();
    if (this.phase === 'quiet') this.quiet += TICK;
    this.fade();
    this.world.spirit = 1 + Math.min(0.16, this.combo * 0.005);
    for (const key of ['safe', 'bulwark', 'drift', 'nudgeIn', 'tilted'] as const) this[key] = Math.max(0, this[key] - TICK);
    this.tilt = Math.max(0, this.tilt - 0.14 * TICK);
    for (let i = 0; i < this.gummed.length; i++) this.gummed[i] = Math.max(0, (this.gummed[i] as number) - TICK);
    wavesTick(this);
    foesTick(this);
    blastsTick(this);
    blessings.tick(this);
    this.world.advance(TICK);
    ballsTick(this);
    missilesTick(this);
    dropsTick(this);
    propsTick(this);
    flyTick(this);
  }

  /** Combos end by themselves. Where somebody hushes them they end sooner, with a choir they only grow quieter. */
  private fade(): void {
    if (this.comboLeft <= 0 || this.chant) return;
    const hushed = this.foes.some((f) => f.kind.hushes && !f.gone && f.state !== 'digs');
    this.comboLeft -= TICK * (hushed ? 2 : 1);
    if (hushed) this.climb.glow(-3 * TICK);
    if (this.comboLeft > 0) return;
    this.combo = this.climb.relic('choir') && this.combo > 5 ? Math.floor(this.combo / 2) : 0;
    if (this.combo) this.comboLeft = this.climb.stats.comboTime;
  }

  /** Lets something happen in a moment. */
  soon(seconds: number, act: () => void): void {
    this.later.push({ left: seconds, act });
  }

  private due(): void {
    if (this.chant || !this.later.length) return;
    for (const l of this.later) l.left -= TICK;
    if (!this.later.some((l) => l.left <= 0)) return;
    const now = this.later.filter((l) => l.left <= 0);
    this.later = this.later.filter((l) => l.left > 0);
    for (const l of now) l.act();
  }

  /** Whatever was still to happen here happens now, before the door shuts behind us. */
  settle(): void {
    const { later } = this;
    this.later = [];
    for (const l of later) l.act();
  }

  /** Whether somebody is there who cares for drumming. */
  listens(): boolean {
    const { climb } = this;
    return climb.heroId === 'tambour' || (['hare-flip', 'ram-hare', 'owl-hare', 'toad-hare'] as const).some((id) => climb.boon(id) > 0);
  }

  drummed(x: number, y: number): void {
    blessings.drummed(this, x, y);
  }
  thrownBack(): void {
    blessings.answered(this);
  }

  /** It rings, but nobody is hurt. */
  private glance(foe: Foe, ball: Ball): boolean {
    if (foe.hurt > 0.2) this.climb.bus.emit({ type: 'glance', foe, x: (ball.x + foe.x) / 2, y: (ball.y + foe.y) / 2, broke: false });
    foe.hurt = 0;
    return true;
  }

  /** Opens or shuts the shrine. */
  bless(owed: boolean): void {
    if (owed && !this.shrineHolds) this.world.bodies.delete(this.shutter);
    else if (!owed && !this.shrineHolds) this.world.bodies.add(this.shutter);
  }

  // What hands do.

  press(side: -1 | 1, down: boolean): void {
    let moved = false;
    this.world.flippers.forEach((flipper, i) => {
      if (flipper.spec.side !== side) return;
      const can = down && this.tilted <= 0 && (this.gummed[i] as number) <= 0;
      if (flipper.pressed !== can) moved = true;
      flipper.pressed = can;
    });
    if (moved && down) {
      this.raised[side < 0 ? 0 : 1] = 0;
      if (this.phase === 'quiet') veer(this, side);
      else drum(this, side);
    }
    if (moved) this.climb.bus.emit({ type: 'flip', side, up: down });
  }

  /** The same button draws the plunger; letting go launches. */
  pull(down: boolean): boolean {
    if (!this.waiting) return false;
    if (this.chant) return true;
    if (!down && this.drawing) launchBall(this, this.draw);
    this.drawing = down && this.waiting !== null;
    return true;
  }

  nudge(dx: number): void {
    if (this.chant || this.nudgeIn > 0 || this.tilted > 0 || this.phase === 'leaving') return;
    this.nudgeIn = 0.45;
    this.tilt += 0.36 * this.climb.stats.tilt;
    const lift = this.climb.boon('toad-nudge') ? 1.45 : 1;
    const free = this.world.balls.filter((b) => !b.held && !b.ride);
    for (const ball of free) {
      ball.vy -= 250 * lift;
      ball.vx += dx * 190;
    }
    this.climb.bus.emit({ type: 'nudge', dx, dy: -1 });
    if (this.tilt >= 1) {
      this.tilt = 0.4;
      this.tilted = 2.6;
      for (const flipper of this.world.flippers) flipper.pressed = false;
      this.climb.bus.emit({ type: 'tilt' });
    } else if (free.length) blessings.nudged(this, free);
  }

  ability(): void {
    const { heroId, bus } = this.climb;
    bus.emit({ type: 'ability', hero: heroId });
    if (heroId === 'tambour') this.chant = solo(this);
    else if (heroId === 'warden') this.bulwark = 9;
    else if (heroId === 'fletcher') this.arrows += 12;
    else {
      const from = this.world.balls.find((b) => !b.held && !b.ride) ?? { x: this.size.centre, y: 300 };
      this.addBall(from.x - 14, from.y - 8, -260, -420);
      this.addBall(from.x + 14, from.y - 8, 260, -420);
      this.safe = Math.max(this.safe, 4);
    }
  }

  // What systems share.

  /** Asked for many times a tick. The list itself never changes, so whoever walks along it may strike down whom they meet. */
  get living(): readonly Foe[] {
    return this.foes.some(isGone) ? this.foes.filter((f) => !f.gone) : this.foes;
  }

  /** Anything that keeps the ball ringing. */
  ring(points: number): void {
    this.combo++;
    this.comboLeft = this.climb.stats.comboTime;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.climb.score(points * this.times);
    this.climb.bus.emit({ type: 'combo', count: this.combo });
    blessings.rang(this);
    const tier = PEALS.indexOf(this.combo as (typeof PEALS)[number]);
    if (tier >= 0) this.peal(tier);
  }

  /** A long run of hits lets the whole mountain ring. */
  private peal(tier: number): void {
    const from = this.world.balls.find((b) => !b.held) ?? { x: this.size.centre, y: 600 };
    this.climb.bus.emit({ type: 'peal', tier, count: this.combo, x: from.x, y: from.y });
    this.climb.glow(5 + tier * 4);
    this.shard(from.x, from.y, Math.min(9, 3 + tier), 0.8);
    this.climb.glow(50 * this.climb.relic('bellows'));
    if (this.combo === 100 && !this.hundred) {
      this.hundred = true;
      this.climb.reward('hundred', this.size.seal[0], this.size.seal[1] - 48);
    }
    // Once in a chamber a long run is worth more than light.
    if (tier > 1 && this.climb.hurt > SORE && !this.mended) {
      this.mended = true;
      this.drops.push(heart(from.x, from.y));
    }
  }

  /** A level gained breaks out of the ball as light. */
  surge(): void {
    const from = this.world.balls.find((b) => !b.held) ?? { x: this.size.centre, y: 700 };
    const r = 170;
    this.climb.bus.emit({ type: 'surge', x: from.x, y: from.y, r });
    for (const foe of this.living)
      if (Math.hypot(foe.x - from.x, foe.y - from.y) < r + foe.r) this.harm(foe, this.climb.stats.might, 'lamp');
  }

  /** The ball has met something worth meeting. */
  meet(ball: Ball): void {
    this.mind(ball).met = true;
    this.dry = 0;
  }

  /** Sends something of ours through the air. Without a foe in mind it finds one by itself. */
  fling(element: Element, x: number, y: number, damage: number, foe: Foe | null, vx: number, vy: number): void {
    this.missiles.push({ ours: true, element, x, y, vx, vy, damage, target: foe?.id ?? 0, age: 0, gone: false });
  }

  /** Score is multiplied by the combo, up to tenfold. */
  get times(): number {
    return 1 + Math.min(9, Math.floor(this.combo / (this.climb.relic('oil') ? 7 : 10)));
  }

  /** Every wound a foe takes goes through here. */
  harm(foe: Foe, amount: number, element: Element, direct = false, crit = false): void {
    if (foe.gone || foe.state === 'digs') return;
    let hurt = amount;
    // Through a shut book, or a queen who is not impressed, hardly anything passes.
    if (!direct && amount < 1e6 && untouched(this, foe)) hurt *= 0.25;
    if (foe.frozen > 0 || foe.chill > 0) {
      hurt *= 1 + this.climb.boon('owl-gift');
      if (element === 'storm') hurt *= 1 + this.climb.boon('ram-owl');
    }
    if (foe.frozen > 0) hurt *= 1.25;
    // An open mouth is a soft one.
    if (foe.state === 'winds') hurt *= 1.5;
    foe.hp -= hurt;
    foe.taken += hurt;
    foe.hurt = 0;
    // The shears need no second look.
    if (!foe.kind.guardian && foe.hp > 0 && this.climb.relic('shears') && foe.hp < foe.maxHp / 6) foe.hp = 0;
    this.climb.tally(element, hurt);
    this.climb.bus.emit({ type: 'hit', foe, x: foe.x, y: foe.y, amount: hurt, crit, element, direct });
    if (foe.hp <= 0) this.fell(foe, element);
  }

  private fell(foe: Foe, element: Element): void {
    const kept =
      !foe.named &&
      !foe.kind.guardian &&
      this.foes.some((f) => f.named === 'sexton' && !f.gone && Math.hypot(f.x - foe.x, f.y - foe.y) < 270);
    if ((foe.kind.rises || kept) && !foe.risen) {
      foe.risen = true;
      foe.state = 'lies';
      foe.t = 0;
      foe.hp = foe.maxHp * 0.25;
      this.climb.bus.emit({ type: 'lies', foe });
      return;
    }
    foe.gone = true;
    this.world.bodies.delete(foe);
    this.climb.score(Math.round(foe.maxHp * 5) * this.times);
    scatter(this, foe);
    this.climb.felled(foe);
    this.climb.bus.emit({ type: 'fall', foe, element });
    blessings.fell(this, foe, element);
  }

  /** Hurts everything within a circle. */
  burst(x: number, y: number, r: number, damage: number, element: Element, not?: Foe): void {
    this.climb.bus.emit({ type: 'burst', x, y, r, element });
    for (const foe of this.living) if (foe !== not && Math.hypot(foe.x - x, foe.y - y) < r + foe.r) this.harm(foe, damage, element);
  }

  /** The table fights too: bumpers, spinners and the track send rune shards after the nearest foes. */
  shard(x: number, y: number, count: number, share: number): void {
    const struck = new Set<Foe>();
    for (let i = 0; i < count; i++) {
      const foe = this.nearest(x, y, struck) ?? this.nearest(x, y);
      if (!foe) return;
      struck.add(foe);
      this.fling('rune', x, y, this.climb.stats.might * share, foe, this.climb.rng.range(-240, 240), -260);
    }
  }

  nearest(x: number, y: number, not: ReadonlySet<Foe> = new Set(), within = 1e9): Foe | null {
    let best: Foe | null = null;
    let least = within;
    for (const foe of this.foes) {
      if (foe.gone || foe.state === 'digs' || not.has(foe)) continue;
      const d = Math.hypot(foe.x - x, foe.y - y);
      if (d < least) {
        least = d;
        best = foe;
      }
    }
    return best;
  }

  /** The foe that is nearest to doing harm. */
  lowest(not: ReadonlySet<Foe> = new Set()): Foe | null {
    let best: Foe | null = null;
    for (const foe of this.foes) if (!foe.gone && foe.state !== 'digs' && !not.has(foe) && (!best || foe.y > best.y)) best = foe;
    return best;
  }

  /** The middle of a flipper, for things that aim at it. */
  flipperPoint(i: number): { x: number; y: number } {
    const flipper = this.world.flippers[i] as Flipper;
    const { x, y, length } = flipper.spec;
    return { x: x + Math.cos(flipper.angle) * length * 0.55, y: y + Math.sin(flipper.angle) * length * 0.55 };
  }

  gum(i: number): void {
    this.gummed[i] = Math.max(this.gummed[i] as number, 2.4);
    (this.world.flippers[i] as Flipper).pressed = false;
    this.climb.bus.emit({ type: 'gummed', flipper: i });
  }

  hold(ball: Ball, x: number, y: number): void {
    ball.held = true;
    ball.x = x;
    ball.y = y;
    ball.vx = 0;
    ball.vy = 0;
  }

  /** How loud things are, for the music: 0 calm to 1 wild. */
  get heat(): number {
    if (this.phase !== 'play') return 0;
    return clamp(this.living.length * 0.05 + this.combo * 0.02 + (this.waves.guardian ? 0.5 : 0), 0, 1);
  }
}
