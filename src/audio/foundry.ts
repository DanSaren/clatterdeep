import { breathe } from '../core/work.ts';

/** Makes every sound from numbers, once. Playing them later costs next to nothing. */
export const RATE = 32000;

type Wave = (t: number, i: number) => number;

const sine = (f: number, t: number): number => Math.sin(6.28318 * f * t);
const fade = (t: number, speed: number): number => Math.exp(-t * speed);
const noise = (): number => Math.random() * 2 - 1;

/** A tone that slides from one pitch to another. */
const slide = (from: number, to: number, speed: number) => {
  let phase = 0;
  return (t: number): number => {
    phase += (to + (from - to) * Math.exp(-t * speed)) / RATE;
    return Math.sin(6.28318 * phase);
  };
};
/** Noise with the harsh top taken off; `k` from 0 dull to 1 bright. */
const hiss = (k: number) => {
  let last = 0;
  return (): number => {
    last += (noise() - last) * k;
    return last;
  };
};
/** Struck metal: tones that do not quite agree with each other. */
const ring = (f: number, t: number, speed: number, parts: readonly number[] = [1, 2.76, 5.4, 8.93]): number =>
  parts.reduce((sum, p, i) => sum + (sine(f * p, t) * fade(t, speed * (1 + i * 0.7))) / (i + 1.4), 0);

const notes =
  (list: readonly number[], gap: number, voice: (f: number, t: number) => number): Wave =>
  (t) =>
    list.reduce((sum, semitone, i) => (t >= i * gap ? sum + voice(440 * 2 ** (semitone / 12), t - i * gap) : sum), 0);
const harp = (f: number, t: number): number => (sine(f, t) + sine(f * 2, t) * 0.4 + sine(f * 3, t) * 0.16) * fade(t, 5) * 0.5;
const chime = (f: number, t: number): number => ring(f, t, 3.4, [1, 2, 3.01]) * 0.6;

export type SoundName = keyof ReturnType<typeof recipes>;

