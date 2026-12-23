import { EXTRA_RACE_TEMPLATES, RACE_TEMPLATES, raceByKey } from '../characters/races.js';
import { CLASS_DESCRIPTION_TEXT_ID, SUMMARY_BONUS_TEXT_ID, PLAYER_REFLEXES, repBoxRowsFrom } from './chargenArt.js';
import { generateBackstory } from '../characters/biography.js';
import { necromancerCareer } from '../systems/necromancy/necroCareer.js';
import { facesFor } from '../characters/roxArgonians.js';
import { NORD_LOOK_FACE } from '../characters/races.js';
import { storedSession } from '../net/accountClient.js';
import { appStorage } from '../platform/appStorage.js';
import { bitmapCanvas } from './bitmapCanvas.js';
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { chargenKeyAction } from './chargenKeys.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { reviseClassDescription } from '../characters/stockClasses.js';
import { QUESTION_COUNT } from '../characters/classQuestions.js';
import { HELP_TOPICS, REP_GROUPS, REP_MAX, DIFFICULTY_MIN, DIFFICULTY_MAX, advancementMultiplier, daggerFraction, customClassDoc } from '../characters/customClass.js';
import { ATTRIBUTE_BLURB, attributeLabel as attrName } from './levelUpView.js';
import { labelFor } from '../characters/specialAdvantages.js';
import { NAME_MAX_CHARACTERS as NAME_MAX } from './chargen.js';
import { traceProvinces, MAP_W, MAP_H, PROVINCE_NAMES } from './provinceMap.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { repaintKeepingScroll } from './domRepaint.js';
import { drawPixelGround } from './pixelGround.js';
import {
  tavernMemory, skipHidden, tavernBackdrop, aimCamera, tavernChrome, accountLayer as tavernAccount,
  raceStage as tavernRace, appearanceStage as tavernLook, classMethodStage as tavernClassMethod,
  bioMethodStage as tavernBioMethod, ledgerStage as tavernLedger,
} from './tavernChargen.js';
import { localizedStrings, t } from './textManager.js';
import { raceDisplayName } from '../talk/talkSession.js';

export const STAGE_RAIL = Object.freeze([
  { id: 'race', label: 'Homeland', states: ['race'] },
  { id: 'gender', label: 'Sex', states: ['gender'] },
  { id: 'class', label: 'Class', states: ['classMethod', 'classQuestions', 'class', 'customClass'] },
  { id: 'biography', label: 'History', states: ['bioMethod', 'biography'] },
  { id: 'name', label: 'Name', states: ['name'] },
  { id: 'face', label: 'Face', states: ['face'] },
  { id: 'stats', label: 'Attributes', states: ['stats'] },
  { id: 'skills', label: 'Skills', states: ['skills'] },
  { id: 'reflexes', label: 'Reflexes', states: ['reflexes'] },
  { id: 'summary', label: 'Review', states: ['summary'] },
]);

const stageOf = (state) => STAGE_RAIL.findIndex((s) => s.states.includes(state));

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};
const svg = (t, attrs = {}) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', t);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

let host = null;
let flow = null;
let faces = null;
let loadFaces = null;
let provinces = [];
let hover = null;
let onExit = () => {};
let keyHandler = null;
let lockHandler = null;

function mapPane() {
  const wrap = el('div', 'mappane');
  hoverTitle = null;
  hoverBody = null;

  if (!provinces.length) {
    const list = el('div', 'racegrid');
    for (const race of RACE_TEMPLATES) {
      const b = el('button', `racecell${race.key === flow.race.key ? ' on' : ''}`, raceDisplayName(race.key));
      b.onclick = () => pick(race.key);
      list.append(b);
    }
    wrap.append(el('p', 'mapnote', t('chargen.enh.noMap', 'The province map needs TAMRIEL2.IMG. Choose a homeland by name instead.')));
    wrap.append(list);
    return wrap;
  }

  const frame = svg('svg', {
    viewBox: `0 0 ${MAP_W} ${MAP_H}`,
    class: 'map',
    preserveAspectRatio: 'xMidYMid meet',
  });
  const sel = flow.race.key;
  for (const p of provinces) {
    const path = svg('path', {
      d: p.d, 'fill-rule': 'evenodd', 'data-prov': p.key,
      class: `prov${p.inert ? ' inert' : ''}${p.key === sel ? ' on' : ''}`,
    });
    if (!p.inert) {
      path.addEventListener('pointerenter', () => { hover = p.key; refreshHover(); });
      path.addEventListener('pointerleave', () => { if (hover === p.key) { hover = null; refreshHover(); } });
      path.addEventListener('click', () => pick(p.key));
    }
    frame.append(path);
  }
  const box = el('div', 'mapbox');
  box.append(frame);
  const names = el('div', 'maplabels');
  const plates = [];
  for (const p of provinces) {
    const tag = el(p.inert ? 'span' : 'button', `maplabel${p.inert ? ' inert' : ''}${p.key === sel ? ' on' : ''}`, p.name);
    tag.dataset.prov = p.key;
    if (tag.style) { tag.style.left = `${(p.label[0] / MAP_W) * 100}%`; tag.style.top = `${(p.label[1] / MAP_H) * 100}%`; }
    if (!p.inert) {
      tag.type = 'button';
      tag.onclick = () => pick(p.key);
      tag.addEventListener?.('pointerenter', () => { hover = p.key; refreshHover(); });
      tag.addEventListener?.('pointerleave', () => { if (hover === p.key) { hover = null; refreshHover(); } });
    }
    names.append(tag);
    plates.push({ tag, inert: !!p.inert, x: p.label[0] / MAP_W, y: p.label[1] / MAP_H });
  }
  box.append(names);
  const lay = () => {
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const at = untangleLabels(plates.map((q) => ({ x: q.x * W, y: q.y * H, w: q.tag.offsetWidth, h: q.tag.offsetHeight, inert: q.inert })), { width: W, height: H });
    plates.forEach((q, i) => { q.tag.style.left = `${at[i].x}px`; q.tag.style.top = `${at[i].y}px`; });
  };
  globalThis.requestAnimationFrame?.(lay);
  if (typeof globalThis.ResizeObserver === 'function') {
    const ro = new globalThis.ResizeObserver(() => lay());
    ro.observe(box);
    for (const q of plates) ro.observe(q.tag);
  }
  wrap.append(box);
  return wrap;
}

/**
 * @param {{ x: number, y: number, w: number, h: number, inert?: boolean }[]} items
 * @param {{ width: number, height: number }} bounds
 */
export function untangleLabels(items, { width, height }, gap = 4) {
  const at = items.map((q) => ({ x: q.x, y: q.y }));
  const clampY = (i) => { const h = items[i].h / 2; at[i].y = Math.max(h, Math.min(height - h, at[i].y)); };
  const clampX = (i) => { const w = items[i].w / 2; at[i].x = Math.max(w, Math.min(width - w, at[i].x)); };
  items.forEach((_, i) => { clampX(i); clampY(i); });
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const dx = (items[i].w + items[j].w) / 2 + gap - Math.abs(at[i].x - at[j].x);
        const dy = (items[i].h + items[j].h) / 2 + gap - Math.abs(at[i].y - at[j].y);
        if (dx <= 0 || dy <= 0) continue;
        moved = true;
        const down = at[j].y > at[i].y || (at[j].y === at[i].y && j > i) ? 1 : -1;
        const [si, sj] = items[i].inert === items[j].inert ? [0.5, 0.5] : items[i].inert ? [1, 0] : [0, 1];
        at[i].y -= down * dy * si;
        at[j].y += down * dy * sj;
        clampY(i); clampY(j);
      }
    }
    if (!moved) break;
  }
  return at;
}

let hoverTitle = null;
let hoverBody = null;

function refreshHover() {
  for (const n of host?.querySelectorAll?.('[data-prov]') ?? []) n.classList.toggle('hot', !!hover && n.dataset.prov === hover);
  if (!hoverTitle || !hoverBody) return;
  const who = hover ? RACE_TEMPLATES.find((r) => r.key === hover) : null;
  hoverTitle.textContent = who ? (PROVINCE_NAMES[who.key] ?? who.name) : t('chargen.enh.homelandHead', 'Where are you from?');
  hoverBody.textContent = who
    ? `Home of the ${who.name}. Click to read what it means to be born here.`
    : t('chargen.enh.homelandHint', 'Your homeland sets your face, your name and how much of Tamriel greets you kindly.');
}

function pick(raceKey) {
  const race = raceByKey(raceKey);
  flow.applyHit({ setRace: raceKey, describe: flow.describeRace?.(race) ?? null });
  paint();
}

