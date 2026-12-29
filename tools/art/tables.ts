/** Hands the shapes of the tables to the painter, so that pictures and collisions can never disagree. */
import { writeFileSync } from 'node:fs';
import { GATE_WIDTH, GATES } from '../../src/game/tables/shape.ts';
import { SHELLS } from '../../src/game/tables/shells.ts';
import { smooth } from '../../src/physics/ball.ts';

const shells = Object.values(SHELLS).map((shell) => ({
  id: shell.id,
  bounds: shell.bounds,
  walls: shell.walls.map(({ kind, role, points, thick, height, closed }) => ({
    kind,
    role: role ?? '',
    points,
    thick,
    height,
    closed: closed ?? false,
  })),
  rail: smooth(shell.rail.path, 5),
  shrine: shell.shrine,
  spinners: shell.spinners,
}));
writeFileSync(new URL('./tables.json', import.meta.url), JSON.stringify({ shells, gates: GATES, gateWidth: GATE_WIDTH }));
