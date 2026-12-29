import type { Vec } from '../core/vec.ts';
import type { Size } from '../game/tables/shape.ts';

/** The same camera as in tools/art: leaning back 35 degrees from straight above. */
const TILT = (35 * Math.PI) / 180;
export const SIN = Math.sin(TILT);
export const COS = Math.cos(TILT);

const LEFT = -28;
const TOP = -60;

/** The size of the picture of a table, in units. */
export const pictureOf = (size: Size): { width: number; height: number } => ({
  width: 696 + size.dx,
  height: 1026 + Math.round(size.dy * COS),
});
/** What the screen shows of it at once: taller tables are followed by the eye. */
export const WINDOW = 1026;

/** Where a point of the table lies in the picture, in units from its top left corner. */
export const px = (x: number): number => x - LEFT;
export const py = (y: number, z = 0): number => y * COS - z * SIN - TOP;

export const project = (x: number, y: number, z = 0): Vec => ({ x: px(x), y: py(y, z) });
