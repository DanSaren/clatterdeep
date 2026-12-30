import { BEASTS } from '../game/content/boons.ts';
import { NAMED } from '../game/content/named.ts';
import { RARITIES, type Rarity } from '../game/content/rarity.ts';
import { RELICS } from '../game/content/relics.ts';
import type { Element, GameEvent } from '../game/events.ts';
import type { Run } from '../game/run.ts';
import { pealName } from './ambience.ts';
import { HEAT } from './ballview.ts';
import type { Scene } from './scene.ts';
import { px, py, WINDOW } from './view.ts';

export const COLOUR: Record<Element, string> = {
  iron: '#fff2d0',
  storm: '#9cc4ff',
  fire: '#ff9a3c',
  frost: '#a8e6ff',
  moss: '#a8e860',
  arrow: '#ffe2a0',
  rune: '#8cf4ff',
  lamp: '#ffd98a',
  beat: '#ff8ad0',
};
const RARITY = { common: '#ffe6b8', fine: '#7fd86a', rare: '#5fb0ff', epic: '#c987ff', legendary: '#ffa63d' } as const;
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
  inkling: '#5c50d8',
  blot: '#5c50d8',
  pagewing: '#f0e0b8',
  tomeling: '#58a888',
  shushling: '#b0a4e0',
  thornling: '#e05080',
  humblewick: '#f0b840',
  snapjaw: '#8cd060',
  lullabell: '#b8acf8',
  bookwyrm: '#f0e4c0',
  rosamund: '#f05c88',
};

/** Every element leaves its own kind of trace. */
function trace(scene: Scene, element: Element, x: number, y: number, count: number, speed: number): void {
  const { fx } = scene;
  const colour = COLOUR[element];
  if (element === 'fire') fx.spray(x, y, 14, count, colour, speed, { kind: 'ember', weight: -110, life: 0.6, size: 5 });
  else if (element === 'frost') fx.spray(x, y, 16, count, '#dff6ff', speed, { kind: 'flake', weight: 120, life: 0.7, size: 4 });
  else if (element === 'moss') fx.spray(x, y, 14, count, '#9ad850', speed, { kind: 'leaf', weight: 110, life: 0.9, size: 4 });
  else if (element === 'rune')
    fx.spray(x, y, 18, Math.ceil(count / 2), colour, speed * 0.6, { kind: 'sign', weight: -50, life: 0.7, size: 4 });
  else fx.spray(x, y, 16, count, colour, speed);
}

const jolt = (scene: Scene, by: number): void => {
  scene.shake = Math.max(scene.shake, by);
};

/** The rarer the find, the more of the mountain takes notice. */
function glory(scene: Scene, rarity: Rarity, x: number, y: number): void {
  const { fx } = scene;
  const colour = RARITY[rarity];
  const worth = RARITIES.indexOf(rarity);
  fx.circle(x, y, 90 + worth * 34, colour, 1.3 + worth * 0.25);
  fx.flash(x, y, 150 + worth * 50, colour, 0.6 + worth * 0.12);
  if (worth < 2) return;
  fx.pillar(x, y + 10, 26 + worth * 16, colour, 1.1 + worth * 0.3);
  for (let i = 0; i < worth; i++) fx.wave(x, y, 150 + i * 110, colour, 0.6 + i * 0.22);
  fx.spray(x, y, 20, worth * 16, colour, 260 + worth * 90, { life: 0.9 });
  fx.spray(x, y, 10, worth * 7, colour, 130, { kind: 'ember', weight: -140, life: 1.6, size: 6, up: 1.3 });
  jolt(scene, 3 + worth * 3);
}

