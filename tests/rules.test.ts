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
import { Run, STAGES, sparksFor } from '../src/game/run.ts';
import { derive, type Pack } from '../src/game/stats.ts';
import { EARLY, until } from '../src/game/systems/blasts.ts';
import { flipped } from '../src/game/systems/blessings.ts';
import { spawn } from '../src/game/systems/foes.ts';
import { BALL_RADIUS } from '../src/game/tables/shape.ts';
import { SHELLS } from '../src/game/tables/shells.ts';
import { newBall } from '../src/physics/ball.ts';
import { TOP_SPEED, World } from '../src/physics/world.ts';

const silent = { body: () => true, wall() {}, flipper() {} };

for (const shell of Object.values(SHELLS)) {
  test(`${shell.id}: a launched ball always comes into play`, () => {
    for (let power = 0; power <= 1; power += 0.1) {
      const world = new World(shell, silent);
      const ball = newBall(1, 600, 1096, BALL_RADIUS);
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
      const ball = newBall(1, x, 860, BALL_RADIUS);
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
      const ball = newBall(n, rng.range(100, 500), rng.range(440, 800), BALL_RADIUS);
      ball.vx = rng.range(-TOP_SPEED, TOP_SPEED);
      ball.vy = rng.range(-TOP_SPEED, TOP_SPEED);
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

test('two slings never play with a ball for ever', () => {
  for (const shell of Object.values(SHELLS)) {
    for (let n = 0; n < 12; n++) {
      const world = new World(shell, silent);
      const ball = newBall(1, 240 + n * 10, 860, BALL_RADIUS);
      ball.vx = n % 2 ? 900 : -900;
      world.balls = [ball];
      let seconds = 0;
      while (ball.y < 1000 && seconds < 20) {
        world.advance(1 / 60);
        seconds += 1 / 60;
      }
      assert.ok(seconds < 8, `${shell.id}: ${seconds.toFixed(1)} s between the slings`);
    }
  }
});

test('no ball lies still, and none bounces for minutes without a flipper', () => {
  // The bot leaves its hands on the bats; whatever keeps a ball from them for long is a trap.
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    let quiet = 0;
    let longest = 0;
    let listening: unknown = null;
    play(seed, 0.7, undefined, 400, (run) => {
      if (listening !== run) {
        listening = run;
        run.bus.on((e) => {
          if (e.type === 'shot' || e.type === 'drain' || e.type === 'chamber' || e.type === 'kickout') quiet = 0;
        });
      }
      quiet = run.chamber.waiting ? 0 : quiet + 1 / 60;
      longest = Math.max(longest, quiet);
    });
    assert.ok(longest < 40, `seed ${seed}: ${longest.toFixed(0)} s without a shot`);
  }
});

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

/** Brings a guardian's blow to the bats, and lets `hands` act on the way. */
function blow(hands: (run: Run, left: number) => void): { lost: number; events: GameEvent[] } {
  const run = new Run(newProfile(), 3);
  run.jump(4);
  const events: GameEvent[] = [];
  run.bus.on((e) => events.push(e));
  const c = run.chamber;
  const foe = spawn(c, 'gnarl', 298, 226);
  c.waves.begun = true;
  c.waves.groups = [];
  foe.blowIn = 0;
  const before = run.hearts;
  for (let i = 0; i < 900 && !events.some((e) => e.type === 'parry' || e.type === 'wound'); i++) {
    const [blast] = c.blasts;
    if (blast) hands(run, until(blast));
    run.tick();
  }
  return { lost: before - run.hearts, events };
}

test('a blow wounds idle hands, costs half when held off, and flies back when answered in time', () => {
  assert.equal(blow(() => {}).lost, 2);
  assert.equal(blow((run) => run.chamber.press(-1, true)).lost, 1);
  const answered = blow((run, left) => {
    if (left < EARLY / 2) run.chamber.press(1, true);
  });
  assert.equal(answered.lost, 0);
  assert.ok(answered.events.some((e) => e.type === 'parry'));
});

test('a stroke of the flipper hurts whoever has come furthest down, wherever the ball goes', () => {
  const run = new Run(newProfile(), 5);
  const c = run.chamber;
  c.waves.begun = true;
  c.waves.groups = [];
  const near = spawn(c, 'burrkin', 60, 700);
  spawn(c, 'burrkin', 300, 200);
  for (let i = 0; i < 80; i++) run.tick();
  const ball = c.addBall(248, 1000, 0, 0);
  flipped(c, ball, 1200, 0.6);
  assert.equal(c.missiles.length, 2);
  assert.equal(c.missiles[0]?.target, near.id);
  // The same stroke counts once.
  flipped(c, ball, 1200, 0.6);
  assert.equal(c.missiles.length, 2);
});

test('shots that meet nothing teach the ball where to go', () => {
  const bend = (dry: number): number => {
    const run = new Run(newProfile(), 5);
    const c = run.chamber;
    c.waves.begun = true;
    c.waves.groups = [];
    spawn(c, 'gnarl', 300, 226);
    for (let i = 0; i < 100; i++) run.tick();
    c.props.length = 0;
    for (const body of c.world.bodies) if (!('maxHp' in body)) c.world.bodies.delete(body);
    c.dry = dry;
    const ball = c.addBall(298, 900, 260, -1300);
    Object.assign(c.mind(ball), { flown: 0, met: false });
    for (let i = 0; i < 14; i++) run.tick();
    return ball.x;
  };
  assert.ok(bend(4) < bend(0) - 15, `${bend(4)} and ${bend(0)}`);
});

test('there is more than one way to mend', () => {
  const run = new Run(newProfile(), 9);
  run.hearts = 4;
  run.spark(sparksFor(1));
  assert.equal(run.level, 2);
  assert.equal(run.hearts, 5);
  run.present('any');
  run.decline('rest');
  assert.equal(run.hearts, 8);
  run.hearts = 4;
  for (let i = 0; i < 20; i++) run.chamber.ring(1);
  assert.ok(run.chamber.drops.some((d) => d.kind === 'heart'));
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