function raceStage() {
  const pane = el('div', 'stagebody stacked-short');
  pane.classList.add('mapstage');
  pane.append(mapPane());

  const detail = el('div', `detail${flow.raceConfirm || flow.extraRacesOpen ? ' wizsheet open' : ''}`);
  const close = el('button', 'sheet-close', t('chargen.enh.backToMap', 'Back to the map'));
  close.onclick = () => {
    flow.applyHit(flow.raceConfirm ? { cancelRace: true } : { extraRaces: false });
    paint();
  };
  detail.append(close);

  if (flow.raceConfirm) {
    const d = el('div', 'dcard');
    const name = raceDisplayName(flow.race.key);
    const province = PROVINCE_NAMES[flow.race.key];
    d.append(el('h3', null, province ? `${province} \u00b7 ${name}` : name));
    const body = el('div', 'dscroll');
    d.classList.add('confirm');
    d.append(body);
    let para = [];
    const flush = () => { if (para.length) { body.append(el('p', null, para.join(' '))); para = []; } };
    for (const line of flow.raceConfirm) {
      const text = (typeof line === 'string' ? line : line.text) ?? '';
      if (text.trim()) para.push(text.trim()); else flush();
    }
    flush();
    const a = el('div', 'acts');
    const yes = el('button', 'act primary', `Play as ${raceDisplayName(flow.race.key)}`);
    yes.onclick = () => { flow.applyHit({ confirmRace: true }); paint(); };
    yes.dataset.chargenDefault = '';   // Return presses it (onKey)
    const no = el('button', 'act', t('chargen.enh.chooseAgain', 'Choose again'));
    no.onclick = () => { flow.applyHit({ cancelRace: true }); paint(); };
    a.append(yes, no);
    d.append(a);
    detail.append(d);
  } else if (flow.extraRacesOpen) {
    const d = el('div', 'dcard');
    d.append(el('h3', null, t('chargen.enh.extraRaces', 'Extra Races')));
    const list = el('div', 'racegrid');
    for (const race of EXTRA_RACE_TEMPLATES) {
      const button = el('button', 'racecell', race.name);
      button.onclick = () => pick(race.key);
      list.append(button);
    }
    const back = el('button', 'act', t('chargen.enh.backToMap', 'Back to the map'));
    back.onclick = () => { flow.applyHit({ extraRaces: false }); paint(); };
    d.append(list, back);
    detail.append(d);
  } else {
    const d = el('div', 'dcard');
    hoverTitle = el('h3', null, '');
    hoverBody = el('p', null, '');
    const extras = el('button', 'act', t('chargen.enh.extraRaces', 'Extra Races'));
    extras.onclick = () => { flow.applyHit({ extraRaces: true }); paint(); };
    d.append(hoverTitle, hoverBody, extras);
    detail.append(d);
    refreshHover();
  }
  pane.append(detail);
  return pane;
}

function genderStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.genderHead', 'Are you a man or a woman?')));
  const row = el('div', 'bigchoice');
  for (const [key, label] of [['male', 'Man'], ['female', 'Woman']]) {
    const b = el('button', `bigbtn${flow.gender === key ? ' on' : ''}`, label);
    b.onclick = () => { flow.applyHit({ setGender: key }); paint(); };
    row.append(b);
  }
  wrap.append(row);
  pane.append(wrap);
  return pane;
}

function classMethodStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.classMethodHead', 'How do you want to choose?')));
  const row = el('div', 'bigchoice tall');
  const list = el('button', 'bigbtn');
  list.append(el('span', 'bigk', t('chargen.enh.methodList', 'Choose from a list')));
  list.append(el('span', 'bign', t('chargen.enh.methodListNote', 'The eighteen classic classes, or build your own.')));
  list.onclick = () => { flow.applyHit({ classMethod: 'list' }); paint(); };
  const quiz = el('button', 'bigbtn');
  quiz.append(el('span', 'bigk', t('chargen.enh.methodQuiz', 'Answer ten questions')));
  quiz.append(el('span', 'bign', t('chargen.enh.methodQuizNote', 'The game picks a class from your answers.')));
  quiz.onclick = () => { flow.applyHit({ classMethod: 'questions' }); paint(); };
  row.append(list, quiz);
  wrap.append(row);
  pane.append(wrap);
  return pane;
}

function classQuestionsStage() {
  const pane = el('div', 'stagebody solo');
  if (flow.qConfirm) {
    const wrap = el('div', 'choose');
    const named = flow.classRowName(flow.qClassIndex);
    wrap.append(el('h2', null, `The answers make you a ${named}`));
    const card = el('div', 'card repbox');
    for (const line of flow.qConfirm) {
      const text = typeof line === 'string' ? line : line.text;
      if (text?.trim()) card.append(el('p', null, text));
    }
    const a = el('div', 'acts');
    const yes = el('button', 'act primary', `Play as ${/^[aeiou]/i.test(named) ? 'an' : 'a'} ${named}`);
    yes.onclick = () => { flow.applyHit({ confirmQClass: true }); paint(); };
    yes.dataset.chargenDefault = '';   // Return presses it (onKey); the classic box's default is No
    const no = el('button', 'act', t('chargen.enh.chooseAgain', 'Choose again'));
    no.onclick = () => { flow.applyHit({ cancelQClass: true }); paint(); };
    a.append(yes, no);
    card.append(a);
    wrap.append(card);
    pane.append(wrap);
    return pane;
  }
  if (!flow.qDisplay) return pendingStage(STAGE_RAIL[stageOf(flow.state)]);
  const { lines, aIndex, bIndex, cIndex } = flow.qDisplay;
  const join = (from, to) => lines.slice(from, to).join(' ').trim();
  const wrap = el('div', 'question');
  wrap.append(el('div', 'qcount', `Question ${Math.min(flow.qAnswered + 1, QUESTION_COUNT)} of ${QUESTION_COUNT}`));
  wrap.append(el('h2', null, join(0, aIndex)));
  const answers = el('div', 'answers');
  [[aIndex, bIndex], [bIndex, cIndex], [cIndex, lines.length]].forEach(([from, to], i) => {
    const b = el('button', 'answer', join(from, to));
    b.onclick = () => { flow.applyHit({ answerClass: i }); paint(); };
    answers.append(b);
  });
  wrap.append(answers);
  pane.append(wrap);
  return pane;
}

