/**
 * Lets bots climb: `npm run balance -- 12 0.9 warden 0` plays 12 climbs with skill 0.9.
 * Prints how far they come and what each chamber costs them.
 */
import { play } from '../src/game/bot.ts';
import type { HeroId } from '../src/game/content/heroes.ts';
import { STAGES } from '../src/game/run.ts';

const [count = '8', skill = '0.8', hero = 'warden', talents = '0', first = '1'] = process.argv.slice(2);
const started = Date.now();
const stages: number[] = [];
const time: number[][] = Array.from({ length: STAGES }, () => []);
const cost: number[][] = Array.from({ length: STAGES }, () => []);
let wins = 0;
const lines: string[] = [];
for (let i = 0; i < Number(count); i++) {
  let stage = 0;
  let since = 0;
  let hurt = 0;
  let listening = false;
  const run = play(
    Number(first) * 1000 + i,
    Number(skill),
    (p) => {
      p.hero = hero as HeroId;
      if (talents !== '0') p.talents = { vigour: 2, edge: 4, purse: 2, grace: 2, wick: 2, favour: 2, haggle: 1 };
    },
    4500,
    (r) => {
      if (!listening) {
        listening = true;
        r.bus.on((e) => {
          if (e.type === 'wound' && !e.blocked) hurt += e.halves;
        });
      }
      if (r.stage === stage) return;
      time[stage]?.push(r.seconds - since);
      cost[stage]?.push(hurt);
      stage = r.stage;
      since = r.seconds;
      hurt = 0;
    },
  );
  if (run.tale?.won) wins++;
  stages.push(run.stage);
  const boons = [...run.pack.boons].map(([id, h]) => `${id}${h.level}`).join(' ');
  lines.push(
    `#${i} ${run.tale?.won ? 'WON ' : 'fell'} stage ${run.stage + 1} ${(run.seconds / 60).toFixed(1)} min, level ${run.level}, ${run.gold} gold, ${run.points} points, ${run.pack.relics.size} relics | ${boons}`,
  );
}
const mean = (list: number[]): string => (list.length ? (list.reduce((a, b) => a + b, 0) / list.length).toFixed(1) : '-');
console.log(lines.join('\n'));
console.log(
  `skill ${skill} ${hero}: mean stage ${mean(stages.map((s) => s + 1))}, ${wins}/${count} won, ${((Date.now() - started) / 1000).toFixed(1)} s`,
);
console.log(`seconds per chamber: ${time.map(mean).join(' ')}`);
console.log(`half hearts lost:    ${cost.map(mean).join(' ')}`);
