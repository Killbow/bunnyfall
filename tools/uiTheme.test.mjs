// The interface themes: registration, completeness, the one-time move from the old look prefs, and switching.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
const KEY = 'dagger.ui.v1';
const store = (o) => { if (o === null) mem.delete(KEY); else mem.set(KEY, JSON.stringify(o)); };
const stored = () => JSON.parse(mem.get(KEY) ?? '{}');

const { THEME_IDS, DEFAULT_THEME, THEME_PREF, cleanThemeId, themeFromLegacyLook, themeFromSearch, LEGACY_LOOK_KEYS } = await import('../src/ui/theme/themeIds.js');
const { TOKEN_NAMES, TOKENS, LEGACY_ALIASES } = await import('../src/ui/theme/tokens.js');
const { THEMES, PALETTES, themeGaps, themeList } = await import('../src/ui/theme/themes.js');
const prefs = await import('../src/ui/uiPrefs.js');
const mgr = await import('../src/ui/theme/themeManager.js');

const fresh = (o) => { store(o); prefs._resetForTests(); mgr._resetThemeForTests(); };

// The smallest page the manager needs.
function fakeDoc() {
  const byId = new Map();
  const head = {
    children: [],
    prepend(el) { this.children.unshift(el); if (el.id) byId.set(el.id, el); },
    append(...els) { for (const el of els) { this.children = this.children.filter((c) => c !== el); this.children.push(el); if (el.id) byId.set(el.id, el); } },
  };
  return {
    head, documentElement: { dataset: {}, classList: { toggle() {} } },
    createElement: () => ({ id: '', textContent: '' }),
    getElementById: (id) => byId.get(id) ?? null,
  };
}

test('four themes are registered, and the default is one of them', () => {
  assert.deepEqual([...THEME_IDS], ['classic', 'enhanced', 'grimoire', 'bunnyfall-grimoire']);
  assert.ok(THEME_IDS.includes(DEFAULT_THEME));
  assert.deepEqual(themeList().map((t) => t.id), [...THEME_IDS]);
  for (const id of THEME_IDS) {
    const th = THEMES[id];
    assert.equal(th.id, id);
    for (const k of ['name', 'by', 'blurb', 'family', 'tokens', 'swatches']) assert.ok(th[k], `${id} has no ${k}`);
    assert.ok(['stone', 'parchment'].includes(th.family));
  }
});

test('every theme gives every token a value, and no theme invents a token', () => {
  assert.deepEqual(themeGaps(), []);
  for (const n of TOKEN_NAMES) { assert.match(n, /^--ui-[a-z-]+$/); assert.ok(TOKENS[n].group && TOKENS[n].note); }
  for (const v of Object.values(LEGACY_ALIASES)) assert.ok(TOKEN_NAMES.includes(/var\((--ui-[a-z-]+)\)/.exec(v)[1]));
});