export const CLASS_WAYS = Object.freeze([
  Object.freeze(['Magic', Object.freeze(['Mage', 'Spellsword', 'Battlemage', 'Sorcerer', 'Healer', 'Nightblade'])]),
  Object.freeze(['Stealth', Object.freeze(['Bard', 'Burglar', 'Rogue', 'Acrobat', 'Thief', 'Assassin'])]),
  Object.freeze(['Combat', Object.freeze(['Monk', 'Archer', 'Ranger', 'Barbarian', 'Warrior', 'Knight'])]),
]);
export const classWayOf = (name) => CLASS_WAYS.find(([, names]) => names.includes(name))?.[0] ?? null;
export function leadingAttributes(career, n = 2) {
  if (!career) return [];
  return STAT_KEYS_ORDER.map((k, i) => [k, Number(career[k]) || 0, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, n).map(([k]) => attrName(k));
}
function classProfile(career) {
  const box = el('div', 'cprofile');
  const attrs = el('div', 'cprof-attrs');
  for (const k of STAT_KEYS_ORDER) {
    const v = Math.max(0, Math.min(100, Number(career[k]) || 0));
    const row = el('div', 'cprof-attr');
    const bar = el('span', 'cprof-bar');
    const fill = el('i', 'cprof-fill');
    if (fill.style) fill.style.width = `${v}%`;
    bar.append(fill);
    row.append(el('span', 'cprof-name', attrName(k)), bar, el('span', 'cprof-v', String(v)));
    attrs.append(row);
  }
  box.append(attrs);
  const skills = (label, ids) => {
    const names = (ids ?? []).map((id) => SKILL_NAMES[id]).filter(Boolean);
    if (!names.length) return null;
    const p = el('p', 'cprof-skills');
    p.append(el('span', 'cprof-label', label), document.createTextNode(names.join(', ')));
    return p;
  };
  for (const p of [skills('Primary', career.primarySkills), skills('Major', career.majorSkills)]) if (p) box.append(p);
  if (Number.isFinite(career.hitPointsPerLevel)) {
    const hp = el('p', 'cprof-skills');
    hp.append(el('span', 'cprof-label', t('chargen.enh.health', 'Health')), document.createTextNode(`${Math.trunc(career.hitPointsPerLevel / 2)}-${career.hitPointsPerLevel} a level, more with Endurance`));
    box.append(hp);
  }
  return box;
}

function classStage() {
  const pane = el('div', 'stagebody stacked-short');

  const list = el('div', 'list classlist');
  let way = null;
  for (let i = 0; i < flow.classRowCount(); i++) {
    const name = flow.classRowName(i);
    const custom = flow.isCustomRow(i), necro = flow.isNecroRow(i);
    const w = custom ? t('chargen.enh.wayOwn', 'Your own') : necro ? t('chargen.enh.wayDark', 'The dark arts') : classWayOf(flow.careers[i]?.name);
    if (w && w !== way) list.append(el('div', 'classway', w));
    way = w;
    const row = el('div', `row${i === flow.classListIndex ? ' on' : ''}`);
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', name));
    if (custom) main.append(el('div', 'row-sub', t('chargen.enh.buildOwn', 'Build a class of your own')));
    else if (necro) main.append(el('div', 'row-sub', t('chargen.enh.necroSub', 'Raises the dead · Cheb\u2019s Necromancy')));
    else {
      const lead = leadingAttributes(flow.careers[i]?.career);
      if (lead.length) main.append(el('div', 'row-sub', lead.join(' · ')));
    }
    main.onclick = () => { flow.clickClassRow(i, flow._now()); paint(); };
    row.append(main);
    list.append(row);
  }
  pane.append(list);

  const detail = el('div', `detail${flow.classConfirm ? ' wizsheet open' : ''}`);
  const close = el('button', 'sheet-close', t('chargen.enh.backToList', 'Back to the list'));
  close.onclick = () => { flow.applyHit({ cancelClass: true }); paint(); };
  detail.append(close);
  const d = el('div', 'dcard');
  const picked = flow.classRowName(flow.classListIndex);
  d.append(el('h3', null, picked));
  const pickedWay = flow.isCustomRow(flow.classListIndex) ? null : flow.isNecroRow(flow.classListIndex) ? t('chargen.enh.wayDark', 'The dark arts') : classWayOf(flow.careers[flow.classListIndex]?.name);
  if (pickedWay) d.append(el('div', 'cprof-way', pickedWay));
  if (flow.classConfirm) {
    const body = el('div', 'dscroll');
    d.classList.add('confirm');
    d.append(body);
    let para = [];
    const flush = () => { if (para.length) { body.append(el('p', null, para.join(' '))); para = []; } };
    for (const line of flow.classConfirm) {
      const text = (typeof line === 'string' ? line : line.text) ?? '';
      if (text.trim()) para.push(text.trim()); else flush();
    }
    flush();
    const a = el('div', 'acts');
    const yes = el('button', 'act primary', `Play as ${/^[aeiou]/i.test(picked) ? 'an' : 'a'} ${picked}`);
    yes.onclick = () => { flow.applyHit({ confirmClass: true }); paint(); };
    yes.dataset.chargenDefault = '';   // Return presses it (onKey)
    const no = el('button', 'act', t('chargen.enh.chooseAgain', 'Choose again'));
    no.onclick = () => { flow.applyHit({ cancelClass: true }); paint(); };
    a.append(yes, no);
    d.append(a);
  } else {
    const career = flow.isCustomRow(flow.classListIndex) ? null : flow.isNecroRow(flow.classListIndex) ? necromancerCareer() : flow.careers[flow.classListIndex]?.career;
    if (career) d.append(classProfile(career));
    d.append(el('p', null, flow.isCustomRow(flow.classListIndex)
      ? t('chargen.enh.customBlurb', 'Twelve skills, your own attributes, your own advantages, and a difficulty that moves as you spend.')
      : t('chargen.enh.classBlurb', 'Read what this class is before you commit to it.')));
    const a = el('div', 'acts');
    const read = el('button', 'act primary',
      flow.isCustomRow(flow.classListIndex) ? t('chargen.enh.buildIt', 'Build it') : `Read about the ${picked}`);
    read.onclick = () => { flow.useClass(); paint(); };
    a.append(read);
    d.append(a);
  }
  detail.append(d);
  pane.append(detail);
  return pane;
}

const CUSTOM_SKILL_GROUPS = Object.freeze([
  ['Primary', 0, 3], ['Major', 3, 6], ['Minor', 6, 12],
]);

function customPickerPane(c) {
  const rows = c.pickList
    ? c.pickList.map((k) => labelFor(k) || k)
    : c.sub === 'help'
      ? HELP_TOPICS.map(([name]) => name)
      : (c.pickItems ?? []).map((id) => SKILL_NAMES[id] ?? `Skill ${id}`);
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'skillpane');
  wrap.append(el('h2', null, c.pickList
    ? (c.pickPrimary ? `${labelFor(c.pickPrimary)} of what?` : t('chargen.enh.pickWhich', 'Which one?'))
    : c.sub === 'help' ? t('chargen.enh.pickKnow', 'What do you want to know?') : t('chargen.enh.pickSkill', 'Which skill?')));
  const list = el('div', 'list');
  rows.forEach((name, i) => {
    const row = el('div', `row${i === c.pickCursor ? ' on' : ''}`);
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', name));
    main.onclick = () => { flow.usePickRow(i); paint(); };
    row.append(main);
    list.append(row);
  });
  wrap.append(list);
  pane.append(wrap);
  return pane;
}

function customBoxPane(c) {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  const card = el('div', 'card repbox');
  for (const row of c.box) {
    const text = typeof row === 'string' ? row : row.text;
    if (text?.trim()) card.append(el('p', null, text));
  }
  const a = el('div', 'acts');
  const ok = el('button', 'act primary', t('chargen.enh.goOn', 'Go on'));
  ok.onclick = () => { flow.applyHit({ customBox: true }); paint(); };
  a.append(ok);
  card.append(a);
  wrap.append(card);
  pane.append(wrap);
  return pane;
}

function customAdvPane(c) {
  const list = c.sub === 'advantage' ? c.advantages : c.disadvantages;
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'skillpane');
  wrap.append(el('h2', null, c.sub === 'advantage' ? t('chargen.enh.advHead', 'Special advantages') : t('chargen.enh.disadvHead', 'Special disadvantages')));
  wrap.append(daggerGauge(flow.customDifficulty()));
  const rows = el('div', 'list');
  list.forEach((item, i) => {
    const row = el('div', 'row');
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', labelFor(item.primary) || item.primary));
    if (item.secondary) main.append(el('div', 'row-sub', labelFor(item.secondary) || item.secondary));
    main.append(el('div', 'row-note', t('chargen.enh.clickRemove', 'Click to remove')));
    main.onclick = () => { flow.applyHit({ advRemove: i }); paint(); };
    row.append(main);
    rows.append(row);
  });
  if (!list.length) rows.append(el('p', 'mapnote', t('chargen.enh.noneTaken', 'None taken.')));
  wrap.append(rows);
  const a = el('div', 'acts');
  const add = el('button', 'act primary', t('chargen.enh.addOne', 'Add one'));
  add.onclick = () => { flow.applyHit({ advAdd: true }); paint(); };
  const done = el('button', 'act', t('chargen.enh.doneBtn', 'Done'));
  done.onclick = () => { flow.applyHit({ advExit: true }); paint(); };
  a.append(add, done);
  wrap.append(a);
  pane.append(wrap);
  return pane;
}

const REP_LABELS = localizedStrings({ merchants: 'Merchants', commoners: 'Peasants', scholars: 'Scholars', nobility: 'Nobility', underworld: 'Underworld' }), repLabel = (g) => REP_LABELS[g === 'peasants' ? 'commoners' : g];
function customRepPane(c) {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'skillpane');
  const sec = el('div', 'skillgroup');
  const head = el('div', 'skillhead');
  head.append(el('span', 'skillk', t('chargen.enh.reputations', 'Reputations')));
  const pts = c.repPoints ?? 0;
  head.append(el('span', 'skillpool', pts === 0 ? t('chargen.enh.balanced', 'balanced') : t('chargen.enh.nToDistribute', '{n} to distribute', { n: pts })));
  sec.append(head);
  sec.append(el('div', 'row-note', t('chargen.enh.repNote', 'How each group regards a new member of this class, from -{max} to +{max}. Every point you add to one group must come from another.', { max: REP_MAX })));
  for (const group of REP_GROUPS) {
    const row = el('div', 'row');
    const main = el('div', 'row-main');
    main.append(el('div', 'row-name', repLabel(group)));
    row.append(main);
    row.append(stepper(c.reps?.[group] ?? 0, (dir) => { flow.applyHit({ repStep: { group, dir } }); paint(); }));
    sec.append(row);
  }
  wrap.append(sec);
  const a = el('div', 'acts');
  const done = el('button', 'act primary', t('chargen.enh.doneBtn', 'Done'));
  done.onclick = () => { flow.applyHit({ repExit: true }); paint(); };
  a.append(done);
  wrap.append(a);
  pane.append(wrap);
  return pane;
}

