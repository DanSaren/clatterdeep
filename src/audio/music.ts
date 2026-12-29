import type { ShellId } from '../game/tables/shells.ts';
import type { SoundName } from './foundry.ts';
import { type Note, read, TUNES } from './score.ts';

type Layer = 'lead' | 'second' | 'bass' | 'drums' | 'metal';
interface Part {
  readonly notes: ReadonlyMap<number, Note>;
  readonly steps: number;
}
const part = (line: string): Part => {
  const { notes, steps } = read(line);
  return { notes: new Map(notes.map((n) => [n.at, n])), steps };
};

/** How far ahead notes are laid down. Long enough for a busy page, short enough to follow the game. */
const AHEAD = 0.45;

/** Plays the tune of a place. The deeper the trouble, the more of the band joins in. */
export class Music {
  private readonly context: AudioContext;
  private readonly buffers: Record<SoundName, AudioBuffer>;
  private readonly out: GainNode;
  private readonly muffle: BiquadFilterNode;
  private readonly layers: Record<Layer, GainNode>;
  private parts: { lead: Part; second: Part; bass: Part } | null = null;
  private place: ShellId | null = null;
  private mode = 0;
  private step = 0;
  private next = 0;

  constructor(context: AudioContext, buffers: Record<SoundName, AudioBuffer>, to: AudioNode) {
    this.context = context;
    this.buffers = buffers;
    this.out = context.createGain();
    this.muffle = context.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 9000;
    this.muffle.connect(this.out).connect(to);
    // A cave answers: one short echo that feeds a little of itself back.
    const echo = context.createDelay(1);
    echo.delayTime.value = 0.31;
    const back = context.createGain();
    back.gain.value = 0.36;
    const far = context.createBiquadFilter();
    far.type = 'lowpass';
    far.frequency.value = 1900;
    echo.connect(far).connect(back).connect(echo);
    back.connect(this.muffle);
    const layer = (volume: number, wet: number): GainNode => {
      const gain = context.createGain();
      gain.gain.value = volume;
      gain.connect(this.muffle);
      if (wet) {
        const send = context.createGain();
        send.gain.value = wet;
        gain.connect(send).connect(echo);
      }
      return gain;
    };
    this.layers = { lead: layer(0.62, 0.55), second: layer(0, 0.6), bass: layer(0.6, 0), drums: layer(0, 0.12), metal: layer(0, 0.4) };
    window.setInterval(() => this.fill(), 120);
  }

  volume(v: number): void {
    this.out.gain.value = v;
  }

  play(place: ShellId, mode: number): void {
    this.mode = mode;
    if (this.place === place) return;
    this.place = place;
    const tune = TUNES[place];
    this.parts = { lead: part(tune.lead.line), second: part(tune.second.line), bass: part(tune.bass) };
    this.step = 0;
    this.next = this.context.currentTime + 0.25;
  }

  heat(value: number, muffled: boolean): void {
    const now = this.context.currentTime;
    const set = (gain: AudioParam, to: number, slow: number) => gain.setTargetAtTime(to, now, slow);
    set(this.layers.drums.gain, value < 0.04 ? 0 : 0.25 + value * 0.55, 0.8);
    set(this.layers.second.gain, 0.12 + value * 0.3, 1.2);
    set(this.layers.metal.gain, Math.max(0, value - 0.3) * 0.5, 0.8);
    set(this.muffle.frequency, muffled ? 620 : 9000, 0.15);
  }

  private fill(): void {
    const { context, parts, place } = this;
    if (!parts || !place || context.state !== 'running' || this.out.gain.value <= 0) return;
    // After a pause the band starts again from here, instead of catching up all at once.
    if (this.next < context.currentTime) this.next = context.currentTime + 0.05;
    const tune = TUNES[place];
    const length = tune.step * (this.mode ? 0.86 : 1);
    const beat = (pattern: string): string | undefined => {
      const words = pattern.split(' ');
      return words[this.step % words.length];
    };
    while (this.next < context.currentTime + AHEAD) {
      const at = this.next;
      const lead = parts.lead.notes.get(this.step % parts.lead.steps);
      if (lead) {
        this.note(tune.lead.voice, lead, length, at, this.layers.lead, 1);
        if (this.mode) this.note('pluck', { ...lead, pitch: lead.pitch - 12 }, length, at, this.layers.lead, 0.5);
      }
      const second = parts.second.notes.get(this.step % parts.second.steps);
      if (second) this.note(tune.second.voice, second, length, at, this.layers.second, 0.6);
      const bass = parts.bass.notes.get(this.step % parts.bass.steps);
      if (bass) this.note('bass', bass, length, at, this.layers.bass, 0.75);
      for (const [pattern, voice, volume, layer] of [
        [tune.drum, 'drum', 0.9, this.layers.drums],
        [tune.tap, 'tap', 0.5, this.layers.drums],
        [tune.shake, 'shaker', 0.5, this.layers.drums],
        [tune.bell, tune.metal, 0.5, this.layers.metal],
      ] as const) {
        const stroke = beat(pattern);
        if (stroke === 'x' || stroke === 'o') this.strike(voice, 1, at, layer, stroke === 'x' ? volume : volume * 0.45);
      }
      this.step++;
      this.next += length;
    }
  }

  private note(voice: SoundName, note: Note, step: number, at: number, to: AudioNode, volume: number): void {
    // Instruments are tuned to A4, except the low ones.
    const base = voice === 'pluck' ? -12 : voice === 'bass' ? -24 : 0;
    this.strike(voice, 2 ** ((note.pitch - base) / 12), at, to, volume, note.length * step + 0.25);
  }

  private strike(voice: SoundName, rate: number, at: number, to: AudioNode, volume: number, length = 9): void {
    const source = this.context.createBufferSource();
    source.buffer = this.buffers[voice];
    source.playbackRate.value = rate;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume * (0.9 + Math.random() * 0.14), at);
    if (length < 9) gain.gain.setTargetAtTime(0, at + length, 0.09);
    source.connect(gain).connect(to);
    source.start(at);
    if (length < 9) source.stop(at + length + 0.5);
  }
}
