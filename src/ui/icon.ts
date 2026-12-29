import type { BoonId } from '../game/content/boons.ts';
import { assetUrl, atlasList } from '../render/assets.ts';
import { h } from './dom.ts';

const { frames } = atlasList('icons');
const sheet = { w: 2048, h: Math.max(...Object.values(frames).map((f) => f.y + f.h)) + 1 };

/** A picture from the sheet of icons, scaled to fit a square. */
export function icon(name: string, size: number): HTMLElement {
  const f = frames[name];
  if (!f) throw new Error(`No icon called ${name}`);
  const k = size / Math.max(f.w, f.h);
  const element = h('i.icon');
  element.style.cssText = `width:${size}px;height:${size}px`;
  const inner = h('b');
  inner.style.cssText = `width:${f.w * k}px;height:${f.h * k}px;background:url(${assetUrl('icons')}) ${-f.x * k}px ${-f.y * k}px/${sheet.w * k}px ${sheet.h * k}px no-repeat`;
  element.append(inner);
  return element;
}

export const boonIcon = (id: BoonId, size: number): HTMLElement => icon(id, size);
