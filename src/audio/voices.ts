import { breathe } from '../core/work.ts';
import { RATE, type Raw, type SoundName } from './foundry.ts';

interface Voice {
  readonly name: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly ends: number;
  readonly loud: number;
}

/** So many sounds at once are plenty; more only make mud, and work for the browser. */
const MOST = 16;
/** Two of a kind may overlap, a third takes the place of the first. */
const SAME = 2;
/**
 * Seconds a voice takes to make room, and how far ahead that is planned: the clock a page sees lags behind
 * what is being played, and a fade that lies in the past is a cut, and a cut is a click.
 */
const OUT = 0.03;
const LEAD = 0.05;
/** Prepared sounds kept, in samples: about 32 MB, enough for the longest tune. */
const STORE = 8_000_000;

/**
 * Plays prepared sounds. Every pitch is worked out once, ahead of the first use, and then played as it is:
 * browsers that must bend, pan and squeeze every sound while many overlap fall behind, and that crackles.
 */
export class Voices {
  private readonly context: BaseAudioContext;
  private readonly raw: Raw;
  private readonly sides: readonly GainNode[];
  private readonly made = new Map<string, AudioBuffer>();
  private stored = 0;
  private playing: Voice[] = [];

  constructor(context: BaseAudioContext, raw: Raw, out: AudioNode) {
    this.context = context;
    this.raw = raw;
    // Left, middle, right: three places on the table are all an ear can tell in this noise.
    this.sides = [-0.5, 0, 0.5].map((pan) => {
      const gain = context.createGain();
      const side = context.createStereoPanner();
      side.pan.value = pan;
      gain.connect(side).connect(out);
      return gain;
    });
  }

  /** A sound at a pitch, at the pace of the sound card. Pitches lie a quarter tone apart. Nothing yet, while it is still being made. */
  prepared(name: SoundName, rate: number, seconds = 99): AudioBuffer | null {
    const step = Math.round(Math.log2(rate) * 24);
    const long = Math.min(99, Math.ceil(seconds * 4) / 4);
    const key = `${name}|${step}|${long}`;
    const found = this.made.get(key);
    if (found) {
      // Whatever was used last is thrown away last.
      this.made.delete(key);
      this.made.set(key, found);
      return found;
    }
    const raw = this.raw[name];
    if (!raw) return null;
    const buffer = bend(this.context, raw, 2 ** (step / 24), long);
    this.made.set(key, buffer);
    this.stored += buffer.length;
    for (const [old, b] of this.made) {
      if (this.stored < STORE) break;
      this.made.delete(old);
      this.stored -= b.length;
    }
    return buffer;
  }

  /** Has a sound ready in the three shades it is played in, so that its first time is as quick as any other. */
  async warm(names: readonly SoundName[]): Promise<void> {
    for (const name of names)
      for (const shade of [0, -1, 1]) {
        await breathe();
        this.prepared(name, 2 ** (shade / 24));
      }
  }

  /** `x` from -1 on the left to 1 on the right. */
  play(name: SoundName, rate: number, volume: number, x: number): void {
    const now = this.context.currentTime;
    this.playing = this.playing.filter((v) => v.ends > now);
    const same = this.playing.filter((v) => v.name === name);
    if (same.length >= SAME) this.hush(same[0] as Voice, now);
    if (this.playing.length >= MOST) {
      const least = this.playing.reduce((a, b) => (b.loud * (b.ends - now) < a.loud * (a.ends - now) ? b : a));
      if (least.loud > volume * 1.6) return;
      this.hush(least, now);
    }
    const buffer = this.prepared(name, rate);
    if (!buffer) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.sides[x < -0.3 ? 0 : x > 0.3 ? 2 : 1] as GainNode);
    source.start();
    this.playing.push({ name, source, gain, ends: now + buffer.duration, loud: volume });
  }

  private hush(voice: Voice, now: number): void {
    voice.gain.gain.setValueAtTime(voice.loud, now + LEAD);
    voice.gain.gain.linearRampToValueAtTime(0, now + LEAD + OUT);
    voice.source.stop(now + LEAD + OUT + 0.02);
    this.playing.splice(this.playing.indexOf(voice), 1);
  }
}

/** Reads a sound faster or slower, along a smooth curve through its samples. */
function bend(context: BaseAudioContext, raw: Float32Array, rate: number, seconds: number): AudioBuffer {
  const step = (rate * RATE) / context.sampleRate;
  const length = Math.max(1, Math.min(Math.floor((raw.length - 3) / step), Math.round(seconds * context.sampleRate)));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const out = buffer.getChannelData(0);
  const fade = Math.min(length, Math.round(0.008 * context.sampleRate));
  for (let i = 0; i < length; i++) {
    const at = i * step;
    const k = Math.floor(at);
    const t = at - k;
    const a = raw[k > 0 ? k - 1 : 0] as number;
    const b = raw[k] as number;
    const c = raw[k + 1] as number;
    const d = raw[k + 2] as number;
    const smooth = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const left = length - i;
    out[i] = left < fade ? (smooth * left) / fade : smooth;
  }
  return buffer;
}
