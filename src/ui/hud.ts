import { BEASTS, BOONS, type BoonId, SLOT_NAME } from '../game/content/boons.ts';
import { CHAMBERS, LEGS, PLACES } from '../game/content/places.ts';
import { RARITY_NAME } from '../game/content/rarity.ts';
import { RELICS } from '../game/content/relics.ts';
import { type Run, sparksFor } from '../game/run.ts';
import { worth } from '../game/stats.ts';
import { h, setText, setVar } from './dom.ts';
import { icon } from './icon.ts';
import { ballPortrait } from './portrait.ts';

const SLOTS = ['strike', 'flip', 'bump', 'nudge'] as const;
const MOODS = [
  'The deep is asleep',
  'The deep stirs',
  'The deep is restless',
  'The deep is awake',
  'The deep is angry',
  'The deep is hungry',
  'The deep is here',
];

export const boonTip = (run: Run, id: BoonId): string => {
  const held = run.pack.boons.get(id);
  const boon = BOONS[id];
  if (!held) return boon.name;
  const from = boon.beasts.map((b) => BEASTS[b].name).join(' and ');
  const rank = boon.slot === 'pact' ? 'Pact' : `${RARITY_NAME[held.rarity]}, level ${held.level}`;
  const kind = boon.slot === 'pact' ? '' : `${SLOT_NAME[boon.slot]} · `;
  return `${boon.name}\n${from} · ${kind}${rank}\n${boon.text(worth(id, held, run.hero))}`;
};

/** The two panels beside the table, and the life of a guardian above it. */
export class Hud {
  readonly left = h('aside.side.left');
  readonly right = h('aside.side.right');
  readonly over = h('div.over');
  private readonly hearts = h('div.hearts', { 'aria-label': 'Hearts' });
  private readonly gauge = h('div.gauge');
  private readonly portrait = h('div.portrait');
  private readonly name = h('h2');
  private readonly ability = h('p.ability');
  private readonly gold = h('span');
  private readonly level = h('span');
  private readonly bar = h('div.bar');
  private readonly belt = h('div.belt');
  private readonly gifts = h('div.gifts');
  private readonly place = h('h2');
  private readonly route = h('div.route');
  private readonly way = h('div.way');
  private readonly deep = h('p.deep');
  private readonly dread = h('div.bar.dread');
  private readonly points = h('div.points');
  private readonly combo = h('div.combo');
  private readonly relics = h('div.relics');
  private readonly guardian = h('div.guardian');
  private readonly guardianName = h('strong');
  private readonly life = h('div.bar.life');
  private readonly tilt = h('div.tilt', {}, h('i'));
  private seen = '';
  private heartsSeen = '';

  constructor() {
    this.gauge.append(this.portrait);
    this.left.append(
      h(
        'section.panel.hero',
        {},
        this.gauge,
        this.name,
        this.ability,
        this.hearts,
        h('div.purse', {}, h('span.coin', {}, icon('purse', 24), this.gold), h('span.lvl', {}, icon('spark', 24), this.level)),
        this.bar,
      ),
      h('section.panel.blessings', {}, h('h3', {}, 'Blessings'), this.belt, this.gifts),
    );
    this.right.append(
      h('section.panel.place', {}, this.place, this.route, this.way, this.deep, this.dread),
      h('section.panel.score', {}, this.points, this.combo),
      h('section.panel.pack', {}, h('h3', {}, 'Relics'), this.relics),
    );
    this.guardian.append(this.guardianName, this.life);
    this.over.append(this.guardian, this.tilt);
  }

