import { Rng } from '../core/rng.ts';
import type { Vec } from '../core/vec.ts';
import type { Ball } from '../physics/ball.ts';
import type { Chamber } from './chamber.ts';
import type { Blast } from './entities.ts';
import type { Offer } from './offers.ts';
import { newProfile, type Profile } from './profile.ts';
import { Run } from './run.ts';
import { until } from './systems/blasts.ts';

/**
 * Plays like a person of a given skill, from 0 to 1: flips when the ball is on the bat,
 * a little too early or too late, and sometimes not at all. It keeps the title screen
 * company, and it tells `npm run balance` how hard the mountain is.
 */
export class Bot {
  private readonly rng: Rng;
  private readonly skill: number;
  private readonly hold = [0, 0];
  private readonly due: (number | null)[] = [null, null];
  private rest = 0;
  private noise = 0;
  /** Blows it means to throw back, and those it does not see in time. */
  private readonly plans = new WeakMap<Blast, boolean>();

  constructor(seed: number, skill: number) {
    this.rng = new Rng(seed ^ 0x5eed);
    this.skill = skill;
  }

  /** One tick: answers offers, or moves the hands. */
  step(run: Run): void {
    if (run.offer) {
      this.answer(run, run.offer);
      return;
    }
    const { rng, skill, hold, due } = this;
    const c = run.chamber;
    if (c.waiting) c.pull(c.draw < 0.35 + rng.next() * 0.5);
    else if (run.ready && c.phase === 'play' && c.living.length > 1) run.use();
    if (rng.chance(1 / 60)) this.noise = rng.range(-1, 1) * (1 - skill) * 40;
    const target = this.target(run);
    for (const blast of c.blasts) {
      if (!this.plans.has(blast)) this.plans.set(blast, rng.chance(blast.tight ? 0.35 + skill * 0.6 : skill * 0.85));
      if (!this.plans.get(blast) || until(c, blast) > 0.07) continue;
      // Notes come quickly: strokes are short, and each hand minds its own side.
      const long = blast.tight ? 5 : 11;
      if (blast.side !== 1 && c.raised[0] > 0.2) hold[0] = long;
      if (blast.side !== -1 && c.raised[1] > 0.2) hold[1] = long;
    }
    if (c.chant) {
      for (const s of [0, 1] as const) {
        hold[s] = Math.max(0, (hold[s] as number) - 1);
        c.press(s ? 1 : -1, (hold[s] as number) > 0);
      }
      return;
    }
    for (const s of [0, 1] as const) {
      const side = s === 0 ? -1 : 1;
      hold[s] = Math.max(0, (hold[s] as number) - 1);
      if (due[s] === null && !hold[s] && c.world.balls.some((b) => this.onBat(c, b, side, target))) {
        // A steady hand waits for the right spot; a hasty one does not. Everybody misses now and then.
        due[s] = rng.chance(0.03 + (1 - skill) * 0.2) ? 40 : Math.floor(rng.range(0, 1 + (1 - skill) * 7));
      }
      if (due[s] !== null) {
        due[s] = (due[s] as number) - 1;
        if ((due[s] as number) < 0) {
          due[s] = null;
          hold[s] = 11;
        }
      }
      c.press(side, (hold[s] as number) > 0);
    }
    this.rest = Math.max(0, this.rest - 1);
    const lost = c.world.balls.find(
      (b) =>
        !b.held &&
        !b.ride &&
        b.y > c.size.hearth + 100 &&
        b.vy > 250 &&
        (Math.abs(b.x - c.size.centre) < 26 || b.x < 60 || (b.x > c.size.right - 36 && b.x < c.size.right)),
    );
    if (lost && !this.rest && c.tilt < 0.5 && rng.chance(skill * 0.12)) {
      c.nudge(lost.x < c.size.centre ? 1 : -1);
      this.rest = 60;
    }
  }

  private answer(run: Run, offer: Offer): void {
    if (offer.source !== 'market') {
      if (run.hearts <= 2 && run.chamber.phase === 'play') {
        run.decline('rest');
        return;
      }
      run.pick(this.rng.below(offer.choices.length));
      return;
    }
    offer.choices.forEach((c, i) => {
      if (c.kind === 'relic' || (c.kind === 'heart' && run.hearts <= run.maxHearts - 2)) run.pick(i);
    });
    run.decline();
  }

  /** The nearest danger, a waiting blessing, or a door once all is quiet. */
  private target(run: Run): Vec | undefined {
    const c = run.chamber;
    if (c.phase === 'quiet') return c.gates[0];
    if (run.owed) return { x: c.shell.shrine[0], y: c.shell.shrine[1] };
    return c.living.reduce<Vec | undefined>((low, f) => (!low || f.y > low.y ? f : low), undefined);
  }

  private onBat(c: Chamber, b: Ball, side: -1 | 1, target: Vec | undefined): boolean {
    const mirrored = (x: number) => (side === -1 ? x - c.size.centre + 102 : c.size.centre + 102 - x);
    const along = mirrored(b.x);
    const surface = c.size.line + 18 + along * 0.51 - 23;
    if (b.held || b.ride || along < 14 || along > 100 || b.y + b.vy * 0.03 < surface - 12 || b.y > surface + 26 || b.vy < -60) return false;
    // Rolling outwards: a player who aims waits until the ball lies where the shot leads to the target.
    const outwards = side === -1 ? b.vx : -b.vx;
    if (outwards <= 0 || b.vy > 320 || !target || along > 74) return true;
    const wanted = 34 + (Math.atan2(mirrored(target.x) - along, b.y - target.y) * 57.3) / 0.95;
    return along + outwards * 0.03 >= Math.min(74, wanted + this.noise);
  }
}

/** A whole climb without a screen. */
export function play(seed: number, skill: number, change: (p: Profile) => void = () => {}, limit = 4500, watch?: (run: Run) => void): Run {
  const profile = newProfile();
  change(profile);
  const run = new Run(profile, seed);
  const bot = new Bot(seed, skill);
  while (!run.tale && run.seconds < limit) {
    bot.step(run);
    run.tick();
    watch?.(run);
  }
  return run;
}
