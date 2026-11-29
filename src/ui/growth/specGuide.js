// @ts-check
import { PATHS, pathOf, pathChoices, pathPossible, pathSchoolsText, choosePath, pathChoiceRows, isSignatureSpell, SPEC_RESET_GOLD } from '../../characters/arcanePaths.js';
import { MARTIAL_PATHS, MARTIAL_SKILLS, MARTIAL_FAMILY, martialPathOf, martialChoices, martialPossible, martialSkillsText, chooseMartialPath, martialChoiceRows, signatureById } from '../../characters/martialPaths.js';
import { MAGIC_SKILLS, SKILL_NAMES } from '../../characters/skills.js';
import { masterSkillsActive, masterSkillsSwitchable, isMasteredSkill, careerGroupOf, masterySlots, masterableCount, masterCappedSkill } from '../../characters/masterSkills.js';
import { signatureSpell } from '../../magic/signatureSpells.js';
import { specResetRefusal, resetSpec, resetField } from '../../characters/specReset.js';
import { SKILL_SWAP_GOLD, swapOutChoices, swapInChoices, skillSwapRefusal, swapGroupOf, swapSkill, swappedCareer, swapOpens, swapShortfall } from '../../characters/skillSwap.js';
import { alreadyMasteredASkill } from '../../characters/advancement.js';
import { usesVirtueLeveling } from '../../characters/oblivionLeveling.js';
import { computeEntityMods } from '../../characters/entityMods.js';
import { sigilDueling } from '../../items/sigil.js';
import { lootRarityOn } from '../../items/lootRarity.js';
import { effectWords, spellFrame } from '../enhancedSpellbook.js';
import { t } from '../textManager.js';

export const SPEC_FAMILIES = Object.freeze(['arcane', 'martial']);
export const SPEC_STATES = Object.freeze(['chosen', 'open', 'ready', 'reach', 'closed', 'slots', 'never']);

export function skillStand(entity, id) {
  const value = Math.max(0, Math.round(masterCappedSkill(entity, entity?.skills?.[id] ?? 0, id)));
  const group = careerGroupOf(entity, id);
  const mastered = isMasteredSkill(entity, id);
  const state = mastered ? 'mastered' : !group ? 'misc' : masterySlots(entity, group).left <= 0 ? 'full' : value >= 100 ? 'ready' : 'climb';
  return { id, name: SKILL_NAMES[id], value, group, mastered, state };
}

export function skillStandText(s) {
  switch (s.state) {
    case 'mastered': return t('growth.spec.skill.mastered', '{skill}: mastered ({value})', { skill: s.name, value: s.value });
    case 'ready': return t('growth.spec.skill.ready', '{skill}: {value}, ready to master in Master Skills', { skill: s.name, value: s.value });
    case 'climb': return t('growth.spec.skill.climb', '{skill}: {value} of 100, then master it', { skill: s.name, value: s.value });
    case 'full': return t('growth.spec.skill.full', '{skill}: no {group} mastery slots left', { skill: s.name, group: groupWord(s.group) });
    default: return t('growth.spec.skill.misc', '{skill}: not one of your class skills, so it can\'t be mastered', { skill: s.name });
  }
}
const groupWord = (g) => (g === 'primary' ? t('growth.spec.group.primary', 'primary') : g === 'major' ? t('growth.spec.group.major', 'major') : t('growth.spec.group.minor', 'minor'));

export function spellLines(pathId) {
  const sp = signatureSpell(pathId);
  if (!sp) return [];
  const fr = spellFrame(sp);
  const out = [];
  const head = [fr.target, fr.element].filter(Boolean).join(' · ');
  if (head) out.push(head);
  for (const e of sp.effects ?? []) {
    if (!e || e.type < 0) continue;
    const w = effectWords(e);
    if (!w) continue;
    const name = [w.group, w.subgroup].filter(Boolean).join(' ');
    out.push(w.parts.length ? `${name}. ${w.parts.join('. ')}.` : `${name}.`);
  }
  return out;
}

const weaponWord = (family, skill) => (({
  longBlade: () => t('growth.spec.weapon.longBlade', 'Long blade'), shortBlade: () => t('growth.spec.weapon.shortBlade', 'Short blade'),
  axe: () => t('growth.spec.weapon.axe', 'Axe'), blunt: () => t('growth.spec.weapon.blunt', 'Blunt weapon'),
  archery: () => t('growth.spec.weapon.archery', 'Bow'), handToHand: () => t('growth.spec.weapon.handToHand', 'Bare hands'),
})[family]?.() ?? SKILL_NAMES[skill]);

