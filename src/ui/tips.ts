import type { GameEvent } from '../game/events.ts';
import type { Profile } from '../game/profile.ts';
import type { Run } from '../game/run.ts';
import { keyName } from '../platform/input.ts';
import type { Settings } from '../platform/store.ts';
import { h, setText } from './dom.ts';

/** One line of advice at the moment it is of use, and never again. */
export class Tips {
  readonly root = h('p.tip', { role: 'status' });
  private readonly profile: Profile;
  private readonly settings: Settings;
  private readonly save: () => void;
  private left = 0;
  private waited = 0;
  private readonly queue: string[] = [];

  constructor(profile: Profile, settings: Settings, save: () => void) {
    this.profile = profile;
    this.settings = settings;
    this.save = save;
  }

  private key(action: keyof Settings['keys']): string {
    return this.settings.keys[action].slice(0, 2).map(keyName).join(' or ');
  }

  private teach(id: string, text: string): void {
    if (this.profile.tips.includes(id)) return;
    this.profile.tips.push(id);
    this.queue.push(text);
    this.save();
  }

  clear(): void {
    this.queue.length = 0;
    this.left = 0;
    this.root.classList.remove('shown');
  }

  hear(e: GameEvent, run: Run): void {
    if (e.type === 'launch') {
      this.teach('flip', `${this.key('left')} and ${this.key('right')} raise the flippers.`);
      this.teach(
        'foes',
        'Strike the foes with the ball. Every shot from a flipper throws light at the lowest one, and a clean one throws two.',
      );
    } else if (e.type === 'level') this.teach('shrine', 'You have earned a blessing. Shoot the ball into the lit shrine to choose it.');
    else if (e.type === 'quiet')
      // A name of its own: whoever knows the old doors should hear of this as well.
      this.teach('ascent', 'All quiet, and up is down. Tap a flipper to send the ball to the next door on that side.');
    else if (e.type === 'ready') this.teach('ability', `The lantern is full. ${this.key('use')} calls ${run.hero.ability.name}.`);
    else if (e.type === 'windup')
      this.teach(
        'parry',
        'A heavy blow is coming. Raise a flipper just as the wave reaches it, and it flies back. Hit hard before that, and it never comes.',
      );
    else if (e.type === 'chant')
      this.teach(
        'chant',
        e.foe
          ? `Answer the beat: ${this.key('left')} for blue on the left, ${this.key('right')} for amber on the right, just as each light meets its ring.`
          : 'Your own music now. Answer each light as it meets its ring.',
      );
    else if (e.type === 'call' && e.foe && !e.foe.kind.guardian)
      this.teach('sing', 'She sings one note for each flipper. Answer on the side it rolls to.');
    else if (e.type === 'drum') this.teach('drum', 'In time! Keep flipping left and right with the glow, wherever the ball is.');
    else if (e.type === 'grab') this.teach('grab', 'Snapjaws catch the ball and spit it at your flippers. Be ready.');
    else if (e.type === 'fly') this.teach('fly', 'A lanternfly! Catch it with the ball before it is across.');
    else if (e.type === 'peal') this.teach('peal', 'Hits in a row make the mountain ring. The longer the run, the more it fights for you.');
    else if (e.type === 'wound' && run.chamber.living.some((f) => f.state === 'strikes'))
      this.teach('hearth', 'Foes at the lantern line strike at your flippers. Raise one as the blow arrives to block it.');
    else if (e.type === 'drain' && !e.saved)
      this.teach('nudge', `A lost ball costs a heart. ${this.key('nudge')} nudges the table, but too much tilts it.`);
    else if (e.type === 'chest' && !e.opened) this.teach('chest', 'Chests open for gold. The price is on the front.');
    else if (e.type === 'gummed') this.teach('gum', 'A stuck flipper comes loose by itself. Hit the shots in the air to stop them.');
  }

  tick(run: Run, dt: number): void {
    const waiting = run.chamber.waiting !== null && !run.chamber.drawing && run.chamber.autoLaunch <= 0;
    this.waited = waiting ? this.waited + dt : 0;
    if (this.left > 0) this.left -= dt;
    else if (this.queue.length) {
      setText(this.root, this.queue.shift() as string);
      this.left = 6.5;
    }
    const launch = this.left <= 0 && this.waited > (run.stage === 0 ? 0.4 : 5);
    if (launch) setText(this.root, `Hold ${this.key('use')}, then let go.`);
    this.root.classList.toggle('shown', this.left > 0.3 || launch);
  }
}
