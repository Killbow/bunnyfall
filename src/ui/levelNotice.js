import { isEnhanced } from './uiSkin.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { localizedText, t } from './textManager.js';
import { bindings } from './input.js';
import { codeForAction } from './inputActions.js';
import { buttonText } from './controlsConfig.js';
import { playerEntity } from '../characters/playerEntity.js';
import { countReadyToImprove } from '../characters/advancement.js';
import { ownMinutes } from '../world/worldTick.js';
import { openLevelUpWindow } from './levelUpOpener.js';
import { noteFirstUse } from './tutorials.js';

export const NOTICE_LEVEL = 'level';
export const NOTICE_SKILL = 'skill';
export const NOTICE_MASTERY = 'mastery';
export const NOTICE_RENOWN = 'renown';
export const NOTICE_QUEST = 'quest';
export const NOTICE_IMPROVE = 'improve';
export const improveTitle = () => t('notice.skills.improve', 'Skills can be improved');
export const improveSub = (n) => t('notice.skills.improveSub', '{n, plural, one {# skill is ready. Rest or travel to raise it} other {# skills are ready. Rest or travel to raise them}}', { n });
export const questSlainTitle = () => t('pause.journal.questSlain', 'Quest target slain');
export const questFoeName = (foe) => String(foe?.displayName || foe?.typeName || t('pause.journal.questFoe', 'The quest enemy')).trim();

export const ANNOUNCE_MS = 4500;
export const MAX_ROWS = 4;
export const FADE_MS = 700;

export const RISEN_TITLE = 'You have risen';
export const AWAITS_TITLE = 'A level awaits';
export const MASTERED_TITLE = 'Mastered';
export const sheetKeyText = () => buttonText(codeForAction(bindings(), 'CharacterSheet'), true);

export class LevelNotices {
  constructor() {
    this.rows = [];
    this._seq = 0;
    this.announcedLevel = null;
  }

  _push(kind, key, title, sub, now) {
    const at = this.rows.findIndex((r) => r.key === key);
    const row = { key, kind, title, sub, at: now, seq: ++this._seq };
    if (at >= 0) this.rows[at] = row; else this.rows.push(row);
    while (this.rows.length > MAX_ROWS) {
      const drop = this.rows.findIndex((r) => r.kind !== NOTICE_LEVEL);
      if (drop < 0) break;
      this.rows.splice(drop, 1);
    }
    return row;
  }

  announceLevel(level, now) {
    this.announcedLevel = level ?? null;
    return this._push(NOTICE_LEVEL, NOTICE_LEVEL, RISEN_TITLE, level != null ? `Level ${level}` : '', now);
  }

  announceRenown(level, stars, now) {
    const sub = stars > 0 ? t('level.renown.subStars', 'Renown {level} · {stars, plural, one {# new Star} other {# new Stars}}', { level, stars })
      : t('level.renown.sub', 'Renown {level}', { level });
    return this._push(NOTICE_RENOWN, NOTICE_RENOWN, RISEN_TITLE, sub, now);
  }

  announceQuest(key, title, sub, now) {
    return this._push(NOTICE_QUEST, `quest:${key}`, title, sub, now);
  }

  announceSkill(id, value, now) {
    return this._push(NOTICE_SKILL, `skill:${id}`, SKILL_NAMES[id] ?? '', String(value ?? ''), now);
  }

  announceMastery(id, now) {
    return this._push(NOTICE_MASTERY, `mastery:${id}`, MASTERED_TITLE, SKILL_NAMES[id] ?? '', now);
  }

