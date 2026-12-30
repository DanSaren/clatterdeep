import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read, TUNES } from '../src/audio/score.ts';
import { Rng } from '../src/core/rng.ts';
import { play } from '../src/game/bot.ts';
import { BOON_LIST, BOONS, type BoonId } from '../src/game/content/boons.ts';
import { FOES } from '../src/game/content/foes.ts';
import { heroOf } from '../src/game/content/heroes.ts';
import { NAMED_LIST } from '../src/game/content/named.ts';
import { CHAMBERS, flip, LAIR, LAYOUTS, LEGS, laid, onward, PLACE_LIST, STAGES } from '../src/game/content/places.ts';
import { RELIC_LIST } from '../src/game/content/relics.ts';
import { TALENTS } from '../src/game/content/talents.ts';
import type { GameEvent } from '../src/game/events.ts';
import { offerBoons } from '../src/game/offers.ts';
import { newProfile } from '../src/game/profile.ts';
import { Run, sparksFor } from '../src/game/run.ts';
import { derive, type Pack } from '../src/game/stats.ts';
import { launchSpeed } from '../src/game/systems/balls.ts';
import { EARLY, until } from '../src/game/systems/blasts.ts';
import { flipped } from '../src/game/systems/blessings.ts';
import { throwOut } from '../src/game/systems/drops.ts';
import { spawn } from '../src/game/systems/foes.ts';
import { notes } from '../src/game/systems/rhythm.ts';
import { BALL_RADIUS, type Shell } from '../src/game/tables/shape.ts';
import { SHELLS } from '../src/game/tables/shells.ts';
import { type Ball, newBall } from '../src/physics/ball.ts';
import { TOP_SPEED, World } from '../src/physics/world.ts';

const silent = { solid: () => true, body: () => true, wall() {}, flipper() {} };

const TABLES: Shell[] = Object.values(SHELLS);

for (const shell of TABLES) {
  const { size } = shell;
  test(`${shell.id}: a launched ball always comes into play`, () => {
    for (let power = 0; power <= 1; power += 0.1) {
      const world = new World(shell, silent);
      const ball = newBall(1, ...size.launch, BALL_RADIUS);
      ball.vy = -launchSpeed(size, power);
      world.balls = [ball];
      let inPlay = false;
      for (let i = 0; i < 480 && !inPlay; i++) {
        world.advance(1 / 60);
        inPlay = ball.x < size.right - 12;
      }
      assert.ok(inPlay, `power ${power.toFixed(1)} left the ball at ${ball.x}, ${ball.y}`);
    }
  });

  test(`${shell.id}: a raised flipper holds a ball still`, () => {
    for (const x of [90, size.right - 66]) {
      const world = new World(shell, silent);
      const ball = newBall(1, x, size.hearth + 60 - size.dx / 4, BALL_RADIUS);
      world.balls = [ball];
      for (const f of world.flippers) f.pressed = true;
      world.advance(6);
      assert.ok(ball.y < size.line + 36 && Math.hypot(ball.vx, ball.vy) < 12, `ball at ${ball.x}, ${ball.y}`);
    }
  });

  test(`${shell.id}: balls never leave the table, whatever happens to them`, () => {
    const rng = new Rng(7);
    const world = new World(shell, silent);
    for (let n = 0; n < 40; n++) {
      const ball = newBall(n, rng.range(110, size.right - 80), rng.range(440, size.hearth), BALL_RADIUS);
      ball.vx = rng.range(-TOP_SPEED, TOP_SPEED);
      ball.vy = rng.range(-TOP_SPEED, TOP_SPEED);
      world.balls = [ball];
      for (let i = 0; i < 300; i++) {
        for (const f of world.flippers) f.pressed = i % 23 < 9;
        world.advance(1 / 60);
        if (ball.y > size.drain - 20) break;
        assert.ok(ball.x > 20 && ball.x < size.lane + 38 && ball.y > 74, `ball ${n} got out at ${ball.x}, ${ball.y}`);
      }
    }
  });
}

test('two slings never play with a ball for ever', () => {
  for (const shell of TABLES) {
    const { centre, hearth } = shell.size;
    for (let n = 0; n < 12; n++) {
      const world = new World(shell, silent);
      const ball = newBall(1, centre - 58 + n * 10, hearth + 60, BALL_RADIUS);
      ball.vx = n % 2 ? 900 : -900;
      world.balls = [ball];
      let seconds = 0;
      while (ball.y < hearth + 200 && seconds < 20) {
        world.advance(1 / 60);
        seconds += 1 / 60;
      }
      assert.ok(seconds < 8, `${shell.id}: ${seconds.toFixed(1)} s between the slings`);
    }
  }
});

