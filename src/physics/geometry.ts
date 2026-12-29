/** The nearest point of a segment, as a share of its length from 0 to 1. */
export function nearest(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  if (length === 0) return 0;
  const t = ((px - ax) * dx + (py - ay) * dy) / length;
  return t < 0 ? 0 : Math.min(t, 1);
}