function customClassStage() {
  const c = flow.custom;
  if (!c) return pendingStage(STAGE_RAIL[stageOf(flow.state)]);
  if (c.box) return customBoxPane(c);
  if (c.pickList || c.sub === 'skillPick' || c.sub === 'help') return customPickerPane(c);
  if (c.sub === 'advantage' || c.sub === 'disadvantage') return customAdvPane(c);
  if (c.sub === 'rep') return customRepPane(c);

  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'skillpane builder');

  const box = el('input', 'namebox');
  box.type = 'text';
  box.value = c.className;
  box.maxLength = NAME_MAX;
  box.autocomplete = 'off';
  box.spellcheck = false;
  box.setAttribute('aria-label', t('chargen.enh.classNameQ', 'What is this class called?'));
  box.placeholder = t('chargen.enh.classNameQ', 'What is this class called?');
  box.oninput = () => {
    const next = box.value;
    while (flow.custom.className.length) flow.input('backspace');
    for (const ch of next) flow.input(`char:${ch}`);
    box.value = flow.custom.className;
  };
  box.classList.add('span');
  box.classList.add('b-name');
  wrap.append(box);

  const skillsCol = el('div', 'builder-col b-skills');
  for (const [label, from, to] of CUSTOM_SKILL_GROUPS) {
    const sec = el('div', 'skillgroup');
    const head = el('div', 'skillhead');
    head.append(el('span', 'skillk', label));
    sec.append(head);
    for (let slot = from; slot < to; slot++) {
      const id = c.skills[slot];
      const row = el('div', 'row');
      const main = el('button', 'row-main');
      main.append(el('div', 'row-name', id == null ? t('chargen.enh.chooseSkill', 'Choose a skill') : (SKILL_NAMES[id] ?? `Skill ${id}`)));
      main.onclick = () => { flow.applyHit({ customSkill: slot }); paint(); };
      row.append(main);
      sec.append(row);
    }
    skillsCol.append(sec);
  }
  wrap.append(skillsCol);

  const attrsCol = el('div', 'builder-col b-attrs');
  const stats = el('div', 'skillgroup');
  const statHead = el('div', 'skillhead');
  statHead.append(el('span', 'skillk', t('chargen.enh.attributes', 'Attributes')));
  statHead.append(el('span', 'skillpool', c.statPool === 0 ? t('chargen.enh.balanced', 'balanced') : t('chargen.enh.nInHand', '{n} in hand', { n: c.statPool })));
  stats.append(statHead);
  STAT_KEYS_ORDER.forEach((key, i) => {
    const row = el('div', `row${i === c.statCursor ? ' on' : ''}`);
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', attrName(key)));
    main.title = ATTRIBUTE_BLURB[key];
    main.onclick = () => { flow.applyHit({ customStatCursor: i }); paint(); };
    row.append(main);
    row.append(stepper(c.stats[key], (dir) => {
      flow.applyHit({ customStatCursor: i });
      flow.applyHit({ customStatStep: dir });
      paint();
    }));
    stats.append(row);
  });
  stats.append(attrHelp(STAT_KEYS_ORDER[c.statCursor]));
  attrsCol.append(stats);
  wrap.append(attrsCol);

  const classCol = el('div', 'builder-col b-class');
  const shape = el('div', 'skillgroup');
  const shapeHead = el('div', 'skillhead');
  shapeHead.append(el('span', 'skillk', t('chargen.enh.classItself', 'The class itself')));
  shape.append(shapeHead);
  const hp = el('div', 'row');
  const hpMain = el('div', 'row-main');
  hpMain.append(el('div', 'row-name', t('chargen.enh.hpPerLevel', 'Hit points per level')));
  hp.append(hpMain);
  hp.append(stepper(c.hp, (dir) => { flow.applyHit({ customHp: dir }); paint(); }));
  shape.append(hp);
  const repSet = REP_GROUPS.filter((g) => (c.reps?.[g] ?? 0) !== 0);
  const repNote = !repSet.length ? t('chargen.enh.repNeutral', 'every group neutral')
    : repSet.map((g) => `${repLabel(g)} ${c.reps[g] > 0 ? '+' : ''}${c.reps[g]}`).join(', ');
  for (const [label, note, hit] of [
    [t('chargen.enh.advHead', 'Special advantages'), c.advantages.length ? `${c.advantages.length} taken` : t('chargen.enh.noneTakenLower', 'none taken'), { customAdvantage: true }],
    [t('chargen.enh.disadvHead', 'Special disadvantages'), c.disadvantages.length ? `${c.disadvantages.length} taken` : t('chargen.enh.noneTakenLower', 'none taken'), { customDisadvantage: true }],
    ['Reputations', repNote, { customRep: true }],
  ]) {
    const row = el('div', 'row');
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', label));
    main.append(el('div', 'row-note', note));
    main.onclick = () => { flow.applyHit(hit); paint(); };
    row.append(main);
    shape.append(row);
  }
  shape.append(daggerGauge(flow.customDifficulty()));
  classCol.append(shape);
  wrap.append(classCol);

  const a = el('div', 'acts span b-acts');
  const make = el('button', 'act primary', t('chargen.enh.createClass', 'Create this class'));
  make.onclick = () => { flow.applyHit({ customExit: true }); paint(); };
  const help = el('button', 'act', t('chargen.enh.whatMean', 'What do these mean?'));
  help.onclick = () => { flow.applyHit({ customHelp: true }); paint(); };
  const exp = el('button', `act class-export${classIo === 'export' ? ' on' : ''}`, t('chargen.enh.export', 'Export'));
  exp.onclick = () => { classIo = classIo === 'export' ? null : 'export'; classIoNote = null; paint(); };
  const imp = el('button', `act class-import${classIo === 'import' ? ' on' : ''}`, t('chargen.enh.import', 'Import'));
  imp.onclick = () => { classIo = classIo === 'import' ? null : 'import'; classIoNote = null; paint(); };
  a.append(make, help, exp, imp);
  wrap.append(a);
  if (classIo) wrap.append(classIoCard());
  pane.append(wrap);
  return pane;
}

function attrHelp(key) {
  const box = el('div', 'attrhelp');
  box.append(el('h4', null, attrName(key ?? '')));
  box.append(el('p', null, ATTRIBUTE_BLURB[key] ?? ''));
  return box;
}

function daggerGauge(points) {
  const inRange = points >= DIFFICULTY_MIN && points <= DIFFICULTY_MAX;
  const g = el('div', `dagger${inRange ? '' : ' red'}`);
  g.setAttribute('role', 'meter');
  g.setAttribute('aria-valuemin', String(DIFFICULTY_MIN));
  g.setAttribute('aria-valuemax', String(DIFFICULTY_MAX));
  g.setAttribute('aria-valuenow', String(points));
  const head = el('div', 'dagger-head');
  head.append(el('span', 'skillk', t('chargen.enh.difficulty', 'Difficulty')));
  head.append(el('span', 'dagger-val', `${points > 0 ? '+' : ''}${points}`));
  g.append(head);
  const track = el('div', 'dagger-track');
  const pct = (p) => `${(daggerFraction(p) * 100).toFixed(2)}%`;
  const band = el('span', 'dagger-band');
  band.style.left = pct(DIFFICULTY_MIN);
  band.style.width = `${((daggerFraction(DIFFICULTY_MAX) - daggerFraction(DIFFICULTY_MIN)) * 100).toFixed(2)}%`;
  const zero = el('span', 'dagger-zero');
  zero.style.left = pct(0);
  const mark = el('span', 'dagger-mark');
  mark.style.left = pct(points);
  mark.append(daggerGlyph());
  track.append(band, zero, mark);
  g.append(track);
  const ends = el('div', 'dagger-ends');
  ends.append(el('span', null, 'weaker'), el('span', null, 'stronger'));
  g.append(ends);
  g.append(el('div', 'row-note dagger-note', inRange
    ? `Skills advance at \u00d7${advancementMultiplier(points).toFixed(2)} the effort.`
    : t('chargen.enh.daggerRed', 'The dagger is in the red: bring it back inside the band to create this class.')));
  return g;
}
function daggerGlyph() {
  const g = svg('svg', { viewBox: '0 0 16 40', width: '16', height: '40', 'aria-hidden': 'true', class: 'dagger-glyph' });
  g.append(svg('path', { d: 'M8 0 L11 23 L5 23 Z', class: 'dagger-blade' }));
  g.append(svg('rect', { x: '1', y: '23', width: '14', height: '3', class: 'dagger-guard' }));
  g.append(svg('rect', { x: '6.5', y: '26', width: '3', height: '10', class: 'dagger-grip' }));
  g.append(svg('circle', { cx: '8', cy: '37.5', r: '2.5', class: 'dagger-guard' }));
  return g;
}