  frame(now, { owed = false, improvable = 0 } = {}) {
    const out = [];
    for (const r of this.rows) {
      const age = now - r.at;
      if (r.kind === NOTICE_LEVEL) {
        if (!owed) continue;
        const standing = age >= ANNOUNCE_MS;
        out.push({ ...r, standing, title: standing ? AWAITS_TITLE : r.title });
        continue;
      }
      if (age >= ANNOUNCE_MS) continue;
      const fadeIn = age - (ANNOUNCE_MS - FADE_MS);
      out.push({ ...r, standing: false, fading: fadeIn >= 0, fadeElapsed: Math.max(0, fadeIn) });
    }
    if (owed && !out.some((r) => r.kind === NOTICE_LEVEL)) {
      out.push({ key: NOTICE_LEVEL, kind: NOTICE_LEVEL, title: AWAITS_TITLE, sub: '', at: -Infinity, seq: -1, standing: true });
    }
    if (improvable > 0) out.push({ key: NOTICE_IMPROVE, kind: NOTICE_IMPROVE, title: improveTitle(), sub: improveSub(improvable), at: -Infinity, seq: -2, standing: true });
    // The level row sorts last: raiseSkills raises skills before the level, so newest-first would move it.
    const rank = (r) => (r.kind === NOTICE_LEVEL ? 2 : r.kind === NOTICE_IMPROVE ? 1 : 0);
    return out.sort((a, b) => (rank(a) - rank(b)) || (b.seq - a.seq));
  }

  sweep(now, { owed = false } = {}) {
    this.rows = this.rows.filter((r) => (r.kind === NOTICE_LEVEL ? owed : now - r.at < ANNOUNCE_MS));
    if (!owed) this.announcedLevel = null;
    return this.rows.length;
  }

  fanfareOwed(level) {
    return this.announcedLevel == null || this.announcedLevel !== level;
  }
}

export const levelNotices = new LevelNotices();

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const DOC = (typeof document === 'undefined' ? null : document);

export function announceLevelUp(entity, { say = null, open = null, now = nowMs(), doc = DOC } = {}) {
  noteFirstUse('level-up');
  if (!isEnhanced() || !doc) {
    say?.(t('notice.level.gained', 'You have gained a level!'));
    open?.();
    return false;
  }
  const level = entity?.pendingLevel ?? ((entity?.level ?? 0) + 1);
  if (!levelNotices.fanfareOwed(level)) return true;
  levelNotices.announceLevel(level, now);
  audio.playOneShot(SOUND.LevelUp, 1);
  return true;
}

export function announceRenownRise(level, { stars = 0, say = null, now = nowMs(), doc = DOC } = {}) {
  audio.playOneShot(SOUND.LevelUp, 1);
  if (!isEnhanced() || !doc) {
    say?.(stars > 0 ? t('level.renown.risenStars', 'You have risen to Renown {level}. {stars, plural, one {# new Star shines} other {# new Stars shine}} in your Firmament.', { level, stars })
      : t('level.renown.risen', 'You have risen to Renown {level}.', { level }));
    return false;
  }
  levelNotices.announceRenown(level, stars, now);
  return true;
}

export function announceQuestFoeSlain({ who, quest, done = 1, of = 1, key = null }, { say = null, now = nowMs(), doc = DOC } = {}) {
  const count = of > 1 ? ` (${Math.min(done, of)}/${of})` : '';
  if (!isEnhanced() || !doc) {
    say?.(`${who} slain${count}.${quest ? ` (${quest})` : ''}`);
    return false;
  }
  const announceKey = key ?? `${quest}|${who}`;
  const sub = `${who}${count}${quest ? ` · ${quest}` : ''}`;
  if (levelNotices.rows.some((r) => r.key === `quest:${announceKey}` && r.sub === sub)) return false;
  levelNotices.announceQuest(announceKey, questSlainTitle(), sub, now);
  return true;
}

export function announceSkillRaise(id, value, { say = null, now = nowMs(), doc = DOC } = {}) {
  if (!isEnhanced() || !doc) {
    say?.(localizedText('skillImprove', 'Your %s skill has improved.').replaceAll('%s', SKILL_NAMES[id]));
    return false;
  }
  levelNotices.announceSkill(id, value, now);
  return true;
}

export function announceSkillMilestone(id, milestone, { say = null, now = nowMs(), doc = DOC } = {}) {
  const text = `${milestone.title} of ${SKILL_NAMES[id]}: your ${SKILL_NAMES[id]} has reached ${milestone.at}.`;
  say?.(text);
  if (!isEnhanced() || !doc) return false;
  levelNotices.announceSkill(id, `${milestone.at} - ${milestone.title}`, now);
  return true;
}

