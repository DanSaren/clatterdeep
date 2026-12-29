/** Hands the shapes of the tables to the painter, so that pictures and collisions can never disagree. */
import { writeFileSync } from 'node:fs';
import { GATE_WIDTH, type Shell } from '../../src/game/tables/shape.ts';
import { SHELLS } from '../../src/game/tables/shells.ts';
import { smooth } from '../../src/physics/ball.ts';

const shells = Object.values(SHELLS as Record<string, Shell>).map((shell) => ({
  id: shell.id,
  place: shell.place,
  dx: shell.size.dx,
  dy: shell.size.dy,
  seal: shell.size.seal,
  gates: shell.size.gates,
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
writeFileSync(new URL('./tables.json', import.meta.url), JSON.stringify({ shells, gateWidth: GATE_WIDTH }));
