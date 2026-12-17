// Immune, the floating defense words, and the chat's Combat tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applySpell } from '../src/magic/effects.js';
import { EFFECT_FLAGS, ELEMENTS } from '../src/magic/spellcast.js';
import * as foeDoor from '../src/combat/core/foeDoor.js';
import { bossClockS, bossStrike, bossWardNow } from '../src/characters/bossTraits.js';
import { attuneNow, spellArmorPct, innateWardOf, attunes } from '../src/combat/balance/spellArmor.js';
import { registerCombatNotes, captureBlow, combatNotesHeard } from '../src/combat/core/combatNotes.js';
import { placeFor, hitTextMode, HIT_TEXT_MODES, showFoeWord, showFoeDamage, setFoeProjector } from '../src/ui/spellFeedbackIndicators.js';
import { setPref } from '../src/ui/uiPrefs.js';
import { defenseWordsOf } from '../src/ui/defenseWords.js';
import { combatLines, takenLine, createCombatLog, COMBAT_TAB } from '../src/ui/combatLog.js';
import { ChatLog } from '../src/net/chat.js';

const { applyFoeDamage, FOE_DOOR_DUNGEON, BLOW_TO_OWNER } = foeDoor;
const { Fire, Frost } = ELEMENTS;
const DAEDROTH = 27, FIRE_DAEDRA = 26, LICH = 32;
const effect = (type, subType, mag) => ({ type, subType, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: mag, magnitudeBaseHigh: mag, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 });
const bolt = (element, mag = 40) => ({ name: 'Bolt', element, rangeType: 2, icon: 0, effects: [effect(4, 0, mag)] });
const drain = (element, mag = 30) => ({ name: 'Drain', element, rangeType: 2, icon: 0, effects: [effect(11, 8, mag)] });
const foeOf = (mobileType, o = {}) => ({ mobileType, seq: 7, ai: { feet: [0, 0, 0], height: 2 },
  entity: { mobileType, level: 10, maxHealth: 1000, health: 1000, stats: { willpower: 50 }, career: {}, activeEffects: [], ...o } });
const deps = { mode: FOE_DOOR_DUNGEON, between: () => false, now: () => 0 };

test('a spell on an immune enemy reports Immune, a plain save does not', () => {
  const immune = foeOf(FIRE_DAEDRA, { career: { immunityFlags: EFFECT_FLAGS.Fire } });
  const r = applySpell(bolt(Fire), 10, immune.entity, { hurt: () => {} }, () => 0.99, null, {});
  assert.equal(r.damageImmune, 1);
  const plain = foeOf(DAEDROTH);
  const r2 = applySpell(bolt(Fire), 10, plain.entity, { hurt: () => {} }, () => 0.99, null, {});
  assert.equal(r2.damageImmune, undefined);
});