export function techniqueLines(path) {
  const out = [];
  for (const [family, formId] of Object.entries(path.forms ?? {})) {
    const f = signatureById(formId);
    if (!f) continue;
    const skill = Number(Object.keys(MARTIAL_FAMILY).find((k) => MARTIAL_FAMILY[k] === family));
    out.push(t('growth.spec.form', '{weapon}: {seconds}-second cooldown, {fatigue} fatigue.', { weapon: weaponWord(family, skill), seconds: f.cooldown, fatigue: f.fatigue }));
  }
  return out;
}

const FAMILY_LAW = Object.freeze({
  arcane: {
    skills: MAGIC_SKILLS, paths: () => PATHS, held: pathOf, choices: pathChoices, possible: pathPossible,
    pair: (p) => p.schools, pairText: pathSchoolsText, ask: (e, id) => pathChoiceRows(e, id), choose: choosePath,
    signature: (p) => ({ kind: 'spell', name: p.spell.name, text: p.rider, lines: spellLines(p.id) }),
  },
  martial: {
    skills: MARTIAL_SKILLS, paths: () => MARTIAL_PATHS, held: martialPathOf, choices: martialChoices, possible: martialPossible,
    pair: (p) => p.skills, pairText: martialSkillsText, ask: (e, id) => martialChoiceRows(e, id), choose: chooseMartialPath,
    signature: (p) => ({ kind: 'technique', name: p.technique.name, text: `${p.technique.text} ${p.rider}`, lines: techniqueLines(p) }),
  },
});

const owed = (p) => p.pair.reduce((n, s) => n + (s.mastered ? 0 : Math.max(0, 100 - s.value)), 0);

function chooseNow(entity, law, id) {
  const r = law.choose(entity, id);
  if (r.ok) computeEntityMods(entity);
  return r;
}

function pathState(entity, law, p, held, open, on) {
  if (held?.id === p.id) return 'chosen';
  if (held) { const free = pathState(entity, law, p, null, [], on); return free === 'never' || free === 'slots' ? free : 'closed'; }
  if (open.some((o) => o.id === p.id)) return 'open';
  const st = law.pair(p).map((id) => skillStand(entity, id).state);
  if (st.includes('misc')) return 'never';
  if (st.includes('full') || masterableCount(entity, law.pair(p)) < 2) return 'slots';
  return on && st.every((s) => s === 'mastered' || s === 'ready') ? 'ready' : 'reach';
}

function pathAsleep(entity, id, on) {
  if (!on) return 'off';
  if (entity?._mentor) return 'mentor';
  if (sigilDueling()) return 'duel';
  if (id === 'martial' && entity?.isInBeastForm) return 'beast';
  return null;
}

function afterReset(entity, id, law, held, on) {
  const bare = Object.create(entity);
  bare[resetField(id)] = null;
  const open = law.choices(bare);
  const states = law.paths().map((p) => [p, pathState(bare, law, p, null, open, on)]);
  const reach = (st) => st === 'ready' || st === 'reach';
  return {
    open: open.map((p) => p.name),
    later: states.some(([, st]) => reach(st)),
    others: states.some(([p, st]) => p.id !== held.id && (st === 'open' || reach(st))),
  };
}

function resetModel(entity, id, law, held, on) {
  const after = afterReset(entity, id, law, held, on);
  const refusal = (after.others ? null
    : t('growth.spec.reset.only', 'You can\'t unlock any other {family} path, so resetting would only let you choose {name} again.', { family: famWord(id), name: held.name }))
    ?? specResetRefusal(entity, id);
  const rows = () => [
    t('growth.spec.reset.ask', 'Reset {name} for {gold, number} gold?', { name: held.name, gold: SPEC_RESET_GOLD }),
    '',
    id !== 'arcane' ? t('growth.spec.reset.loseTechnique', 'You lose its passive and its signature technique.')
      : (entity?.spells ?? []).some((sp) => isSignatureSpell(sp) && sp.path === held.id) ? t('growth.spec.reset.loseSpell', 'You lose its passive. Its signature spell stays in your spellbook as an ordinary spell.')
        : t('growth.spec.reset.loseUnbought', 'You lose its passive, and you can no longer buy its signature spell.'),
    t('growth.spec.reset.keep', 'Your mastered skills stay mastered.'),
    '',
    ...(!on ? [t('growth.spec.reset.off', 'Master Skills is off. Turn it on to choose a specialization again.')]
      : [t('growth.spec.reset.then', 'Available after the reset: {names}.', { names: after.open.join(', ') }),
        ...(after.later ? [t('growth.spec.reset.later', 'More paths unlock as you master more skills.')] : [])]),
  ];
  return { refusal, rows, go: () => resetSpec(entity, id) };
}

