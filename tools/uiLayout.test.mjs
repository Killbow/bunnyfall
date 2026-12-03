// One arrangement in every theme: the inventory's layout choice, the even action rows, and the crafting window's roles.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};

const prefs = await import('../src/ui/uiPrefs.js');
const pack = await import('../src/ui/packLayout.js');
const rows = await import('../src/ui/actionRows.js');
const { GRIMOIRE_CSS } = await import('../src/ui/grimoireDress.js').then((m) => ({ GRIMOIRE_CSS: Object.values(m).filter((v) => typeof v === 'string').join('\n') }));

const fakeDoc = () => ({ documentElement: { dataset: {} } });

test('the inventory layout is one stored choice, centered by default', () => {
  assert.equal(pack.DEFAULT_PACK_LAYOUT, 'centered');
  assert.deepEqual([...pack.PACK_LAYOUTS], ['centered', 'side']);
  assert.equal(pack.packLayout(), 'centered');
  const doc = fakeDoc();
  pack.applyPackLayout(doc);
  assert.equal(doc.documentElement.dataset.packLayout, 'centered');
  assert.equal(pack.setPackLayout('side', doc), true);
  assert.equal(pack.packLayout(), 'side');
  assert.equal(doc.documentElement.dataset.packLayout, 'side');
  assert.equal(pack.setPackLayout('sideways', doc), false);
  assert.equal(pack.packLayout(), 'side');
  prefs.setPref(pack.PACK_LAYOUT_PREF, 'nonsense');
  assert.equal(pack.packLayout(), 'centered');
  prefs.setPref(pack.PACK_LAYOUT_PREF, 'centered');
});

test('the layout sheets name no theme and write no tone', () => {
  for (const css of [pack.PACK_LAYOUT_CSS, rows.ACTION_ROWS_CSS]) {
    assert.doesNotMatch(css, /data-ui-theme|data-plus-dress|data-plus-theme|data-ui-family/);
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|\bcolor:|background/i);
  }
});

test('the centered pack is keyed on the choice alone', () => {
  assert.match(pack.PACK_LAYOUT_CSS, /:root\[data-pack-layout="centered"\] \.pack-shell \.pack \{ display: grid/);
  assert.doesNotMatch(pack.PACK_LAYOUT_CSS, /data-pack-layout="side"/);
});

test('a bar of buttons is even columns, and the Grimoire no longer lays it out', () => {
  assert.match(rows.ACTION_ROWS_CSS, /:is\(\.acts, \.sb-acts, \.px-sheetdoors\):not\(\[hidden\]\):has\(/);
  assert.match(rows.ACTION_ROWS_CSS, /grid-template-columns: repeat\(auto-fit/);
  assert.ok(rows.ROW_BUTTONS.length > 5);
  assert.ok(!rows.ROW_BUTTONS.some((s) => /doorbtn|packtab/.test(s)));
  assert.doesNotMatch(GRIMOIRE_CSS, /\.px-sheetdoors\):not\(\[hidden\]\):has\(> \[data-grim-on\]/);
});

test('the crafting window dresses its pieces in kit roles', async () => {
  const { dress } = await import('../src/ui/craftWindow.js');
  assert.equal(dress('cw-btn cw-primary'), 'cw-btn ui-btn cw-primary ui-btn--primary');
  assert.equal(dress('cw-chip cw-on'), 'cw-chip ui-btn ui-btn--quiet cw-on on');
  assert.equal(dress('cw-tab'), 'cw-tab ui-tab');
  assert.equal(dress('cw-search', 'select'), 'cw-search ui-input ui-select');
  assert.equal(dress('cw-card cw-ws'), 'cw-card ui-panel cw-ws');
  assert.equal(dress('cw-plain'), 'cw-plain');
});
