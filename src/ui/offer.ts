import { BEASTS, type BeastId, BOONS, type BoonId, SLOT_NAME } from '../game/content/boons.ts';
import { RARITIES, RARITY_NAME, type Rarity } from '../game/content/rarity.ts';
import { RELICS } from '../game/content/relics.ts';
import type { Choice } from '../game/offers.ts';
import type { Run } from '../game/run.ts';
import { worth } from '../game/stats.ts';
import type { Action } from '../platform/store.ts';
import { assetUrl } from '../render/assets.ts';
import { h } from './dom.ts';
import { icon } from './icon.ts';
import { Magic } from './magic.ts';

const MARKET = [
  'Everything fell off a cart. Different carts.',
  'No refunds. No questions either.',
  'Shiny in, shiny out. That is the trade.',
];
/** Hands are still busy with the flippers when an offer appears. */
const LOCK = 650;
/** The chosen card has its moment before the climb goes on. */
const TAKING = 560;
const TONE: Record<Rarity, string> = { common: '#e8dcc0', fine: '#7fd86a', rare: '#5fb0ff', epic: '#c987ff', legendary: '#ffa63d' };

export type Cue = 'deal' | 'grand' | 'take';

/** Whatever is on offer: blessings, relics, the magpie's cart. */
export class OfferView {
  readonly root = h('div.veil.offer', { hidden: true });
  private readonly run: () => Run | null;
  private readonly click: () => void;
  private readonly cue: (name: Cue, step: number) => void;
  /** Embers behind the beasts, and sparks over the cards. */
  private readonly embers = new Magic('embers');
  private readonly sparks = new Magic('sparks');
  private taking = 0;
  private at = 0;
  private count = 0;
  private opened = 0;