export function specGuideModel(entity) {
  const on = masterSkillsActive(entity);
  const families = SPEC_FAMILIES.map((id) => {
    const law = FAMILY_LAW[id];
    const held = law.held(entity);
    const open = law.choices(entity);
    const paths = law.paths().map((p, order) => ({
      id: p.id, order, name: p.name, pairText: law.pairText(p),
      pair: law.pair(p).map((s) => skillStand(entity, s)),
      state: pathState(entity, law, p, held, open, on),
      passive: p.passive,
      signature: law.signature(p),
    })).sort((a, b) => SPEC_STATES.indexOf(a.state) - SPEC_STATES.indexOf(b.state) || owed(a) - owed(b) || a.order - b.order);
    return {
      id, held: held ? { id: held.id, name: held.name } : null, asleep: held ? pathAsleep(entity, id, on) : null,
      possible: law.possible(entity), classPossible: law.possible({ career: entity?.career }),
      skills: law.skills.map((s) => skillStand(entity, s)), open: open.length,
      paths: paths.map((p) => ({ ...p, ask: () => law.ask(entity, p.id), choose: () => chooseNow(entity, law, p.id) })),
      reset: held ? resetModel(entity, id, law, held, on) : null,
      swapOpens: false,
    };
  });
  const swap = entity?.career ? {
    out: swapOutChoices(entity), in: swapInChoices(entity),
    refusal: (out, inn) => skillSwapRefusal(entity, out, inn), group: (out) => swapGroupOf(entity, out), go: (out, inn) => swapSkill(entity, out, inn),
    slotsLeft: (out) => masterySlots(entity, swapGroupOf(entity, out)).left,
    lockTurn: (out, inn) => {
      if (masterSkillsActive(entity)) return null;
      const before = alreadyMasteredASkill(entity), after = alreadyMasteredASkill({ ...entity, career: swappedCareer(entity, out, inn) });
      return before === after ? null : after ? 'on' : 'off';
    },
    shortfall: (out, inn) => (usesVirtueLeveling(entity) ? 0 : swapShortfall(entity, out, inn)),
  } : null;
  for (const f of families) {
    const law = FAMILY_LAW[f.id];
    f.swapOpens = !!swap && !f.possible && swap.out.some((out) => law.skills.some((inn) => swap.in.includes(inn) && swapOpens(entity, out, inn, law.possible)));
  }
  return { masterOn: on, switchable: masterSkillsSwitchable(entity), families, swap };
}

export function stateTag(state) {
  return ({
    chosen: t('growth.spec.state.chosen', 'Chosen'),
    open: t('growth.spec.state.open', 'Available'),
    ready: t('growth.spec.state.ready', 'Needs mastering'),
    reach: t('growth.spec.state.reach', 'Not yet'),
    closed: t('growth.spec.state.closed', 'Closed'),
    slots: t('growth.spec.state.slots', 'No slots left'),
    never: t('growth.spec.state.never', 'Not for your class'),
  })[state] ?? '';
}

