import type { Element, GameEvent } from '../game/events.ts';
import type { Run } from '../game/run.ts';
import type { Scene } from './scene.ts';
import { px, py } from './view.ts';

export const COLOUR: Record<Element, string> = {
  iron: '#fff2d0',
  storm: '#9cc4ff',
  fire: '#ff9a3c',
  frost: '#a8e6ff',
  moss: '#a8e860',
  arrow: '#ffe2a0',
  rune: '#8cf4ff',
};
/** What flies off each creature when it is struck. */
const DUST: Record<string, string> = {
  burrkin: '#a87840',
  shellback: '#5ab088',
  puffcap: '#b080d8',
  glimmoth: '#e8dcff',
  cinderling: '#ff8a30',
  gobsmith: '#b8c0cc',
  keggit: '#d06040',
  wheezer: '#e09060',
  rimeling: '#e0f4ff',
  barrowman: '#e8dcc0',
  sleetwing: '#8cb0e0',
  candlewidow: '#90a8d0',
  gnarl: '#a07848',
  maw: '#ff9040',
  belleater: '#8cd0ff',
};

/** Turns what happened into sparks, light and a little shaking. */
export function react(scene: Scene, _run: Run, e: GameEvent): void {
  const { fx } = scene;
  switch (e.type) {
    case 'hit': {
      const dust = DUST[e.foe.kind.id] ?? '#ffffff';
      if (e.direct) {
        fx.spray(e.x, e.y, 16, e.crit ? 14 : 7, dust, 130, { bright: false, size: 3.2 });
        fx.spray(e.x, e.y, 18, e.crit ? 12 : 5, '#fff0b8', 190);
        fx.flash(e.x, e.y, e.crit ? 60 : 36, '#ffd890', 0.16);
        scene.shake = Math.max(scene.shake, e.crit ? 4 : 1.6);
      } else fx.spray(e.x, e.y, 18, 3, COLOUR[e.element], 90);
      const small = !e.direct && e.element === 'fire';
      fx.say(
        `${Math.max(1, Math.round(e.amount))}${e.crit ? '!' : ''}`,
        px(e.x) + (Math.random() - 0.5) * 22,
        py(e.y, e.foe.r * 1.9),
        e.crit ? '#ffd23c' : COLOUR[e.element],
        e.crit ? 27 : small ? 13 : e.direct ? 20 : 16,
      );
      break;
    }
    case 'glance':
      fx.spray(e.x, e.y, 14, 9, '#e8f2ff', 200);
      fx.wave(e.x, e.y, 26, '#d0e4ff', 0.22);
      if (e.broke) fx.say('Shield broken', px(e.foe.x), py(e.foe.y, 60), '#d8e6f8', 15, 0.9);
      break;
    case 'fall': {
      const big = e.foe.kind.guardian !== undefined;
      fx.spray(e.foe.x, e.foe.y, 14, big ? 60 : 16, DUST[e.foe.kind.id] ?? '#ffffff', big ? 320 : 170, {
        bright: false,
        size: big ? 7 : 4,
        life: 0.7,
      });
      fx.spray(e.foe.x, e.foe.y, 14, big ? 60 : 9, '#fff0c0', big ? 380 : 190, { life: 0.6 });
      fx.flash(e.foe.x, e.foe.y, big ? 260 : 60, '#ffe0a0', big ? 0.8 : 0.22);
      fx.wave(e.foe.x, e.foe.y, big ? 300 : 44, '#ffe8b8', big ? 0.9 : 0.3);
      scene.shake = Math.max(scene.shake, big ? 16 : 2.6);
      break;
    }
    case 'lies':
      fx.spray(e.foe.x, e.foe.y, 10, 12, '#e8dcc0', 140, { bright: false, size: 3 });
      fx.say('He will rise!', px(e.foe.x), py(e.foe.y, 40), '#bcd8f0', 16, 1.2);
      break;
    case 'windup':
      fx.wave(e.foe.x, e.foe.y, 130, '#ff7a4c', 0.7);
      break;
    case 'blow':
      scene.shake = Math.max(scene.shake, e.foe.kind.guardian ? 14 : 4);
      if (e.foe.kind.guardian) fx.wave(e.foe.x, e.foe.y + 30, 420, '#ff9a6c', 0.7);
      break;
    case 'staggered':
      fx.say('Staggered!', px(e.foe.x), py(e.foe.y, 110), '#ffe88a', 28, 1.4);
      fx.flash(e.foe.x, e.foe.y, 170, '#ffe8a0', 0.5);
      scene.shake = Math.max(scene.shake, 9);
      break;
    case 'roar':
      fx.wave(e.foe.x, e.foe.y, 280, '#ffd0a0', 0.6);
      scene.shake = Math.max(scene.shake, 11);
      break;
    case 'spit':
      fx.spray(e.x, e.y, 20, 6, '#e0ffa0', 80);
      break;
    case 'frozen':
      fx.spray(e.foe.x, e.foe.y, 20, 14, '#d8f6ff', 130, { size: 3 });
      fx.wave(e.foe.x, e.foe.y, 40, '#a8e6ff', 0.3);
      break;
    case 'mended':
      fx.spray(e.foe.x, e.foe.y, 14, 8, '#9cf0ff', 50, { weight: -90, life: 0.7 });
      break;
    case 'bumper':
      fx.spray(e.prop.x, e.prop.y, 20, 6, '#ffe0a0', 170);
      fx.wave(e.prop.x, e.prop.y, 40, '#ffd08a', 0.22);
      scene.shake = Math.max(scene.shake, 1.8);
      break;
    case 'sling':
      fx.spray(e.x, e.y, 14, 5, '#ffd090', 150);
      scene.shake = Math.max(scene.shake, 1.2);
      break;
    case 'rune':
      fx.spray(e.prop.x, e.prop.y, 18, 10, '#8cf4ff', 150);
      if (e.all) {
        fx.say('The runes wake', px(e.prop.x), py(e.prop.y, 50), '#a8f6ff', 22, 1.4);
        fx.wave(e.prop.x, e.prop.y, 160, '#8cf4ff', 0.6);
      }
      break;
    case 'torch':
      fx.spray(e.prop.x, e.prop.y, 28, 14, '#ffb040', 120);
      fx.flash(e.prop.x, e.prop.y, 80, '#ffa040', 0.4);
      break;
    case 'chest':
      if (e.opened) {
        fx.spray(e.prop.x, e.prop.y, 16, 26, '#ffe08a', 190, { life: 0.8 });
        fx.flash(e.prop.x, e.prop.y, 120, '#ffd870', 0.6);
      } else fx.say(`${e.price} gold to open`, px(e.prop.x), py(e.prop.y, 40), '#d8c8b0', 15, 1);
      break;
    case 'crack':
      fx.spray(e.prop.x, e.prop.y, 12, e.broke ? 30 : 9, '#8a8478', e.broke ? 220 : 130, { bright: false, size: 5, life: 0.7 });
      scene.shake = Math.max(scene.shake, e.broke ? 7 : 2);
      break;
    case 'shot':
      fx.spray(e.ball.x, e.ball.y + 10, 8, 4, '#ffe8c0', 110);
      break;
    case 'launch':
      fx.spray(600, 1110, 6, 12, '#d8c8a8', 90, { bright: false, size: 4 });
      break;
    case 'spinner':
      scene.spin[e.index] = Math.min(3, e.speed / 380);
      fx.spray(e.index === 0 ? 50 : 546, 330, 16, 7, '#ffe0a0', 130);
      break;
    case 'kickback':
      fx.flash(e.x, e.y, 80, '#ffd080', 0.4);
      fx.say('Kickback!', px(e.x < 298 ? 80 : 520), py(e.y, 30), '#ffe0a0', 20, 1);
      break;
    case 'bounce':
      fx.spray(e.x, 1092, 8, 14, '#ffe08a', 180);
      fx.flash(e.x, 1092, 90, '#ffc860', 0.3);
      break;
    case 'drain':
      if (e.saved) fx.say('Saved', px(298), py(1000), '#ffe8b0', 26, 1.1);
      break;
    case 'wound':
      if (e.blocked) fx.say('Thick hide', px(298), py(900), '#b8e890', 24, 1.1);
      else scene.shake = Math.max(scene.shake, 9);
      break;
    case 'level':
      fx.say('A blessing waits at the shrine', px(298), py(620), '#ffe9a8', 25, 2.4);
      break;
    case 'relic':
      fx.flash(e.x, e.y, 110, '#ffe0a0', 0.5);
      break;
    case 'secret':
      fx.say('A secret!', px(298), py(520), '#fff0a8', 30, 1.8);
      break;
    case 'nudge':
      scene.tiltX = e.dx * 7;
      scene.tiltY = -7;
      break;
    case 'tilt':
      fx.say('TILT', px(298), py(640), '#ff6a4c', 60, 2.2);
      break;
    case 'bolt': {
      fx.bolt(e.points);
      const last = e.points[e.points.length - 1];
      if (last) fx.flash(last[0], last[1], 60, '#8fb8ff', 0.2);
      break;
    }
    case 'burst':
      if (e.r < 30) {
        fx.spray(e.x, e.y, 12, 8, '#d8f0a0', 110);
        break;
      }
      fx.wave(e.x, e.y, e.r, COLOUR[e.element], 0.4);
      fx.flash(e.x, e.y, e.r, COLOUR[e.element], 0.3);
      fx.spray(e.x, e.y, 10, 12, COLOUR[e.element], e.r * 2.2);
      if (e.element === 'fire') scene.shake = Math.max(scene.shake, 5);
      break;
    case 'echo':
      fx.wave(e.x, e.y, e.r, '#ffe08a', 0.6);
      break;
    case 'gather':
      if (e.drop.kind === 'heart') fx.spray(e.drop.x, e.drop.y, 12, 10, '#ff9a9a', 100, { weight: -50 });
      else fx.spray(e.drop.x, e.drop.y, 10, 2, e.drop.kind === 'gold' ? '#ffe08a' : '#8cf0b8', 60);
      break;
    case 'ability':
      fx.flash(298, 900, 320, '#ffd070', 0.5);
      break;
    case 'rise':
      fx.flash(298, 900, 420, '#ffb050', 1);
      fx.say('Not yet.', px(298), py(700), '#ffd890', 44, 2.2);
      break;
    case 'chamber':
      fx.clear();
      void scene.prepare();
      break;
    default:
      break;
  }
}
