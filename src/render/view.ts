import type { Vec } from '../core/vec.ts';

/** The same camera as in tools/art: leaning back 35 degrees from straight above. */
const TILT = (35 * Math.PI) / 180;
export const SIN = Math.sin(TILT);
export const COS = Math.cos(TILT);

/** The piece of the picture plane every table picture shows, in units. */
export const FRAME = { left: -28, top: -60, width: 696, height: 1026 } as const;

/** Where a point of the table lies in the picture, in units from its top left corner. */
export const px = (x: number): number => x - FRAME.left;
export const py = (y: number, z = 0): number => y * COS - z * SIN - FRAME.top;

export const project = (x: number, y: number, z = 0): Vec => ({ x: px(x), y: py(y, z) });
