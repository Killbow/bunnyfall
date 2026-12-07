// Unit tests for Spell Maker flat base bounds, spellbook maxScalingLevel controls, editBookSpell hygiene,
// wire bounds, and save round-tripping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SPINNER_RANGES, SPELLBOOK_TEMPLATE_INDEX,
  blankEffectSettings, setSetting, stepSetting, spinnerRange, buildCustomSpell, createCustomSpell,
  editedEffectCost, spellMakerCost,
  stepMaxScalingLevel, normalizeMaxScalingLevel, canCapSpellScaling,
} from '../src/magic/spellMaker.js';
import {
  SpellMakerWindow, _setSpellMakerArtForTests,
} from '../src/ui/spellMakerWindow.js';
import { PORT_SPECS } from '../src/ui/enhancedPorts.js';
import {
  SpellbookWindow, SPELLBOOK_SCALE_RECTS, SPELLBOOK_LAYOUT, editBookSpell, _setSpellbookArtForTests,
} from '../src/ui/spellbookWindow.js';
import { bookModel, mountEnhancedSpellbook } from '../src/ui/enhancedSpellbook.js';
import {
  HIT_SPELL_SETTING_TOPS, CAST_SETTING_MAX,
  withinSpellmaker, hitSpellOf, hitSpellFields, validCastData,
} from '../src/net/wire.js';
import { allyCastFrame, allyCastSpell } from '../src/magic/allyCast.js';
import { snapshotPlayer, restorePlayer, sanitizeSavedSpell } from '../src/saves/save.js';
import { calculateCastCost } from '../src/magic/spellcost.js';
import { SKILLS } from '../src/characters/skills.js';

function makeCaster(level = 37, gold = 50000) {
  const skills = Array(35).fill(100);
  skills[SKILLS.Destruction] = 100;
  skills[SKILLS.Alteration] = 100;
  skills[SKILLS.Restoration] = 100;
  return {
    isPlayer: true,
    name: 'Tester',
    characterId: 'char_test_01',
    level,
    goldPieces: gold,
    magicka: 400,
    maxMagicka: 400,
    health: 200,
    maxHealth: 200,
    stats: { strength: 50, intelligence: 80, willpower: 70, agility: 50, endurance: 60, personality: 50, speed: 50, luck: 50 },
    skills,
    skillUses: Array(35).fill(0),
    career: {},
    items: [{ group: 'MiscItems', templateIndex: SPELLBOOK_TEMPLATE_INDEX, name: 'Spellbook' }],
    wagonItems: [],
    bagItems: [],
    furnishings: [],
    otherItems: [],
    activeEffects: [],
    spells: [],
  };
}

test('SPINNER_RANGES enforces Method D static and dynamic budgets across 1..500 mag and 1..120 dur', () => {
  assert.deepEqual(SPINNER_RANGES.magnitudeBaseLow, [1, 500]);
  assert.deepEqual(SPINNER_RANGES.magnitudeBaseHigh, [1, 500]);
  assert.deepEqual(SPINNER_RANGES.durationBase, [1, 120]);
  assert.deepEqual(SPINNER_RANGES.durationMod, [0, 60]);
  assert.deepEqual(SPINNER_RANGES.magnitudeLevelBase, [0, 100]);
  assert.deepEqual(SPINNER_RANGES.magnitudeLevelHigh, [0, 100]);

  let s = setSetting(setSetting(blankEffectSettings(), 'magnitudeLevelHigh', 0), 'magnitudeBaseLow', 500);
  assert.equal(s.magnitudeBaseLow, 500);
  assert.equal(s.magnitudeBaseHigh, 500);
  s = stepSetting(s, 'magnitudeBaseHigh', 10);
  assert.equal(s.magnitudeBaseHigh, 500);
  assert.equal(s.magnitudeLevelHigh, 0);

  const d = setSetting(setSetting(blankEffectSettings(), 'durationMod', 0), 'durationBase', 120);
  assert.equal(d.durationBase, 120);
  assert.equal(d.durationMod, 0);
  assert.equal(setSetting(d, 'durationBase', 121).durationBase, 120);
  assert.equal(setSetting(blankEffectSettings(), 'durationBase', 120, '0,255').durationBase, 60);
  assert.equal(setSetting(blankEffectSettings(), 'magnitudeBaseHigh', 500, '9,0').magnitudeBaseHigh, 100);
  assert.equal(setSetting(blankEffectSettings(), 'chanceBase', 99, '20,255').chanceBase, 50);
  assert.equal(createCustomSpell, buildCustomSpell);
});

