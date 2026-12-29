import type { FoeId } from '../game/content/foes.ts';
import type { PlaceId } from '../game/tables/shape.ts';
import { atlasList, picture, surface } from '../render/assets.ts';
import { turnHue } from '../render/grade.ts';

/** A creature on a page of the book. */
export function foePicture(place: PlaceId, id: FoeId, size: number, hue = 0): HTMLCanvasElement {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const [canvas, ctx] = surface(size * ratio, size * ratio);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  const frame = atlasList(place).frames[`${id}-0`];
  if (!frame) return canvas;
  void picture(place).then((image) => {
    const k = Math.min(canvas.width / frame.w, canvas.height / frame.h, ratio * 0.62);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      image,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      (canvas.width - frame.w * k) / 2,
      canvas.height - frame.h * k,
      frame.w * k,
      frame.h * k,
    );
    if (!hue) return;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    turnHue(pixels.data, hue);
    ctx.putImageData(pixels, 0, 0);
  });
  return canvas;
}
