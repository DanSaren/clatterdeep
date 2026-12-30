import type { Ball } from '../../physics/ball.ts';
import { type Chamber, SORE, TICK } from '../chamber.ts';
import type { PropState } from '../entities.ts';
import { pickRelic } from '../offers.ts';
import type { Prop, PropKind } from '../tables/shape.ts';
import { bumped } from './blessings.ts';
import { heart, throwOut } from './drops.ts';

const BODY: Record<PropKind, readonly [radius: number, bounce: number, kick: number]> = {
  bumper: [22, 0.42, 500],
  rune: [12, 0.45, 40],
  torch: [10, 0.5, 60],
  chest: [17, 0.4, 40],
  crack: [22, 0.45, 50],
};
const BLOWS = 4;

export const makeProps = (list: readonly Prop[], id: () => number): PropState[] =>
  list.map(({ kind, x, y }) => {
    const [r, bounce, kick] = BODY[kind];
    return { id: id(), kind, x, y, r, bounce, kick, done: false, hits: 0, touched: 9, resets: 0, woke: 0, free: false, gone: false };
  });

export const chestPrice = (c: Chamber): number =>
  Math.round(((26 + c.climb.stage * 5) * c.climb.stats.price) / (c.climb.relic('bottle') ? 2 : 1));

/** A rune that burns lies flat in the floor. */
export const isFlat = (prop: PropState): boolean => prop.kind === 'rune' && prop.done;

/** Says whether the ball bounces off. */
export function touchProp(c: Chamber, _ball: Ball, prop: PropState, _speed: number): boolean {
  const fresh = prop.touched > 0.12;
  prop.touched = 0;
  switch (prop.kind) {
    case 'bumper': {
      const times = c.climb.rng.chance(1 - 0.65 ** c.climb.relic('mirror')) ? 2 : 1;
      c.climb.bus.emit({ type: 'bumper', prop, ball: _ball });
      for (let i = 0; i < times; i++) {
        c.ring(40);
        c.climb.glow(2.4);
        c.shard(prop.x, prop.y, 1, 0.35);
        bumped(c, prop.x, prop.y);
      }
      return true;
    }
    case 'rune':
      if (prop.done) return false;
      wake(c, prop);
      return true;
    case 'torch':
      if (!prop.done && fresh) kindle(c, prop);
      return true;
    case 'chest':
      if (prop.done) return true;
      if (fresh) open(c, prop);
      return true;
    default:
      if (fresh) crack(c, prop);
      return !prop.gone;
  }
}

function wake(c: Chamber, prop: PropState): void {
  prop.done = true;
  prop.woke = c.time;
  c.ring(80);
  c.climb.glow(4);
  const bank = c.props.filter((p) => p.kind === 'rune');
  const all = bank.every((p) => p.done);
  c.climb.bus.emit({ type: 'rune', prop, all });
  if (!all) return;
  c.shard(prop.x, prop.y, 5, 1);
  c.climb.score(1000 * c.times);
  c.climb.glow(30);
  if (c.climb.hurt > SORE && !c.mended) {
    c.mended = true;
    c.drops.push(heart(prop.x, prop.y));
  }
  // Read from left to right, the way they were written.
  const read = [...bank].sort((a, b) => a.woke - b.woke).every((p, i, all) => i === 0 || p.x > (all[i - 1] as PropState).x);
  if (read) c.climb.reward('runes', prop.x + (prop.x < c.size.centre ? 70 : -70), prop.y + 60);
  throwOut(c, 'gold', prop.x, prop.y, 12 + c.climb.stage * 2);
  for (const p of bank) p.resets = 9;
}

function kindle(c: Chamber, prop: PropState): void {
  prop.done = true;
  prop.resets = 24;
  c.ring(60);
  const torches = c.props.filter((p) => p.kind === 'torch');
  const all = torches.every((p) => p.done);
  c.climb.bus.emit({ type: 'torch', prop, all });
  if (!all) return;
  // All of them at once: the table gives up what it hid.
  for (const p of torches) p.resets = 0;
  c.climb.reward('torches', c.size.seal[0], c.size.seal[1] - 48);
}

/** A chest rises out of the floor, and it asks for nothing. */
export function coffer(c: Chamber, x: number, y: number): void {
  const [r, bounce, kick] = BODY.chest;
  const chest: PropState = {
    id: c.nextId(),
    kind: 'chest',
    x,
    y,
    r,
    bounce,
    kick,
    done: false,
    hits: 0,
    touched: 9,
    resets: 0,
    woke: 0,
    free: true,
    gone: false,
  };
  c.props.push(chest);
  c.world.bodies.add(chest);
}

/** Nobody has to come back for what was already won. */
export function openCoffers(c: Chamber): void {
  for (const prop of c.props) if (prop.free && !prop.done) open(c, prop);
}

function open(c: Chamber, prop: PropState): void {
  const price = prop.free ? 0 : chestPrice(c);
  const opened = c.climb.gold >= price;
  c.climb.bus.emit({ type: 'chest', prop, opened, price });
  if (!opened) return;
  c.climb.gold -= price;
  prop.done = true;
  prop.resets = 2.5;
  c.ring(200);
  const relic = pickRelic(c.climb.rng, c.climb.stats, c.climb.stage, prop.free ? 'fine' : 'common');
  c.climb.addRelic(relic, prop.x, prop.y);
}

function crack(c: Chamber, prop: PropState): void {
  prop.hits++;
  const broke = prop.hits >= BLOWS;
  c.ring(50);
  c.climb.bus.emit({ type: 'crack', prop, broke });
  if (!broke) return;
  remove(c, prop);
  const { rng } = c.climb;
  const luck = rng.next();
  if (luck < 0.4) c.climb.reward('crack', prop.x, prop.y);
  else if (luck < 0.55) {
    c.climb.secret('crack');
    for (let i = 0; i < 2; i++) c.drops.push({ ...heart(prop.x, prop.y), vx: rng.range(-60, 60), vy: rng.range(-60, 60) });
  } else {
    c.climb.secret('crack');
    throwOut(c, 'gold', prop.x, prop.y, 40 + c.climb.stage * 5);
  }
}

function remove(c: Chamber, prop: PropState): void {
  prop.gone = true;
  c.world.bodies.delete(prop);
}

export function propsTick(c: Chamber): void {
  for (const prop of c.props) {
    prop.touched += TICK;
    if (prop.resets <= 0 || prop.gone) continue;
    prop.resets -= TICK;
    if (prop.resets > 0) continue;
    if (prop.kind === 'chest') remove(c, prop);
    else prop.done = false;
  }
  if (c.props.some((p) => p.gone)) c.props.splice(0, c.props.length, ...c.props.filter((p) => !p.gone));
}
