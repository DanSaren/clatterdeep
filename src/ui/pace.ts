/** Pictures slower than this, on average, are too slow: a little under fifty a second. */
const SLOW = 1 / 47;
/** Seconds that are watched before anything is given up. */
const WATCH = 1.6;
/** Watches how quickly pictures come, and speaks up once where they come too slowly. */
export class Pace {
  private seconds = 0;
  private pictures = 0;
  private readonly less: () => void;

  constructor(less: () => void) {
    this.less = less;
  }

  /** Forgets what it has seen: a new table, a new window, a pause. */
  clear(): void {
    this.seconds = -0.7;
    this.pictures = 0;
  }

  tick(dt: number): void {
    // One long gap is a hiccup, not a pace.
    if (dt > 0.2) return;
    this.seconds += dt;
    if (this.seconds < 0) return;
    this.pictures++;
    if (this.seconds < WATCH) return;
    const slow = this.seconds / this.pictures > SLOW;
    this.seconds = 0;
    this.pictures = 0;
    if (slow) this.less();
  }
}
