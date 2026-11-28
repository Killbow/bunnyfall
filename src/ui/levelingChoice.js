import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { drawText, measureText } from './text.js';
import { nativeMetrics, NATIVE_W } from './nativePanel.js';
import {
  LEVELUP_BONUS_POOL_MIN, LEVELUP_BONUS_POOL_MAX, LEVELUP_SKILL_SUM_PER_LEVEL,
} from '../characters/advancement.js';
import {
  LEVELING_CLASSIC, LEVELING_VIRTUE, levelingSettings, LEVELUP_TOTAL, ONLINE_LEVELING_SYSTEM,
} from '../characters/oblivionLeveling.js';
import { isEnhanced } from './uiSkin.js';
import { drawLevelingFace, releaseLevelingFace } from './enhancedLevelingChoice.js';
import { ONLINE_BONUS_POOL } from '../characters/levelEven.js';
import { t } from './textManager.js';

export const LEVELING_OFFLINE_ONLY_NOTE = 'Offline characters only';

export function levelingOptions(s = null, { online = false } = {}) {
  const set = s ?? levelingSettings();
  const shut = { locked: true, lockNote: LEVELING_OFFLINE_ONLY_NOTE };
  const open = { locked: false, lockNote: null };
  const gate = (id) => (online && id !== ONLINE_LEVELING_SYSTEM ? shut : open);
  const purse = set.attributePoints;
  const virtues = purse === 1 ? t('leveling.virtue.one', '1 virtue') : t('leveling.virtue.many', '{purse} virtues', { purse });
  return Object.freeze([
    Object.freeze({
      id: LEVELING_CLASSIC,
      title: 'Classic',
      ...gate(LEVELING_CLASSIC),
      lines: Object.freeze([
        t('leveling.classic.intro', 'Level with your skills, the classic way.'),
        'Primary, major and minor skills make a sum;',
        `every ${LEVELUP_SKILL_SUM_PER_LEVEL} points of it is a level.`,
        online ? t('leveling.classic.poolOnline', 'Each level gives {n} attribute points.', { n: ONLINE_BONUS_POOL }) : `Each level rolls ${LEVELUP_BONUS_POOL_MIN} to ${LEVELUP_BONUS_POOL_MAX} attribute points.`,
      ]),
    }),
    Object.freeze({
      id: LEVELING_VIRTUE,
      title: t('leveling.virtue.title', 'Oblivion Remastered'),
      ...gate(LEVELING_VIRTUE),
      lines: Object.freeze([
        t('leveling.virtue.intro', 'Level with a bar, as in Oblivion Remastered.'),
        'Every skill you raise fills it, your best',
        `skills fastest. At ${LEVELUP_TOTAL} you level, and the rest`,
        purse > 0
          ? `rolls over. Each level gives you ${virtues},`
          : 'rolls over. Attribute points are set to 0,',
        purse > 0
          ? `to spend on up to ${set.maxUpdatableAttribute} attributes.`
          : 'so leveling raises only your health.',
      ]),
    }),
  ]);
}

export const LEVELING_OPTION_IDS = Object.freeze([LEVELING_CLASSIC, LEVELING_VIRTUE]);

export const CHOICE_TOP = 44;
export const CHOICE_PITCH = 70;
export const CHOICE_TITLE_H = 12;
export const CHOICE_LINE_H = 10;
export const CHOICE_X0 = 16, CHOICE_X1 = 304;

export const choiceHeight = (opt) =>
  CHOICE_TITLE_H + (opt?.lines?.length ?? 0) * CHOICE_LINE_H;

export const choiceTop = (i) => CHOICE_TOP + i * CHOICE_PITCH;

export function choiceAtNative(vx, vy, options = [], tops = null) {
  if (vx < CHOICE_X0 || vx > CHOICE_X1) return -1;
  for (let i = 0; i < options.length; i++) {
    const top = tops ? tops[i] : choiceTop(i);
    if (vy >= top && vy < top + choiceHeight(options[i])) return i;
  }
  return -1;
}

export const CHOICE_STACK_GAP = 3;
export function stackedTops(options = []) {
  const tops = [CHOICE_TOP];
  for (let i = 0; i < options.length; i++) tops.push(tops[i] + choiceHeight(options[i]) + CHOICE_STACK_GAP);
  return tops;
}
export const choiceKeysWord = (n) => (n <= 1 ? '1' : `${Array.from({ length: n - 1 }, (_, i) => i + 1).join(', ')} or ${n}`);

export const LEVELING_SCREEN_TEXT = Object.freeze({ title: 'HOW WILL YOU GROW?', lines: Object.freeze(['Choose how this character will level.', 'It cannot be changed later.']) });

