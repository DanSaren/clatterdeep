import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read, TUNES } from '../src/audio/score.ts';
import { Rng } from '../src/core/rng.ts';
import { play } from '../src/game/bot.ts';
import { BOON_LIST, BOONS, type BoonId } from '../src/game/content/boons.ts';
import { FOES } from '../src/game/content/foes.ts';
import { heroOf } from '../src/game/content/heroes.ts';
import { flip, LAIR, LAYOUTS, PLACES } from '../src/game/content/places.ts';
import { RELIC_LIST } from '../src/game/content/relics.ts';
import { TALENTS } from '../src/game/content/talents.ts';
import type { GameEvent } from '../src/game/events.ts';
import { offerBoons } from '../src/game/offers.ts';
import { newProfile } from '../src/game/profile.ts';
import { Run, STAGES } from '../src/game/run.ts';
import { derive, type Pack } from '../src/game/stats.ts';
import { spawn } from '../src/game/systems/foes.ts';
import { SHELLS } from '../src/game/tables/shells.ts';
import { newBall } from '../src/physics/ball.ts';
import { World } from '../src/physics/world.ts';

const silent = { body: () => true, wall() {}, flipper() {} };

for (const shell of Object.values(SHELLS)) {
  test(`${shell.id}: a launched ball always comes into play`, () => {
    for (let power = 0; power <= 1; power += 0.1) {
      const world = new World(shell, silent);
      const ball = newBall(1, 600, 1096, 13);
      ball.vy = -(1330 + 370 * power);
      world.balls = [ball];
      let inPlay = false;
      for (let i = 0; i < 360 && !inPlay; i++) {
        world.advance(1 / 60);
        inPlay = ball.x < 560;
      }
      assert.ok(inPlay, `power ${power.toFixed(1)} left the ball at ${ball.x}, ${ball.y}`);
    }
  });

  test(`${shell.id}: a raised flipper holds a ball still`, () => {
    for (const x of [90, 506]) {
      const world = new World(shell, silent);
      const ball = newBall(1, x, 860, 13);
      world.balls = [ball];
      for (const f of world.flippers) f.pressed = true;
      world.advance(5);
      assert.ok(ball.y < 1040 && Math.hypot(ball.vx, ball.vy) < 12, `ball at ${ball.x}, ${ball.y}`);
    }
  });

  test(`${shell.id}: balls never leave the table, whatever happens to them`, () => {
    const rng = new Rng(7);
    const world = new World(shell, silent);
    for (let n = 0; n < 40; n++) {
      const ball = newBall(n, rng.range(100, 500), rng.range(440, 800), 13);
      ball.vx = rng.range(-1700, 1700);
      ball.vy = rng.range(-1700, 1700);
      world.balls = [ball];
      for (let i = 0; i < 300; i++) {
        for (const f of world.flippers) f.pressed = i % 23 < 9;
        world.advance(1 / 60);
        if (ball.y > 1130) break;
        assert.ok(ball.x > 20 && ball.x < 622 && ball.y > 74, `ball ${n} got out at ${ball.x}, ${ball.y}`);
      }
    }
  });
}

test('every place for props is free of walls, on every table and either way round', () => {
  for (const shell of Object.values(SHELLS)) {
    const world = new World(shell, silent);
    for (const layout of [...LAYOUTS, LAIR].flatMap((l) => [l, flip(l)]))
      for (const prop of layout.props) {
        const spot = { x: prop.x, y: prop.y, r: 14 };
        assert.equal(world.fit(spot), false, `${prop.kind} of ${layout.name} at ${prop.x}, ${prop.y} on ${shell.id}`);
      }
  }
});

test('the same seed makes the same climb', () => {
  const a = play(11, 0.8, undefined, 200);
  const b = play(11, 0.8, undefined, 200);
  assert.equal(a.points, b.points);
  assert.equal(a.stage, b.stage);
});

