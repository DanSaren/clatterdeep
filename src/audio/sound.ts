import type { GameEvent } from '../game/events.ts';
import type { PlaceId } from '../game/tables/shape.ts';
import type { Settings } from '../platform/store.ts';
import { forge, type Raw, type SoundName } from './foundry.ts';
import { Music } from './music.ts';
import { Voices } from './voices.ts';

/** What is heard in every fight. The long ones above all must not be worked out in the middle of it. */
const OFTEN = [
  'flip',
  'flop',
  'knock',
  'clean',
  'hit',
  'crit',
  'fall',
  'wall',
  'sling',
  'spark',
  'coin',
  'glance',
  'launch',
  'boom',
  'level',
  'surge',
  'runes',
  'gate',
  'roar',
  'windup',
  'ability',
  'wound',
  'drain',
] as const satisfies readonly SoundName[];

/** Five tones that fit together in any order. */
const SCALE = [0, 2, 4, 7, 9] as const;

/** Plays what is heard: small sounds for what happens, and the music underneath. */
export class Sound {
  private readonly settings: Settings;
  private context: AudioContext | null = null;
  private voices: Voices | null = null;
  private effects: GainNode | null = null;
  private music: Music | null = null;
  private readonly last = new Map<SoundName, number>();
  private readonly raw: Raw = {};
  private making: Promise<void> | null = null;
  private made = false;
  private place: PlaceId = 'moss';
  private mode = 0;
  /** Sparks climb a scale while they keep coming. */
  private run = 0;
  private runAt = 0;
  /** Notes of a chant answered without a miss. */
  private answered = 0;
  /** Bumpers climb the same scale as the combo grows. */
  private combo = 0;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  /** Every sound is made while the title is still being looked at. Needs no permission: nothing is heard yet. */
  make(): Promise<void> {
    this.making ??= forge(this.raw);
    return this.making;
  }

  /** Browsers allow sound only after the first click or key. */
  unlock(): void {
    if (this.context) {
      if (this.context.state !== 'running' && !document.hidden) void this.context.resume();
      return;
    }
    try {
      // A little under a tenth of a second of room: the smallest buffer a browser offers runs dry as soon as it is busy.
      const context = new AudioContext({ latencyHint: 0.09 });
      // Only a net for the loudest moments. The music goes past it, or every blow would push it down.
      const net = context.createDynamicsCompressor();
      net.threshold.value = -9;
      net.knee.value = 6;
      net.ratio.value = 12;
      net.attack.value = 0.002;
      net.release.value = 0.12;
      net.connect(context.destination);
      this.context = context;
      const { raw } = this;
      this.effects = context.createGain();
      this.effects.connect(net);
      this.voices = new Voices(context, raw, this.effects);
      this.music = new Music(context, new Voices(context, raw, context.destination), context.destination);
      this.volumes();
      void this.make().then(() => {
        this.made = true;
        this.music?.play(this.place, this.mode);
        return this.voices?.warm(OFTEN);
      });
      document.addEventListener('visibilitychange', () => void (document.hidden ? context.suspend() : context.resume()));
    } catch {
      this.context = null;
    }
  }

  volumes(): void {
    if (this.effects) this.effects.gain.value = this.settings.effects ** 1.6 * 0.75;
    this.music?.volume(this.settings.music ** 1.6 * 0.5);
  }

  /** The tune of a place: 0 for walking, 1 for its guardian. */
  play(place: PlaceId, mode: number): void {
    this.place = place;
    this.mode = mode;
    if (this.made) this.music?.play(place, mode);
  }
  heat(value: number, muffled: boolean): void {
    this.music?.heat(value, muffled);
  }
  hush(on: boolean): void {
    this.music?.heat(0, on);
  }

  /** `x` on the table decides from which side it comes. */
  private hit(name: SoundName, volume = 1, x = 298, rate = 1, gap = 0.045): void {
    const { context, voices } = this;
    if (!context || !voices || this.settings.effects <= 0) return;
    const now = context.currentTime;
    if (now - (this.last.get(name) ?? -1) < gap) return;
    this.last.set(name, now);
    // No two knocks are quite the same.
    voices.play(name, rate * (0.97 + Math.random() * 0.06), volume, (x - 298) / 300);
  }

  click(): void {
    this.hit('click', 0.7);
  }