test('the door tells each blow, and the floating words follow it', () => {
  const notes = [];
  registerCombatNotes('test', (n) => notes.push(n));
  try {
    const f = foeOf(FIRE_DAEDRA);
    applyFoeDamage(f, 100, { fromPlayer: true, kind: 'spell', element: Frost, cast: 901 }, deps);
    const hit = notes.at(-1);
    assert.equal(hit.type, 'hit');
    assert.deepEqual([hit.ward.ward, hit.ward.wardX, hit.dealt, hit.attune.change, hit.attune.n], [200, 2, 0, 'add', 1]);
    assert.deepEqual(defenseWordsOf(hit), ['x2', 'Absorbed'], 'a double-rate hit is marked x2 and the ward still holds; the resistance count is on the enemy\'s bar, never a floating label');
    assert.deepEqual(defenseWordsOf({ ...hit, round: true }), [], 'no words on a damage-over-time round');
    applyFoeDamage(f, 100, { fromPlayer: true, kind: 'spell', element: 2, cast: 902 }, deps);
    assert.ok(defenseWordsOf(notes.at(-1)).includes('Resisted 25%'), 'poison meets 25% armor');
    applyFoeDamage(f, 50, { fromPlayer: true, kind: 'melee' }, deps);
    assert.ok(notes.at(-1).ward.broke);
    assert.deepEqual(defenseWordsOf(notes.at(-1)), ['Shatter'], 'Shatter only on the blow that breaks the ward');
    assert.equal(notes.at(-1).attune.change, 'shed');
    const copy = foeOf(LICH);
    applyFoeDamage(copy, 30, { fromPlayer: true, kind: 'melee' }, { ...deps, between: () => true });
    assert.deepEqual([notes.at(-1).type, notes.at(-1).dealt], ['sent', 30]);
    const companion = { entity: { team: 'PlayerAlly', weapon: null }, hurtFromFoe: () => {} };
    applyFoeDamage(foeOf(LICH), 40, { fromPlayer: false, kind: 'melee', striker: companion }, { ...deps, between: () => true });
    assert.deepEqual([notes.at(-1).type, notes.at(-1).ally], ['sent', true]);
    assert.match(combatLines(notes.at(-1)).join('|'), /^Your ally hits Lich for \d+\.$/, 'an ally\'s blow on another player\'s enemy is the ally\'s');
  } finally { registerCombatNotes('test', null); }
});

test('the spell number is what landed after the Ward and resistance', () => {
  assert.equal(combatNotesHeard(), false, 'no listener is needed to capture a blow');
  const warded = foeOf(FIRE_DAEDRA);
  const whole = captureBlow(() => applyFoeDamage(warded, 8, { fromPlayer: true, kind: 'spell', element: Frost, cast: 1 }, deps));
  assert.equal(whole.landed, 0, 'a bolt the Flame Barrier takes whole lands nothing, so no number shows');
  assert.equal(warded.entity.health, 1000);
  const through = captureBlow(() => applyFoeDamage(warded, 400, { fromPlayer: true, kind: 'spell', element: Frost, cast: 2 }, deps));
  assert.ok(through.landed > 0 && through.landed < 400, 'a bolt that breaks the Barrier shows what got through, not the roll');
  assert.equal(1000 - warded.entity.health, through.landed, 'the number equals the health the enemy lost');
  assert.equal(through.result.damage, through.landed);
  const plain = foeOf(DAEDROTH);
  const armored = captureBlow(() => applyFoeDamage(plain, 100, { fromPlayer: true, kind: 'spell', element: 2, cast: 3 }, deps));
  assert.equal(armored.landed, 1000 - plain.entity.health);
  assert.equal(captureBlow(() => 7).landed, null, 'a blow no door told of has no landed amount, and the caller keeps the roll');
  assert.equal(combatNotesHeard(), false, 'the capture ends with the blow');
});

test('the spell number and the Combat tab line are what the enemy lost after the split with a companion', () => {
  const notes = [];
  registerCombatNotes('test', (n) => notes.push(n));
  try {
    const f = foeOf(DAEDROTH);
    const alone = captureBlow(() => applyFoeDamage(f, 100, { fromPlayer: true, kind: 'spell', element: Fire, cast: 11 }, deps));
    assert.equal(alone.landed, 1000 - f.entity.health);
    const companion = { entity: { team: 'PlayerAlly', weapon: null }, hurtFromFoe: () => {} };
    applyFoeDamage(f, 10, { fromPlayer: false, kind: 'melee', striker: companion }, deps);
    const before = f.entity.health;
    const split = captureBlow(() => applyFoeDamage(f, 100, { fromPlayer: true, kind: 'spell', element: Fire, cast: 12 }, deps));
    const lost = before - f.entity.health;
    assert.ok(lost > 0 && lost < alone.landed, 'the companion\'s share of the fight lowers what the bolt takes');
    assert.equal(split.landed, lost, 'the number is the health lost after the split');
    assert.ok(combatLines(notes.at(-1)).some((l) => l.includes(`for ${lost} Fire`)), combatLines(notes.at(-1)).join(' | '));
  } finally { registerCombatNotes('test', null); }
});

