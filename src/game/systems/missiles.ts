import { type Chamber, TICK } from '../chamber.ts';
import { chill } from './blessings.ts';

export function missilesTick(c: Chamber): void {
  for (const m of c.missiles) {
    if (c.chant && !m.ours) continue;
    m.age += TICK;
    if (m.ours) seek(c, m);
    else fall(c, m);
    m.x += m.vx * TICK;
    m.y += m.vy * TICK;
    if (m.age > 4 || m.y < 60 || m.y > c.size.drain || m.x < 0 || m.x > c.size.width - 20) m.gone ||= m.ours || m.y > c.size.drain;
  }
  if (c.missiles.some((m) => m.gone)) c.missiles = c.missiles.filter((m) => !m.gone);
}

type Missile = Chamber['missiles'][number];

function seek(c: Chamber, m: Missile): void {
  const foe = c.foes.find((f) => f.id === m.target && !f.gone) ?? c.nearest(m.x, m.y);
  if (!foe) return;
  m.target = foe.id;
  const dx = foe.x - m.x;
  const dy = foe.y - m.y;
  const d = Math.hypot(dx, dy) || 1;
  // It turns ever more sharply, so that every one arrives.
  const turn = Math.min(1, (2 + m.age * 14) * TICK);
  const speed = 520 + m.age * 300;
  m.vx += ((dx / d) * speed - m.vx) * turn;
  m.vy += ((dy / d) * speed - m.vy) * turn;
  if (d > foe.r + 8 + speed * TICK) return;
  m.gone = true;
  c.harm(foe, m.damage, m.element);
  if (m.element === 'frost') chill(c, foe, 1);
}

/** Theirs drift down to a flipper. Any ball in the way puts an end to them. */
function fall(c: Chamber, m: Missile): void {
  const aim = c.flipperPoint(m.target);
  const d = Math.hypot(aim.x - m.x, aim.y - m.y) || 1;
  m.vx += (((aim.x - m.x) / d) * 135 - m.vx) * TICK * 2;
  m.vy += (((aim.y - m.y) / d) * 135 - m.vy) * TICK * 2;
  for (const ball of c.world.balls) {
    if (Math.hypot(ball.x - m.x, ball.y - m.y) > ball.r + 9) continue;
    m.gone = true;
    c.climb.score(50);
    c.climb.bus.emit({ type: 'burst', x: m.x, y: m.y, r: 18, element: 'iron' });
    return;
  }
  if (d < 14) {
    m.gone = true;
    c.gum(m.target);
  }
}