export function stateLine(fam, p, on) {
  const need = p.pair.filter((s) => !s.mastered);
  const climb = need.filter((s) => s.state === 'climb');
  switch (p.state) {
    case 'chosen': return chosenLine(fam.asleep);
    case 'open': return t('growth.spec.why.open', 'Both skills are mastered. You can choose it now.');
    case 'ready': return need.length === 1 ? t('growth.spec.why.readyOne', 'Master {skill} on the Master Skills page to unlock this path.', { skill: need[0].name })
      : t('growth.spec.why.ready', 'Both skills are at 100. Master them on the Master Skills page to unlock this path.');
    case 'reach':
      if (!on && !climb.length) return t('growth.spec.why.off', 'Turn Master Skills on to unlock this path.');
      if (climb.length < need.length) return t('growth.spec.why.reachThen', 'Raise {skill} to 100, then master both skills to unlock this path.', { skill: climb[0].name });
      return need.length === 1 ? t('growth.spec.why.reachOne', 'Raise {skill} to 100 and master it to unlock this path.', { skill: need[0].name })
        : t('growth.spec.why.reach', 'Raise both skills to 100 and master them to unlock this path.');
    case 'closed': return t('growth.spec.why.closed', 'You already chose {name}. You can only have one path of each kind, so reset {name} to choose another.', { name: fam.held?.name ?? '' });
    case 'slots': return t('growth.spec.why.slots', 'You don\'t have enough mastery slots left to master both of these skills.');
    default: return t('growth.spec.why.never', 'Your class can\'t master both of these skills.');
  }
}
function chosenLine(asleep) {
  switch (asleep) {
    case 'off': return t('growth.spec.why.chosenOff', 'Your specialization. Its powers are off while Master Skills is off.');
    case 'mentor': return t('growth.spec.why.chosenMentor', 'Your specialization. Its powers are off while you mentor a lower-level party.');
    case 'duel': return t('growth.spec.why.chosenDuel', 'Your specialization. Its powers are off during a duel.');
    case 'beast': return t('growth.spec.why.chosenBeast', 'Your specialization. Its powers are off in beast form.');
    default: return t('growth.spec.why.chosen', 'Your specialization.');
  }
}

let _fam = /** @type {string|null} */ (null);
let _open = /** @type {string|null} */ (null);
let _all = false;
let _note = /** @type {string|null} */ (null);
let _noteFresh = false;
let _swapOut = /** @type {number|null} */ (null);
let _swapIn = /** @type {number|null} */ (null);
export function resetSpecGuide(fam = null) { _fam = fam === 'arcane' || fam === 'martial' ? fam : null; _open = null; _all = false; _note = null; _noteFresh = false; _swapOut = null; _swapIn = null; }