let classIo = null;
let classIoNote = null;
export const CLASS_FILE_EXT = '.dfclass.json';
export const classFileName = (name) => `${String(name || 'custom class').trim().replace(/[^\w -]+/g, '').replace(/\s+/g, '-').toLowerCase() || 'custom-class'}${CLASS_FILE_EXT}`;
const classDocText = () => JSON.stringify(customClassDoc(flow.custom), null, 2);
function classIoCard() {
  const card = el('div', 'card classio span b-io');
  const say = (t) => { classIoNote = t; paint(); };
  if (classIo === 'export') {
    card.append(el('h3', null, t('chargen.enh.exportHead', 'Export this class')));
    card.append(el('p', 'row-note', t('chargen.enh.exportNote', 'Everything you chose here: the name, skills, attributes, special advantages and disadvantages, and reputations.')));
    const acts = el('div', 'acts');
    const copy = el('button', 'act primary', t('chargen.enh.copyClip', 'Copy to clipboard'));
    copy.onclick = async () => {
      try { await globalThis.navigator.clipboard.writeText(classDocText()); say(t('chargen.enh.copied', 'Copied. Paste it into Import on any Embertales character.')); }
      catch { say(t('chargen.enh.copyBlocked', 'The browser blocked copying to the clipboard. Save it as a file instead.')); }
    };
    const save = el('button', 'act', t('chargen.enh.saveFile', 'Save as a file'));
    save.onclick = () => {
      const name = classFileName(flow.custom.className);
      const url = URL.createObjectURL(new Blob([classDocText()], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = name;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say(`Saved as ${name}.`);
    };
    acts.append(copy, save);
    card.append(acts);
  } else {
    card.append(el('h3', null, t('chargen.enh.importHead', 'Import a class')));
    card.append(el('p', 'row-note', t('chargen.enh.importNote', 'Paste a class exported from this screen. It replaces the class you are building, and Create still checks it.')));
    const field = el('textarea', 'classio-text');
    field.setAttribute('aria-label', t('chargen.enh.pasteClass', 'Paste a class here'));
    field.placeholder = t('chargen.enh.pasteClass', 'Paste a class here');
    field.rows = 3;
    field.spellcheck = false;
    card.append(field);
    const load = (text) => {
      const r = flow.customImport(text);
      if (!r.ok) { say(r.error); return; }
      classIo = null;
      say(r.skipped.length ? `Loaded. ${r.skipped.length} special pick${r.skipped.length === 1 ? '' : 's'} this screen could not take ${r.skipped.length === 1 ? 'was' : 'were'} left out.` : t('chargen.enh.loaded', 'Loaded.'));
    };
    const acts = el('div', 'acts');
    const go = el('button', 'act primary', t('chargen.enh.load', 'Load'));
    go.onclick = () => load(field.value);
    const paste = el('button', 'act', t('chargen.enh.pasteClip', 'Paste from clipboard'));
    paste.onclick = async () => {
      try { load(await globalThis.navigator.clipboard.readText()); }
      catch { say(t('chargen.enh.readBlocked', 'The browser blocked reading the clipboard. Paste into the box instead.')); }
    };
    const open = el('button', 'act', t('chargen.enh.openFile', 'Open a file'));
    open.onclick = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = `${CLASS_FILE_EXT},.json,application/json,text/plain`;
      input.onchange = async () => { const f = input.files?.[0]; if (f) load(await f.text()); };
      input.click();
    };
    acts.append(go, paste, open);
    card.append(acts);
  }
  if (classIoNote) card.append(el('p', 'classio-note', classIoNote));
  return card;
}

function bioMethodStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.bioMethodHead', 'Where have you been?')));
  const row = el('div', 'bigchoice tall');
  const ask = el('button', 'bigbtn');
  ask.append(el('span', 'bigk', t('chargen.enh.bioAsk', 'Answer twelve questions')));
  ask.append(el('span', 'bign', t('chargen.enh.bioAskNote', 'Your answers move skills, gold, gear and how people take to you.')));
  ask.onclick = () => { flow.applyHit({ bioMethod: 'questions' }); paint(); };
  const auto = el('button', 'bigbtn');
  auto.append(el('span', 'bigk', t('chargen.enh.bioAuto', 'Let it be written for you')));
  auto.append(el('span', 'bign', t('chargen.enh.bioAutoNote', 'Answered at random, and every answer still counts.')));
  auto.onclick = () => { flow.applyHit({ bioMethod: 'generate' }); paint(); };
  row.append(ask, auto);
  wrap.append(row);
  pane.append(wrap);
  return pane;
}

function biographyStage() {
  const pane = el('div', 'stagebody solo');
  const q = flow.biogQuestion();
  if (!q) return pendingStage(STAGE_RAIL[stageOf(flow.state)]);
  const wrap = el('div', 'question');
  const total = flow.biogFor?.(flow.classIndex)?.questions?.length ?? 0;
  wrap.append(el('div', 'qcount', total ? `Question ${flow.biogQuestionIndex + 1} of ${total}` : ''));
  wrap.append(el('h2', null, (Array.isArray(q.text) ? q.text : [q.text])
    .filter((l) => l && l.trim()).join(' ')));
  const answers = el('div', 'answers');
  (q.answers ?? []).forEach((a, i) => {
    const b = el('button', 'answer', a.text ?? String(a));
    b.onclick = () => { flow.answerBiography(i); paint(); };
    answers.append(b);
  });
  wrap.append(answers);
  pane.append(wrap);
  return pane;
}

function repBoxPane() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.repBoxHead', 'Word gets around')));
  const card = el('div', 'card repbox');
  for (const row of flow.biogRepBox) {
    const text = typeof row === 'string' ? row : row.text;
    if (text?.trim()) card.append(el('p', null, text));
  }
  wrap.append(card);
  pane.append(wrap);
  stagePrimary = { label: 'Go on', act: () => { flow.input('confirm'); paint(); } };
  return pane;
}

function nameStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.nameHead', 'What are you called?')));

  const box = el('input', 'namebox');
  box.type = 'text';
  box.value = flow.name;
  box.maxLength = NAME_MAX;
  box.autocomplete = 'off';
  box.spellcheck = false;
  box.oninput = () => {
    const next = box.value;
    while (flow.name.length) flow.input('backspace');
    for (const ch of next) flow.input(`char:${ch}`);
    box.value = flow.name;
    if (nameOk) nameOk.disabled = !flow.name.length;
  };
  box.onkeydown = (e) => { if (e.key === 'Enter' && flow.name.length) { flow.input('confirm'); paint(); } };
  wrap.append(box);

  const a = el('div', 'acts');
  const dice = el('button', 'act', t('chargen.enh.suggestName', 'Suggest one'));
  dice.onclick = () => { flow.applyHit({ randomName: true }); paint(); };
  a.append(dice);
  wrap.append(a);
  pane.append(wrap);
  stagePrimary = {
    label: 'Continue',
    disabled: !flow.name.length,
    act: () => { flow.input('confirm'); paint(); },
    bind: (btn) => { nameOk = btn; },
  };
  requestAnimationFrame(() => box.focus());
  return pane;
}

function faceStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.faceHead', 'Which face is yours?')));

  if (!faces?.canvases?.length) {
    wrap.append(el('p', 'mapnote', t('chargen.enh.facesMissing', 'The portraits for this race could not be loaded. Any of them will do.')));
  }
  const grid = el('div', 'facegrid');
  for (let i = 0; i < facesFor(flow.race?.key); i++) {
    const b = el('button', `facecell${i === flow.facePick ? ' on' : ''}`);
    const art = faces?.canvases?.[i];
    if (art) b.append(art);
    else b.append(el('span', 'facenum', String(i + 1)));
    if (flow.lookRace && i === flow.facePick) b.className = 'facecell';
    b.onclick = () => { flow.facePick = i; flow.lookRace = null; paint(); };
    grid.append(b);
  }
  if (flow.race?.key === 'Redguard' && ownerHere()) {
    const b = el('button', `facecell${flow.lookRace === 'Nord' ? ' on' : ''}`);
    const art = nordFaces?.canvases?.[NORD_LOOK_FACE];
    if (art) b.append(art); else b.append(el('span', 'facenum', 'Nord'));
    b.title = t('chargen.enh.nordLook', 'Nord look');
    b.onclick = () => { flow.facePick = NORD_LOOK_FACE; flow.lookRace = 'Nord'; paint(); };
    grid.append(b);
    ensureNordFaces();
  }
  wrap.append(grid);

  const a = el('div', 'acts');
  const ok = el('button', 'act primary', t('chargen.enh.thisOne', 'This one'));
  ok.onclick = () => { flow.input('confirm'); paint(); };
  a.append(ok);
  wrap.append(a);
  pane.append(wrap);
  ensureFaces();
  return pane;
}

export const OWNER_LOOK_HANDLE = 'killbunny';
function ownerHere() {
  try { return String(storedSession(appStorage())?.name ?? '').toLowerCase() === OWNER_LOOK_HANDLE; } catch { return false; }
}
let nordFaces = null;
function ensureNordFaces() {
  if (!loadFaces) return;
  const want = `Nord|${flow.gender}`;
  if (nordFaces?.key === want || nordFaces?.pending === want) return;
  nordFaces = { key: null, pending: want, canvases: [] };
  loadFaces('Nord', flow.gender).then((set) => {
    if (nordFaces?.pending !== want) return;
    nordFaces = { key: want, canvases: set ?? [] };
    if (flow.state === 'face') paint();
  }).catch(() => { nordFaces = { key: want, canvases: [] }; });
}

function ensureFaces() {
  if (!loadFaces) return;
  const want = `${flow.race.key}|${flow.gender}`;
  if (faces?.key === want || faces?.pending === want) return;
  faces = { key: null, pending: want, canvases: [] };
  loadFaces(flow.race.key, flow.gender).then((set) => {
    if (faces?.pending !== want) return;
    faces = { key: want, canvases: set ?? [] };
    if (flow.state === 'face') paint();
  }).catch((e) => {
    console.warn('[chargen] the FACE CIF would not load', e);
    faces = { key: want, canvases: [] };
  });
}

function statsStage() {
  const pane = el('div', 'stagebody stacked');

  const list = el('div', 'list');
  list.append(poolBar(t('chargen.enh.pointsToSpend', 'points to spend'), flow.statPool, {
    label: t('chargen.enh.attrTotal', 'attribute total'),
    value: flow.statPool > 0 ? `${flow.statTotalNow} \u2192 ${flow.statTotalFinal}` : flow.statTotalNow,
  }));
  const a = el('div', 'acts');
  const ok = el('button', 'act primary', flow.statPool > 0 ? t('chargen.enh.leftToSpend', '{n} left to spend', { n: flow.statPool }) : t('chargen.enh.continue', 'Continue'));
  ok.disabled = flow.statPool > 0;
  ok.onclick = () => { flow.input('confirm'); paint(); };
  const again = el('button', 'act', t('chargen.enh.rollAgain', 'Roll again'));
  again.onclick = () => { flow.reroll(); paint(); };
  a.append(ok);
  if (flow.statPool > 0) a.append(spendForMeButton());
  a.append(again);
  list.append(a);
  STAT_KEYS_ORDER.forEach((key, i) => {
    const row = el('div', `row${i === flow.statCursor ? ' on' : ''}`);
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', attrName(key)));
    main.title = ATTRIBUTE_BLURB[key];
    main.onclick = () => { flow.applyHit({ setStatCursor: i }); paint(); };
    row.append(main);
    row.append(stepper(flow.stats?.[key] ?? 0, (dir) => {
      flow.applyHit({ setStatCursor: i });
      flow.applyHit({ statStep: dir });
      paint();
    }));
    list.append(row);
  });
  pane.append(list);

  const detail = el('div', 'detail');
  const d = el('div', 'dcard');
  d.append(attrHelp(STAT_KEYS_ORDER[flow.statCursor]));
  d.append(el('h3', null, t('chargen.enh.whatBuy', 'What these buy you')));
  const dl = el('dl', 'stats');
  const derived = flow.derived() ?? {};
  for (const [k, label] of [['damage', 'Damage'], ['encumbrance', t('chargen.enh.carryWeight', 'Carry weight')],
    ['spellPoints', t('chargen.enh.spellPoints', 'Spell points')], ['magicResist', t('chargen.enh.magicResist', 'Magic resistance')],
    ['toHit', t('chargen.enh.toHit', 'To hit')], ['hitPoints', t('chargen.enh.hitPoints', 'Hit points')], ['healingRate', t('chargen.enh.healingRate', 'Healing rate')]]) {
    if (derived[k] == null) continue;
    dl.append(el('dt', null, label), el('dd', null, derived[k]));
  }
  d.append(dl);
  detail.append(d);
  pane.append(detail);
  return pane;
}

const skillGroupName = (g) => (g === 'primary' ? t('chargen.enh.primary', 'Primary') : g === 'major' ? t('chargen.enh.major', 'Major') : t('chargen.enh.minor', 'Minor'));

function skillsStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'skillpane skills3');
  let cursor = 0;
  for (const [group, ids] of flow.skillRows()) {
    const sec = el('div', 'skillgroup');
    const head = el('div', 'skillhead');
    head.append(el('span', 'skillk', skillGroupName(group)));
    head.append(el('span', 'skillpool', t('chargen.enh.nToSpend', '{n} to spend', { n: flow.pools?.[group] ?? 0 })));
    sec.append(head);
    for (const id of ids) {
      const at = cursor++;
      const row = el('div', `row${at === flow.skillCursor ? ' on' : ''}`);
      const main = el('button', 'row-main');
      main.append(el('div', 'row-name', SKILL_NAMES[id] ?? `Skill ${id}`));
      main.onclick = () => { flow.applyHit({ setSkillCursor: at }); paint(); };
      row.append(main);
      row.append(stepper(flow.skills?.[id] ?? 0, (dir) => {
        flow.applyHit({ setSkillCursor: at });
        flow.applyHit({ skillStep: dir, group });
        paint();
      }));
      sec.append(row);
    }
    wrap.append(sec);
  }
  const left = Object.values(flow.pools ?? {}).reduce((n, v) => n + v, 0);
  const a = el('div', 'acts');
  const ok = el('button', 'act primary', left > 0 ? t('chargen.enh.leftToSpend', '{n} left to spend', { n: left }) : t('chargen.enh.continue', 'Continue'));
  ok.disabled = left > 0;
  ok.onclick = () => { flow.input('confirm'); paint(); };
  a.append(ok);
  if (left > 0) a.append(spendForMeButton());
  wrap.append(a);
  pane.append(wrap);
  return pane;
}

function spendForMeButton() {
  const b = el('button', 'act', t('chargen.enh.spendForMe', 'Spend for me'));
  b.title = t('chargen.enh.spendForMeTip', 'Each point left goes to the lowest value, one at a time. You can still change them after.');
  b.dataset.chargenSpend = '';
  b.onclick = () => { flow.spendForMe(); paint(); };
  return b;
}

function poolBar(label, n, right = null) {
  const row = el('div', 'poolbar');
  const cell = (k, v) => {
    const c = el('span', 'poolcell');
    c.append(el('span', 'poolk', k));
    c.append(el('span', 'poolv', String(v)));
    return c;
  };
  row.append(cell(label, n ?? 0));
  if (right) row.append(cell(right.label, right.value));
  return row;
}

function stepper(value, step) {
  const ctl = el('div', 'ctl');
  ctl.append(el('span', 'val', String(value)));
  for (const [dir, glyph] of [[-1, '\u2212'], [1, '+']]) {
    const b = el('button', 'step', glyph);
    b.setAttribute('aria-label', dir < 0 ? 'less' : 'more');
    b.onclick = () => step(dir);
    ctl.append(b);
  }
  return ctl;
}

const REFLEX_ROWS = Object.freeze([
  ['VeryHigh', 'Very High', 'Enemies strike fastest.'],
  ['High', 'High', 'Enemies strike faster.'],
  ['Average', 'Average', 'The pace the game is balanced for.'],
  ['Low', 'Low', 'Enemies strike slower.'],
  ['VeryLow', 'Very Low', 'Enemies strike slowest.'],
]);

