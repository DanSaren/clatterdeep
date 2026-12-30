import { surface } from './assets.ts';

/** Lettering is dear. Every word is drawn once, and then only copied. */
const MOST = 400;
/** By size, colour and text: three looks into a table, and nothing is glued together for a word that is already there. */
const printed = new Map<number, Map<string, Map<string, HTMLCanvasElement>>>();
let count = 0;

function print(text: string, colour: string, size: number): HTMLCanvasElement {
  const known = printed.get(size)?.get(colour)?.get(text);
  if (known) return known;
  if (++count > MOST) {
    printed.clear();
    count = 1;
  }
  const font = `700 ${size}px Grenze, serif`;
  const [, probe] = surface(1, 1);
  probe.font = font;
  const [canvas, ctx] = surface(probe.measureText(text).width + size * 0.6, size * 1.4);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.22);
  ctx.strokeStyle = 'rgba(16,10,18,.92)';
  ctx.strokeText(text, size * 0.3, size * 0.7);
  ctx.fillStyle = colour;
  ctx.fillText(text, size * 0.3, size * 0.7);
  const colours = printed.get(size) ?? new Map<string, Map<string, HTMLCanvasElement>>();
  const texts = colours.get(colour) ?? new Map<string, HTMLCanvasElement>();
  printed.set(size, colours);
  colours.set(colour, texts);
  texts.set(text, canvas);
  return canvas;
}

/** Writes a word with its middle at a point, in pixels. */
export function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, colour: string, pop = 1): void {
  const image = print(text, colour, size);
  const w = image.width * pop;
  const h = image.height * pop;
  ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
}