/** Length in seconds and shape of every sound. */
const recipes = () => {
  const dull = hiss(0.12);
  const mid = hiss(0.35);
  const bright = hiss(0.9);
  const boom = slide(150, 38, 9);
  const thump = slide(210, 60, 22);
  const drop = slide(620, 90, 3.4);
  const zap = slide(2600, 180, 14);
  const spring = slide(120, 520, 7);
  const knock = slide(330, 130, 60);
  const growl = slide(52, 74, 1.4);
  const howl = slide(420, 110, 2.2);
  const drumLow = slide(190, 92, 26);
  const drumHigh = slide(330, 176, 30);
  const drumBoth = slide(150, 58, 16);
  return {
    flip: [0.12, (t) => knock(t) * fade(t, 42) * 0.9 + bright() * fade(t, 190) * 0.5 + dull() * fade(t, 60)],
    flop: [0.09, (t) => dull() * fade(t, 70) * 1.2 + sine(110, t) * fade(t, 60) * 0.3],
    bumperMoss: [0.34, (t) => sine(210 + 190 * fade(t, 16), t) * fade(t, 11) * 0.8 + mid() * fade(t, 90) * 0.4],
    bumperForge: [0.5, (t) => ring(392, t, 9) * 0.8 + mid() * fade(t, 80) * 0.5],
    bumperFrost: [0.6, (t) => ring(880, t, 8, [1, 2.4, 4.1]) * 0.6 + bright() * fade(t, 130) * 0.25],
    bumperLibrary: [0.45, (t) => ring(523, t, 10, [1, 2.02, 3.1]) * 0.55 + sine(170 + 120 * fade(t, 20), t) * fade(t, 16) * 0.6],
    bumperGarden: [0.5, (t) => ring(698, t, 9, [1, 1.5, 2.98]) * 0.5 + sine(250 + 200 * fade(t, 14), t) * fade(t, 13) * 0.45],
    drumLow: [0.5, (t) => drumLow(t) * fade(t, 9) * 1.1 + mid() * fade(t, 70) * 0.6],
    drumHigh: [0.42, (t) => drumHigh(t) * fade(t, 11) * 1.05 + bright() * fade(t, 90) * 0.45],
    drumBoth: [0.7, (t) => (drumBoth(t) + sine(66, t) * 0.5) * fade(t, 7) + mid() * fade(t, 40) * 0.7],
    answer: [0.6, (t) => ring(523, t, 7, [1, 2, 3.01, 4.2]) * 0.62 + bright() * fade(t, 150) * 0.3],
    glory: [
      2.6,
      (t) =>
        notes([0, 7, 12, 16, 19, 24, 28], 0.07, chime)(t, 0) * 0.8 +
        boom(t) * fade(t, 5) * 0.5 +
        sine(131, t) * Math.min(1, t * 6) * fade(t, 1.6) * 0.25,
    ],
    sling: [0.13, (t) => sine(170 + 260 * fade(t, 40), t) * fade(t, 26) * 0.7 + bright() * fade(t, 110) * 0.4],
    hit: [0.2, (t) => thump(t) * fade(t, 20) * 0.95 + mid() * fade(t, 48) * 0.6],
    crit: [0.42, (t) => boom(t) * fade(t, 9) + bright() * fade(t, 34) * 0.55 + ring(1240, t, 12) * 0.25],
    glance: [0.36, (t) => ring(1480, t, 13, [1, 1.51, 2.63]) * 0.6 + bright() * fade(t, 160) * 0.35],
    fall: [0.3, (t) => sine(300 - 220 * Math.min(1, t * 6), t) * fade(t, 13) * 0.5 + dull() * fade(t, 15) * 1.3],
    wall: [0.06, (t) => mid() * fade(t, 110) * 0.7 + sine(420, t) * fade(t, 120) * 0.25],
    launch: [0.4, (t) => spring(t) * fade(t, 9) * 0.5 + mid() * fade(t, 14) * 0.6],
    rail: [1.1, (t) => mid() * (0.35 + 0.65 * Math.abs(sine(11 + t * 7, t))) * Math.min(1, (1.1 - t) * 3) * 0.55 + ring(520, t, 6) * 0.2],
    spinner: [0.5, (t) => ((t * (30 - t * 34)) % 1 < 0.28 ? bright() : 0) * fade(t, 4) * 0.45],
    rune: [0.7, (t) => chime(660, t) * 0.7 + sine(990, t) * fade(t, 6) * 0.2],
    runes: [1.4, notes([3, 7, 10, 15, 19], 0.09, chime)],
    torch: [0.6, (t) => dull() * Math.min(1, t * 14) * fade(t, 6) * 2.4],
    chest: [1.3, notes([-2, 3, 7, 12, 15], 0.075, harp)],
    knock: [0.18, (t) => thump(t) * fade(t, 26) * 0.6 + dull() * fade(t, 40)],
    coin: [0.3, (t) => ring(t < 0.05 ? 1760 : 2349, t < 0.05 ? t : t - 0.05, 14, [1, 2.7]) * 0.42],
    spark: [0.16, (t) => harp(1320, t * 1.0) * 0.55],
    heart: [0.8, notes([0, 4, 7, 12], 0.08, harp)],
    wound: [0.6, (t) => boom(t) * fade(t, 6) + mid() * fade(t, 18) * 0.7],
    drain: [0.8, (t) => drop(t) * fade(t, 3.4) * 0.5 + dull() * fade(t, 6) * 0.7],
    saved: [0.5, notes([7, 12, 14], 0.06, harp)],
    level: [1.5, notes([0, 5, 9, 12, 17], 0.1, chime)],
    shrine: [1.8, notes([5, 9, 12, 16, 21, 24], 0.07, harp)],
    surge: [
      1.4,
      (t) =>
        sine(98 + 300 * Math.min(1, t * 1.6), t) * Math.min(1, t * 6) * fade(t, 2.6) * 0.4 +
        bright() * Math.min(1, t * 3) * fade(t, 4.5) * 0.35,
    ],
    clean: [0.3, (t) => ring(1568, t, 12, [1, 2, 3.01]) * 0.5 + bright() * fade(t, 130) * 0.25],
    parry: [1.1, (t) => ring(622, t, 4, [1, 1.5, 2.76, 4.1]) * 0.7 + boom(t) * fade(t, 9) * 0.6 + bright() * fade(t, 40) * 0.5],
    deal: [0.3, (t) => mid() * Math.min(1, t * 40) * fade(t, 17) * 0.9 + harp(880, t) * fade(t, 5) * 0.35],
    grand: [1.6, notes([3, 10, 15, 19, 22, 27], 0.055, chime)],
    take: [1.4, (t) => boom(t) * fade(t, 8) * 0.6 + notes([0, 7, 12, 16, 19, 24], 0.045, harp)(t, 0) * 0.9 + bright() * fade(t, 22) * 0.2],
    ready: [1.2, notes([12, 19], 0.1, chime)],
    ability: [
      1.1,
      (t) =>
        sine(196 + 420 * Math.min(1, t * 2), t) * Math.min(1, t * 8) * fade(t, 3.2) * 0.35 + mid() * Math.min(1, t * 5) * fade(t, 4) * 0.7,
    ],
    nudge: [0.24, (t) => boom(t * 1.6) * fade(t, 15) * 0.9 + dull() * fade(t, 25)],
    tilt: [0.9, (t) => Math.sign(sine(82, t)) * fade(t, 2.6) * 0.28 + dull() * fade(t, 4)],
    bolt: [0.36, (t) => zap(t) * fade(t, 11) * 0.3 + bright() * fade(t, 13) * (Math.random() < 0.6 ? 0.7 : 0.1)],
    boom: [0.8, (t) => boom(t) * fade(t, 5) + mid() * fade(t, 9) * 0.9],
    freeze: [0.6, (t) => ring(2093, t, 8, [1, 1.34, 1.87, 2.6]) * 0.36 + bright() * fade(t, 26) * 0.3],
    spores: [0.4, (t) => dull() * fade(t, 9) * 1.8],
    arrow: [0.16, (t) => bright() * Math.min(1, t * 60) * fade(t, 34) * 0.4],
    secret: [
      2.2,
      notes(
        [7, 6, 3, -3, -4, 4, 8, 12].map((n) => n + 2),
        0.13,
        chime,
      ),
    ],
    door: [1, (t) => dull() * (0.6 + 0.4 * sine(17, t)) * Math.min(1, t * 8) * fade(t, 3) * 1.8 + boom(t) * fade(t, 6) * 0.4],
    gate: [1.6, notes([-7, 0, 5, 12, 17], 0.12, harp)],
    windup: [
      2,
      (t) => (growl(t) + sine(107, t) * 0.4) * Math.min(1, t * 3) * Math.min(1, (2 - t) * 3) * 0.6 + dull() * 0.35 * Math.min(1, t),
    ],
    stagger: [2, (t) => ring(174, t, 2, [1, 2.1, 2.9, 4.2]) + bright() * fade(t, 30) * 0.3],
    roar: [1.3, (t) => howl(t) * (0.6 + 0.4 * sine(33, t)) * fade(t, 2.4) * 0.6 + mid() * fade(t, 2.6) * 0.9],
    spit: [0.25, (t) => sine(260 + 340 * t * 4, t) * fade(t, 14) * 0.4 + dull() * fade(t, 22)],
    gum: [0.35, (t) => sine(150 - 60 * t, t) * (0.6 + 0.4 * sine(24, t)) * fade(t, 9) * 0.6 + dull() * fade(t, 12)],
    fallen: [3.2, notes([3, 2, -2, -5, -9], 0.34, harp)],
    bell: [6, (t) => ring(147, t, 0.55, [1, 2, 2.4, 3, 4.5, 5.33]) * 0.9 + bright() * fade(t, 60) * 0.3],
    click: [0.05, (t) => mid() * fade(t, 120) * 0.6 + sine(700, t) * fade(t, 130) * 0.3],
    // Instruments for the music, tuned to A.
    pluck: [1.6, string(220, 0.996)],
    lute: [1.4, string(440, 0.993)],
    bass: [1.4, (t) => (sine(110, t) + sine(220, t) * 0.35 + sine(330, t) * 0.12) * Math.min(1, t * 90) * fade(t, 3.2) * 0.8],
    flute: [
      2.4,
      (t) =>
        (sine(440, t + 0.0006 * Math.sin(t * 32) * Math.min(1, t * 2)) + sine(880, t) * 0.16 + bright() * 0.03) *
        Math.min(1, t * 14) *
        Math.min(1, (2.4 - t) * 5) *
        0.5,
    ],
    glass: [2.4, (t) => ring(440, t, 1.9, [1, 2, 3.98]) * 0.6],
    drum: [0.5, (t) => boom(t) * fade(t, 9) + dull() * fade(t, 50) * 0.7],
    tap: [0.18, (t) => sine(230, t) * fade(t, 30) * 0.5 + mid() * fade(t, 60) * 0.5],
    shaker: [0.08, (t) => bright() * Math.min(1, t * 90) * fade(t, 46) * 0.35],
    anvil: [0.7, (t) => ring(1318, t, 7, [1, 1.42, 2.72, 4.1]) * 0.5],
  } satisfies Record<string, [number, Wave]>;
};