function reflexStage() {
  const pane = el('div', 'stagebody solo');
  const wrap = el('div', 'choose');
  wrap.append(el('h2', null, t('chargen.enh.reflexHead', 'How quick are you?')));
  const col = el('div', 'bigchoice tall');
  for (const [key, label, note] of REFLEX_ROWS) {
    const v = PLAYER_REFLEXES[key];
    const b = el('button', `bigbtn${flow.reflexes === v ? ' on' : ''}`);
    b.append(el('span', 'bigk', label));
    b.append(el('span', 'bign', note));
    b.onclick = () => { flow.applyHit({ setReflexes: v }); paint(); };
    col.append(b);
  }
  wrap.append(col);
  pane.append(wrap);
  stagePrimary = { label: 'Continue', act: () => { flow.input('confirm'); paint(); } };
  return pane;
}

function summaryStage() {
  const pane = el('div', 'stagebody stacked');

  if (flow.poolBox) {
    const solo = el('div', 'stagebody solo');
    const wrap = el('div', 'choose');
    wrap.append(el('h2', null, t('chargen.enh.poolBoxHead', 'Points left to spend')));
    const card = el('div', 'card repbox');
    for (const row of flow.poolBox) {
      const text = typeof row === 'string' ? row : row.text;
      if (text?.trim()) card.append(el('p', null, text));
    }
    const a = el('div', 'acts');
    const ok = el('button', 'act primary', t('chargen.enh.backToIt', 'Back to it'));
    ok.onclick = () => { flow.input('confirm'); paint(); };
    a.append(ok);
    card.append(a);
    wrap.append(card);
    solo.append(wrap);
    return solo;
  }

  const list = el('div', 'list');
  const face = (flow.lookRace === 'Nord' && flow.race?.key === 'Redguard' ? nordFaces?.canvases?.[NORD_LOOK_FACE] : null) ?? faces?.canvases?.[flow.faceIndex] ?? null;
  const who = el('div', 'reviewhead');
  const portrait = el('div', 'reviewface');
  if (face) portrait.append(face);
  who.append(portrait);

  const box = el('input', 'namebox small');
  box.type = 'text';
  box.value = flow.sumName ?? '';
  box.oninput = () => {
    const next = box.value;
    while (flow.sumName.length) flow.input('backspace');
    for (const ch of next) flow.input(`char:${ch}`);
    box.value = flow.sumName;
  };
  const idcol = el('div', 'reviewid');
  idcol.append(box);
  idcol.append(el('div', 'reviewsub',
    `${PROVINCE_NAMES[flow.race.key] ?? ''} \u00b7 ${raceDisplayName(flow.race.key)} \u00b7 ${flow.customCareer?.name || flow.classRowName(flow.classIndex)}`));
  who.append(idcol);
  list.append(who);

  const grid = el('div', 'reviewgrid');
  const cols = [el('div', 'reviewcol'), el('div', 'reviewcol'), el('div', 'reviewcol')];
  cols[0].append(sectionHead('Attributes', flow.sumStatPool ?? 0, flow.statTotalFinal));
  STAT_KEYS_ORDER.forEach((key, i) => {
    const row = reviewRow(attrName(key), flow.stats?.[key] ?? 0, (dir) => {
      flow.applyHit({ setStatCursor: i });
      flow.applyHit({ statStep: dir });
      paint();
    });
    row.title = ATTRIBUTE_BLURB[key];
    cols[0].append(row);
  });

  let cursor = 0;
  flow.skillRows().forEach(([group, ids], g) => {
    const col = cols[g < 2 ? 1 : 2];
    col.append(sectionHead(group[0].toUpperCase() + group.slice(1), flow.pools?.[group] ?? 0));
    for (const id of ids) {
      const at = cursor++;
      col.append(reviewRow(SKILL_NAMES[id] ?? `Skill ${id}`, flow.skills?.[id] ?? 0, (dir) => {
        flow.applyHit({ setSkillCursor: at });
        flow.applyHit({ skillStep: dir, group });
        paint();
      }));
    }
  });
  grid.append(...cols);
  list.append(grid);
  pane.append(list);

  const detail = el('div', 'detail');
  const d = el('div', 'dcard');
  d.append(el('h3', null, t('chargen.enh.reflexes', 'Reflexes')));
  const rf = el('div', 'reflexpick');
  for (const [key, label] of REFLEX_ROWS) {
    const v = PLAYER_REFLEXES[key];
    const b = el('button', `reflexbtn${flow.sumReflexes === v ? ' on' : ''}`, label);
    b.onclick = () => { flow.applyHit({ setReflexes: v }); paint(); };
    rf.append(b);
  }
  d.append(rf);

  d.append(el('h3', null, t('chargen.enh.face', 'Face')));
  const fa = el('div', 'acts');
  for (const [dir, label] of [[-1, 'Previous'], [1, 'Next']]) {
    const b = el('button', 'act', label);
    b.onclick = () => { flow.applyHit({ faceStep: dir }); paint(); };
    fa.append(b);
  }
  d.append(fa);

  const left = (flow.sumStatPool ?? 0) + Object.values(flow.pools ?? {}).reduce((n, v) => n + v, 0);
  stagePrimary = { label: left > 0 ? `${left} left to spend` : t('chargen.enh.beginLife', 'Begin your life'), act: () => { flow.confirmSummary(); if (flow.done) onExit('done'); else paint(); } };
  stageSecondary = { label: t('chargen.enh.startOver', 'Start over'), act: () => { flow.applyHit({ restart: true }); paint(); } };
  detail.append(d);
  pane.append(detail);
  ensureFaces();
  return pane;
}

function sectionHead(label, pool, total = null) {
  const h = el('div', 'skillhead review');
  h.append(el('span', 'skillk', label));
  const note = [total == null ? null : `total ${total}`, pool > 0 ? `${pool} to spend` : null].filter(Boolean);
  h.append(el('span', 'skillpool', note.join('  \u00b7  ')));
  return h;
}

function reviewRow(label, value, step) {
  const row = el('div', 'row');
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', label));
  row.append(main);
  row.append(stepper(value, step));
  return row;
}

function pendingStage(stage) {
  const pane = el('div', 'stagebody solo');
  const e = el('div', 'empty');
  e.append(el('h3', null, `${stage?.label ?? t('chargen.enh.thisStage', 'This stage')} has nothing to show`));
  e.append(el('p', null, t('chargen.enh.stepFailed', 'This step could not load what it needed. Go back and choose again.')));
  pane.append(e);
  return pane;
}

function paint() {
  repaintKeepingScroll(host, () => paintInto());
}

let groundTimer = null;

let stagePrimary = null;
let stageSecondary = null;
let nameOk = null;

const wizardStages = () => ({
  race: raceStage, gender: genderStage,
  classMethod: classMethodStage, classQuestions: classQuestionsStage,
  class: classStage, customClass: customClassStage,
  bioMethod: bioMethodStage, biography: biographyStage, name: nameStage,
  face: faceStage, stats: statsStage, skills: skillsStage,
  reflexes: reflexStage, summary: summaryStage,
});

let tavern = null;
const TAVERN_WIZARD = true;

