import { FOES } from '../game/content/foes.ts';
import { HEROES, heroOf } from '../game/content/heroes.ts';
import { NAMED_LIST } from '../game/content/named.ts';
import { CHAMBERS, PLACE_LIST, PLACES, STAGES } from '../game/content/places.ts';
import { RARITY_NAME } from '../game/content/rarity.ts';
import { RELIC_LIST, RELICS } from '../game/content/relics.ts';
import { SECRETS } from '../game/content/secrets.ts';
import { ROW_NEEDS, TALENTS, type Talent } from '../game/content/talents.ts';
import type { Element } from '../game/events.ts';
import { type Best, type Profile, TOLLS } from '../game/profile.ts';
import type { Run, Saved, Tale } from '../game/run.ts';
import { keyName } from '../platform/input.ts';
import { isNative, quit, toggleFullscreen } from '../platform/native.ts';
import { type Action, DEFAULT_KEYS, type Settings } from '../platform/store.ts';
import { assetUrl } from '../render/assets.ts';
import { h } from './dom.ts';
import { foePicture } from './foepicture.ts';
import { boonTip } from './hud.ts';
import { icon } from './icon.ts';
import { ballPortrait } from './portrait.ts';

/** What the menus may ask of the app. */
export interface Host {
  readonly profile: Profile;
  readonly settings: Settings;
  readonly left: Saved | null;
  save(): void;
  changed(): void;
  click(): void;
  climb(): void;
  /** Takes up the climb that was left. */
  goOn(): void;
  title(): void;
  resume(): void;
  open(screen: HTMLElement): void;
  capture(take: (code: string) => void): void;
}

const button = (host: Host, text: string, act: () => void, kind = 'big'): HTMLButtonElement =>
  h(
    `button.${kind}`,
    {
      onclick: () => {
        host.click();
        act();
      },
    },
    h('span', {}, text),
  );

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function titleScreen(host: Host): HTMLElement {
  const { profile } = host;
  const about = h('div.about');
  const show = () => {
    const hero = heroOf(profile.hero);
    about.replaceChildren(
      h('h2', {}, hero.name),
      h('small', {}, hero.title),
      h('p', {}, `${hero.hearts} hearts. ${hero.trait}`),
      h('p', {}, h('b', {}, `${hero.ability.name}. `), hero.ability.text),
    );
  };
  const heroes = h(
    'div.heroes',
    { role: 'radiogroup', 'aria-label': 'Hero' },
    ...HEROES.map((hero) => {
      const open = profile.heroes.includes(hero.id);
      return h(
        `button.pick${open ? '' : '.shut'}` as 'button',
        {
          role: 'radio',
          'aria-checked': String(profile.hero === hero.id),
          'data-tip': open ? undefined : `${hero.name}\n${hero.unlock} to wake this one.`,
          onclick: (e) => {
            if (!open) return;
            host.click();
            profile.hero = hero.id;
            host.save();
            heroes.querySelectorAll('[aria-checked]').forEach((b) => b.setAttribute('aria-checked', String(b === e.currentTarget)));
            show();
          },
        },
        ballPortrait(hero.skin, 74),
        h('span', {}, open ? hero.name : hero.unlock),
      );
    }),
  );
  show();
  const toll =
    profile.tolls > 0 &&
    h(
      'label.toll',
      {},
      'Toll ',
      h(
        'select',
        {
          onchange: (e) => {
            profile.toll = Number((e.currentTarget as HTMLSelectElement).value);
            host.save();
          },
        },
        ...TOLLS.slice(0, profile.tolls + 1).map((text, i) => h('option', { value: i, selected: i === profile.toll }, `${i}. ${text}`)),
      ),
    );
  const { left } = host;
  const where = left && PLACES[left.counts.route.at(-1) ?? 'moss'].name.replace('The ', 'the ');
  return h(
    'div.screen.title',
    {},
    h('img.logo', { src: assetUrl('title'), alt: 'Clatterdeep' }),
    h('p.motto', {}, 'The bell at the summit has stopped. Somebody small and round will have to climb.'),
    h(
      'div.panel.start',
      {},
      heroes,
      about,
      toll,
      left &&
        h(
          'div.begun',
          {},
          button(host, 'Climb on', () => host.goOn(), 'big.main'),
          h('small', {}, `${heroOf(left.hero).name}, chamber ${left.counts.stage + 1} of ${STAGES}, in ${where}`),
        ),
      button(host, left ? 'Begin anew' : 'Climb', () => host.climb(), left ? 'plain' : 'big.main'),
    ),
    h(
      'nav',
      {},
      button(host, `Hearth${profile.embers ? ` (${profile.embers})` : ''}`, () => host.open(hearthScreen(host))),
      button(host, 'Book', () => host.open(bookScreen(host))),
      button(host, 'Settings', () => host.open(settingsScreen(host, () => host.title()))),
      isNative && button(host, 'Quit', quit),
    ),
    h('p.version', {}, `Version ${__APP_VERSION__}`),
  );
}