  /** Cheap to call every frame: it writes only what changed. */
  update(run: Run): void {
    const c = run.chamber;
    setText(this.gold, `${run.gold}`);
    setText(this.level, `Level ${run.level}`);
    setVar(this.bar, '--fill', `${Math.round((run.sparks / sparksFor(run.level)) * 100)}%`);
    setVar(this.gauge, '--fill', `${Math.round(run.charge / 2) * 2}%`);
    this.gauge.classList.toggle('ready', run.ready);
    setText(this.points, run.points.toLocaleString('en'));
    setText(this.combo, c.combo > 1 ? `${c.combo} in a row${c.times > 1 ? `, ×${c.times}` : ''}` : ' ');
    const mood = Math.min(MOODS.length - 1, Math.floor(run.threat / 1.6));
    setText(this.deep, MOODS[mood] as string);
    setVar(this.dread, '--fill', `${Math.round(((run.threat % 1.6) / 1.6) * 50) * 2}%`);
    setVar(this.tilt, '--fill', `${Math.round(Math.min(1, c.tilt) * 20) * 5}%`);
    this.tilt.classList.toggle('shown', c.tilt > 0.08);
    this.vitals(run);
    const boss = c.foes.find((f) => f.kind.guardian);
    this.guardian.classList.toggle('shown', boss !== undefined);
    if (boss) {
      setText(this.guardianName, boss.kind.name);
      setVar(this.life, '--fill', `${Math.max(0, Math.round((boss.hp / boss.maxHp) * 200) / 2)}%`);
      this.life.classList.toggle('winds', boss.state === 'winds');
      const need = boss.maxHp * (boss.kind.guardian?.stagger ?? 1);
      setVar(this.life, '--stagger', boss.state === 'winds' ? `${Math.round(Math.min(1, boss.taken / need) * 100)}%` : '0%');
    }
    const key = `${run.seed}|${run.stage}|${[...run.pack.boons].map(([id, x]) => id + x.level + x.rarity)}|${[...run.pack.relics].flat()}`;
    if (key !== this.seen) {
      this.seen = key;
      this.rebuild(run);
    }
  }

  private vitals(run: Run): void {
    const key = `${run.hearts}/${run.maxHearts}/${run.chamber.hide}`;
    if (key === this.heartsSeen) return;
    this.heartsSeen = key;
    const list: HTMLElement[] = [];
    for (let i = 0; i < run.maxHearts; i += 2) list.push(icon(`life-${Math.max(0, Math.min(2, run.hearts - i))}`, 34));
    for (let i = 0; i < run.chamber.hide; i++) list.push(icon('life-3', 34));
    this.hearts.replaceChildren(...list);
    this.left.classList.toggle('dying', run.hearts <= 2);
  }

  private rebuild(run: Run): void {
    setText(this.name, run.hero.name);
    setText(this.ability, run.hero.ability.name);
    this.gauge.setAttribute('data-tip', `${run.hero.ability.name}\n${run.hero.ability.text}\nHits, bumpers and tracks fill the lantern.`);
    this.portrait.replaceChildren(ballPortrait(run.hero.skin, 92));
    setText(this.place, run.place.name);
    const step = run.stage % CHAMBERS;
    const leg = Math.floor(run.stage / CHAMBERS);
    // Where the climb has been, where it is, and that the summit waits at the end.
    this.route.replaceChildren(
      ...Array.from({ length: LEGS }, (_, i) => {
        const id = run.route[i] ?? (i === LEGS - 1 ? 'frost' : null);
        return h(
          `span.leg${i < leg ? '.done' : i === leg ? '.now' : ''}` as 'span',
          { 'data-tip': id ? `${PLACES[id].name}\n${PLACES[id].line}` : 'Not chosen yet\nThe guardian before it keeps two doors.' },
          id ? icon(`place-${id}`, 40) : '?',
        );
      }),
    );
    this.way.replaceChildren(
      ...Array.from({ length: CHAMBERS }, (_, i) =>
        h(`i.${i < step ? 'done' : i === step ? 'now' : 'ahead'}${i === CHAMBERS - 1 ? '.lair' : ''}` as 'i'),
      ),
    );
    const boons = [...run.pack.boons.keys()];
    this.belt.replaceChildren(
      ...SLOTS.map((slot) => {
        const id = boons.find((b) => BOONS[b].slot === slot);
        const held = id && run.pack.boons.get(id);
        const row = h(
          'div.slot',
          { 'data-tip': id ? boonTip(run, id) : `${SLOT_NAME[slot]}\nNo blessing yet.` },
          h('span.socket', {}, id ? icon(id, 40) : ''),
          h('span.what', {}, h('small', {}, SLOT_NAME[slot]), h('b', {}, id ? BOONS[id].name : '—')),
        );
        if (held) row.classList.add(held.rarity);
        return row;
      }),
    );
    this.gifts.replaceChildren(
      ...boons
        .filter((b) => ['gift', 'bounty', 'pact'].includes(BOONS[b].slot))
        .map((id) => h('span.socket.small', { 'data-tip': boonTip(run, id) }, icon(id, 32))),
    );
    this.relics.replaceChildren(
      ...[...run.pack.relics].map(([id, count]) => {
        const r = RELICS[id];
        return h(
          `span.socket.small.${r.rarity}`,
          { 'data-tip': `${r.name}\n${r.text}\n${r.lore}` },
          icon(`relic-${id}`, 32),
          count > 1 && h('em', {}, `${count}`),
        );
      }),
    );
    if (!run.pack.relics.size) this.relics.append(h('p.none', {}, 'Empty pockets.'));
  }
}