test('withinSpellmaker and wire validators enforce Method D bounds and CAST_LEVEL_MAX = 45', () => {
  assert.equal(CAST_SETTING_MAX, 500);
  assert.equal(HIT_SPELL_SETTING_TOPS.magnitudeBaseLow, 500);
  assert.equal(HIT_SPELL_SETTING_TOPS.magnitudeBaseHigh, 500);
  assert.equal(HIT_SPELL_SETTING_TOPS.durationBase, 120);

  const validFlatFx = {
    type: 35, subType: 255,
    durationBase: 120, durationMod: 0, durationPerLevel: 1,
    chanceBase: 100, chanceMod: 100, chancePerLevel: 1,
    magnitudeBaseLow: 500, magnitudeBaseHigh: 500,
    magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1,
  };
  const validScaleFx = {
    type: 35, subType: 255,
    durationBase: 60, durationMod: 60, durationPerLevel: 1,
    chanceBase: 100, chanceMod: 100, chancePerLevel: 1,
    magnitudeBaseLow: 100, magnitudeBaseHigh: 100,
    magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1,
  };
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: 15 }), true);
  assert.equal(withinSpellmaker({ effects: [validScaleFx], maxScalingLevel: undefined }), true);
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: null }), true);
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: 0 }), true);
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: 100 }), true);

  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, magnitudeBaseLow: 501 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, magnitudeBaseHigh: 501 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, magnitudeBaseLow: 500, magnitudeBaseHigh: 0 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, magnitudeLevelBase: 100, magnitudeLevelHigh: 0 }] }), false);
  assert.equal(withinSpellmaker({ effects: [] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, magnitudeBaseHigh: 500, magnitudeLevelHigh: 1 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, durationBase: 121 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, durationBase: 120, durationMod: 1 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, type: 0, subType: 255, durationBase: 61, magnitudeBaseLow: 0, magnitudeBaseHigh: 0 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, type: 20, subType: 255, chanceBase: 51, magnitudeBaseLow: 0, magnitudeBaseHigh: 0 }] }), false);
  assert.equal(withinSpellmaker({ effects: [{ ...validFlatFx, type: 9, subType: 0, magnitudeBaseLow: 101, magnitudeBaseHigh: 101 }] }), false);
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: -1 }), false);
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: 101 }), false);
  assert.equal(withinSpellmaker({ effects: [validFlatFx], maxScalingLevel: 2.5 }), false);

  const strike = buildCustomSpell({
    name: 'Heavy Bolt', element: 0, rangeType: 2, maxScalingLevel: 15,
    slots: [{ type: 4, subType: 0, settings: { magnitudeBaseLow: 460, magnitudeBaseHigh: 460, magnitudeLevelBase: 10, magnitudeLevelHigh: 10, magnitudePerLevel: 1 } }],
  });
  const fields = hitSpellFields(strike, 28);
  assert.ok(fields);
  assert.equal(fields.lv, 15);
  assert.equal(fields.sp.maxScalingLevel, 15);

  const parsedHit = hitSpellOf({ sp: fields.sp, lv: 28 });
  assert.ok(parsedHit);
  assert.equal(parsedHit.level, 15);
  assert.equal(parsedHit.spell.effects[0].magnitudeBaseHigh, 460);

  assert.equal(hitSpellOf({ sp: { ...fields.sp, effects: [{ ...fields.sp.effects[0], magnitudeBaseLow: 501 }] }, lv: 10 }), null);
  assert.equal(hitSpellOf({ sp: { ...fields.sp, effects: [{ ...fields.sp.effects[0], durationBase: 121 }] }, lv: 10 }), null);

  const shield500 = buildCustomSpell({
    name: 'Aegis 500', element: 4, rangeType: 1, maxScalingLevel: 2,
    slots: [{ type: 35, subType: 255, settings: { durationBase: 120, durationMod: 59, durationPerLevel: 1, magnitudeBaseLow: 500, magnitudeBaseHigh: 500, magnitudeLevelBase: 1, magnitudeLevelHigh: 1, magnitudePerLevel: 1 } }],
  });
  const frame = allyCastFrame(shield500, 25, 'peerB1234');
  assert.equal(frame.level, 2);
  const castOk = validCastData(frame);
  assert.ok(castOk);
  assert.equal(castOk.level, 2);
  const landedGift = allyCastSpell(castOk.spell);
  assert.ok(landedGift);
  assert.equal(landedGift.maxScalingLevel, 2);
  assert.equal(landedGift.effects[0].magnitudeBaseHigh, 500);
  assert.equal(landedGift.effects[0].magnitudeLevelHigh, 0);
  assert.equal(landedGift.effects[0].durationBase, 120);
  assert.equal(landedGift.effects[0].durationMod, 0);
});