export function hearthScreen(host: Host): HTMLElement {
  const { profile } = host;
  const total = () => Object.values(profile.talents).reduce((a, b) => a + (b ?? 0), 0);
  const body = h('div.rows');
  const purse = h('p.embers');
  const cell = (t: Talent): HTMLElement => {
    const rank = profile.talents[t.id] ?? 0;
    const open = total() >= (ROW_NEEDS[t.row] as number);
    const cost = t.costs[rank];
    const text = rank ? t.text(rank) : t.text(1);
    const next = cost === undefined ? 'Mastered' : open ? `${cost} embers` : `Needs ${ROW_NEEDS[t.row]} ranks`;
    return h(
      `button.talent${rank ? '.known' : ''}` as 'button',
      {
        disabled: !open || cost === undefined || profile.embers < cost,
        'data-tip': `${t.name}\n${rank ? `Now: ${text}` : text}${rank && cost !== undefined ? `\nNext: ${t.text(rank + 1)}` : ''}`,
        onclick: () => {
          if (cost === undefined) return;
          host.click();
          profile.embers -= cost;
          profile.talents[t.id] = rank + 1;
          host.save();
          fill();
        },
      },
      h('span.socket', {}, icon(t.icon, 44)),
      h('b', {}, t.name),
      h('span.ranks', {}, ...t.costs.map((_, i) => h(`i${i < rank ? '.lit' : ''}` as 'i'))),
      h('small', {}, next),
    );
  };
  const fill = () => {
    purse.replaceChildren(h('i.ember'), `${profile.embers} embers`);
    body.replaceChildren(...ROW_NEEDS.map((_, row) => h('div.row', {}, ...TALENTS.filter((t) => t.row === row).map(cell))));
  };
  fill();
  return page(host, 'The Hearth', 'Every climb leaves embers. What you kindle here stays.', [purse, body]);
}

/** A page of the menu with its way back. */
function page(host: Host, title: string, line: string, body: (HTMLElement | false)[], back: () => void = () => host.title()): HTMLElement {
  return h(
    'div.screen.page',
    {},
    h('div.panel.sheet', {}, h('header', {}, h('h1', {}, title), h('p', {}, line)), ...body, h('footer', {}, button(host, 'Back', back))),
  );
}

export function bookScreen(host: Host): HTMLElement {
  const { profile } = host;
  const foes = PLACE_LIST.map((place) =>
    h(
      'section',
      {},
      h('h3', {}, place.name),
      h(
        'div.foes',
        {},
        ...[...place.foes, place.guardian].map((id) => {
          const met = profile.felled[id] ?? 0;
          const kind = FOES[id];
          return h(
            `figure${met ? '' : '.unknown'}` as 'figure',
            { 'data-tip': met ? `${kind.name}\n${kind.lore}\nFelled ${met} ${met === 1 ? 'time' : 'times'}.` : 'Not met yet' },
            foePicture(place.id, id, 96),
            h('figcaption', {}, met ? kind.name : '?'),
          );
        }),
      ),
    ),
  );
  const named = h(
    'section',
    {},
    h('h3', {}, `The named: ${NAMED_LIST.filter((n) => profile.named[n.id]).length} of ${NAMED_LIST.length}`),
    h(
      'div.foes',
      {},
      ...NAMED_LIST.map((n) => {
        const met = profile.named[n.id] ?? 0;
        const place = PLACE_LIST.find((p) => p.foes.includes(n.body)) ?? PLACES.moss;
        const home = n.home ? PLACES[n.home].name : 'Anywhere';
        return h(
          `figure${met ? '' : '.unknown'}` as 'figure',
          { 'data-tip': met ? `${n.name}\n${n.title}, ${home}\n${n.rule}\n${n.lore}` : `Not felled yet\n${home}` },
          foePicture(place.id, n.body, 104, n.hue),
          h('figcaption', {}, met ? n.name : '?'),
        );
      }),
    ),
  );
  const secrets = h(
    'section',
    {},
    h('h3', {}, `Secrets: ${profile.secrets.length} of ${SECRETS.length}`),
    h(
      'dl.secrets',
      {},
      ...SECRETS.flatMap((x) => {
        const known = profile.secrets.includes(x.id);
        return [
          h(`dt${known ? '.known' : ''}` as 'dt', {}, known ? x.name : '?'),
          h(`dd${known ? '.known' : ''}` as 'dd', {}, known ? x.truth : x.hint),
        ];
      }),
    ),
  );
  const relics = h(
    'section',
    {},
    h('h3', {}, `Relics found: ${profile.relics.length} of ${RELIC_LIST.length}`),
    h(
      'div.relics',
      {},
      ...RELIC_LIST.map((r) => {
        const known = profile.relics.includes(r.id);
        return h(
          `span.socket.${r.rarity}${known ? '' : '.unknown'}` as 'span',
          { 'data-tip': known ? `${r.name}\n${RARITY_NAME[r.rarity]}\n${r.text}\n${r.lore}` : 'Not found yet' },
          icon(`relic-${r.id}`, 44),
        );
      }),
    ),
  );
  const row = (b: Best, i: number) =>
    h(
      'tr',
      {},
      h('td', {}, `${i + 1}`),
      h('td', {}, b.score.toLocaleString('en')),
      h('td', {}, heroOf(b.hero).name),
      h('td', {}, b.won ? 'Rang the bell' : `Chamber ${b.stage + 1}`),
      h('td', {}, clock(b.seconds)),
    );
  const best = h(
    'section',
    {},
    h('h3', {}, 'Best climbs'),
    profile.best.length ? h('table', {}, ...profile.best.map(row)) : h('p', {}, 'None yet. The first one counts by itself.'),
  );
  return page(
    host,
    'The Book',
    `${profile.climbs} ${profile.climbs === 1 ? 'climb' : 'climbs'}, ${profile.wins} ${profile.wins === 1 ? 'bell' : 'bells'} rung.`,
    [h('div.scroll', {}, ...foes, named, relics, secrets, best)],
  );
}