function paintTavern() {
  if (groundTimer) { clearInterval(groundTimer); groundTimer = null; }
  for (let i = 0; i < 8 && skipHidden(flow, tavern.mem); i++) { }
  if (flow.done) { onExit('done'); return; }
  if (!tavern.root || tavern.root.parentNode !== host) {
    host.innerHTML = '';
    tavern.root = el('div', 'tc-root');
    tavern.hall = tavernBackdrop(document, { in3d: !!tavern.scene });
    tavern.root.append(tavern.hall);
    host.append(tavern.root);
  }
  tavern.layer?.remove();
  const ctx = { doc: document, flow, mem: tavern.mem, paint, onExit: (why) => onExit(why), loadFaces, hall: tavern.scene };
  aimCamera(tavern.hall, flow, ctx);
  if (flow.state !== 'customClass') { classIo = null; classIoNote = null; }
  stageSecondary = null;
  stagePrimary = null;
  nameOk = null;
  const page = (node, cls = '') => { const w = el('div', `tc-pagewrap ${cls}`.trim()); const wiz = el('div', 'wizard tc-wiz'); const pn = el('div', 'pane'); pn.append(node); wiz.append(pn); w.append(wiz); return w; };
  const here = stageOf(flow.state);
  let stage;
  if (flow.biogRepBox?.length) stage = page(repBoxPane(), 'tc-askwrap');
  else if (flow.state === 'race') stage = tavernRace(ctx);
  else if (flow.state === 'gender') stage = tavernLook(ctx);
  else if (flow.state === 'classMethod') stage = tavernClassMethod(ctx);
  else if (flow.state === 'bioMethod') stage = tavernBioMethod(ctx);
  else if (flow.state === 'summary' && !flow.poolBox) { const sum = summaryStage(); stagePrimary = null; stage = tavernLedger(ctx, sum); }
  else {
    const draw = wizardStages()[flow.state] ?? (() => pendingStage(STAGE_RAIL[here]));
    stage = page(draw(), flow.state === 'biography' || flow.state === 'classQuestions' ? 'tc-askwrap' : '');
  }
  const bar = el('div', 'actionbar');
  const back = el('button', 'act', here <= 0 && !flow.raceConfirm ? t('chargen.enh.leave', 'Leave') : t('chargen.enh.back', 'Back'));
  back.onclick = () => {
    if (here <= 0 && !flow.raceConfirm && !flow.extraRacesOpen) { onExit('cancel'); return; }
    flow.input('back');
    paint();
  };
  bar.append(back);
  if (stageSecondary) { const b2 = el('button', 'act', stageSecondary.label); b2.onclick = stageSecondary.act; bar.append(b2); }
  if (stagePrimary) {
    const go = el('button', 'act primary', stagePrimary.label);
    go.disabled = !!stagePrimary.disabled;
    go.onclick = stagePrimary.act;
    bar.append(go);
    stagePrimary.bind?.(go);
  }
  const layer = el('div', 'tc-layer');
  const main = el('main', 'tc-main');
  main.append(stage);
  layer.append(tavernChrome(document, flow), main, bar);
  const acct = tavernAccount(ctx);
  if (acct) layer.append(acct);
  tavern.root.append(layer);
  tavern.layer = layer;
  tavern.scene?.place?.();
}

function paintInto() {
  if (tavern) { paintTavern(); return; }
  if (groundTimer) { clearInterval(groundTimer); groundTimer = null; }
  host.innerHTML = '';
  {
    const ground = document.createElement('canvas');
    ground.className = 'px-ground';
    const vw = () => globalThis.innerWidth ?? 1280;
    const vh = () => globalThis.innerHeight ?? 720;
    drawPixelGround(ground, vw(), vh(), 0);
    const still = typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      const t0 = Date.now();
      groundTimer = setInterval(() => drawPixelGround(ground, vw(), vh(), (Date.now() - t0) / 1000), 125);
    }
    const vig = el('div', 'px-vignette');
    host.append(ground, vig);
  }
  const shell = el('div', 'shell wizard');

  const side = el('aside', 'side');
  const brand = el('div', 'brand');
  brand.append(el('h1', null, t('chargen.enh.newCharacter', 'New Character')));
  brand.append(el('div', 'sub', 'Campfire: Embertales'));
  side.append(brand);

  const here = stageOf(flow.state);
  const rail = el('nav', 'rail');
  STAGE_RAIL.forEach((stage, i) => {
    const state = i === here ? ' on' : (i < here ? ' done' : ' todo');
    const b = el('button', `railbtn${state}`);
    b.append(el('span', 'rk', stage.label));
    b.disabled = i > here;
    b.tabIndex = -1;
    b.setAttribute('aria-disabled', 'true');
    if (i === here) b.setAttribute('aria-current', 'step');
    rail.append(b);
  });
  side.append(rail);

  const strip = el('div', 'stepstrip');
  const segs = el('div', 'segs');
  STAGE_RAIL.forEach((_, i) => segs.append(el('i', i <= here ? 'seg on' : 'seg')));
  strip.append(segs);
  strip.append(el('div', 'steptext',
    `${Math.max(here, 0) + 1} of ${STAGE_RAIL.length} \u00b7 ${STAGE_RAIL[here]?.label ?? ''}`));
  side.append(strip);

  const foot = el('div', 'foot');
  foot.append(document.createTextNode(`step ${Math.max(here, 0) + 1} of ${STAGE_RAIL.length}`));
  side.append(foot);

  const pane = el('main', 'pane');
  const STAGES = wizardStages();
  if (flow.state !== 'customClass') { classIo = null; classIoNote = null; }
  stageSecondary = null;
  stagePrimary = null;
  nameOk = null;
  pane.append(flow.biogRepBox?.length
    ? repBoxPane()
    : (STAGES[flow.state] ?? (() => pendingStage(STAGE_RAIL[here])))());

  const bar = el('div', 'actionbar');
  const back = el('button', 'act', here <= 0 ? t('chargen.enh.cancelBtn', 'Cancel') : t('chargen.enh.back', 'Back'));
  back.onclick = () => {
    if (here <= 0 && !flow.raceConfirm && !flow.extraRacesOpen) { onExit('cancel'); return; }
    flow.input('back');
    paint();
  };
  bar.append(back);
  if (stageSecondary) {
    const b2 = el('button', 'act', stageSecondary.label);
    b2.onclick = stageSecondary.act;
    bar.append(b2);
  }
  if (stagePrimary) {
    const go = el('button', 'act primary', stagePrimary.label);
    go.disabled = !!stagePrimary.disabled;
    go.onclick = stagePrimary.act;
    bar.append(go);
    stagePrimary.bind?.(go);
  }
  pane.append(bar);

  shell.append(side, pane);
  host.append(shell);
}

export function attachChargenText(f, textRsc) {
  if (!textRsc) return f;
  f.describeRace = (race) => (race ? textRsc.linesById(race.descriptionId) : []);
  f.describeClass = (i) => reviseClassDescription(i, textRsc.linesById(CLASS_DESCRIPTION_TEXT_ID + i));
  f.describeText = (id) => textRsc.linesById(id);
  f.buildBackstory = (backstoryId, effects, ctx) =>
    generateBackstory(textRsc, backstoryId, effects, ctx).map((r) => r.text);
  f.bonusPointsRows = () => textRsc.linesById(SUMMARY_BONUS_TEXT_ID);
  f.repBoxRows = (changed) => repBoxRowsFrom(textRsc, changed);
  return f;
}

function onKey(e) {
  const action = chargenKeyAction(e, host);
  if (!action) return;
  e.preventDefault();
  e.stopPropagation();
  // The tavern's sign-in panel stands over the page: Escape closes it, as a click outside it does.
  if (action === 'back' && tavern?.mem?.account === 'open') { tavern.mem.account = null; paint(); return; }
  // A page that draws a button as its default (the race card's accept, the tavern's "That's me") marks it, and
  // Return (or a pad's confirm) presses it, so the key runs exactly what a click runs.
  const dflt = action === 'confirm' ? host?.querySelector?.('[data-chargen-default]') : null;
  if (dflt) { /** @type {HTMLElement} */ (dflt).click(); return; }
  flow.input(action);
  if (flow.done) { onExit('done'); return; }
  if (flow.cancelled) { onExit('cancel'); return; }
  paint();
}

function releaseLock() {
  try {
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
  } catch { }
}

export function muteConstellation(f) {
  if (f) f.constellationAnim = { start: () => 0, tick: () => false, stop: () => {} };
  if (f) f.classCalm = true;
  return f;
}

export function mountEnhancedChargen(hostEl, {
  flow: f, picker = null, picture = null, palette = null,
  loadFaces: faceLoader = null, onExit: exit = () => {}, hall = null,
} = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  host = hostEl;
  flow = muteConstellation(f);
  onExit = exit;
  tavern = TAVERN_WIZARD || hall ? { mem: tavernMemory(), root: null, hall: null, layer: null, scene: hall } : null;
  hall?.onBody?.(() => paint());
  loadFaces = faceLoader;
  faces = null;
  hover = null;
  try {
    provinces = picker ? traceProvinces(picker, { picture, palette }) : [];
  } catch (e) {
    console.warn('[chargen] TAMRIEL2 would not trace; the map falls back to a list', e);
    provinces = [];
  }
  keyHandler = onKey;
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  lockHandler = releaseLock;
  releaseLock();
  document.addEventListener('pointerlockchange', lockHandler);
  paint();
  globalThis.__chargen = () => JSON.stringify({
    state: flow.state, race: flow.race.key, gender: flow.gender,
    stage: stageOf(flow.state), provinces: provinces.length,
    confirming: !!flow.raceConfirm,
  });
  return {
    repaint: paint,
    unmount() {
      if (groundTimer) { clearInterval(groundTimer); groundTimer = null; }
      if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
      if (lockHandler) document.removeEventListener('pointerlockchange', lockHandler);
      keyHandler = null;
      lockHandler = null;
      hostEl.innerHTML = '';
      tavern = null;
      delete globalThis.__chargen;
    },
  };
}