test('The Spell Maker has no level cap control; a new scaling spell is made uncapped and capped in the spellbook', () => {
  _setSpellMakerArtForTests({ w: 320, h: 200 }, { w: 40, h: 80, tex: {} }, { w: 320, h: 200 });
  const caster = makeCaster(37, 90000);
  const win = new SpellMakerWindow({ entity: caster });
  win._addAndEditSlot({ type: 35, subType: 255, key: '35,255', name: 'Shield', duration: true, magnitude: true });
  win.editor.setValue('durationBase', 1);
  win.editor.setValue('durationMod', 59);
  win.editor.setValue('magnitudeBaseLow', 496);
  win.editor.setValue('magnitudeBaseHigh', 496);
  win.editor.setValue('magnitudeLevelBase', 1);
  win.editor.setValue('magnitudeLevelHigh', 1);
  assert.equal(win.editor.cost(), editedEffectCost(win.slots[0], caster).sp);
  win.editor._close();

  assert.equal(win.maxScalingLevel, undefined);
  const leftBlocks = PORT_SPECS.spellMaker.view(win).blocks[1].cols[0];
  assert.equal(leftBlocks.find((b) => b.type === 'group' && b.title === 'Max scaling level'), undefined);

  win.name = 'Plain Shield';
  win._buy();
  assert.equal(caster.spells.length, 1);
  assert.equal(caster.spells[0].maxScalingLevel, undefined);
  assert.equal(caster.spells[0].effects[0].magnitudeBaseHigh, 496);
  assert.equal(canCapSpellScaling(caster.spells[0]), true);
  assert.equal(spellMakerCost(win._spell(), caster).sp, win.totalSpellPointCost);
});