const ACTIONS: Record<Action, string> = {
  left: 'Left flipper',
  right: 'Right flipper',
  use: 'Launch, and hero’s ability',
  nudge: 'Nudge up',
  nudgeLeft: 'Nudge left',
  nudgeRight: 'Nudge right',
  pause: 'Pause',
};

export function settingsScreen(host: Host, back: () => void): HTMLElement {
  const { settings } = host;
  const slider = (label: string, key: 'effects' | 'music') =>
    h(
      'label.line',
      {},
      h('span', {}, label),
      h('input', {
        type: 'range',
        min: 0,
        max: 1,
        step: 0.05,
        value: settings[key],
        oninput: (e) => {
          settings[key] = Number((e.currentTarget as HTMLInputElement).value);
          host.changed();
        },
      }),
    );
  const toggle = (label: string, key: 'shaking' | 'numbers' | 'calm' | 'launches' | 'ease' | 'scenery', about = '') =>
    h(
      'label.line',
      {},
      h('span', {}, label, about && h('small', {}, about)),
      h('input', {
        type: 'checkbox',
        checked: settings[key],
        onchange: (e) => {
          settings[key] = (e.currentTarget as HTMLInputElement).checked;
          host.changed();
        },
      }),
    );
  const keys = h('div.keys');
  const fill = () =>
    keys.replaceChildren(
      ...(Object.keys(ACTIONS) as Action[]).map((action) =>
        h(
          'div.line',
          {},
          h('span', {}, ACTIONS[action]),
          h(
            'button.key',
            {
              onclick: (e) => {
                const target = e.currentTarget as HTMLElement;
                target.textContent = 'Press a key';
                host.capture((code) => {
                  if (code !== 'Escape' || action === 'pause') {
                    // A key does one thing only.
                    for (const other of Object.keys(ACTIONS) as Action[])
                      settings.keys[other] = settings.keys[other].filter((k) => k !== code);
                    settings.keys[action] = [code, ...settings.keys[action]].slice(0, 3);
                    host.changed();
                  }
                  fill();
                });
              },
            },
            settings.keys[action].map(keyName).join('  ') || '—',
          ),
        ),
      ),
    );
  fill();
  return page(
    host,
    'Settings',
    'A gamepad works too: shoulder buttons for the flippers.',
    [
      h(
        'div.scroll',
        {},
        slider('Sounds', 'effects'),
        slider('Music', 'music'),
        toggle('Shake the table', 'shaking'),
        toggle('Show damage', 'numbers'),
        toggle('Softer light', 'calm', 'Fewer and gentler flashes'),
        toggle('Moving scenery', 'scenery', 'Stops by itself where the machine is too slow for it'),
        toggle('Launch by itself', 'launches', 'The plunger lets go after a moment'),
        toggle('More time in every rhythm', 'ease', 'A wider moment to answer blows and chants'),
        h('div.line', {}, h('span', {}, 'Fullscreen'), h('button.key', { onclick: () => toggleFullscreen() }, 'Switch')),
        h('h3', {}, 'Keys'),
        keys,
        h(
          'div.line',
          {},
          h('span'),
          h(
            'button.key',
            {
              onclick: () => {
                settings.keys = structuredClone(DEFAULT_KEYS);
                host.changed();
                fill();
              },
            },
            'As they were',
          ),
        ),
      ),
    ],
    back,
  );
}