export class LevelingChoiceScreen {
  constructor(onAnswer, { settings = null, online = false, options = null, text = null, faceText = null, faceTags = null, stacked = false } = {}) {
    this._onAnswer = onAnswer;
    this.options = options ?? levelingOptions(settings, { online });
    this.tops = stacked ? stackedTops(this.options) : null;
    this.text = text ?? LEVELING_SCREEN_TEXT;
    this.faceText = faceText;
    this.faceTags = faceTags;
    this._fired = false;
    this._faced = false;
    this.cursor = this.defaultIndex;
    this.done = false;
    this.isLevelingChoice = true;
  }

  answer(id) {
    if (this._fired) return false;
    this._fired = true;
    this.done = true;
    releaseLevelingFace(this);
    this._onAnswer?.(id);
    return true;
  }

  get defaultIndex() {
    const i = this.options.findIndex((o) => !o.locked);
    return i < 0 ? 0 : i;
  }
  get defaultId() { return this.options[this.defaultIndex].id; }

  pickIndex(i, sound = true) {
    if (this._fired) return false;
    const opt = this.options[i];
    if (!opt || opt.locked) return false;
    this.cursor = i;
    if (sound) audio.playOneShot(SOUND.ButtonClick, 1);
    return this.answer(opt.id);
  }

  hoverIndex(i) {
    if (this._fired) return;
    if (this.options[i] && !this.options[i].locked) this.cursor = i;
  }

  static ACTIONS = Object.freeze({
    up: 'up', ArrowUp: 'up', down: 'down', ArrowDown: 'down',
    confirm: 'confirm', Enter: 'confirm', NumpadEnter: 'confirm', KeyE: 'confirm',
    'char:1': 'one', Digit1: 'one', Numpad1: 'one',
    'char:2': 'two', Digit2: 'two', Numpad2: 'two',
    'char:3': 'three', Digit3: 'three', Numpad3: 'three',
  });

  input(action) {
    if (this._fired) return;
    const move = LevelingChoiceScreen.ACTIONS[action];
    switch (move) {
      case 'up':
      case 'down': {
        const n = this.options.length, step = move === 'up' ? n - 1 : 1;
        let next = this.cursor;
        for (let k = 0; k < n; k++) {
          next = (next + step) % n;
          if (!this.options[next].locked) break;
        }
        if (next !== this.cursor) { this.cursor = next; audio.playOneShot(SOUND.ButtonClick, 1); }
        break;
      }
      case 'one': this.pickIndex(0, false); break;
      case 'two': this.pickIndex(1, false); break;
      case 'three': this.pickIndex(2, false); break;
      case 'confirm': this.pickIndex(this.cursor, false); break;
      default: break;
    }
  }

  click(vx, vy) {
    if (this._fired || this._faced) return false;
    const i = choiceAtNative(vx, vy, this.options, this.tops);
    if (i < 0) return false;
    return this.pickIndex(i);
  }

  hover(vx, vy) {
    if (this._fired || this._faced) return;
    const i = choiceAtNative(vx, vy, this.options, this.tops);
    if (i >= 0) this.hoverIndex(i);
  }

  topOf(i) { return this.tops ? this.tops[i] : choiceTop(i); }

  draw(renderer, canvas, font) {
    this._faced = false;
    if (!this._fired && isEnhanced() && typeof document !== 'undefined' && drawLevelingFace(this)) { this._faced = true; return; }
    const m = nativeMetrics(canvas);
    const s = m.s;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height },
      undefined, [0.04, 0.03, 0.02, 0.94]);
    const gold = [0.85, 0.72, 0.35, 1], white = [0.9, 0.9, 0.85, 1];
    const hot = [1, 0.95, 0.6, 1], dim = [0.5, 0.5, 0.45, 1];
    const at = (text, x, y, colour) =>
      drawText(renderer, font, text, m.ox + x * s, m.oy + y * s, s, colour);
    const centre = (text, y, colour) =>
      at(text, (NATIVE_W - measureText(font.fnt, text)) / 2, y, colour);

    centre(this.text.title, 12, gold);
    centre(this.text.lines[0], 24, dim);
    centre(this.text.lines[1], 34, dim);

    this.options.forEach((opt, i) => {
      const on = i === this.cursor;
      let y = this.topOf(i);
      at(`${on ? '>' : ' '} ${i + 1}. ${opt.title}${opt.locked ? ` - ${opt.lockNote}` : ''}`, 20, y, opt.locked ? dim : on ? hot : white);
      y += CHOICE_TITLE_H;
      for (const line of opt.lines) {
        at(`   ${line}`, 20, y, on ? white : dim);
        y += CHOICE_LINE_H;
      }
    });

    const foot = this.topOf(this.options.length) + 2;
    centre(`click one, or up/down and ENTER, or press ${choiceKeysWord(this.options.length)}`, foot, dim);
  }
}
