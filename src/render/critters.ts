import type { Chamber } from '../game/chamber.ts';

export interface Critter {
  x: number;
  y: number;
  /** Where the jump began, where it goes, and how far it is, from 0 to 1. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  sits: number;
  facing: 1 | -1;
}

const JUMP = 0.42;

/** Small lives on the table. They belong to the picture alone: nothing can be won or lost by them. */
export class Critters {
  list: readonly Critter[] = [];
  private of: Chamber | null = null;

  private settle(c: Chamber): void {
    this.of = c;
    this.list = Array.from({ length: c.waves.guardian ? 1 : 3 }, (_, i) => {
      const x = 90 + Math.random() * (c.size.right - 170);
      const y = 440 + (i + Math.random()) * ((c.size.hearth - 420) / 3);
      return { x, y, x0: x, y0: y, x1: x, y1: y, t: 1, sits: 1 + Math.random() * 4, facing: 1 };
    });
  }

  tick(c: Chamber, dt: number): void {
    if (this.of !== c) this.settle(c);
    for (const k of this.list) {
      if (k.t < 1) {
        k.t = Math.min(1, k.t + dt / JUMP);
        k.x = k.x0 + (k.x1 - k.x0) * k.t;
        k.y = k.y0 + (k.y1 - k.y0) * k.t;
        continue;
      }
      k.sits -= dt;
      const scare = scarer(c, k);
      if (!scare && k.sits > 0) continue;
      // Away from the ball, or a little further on for no reason at all.
      const a = scare ? Math.atan2(k.y - scare.y, k.x - scare.x) + (Math.random() - 0.5) : Math.random() * Math.PI * 2;
      const far = scare ? 90 : 26 + Math.random() * 30;
      const spot = {
        x: Math.min(c.size.right - 60, Math.max(84, k.x + Math.cos(a) * far)),
        y: Math.min(c.size.hearth + 60, Math.max(400, k.y + Math.sin(a) * far)),
        r: 10,
      };
      c.world.fit(spot);
      Object.assign(k, { x0: k.x, y0: k.y, x1: spot.x, y1: spot.y, t: 0, facing: spot.x < k.x ? -1 : 1, sits: 1.5 + Math.random() * 5 });
    }
  }
}

/** A ball that comes too near. */
function scarer(c: Chamber, k: Critter): { x: number; y: number } | null {
  for (const b of c.world.balls) if (!b.ride && !b.rising && (b.x - k.x) ** 2 + (b.y - k.y) ** 2 < 74 * 74) return b;
  return null;
}