test('the gameplay colours keep their meaning: every theme defines each, and corners stay square', () => {
  const game = TOKEN_NAMES.filter((n) => TOKENS[n].group === 'game');
  assert.ok(game.length >= 12);
  for (const id of THEME_IDS) {
    for (const n of game) assert.match(THEMES[id].tokens[n], /^#[0-9a-f]{6}$/i, `${id} ${n}`);
    assert.equal(THEMES[id].tokens['--ui-radius'], '0px');
  }
});

test('a missing token is reported', () => {
  const broken = { ...THEMES, classic: { ...THEMES.classic, tokens: { ...THEMES.classic.tokens, '--ui-text': undefined, '--ui-made-up': 'red' } } };
  const gaps = themeGaps(broken);
  assert.ok(gaps.includes('classic: --ui-text'));
  assert.ok(gaps.includes('classic: --ui-made-up is not a token'));
});

test('the old look prefs name the nearest theme', () => {
  assert.equal(themeFromLegacyLook({}), 'bunnyfall-grimoire');
  assert.equal(themeFromLegacyLook({ plusDress: 'none' }), 'enhanced');
  assert.equal(themeFromLegacyLook({ skin: 'classic' }), 'classic');
  assert.equal(themeFromLegacyLook({ skin: 'classic', uiPack: 'grimoire' }), 'grimoire');
  assert.equal(themeFromLegacyLook({ skin: 'enhanced', uiPack: 'grimoire', plusDress: 'grimoire' }), 'bunnyfall-grimoire');
  assert.equal(themeFromLegacyLook({ skin: 'nonsense', plusDress: 7 }), 'bunnyfall-grimoire');
  assert.equal(themeFromLegacyLook(null), 'bunnyfall-grimoire');
});

test('migration: a stored classic skin with the Grimoire pack becomes GrimoireUI, once', () => {
  fresh({ skin: 'classic', uiPack: 'grimoire', hudScale: 1.25, _rev: 2 });
  assert.equal(prefs.getPref(THEME_PREF), 'grimoire');
  assert.equal(prefs.getPref('hudScale'), 1.25, 'other prefs are untouched');
  prefs.savePrefs();
  const s = stored();
  assert.equal(s[THEME_PREF], 'grimoire');
  assert.equal(s._rev, 3);
  for (const k of LEGACY_LOOK_KEYS) assert.ok(!(k in s), `${k} is gone`);
  // Running it again changes nothing.
  prefs._resetForTests();
  assert.equal(prefs.getPref(THEME_PREF), 'grimoire');
  prefs.savePrefs();
  assert.deepEqual(stored(), s);
});

test('migration: each old look lands on its theme, and a new player gets the default', () => {
  const cases = [
    [null, DEFAULT_THEME],
    [{ _rev: 2 }, 'bunnyfall-grimoire'],
    [{ plusDress: 'none', _rev: 2 }, 'enhanced'],
    [{ skin: 'classic', _rev: 1 }, 'classic'],
    [{ skin: 'classic', plusDress: 'none' }, 'classic'],
  ];
  for (const [was, want] of cases) { fresh(was); assert.equal(prefs.getPref(THEME_PREF), want, JSON.stringify(was)); }
});

test('migration never overrules a theme already chosen, and stale old keys are dropped', () => {
  fresh({ [THEME_PREF]: 'enhanced', skin: 'classic', _rev: 3 });
  assert.equal(prefs.getPref(THEME_PREF), 'enhanced');
  fresh({ [THEME_PREF]: 'classic', skin: 'enhanced', plusDress: 'grimoire', _rev: 2 });
  assert.equal(prefs.getPref(THEME_PREF), 'classic');
  prefs.savePrefs();
  assert.ok(!('skin' in stored()));
});

test('an invalid stored theme falls back to the default', () => {
  for (const bad of ['', 'neon', 42, null, {}]) {
    fresh({ [THEME_PREF]: bad, _rev: 3 });
    assert.equal(mgr.activeThemeId(''), DEFAULT_THEME);
  }
  assert.equal(cleanThemeId('neon'), null);
});

test('a page address picks a theme for that page, old addresses included', () => {
  const q = (s) => themeFromSearch(new URLSearchParams(s));
  assert.equal(q('?theme=classic'), 'classic');
  assert.equal(q('?theme=nope'), null);
  assert.equal(q('?skin=classic'), 'classic');
  assert.equal(q('?skin=classic&uipack=grimoire'), 'grimoire');
  assert.equal(q('?dress=none'), 'enhanced');
  assert.equal(q('?skin=enhanced&dress=grimoire'), 'bunnyfall-grimoire');
  assert.equal(q(''), null);
  fresh({ [THEME_PREF]: 'enhanced', _rev: 3 });
  assert.equal(mgr.activeThemeId('?theme=grimoire'), 'grimoire');
  assert.equal(mgr.activeThemeId(''), 'enhanced');
});

test('applying a theme writes it to the page once, and again changes nothing', () => {
  fresh({ [THEME_PREF]: 'enhanced', plusTheme: 'ember', _rev: 3 });
  const doc = fakeDoc();
  mgr.applyTheme(doc, '');
  assert.equal(doc.documentElement.dataset.uiTheme, 'enhanced');
  assert.equal(doc.documentElement.dataset.uiFamily, 'stone');
  assert.equal(doc.documentElement.dataset.uiPalette, 'ember');
  assert.equal(doc.head.children.length, 1);
  assert.equal(doc.head.children[0].id, mgr.THEME_STYLE_ID);
  for (let i = 0; i < 25; i++) mgr.applyTheme(doc, '');
  assert.equal(doc.head.children.length, 1, 'no second token sheet');
});

test('the token sheet holds a block for each theme with every token', () => {
  const css = mgr.themeTokensCss();
  for (const id of THEME_IDS) {
    // A theme with an over-the-world context writes the root and the preview apart; both hold every token.
    const shared = css.indexOf(`:root[data-ui-theme="${id}"], [data-ui-preview="${id}"] {`);
    const starts = shared >= 0 ? [shared] : [css.indexOf(`:root[data-ui-theme="${id}"] {`), css.indexOf(`\n[data-ui-preview="${id}"] {`)];
    for (const at of starts) {
      assert.ok(at >= 0, id);
      const block = css.slice(at, css.indexOf('\n}', at + 1));
      for (const n of TOKEN_NAMES) assert.ok(block.includes(`${n}: `), `${id} block lacks ${n}`);
    }
  }
  // On parchment the root letters for the open world, and a page sets the ink back.
  const g = THEMES['bunnyfall-grimoire'];
  assert.ok(g.overWorld && g.overWorld['--ui-text'] !== g.tokens['--ui-text']);
  const page = css.indexOf(':root[data-ui-theme="bunnyfall-grimoire"] :is(.ui-window');
  assert.ok(page >= 0 && css.slice(page, css.indexOf('\n}', page)).includes(`--ui-text: ${g.tokens['--ui-text']};`), 'a page sets the page ink back');
  for (const id of THEME_IDS) {
    if (THEMES[id].family === 'stone') assert.equal(THEMES[id].overWorld, null, `${id} letters the same everywhere`);
  }
  assert.ok(css.includes(':root[data-ui-theme="enhanced"][data-ui-palette="night"]'));
  assert.ok(css.includes(':root [data-ui-preview="classic"][data-ui-preview="classic"] :is('), 'a stone preview sets control lettering back');
  assert.ok(!css.includes(':root[data-ui-theme="classic"][data-ui-palette='), 'Classic has one palette');
});

test('switching: listeners hear each change once, the choice is saved, and repeated switching leaks nothing', () => {
  fresh({ _rev: 3 });
  const doc = fakeDoc();
  mgr.applyTheme(doc, '');
  const mounts = { on: 0, off: 0 };
  mgr.registerDecoration('parchment', { mount: () => { mounts.on++; }, unmount: () => { mounts.off++; } });
  const heard = [];
  const stop = mgr.onThemeChange((now, before) => heard.push(`${before}>${now}`));
  assert.equal(mgr.setTheme('classic', doc), 'classic');
  assert.equal(mgr.setTheme('classic', doc), 'classic');
  assert.deepEqual(heard, ['bunnyfall-grimoire>classic'], 'the same theme twice is one change');
  assert.equal(stored()[THEME_PREF], 'classic');
  assert.equal(mgr.setTheme('neon', doc), null);
  assert.equal(mgr.activeThemeId(''), 'classic', 'an unknown id changes nothing');
  heard.length = 0;
  for (let i = 0; i < 200; i++) mgr.setTheme(THEME_IDS[i % 4], doc);
  assert.equal(heard.length, 199 + (THEME_IDS[0] === 'classic' ? 0 : 1));
  assert.equal(doc.head.children.length, 1);
  assert.equal(mgr.themeListenerCount(), 1);
  assert.equal(doc.documentElement.dataset.uiTheme, THEME_IDS[199 % 4]);
  stop();
  assert.equal(mgr.themeListenerCount(), 0);
  // Back to the default: nothing is stored for it, and it is still what a reload reads.
  mgr.resetTheme(doc);
  assert.ok(!(THEME_PREF in stored()));
  prefs._resetForTests();
  assert.equal(mgr.activeThemeId(''), DEFAULT_THEME);
});

test('a theme that fixes a Grimoire choice answers for it; the others leave it to the player', () => {
  fresh({ [THEME_PREF]: 'grimoire', grimoirePages: 'cream', _rev: 3 });
  assert.equal(mgr.dressOption('pages', 'cream', ''), 'scroll');
  assert.equal(mgr.dressOptionFixed('pages', ''), true);
  fresh({ [THEME_PREF]: 'bunnyfall-grimoire', _rev: 3 });
  assert.equal(mgr.dressOption('pages', 'cream', ''), 'cream');
  assert.equal(mgr.dressOptionFixed('pages', ''), false);
});

test('palettes belong to Enhanced Plus; the other themes wear their own', () => {
  fresh({ [THEME_PREF]: 'enhanced', plusTheme: 'night', _rev: 3 });
  assert.equal(mgr.activePalette(''), 'night');
  fresh({ [THEME_PREF]: 'enhanced', plusTheme: 'plaid', _rev: 3 });
  assert.equal(mgr.activePalette(''), 'slate');
  fresh({ [THEME_PREF]: 'classic', plusTheme: 'night', _rev: 3 });
  assert.equal(mgr.activePalette(''), 'stone');
  // The picker shows Enhanced Plus in the player's own palette, not in the one the worn theme fixes.
  assert.equal(mgr.playerPalette(), 'night');
  fresh({ [THEME_PREF]: 'grimoire', plusTheme: 'night', _rev: 3 });
  assert.equal(mgr.activePalette(''), 'slate');
  assert.equal(mgr.playerPalette(), 'night');
  assert.ok(Object.keys(PALETTES).length >= 6);
});
