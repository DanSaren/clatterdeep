import { BEASTS, BOONS, SLOT_NAME } from '../game/content/boons.ts';
import { RARITY_NAME } from '../game/content/rarity.ts';
import { RELICS } from '../game/content/relics.ts';
import type { Choice } from '../game/offers.ts';
import type { Run } from '../game/run.ts';
import { worth } from '../game/stats.ts';
import type { Action } from '../platform/store.ts';
import { assetUrl } from '../render/assets.ts';
import { h } from './dom.ts';
import { icon } from './icon.ts';

const MARKET = [
  'Everything fell off a cart. Different carts.',
  'No refunds. No questions either.',
  'Shiny in, shiny out. That is the trade.',
];
/** Hands are still busy with the flippers when an offer appears. */
const LOCK = 450;

/** Whatever is on offer: blessings, relics, the magpie's cart. */
export class OfferView {
  readonly root = h('div.veil.offer', { hidden: true });
  private readonly run: () => Run | null;
  private readonly click: () => void;
  private at = 0;
  private count = 0;
  private opened = 0;

  constructor(run: () => Run | null, click: () => void) {
    this.run = run;
    this.click = click;
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  show(fresh = true): void {
    const run = this.run();
    const offer = run?.offer;
    this.root.hidden = !offer;
    if (!run || !offer) return;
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
          : 'The old beasts listen';
    const saying = market
      ? MARKET[run.stage % MARKET.length]
      : offer.beast && beast
        ? beast.sayings[(run.stage + run.level) % beast.sayings.length]
        : offer.choices[0]?.kind === 'relic'
          ? 'Take one. The rest stays with the mountain.'
          : 'Choose a blessing.';
    this.count = offer.choices.length;
    const cards = offer.choices.map((c, i) => this.card(run, c, i, market));
    const quiet = h('button.plain', { onclick: () => this.leave() }, market ? 'Walk on' : 'Leave it, for 15 gold');
    const look = !market && run.looks > 0 && h('button.plain', { onclick: () => this.again() }, `Second look (${run.looks})`);
    this.root.replaceChildren(
      h(
        'div.panel.offering',
        { role: 'dialog', 'aria-label': title },
        single && speaker ? h('img.beast', { src: assetUrl(`beast-${speaker}`), alt: '' }) : null,
        h('header', {}, h('h1', {}, title), h('p', {}, `${saying}`), market && h('p.purse', {}, icon('purse', 24), `${run.gold} gold`)),
        h('div.cards', {}, ...cards),
        h('footer', {}, look, quiet),
      ),
    );
    this.root.classList.toggle('single', single);
    this.mark(this.at);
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
        { onclick: pick, onpointerenter: hover, '--beast': BEASTS[boon.beasts[0] as keyof typeof BEASTS].colour },
        key,
        icon(c.boon, 92),
        h('h2', {}, boon.name),
        h('small', {}, `${SLOT_NAME[boon.slot]} · ${level}`),
        h('p', {}, boon.text(worth(c.boon, c.held, run.hero))),
        c.replaces && h('p.swap', {}, `Takes the place of ${BOONS[c.replaces].name}`),
      );
    }
    if (c.kind === 'heart')
      return h(
        'button.card.common',
        { onclick: pick, onpointerenter: hover, disabled: c.sold || run.gold < c.price },
        key,
        icon('life-2', 84),
        h('h2', {}, 'A Warm Meal'),
        h('small', {}, 'Mends one heart'),
        h('p', {}, 'Do not ask what is in it.'),
        price,
      );
    const r = RELICS[c.relic];
    const have = run.relic(c.relic);
    return h(
      `button.card.${r.rarity}`,
      { onclick: pick, onpointerenter: hover, disabled: c.sold || (market && run.gold < c.price) },
      key,
      icon(`relic-${c.relic}`, 92),
      h('h2', {}, r.name),
      h('small', {}, `${RARITY_NAME[r.rarity]}${have ? ` · you carry ${have}` : ''}`),
      h('p', {}, r.text),
      h('p.lore', {}, r.lore),
      price,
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
  }

  private pick(i: number): void {
    const run = this.run();
    if (!run?.offer || performance.now() - this.opened < LOCK) return;
    const { offer } = run;
    this.click();
    run.pick(i);
    this.show(run.offer !== offer);
  }

  private leave(): void {
    const run = this.run();
    if (!run?.offer || performance.now() - this.opened < LOCK) return;
    this.click();
    run.decline();
    this.show();
  }

  private again(): void {
    this.click();
    this.run()?.look();
    this.show();
  }

  /** The flipper keys walk along, the launch key takes what is marked. */
  act(action: Action): void {
    const { stops } = this;
    if (action === 'left') this.mark((this.at + stops.length - 1) % stops.length);
    else if (action === 'right') this.mark((this.at + 1) % stops.length);
    else if (action === 'use') stops[this.at]?.click();
  }

  digit(n: number): void {
    if (n >= 1 && n <= this.count) this.pick(n - 1);
  }
}