export function drawSpecGuide(detail, rerender, { el, divider, skillMeter = null, askCard, entity, openMaster = null }) {
  const m = specGuideModel(entity);
  detail.append(divider(t('growth.spec.title', 'Specializations')));
  detail.append(el('p', 'gr-lead', t('growth.spec.lead', 'Master two schools of magic or two weapon skills to unlock a specialization: a passive bonus plus a signature spell or technique. You can have one arcane and one martial specialization. Resetting one costs {gold, number} gold.', { gold: SPEC_RESET_GOLD })));
  if (!m.masterOn) {
    const off = el('div', 'gr-warn');
    off.append(el('span', null, m.switchable ? t('growth.spec.masterOff', 'Master Skills is turned off, so no specialization can be unlocked. Turn it on in Master Skills.') : t('growth.spec.masterOffLocked', 'Master Skills is off.')));
    detail.append(off);
  }
  if (_note) {
    const note = el('div', 'px-master-note', _note);
    note.setAttribute('role', 'status');
    detail.append(note);
    if (_noteFresh) {
      _noteFresh = false;
      note.tabIndex = -1;
      Promise.resolve().then(() => { if (!note.isConnected) return; note.scrollIntoView?.({ block: 'nearest' }); note.focus?.({ preventScroll: true }); });
    }
  }
  if (!_fam) _fam = firstFamily(m);
  const sw = el('div', 'gr-switch');
  sw.setAttribute('role', 'tablist');
  for (const f of m.families) {
    const b = el('button', `gr-fam${f.id === _fam ? ' on' : ''}`);
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', f.id === _fam ? 'true' : 'false');
    b.append(document.createTextNode(f.id === 'arcane' ? t('growth.spec.arcane', 'Arcane') : t('growth.spec.martial', 'Martial')));
    if (f.open) b.append(el('span', 'gr-count', String(f.open)));
    b.onclick = () => { _fam = f.id; _open = null; rerender(); };
    sw.append(b);
  }
  detail.append(sw);
  const fam = m.families.find((f) => f.id === _fam) ?? m.families[0];
  const head = el('section', 'px-mgroup gr-head');
  head.append(el('div', 'gr-headline', familyLine(fam)));
  if (fam.swapOpens) head.append(el('p', 'gr-fine', fam.id === 'arcane' ? t('growth.swap.hintArcane', 'You can swap one of your class skills for a school of magic below.') : t('growth.swap.hintMartial', 'You can swap one of your class skills for a weapon skill below.')));
  const grid = el('div', 'gr-skills');
  for (const s of fam.skills) {
    const cell = el('div', 'gr-skill');
    cell.classList.add(`is-${s.state}`);
    const top = el('div', 'gr-skilltop');
    top.append(el('span', 'k', `${s.mastered ? '◆ ' : ''}${s.name}`), el('span', 'v', String(s.value)));
    cell.append(top);
    if (typeof skillMeter === 'function') cell.append(skillMeter(s.value, s.mastered));
    cell.append(el('span', 'gr-skillstate', skillWord(s)));
    grid.append(cell);
  }
  head.append(grid);
  if (typeof openMaster === 'function') {
    const acts = el('div', 'gr-acts');
    const b = el('button', 'act', t('growth.spec.toMaster', 'Master Skills'));
    b.onclick = () => openMaster();
    acts.append(b);
    head.append(acts);
  }
  detail.append(head);
  const reachable = fam.paths.filter((p) => p.state !== 'never' && p.state !== 'slots');
  const shown = _all ? fam.paths : reachable;
  const list = el('div', 'gr-paths');
  for (const p of shown) {
    const open = _open === p.id;
    const row = el('section', 'px-mgroup gr-path');
    row.classList.add(`is-${p.state}`);
    if (open) row.classList.add('is-open');
    const bar = el('button', 'gr-pathbar');
    bar.setAttribute('aria-expanded', open ? 'true' : 'false');
    const tag = el('span', 'px-mtag gr-tag', stateTag(p.state));
    tag.classList.add(`is-${p.state}`);
    if (p.state === 'chosen') tag.classList.add('gold');
    bar.append(el('span', 'gr-pathname', `${p.state === 'chosen' ? '◆ ' : ''}${p.name}`), el('span', 'gr-pathpair', p.pairText), tag);
    bar.onclick = () => { _open = open ? null : p.id; rerender(); };
    row.append(bar);
    if (open) row.append(pathDetail(el, fam, p, rerender, askCard, m.masterOn));
    list.append(row);
  }
  detail.append(list);
  if (reachable.length < fam.paths.length) {
    const more = el('button', 'act gr-more', _all ? t('growth.spec.showReach', 'Show only paths you can unlock') : t('growth.spec.showAll', 'Show all 15 paths'));
    more.onclick = () => { _all = !_all; rerender(); };
    detail.append(more);
  }
  if (m.swap?.out.length && m.swap.in.length) drawSkillSwap(detail, rerender, { el, divider, askCard }, m.swap);
}