test('a blow sent to the player who runs the enemy shows nothing until the answer', () => {
  const notes = [];
  registerCombatNotes('test', (n) => notes.push(n));
  try {
    const copy = foeOf(LICH);
    const sent = captureBlow(() => applyFoeDamage(copy, 30, { fromPlayer: true, kind: 'spell', element: Fire, cast: 21 }, { ...deps, between: () => BLOW_TO_OWNER }));
    assert.equal(sent.landed, 0, 'no number before the owner answers');
    assert.deepEqual([notes.at(-1).type, notes.at(-1).answer], ['sent', true]);
    assert.deepEqual(combatLines(notes.at(-1)), [], 'and no Combat tab line');
    const arena = captureBlow(() => applyFoeDamage(copy, 30, { fromPlayer: true, kind: 'spell', element: Fire, cast: 22 }, { ...deps, between: () => true }));
    assert.equal(arena.landed, 30, 'a blow sent where no player answers still shows its number');
    assert.deepEqual(combatLines(notes.at(-1)), ['You hit Lich for 30 Fire.']);
  } finally { registerCombatNotes('test', null); }
});

test('the Combat tab lines read plainly', () => {
  const f = foeOf(FIRE_DAEDRA);
  assert.deepEqual(combatLines({ type: 'hit', kind: 'spell', element: Frost, dealt: 0, resisted: 0, cast: 1, foe: f, name: 'Fire Daedra',
    ward: { ward: 200, wardX: 2, broke: false, wardKind: 'flame' }, attune: { change: 'add', el: Frost, n: 1 } }), [
    'The Flame Barrier on Fire Daedra takes 200 (wears twice as fast).',
    'Fire Daedra resists Frost more (1/3).',
  ], 'a blow the Ward took whole is told by the Ward\'s line, with no line for 0');
  assert.deepEqual(combatLines({ type: 'hit', kind: 'spell', element: Frost, dealt: 30, resisted: 0, cast: 2, foe: f, name: 'Fire Daedra',
    ward: { ward: 40, wardX: 2, broke: true, wardKind: 'flame' } }), [
    'You hit Fire Daedra for 30 Frost.',
    'The Flame Barrier on Fire Daedra takes 40 (wears twice as fast).',
    'The Flame Barrier on Fire Daedra breaks.',
  ], 'a blow that got through keeps its own line');
  const ally = { type: 'hit', kind: 'melee', element: null, ally: true, resisted: 0, foe: f, name: 'Fire Daedra' };
  assert.deepEqual(combatLines({ ...ally, dealt: 0 }), [], 'an ally\'s blow that did nothing writes nothing');
  assert.deepEqual(combatLines({ ...ally, dealt: 0, ward: { ward: 12, wardX: 2, broke: false, wardKind: 'flame' } }), [], 'nor does one a Ward took whole');
  assert.deepEqual(combatLines({ ...ally, dealt: 0, ward: { ward: 12, wardX: 2, broke: true, wardKind: 'flame' } }),
    ['The Flame Barrier on Fire Daedra breaks.'], 'an ally breaking the Ward is told');
  assert.deepEqual(combatLines({ ...ally, dealt: 9 }), ['Your ally hits Fire Daedra for 9.'], 'an ally\'s blow that dealt damage is told');
  const round = { type: 'hit', kind: 'spell', element: Frost, round: true, resisted: 0, foe: f, name: 'Fire Daedra' };
  assert.deepEqual(combatLines({ ...round, ally: true, dealt: 0 }), [], 'an ally\'s damage-over-time round that did nothing writes nothing');
  assert.deepEqual(combatLines({ ...round, dealt: 0, ward: { ward: 6, wardX: 1, broke: false, wardKind: 'flame' } }),
    ['The Flame Barrier on Fire Daedra takes 6.'], 'a round of yours the Ward took whole writes only the Ward\'s line');
  assert.deepEqual(combatLines({ ...round, dealt: 5 }), ['Fire Daedra takes 5 Frost over time.']);
  assert.deepEqual(combatLines({ ...round, ally: true, dealt: 5 }), ['Fire Daedra takes 5 Frost over time.']);
  assert.deepEqual(combatLines({ type: 'hit', kind: 'melee', dealt: 0, foe: f, name: 'Fire Daedra', ward: { ward: 12, wardX: 1, broke: false, wardKind: 'constructor' } }),
    ['The Ward on Fire Daedra takes 12.'], 'an unknown ward kind reads as a plain Ward');
  assert.deepEqual(combatLines({ ...ally, dealt: 0, attune: { change: 'shed', el: Frost, n: 1 } }),
    ['Weapon strikes wear down Fire Daedra\'s resistance to Frost (1/3).'], 'an ally wearing down resistance is told');
  assert.deepEqual(combatLines({ type: 'hit', kind: 'spell', element: 2, dealt: 75, resisted: 0.25, peer: true, by: 'p1', foe: f, name: 'Fire Daedra' }, () => 'Mara'),
    ['Mara hits Fire Daedra for 75 Poison (25% resisted).']);
  const member = { type: 'hit', kind: 'spell', element: Frost, dealt: 0, resisted: 0.45, peer: true, by: 'p1', foe: f, name: 'Fire Daedra' };
  const held = { ward: 110, wardX: 2, broke: false, wardKind: 'flame' };
  assert.deepEqual(combatLines({ ...member, ward: held }, () => 'Mara'), [], 'a party member\'s blow a Ward took whole writes nothing');
  assert.deepEqual(combatLines({ ...member, ward: { ...held, broke: true } }, () => 'Mara'), ['The Flame Barrier on Fire Daedra breaks.'], 'a party member breaking the Ward is told');
  assert.deepEqual(combatLines({ ...member, ward: held, attune: { change: 'add', el: Frost, n: 1 } }, () => 'Mara'), ['Fire Daedra resists Frost more (1/3).'],
    'and so is resistance rising on a party member\'s blow');
  assert.deepEqual(combatLines({ type: 'hit', kind: 'melee', element: null, dealt: 12, resisted: 0, foe: f, name: 'Fire Daedra', attune: { change: 'shed', el: Frost, n: 0 } }),
    ['You hit Fire Daedra for 12.', 'Fire Daedra\'s extra resistance to Frost wears off.']);
  assert.deepEqual(combatLines({ type: 'immune', element: Fire, foe: f }), ['Fire Daedra is immune to Fire.']);
  assert.deepEqual(combatLines({ type: 'sent', spell: true, dealt: 0, foe: f, name: 'Fire Daedra' }), ['You cast at Fire Daedra.']);
  assert.equal(takenLine(14, 'blow', { name: 'Orc' }, null), 'Orc hits you for 14.');
  assert.equal(takenLine(20, 'spell', null, { name: 'Lich', element: Frost }), 'Lich\'s spell hits you for 20 Frost.');
  assert.equal(takenLine(3, 'env', null, null), 'You take 3 damage.');
});