test('Classic SpellbookWindow renders free Max Scaling Level control only on scaling custom spells and updates SP live', () => {
  _setSpellbookArtForTests({ base: { w: 259, h: 164 }, buy: { w: 259, h: 164 } });
  const caster = makeCaster(37, 1234);
  const shield = buildCustomSpell({
    name: 'Long Shield', element: 4, rangeType: 2, index: -1,
    slots: [{ type: 4, subType: 0, settings: { magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 } }],
  });
  const stockSleep = {
    name: 'Sleep', index: 51, element: 4, rangeType: 2, icon: 5,
    effects: [{ type: 24, subType: 0, durationBase: 1, durationMod: 2, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 }],
  };
  const rriSpell = {
    name: 'Minor Shock', index: 990, rri: true, element: 3, rangeType: 1, icon: 37,
    effects: [{ type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 0, chanceBase: 0, chanceMod: 0, chancePerLevel: 0, magnitudeBaseLow: 2, magnitudeBaseHigh: 10, magnitudeLevelBase: 1, magnitudeLevelHigh: 2, magnitudePerLevel: 1 }],
  };
  const flatCustom = {
    ...buildCustomSpell({
      name: 'Flat Shield', element: 4, rangeType: 0, index: -2,
      slots: [{ type: 35, subType: 255, settings: { durationBase: 120, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: 500, magnitudeBaseHigh: 500, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 } }],
    }),
  };
  flatCustom.effects[0].durationMod = 0;
  flatCustom.effects[0].magnitudeLevelBase = 0;
  flatCustom.effects[0].magnitudeLevelHigh = 0;

  caster.spells = [shield, stockSleep, rriSpell, flatCustom];
  assert.equal(canCapSpellScaling(shield), true);
  assert.equal(canCapSpellScaling({ ...shield, custom: false }), true);
  assert.equal(canCapSpellScaling(stockSleep), true);
  assert.equal(canCapSpellScaling(rriSpell), true);
  assert.equal(canCapSpellScaling({ ...shield, minimumCastingCost: true }), false);
  assert.equal(canCapSpellScaling(flatCustom), false);

  const book = new SpellbookWindow({
    entity: caster,
    spells: () => caster.spells,
    castCost: (sp) => calculateCastCost(sp, caster).sp,
  });
  assert.equal(book.canCapSelected(), true);
  const beforeSp = book._rows[0].cost;

  const px = SPELLBOOK_LAYOUT.x, py = SPELLBOOK_LAYOUT.y;
  // Clicking + from Uncapped is a no-op; clicking - enters at the caster's level and clones without mutating the source object.
  book.click(px + SPELLBOOK_SCALE_RECTS.up[0] + 2, py + SPELLBOOK_SCALE_RECTS.up[1] + 2);
  assert.equal(book.selected.maxScalingLevel, undefined);
  book.click(px + SPELLBOOK_SCALE_RECTS.down[0] + 2, py + SPELLBOOK_SCALE_RECTS.down[1] + 2);
  assert.equal(book.selected.maxScalingLevel, caster.level);
  assert.equal(shield.maxScalingLevel, undefined);
  book.setSelectedScalingCap(1);
  book.click(px + SPELLBOOK_SCALE_RECTS.up[0] + 2, py + SPELLBOOK_SCALE_RECTS.up[1] + 2);
  assert.equal(book.selected.maxScalingLevel, 2);
  assert.equal(book.selected.edited, true);
  assert.equal(caster.goldPieces, 1234);
  assert.ok(book._rows[0].cost < beforeSp);
  assert.equal(book._rows[0].text, `${book._rows[0].cost} - Long Shield`);

  book.click(px + SPELLBOOK_SCALE_RECTS.reset[0] + 4, py + SPELLBOOK_SCALE_RECTS.reset[1] + 2);
  assert.equal(book.selected.maxScalingLevel, null);
  assert.equal(book._rows[0].cost, beforeSp);
  assert.equal(caster.goldPieces, 1234);

  // Clicking on the slider track jumps the cap and refreshes SP live.
  book.click(px + SPELLBOOK_SCALE_RECTS.track[0] + 2, py + SPELLBOOK_SCALE_RECTS.track[1] + 2);
  assert.ok(Number.isInteger(book.selected.maxScalingLevel) && book.selected.maxScalingLevel >= 1);
  book.click(px + SPELLBOOK_SCALE_RECTS.reset[0] + 4, py + SPELLBOOK_SCALE_RECTS.reset[1] + 2);
  assert.equal(book.selected.maxScalingLevel, null);

  book.selectNext();
  assert.equal(book.selected, stockSleep);
  assert.equal(book.canCapSelected(), true);
  book.setSelectedScalingCap(10);
  assert.equal(stockSleep.maxScalingLevel, undefined);
  assert.equal(caster.spells[1].maxScalingLevel, 10);
  assert.equal(caster.spells[1].edited, true);
  assert.equal(caster.spells[1].custom, undefined);
  book.selectNext();
  assert.equal(book.selected, rriSpell);
  assert.equal(book.canCapSelected(), true);
  book.selectNext();
  assert.equal(book.selected, flatCustom);
  assert.equal(book.canCapSelected(), false);
});

