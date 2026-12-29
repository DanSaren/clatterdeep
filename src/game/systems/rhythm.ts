import type { Ball } from '../../physics/ball.ts';
import { type Chamber, TICK } from '../chamber.ts';
import type { Foe } from '../entities.ts';

/** The ball needs a moment to rise into the light, and so does the player. */
const BREATH = 1.1;
/** Seconds a note rolls from its singer to the bats. */
export const ROLL = 1.5;

interface Note {
  readonly side: -1 | 1 | 2;
  readonly at: number;
  sent: boolean;
}

/** Reads a written rhythm; a word is half a beat. */
export function notes(chart: string, half: number): Note[] {
  return chart
    .split(' ')
    .flatMap((word, i): Note[] =>
      word === '.' ? [] : [{ side: word === 'L' ? -1 : word === 'R' ? 1 : 2, at: BREATH + i * half, sent: false }],
    );
}

/**
 * A chant: a rhythm rolls down the table, and the bats answer it. As long as it sounds everybody listens,
 * the ball too: it hangs in the light over the seal, so that both hands are free.
 */
export class Chant {
  readonly foe: Foe | null;
  readonly of: number;
  hits = 0;
  t = 0;
  private readonly c: Chamber;
  private readonly list: Note[];
  private missed = 0;
  private readonly held = new Set<Ball>();

  constructor(c: Chamber, foe: Foe | null, chart: string, half: number) {
    this.c = c;
    this.foe = foe;
    this.list = notes(chart, half);
    this.of = this.list.length;
    c.gummed.fill(0);
    c.tilted = 0;
    c.missiles = c.missiles.filter((m) => m.ours);
    c.climb.bus.emit({ type: 'chant', foe, seconds: (this.list.at(-1)?.at ?? 0) + ROLL });
  }

  get ours(): boolean {
    return this.foe === null;
  }

  /** From 0 to 1: how far the ball has settled in the light. */
  get calm(): number {
    return Math.min(1, this.t / BREATH);
  }

  answer(): void {
    this.hits++;
    if (this.ours) for (const foe of [...this.c.living]) this.c.harm(foe, this.c.climb.stats.might * 0.6, 'beat');
  }
  miss(): void {
    this.missed++;
  }

  tick(): void {
    const { c } = this;
    this.t += TICK;
    this.gather();
    this.list.forEach((note, step) => {
      if (note.sent || this.t < note.at) return;
      note.sent = true;
      this.send(note.side, step);
    });
    const sung = this.list.every((n) => n.sent) && !c.blasts.some((b) => b.tight);
    if (sung || (this.foe?.gone ?? false)) this.end();
  }

  private send(side: Note['side'], step: number): void {
    const { c, foe } = this;
    const { centre, line } = c.size;
    const from = foe ? foe.y + foe.r * 0.6 : 250;
    const x0 = (foe?.x ?? centre) + (side === 2 ? 0 : side * 34);
    c.climb.bus.emit({ type: 'call', foe, side, step });
    c.blasts.push({
      foe,
      x: x0,
      y: from,
      from,
      x0,
      x1: side === 2 ? centre : centre + side * 66,
      speed: (line - from) / ROLL,
      halves: foe ? 1 : 0,
      wide: false,
      side,
      tight: true,
      gone: false,
    });
  }

  private gather(): void {
    const { c } = this;
    const [x, y] = c.size.seal;
    const free = c.world.balls.filter((b) => b !== c.waiting && !b.ride && (!b.held || this.held.has(b)));
    free.forEach((ball, i) => {
      if (!this.held.has(ball)) {
        this.held.add(ball);
        c.hold(ball, ball.x, ball.y);
      }
      const a = this.t * 1.6 + (i / free.length) * Math.PI * 2;
      const r = free.length > 1 ? 40 : 6;
      ball.x += (x + Math.cos(a) * r - ball.x) * 0.09;
      ball.y += (y - 40 + Math.sin(a) * r - ball.y) * 0.09;
      ball.z = 26 * this.calm;
    });
  }

  private end(): void {
    const { c, foe } = this;
    c.chant = null;
    c.blasts = c.blasts.filter((b) => !b.tight);
    for (const ball of this.held) {
      ball.held = false;
      ball.z = 0;
      ball.vx = c.climb.rng.range(-70, 70);
      ball.vy = -900;
    }
    c.safe = Math.max(c.safe, 1.5);
    const whole = this.missed === 0 && this.hits === this.of;
    c.climb.bus.emit({ type: 'sung', foe, hits: this.hits, of: this.of });
    if (!whole) return;
    const { might } = c.climb.stats;
    if (!foe) for (const other of [...c.living]) c.harm(other, might * 4, 'beat');
    else if (!foe.gone) {
      c.climb.secret('song');
      foe.held = 3;
      c.climb.bus.emit({ type: 'staggered', foe });
      c.harm(foe, foe.maxHp * 0.06 + might * 2, 'beat');
    }
  }
}

/** The Tambour's own music: whatever is answered strikes everybody who came to fight. */
export const solo = (c: Chamber): Chant => new Chant(c, null, 'L . R . L . R . L R L R B', c.place.beat / 2);

/** How far a stroke may lie from the beat, as a share of it. */
const LOOSE = 0.3;

/** Both hands in turn, in time: the hare and her friends listen for it. */
export function drum(c: Chamber, side: -1 | 1): void {
  const { cadence } = c;
  const beat = c.place.beat;
  const off = Math.abs(cadence.since - beat) / beat;
  const inTime = side !== cadence.side && off < LOOSE * (c.climb.boon('hare-gift') || c.climb.ease ? 1.35 : 1);
  cadence.count = inTime ? cadence.count + 1 : 1;
  cadence.side = side;
  cadence.since = 0;
  if (cadence.count < 3 || !c.drums) return;
  const at = c.flipperPoint(side < 0 ? 0 : 1);
  c.climb.bus.emit({ type: 'drum', side, count: cadence.count, ...at });
  c.drummed(at.x, at.y);
}

export function rhythmTick(c: Chamber): void {
  c.cadence.since += TICK;
  if (c.cadence.since > c.place.beat * 1.7) c.cadence.count = 0;
  c.chant?.tick();
}
