interface Seat {
  y: number;
  paint: (of: never) => void;
  of: unknown;
}

/**
 * Everybody on the table in the order they stand, the furthest first. It is filled anew for every
 * picture, but the seats stay: sixty pictures a second should leave nothing behind to sweep up.
 */
export class Cast {
  private readonly seats: Seat[] = [];
  private count = 0;

  add<T>(y: number, paint: (of: T) => void, of: T): void {
    let seat = this.seats[this.count];
    if (!seat) {
      seat = { y, paint, of };
      this.seats.push(seat);
    }
    seat.y = y;
    seat.paint = paint;
    seat.of = of;
    this.count++;
  }

  /** Paints everybody and empties the seats. */
  play(): void {
    const { seats, count } = this;
    // They come nearly in order, and few enough for the plainest way of sorting.
    for (let i = 1; i < count; i++) {
      const seat = seats[i] as Seat;
      let j = i - 1;
      while (j >= 0 && (seats[j] as Seat).y > seat.y) {
        seats[j + 1] = seats[j] as Seat;
        j--;
      }
      seats[j + 1] = seat;
    }
    for (let i = 0; i < count; i++) {
      const seat = seats[i] as Seat;
      seat.paint(seat.of as never);
      seat.of = null;
    }
    this.count = 0;
  }
}