  /** Cards on the table: dealt, revealed as something rare, taken. */
  cue(name: 'deal' | 'grand' | 'take' | 'glory', step: number): void {
    if (name === 'glory') {
      this.hit('glory', 0.8, 298, 1 + step * 0.08);
      return;
    }
    if (name === 'deal') this.hit('deal', 0.5, 298, 1 + step * 0.12);
    else if (name === 'grand') this.hit('grand', 0.6, 298, 1 + step * 0.06);
    else this.hit('take', 0.8, 298, 1 + step * 0.05);
  }

  /** Two notes up the scale for every few hits in a row. */
  private rise(): number {
    const step = Math.min(14, Math.floor(this.combo / 2));
    return 2 ** (((SCALE[step % 5] as number) + Math.floor(step / 5) * 12) / 24);
  }

  hear(e: GameEvent): void {
    switch (e.type) {
      case 'combo':
        this.combo = e.count;
        break;
      case 'flip':
        this.hit(e.up ? 'flip' : 'flop', e.up ? 0.5 : 0.25, e.side < 0 ? 200 : 400);
        break;
      case 'shot':
        this.hit('knock', Math.min(0.5, e.speed / 2600), e.ball.x, 1.3);
        if (e.clean) this.hit('clean', 0.4, e.ball.x, 1, 0.1);
        break;
      case 'hit':
        if (e.crit) this.hit('crit', 0.8, e.x);
        else if (e.direct) {
          this.hit('hit', 0.7, e.x, e.foe.kind.guardian ? 0.75 : 1);
          if (this.combo > 3) this.hit('spark', 0.35, e.x, this.rise() * 0.75);
        } else if (e.element === 'rune' || e.element === 'arrow') this.hit('wall', 0.5, e.x, 1.2, 0.06);
        break;
      case 'glance':
        this.hit('glance', 0.55, e.x);
        break;
      case 'fall':
        if (e.foe.kind.guardian) this.hit('boom', 1);
        this.hit('fall', 0.65, e.foe.x);
        break;
      case 'lies':
        this.hit('fall', 0.5, e.foe.x, 0.8);
        break;
      case 'bumper': {
        const name = {
          moss: 'bumperMoss',
          forge: 'bumperForge',
          frost: 'bumperFrost',
          library: 'bumperLibrary',
          garden: 'bumperGarden',
        } as const;
        this.hit(name[this.place], 0.65, e.prop.x, this.rise());
        break;
      }
      case 'shutter':
        this.hit('knock', 0.5, e.x);
        break;
      case 'sling':
        this.hit('sling', 0.55, e.x);
        break;
      case 'wall':
        this.hit('wall', Math.min(0.45, e.speed / 2200), e.x, 1, 0.06);
        break;
      case 'launch':
        this.hit('launch', 0.4 + e.power * 0.4, 600);
        break;
      case 'rail':
        this.hit('rail', 0.6, e.ball.x);
        break;
      case 'spinner':
        this.hit('spinner', 0.5);
        break;
      case 'rune':
        this.hit(e.all ? 'runes' : 'rune', 0.6, e.prop.x);
        break;
      case 'torch':
        this.hit('torch', 0.8, e.prop.x);
        break;
      case 'chest':
        this.hit(e.opened ? 'chest' : 'knock', 0.8, e.prop.x);
        break;
      case 'crack':
        this.hit(e.broke ? 'boom' : 'knock', 0.7, e.prop.x);
        break;
      case 'secret':
        this.hit('secret', 0.75);
        break;
      case 'gather': {
        if (e.drop.kind === 'heart') this.hit('heart', 0.7);
        else if (e.drop.kind === 'gold') this.hit('coin', 0.28, e.drop.x, 1, 0.05);
        else {
          const now = performance.now();
          this.run = now - this.runAt < 500 ? Math.min(14, this.run + 1) : 0;
          this.runAt = now;
          const step = SCALE[this.run % 5] as number;
          this.hit('spark', 0.3, e.drop.x, 2 ** ((step + Math.floor(this.run / 5) * 12) / 12 - 0.6), 0.045);
        }
        break;
      }
      case 'level':
        this.hit('level', 0.8);
        this.hit('surge', 0.6);
        break;
      case 'chant':
        this.answered = 0;
        this.hit(e.foe ? 'windup' : 'ability', 0.5);
        break;
      case 'call':
        this.hit(
          e.side === -1 ? 'drumLow' : e.side === 1 ? 'drumHigh' : 'drumBoth',
          0.95,
          e.side === -1 ? 150 : e.side === 1 ? 450 : 298,
          1,
          0.02,
        );
        break;
      case 'missed':
        this.answered = 0;
        this.hit('gum', 0.5, e.x);
        break;
      case 'sung':
        if (e.hits === e.of) {
          this.hit('grand', 0.9);
          this.hit('boom', 0.6);
        }
        break;
      case 'drum':
        this.hit(e.side < 0 ? 'drumLow' : 'drumHigh', 0.5, e.x, 1.25 + Math.min(0.5, e.count * 0.03), 0.02);
        break;
      case 'named':
        this.hit('roar', 0.7, e.foe.x, 1.2);
        this.hit('bell', 0.4, e.foe.x, 1.5);
        break;
      case 'escaped':
        this.hit('spores', 0.7, e.foe.x);
        break;
      case 'moved':
        this.hit('spit', 0.6, e.foe.x, 1.5);
        break;
      case 'grab':
        this.hit('gum', 0.9, e.foe.x, 0.8);
        break;
      case 'fly':
        this.hit('runes', 0.5, e.x, 1.5);
        break;
      case 'parry':
        // Every note that is answered stands a step above the last.
        if (e.note) {
          this.hit('answer', 0.75, e.x, 2 ** (((SCALE[this.answered % 5] as number) + Math.floor(this.answered / 5) * 12) / 12), 0.02);
          this.answered++;
          break;
        }
        this.hit('parry', e.wide ? 0.9 : 0.5, e.x, e.wide ? 0.8 : 1.15);
        break;
      case 'brace':
        this.hit('glance', 0.6, e.x, 0.7);
        break;
      case 'peal':
        this.hit('runes', 0.55, e.x, 2 ** (Math.min(6, e.tier) / 6 - 0.2));
        break;
      case 'shrine':
        this.hit('shrine', 0.7);
        break;
      case 'kickout':
        this.hit('launch', 0.4, e.x, 1.4);
        break;
      case 'drain':
        this.hit(e.saved ? 'saved' : 'drain', 0.7);
        break;
      case 'kickback':
      case 'bounce':
        this.hit('sling', 0.9, e.x, 0.7);
        break;
      case 'wound':
        this.hit(e.blocked ? 'glance' : 'wound', 0.85);
        break;
      case 'mend':
        this.hit('heart', 0.5);
        break;
      case 'rise':
        this.hit('ability', 1);
        this.hit('level', 0.8);
        break;
      case 'ready':
        this.hit('ready', 0.5);
        break;
      case 'ability':
        this.hit('ability', 0.8);
        break;
      case 'nudge':
        this.hit('nudge', 0.7);
        break;
      case 'tilt':
        this.hit('tilt', 0.8);
        break;
      case 'bolt':
        this.hit('bolt', 0.4, e.points[0]?.[0], 1, 0.07);
        break;
      case 'burst':
        if (e.r < 30) this.hit('spores', 0.5, e.x);
        else
          this.hit(
            e.element === 'fire' ? 'boom' : e.element === 'frost' ? 'freeze' : e.element === 'storm' ? 'bolt' : 'spores',
            0.55,
            e.x,
            1,
            0.08,
          );
        break;
      case 'echo':
        this.hit('bell', 0.35, e.x, 3);
        break;
      case 'frozen':
        this.hit('freeze', 0.6, e.foe.x, 1, 0.08);
        break;
      case 'spit':
        this.hit('spit', 0.6, e.x);
        break;
      case 'gummed':
        this.hit('gum', 0.8, e.flipper ? 400 : 200);
        break;
      case 'windup':
        this.hit('windup', 0.9);
        break;
      case 'blow':
        this.hit(e.foe.kind.guardian ? 'boom' : 'knock', e.foe.kind.guardian ? 1 : 0.6, e.foe.x);
        break;
      case 'staggered':
        this.hit('stagger', 0.8);
        break;
      case 'roar':
        this.hit('roar', 0.9);
        break;
      case 'quiet':
        this.hit('gate', 0.7);
        break;
      case 'veer':
        this.hit('clean', 0.5, e.gate.x, e.side < 0 ? 0.9 : 1.12);
        break;
      case 'gate':
        this.hit('door', 0.9);
        break;
      case 'over':
        this.hit(e.won ? 'bell' : 'fallen', 0.9);
        break;
      default:
        break;
    }
  }
}