test('a guardian that is hit hard enough drops its blow', () => {
  const run = new Run(newProfile(), 3);
  run.jump(4);
  const events: GameEvent[] = [];
  run.bus.on((e) => events.push(e));
  const c = run.chamber;
  const foe = spawn(c, 'gnarl', 298, 226);
  c.waves.begun = true;
  while (foe.state !== 'winds' && run.seconds < 60) run.tick();
  c.harm(foe, foe.maxHp * 0.1, 'iron');
  run.tick();
  run.tick();
  assert.ok(events.some((e) => e.type === 'staggered'));
  assert.ok(!events.some((e) => e.type === 'blow' && e.foe === foe));
});

test('one blessing fits in a slot, and offers never repeat themselves', () => {
  const pack: Pack = {
    hero: heroOf('warden'),
    talents: {},
    relics: new Map(),
    boons: new Map([['ram-strike', { rarity: 'common', level: 1 }]]),
    fed: 0,
  };
  const rng = new Rng(5);
  for (let i = 0; i < 300; i++) {
    const offer = offerBoons(rng, pack, derive(pack), 3, null);
    const ids = offer.map((c) => (c.kind === 'boon' ? c.boon : ''));
    assert.equal(new Set(ids).size, 3);
    for (const c of offer)
      if (c.kind === 'boon' && BOONS[c.boon].slot === 'strike' && c.boon !== 'ram-strike') assert.equal(c.replaces, 'ram-strike');
    assert.ok(!offer.some((c) => c.kind === 'boon' && BOONS[c.boon].slot === 'pact'));
  }
});

test('every blessing works in a real chamber', () => {
  for (const { id } of BOON_LIST) {
    const run = play(21, 0.9, undefined, 0);
    run.pack.boons.set(id as BoonId, { rarity: 'epic', level: 3 });
    // Pacts need the beasts they join.
    for (const beast of BOONS[id].beasts)
      if (BOONS[id].slot === 'pact') run.pack.boons.set(`${beast}-strike` as BoonId, { rarity: 'rare', level: 2 });
    run.stats = derive(run.pack);
    const c = run.chamber;
    c.pull(true);
    for (let i = 0; i < 20; i++) run.tick();
    c.pull(false);
    for (let i = 0; i < 900 && !run.tale; i++) {
      if (run.offer) run.pick(0);
      c.press(-1, i % 40 < 12);
      c.press(1, i % 40 < 12);
      if (i % 200 === 0) c.nudge(1);
      run.tick();
    }
    assert.ok(Number.isFinite(run.points) && run.points > 0, id);
    for (const ball of run.chamber.world.balls) assert.ok(Number.isFinite(ball.x + ball.y), id);
  }
});

test('hearts: a wound, a moment of mercy, a quill, and the end', () => {
  const run = new Run(newProfile(), 1);
  run.addRelic('quill');
  const full = run.hearts;
  run.wound(2);
  run.wound(2);
  assert.equal(run.hearts, full - 2);
  run.hearts = 1;
  for (let i = 0; i < 70; i++) run.tick();
  run.wound(2);
  assert.equal(run.tale, null);
  assert.equal(run.relic('quill'), 0);
  assert.equal(run.hearts, 6);
  for (let i = 0; i < 200; i++) run.tick();
  run.hearts = 1;
  run.wound(2);
  assert.equal((run as Run).tale?.won, false);
});

test('the content hangs together', () => {
  assert.equal(PLACES.length * 5, STAGES);
  for (const place of PLACES) {
    assert.ok(FOES[place.guardian].guardian);
    for (const id of place.foes) assert.ok(FOES[id].hp > 0);
  }
  assert.equal(new Set(RELIC_LIST.map((r) => r.id)).size, RELIC_LIST.length);
  for (const t of TALENTS) for (let i = 1; i <= t.costs.length; i++) assert.ok(t.text(i).length > 8);
});

test('every line of a tune has the same length', () => {
  for (const [place, tune] of Object.entries(TUNES)) {
    const { steps } = read(tune.lead.line);
    assert.equal(read(tune.second.line).steps, steps, place);
    assert.equal(read(tune.bass).steps, steps, place);
    for (const bar of [tune.drum, tune.tap, tune.shake, tune.bell]) assert.equal(steps % bar.split(' ').length, 0, place);
  }
});