  constructor(run: () => Run | null, click: () => void, cue: (name: Cue, step: number) => void) {
    this.run = run;
    this.click = click;
    this.cue = cue;
    this.embers.calm = this.sparks.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show(fresh = true): void {
    const run = this.run();
    const offer = run?.offer;
    this.root.hidden = !offer;
    if (!run || !offer) {
      this.embers.stop();
      this.sparks.stop();
      return;
    }
    if (fresh) {
      this.opened = performance.now();
      this.at = 0;
    }
    const market = offer.source === 'market';
    const beasts = offer.choices.flatMap((c) => (c.kind === 'boon' ? BOONS[c.boon].beasts : []));
    const speaker = market ? 'magpie' : (offer.beast ?? beasts[0]);
    const beast = speaker && speaker !== 'magpie' ? BEASTS[speaker] : null;
    const single = offer.beast !== null || market;
    const title = market
      ? 'Pilfer the Magpie'
      : offer.beast && beast
        ? `${beast.name}, ${beast.title}`
        : offer.choices[0]?.kind === 'relic'
          ? offer.source === 'guardian'
            ? 'What the guardian kept'
            : 'Something in the dust'
          : offer.source === 'shrine'
            ? `Level ${run.level - run.owed}`
            : 'The old beasts listen';
    const saying = market
      ? MARKET[run.stage % MARKET.length]
      : offer.beast && beast
        ? beast.sayings[(run.stage + run.level) % beast.sayings.length]
        : offer.choices[0]?.kind === 'relic'
          ? 'Take one. The rest stays with the mountain.'
          : offer.source === 'shrine'
            ? 'The old beasts have heard you. Choose a blessing.'
            : 'Choose a blessing.';
    this.count = offer.choices.length;
    const cards = offer.choices.map((c, i) => this.card(run, c, i, market));
    const quiet = h('button.plain', { onclick: () => this.leave('gold') }, market ? 'Walk on' : 'Leave it, for 15 gold');
    const rest =
      !market &&
      run.hurt > 0 &&
      h('button.plain.rest', { onclick: () => this.leave('rest') }, icon('life-2', 22), 'Rest instead, and mend a heart');
    const price = run.lookPrice;
    const look =
      !market &&
      h(
        'button.plain',
        { onclick: () => this.again(), disabled: run.gold < price },
        icon('purse', 20),
        price ? ` Look again, for ${price} gold` : ` Look again, for nothing (${run.looks})`,
      );
    // One beast comes alone. Otherwise everybody who has something to offer looks over the edge.
    const crowd: string[] = single ? (speaker ? [speaker] : []) : [...new Set(beasts)].slice(0, 4);
    const colours = crowd.map((id) => (id === 'magpie' ? '#ffd070' : BEASTS[id as BeastId].colour));
    this.root.style.setProperty('--aura', colours[0] ?? '#ffcf6a');
    this.root.replaceChildren(
      this.embers.canvas,
      this.sparks.canvas,
      h(
        'div.panel.offering',
        { role: 'dialog', 'aria-label': title },
        h(
          'div.crowd',
          {},
          ...crowd.map((id, i) => h('img.beast', { src: assetUrl(`beast-${id}`), alt: '', 'data-beast': id, '--i': `${i}` })),
        ),
        h('header', {}, h('h1', {}, title), h('p', {}, `${saying}`), market && h('p.purse', {}, icon('purse', 24), `${run.gold} gold`)),
        h('div.cards', {}, ...cards),
        h('footer', {}, look, rest, quiet),
      ),
    );
    this.root.classList.toggle('single', crowd.length > 0);
    this.root.classList.toggle('crowded', crowd.length > 1);
    this.root.classList.toggle('many', offer.choices.length > 3);
    this.root.classList.toggle('grand', offer.source === 'shrine');
    this.root.classList.toggle('fresh', fresh);
    this.mark(this.at);
    if (fresh) this.deal(offer.choices, colours);
  }

  /** Card after card, each with as much light as it is worth. */
  private deal(choices: readonly Choice[], colours: string[]): void {
    const panel = this.root.querySelector('.offering') as HTMLElement;
    this.embers.spread(Math.max(60, panel.offsetTop + 8), colours.length ? colours : ['#ffcf6a', '#ffe9a8']);
    this.sparks.spread(innerHeight);
    const { opened } = this;
    choices.forEach((c, i) => {
      const worthy = RARITIES.indexOf(rarityOf(c));
      setTimeout(
        () => {
          if (this.opened !== opened || !this.open) return;
          this.cue(worthy > 2 ? 'grand' : 'deal', i);
          const { x, y } = this.middle(i);
          this.sparks.burst(x, y, TONE[rarityOf(c)], 8 + worthy * 14, 220 + worthy * 110);
        },
        170 + i * 110,
      );
    });
  }

  private middle(i: number): { x: number; y: number } {
    const box = this.stops[i]?.getBoundingClientRect();
    return box ? { x: box.x + box.width / 2, y: box.y + box.height * 0.32 } : { x: innerWidth / 2, y: innerHeight / 2 };
  }

  private card(run: Run, c: Choice, i: number, market: boolean): HTMLElement {
    const pick = () => this.pick(i);
    const hover = () => this.mark(i);
    const key = h('kbd', {}, `${i + 1}`);
    const price = market && c.kind !== 'boon' ? h('p.price', {}, icon('purse', 22), c.sold ? 'Sold' : `${c.price}`) : null;
    if (c.kind === 'boon') {
      const boon = BOONS[c.boon];
      const rank = boon.slot === 'pact' ? 'legendary' : c.held.rarity;
      const level = c.was
        ? `Level ${c.was.level} → ${c.held.level}`
        : boon.slot === 'pact'
          ? 'Pact of two beasts'
          : RARITY_NAME[c.held.rarity];
      return h(
        `button.card.${rank}`,
        { onclick: pick, onpointerenter: hover, '--i': `${i}`, 'data-beast': boon.beasts[0] },
        key,
        h('span.medal', {}, icon(c.boon, 104)),
        h('h2', {}, boon.name),
        h('small', {}, `${SLOT_NAME[boon.slot]} · ${level}`),
        better(boon.text(worth(c.boon, c.held, run.hero)), c.was && boon.text(worth(c.boon, c.was, run.hero))),
        c.replaces && this.loses(run, c.replaces),
      );
    }
    if (c.kind === 'heart')
      return h(
        'button.card.common',
        { onclick: pick, onpointerenter: hover, '--i': `${i}`, disabled: c.sold || run.gold < c.price },
        key,
        h('span.medal', {}, icon('life-2', 84)),
        h('h2', {}, 'A Warm Meal'),
        h('small', {}, 'Mends one heart'),
        h('p', {}, 'Do not ask what is in it.'),
        price,
      );
    const r = RELICS[c.relic];
    const have = run.relic(c.relic);
    return h(
      `button.card.${r.rarity}`,
      { onclick: pick, onpointerenter: hover, '--i': `${i}`, disabled: c.sold || (market && run.gold < c.price) },
      key,
      h('span.medal', {}, icon(`relic-${c.relic}`, 104)),
      h('h2', {}, r.name),
      h('small', {}, `${RARITY_NAME[r.rarity]}${have ? ` · you carry ${have}` : ''}`),
      h('p', {}, r.text),
      h('p.lore', {}, r.lore),
      price,
    );
  }

  /** What has to make room: what it is, how far it has come, and what it does right now. */
  private loses(run: Run, id: BoonId): HTMLElement {
    const held = run.pack.boons.get(id);
    const boon = BOONS[id];
    return h(
      'div.swap',
      {},
      icon(id, 34),
      h(
        'span',
        {},
        h('small', {}, 'You give up'),
        h('b', {}, `${boon.name}${held ? `, ${RARITY_NAME[held.rarity].toLowerCase()}, level ${held.level}` : ''}`),
        held && h('em', {}, boon.text(worth(id, held, run.hero))),
      ),
    );
  }

  /** Cards first, then the buttons below them. */
  private get stops(): HTMLButtonElement[] {
    return [...this.root.querySelectorAll<HTMLButtonElement>('.card, footer button')];
  }

  private mark(i: number): void {
    this.at = i;
    this.stops.forEach((stop, k) => {
      stop.classList.toggle('marked', k === i);
    });
    // Whoever offers what you look at leans forward.
    const beast = this.stops[i]?.dataset.beast;
    for (const image of this.root.querySelectorAll<HTMLElement>('.beast')) image.classList.toggle('keen', image.dataset.beast === beast);
  }

  private get busy(): boolean {
    return performance.now() - this.opened < LOCK || performance.now() < this.taking;
  }

  private pick(i: number): void {
    const run = this.run();
    const offer = run?.offer;
    const choice = offer?.choices[i];
    const card = this.stops[i];
    if (!run || !offer || !choice || !card || this.busy) return;
    if (offer.source === 'market') {
      if (card.disabled) return;
      this.cue('take', 0);
      run.pick(i);
      this.show(run.offer !== offer);
      const { x, y } = this.middle(i);
      this.sparks.burst(x, y, '#ffd070', 30, 380);
      return;
    }
    this.taking = performance.now() + TAKING;
    this.mark(i);
    this.cue('take', RARITIES.indexOf(rarityOf(choice)));
    card.classList.add('taken');
    this.root.classList.add('choosing');
    const { x, y } = this.middle(i);
    this.sparks.burst(x, y, TONE[rarityOf(choice)], 60, 640);
    this.sparks.burst(x, y, '#fff4d0', 24, 420);
    setTimeout(() => {
      this.root.classList.remove('choosing');
      // The climb may have been given up in the meantime.
      if (this.run() !== run || run.offer !== offer) return;
      run.pick(i);
      this.show(run.offer !== offer);
    }, TAKING);
  }

  private leave(instead: 'gold' | 'rest'): void {
    const run = this.run();
    if (!run?.offer || this.busy) return;
    this.click();
    run.decline(instead);
    this.show();
  }

  private again(): void {
    if (this.busy) return;
    if (!this.run()?.look()) return;
    this.click();
    this.show();
  }

  /** The flipper keys walk along, the launch key takes what is marked. */
  act(action: Action): void {
    const { stops } = this;
    if (action === 'left') this.mark((this.at + stops.length - 1) % stops.length);
    else if (action === 'right') this.mark((this.at + 1) % stops.length);
    else if (action === 'use') stops[this.at]?.click();
    else if (action === 'nudge') this.mark(this.at < this.count ? this.count : 0);
  }

  digit(n: number): void {
    if (n >= 1 && n <= this.count) this.pick(n - 1);
  }
}

const rarityOf = (c: Choice): Rarity =>
  c.kind === 'boon'
    ? BOONS[c.boon].slot === 'pact'
      ? 'legendary'
      : c.held.rarity
    : c.kind === 'relic'
      ? RELICS[c.relic].rarity
      : 'common';

/** What a blessing does, and what it did before: only the numbers that grew are set off. */
function better(text: string, before: string | null): HTMLElement {
  const numbers = /\d+(?:[.,]\d+)?/g;
  const old = before?.match(numbers) ?? [];
  const line = h('p');
  let from = 0;
  let n = 0;
  for (const found of text.matchAll(numbers)) {
    const was = old[n++];
    line.append(text.slice(from, found.index));
    if (was && was !== found[0]) line.append(h('s', {}, was), ' ', h('b.up', {}, found[0]));
    else line.append(h('b', {}, found[0]));
    from = found.index + found[0].length;
  }
  line.append(text.slice(from));
  return line;
}
