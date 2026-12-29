import { FOES } from '../game/content/foes.ts';
import { HEROES, heroOf } from '../game/content/heroes.ts';
import { PLACES } from '../game/content/places.ts';
import { RARITY_NAME } from '../game/content/rarity.ts';
import { RELIC_LIST } from '../game/content/relics.ts';
import { ROW_NEEDS, TALENTS, type Talent } from '../game/content/talents.ts';
import type { Element } from '../game/events.ts';
import { type Best, type Profile, TOLLS } from '../game/profile.ts';
import type { Tale } from '../game/run.ts';
import { keyName } from '../platform/input.ts';
import { isNative, quit, toggleFullscreen } from '../platform/native.ts';
import { type Action, DEFAULT_KEYS, type Settings } from '../platform/store.ts';
import { assetUrl } from '../render/assets.ts';
import { h } from './dom.ts';
import { foePicture } from './foepicture.ts';
import { icon } from './icon.ts';
import { ballPortrait } from './portrait.ts';

/** What the menus may ask of the app. */
export interface Host {
  readonly profile: Profile;
  readonly settings: Settings;
  save(): void;
  changed(): void;
  click(): void;
  climb(): void;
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
      button(host, 'Climb', () => host.climb(), 'big.main'),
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
  const foes = PLACES.map((place) =>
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
    [h('div.scroll', {}, ...foes, relics, best)],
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
  const toggle = (label: string, key: 'shaking' | 'numbers') =>
    h(
      'label.line',
      {},
      h('span', {}, label),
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

export function pauseScreen(host: Host, giveUp: () => void): HTMLElement {
  return h(
    'div.screen.pause',
    {},
    h(
      'div.panel.small',
      {},
      h('h1', {}, 'A breather'),
      button(host, 'Climb on', () => host.resume(), 'big.main'),
      button(host, 'Settings', () => host.open(settingsScreen(host, () => host.open(pauseScreen(host, giveUp))))),
      button(host, 'End this climb', giveUp),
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
            ['Came as far as', tale.won ? 'The summit' : `Chamber ${tale.stage + 1} of 15`],
            ['Time', clock(tale.seconds)],
            ['Foes felled', `${tale.felled}`],
            ['Longest combo', `${tale.combo}`],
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
