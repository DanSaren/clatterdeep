import { newBall, roll } from '../physics/ball.ts';
import { picture, surface } from '../render/assets.ts';
import { BallPainter } from '../render/ballart.ts';

let painter: Promise<BallPainter> | null = null;

/** A hero's ball, large and still. */
export function ballPortrait(skin: number, size: number): HTMLCanvasElement {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const [canvas, ctx] = surface(size * ratio, size * ratio);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  painter ??= picture('balls').then((image) => new BallPainter(image));
  void painter.then((p) => {
    const ball = newBall(0, 0, 0, 13);
    roll(ball, 9, 5);
    const r = size / 2 - 1;
    p.draw(ctx, skin, ball.spin, size / 2, size / 2, r, ratio, null, 0.3);
  });
  return canvas;
}