function drawSkillSwap(detail, rerender, { el, divider, askCard }, sw) {
  if (!sw.out.includes(_swapOut)) _swapOut = sw.out[0];
  if (!sw.in.includes(_swapIn)) _swapIn = sw.in[0];
  detail.append(divider(t('growth.swap.title', 'Change a class skill')));
  detail.append(el('p', 'gr-lead', t('growth.swap.lead', 'Swap an unmastered class skill for a skill outside your class in the same group for {gold, number} gold. Your level and skill values do not change.', { gold: SKILL_SWAP_GOLD })));
  const box = el('section', 'px-mgroup gr-swap');
  const pick = (label, ids, value, onPick) => {
    const s = el('select', 'act');
    s.setAttribute('aria-label', label);
    for (const id of ids) { const o = el('option', null, SKILL_NAMES[id] ?? String(id)); o.value = String(id); if (id === value) o.selected = true; s.append(o); }
    s.onchange = () => { onPick(Number(s.value)); rerender(); };
    return s;
  };
  box.append(el('div', 'gr-skilltop', t('growth.swap.out', 'Give up')), pick(t('growth.swap.out', 'Give up'), sw.out, _swapOut, (v) => { _swapOut = v; }));
  box.append(el('div', 'gr-skilltop', t('growth.swap.in', 'Take instead')), pick(t('growth.swap.in', 'Take instead'), sw.in, _swapIn, (v) => { _swapIn = v; }));
  const out = _swapOut, inn = _swapIn, refusal = sw.refusal(out, inn);
  const words = { out: SKILL_NAMES[out], inn: SKILL_NAMES[inn], gold: SKILL_SWAP_GOLD, group: groupWord(sw.group(out)) };
  const lock = sw.lockTurn(out, inn), short = Math.ceil(sw.shortfall(out, inn));
  const warns = [
    ...(short > 0 ? [t('growth.swap.ground', 'Your level stays the same. Your class skills won\'t count toward your next level until they make up {n, plural, one {# point} other {# points}}.', { n: short })] : []),
    ...(sw.slotsLeft(out) === 0 ? [t('growth.swap.noSlots', 'You have no {group} mastery slots left, so {inn} cannot be mastered.', words)] : []),
    ...(lock === 'on' ? [t('growth.swap.lockOn', 'With Master Skills off, having {inn} at 100 as a primary skill caps your other skills at 95.', words)]
      : lock === 'off' ? [t('growth.swap.lockOff', 'With Master Skills off, your other skills are no longer capped at 95 once {out} leaves your primary skills.', words)] : []),
  ];
  for (const w of warns) box.append(el('p', 'gr-fine gr-swap-warn', w));
  const acts = el('div', 'gr-acts');
  const b = el('button', 'act', t('growth.swap.btn', 'Swap · {gold, number} gold', words).replace(/ ·/g, '\u00a0·'));
  b.disabled = !!refusal;
  b.onclick = () => {
    if (refusal) return;
    askCard([
      t('growth.swap.ask', 'Replace {out} with {inn} for {gold, number} gold?', words),
      t('growth.swap.askGroup', '{inn} becomes one of your {group} skills. {out} becomes a miscellaneous skill: it keeps its value but can no longer be mastered.', words),
      ...warns,
    ], () => { _note = sw.go(out, inn).text; _noteFresh = true; rerender(); });
  };
  acts.append(b);
  box.append(acts);
  if (refusal) {
    const why = el('p', 'gr-fine gr-reset-why', refusal);
    why.id = 'gr-swap-why';
    b.setAttribute('aria-describedby', why.id);
    box.append(why);
  }
  detail.append(box);
}

export function firstFamily(m) {
  return m.families.find((f) => f.open)?.id ?? m.families.find((f) => f.held)?.id ?? m.families.find((f) => f.possible)?.id ?? 'arcane';
}

export function familyLine(fam) {
  const arc = fam.id === 'arcane';
  if (fam.held) return t('growth.spec.heldLine', 'Your {family} specialization: {name}.', { family: famWord(fam.id), name: fam.held.name });
  if (fam.open) return t('growth.spec.openLine', '{n, plural, one {# path is available. Choose it below.} other {# paths are available. Choose one below.}}', { n: fam.open });
  if (!fam.possible && !fam.classPossible) return arc ? t('growth.spec.arcaneNever', 'Your class can\'t master two schools of magic, so no arcane path is available.') : t('growth.spec.martialNever', 'Your class can\'t master two weapon skills, so no martial path is available.');
  if (!fam.possible) return arc ? t('growth.spec.arcaneSpent', 'You don\'t have enough mastery slots left for two schools of magic, so no arcane path is available.') : t('growth.spec.martialSpent', 'You don\'t have enough mastery slots left for two weapon skills, so no martial path is available.');
  return arc ? t('growth.spec.arcaneHow', 'Master any two schools of magic to unlock the path for that pair.') : t('growth.spec.martialHow', 'Master any two weapon skills to unlock the path for that pair.');
}

const famWord = (id) => (id === 'arcane' ? t('growth.spec.arcaneWord', 'arcane') : t('growth.spec.martialWord', 'martial'));
function skillWord(s) {
  return ({
    mastered: t('growth.spec.cell.mastered', 'Mastered'),
    ready: t('growth.spec.cell.ready', 'Ready to master'),
    climb: t('growth.spec.cell.climb', '{n} to 100', { n: 100 - s.value }),
    full: t('growth.spec.cell.full', 'No {group} slots left', { group: groupWord(s.group) }),
    misc: t('growth.spec.cell.misc', 'Cannot be mastered'),
  })[s.state] ?? '';
}

export function pathSteps(p) {
  const out = p.pair.map((s) => [s.state, skillStandText(s)]);
  if (p.state === 'slots' && !p.pair.some((s) => s.state === 'full')) {
    const [a, b] = p.pair;
    out.push(['full', t('growth.spec.skill.shared', '{a} and {b} are both {group} skills, and you can master only one more {group} skill.', { a: a.name, b: b.name, group: groupWord(a.group) })]);
  }
  return out;
}