/** Turns what happened into sparks, light and a little shaking. */
export function react(scene: Scene, run: Run, e: GameEvent): void {
  const { fx } = scene;
  const { centre, hearth, line, bar, right, launch, seal } = run.chamber.size;
  // Words are set where the eye is, not where the table is.
  const eye = (share: number): number => scene.top + share * WINDOW;
  switch (e.type) {
    case 'hit': {
      const dust = DUST[e.foe.kind.id] ?? '#ffffff';
      if (e.direct) {
        fx.spray(e.x, e.y, 16, e.crit ? 12 : 6, dust, 150, { kind: 'dust', size: 3.4 });
        fx.spray(e.x, e.y, 18, e.crit ? 18 : 9, '#ffeaa8', e.crit ? 330 : 240, { life: 0.38 });
        fx.glint(e.x, e.y, e.crit ? 74 : 44, e.crit ? '#ffc23c' : '#ffe6b0', e.crit ? 0.24 : 0.15);
        fx.flash(e.x, e.y, e.crit ? 110 : 66, '#ffd890', 0.2);
        jolt(scene, e.crit ? 5 : 2);
      } else trace(scene, e.element, e.x, e.y, 5, 120);
      const small = !e.direct && e.element === 'fire';
      fx.say(
        `${Math.max(1, Math.round(e.amount))}${e.crit ? '!' : ''}`,
        px(e.x) + (Math.random() - 0.5) * 22,
        py(e.y, e.foe.r * 1.9),
        e.crit ? '#ffd23c' : COLOUR[e.element],
        e.crit ? 30 : small ? 13 : e.direct ? 21 : 16,
      );
      break;
    }
    case 'glance':
      fx.spray(e.x, e.y, 14, 12, '#e8f2ff', 260);
      fx.glint(e.x, e.y, 40, '#cfe4ff');
      fx.wave(e.x, e.y, 34, '#d0e4ff', 0.24);
      if (e.broke) fx.say('Shield broken', px(e.foe.x), py(e.foe.y, 60), '#d8e6f8', 15, 0.9);
      break;
    case 'fall': {
      const big = e.foe.kind.guardian !== undefined;
      const { x, y } = e.foe;
      const name = `${e.foe.kind.id}-0`;
      fx.soul(name, x, y, e.foe.affix ? 1.2 : 1, big ? 1.4 : 0.55);
      fx.spray(x, y, 14, big ? 50 : 12, DUST[e.foe.kind.id] ?? '#ffffff', big ? 340 : 190, { kind: 'dust', size: big ? 7 : 4, life: 0.7 });
      fx.spray(x, y, 14, big ? 70 : 12, '#ffe6a0', big ? 480 : 280, { life: 0.55 });
      trace(scene, e.element, x, y, big ? 24 : 7, big ? 260 : 130);
      fx.flash(x, y, big ? 360 : 92, '#ffe0a0', big ? 1 : 0.28);
      fx.wave(x, y, big ? 340 : 58, '#ffe8b8', big ? 1 : 0.34);
      if (big) {
        fx.pillar(x, y + 20, 70, '#ffdc90', 1.8);
        fx.circle(x, y, 210, '#ffcf6a', 2);
        fx.wave(x, y, 520, '#ffd070', 1.5);
      }
      jolt(scene, big ? 18 : 3);
      break;
    }
    case 'lies':
      fx.spray(e.foe.x, e.foe.y, 10, 12, '#e8dcc0', 140, { kind: 'dust', size: 3 });
      fx.say('He will rise!', px(e.foe.x), py(e.foe.y, 40), '#bcd8f0', 16, 1.2);
      break;
    case 'windup':
      fx.wave(e.foe.x, e.foe.y, 190, '#ff5a34', 0.8);
      fx.flash(e.foe.x, e.foe.y, 170, '#ff5a34', 0.7);
      break;
    case 'blow':
      jolt(scene, e.foe.kind.guardian ? 13 : 3);
      fx.wave(e.foe.x, e.foe.y + 10, e.foe.kind.guardian ? 260 : 60, '#ff6a44', 0.5);
      break;
    case 'parry': {
      const at = e.wide ? centre : e.x;
      if (e.note) {
        fx.glint(at, line - 6, 70, '#ffe08a', 0.24);
        fx.wave(at, line, 74, '#ffe08a', 0.32);
        fx.spray(at, line - 6, 12, 12, '#ffe9a8', 300, { life: 0.45 });
        jolt(scene, 2);
        break;
      }
      fx.wave(at, line, e.wide ? 330 : 110, '#ffd45a', 0.55);
      fx.flash(at, line, e.wide ? 380 : 150, '#ffc850', 0.45);
      for (const x of e.wide ? [centre - 118, centre, centre + 118] : [e.x]) fx.glint(x, line - 8, e.wide ? 90 : 60, '#ffd45a', 0.3);
      fx.spray(at, line - 4, 10, e.wide ? 40 : 16, '#ffe08a', e.wide ? 520 : 300, { life: 0.6 });
      fx.say(e.wide ? 'Thrown back!' : 'Blocked', px(at), py(line - 54), '#ffe08a', e.wide ? 36 : 20, e.wide ? 1.4 : 0.8);
      jolt(scene, e.wide ? 9 : 3);
      break;
    }
    case 'brace':
      fx.wave(e.x, line, 90, '#d8e6f8', 0.35);
      fx.say('Braced', px(e.x), py(line - 54), '#d8e6f8', 20, 0.9);
      break;
    case 'staggered':
      fx.say('Staggered!', px(e.foe.x), py(e.foe.y, 110), '#ffe88a', 30, 1.4);
      fx.flash(e.foe.x, e.foe.y, 220, '#ffe8a0', 0.6);
      fx.glint(e.foe.x, e.foe.y, 130, '#ffe08a', 0.4);
      fx.wave(e.foe.x, e.foe.y, 260, '#ffe08a', 0.6);
      jolt(scene, 10);
      break;
    case 'roar':
      fx.wave(e.foe.x, e.foe.y, 300, '#ffb080', 0.6);
      fx.wave(e.foe.x, e.foe.y, 200, '#ff7a50', 0.8);
      jolt(scene, 12);
      break;
    case 'spit':
      fx.spray(e.x, e.y, 20, 6, '#e0ffa0', 80);
      break;
    case 'frozen':
      trace(scene, 'frost', e.foe.x, e.foe.y, 12, 150);
      fx.wave(e.foe.x, e.foe.y, 54, '#a8e6ff', 0.4);
      fx.flash(e.foe.x, e.foe.y, 80, '#8cd8ff', 0.35);
      break;
    case 'mended':
      fx.spray(e.foe.x, e.foe.y, 14, 6, '#9cf0ff', 50, { weight: -90, life: 0.7, kind: 'ember', size: 4 });
      break;
    case 'bumper':
      fx.spray(e.prop.x, e.prop.y, 20, 10, '#ffd888', 260, { life: 0.4 });
      fx.wave(e.prop.x, e.prop.y, 58, '#ffc860', 0.28);
      fx.glint((e.ball.x + e.prop.x) / 2, (e.ball.y + e.prop.y) / 2, 40, '#ffe0a0');
      jolt(scene, 2.6);
      break;
    case 'sling':
      fx.spray(e.x, e.y, 14, 9, '#ffd090', 240, { life: 0.35 });
      fx.flash(e.x, e.y, 60, '#ffb850', 0.2);
      jolt(scene, 1.8);
      break;
    case 'rail':
      fx.wave(e.ball.x, e.ball.y, 60, '#8cf4ff', 0.4);
      trace(scene, 'rune', e.ball.x, e.ball.y, 10, 130);
      break;
    case 'rune':
      trace(scene, 'rune', e.prop.x, e.prop.y, 10, 160);
      fx.flash(e.prop.x, e.prop.y, 70, '#6ce8ff', 0.35);
      if (e.all) {
        fx.say('The runes wake', px(e.prop.x), py(e.prop.y, 50), '#a8f6ff', 24, 1.4);
        fx.circle(centre, e.prop.y, 170, '#6ce8ff', 1.6);
        fx.wave(e.prop.x, e.prop.y, 240, '#8cf4ff', 0.7);
      }
      break;
    case 'torch':
      trace(scene, 'fire', e.prop.x, e.prop.y, 14, 120);
      fx.flash(e.prop.x, e.prop.y, 110, '#ffa040', 0.5);
      break;
    case 'chest':
      if (e.opened) {
        fx.spray(e.prop.x, e.prop.y, 16, 30, '#ffe08a', 260, { life: 0.9 });
        fx.flash(e.prop.x, e.prop.y, 170, '#ffd870', 0.7);
        fx.pillar(e.prop.x, e.prop.y + 6, 30, '#ffdc80', 1.1);
      } else fx.say(`${e.price} gold to open`, px(e.prop.x), py(e.prop.y, 40), '#d8c8b0', 15, 1);
      break;
    case 'crack':
      fx.spray(e.prop.x, e.prop.y, 12, e.broke ? 30 : 9, '#8a8478', e.broke ? 220 : 130, { kind: 'dust', size: 5, life: 0.7 });
      jolt(scene, e.broke ? 7 : 2);
      break;
    case 'shot':
      fx.spray(e.ball.x, e.ball.y + 10, 8, e.clean ? 14 : 5, e.clean ? '#fff0b8' : '#ffe0a8', e.clean ? 300 : 150, { life: 0.35 });
      if (e.clean) {
        fx.glint(e.ball.x, e.ball.y, 52, '#ffd98a', 0.2);
        fx.wave(e.ball.x, e.ball.y + 8, 46, '#ffd98a', 0.26);
      }
      break;
    case 'launch':
      fx.spray(launch[0], launch[1] + 14, 6, 12, '#d8c8a8', 90, { kind: 'dust', size: 4 });
      fx.spray(launch[0], launch[1] - 16, 6, 10, '#ffd890', 260);
      break;
    case 'spinner':
      scene.spin[e.index] = Math.min(3, e.speed / 380);
      fx.spray(run.chamber.shell.spinners[e.index]?.x ?? centre, 330, 16, 12, '#ffe0a0', 190);
      break;
    case 'shrine':
      if (run.owed > 0) fx.pillar(...(run.chamber.shell.shrine as [number, number]), 46, '#ffd070', 1.2);
      break;
    case 'kickback':
      fx.flash(e.x, e.y, 120, '#ffd080', 0.5);
      fx.pillar(e.x, e.y + 30, 24, '#ffd080', 0.6);
      fx.say('Kickback!', px(e.x < centre ? 80 : right - 52), py(e.y, 30), '#ffe0a0', 20, 1);
      break;
    case 'bounce':
      fx.spray(e.x, bar, 8, 20, '#ffe08a', 280);
      fx.flash(e.x, bar, 130, '#ffc860', 0.4);
      break;
    case 'drain':
      if (e.saved) fx.say('Saved', px(centre), py(line - 4), '#ffe8b0', 26, 1.1);
      break;
    case 'wound':
      if (e.blocked) fx.say('Thick hide', px(centre), py(line - 104), '#b8e890', 24, 1.1);
      else {
        jolt(scene, 9);
        fx.flash(centre, line + 16, 300, '#ff3a30', 0.5);
      }
      break;
    case 'mend':
      fx.spray(centre, line - 4, 6, 10, '#ff8aa0', 130, { kind: 'ember', weight: -120, life: 1, size: 6 });
      fx.say(
        e.halves > 1 ? `+${e.halves / 2} ${e.halves > 2 ? 'hearts' : 'heart'}` : '+½ heart',
        px(centre),
        py(line - 19),
        '#ffa0b0',
        22,
        1.2,
      );
      break;
    case 'level':
      fx.say(`Level ${e.level}`, px(centre), eye(0.38), '#ffe9a8', 46, 1.7);
      fx.say('A blessing waits at the shrine', px(centre), eye(0.42), '#ffe0a0', 20, 2.6);
      break;
    case 'surge':
      // The light in the ball breaks out: the moment every climb is made of.
      fx.circle(e.x, e.y, e.r, '#ffa92c', 1.5);
      fx.pillar(e.x, e.y + 14, 52, '#ffe09a', 1.3);
      fx.wave(e.x, e.y, e.r * 1.25, '#ffc654', 0.6);
      fx.wave(e.x, e.y, e.r * 0.8, '#ffb84a', 0.8);
      fx.flash(e.x, e.y, 230, '#ffd070', 0.7);
      fx.spray(e.x, e.y, 10, 26, '#ffd98a', 150, { kind: 'ember', weight: -150, life: 1.3, size: 5, up: 1.3 });
      fx.spray(e.x, e.y, 16, 24, '#fff0c0', 420, { life: 0.5 });
      jolt(scene, 7);
      break;
    case 'blessed': {
      const { colour } = BEASTS[e.beast];
      const at = run.chamber.shell.shrine;
      glory(scene, e.rarity, centre, seal[1]);
      fx.trophy(e.boon, centre, seal[1] + 92, colour, 1.7);
      fx.circle(seal[0], seal[1], 150, colour, 1.7);
      fx.pillar(at[0], at[1] + 34, 40, colour, 1.2);
      fx.spray(centre, seal[1] + 32, 30, 24, colour, 240, { life: 0.9 });
      break;
    }
    case 'relic':
      fx.trophy(`relic-${e.relic}`, e.x, e.y, RARITY[RELICS[e.relic].rarity], 1.7);
      glory(scene, RELICS[e.relic].rarity, e.x, e.y);
      break;
    case 'secret':
      fx.say('A secret!', px(centre), eye(0.46), '#fff0a8', 32, 1.8);
      break;
    case 'nudge':
      scene.tiltX = e.dx * 7;
      scene.tiltY = -7;
      break;
    case 'tilt':
      fx.say('TILT', px(centre), eye(0.56), '#ff6a4c', 60, 2.2);
      break;
    case 'bolt': {
      fx.bolt(e.points);
      for (const [x, y] of e.points.slice(1)) {
        fx.flash(x, y, 84, '#6c9cff', 0.24);
        fx.spray(x, y, 16, 4, '#c4dcff', 220, { life: 0.3 });
      }
      break;
    }
    case 'burst':
      if (e.r < 30) {
        fx.spray(e.x, e.y, 12, 10, '#d8f0a0', 140);
        break;
      }
      fx.wave(e.x, e.y, e.r, COLOUR[e.element], 0.45);
      fx.flash(e.x, e.y, e.r * 1.5, COLOUR[e.element], 0.36);
      trace(scene, e.element, e.x, e.y, 16, e.r * 2.6);
      if (e.element === 'fire') {
        fx.glint(e.x, e.y, e.r, '#ffb040', 0.2);
        jolt(scene, 6);
      }
      break;
    case 'echo':
      fx.wave(e.x, e.y, e.r, '#ffe08a', 0.6);
      fx.circle(e.x, e.y, e.r, '#ffd070', 0.8);
      break;
    case 'peal': {
      const colour = HEAT[Math.min(HEAT.length - 1, e.tier + 1)] as string;
      fx.say(pealName(e.tier), px(centre), eye(0.47), colour, 30 + e.tier * 4, 1.3);
      fx.wave(e.x, e.y, 130 + e.tier * 40, colour, 0.6);
      fx.circle(seal[0], seal[1], 150 + e.tier * 16, colour, 1.2);
      fx.spray(e.x, e.y, 14, 14 + e.tier * 6, colour, 320, { life: 0.6 });
      jolt(scene, 4 + e.tier);
      break;
    }
    case 'gather':
      if (e.drop.kind === 'heart') {
        fx.spray(e.drop.x, e.drop.y, 12, 12, '#ff8aa0', 110, { weight: -60, kind: 'ember', size: 5, life: 0.8 });
        fx.wave(e.drop.x, e.drop.y, 50, '#ff8aa0', 0.4);
      } else fx.spray(e.drop.x, e.drop.y, 10, 3, e.drop.kind === 'gold' ? '#ffe08a' : '#8cf0b8', 90);
      break;
    case 'ability':
      fx.flash(centre, hearth + 100, 380, '#ffd070', 0.6);
      fx.circle(centre, hearth + 60, 230, '#ffc850', 1.3);
      fx.wave(centre, hearth + 100, 420, '#ffd98a', 0.7);
      jolt(scene, 6);
      break;
    case 'rise':
      fx.flash(centre, hearth + 100, 460, '#ffb050', 1);
      fx.pillar(centre, line + 36, 110, '#ffd080', 2);
      fx.circle(centre, hearth + 100, 260, '#ffc850', 2);
      fx.say('Not yet.', px(centre), eye(0.6), '#ffd890', 44, 2.2);
      break;
    case 'chant':
      fx.wave(seal[0], seal[1], 260, e.foe ? '#ffcf6a' : '#ff8ad0', 0.9);
      fx.say(e.foe ? 'Answer the beat' : 'Solo', px(centre), eye(0.4), e.foe ? '#ffe9a8' : '#ffb8e4', 34, 1.5);
      break;
    case 'call': {
      const from = e.foe ?? { x: centre, y: 250, r: 0 };
      const x = from.x + (e.side === 2 ? 0 : e.side * 34);
      fx.wave(x, from.y + from.r * 0.5, 70, e.side === -1 ? '#5cd0ff' : e.side === 1 ? '#ffa63c' : '#ff7ad0', 0.35);
      fx.flash(x, from.y + from.r * 0.5, 80, e.side === -1 ? '#5cd0ff' : e.side === 1 ? '#ffa63c' : '#ff7ad0', 0.3);
      break;
    }
    case 'missed':
      fx.say('Missed', px(e.x), py(line - 40), '#ff8a7c', 20, 0.7);
      break;
    case 'sung': {
      const whole = e.hits === e.of;
      fx.say(
        whole ? 'Word for word!' : `${e.hits} of ${e.of}`,
        px(centre),
        eye(0.44),
        whole ? '#ffe08a' : '#d8ccb8',
        whole ? 44 : 26,
        whole ? 1.8 : 1.2,
      );
      if (!whole) break;
      fx.pillar(seal[0], seal[1], 90, '#ffe09a', 1.5);
      fx.circle(seal[0], seal[1], 220, '#ffa92c', 1.6);
      fx.wave(seal[0], seal[1], 420, '#ffd45a', 0.8);
      fx.spray(seal[0], seal[1], 20, 50, '#ffe9a8', 560, { life: 0.7 });
      jolt(scene, 12);
      break;
    }
    case 'drum':
      fx.wave(e.x, e.y, 40 + Math.min(30, e.count * 2), '#ff8ad0', 0.25);
      fx.spray(e.x, e.y, 10, 5, '#ffb8e4', 190, { life: 0.35 });
      if (e.count % 4 === 0) fx.say(`${e.count} beats`, px(centre), py(line - 60), '#ffb8e4', 18 + Math.min(12, e.count / 2), 0.8);
      break;
    case 'named': {
      const { colour } = NAMED[e.foe.named as NonNullable<typeof e.foe.named>];
      fx.pillar(e.foe.x, e.foe.y, 60, colour, 1.6);
      fx.circle(e.foe.x, e.foe.y, 130, colour, 2);
      fx.wave(e.foe.x, e.foe.y, 300, colour, 0.9);
      jolt(scene, 9);
      break;
    }
    case 'escaped':
      fx.say('Too slow!', px(e.foe.x), py(e.foe.y, 60), '#ffd84a', 26, 1.4);
      fx.spray(e.foe.x, e.foe.y, 6, 24, '#8a7450', 170, { kind: 'dust', size: 5, life: 0.7 });
      break;
    case 'moved':
      fx.wave(e.x, e.y, 60, '#ff70c8', 0.3);
      fx.bolt([
        [e.x, e.y],
        [e.foe.x, e.foe.y],
      ]);
      fx.flash(e.foe.x, e.foe.y, 90, '#ff70c8', 0.4);
      break;
    case 'grab':
      fx.say('Gulp', px(e.foe.x), py(e.foe.y, 70), '#c8f080', 22, 0.9);
      jolt(scene, 4);
      break;
    case 'fly':
      fx.say('Something golden!', px(centre), eye(0.44), '#ffe08a', 24, 1.6);
      break;
    case 'quiet':
      // Up is down now: the light lets go of the floor first.
      for (const b of run.chamber.world.balls) if (b.rising) fx.wave(b.x, b.y, 90, '#ffe6b0', 0.6);
      fx.spray(centre, line - 60, 0, 26, '#ffe6b0', 190, { life: 1.6, weight: -260, size: 5, kind: 'ember', up: 0.6 });
      break;
    case 'veer':
      fx.flash(e.gate.x, e.gate.y, 90, '#fff0cc', 0.3);
      break;
    case 'chamber':
      fx.clear(true);
      void scene.prepare();
      break;
    default:
      break;
  }
}
