import { h } from './dom.ts';

/** One small note that follows whatever has something to say. */
export function tooltips(root: HTMLElement): void {
  const note = h('div.tooltip', { role: 'tooltip' });
  root.append(note);
  let owner: Element | null = null;
  const hide = () => {
    owner = null;
    note.classList.remove('shown');
  };
  root.addEventListener('pointerover', (e) => {
    const target = (e.target as Element).closest('[data-tip]');
    if (target === owner) return;
    if (!target) return hide();
    owner = target;
    const [title = '', ...lines] = (target.getAttribute('data-tip') ?? '').split('\n');
    note.replaceChildren(h('strong', {}, title), ...lines.map((l) => h('p', {}, l)));
    note.classList.add('shown');
    const box = target.getBoundingClientRect();
    const own = note.getBoundingClientRect();
    const left = box.right + 10 + own.width < innerWidth ? box.right + 10 : box.left - own.width - 10;
    note.style.left = `${Math.max(8, left)}px`;
    note.style.top = `${Math.min(innerHeight - own.height - 8, Math.max(8, box.top))}px`;
  });
  root.addEventListener('pointerdown', hide);
}