/** Ways out of a climb. */
interface Exits {
  end(): void;
  leave(): void;
}

export function pauseScreen(host: Host, run: Run, exits: Exits): HTMLElement {
  const line = (image: HTMLElement, tone: string, words: string): HTMLElement => {
    const [name, ...rest] = words.split('\n');
    return h(`li.${tone}` as 'li', {}, image, h('span', {}, h('b', {}, name), ...rest.map((x) => h('small', {}, x))));
  };
  const boons = [...run.pack.boons].map(([id, held]) => line(icon(id, 40), held.rarity, boonTip(run, id)));
  const relics = [...run.pack.relics].map(([id, count]) => {
    const r = RELICS[id];
    return line(icon(`relic-${id}`, 40), r.rarity, `${r.name}${count > 1 ? `, ${count} of them` : ''}\n${r.text}`);
  });
  const again = () => host.open(pauseScreen(host, run, exits));
  return h(
    'div.screen.pause',
    {},
    h(
      'div.panel.sheet',
      {},
      h(
        'header',
        {},
        h('h1', {}, 'A breather'),
        h(
          'p',
          {},
          `${run.place.name}, chamber ${(run.stage % CHAMBERS) + 1} of ${CHAMBERS}. ${run.hero.ability.name}: ${run.hero.ability.text}`,
        ),
      ),
      h(
        'div.scroll.carry',
        {},
        h(
          'section',
          {},
          h('h3', {}, 'Blessings'),
          boons.length ? h('ul', {}, ...boons) : h('p', {}, 'None yet. The shrine lights up when you gain a level.'),
        ),
        h('section', {}, h('h3', {}, 'Relics'), relics.length ? h('ul', {}, ...relics) : h('p', {}, 'Empty pockets.')),
      ),
      h(
        'footer',
        {},
        button(host, 'Climb on', () => host.resume(), 'big.main'),
        button(host, 'Settings', () => host.open(settingsScreen(host, again))),
        button(host, 'Leave for later', exits.leave),
        button(host, 'End this climb', exits.end, 'plain'),
      ),
    ),
  );
}

const ELEMENTS: Record<Element, string> = {
  iron: 'The ball',
  storm: 'Lightning',
  fire: 'Fire',
  frost: 'Frost',
  moss: 'Spores',
  arrow: 'Arrows',
  lamp: 'Lamplight',
  beat: 'Drums',
  rune: 'Runes',
};
const EPITAPHS = [
  'The mountain keeps the ball. You keep the embers.',
  'Down is quick. Up is worth it.',
  'Somewhere above, the bell is still waiting.',
  'Even the toad looked sorry.',
];

export function endScreen(host: Host, tale: Tale, news: string[]): HTMLElement {
  const { profile } = host;
  const most = Math.max(1, ...Object.values(tale.damage));
  const shares = (Object.entries(tale.damage) as [Element, number][]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const best = profile.best[0]?.score === tale.score;
  return h(
    'div.screen.end',
    {},
    h(
      'div.panel.sheet',
      {},
      h(
        'header',
        {},
        h('h1', {}, tale.won ? 'The bell rings' : 'You fell'),
        h(
          'p',
          {},
          tale.won
            ? 'It carries down the mountain, chamber by chamber, and in the valley somebody opens a shutter.'
            : (EPITAPHS[profile.climbs % EPITAPHS.length] as string),
        ),
      ),
      h(
        'div.tale',
        {},
        h(
          'dl',
          {},
          ...[
            ['Score', tale.score.toLocaleString('en') + (best ? ', your best' : '')],
            ['Came as far as', tale.won ? 'The summit' : `Chamber ${tale.stage + 1} of ${STAGES}`],
            ['Time', clock(tale.seconds)],
            ['Foes felled', `${tale.felled}`],
            ['Longest combo', `${tale.combo}`],
            ...(tale.named.length ? [['Named', tale.named.map((id) => NAMED_LIST.find((n) => n.id === id)?.name).join(', ')]] : []),
          ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]),
        ),
        h(
          'div.shares',
          {},
          h('h3', {}, 'What did the work'),
          ...shares.map(([e, n]) =>
            h(
              `div.share.${e}` as 'div',
              {},
              h('span', {}, ELEMENTS[e]),
              h('div.bar', { '--fill': `${(n / most) * 100}%` }),
              h('span', {}, Math.round(n).toLocaleString('en')),
            ),
          ),
        ),
      ),
      h('p.embers', {}, h('i.ember'), `${tale.embers} embers for the hearth`),
      ...news.map((n) => h('p.news', {}, n)),
      h(
        'footer',
        {},
        button(host, 'Climb again', () => host.climb(), 'big.main'),
        button(host, 'Hearth', () => host.open(hearthScreen(host))),
        button(host, 'Title', () => host.title()),
      ),
    ),
  );
}