function createFakeDom() {
  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.className = '';
      this.textContent = '';
      this.children = [];
      this.attributes = new Map();
      this.dataset = {};
      this.style = { setProperty() {} };
      this.classList = {
        add: (...c) => {
          const set = new Set(String(this.className ?? '').split(/\s+/).filter(Boolean));
          for (const x of c) if (x) set.add(x);
          this.className = [...set].join(' ');
        },
        remove: (...c) => {
          const set = new Set(String(this.className ?? '').split(/\s+/).filter(Boolean));
          for (const x of c) set.delete(x);
          this.className = [...set].join(' ');
        },
        toggle: (c, force) => {
          const set = new Set(String(this.className ?? '').split(/\s+/).filter(Boolean));
          const on = force === undefined ? !set.has(c) : !!force;
          if (on) set.add(c); else set.delete(c);
          this.className = [...set].join(' ');
          return on;
        },
        contains: (c) => String(this.className ?? '').split(/\s+/).includes(c),
      };
      this.scrollTop = 0;
      this.scrollLeft = 0;
    }
    set innerHTML(v) {
      if (v === '') this.children = [];
    }
    append(...nodes) {
      for (const n of nodes) if (n != null) this.children.push(typeof n === 'string' ? Object.assign(new FakeEl('#text'), { textContent: n }) : n);
    }
    prepend(...nodes) {
      const mapped = nodes.filter((n) => n != null).map((n) => (typeof n === 'string' ? Object.assign(new FakeEl('#text'), { textContent: n }) : n));
      this.children.unshift(...mapped);
    }
    replaceChildren(...nodes) {
      this.children = [];
      this.append(...nodes);
    }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    getAttribute(k) { return this.attributes.get(k) ?? null; }
    removeAttribute(k) { this.attributes.delete(k); }
    hasAttribute(k) { return this.attributes.has(k); }
    get nodeType() { return this.tagName === '#TEXT' ? 3 : 1; }
    get ownerDocument() { return doc; }
    focus() {}
    blur() {}
    remove() {}
    addEventListener() {}
    removeEventListener() {}
    contains(other) {
      if (other === this) return true;
      return this.children.some((c) => c?.contains?.(other));
    }
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const c of node.children ?? []) {
          if (matches(c, sel)) out.push(c);
          visit(c);
        }
      };
      visit(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  }
  function matches(node, sel) {
    if (!node || !node.tagName || node.tagName === '#TEXT') return false;
    if (sel.includes(',')) return sel.split(',').some((s) => matches(node, s.trim()));
    if (sel.startsWith('[data-focus="')) {
      const val = sel.slice('[data-focus="'.length, -2);
      return node.getAttribute('data-focus') === val;
    }
    if (sel.startsWith('.')) {
      const cls = sel.slice(1);
      return String(node.className ?? '').split(/\s+/).includes(cls);
    }
    return node.tagName.toLowerCase() === sel.toLowerCase();
  }
  const head = new FakeEl('head');
  const body = new FakeEl('body');
  const doc = {
    head,
    body,
    activeElement: null,
    createElement: (tag) => new FakeEl(tag),
    createTextNode: (t) => Object.assign(new FakeEl('#text'), { textContent: String(t) }),
    getElementById: () => null,
    querySelectorAll: (s) => body.querySelectorAll(s),
    addEventListener() {},
    removeEventListener() {},
  };
  const win = { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) };
  return { doc, win, host: new FakeEl('div') };
}

