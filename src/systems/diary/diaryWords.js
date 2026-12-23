// @ts-check
// The adventure diary's words: an entry's facts (diaryLaw.js) turned into first-person lines, with a few wordings
// each, picked by the entry's seed so an entry always reads the same. Card: tools/codex/cards/adventure-diary.md.

import { t } from '../../ui/textManager.js';
import { SKILL_NAMES } from '../../characters/skills.js';
import { dateFromClassicMinutes, dayName, monthName, daySuffix } from '../../world/gameDate.js';
import { APP_ROOT } from '../../platform/appRoot.js';

/** @param {(() => string)[]} list @param {number} seed */
const pick = (list, seed) => list[Math.abs(seed | 0) % list.length]();
const upper = (/** @type {string} */ s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const tidy = (/** @type {string} */ s) => s.replace(/\s+([.,!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();

/** "a Troll", "an Elite Orc", or a proper name as it is. @param {string} name @param {boolean} [named] */
export function foeWithArticle(name, named = false) {
  if (!name) return t('diary.foe.something', 'something');
  if (named) return name;
  return /^[aeiou]/i.test(name) ? t('diary.foe.an', 'an {name}', { name }) : t('diary.foe.a', 'a {name}', { name });
}

/** The place as a sentence reads it: "Daggerfall", "Jamesmith Ruins, Tulune". @param {any} p */
export function placeName(p) {
  const n = p?.n ?? '', r = p?.r ?? '';
  if (n && r && n !== r) return t('diary.place.both', '{place}, {region}', { place: n, region: r });
  return n || r;
}

/** "in Jamesmith Ruins, Tulune", "in the wilds of Tulune", or nothing. @param {any} p */
export function whereText(p) {
  if (p?.n) return t('diary.where.in', 'in {place}', { place: placeName(p) });
  if (p?.r) return t('diary.where.wilds', 'in the wilds of {region}', { region: p.r });
  return '';
}

/** The day heading for an entry: "Fredas, 3rd of Frostfall, 3E 405". @param {number} at classic minutes */
export function dayHeading(at) {
  const d = dateFromClassicMinutes(at);
  return t('diary.day', '{day}, {date}{suffix} of {month}, 3E {year}', { day: dayName(d), date: d.day + 1, suffix: daySuffix(d.day + 1), month: monthName(d), year: d.year });
}

/** The time of day for an entry: "14:05". @param {number} at */
export function timeText(at) {
  const d = dateFromClassicMinutes(at);
  return `${String(d.hour).padStart(2, '0')}:${String(d.minute).padStart(2, '0')}`;
}

/** The day an entry falls on, as a number, to group entries by day. @param {number} at */
export const dayKey = (at) => Math.floor(at / 1440);

/** A kind's name, for the filter and the settings. @param {string} k */
export function kindLabel(k) {
  switch (k) {
    case 'fight': return t('diary.kind.fight', 'Fights');
    case 'first': return t('diary.kind.first', 'First kills');
    case 'death': return t('diary.kind.death', 'Deaths');
    case 'quest': return t('diary.kind.quest', 'Quests');
    case 'growth': return t('diary.kind.growth', 'Growth');
    case 'travel': return t('diary.kind.travel', 'Travels');
    case 'people': return t('diary.kind.people', 'People');
    default: return k;
  }
}

/** What a kind writes about, for the settings. @param {string} k */
export function kindHint(k) {
  switch (k) {
    case 'fight': return t('diary.hint.fight', 'Bosses, elite foes, foes far above your level, and fights you barely survived.');
    case 'first': return t('diary.hint.first', 'The first time you kill each kind of creature or foe.');
    case 'death': return t('diary.hint.death', 'Each time you die, and what killed you.');
    case 'quest': return t('diary.hint.quest', 'Quests you finish or fail.');
    case 'growth': return t('diary.hint.growth', 'New levels, Renown, and skills reaching 25, 50, 75, 100 and beyond.');
    case 'travel': return t('diary.hint.travel', 'Towns you visit and dungeons you find for the first time.');
    case 'people': return t('diary.hint.people', 'Players who join your party, new friends, duels and trades.');
    default: return '';
  }
}

/** @param {any} e */
function fightText(e) {
  const v = { foe: foeWithArticle(e.foe, e.named), where: whereText(e.p) };
  const vu = { ...v, foe: upper(v.foe) };
  const s = e.s | 0;
  /** @type {string[]} */
  const out = [];
  if (e.why === 'boss') {
    out.push(pick([
      () => t('diary.fight.boss.1', 'I brought down {foe} {where}.', v),
      () => t('diary.fight.boss.2', '{foe} fell to me {where}.', vu),
      () => t('diary.fight.boss.3', 'I faced {foe} {where} and lived to write about it.', v),
    ], s));
  } else if (e.why === 'close') {
    out.push(pick([
      () => t('diary.fight.close.1', 'I barely survived a fight with {foe} {where}.', v),
      () => t('diary.fight.close.2', '{foe} nearly killed me {where}, but I won.', vu),
      () => t('diary.fight.close.3', 'I had almost nothing left when I beat {foe} {where}.', v),
    ], s));
  } else if (e.why === 'stronger') {
    out.push(pick([
      () => t('diary.fight.stronger.1', 'I beat {foe} {where}, and it was far stronger than me.', v),
      () => t('diary.fight.stronger.2', 'I took on {foe} {where}, well above my strength, and won.', v),
      () => t('diary.fight.stronger.3', '{foe} should have been too much for me {where}. It was not.', vu),
    ], s));
  } else {
    out.push(pick([
      () => t('diary.fight.elite.1', 'I killed {foe} {where}.', v),
      () => t('diary.fight.elite.2', 'I put down {foe} {where}.', v),
      () => t('diary.fight.elite.3', '{foe} fell to me {where}.', vu),
    ], s));
  }
  if (e.why === 'close' && Number.isFinite(e.hp)) {
    out.push(e.hp <= 1 ? t('diary.fight.hp.one', 'I had a single point of health left.')
      : t('diary.fight.hp', 'I had {hp} health left.', { hp: e.hp }));
  }
  const w = { weapon: e.wpn ?? '' };
  const s2 = s >> 3;
  if (e.by === 'fists') {
    out.push(pick([() => t('diary.fight.by.fists.1', 'I finished it with my bare fists.'), () => t('diary.fight.by.fists.2', 'My fists landed the last blow.')], s2));
  } else if (e.by === 'spell') {
    out.push(pick([() => t('diary.fight.by.spell.1', 'A spell finished it.'), () => t('diary.fight.by.spell.2', 'I finished it with a spell.')], s2));
  } else if (e.by === 'arrow') {
    out.push(e.wpn ? t('diary.fight.by.arrow', 'An arrow from my {weapon} finished it.', w) : t('diary.fight.by.arrowBare', 'An arrow finished it.'));
  } else if (e.by === 'weapon' && e.wpn) {
    out.push(pick([() => t('diary.fight.by.weapon.1', 'My {weapon} landed the last blow.', w), () => t('diary.fight.by.weapon.2', 'I finished it with my {weapon}.', w)], s2));
  }
  if (e.more > 0) out.push(t('diary.fight.more', 'Later I beat {n, plural, one {one more tough foe} other {# more tough foes}} there.', { n: e.more }));
  return out.join(' ');
}

/** @param {any} e */
function deathText(e) {
  const v = { foe: foeWithArticle(e.foe, e.named), where: whereText(e.p) };
  const vu = { ...v, foe: upper(v.foe) };
  if (!e.foe) {
    return pick([() => t('diary.death.bare.1', 'I died {where}.', v), () => t('diary.death.bare.2', 'My luck ran out {where}.', v)], e.s);
  }
  return pick([
    () => t('diary.death.1', '{foe} killed me {where}.', vu),
    () => t('diary.death.2', 'I died {where}. {foe} struck the last blow.', vu),
    () => t('diary.death.3', 'I fell to {foe} {where}.', v),
  ], e.s);
}

/** @param {any} e */
function questText(e) {
  const v = { quest: e.quest ?? t('diary.quest.unnamed', 'a quest'), where: whereText(e.p) };
  if (e.ok) {
    return pick([
      () => t('diary.quest.done.1', 'I finished "{quest}" {where}.', v),
      () => t('diary.quest.done.2', 'I saw "{quest}" through to the end.', v),
      () => t('diary.quest.done.3', '"{quest}" is done.', v),
    ], e.s);
  }
  return pick([
    () => t('diary.quest.ended.1', '"{quest}" ended, and not the way I hoped.', v),
    () => t('diary.quest.ended.2', 'I failed "{quest}".', v),
  ], e.s);
}

/** @param {any} e */
function growthText(e) {
  if (e.ev === 'level') {
    return pick([
      () => t('diary.growth.level.1', 'I reached level {n}.', { n: e.n }),
      () => t('diary.growth.level.2', 'Level {n}. I can feel the difference.', { n: e.n }),
      () => t('diary.growth.level.3', 'I grew stronger today: level {n}.', { n: e.n }),
    ], e.s);
  }
  if (e.ev === 'renown') {
    return pick([
      () => t('diary.growth.renown.1', 'My Renown rose to {n}.', { n: e.n }),
      () => t('diary.growth.renown.2', 'People across the Bay know my name a little better: Renown {n}.', { n: e.n }),
    ], e.s);
  }
  const skill = SKILL_NAMES[e.skill] ?? t('diary.growth.aSkill', 'a skill');
  if (e.title) return t('diary.growth.title', 'My {skill} reached {n}. They can call me a {title} of it now.', { skill, n: e.n, title: e.title });
  return pick([
    () => t('diary.growth.skill.1', 'My {skill} reached {n}.', { skill, n: e.n }),
    () => t('diary.growth.skill.2', 'All that practice paid off: my {skill} reached {n}.', { skill, n: e.n }),
  ], e.s);
}

/** @param {any} e */
function travelText(e) {
  const v = { place: placeName(e.p) || t('diary.travel.somewhere', 'a new place') };
  if (e.ev === 'start') {
    return pick([() => t('diary.travel.start.1', 'My road began in {place}.', v), () => t('diary.travel.start.2', 'This is where it starts: {place}.', v)], e.s);
  }
  if (e.ev === 'found') {
    const w = { name: e.p?.n || v.place, region: e.p?.r || '' };
    if (!w.region || w.region === w.name) return t('diary.travel.found.1', 'I found {place}.', v);
    return pick([() => t('diary.travel.found.1', 'I found {place}.', v), () => t('diary.travel.found.2', 'On the road through {region} I came across {name}.', w)], e.s);
  }
  return pick([
    () => t('diary.travel.town.1', 'I came to {place} for the first time.', v),
    () => t('diary.travel.town.2', 'I set foot in {place} for the first time.', v),
  ], e.s);
}

/** @param {any} e */
function peopleText(e) {
  const v = { who: e.who ?? t('diary.people.someone', 'someone'), where: whereText(e.p) };
  switch (e.ev) {
    case 'party': return pick([() => t('diary.people.party.1', '{who} joined my party {where}.', v), () => t('diary.people.party.2', 'I teamed up with {who} {where}.', v)], e.s);
    case 'friend': return pick([() => t('diary.people.friend.1', '{who} and I became friends.', v), () => t('diary.people.friend.2', '{who} is my friend now.', v)], e.s);
    case 'duel':
      if (e.won) return pick([() => t('diary.people.duelWon.1', 'I beat {who} in a duel {where}.', v), () => t('diary.people.duelWon.2', 'I won a duel against {who} {where}.', v)], e.s);
      return pick([() => t('diary.people.duelLost.1', '{who} beat me in a duel {where}.', v), () => t('diary.people.duelLost.2', 'I lost a duel to {who} {where}.', v)], e.s);
    case 'draw': return t('diary.people.duelDraw', 'My duel with {who} ended without a winner.', v);
    case 'trade': return pick([() => t('diary.people.trade.1', 'I traded with {who} {where}.', v), () => t('diary.people.trade.2', 'I did some trading with {who} {where}.', v)], e.s);
    default: return t('diary.people.met', 'I spent time with {who}.', v);
  }
}

/** @param {any} e */
function firstText(e) {
  const v = { kind: e.foe ?? t('diary.first.unknown', 'creature'), where: whereText(e.p) };
  return pick([
    () => t('diary.first.1', 'I killed my first {kind} {where}.', v),
    () => t('diary.first.2', 'I faced my first {kind} {where}. It did not survive.', v),
  ], e.s);
}

/** The ink picture beside an entry (public/art/bunnyfall-diary), by what the entry tells. @param {any} e */
export function entryArt(e) {
  switch (e?.k) {
    case 'fight': return e.why === 'close' ? 'close' : 'kill';
    case 'first': return 'kill';
    case 'death': return 'death';
    case 'quest': return e.ok ? 'quest-done' : 'quest-taken';
    case 'growth': return e.ev === 'level' ? 'level' : e.ev === 'renown' ? 'renown' : e.title ? 'title' : 'skill';
    case 'travel': return e.ev === 'found' ? 'dungeon' : e.ev === 'start' ? 'road' : 'town';
    case 'people': return e.ev === 'party' ? 'party' : e.ev === 'friend' ? 'friend' : e.ev === 'trade' ? 'trade' : 'duel';
    default: return null;
  }
}

/** The picture's address. @param {string} name */
export const entryArtUrl = (name, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(`art/bunnyfall-diary/${name}.png`, root).href;

/** The words of an entry. @param {any} e */
export function entryText(e) {
  switch (e?.k) {
    case 'fight': return tidy(fightText(e));
    case 'first': return tidy(firstText(e));
    case 'death': return tidy(deathText(e));
    case 'quest': return tidy(questText(e));
    case 'growth': return tidy(growthText(e));
    case 'travel': return tidy(travelText(e));
    case 'people': return tidy(peopleText(e));
    default: return '';
  }
}

/** A whole diary as plain text, newest day last, for copying out. @param {any[]} entries oldest first */
export function diaryPlainText(entries) {
  const lines = [];
  let day = null;
  for (const e of entries) {
    const k = dayKey(e.at);
    if (k !== day) { if (lines.length) lines.push(''); lines.push(dayHeading(e.at)); day = k; }
    lines.push(`${timeText(e.at)}  ${entryText(e)}`);
  }
  return lines.join('\n');
}