/** A plucked string (Karplus and Strong): a burst of noise that goes round and loses its edge. */
function string(f: number, keep: number): Wave {
  const line = Float32Array.from({ length: Math.round(RATE / f) }, noise);
  let at = 0;
  return (t) => {
    const next = (at + 1) % line.length;
    const out = line[at] as number;
    line[at] = ((out + (line[next] as number)) / 2) * keep;
    at = next;
    return out * Math.min(1, t * 400) * 0.75;
  };
}

/** Raw sounds, as far as they are made. */
export type Raw = Partial<Record<SoundName, Float32Array>>;

/** Fills in one sound after the other, a little at a time: the first key must not make anybody wait. */
export async function forge(out: Raw): Promise<void> {
  for (const [name, [length, wave]] of Object.entries(recipes()) as [SoundName, [number, Wave]][]) {
    const data = new Float32Array(Math.round(length * RATE));
    const tail = 0.012 * RATE;
    // Nothing in the world begins in no time at all: without a rise every knock is a click as well.
    const rise = 0.0016 * RATE;
    // `t` must only ever move forward: slides and strings remember where they were.
    for (let i = 0; i < data.length; i++) {
      if (i % 2048 === 0) await breathe();
      data[i] = Math.tanh(wave(i / RATE, i)) * Math.min(1, (i + 1) / rise, (data.length - i) / tail);
    }
    out[name] = data;
  }
}