test('Enhanced Spellbook renders free Max Scaling Level control, updates SP cost live, and leaves gold untouched', () => {
  const { doc, win, host } = createFakeDom();
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = doc;
  globalThis.window = win;
  try {
    const caster = makeCaster(37, 777);
    const regen = buildCustomSpell({
      name: 'Long Regen', element: 4, rangeType: 0, index: -1,
      slots: [{ type: 18, subType: 255, settings: { durationBase: 5, durationMod: 55, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 } }],
    });
    const stock = {
      name: 'Balyna\'s Balm', index: 12, element: 4, rangeType: 0, icon: 4,
      effects: [{ type: 10, subType: 8, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: 5, magnitudeBaseHigh: 10, magnitudeLevelBase: 1, magnitudeLevelHigh: 2, magnitudePerLevel: 1 }],
    };
    caster.spells = [regen, stock];

    const rows0 = bookModel(caster.spells, (sp) => calculateCastCost(sp, caster).sp);
    assert.equal(rows0[0].canCap, true);
    assert.equal(rows0[1].canCap, true);
    const uncappedCost = rows0[0].cost;

    const mounted = mountEnhancedSpellbook(host, {
      entity: caster,
      spells: () => caster.spells,
      castCost: (sp) => calculateCastCost(sp, caster).sp,
    });
    const capWrap = host.querySelector('.sb-scalecap');
    assert.equal(capWrap.className, 'sb-scalecap');
    for (const gone of ['scale-up', 'scale-down', 'scale-slider', 'scale-reset']) assert.equal(host.querySelector(`[data-focus="${gone}"]`), null, `the old ${gone} control is gone`);
    const pick = host.querySelector('[data-focus="scale-pick"]');
    assert.ok(pick, 'the level list is there');
    assert.equal(pick.value, '', 'an uncapped spell shows Auto');
    assert.deepEqual(pick.children.map((o) => o.textContent).slice(0, 3), ['Auto', 'Lv 1', 'Lv 2']);
    assert.equal(pick.children.length, 61, 'Auto and Lv 1 to Lv 60');
    assert.equal(pick.children.at(-1).textContent, 'Lv 60');
    pick.value = '3';
    pick.onchange();
    assert.equal(regen.maxScalingLevel, undefined);
    assert.equal(caster.spells[0].maxScalingLevel, 3);
    assert.equal(caster.spells[0].edited, true);
    assert.equal(caster.goldPieces, 777);
    const cappedCost = Number(host.querySelector('.sb-cost').textContent);
    assert.ok(cappedCost < uncappedCost);
    assert.match(host.querySelector('.px-qtimer').textContent, new RegExp(`^${cappedCost} spell points`));
    const again = host.querySelector('[data-focus="scale-pick"]');
    assert.equal(again.value, '3', 'the list shows the chosen level after the page redraws');

    again.value = '2';
    again.onchange();
    assert.equal(caster.spells[0].maxScalingLevel, 2);

    const last = host.querySelector('[data-focus="scale-pick"]');
    last.value = '';
    last.onchange();
    assert.equal(caster.spells[0].maxScalingLevel, null);
    assert.equal(Number(host.querySelector('.sb-cost').textContent), uncappedCost);
    assert.equal(caster.goldPieces, 777);

    mounted.destroy();
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('the spellbook explains the cap price rule on a custom spell only', () => {
  const { doc, win, host } = createFakeDom();
  const prevDoc = globalThis.document, prevWin = globalThis.window;
  globalThis.document = doc;
  globalThis.window = win;
  try {
    const caster = makeCaster(37, 777);
    const custom = buildCustomSpell({
      name: 'Long Regen', element: 4, rangeType: 0, index: -1,
      slots: [{ type: 18, subType: 255, settings: { durationBase: 5, durationMod: 55, durationPerLevel: 1, magnitudeBaseLow: 1, magnitudeBaseHigh: 1, magnitudeLevelBase: 20, magnitudeLevelHigh: 20, magnitudePerLevel: 1 } }],
    });
    const stock = {
      name: 'Balyna\'s Balm', index: 12, element: 4, rangeType: 0, icon: 4,
      effects: [{ type: 10, subType: 8, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: 5, magnitudeBaseHigh: 10, magnitudeLevelBase: 1, magnitudeLevelHigh: 2, magnitudePerLevel: 1 }],
    };
    const tipOf = (spell) => {
      caster.spells = [spell];
      const mounted = mountEnhancedSpellbook(host, { entity: caster, spells: () => caster.spells, castCost: (sp) => calculateCastCost(sp, caster).sp });
      const row = host.querySelector('.sb-scalecap');
      assert.ok(row, 'the cap row shows');
      const tip = row.title;
      mounted.destroy();
      return tip;
    };
    assert.equal(tipOf(custom), 'A cap lowers this spell\'s strength. It costs less only when the capped spell would be cheaper as a fixed-strength spell.');
    assert.equal(tipOf(stock), undefined);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('editBookSpell and save round-tripping preserve renamed stock and RRI spells without custom pricing and round-trip maxScalingLevel', () => {
  const caster = makeCaster(30, 5000);
  const stockSleep = {
    name: 'Sleep', index: 51, element: 4, rangeType: 2, icon: 5,
    effects: [{ type: 24, subType: 0, durationBase: 1, durationMod: 2, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 }],
  };
  const stockUnedited = {
    name: 'Fireball', index: 17, element: 0, rangeType: 4, icon: 1,
    effects: [{ type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1, magnitudeBaseLow: 5, magnitudeBaseHigh: 15, magnitudeLevelBase: 1, magnitudeLevelHigh: 1, magnitudePerLevel: 1 }],
  };
  const rriSpell = {
    name: 'Minor Shock', index: 990, rri: true, element: 3, rangeType: 1, icon: 37,
    effects: [{ type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 0, chanceBase: 0, chanceMod: 0, chancePerLevel: 0, magnitudeBaseLow: 2, magnitudeBaseHigh: 10, magnitudeLevelBase: 1, magnitudeLevelHigh: 2, magnitudePerLevel: 1 }],
  };
  const customMade = buildCustomSpell({
    name: 'Flat Ward', element: 4, rangeType: 0, index: -1, maxScalingLevel: 15,
    slots: [{ type: 35, subType: 255, settings: { durationBase: 115, durationMod: 5, durationPerLevel: 1, magnitudeBaseLow: 492, magnitudeBaseHigh: 492, magnitudeLevelBase: 2, magnitudeLevelHigh: 2, magnitudePerLevel: 1 } }],
  });

  const stockCostBefore = calculateCastCost(stockSleep, caster).sp;
  const rriCostBefore = calculateCastCost(rriSpell, caster).sp;

  caster.spells = [stockSleep, stockUnedited, rriSpell, customMade];
  editBookSpell(caster.spells, 0, { name: 'Quiet Slumber', icon: 22 });
  editBookSpell(caster.spells, 2, { name: 'Spark Tap', icon: 40 });
  editBookSpell(caster.spells, 3, { name: 'Grand Ward' });

  assert.equal(caster.spells[0].custom, undefined);
  assert.equal(caster.spells[0].edited, true);
  assert.equal(caster.spells[2].custom, undefined);
  assert.equal(caster.spells[2].rri, true);
  assert.equal(caster.spells[2].edited, true);
  assert.equal(caster.spells[3].custom, true);
  assert.equal(calculateCastCost(caster.spells[0], caster).sp, stockCostBefore);
  assert.equal(calculateCastCost(caster.spells[2], caster).sp, rriCostBefore);

  const snap = snapshotPlayer(caster, { classicMinutes: 100 });
  assert.equal(typeof snap.spells[0], 'object');
  assert.equal(snap.spells[1], 17);
  assert.equal(typeof snap.spells[2], 'object');
  assert.equal(snap.spells[3].maxScalingLevel, 15);
  assert.equal(snap.spells[3].effects[0].magnitudeBaseHigh, 492);
  assert.equal(snap.spells[3].effects[0].durationBase, 115);

  const loaded = makeCaster(30, 0);
  const byIndex = new Map([[17, stockUnedited], [51, stockSleep]]);
  restorePlayer(loaded, snap, byIndex);

  assert.equal(loaded.spells[0].name, 'Quiet Slumber');
  assert.equal(loaded.spells[0].icon, 22);
  assert.equal(loaded.spells[0].custom, undefined);
  assert.equal(loaded.spells[1].name, 'Fireball');
  assert.equal(loaded.spells[2].name, 'Spark Tap');
  assert.equal(loaded.spells[2].icon, 40);
  assert.equal(loaded.spells[2].custom, undefined);
  assert.equal(loaded.spells[2].rri, true);
  assert.equal(loaded.spells[3].name, 'Grand Ward');
  assert.equal(loaded.spells[3].maxScalingLevel, 15);
  assert.equal(loaded.spells[3].effects[0].magnitudeBaseHigh, 492);
  assert.equal(loaded.spells[3].effects[0].durationBase, 115);

  const legacyStock = new Map([[51, { index: 51, name: 'Sleep', effects: [] }]]);
  assert.equal(sanitizeSavedSpell({ index: 51, name: 'Legacy Sleep', custom: true, effects: [] }, legacyStock).custom, undefined);
  assert.equal(sanitizeSavedSpell({ index: 51, name: 'Legacy Sleep', custom: true, effects: [] }, legacyStock).edited, true);
  assert.equal(sanitizeSavedSpell({ index: -1, custom: true, maxScalingLevel: 0 }).maxScalingLevel, null);
  assert.equal(sanitizeSavedSpell({ index: -1, custom: true, maxScalingLevel: 101 }).maxScalingLevel, undefined);
  assert.equal(normalizeMaxScalingLevel(0), null);
  assert.equal(stepMaxScalingLevel(null, 1, 30), null);
  assert.equal(stepMaxScalingLevel(null, -1, 30), 30);
  assert.equal(stepMaxScalingLevel(1, -1, 30), null);
  assert.equal(stepMaxScalingLevel(100, 1, 30), null);
  assert.equal(blankEffectSettings('18,255').durationBase, 5);
  assert.deepEqual(spinnerRange('durationBase', '1,0', null, true), [5, 60]);
  assert.equal(stepSetting(blankEffectSettings('1,0'), 'durationBase', -1, '1,0', true).durationBase, 5);
});