export function useLine(kind) {
  if (kind === 'spell') return t('growth.spec.useSpell', 'Once chosen, buy it wherever spells are sold and cast it like any other spell.');
  return lootRarityOn() ? t('growth.spec.useTechniqueOwn', 'Once chosen, press your Weapon Technique key while fighting with one of its two skills. A weapon with a technique of its own uses that instead.')
    : t('growth.spec.useTechnique', 'Once chosen, press your Weapon Technique key while fighting with one of its two skills.');
}

function pathDetail(el, fam, p, rerender, askCard, on) {
  const box = el('div', 'gr-detail');
  const why = el('p', 'gr-why', stateLine(fam, p, on));
  why.classList.add(`is-${p.state}`);
  box.append(why);
  if (p.state !== 'chosen' && p.state !== 'closed') {
    box.append(el('div', 'gr-sub', t('growth.spec.opens', 'Requirements')));
    const ul = el('ul', 'gr-steps');
    for (const [state, text] of pathSteps(p)) ul.append(el('li', `is-${state}`, text));
    box.append(ul);
  }
  box.append(el('div', 'gr-sub', t('growth.spec.passive', 'Passive: {name}', { name: p.passive.name })));
  box.append(el('p', 'gr-text', p.passive.text));
  const sig = p.signature;
  box.append(el('div', 'gr-sub', sig.kind === 'spell' ? t('growth.spec.spell', 'Signature spell: {name}', { name: sig.name }) : t('growth.spec.technique', 'Signature technique: {name}', { name: sig.name })));
  box.append(el('p', 'gr-text', sig.text));
  for (const line of sig.lines) box.append(el('p', 'gr-fine', line));
  box.append(el('p', 'gr-fine gr-use', useLine(sig.kind)));
  if (p.state === 'open') {
    const acts = el('div', 'gr-acts');
    const b = el('button', 'act primary', t('growth.spec.choose', 'Choose {name}', { name: p.name }));
    b.onclick = () => askCard(p.ask(), () => { _note = p.choose().text; _noteFresh = true; _open = p.id; rerender(); });
    acts.append(b);
    box.append(acts);
  }
  if (p.state === 'chosen' && fam.reset) {
    const r = fam.reset;
    const acts = el('div', 'gr-acts');
    const b = el('button', 'act', t('growth.spec.reset.btn', 'Reset · {gold, number} gold', { gold: SPEC_RESET_GOLD }).replace(/ ·/g, '\u00a0·'));
    b.disabled = !!r.refusal;
    b.onclick = () => { if (!r.refusal) askCard(r.rows(), () => { _note = r.go().text; _noteFresh = true; _open = null; rerender(); }); };
    acts.append(b);
    box.append(acts);
    if (r.refusal) {
      const why = el('p', 'gr-fine gr-reset-why', r.refusal);
      why.id = `gr-reset-why-${fam.id}`;
      b.setAttribute('aria-describedby', why.id);
      box.append(why);
    }
  }
  return box;
}