test('when the last foe falls, the ball turns at once and falls up to a door, wherever it is', () => {
  const rng = new Rng(11);
  for (const [stage, route] of [
    [0, ['moss']],
    [1, ['moss']],
    [6, ['moss', 'garden']],
    [11, ['moss', 'library', 'forge']],
    [16, ['moss', 'garden', 'forge', 'frost']],
  ] as const)
    for (let n = 0; n < 12; n++) {
      const run = new Run(newProfile(), 50 + n);
      run.n.route = [...route];
      run.jump(stage);
      const c = run.chamber;
      const ball = c.waiting as Ball;
      // Every third time nothing is in play yet.
      if (n % 3) {
        c.waiting = null;
        ball.held = false;
        ball.x = rng.range(70, c.size.right - 50);
        ball.y = rng.range(200, c.size.drain - 60);
        ball.vx = rng.range(-1500, 1500);
        ball.vy = rng.range(-1500, 1500);
      }
      let [vx, vy] = [0, 0];
      run.bus.on((e) => {
        if (e.type === 'quiet') [vx, vy] = [ball.vx, ball.vy];
      });
      run.jump(stage, true);
      assert.equal(c.phase, 'quiet');
      assert.ok(ball.rising);
      let ticks = 0;
      if (ball.y < c.size.hearth && ball.x > 150 && ball.x < c.size.right - 150) {
        run.tick();
        assert.ok(Math.hypot(ball.vx - vx, ball.vy - vy) < 110, `it keeps the swing it had: ${vx},${vy} to ${ball.vx},${ball.vy}`);
      }
      while (c.phase === 'quiet') {
        const [x, y, v] = [ball.x, ball.y, Math.hypot(ball.vx, ball.vy)];
        run.tick();
        ticks++;
        assert.ok(ticks < 240, `${c.shell.id} ${n}: still under way at ${ball.x}, ${ball.y}`);
        if (c.phase === 'quiet') assert.ok(Math.hypot(ball.x - x, ball.y - y) < v / 60 + 4, 'it never jumps');
      }
      assert.ok(run.offer !== null || run.stage > stage);
    }
});

test('a stroke of a bat sends the rising ball to the next door, and four in turn wake a shut one', () => {
  const at = (doors: number): Run => {
    for (let seed = 1; ; seed++) {
      const run = new Run(newProfile(), seed);
      const ball = run.chamber.waiting as Ball;
      run.chamber.waiting = null;
      ball.held = false;
      ball.x = 300;
      ball.y = 900;
      run.jump(0, true);
      if (run.chamber.gates.length === doors) return run;
    }
  };
  const three = at(3).chamber;
  const from = three.heading;
  three.press(-1, true);
  three.press(-1, false);
  assert.equal(three.heading, Math.max(0, from - 1));
  three.press(1, true);
  three.press(1, false);
  assert.equal(three.heading, Math.max(0, from - 1) + 1);
  const run = at(2);
  const c = run.chamber;
  for (const side of [-1, 1, -1, 1] as const) {
    c.press(side, true);
    run.tick();
    c.press(side, false);
    run.tick();
  }
  assert.equal(c.gates.length, 3);
  assert.equal(c.gates[c.heading]?.reward.kind, 'hidden');
  while (c.phase === 'quiet') run.tick();
  assert.equal(run.offer?.source, 'guardian');
});

test('nothing that was won is left behind when the ball goes up', () => {
  const run = new Run(newProfile(), 4);
  const c = run.chamber;
  let relics = 0;
  run.bus.on((e) => void (e.type === 'relic' && relics++));
  run.reward('hundred', 300, 500);
  for (let i = 0; i < 12; i++) throwOut(c, 'gold', 60 + i * 40, 1000, 5);
  let happened = false;
  c.soon(30, () => {
    happened = true;
  });
  const before = run.gold;
  run.jump(0, true);
  while (run.chamber === c && !run.offer) run.tick();
  assert.equal(relics, 1);
  assert.ok(run.gold >= before + 60, `${run.gold - before} gold`);
  assert.ok(happened);
});

test('whatever lets a ball through never throws it, and whoever comes up under it lets it out gently', () => {
  const still = { ...silent, solid: () => false, body: () => false };
  const world = new World(SHELLS.moss, still);
  const stone = { x: 300, y: 560, r: 20, bounce: 0.5, kick: 300 };
  world.bodies.add(stone);
  const ball = newBall(1, 300, 500, BALL_RADIUS);
  ball.vy = 400;
  world.balls = [ball];
  for (let i = 0; i < 60 && ball.y < 640; i++) {
    const { y, vy } = ball;
    world.advance(1 / 60);
    assert.ok(ball.y - y < vy / 60 + 3, `thrown from ${y} to ${ball.y}`);
  }
  const solid = new World(SHELLS.moss, silent);
  solid.gravity = 0;
  const foe = { ...stone, y: 500 };
  solid.bodies.add(foe);
  const lying = newBall(2, 303, 503, BALL_RADIUS);
  solid.balls = [lying];
  for (let i = 0; i < 30; i++) {
    const { x, y } = lying;
    solid.advance(1 / 60);
    assert.ok(Math.hypot(lying.x - x, lying.y - y) < 15);
  }
  assert.ok(Math.hypot(lying.x - foe.x, lying.y - foe.y) > foe.r + BALL_RADIUS - 7, 'it is out');
});