test('the Combat tab is a read-only chat tab whose lines raise no unread count', () => {
  const log = new ChatLog();
  const off = createCombatLog(log);
  try {
    const tab = log.tab(COMBAT_TAB);
    assert.ok(tab && tab.readOnly && tab.shown);
    applyFoeDamage(foeOf(DAEDROTH), 50, { fromPlayer: true, kind: 'melee' }, deps);
    assert.equal(tab.messages.at(-1).text, 'You hit Daedroth for 50.');
    assert.equal(tab.unread, 0);
  } finally { off(); }
});

test('the Hit text setting picks the layout, and Off shows nothing', () => {
  const view = { x: 600, y: 320, w: 1280, h: 720, front: true, meter: 100 };
  const above = placeFor(view, 'above');
  assert.deepEqual([above.x, above.y, above.side, above.mode], [600, 320, null, 'above']);
  const beside = placeFor(view, 'beside');
  assert.ok(beside.x > view.x && beside.y > view.y, 'beside the enemy is right of its head and lower');
  assert.equal(beside.mode, 'beside');
  const steps = [0, 1, 2, 3, 4].map((n) => placeFor(view, 'spread', n).x - view.x);
  assert.deepEqual(steps.map(Math.sign), [0, 1, -1, 1, -1], 'each new hit steps out to the right, then to the left');
  assert.ok(Math.abs(steps[3]) > Math.abs(steps[1]), 'and farther each time round');
  assert.equal(placeFor({ ...view, y: 40 }, 'above').y, 270, 'text for a close enemy stays clear of the enemy\'s bar');
  assert.equal(placeFor({ ...view, x: -50 }, 'above').side, 'left', 'an enemy off the left of the screen gets the left edge');
  assert.equal(placeFor({ ...view, x: 200, front: false }, 'above').side, 'right', 'an enemy behind the camera projects mirrored');
  assert.equal(placeFor(null, 'above'), null, 'no view: the text falls back to the column over the crosshair');
  assert.deepEqual([...HIT_TEXT_MODES], ['above', 'beside', 'spread', 'off']);
  try {
    for (const mode of HIT_TEXT_MODES) { setPref('hitText', mode); assert.equal(hitTextMode(), mode); }
    setPref('hitText', 'sideways');
    assert.equal(hitTextMode(), 'above', 'an unknown value reads as the default');
    const made = [];
    const node = () => ({ className: '', dataset: {}, style: { setProperty() {} }, children: [], isConnected: true, classList: { contains: () => false },
      append(c) { this.children.push(c); }, prepend(c) { this.children.unshift(c); }, remove() {}, addEventListener() {}, setAttribute() {},
      get childElementCount() { return this.children.length; }, querySelector: () => null, querySelectorAll: () => [] });
    const was = globalThis.document;
    globalThis.document = { getElementById: () => null, createElement: () => { const n = node(); made.push(n); return n; }, body: node() };
    try {
      setFoeProjector(null);
      setPref('hitText', 'off');
      assert.equal(showFoeDamage(12, 'health', null), null, 'Off shows no damage number');
      assert.equal(showFoeWord('held', 'Absorbed', {}), null, 'and no label');
      assert.equal(made.length, 0, 'and builds nothing on the page');
      setPref('hitText', 'above');
      assert.equal(showFoeWord('held', 'Absorbed', {})?.textContent, 'Absorbed', 'switching it back on takes effect at once');
    } finally { globalThis.document = was; }
  } finally { setPref('hitText', 'above'); }
});