export function announceMastery(id, { box = null, rows = null, now = nowMs(), doc = DOC } = {}) {
  if (!isEnhanced() || !doc) {
    const r = typeof rows === 'function' ? rows() : rows;
    if (r?.length) box?.(r);
    return false;
  }
  levelNotices.announceMastery(id, now);
  return true;
}

export const LEVEL_NOTICE_ID = 'enhanced-levelnotice';

let host = null;
let last = '';

function rehome(doc, node) {
  const home = doc.querySelector?.('.hud-bottom') ?? doc.body;
  if (!home || node.parentNode === home) return;
  if (home === doc.body) home.append(node); else home.prepend(node);
}

function rowNode(doc, r) {
  const clickable = r.kind === NOTICE_LEVEL && codeForAction(bindings(), 'CharacterSheet') != null;
  const n = doc.createElement(clickable ? 'button' : 'div');
  n.className = `lv-note lv-note-${r.kind}${r.kind === NOTICE_RENOWN ? ' lv-note-level' : ''}${r.kind === NOTICE_QUEST ? ' lv-note-mastery' : ''}${r.standing ? ' lv-standing' : ''}${clickable ? ' lv-clickable' : ''}${r.fading ? ' lv-fading' : ''}`;
  if (r.fading && n.style) n.style.animationDelay = `-${Math.round(r.fadeElapsed ?? 0)}ms`;
  if (clickable) {
    n.type = 'button';
    n.title = t('notice.level.open', 'Open the level-up window');
    n.onclick = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); openLevelUpWindow(); };
  }
  const gem = doc.createElement('span');
  gem.className = 'lv-note-gem';
  gem.textContent = r.kind === NOTICE_SKILL || r.kind === NOTICE_IMPROVE ? '▲' : r.kind === NOTICE_QUEST ? '⚔' : '✦';
  const body = doc.createElement('span');
  body.className = 'lv-note-body';
  const text = doc.createElement('span');
  text.className = 'lv-note-title';
  text.textContent = r.title;
  body.append(text);
  if (r.sub) {
    const s = doc.createElement('span');
    s.className = 'lv-note-sub';
    s.textContent = r.sub;
    body.append(s);
  }
  n.append(gem, body);
  if (r.kind === NOTICE_LEVEL && codeForAction(bindings(), 'CharacterSheet') != null) {
    const k = doc.createElement('span');
    k.className = 'lv-note-key';
    k.textContent = sheetKeyText();
    n.append(k);
  }
  return n;
}

export const levelOwed = (e = playerEntity) => !!e?.readyToLevelUp;
export const skillsImprovable = (e = playerEntity) => countReadyToImprove(e, { now: ownMinutes() });

export function drawLevelNotices({ owed = levelOwed(), improvable = undefined, hidden = false, now = nowMs(), doc = (typeof document === 'undefined' ? null : document) } = {}) {
  if (!doc || !isEnhanced()) return null;
  const rows = hidden ? [] : levelNotices.frame(now, { owed, improvable: improvable ?? 0 });
  levelNotices.sweep(now, { owed });
  if (host) rehome(doc, host);
  const sig = rows.map((r) => `${r.key}|${r.title}|${r.sub}|${r.standing ? 1 : 0}|${r.fading ? 1 : 0}`).join('\n');
  if (sig === last && (host || !rows.length)) return host;
  last = sig;
  if (!rows.length) { host?.remove(); host = null; return null; }
  if (!host) {
    host = doc.createElement('div');
    host.id = LEVEL_NOTICE_ID;
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    rehome(doc, host);
  }
  host.textContent = '';
  for (const r of rows) host.append(rowNode(doc, r));
  return host;
}

export function destroyLevelNotices() {
  host?.remove();
  host = null;
  last = '';
  levelNotices.rows = [];
  levelNotices.announcedLevel = null;
}