export const SPEC_GUIDE_CSS = `
.px-sys .gr-lead { font-size: 14px; line-height: 1.45; color: #cfc7b1; margin: 4px 0 10px; }
.px-sys .gr-warn { font-size: 14px; color: #e0a54a; margin: 0 0 10px; }
.px-sys .gr-switch { display: flex; gap: 6px; margin: 0 0 10px; flex-wrap: wrap; }
.px-sys .gr-fam { font: inherit; font-size: 15px; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 14px; min-height: 36px;
  color: #cfc7b1; background: rgba(15,17,22,0.55); border: 2px solid rgba(125,116,96,0.55); cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
.px-sys .gr-fam.on { color: #f3cf86; border-color: #c9a45a; background: rgba(60,48,26,0.55); }
.px-sys .gr-count { box-sizing: border-box; min-width: 24px; height: 22px; padding: 0 6px; font-size: 16px; line-height: 20px; letter-spacing: 0; text-align: center;
  color: #0f1a12; text-shadow: none; background: #8fc7a0; border: 1px solid #0c120e; box-shadow: inset 0 1px 0 #c4e6cd, inset 0 -2px 0 #5d9370; }   /* GROWTH-BOOK: the rail's plaque, in the path's green */
:root[data-plus-dress="grimoire"] .px-sys .gr-count { color: #f3e2b8; background: #2f6a3c; border-color: #10261a; font-family: inherit;
  box-shadow: inset 0 1px 0 rgba(200,240,200,0.35), inset 0 -2px 0 #1d4527; }
.px-sys .gr-head { padding: 10px 12px; }
.px-sys .gr-headline { font-size: 15px; line-height: 1.4; color: #e9e4d9; margin-bottom: 8px; }
.px-sys .gr-skills { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px 12px; }
.px-sys .gr-skill { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.px-sys .gr-skilltop { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 14px; height: 20px; line-height: 20px; }   /* GROWTH-BOOK: one height, so a mastered skill's mark never lifts its row */
.px-sys .gr-skilltop .k { color: #e9e4d9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.px-sys .gr-skilltop .v { color: #ddd5bd; font-variant-numeric: tabular-nums; }
.px-sys .gr-skillstate { font-size: 12px; color: #9c937d; }
.px-sys .gr-skill.is-mastered .gr-skillstate { color: #f3cf86; }
.px-sys .gr-skill.is-ready .gr-skillstate { color: #8fc7a0; }
.px-sys .gr-skill.is-full .gr-skillstate, .px-sys .gr-skill.is-misc .gr-skillstate { color: #8b8578; }
.px-sys .gr-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.px-sys .gr-paths { display: flex; flex-direction: column; gap: 6px; margin: 10px 0; }
.px-sys .gr-path { padding: 0; }
.px-sys .gr-pathbar { font: inherit; width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) auto; align-items: center; gap: 10px;
  padding: 8px 12px; text-align: left; color: inherit; background: none; border: none; cursor: pointer; }
.px-sys .gr-pathname { font-size: 16px; color: #f3cf86; overflow-wrap: anywhere; }
.px-sys .gr-pathpair { font-size: 13px; color: #bdb4a0; overflow-wrap: anywhere; }
.px-sys .gr-path.is-never .gr-pathname, .px-sys .gr-path.is-slots .gr-pathname, .px-sys .gr-path.is-closed .gr-pathname { color: #9c937d; }
.px-sys .gr-tag.is-open { color: #8fc7a0; }
.px-sys .gr-tag.is-ready { color: #e0c36a; }
.px-sys .gr-tag.is-never, .px-sys .gr-tag.is-slots, .px-sys .gr-tag.is-closed { color: #8b8578; }
.px-sys .gr-detail { padding: 4px 14px 12px; border-top: 1px solid rgba(125,116,96,0.35); }
.px-sys .gr-why { font-size: 14px; line-height: 1.4; color: #e9e4d9; margin: 8px 0; }
.px-sys .gr-why.is-open { color: #8fc7a0; }
.px-sys .gr-sub { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #c9a45a; margin: 10px 0 3px; }
.px-sys .gr-text { font-size: 14px; line-height: 1.45; color: #ddd5bd; margin: 0 0 4px; }
.px-sys .gr-fine { font-size: 13px; line-height: 1.4; color: #a9a08b; margin: 0 0 3px; }
.px-sys .gr-use { margin-top: 8px; color: #bdb4a0; }
.px-sys .gr-steps { margin: 0 0 4px; padding-left: 18px; font-size: 14px; line-height: 1.45; color: #ddd5bd; }
.px-sys .gr-steps li.is-mastered { color: #f3cf86; }
.px-sys .gr-steps li.is-ready { color: #8fc7a0; }
.px-sys .gr-steps li.is-full, .px-sys .gr-steps li.is-misc { color: #9c937d; }
.px-sys .gr-more { margin: 4px 0 8px; }
.px-sys .gr-reset-why { margin-top: 6px; color: #b8a27a; }
.px-sys .gr-swap select { max-width: 100%; }   /* AUDIT SUGGESTIONS-1019 L5-3: a long skill name never pushes the pane sideways */
.px-sys .gr-swap-warn { color: #e0a54a; }
@media (max-width: 660px) {
  .px-sys .gr-pathbar { grid-template-columns: minmax(0, 1fr) auto; }
  .px-sys .gr-pathpair { grid-column: 1 / -1; grid-row: 2; }
  .px-sys .gr-skills { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;