test('a bumper answers a soft and a hard ball nearly alike', () => {
  const leaves = (speed: number): number => {
    const world = new World(SHELLS.moss, silent);
    world.gravity = 0;
    world.bodies.add({ x: 300, y: 500, r: 22, bounce: 0.42, kick: 500 });
    const ball = newBall(1, 300, 560, BALL_RADIUS);
    ball.vy = -speed;
    world.balls = [ball];
    while (ball.vy < 0) world.advance(1 / 480);
    assert.ok(Math.abs(ball.vx) < 1, 'and straight back where it came from');
    return ball.vy;
  };
  const [soft, hard] = [leaves(150), leaves(1200)];
  assert.ok(hard > soft && hard < soft * 1.5, `${soft.toFixed(0)} and ${hard.toFixed(0)}`);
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

test('everything that stands on a table stands free, on every table and either way round', () => {
  for (const shell of TABLES) {
    const world = new World(shell, silent);
    for (const layout of [...LAYOUTS, LAIR].flatMap((l) => [l, flip(l)])) {
      const { props } = laid(layout, shell);
      for (const prop of props) {
        const spot = { x: prop.x, y: prop.y, r: 14 };
        const where = `${prop.kind} of ${layout.name} at ${prop.x}, ${prop.y} on ${shell.id}`;
        assert.equal(world.fit(spot), false, where);
        for (const other of props)
          if (other !== prop)
            assert.ok(Math.hypot(other.x - prop.x, other.y - prop.y) > 36, `${where} and ${other.kind} at ${other.x}, ${other.y}`);
        assert.ok(prop.y < shell.size.hearth - 40, where);
      }
    }
  }
});

test('the way up always ends at the summit, and never passes a place twice', () => {
  const walk = (route: Parameters<typeof onward>[0]): void => {
    if (route.length === LEGS) {
      assert.equal(route.at(-1), 'frost');
      assert.equal(new Set(route).size, LEGS);
      return;
    }
    const next = onward(route);
    assert.ok(next.length > 0);
    for (const id of next) walk([...route, id]);
  };
  walk(['moss']);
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

/** A guardian alone in its chamber, about to do what it does on its first turn, or on another. */
function guarded(turn = 0) {
  const run = new Run(newProfile(), 3);
  run.jump(4);
  const events: GameEvent[] = [];
  run.bus.on((e) => events.push(e));
  const c = run.chamber;
  const foe = spawn(c, 'gnarl', 298, 226);
  c.waves.begun = true;
  c.waves.groups = [];
  foe.turn = turn;
  return { run, events, foe };
}

/** Brings a guardian's blow to the bats, and lets `hands` act on the way. */
function blow(hands: (run: Run, left: number) => void): { lost: number; events: GameEvent[] } {
  const { run, events, foe } = guarded();
  const c = run.chamber;
  foe.blowIn = 0;
  const before = run.hearts;
  for (let i = 0; i < 900 && !events.some((e) => e.type === 'parry' || e.type === 'wound'); i++) {
    const [blast] = c.blasts;
    if (blast) hands(run, until(run.chamber, blast));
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

/** Lets a guardian chant, and answers the beats that `hears` lets through. */
function sing(hears: (n: number) => boolean): {
  lost: number;
  sung: Extract<GameEvent, { type: 'sung' }> | undefined;
  events: GameEvent[];
} {
  const { run, events, foe } = guarded(1);
  const c = run.chamber;
  const before = run.hearts;
  foe.blowIn = 0;
  let n = 0;
  const known = new Set<object>();
  for (let i = 0; i < 1500 && !events.some((e) => e.type === 'sung'); i++) {
    for (const side of [-1, 1] as const) c.press(side, false);
    for (const b of c.blasts) {
      if (!b.tight || until(c, b) > 0.03 || known.has(b)) continue;
      known.add(b);
      if (!hears(n++)) continue;
      if (b.side !== 1) c.press(-1, true);
      if (b.side !== -1) c.press(1, true);
    }
    run.tick();
  }
  const sung = events.find((e) => e.type === 'sung');
  return { lost: before - run.hearts, sung: sung?.type === 'sung' ? sung : undefined, events };
}

test('a chant can be answered, costs half a heart where it is not, and breaks the singer when it is whole', () => {
  const whole = sing(() => true);
  assert.equal(whole.sung?.hits, whole.sung?.of);
  assert.equal(whole.lost, 0);
  assert.ok(whole.events.some((e) => e.type === 'staggered'));
  assert.ok(whole.events.some((e) => e.type === 'secret' && e.id === 'song'));
  const one = sing((n) => n !== 1);
  assert.equal(one.lost, 1);
  assert.equal(one.sung?.hits, (one.sung?.of ?? 0) - 1);
  assert.ok(!one.events.some((e) => e.type === 'staggered'));
});

test('while somebody chants the ball hangs still, and it is free again afterwards', () => {
  const { run, events, foe } = guarded(1);
  const c = run.chamber;
  const ball = c.addBall(200, 500, 300, -300);
  foe.blowIn = 0;
  while (!c.chant) run.tick();
  for (let i = 0; i < 60; i++) run.tick();
  assert.ok(ball.held);
  while (c.chant) run.tick();
  assert.ok(!ball.held && ball.vy < 0);
  assert.ok(events.some((e) => e.type === 'chant'));
});

test('every written rhythm can be played with two hands', () => {
  for (const kind of Object.values(FOES))
    for (const chart of kind.guardian?.chants ?? []) {
      const home = PLACE_LIST.find((p) => p.guardian === kind.id);
      const list = notes(chart, (home?.beat ?? 0.4) / 2);
      assert.ok(list.length >= 4, `${kind.id}: ${chart}`);
      for (const side of [-1, 1] as const) {
        const own = list.filter((n) => n.side === side || n.side === 2);
        // One hand needs a moment to come down and go up again.
        for (let i = 1; i < own.length; i++) assert.ok((own[i]?.at ?? 0) - (own[i - 1]?.at ?? 0) > 0.17, `${kind.id}: ${chart}`);
      }
    }
});

test('drumming left and right in time throws sparks, and out of time it does not', () => {
  const sparks = (gap: number): number => {
    const run = new Run({ ...newProfile(), hero: 'tambour' }, 5);
    const c = run.chamber;
    c.waves.begun = true;
    c.waves.groups = [];
    spawn(c, 'gnarl', 298, 226);
    for (let i = 0; i < 110; i++) run.tick();
    let drums = 0;
    run.bus.on((e) => {
      if (e.type === 'drum') drums++;
    });
    for (let n = 0; n < 8; n++) {
      const side = n % 2 ? 1 : -1;
      c.press(side, true);
      for (let i = 0; i < Math.round(gap * 60); i++) {
        if (i === 5) c.press(side, false);
        run.tick();
      }
    }
    return drums;
  };
  assert.equal(sparks(0.45), 6);
  assert.equal(sparks(0.18), 0);
});

test('a climb that is left goes on where it was, down to the last foe', () => {
  const run = play(31, 0.9, undefined, 260);
  assert.ok(run.stage > 1);
  const saved = JSON.parse(JSON.stringify(run.saved));
  const a = new Run(newProfile(), saved.seed, saved);
  const b = new Run(newProfile(), saved.seed, structuredClone(saved));
  assert.equal(a.stage, run.stage);
  assert.deepEqual([...a.pack.boons], saved.boons);
  assert.equal(a.chamber.layoutName, run.chamber.layoutName);
  assert.equal(a.chamber.waves.total, run.chamber.waves.total);
  for (const r of [a, b]) for (let i = 0; i < 300; i++) r.tick();
  assert.deepEqual(a.saved, b.saved);
});

test('everybody with a name can be met, felled, and leaves something behind', () => {
  for (const { id, body } of NAMED_LIST) {
    const run = new Run(newProfile(), 8);
    const c = run.chamber;
    c.waves.begun = true;
    c.waves.groups = [];
    const foe = spawn(c, body, 298, 260, null, id);
    for (let i = 0; i < 120; i++) run.tick();
    const relics = [...run.pack.relics.values()].reduce((x, y) => x + y, 0);
    c.harm(foe, 1e9, 'iron', true);
    // The Sexton gets up once more, as is his custom.
    for (let i = 0; i < 60 && !foe.gone; i++) {
      run.tick();
      c.harm(foe, 1e9, 'iron', true);
    }
    assert.ok(foe.gone, id);
    assert.ok([...run.pack.relics.values()].reduce((x, y) => x + y, 0) > relics, id);
  }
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
  assert.equal(run.hearts, 7);
  run.hearts = 3;
  for (let i = 0; i < 35; i++) run.chamber.ring(1);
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
  assert.equal(LEGS * CHAMBERS, STAGES);
  for (const place of PLACE_LIST) {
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
