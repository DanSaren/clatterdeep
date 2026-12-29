import type { Action, Settings } from './store.ts';

export type Handler = (action: Action, down: boolean) => void;

/** Keys, mouse, touch and gamepad, all told as the same few actions. */
export class Input {
  private readonly settings: Settings;
  private readonly handler: Handler;
  private readonly held = new Map<string, Action>();
  private readonly pads = new Map<number, boolean>();
  /** While a key is being chosen in the settings, it goes here instead. */
  capture: ((code: string) => void) | null = null;

  constructor(settings: Settings, handler: Handler, stage: HTMLElement) {
    this.settings = settings;
    this.handler = handler;
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => this.release(e.code));
    window.addEventListener('blur', () => this.letGo());
    this.pointer(stage);
  }

  private key(e: KeyboardEvent): void {
    if (this.capture) {
      e.preventDefault();
      const take = this.capture;
      this.capture = null;
      take(trueCode(e));
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const code = trueCode(e);
    const action = (Object.keys(this.settings.keys) as Action[]).find((a) => this.settings.keys[a].includes(code));
    if (!action) return;
    if (!(e.target as HTMLElement).closest?.('button, input')) e.preventDefault();
    if (e.repeat || this.held.has(e.code)) return;
    this.held.set(e.code, action);
    this.handler(action, true);
  }

  private release(code: string): void {
    const action = this.held.get(code);
    if (!action) return;
    this.held.delete(code);
    // Two keys for one flipper: it stays up until both are let go.
    if (![...this.held.values()].includes(action)) this.handler(action, false);
  }

  letGo(): void {
    for (const code of [...this.held.keys()]) this.release(code);
  }

  /** The table itself is a button: its left half for the left flipper, its right for the right. */
  private pointer(stage: HTMLElement): void {
    stage.addEventListener('contextmenu', (e) => e.preventDefault());
    stage.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      const box = stage.getBoundingClientRect();
      const mouse = e.pointerType === 'mouse';
      const right = mouse ? e.button === 2 : e.clientX > box.left + box.width / 2;
      const action: Action = mouse && e.button === 1 ? 'use' : right ? 'right' : 'left';
      const code = `pointer-${e.pointerId}-${mouse ? e.button : 0}`;
      this.held.set(code, action);
      this.handler(action, true);
    });
    const up = (e: PointerEvent) => {
      for (const code of [...this.held.keys()])
        if (code.startsWith(`pointer-${e.pointerId}-`) && (e.pointerType !== 'mouse' || code.endsWith(`-${e.button}`))) this.release(code);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', () => this.letGo());
  }

  /** Gamepads have to be asked. */
  poll(): void {
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (!pad) continue;
      const map: [number, Action][] = [
        [4, 'left'],
        [6, 'left'],
        [5, 'right'],
        [7, 'right'],
        [0, 'use'],
        [2, 'nudge'],
        [3, 'nudge'],
        [9, 'pause'],
      ];
      for (const [button, action] of map) {
        const down = pad.buttons[button]?.pressed ?? false;
        const id = pad.index * 100 + button;
        if (down === (this.pads.get(id) ?? false)) continue;
        this.pads.set(id, down);
        if (down) {
          this.held.set(`pad-${id}`, action);
          this.handler(action, true);
        } else this.release(`pad-${id}`);
      }
    }
  }
}

/** On-screen keyboards and remote desktops send the right letter with no code, or with a wrong one. */
function trueCode(e: KeyboardEvent): string {
  if (e.code && !(e.code === 'Escape' && e.key !== 'Escape')) return e.code;
  if (e.key === ' ') return 'Space';
  return /^[a-z]$/i.test(e.key) ? `Key${e.key.toUpperCase()}` : e.key;
}

const NAMES: Record<string, string> = {
  Space: 'Space',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Escape: 'Esc',
};
export const keyName = (code: string): string => NAMES[code] ?? code.replace(/^Key|^Digit/, '');