test('both settings sit with the other HUD switches and start on layout A', async () => {
  const { whereIs, optionPath } = await import('../src/ui/settingsMap.js');
  const { PREF_DEFAULTS } = await import('../src/ui/uiPrefs.js');
  for (const item of ['port:hitText', 'port:foeIcons']) {
    const at = whereIs(item);
    assert.deepEqual([at?.tab.id, at?.section.id], ['interface', 'hud'], `${item} is under Interface, HUD`);
    assert.equal(optionPath(item), optionPath('port:foeBarStyle'), 'beside the Target bar switch');
  }
  assert.deepEqual([PREF_DEFAULTS.hitText, PREF_DEFAULTS.foeIcons], ['above', 'centered']);
});

test('fatigue and magicka drains on an enemy name their pool; health stays a bare number (READ-05)', async () => {
  const { foeDamageText } = await import('../src/ui/spellFeedbackIndicators.js');
  assert.equal(foeDamageText(12.4, 'health'), '12');
  assert.equal(foeDamageText(7, 'fatigue'), '7 fatigue');
  assert.equal(foeDamageText(9, 'magicka'), '9 magicka');
  assert.notEqual(foeDamageText(7, 'fatigue'), foeDamageText(7, 'magicka'), 'not told apart by colour alone');
});
