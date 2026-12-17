// U4: one close stack. The layer stack's first hearing (window capture, installed before any window's listener)
// decides Escape and Tab by the newest piece: a kit layer or a window registered with registerOverlay.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};

const { openLayer, installCloseStack, closeAllLayers } = await import('../src/ui/kit/layerStack.js');
const { registerOverlay, overlayOpen, clearOverlays } = await import('../src/ui/enhancedOverlays.js');

// A page with a window and a document, each holding capture listeners in the order they were added.
function fakePage() {
  const make = () => {
    const ls = [];
    return { ls, addEventListener(type, fn) { ls.push({ type, fn }); }, removeEventListener(type, fn) { const i = ls.findIndex((l) => l.type === type && l.fn === fn); if (i >= 0) ls.splice(i, 1); } };
  };
  const win = make(), doc = make();
  Object.assign(doc, { activeElement: null, defaultView: { matchMedia: () => ({ matches: false }) }, documentElement: { dataset: {} } });
  doc.body = node(doc); doc.body.isConnected = true;
  win.document = doc;
  // Window capture listeners first, then the document's; a stop ends the walk.
  const press = (k, { target = null, repeat = false } = {}) => {
    const e = { key: k, code: k, target, repeat, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, prevented: false, stopped: false,
      preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, stopPropagation() { this.stopped = true; } };
    for (const l of [...win.ls, ...doc.ls]) { if (l.type !== 'keydown') continue; l.fn(e); if (e.stopped) break; }
    return e;
  };
  return { win, doc, press };
}
function node(doc) {
  const n = {
    ownerDocument: doc, style: {}, dataset: {}, children: [], parent: null, isConnected: false, nodeType: 1,
    setAttribute() {}, getAttribute: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    contains(x) { return x === n || n.children.some((c) => c.contains?.(x)); },
    append(...kids) { for (const k of kids) { n.children.push(k); k.parent = n; k.isConnected = true; } },
    remove() { if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n); n.parent = null; n.isConnected = false; },
  };
  return n;
}
// An older window: registered, with its own Escape listener in window capture that steps back once, then closes.
function oldWindow(page, { steps = 0, tabCloses = true } = {}) {
  const w = { open: true, steps, heard: 0 };
  const close = () => { w.open = false; off(); page.win.removeEventListener('keydown', onKey, true); };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    w.heard++;
    e.stopPropagation();
    if (w.steps > 0) { w.steps--; return; }
    close();
  };
  page.win.addEventListener('keydown', onKey, true);
  const off = registerOverlay(close, { tabCloses });
  return w;
}
const fresh = () => { clearOverlays(); const p = fakePage(); installCloseStack(p.win); return p; };
const kitLayer = (p, o = {}) => openLayer({ node: node(p.doc), ...o });

test('the first hearing is installed once per window', () => {
  const p = fakePage();
  assert.equal(installCloseStack(p.win), true);
  assert.equal(installCloseStack(p.win), false);
  assert.equal(p.win.ls.filter((l) => l.type === 'keydown').length, 1);
});

test('Escape closes a kit dialog over an older window, and only the dialog', () => {
  const p = fresh();
  const pack = oldWindow(p);
  const dialog = kitLayer(p, { modal: true });
  p.press('Escape');
  assert.equal(dialog.isOpen(), false);
  assert.equal(pack.open, true);
  assert.equal(pack.heard, 0, 'the pack never heard the dialog\'s Escape');
  p.press('Escape');
  assert.equal(pack.open, false);
  closeAllLayers(p.doc);
});

test('an older window over a kit window hears its own Escape and steps back before closing', () => {
  const p = fresh();
  const board = kitLayer(p);
  const pack = oldWindow(p, { steps: 1 });
  p.press('Escape');
  assert.equal(pack.open, true, 'the first Escape steps back inside the pack');
  assert.equal(board.isOpen(), true);
  p.press('Escape');
  assert.equal(pack.open, false);
  assert.equal(board.isOpen(), true, 'the kit window under it stays');
  p.press('Escape');
  assert.equal(board.isOpen(), false);
});

test('a kit window that also registers is closed by Escape whichever it did first', () => {
  for (const registerFirst of [true, false]) {
    const p = fresh();
    let win = null, off = null;
    const close = () => { off?.(); win?.close('closed'); };
    if (registerFirst) off = registerOverlay(close);
    win = kitLayer(p, { modal: true, onClose: () => { off?.(); } });
    if (!registerFirst) off = registerOverlay(close);
    p.press('Escape');
    assert.equal(win.isOpen(), false, `register first: ${registerFirst}`);
    assert.equal(overlayOpen(), false);
  }
});

test('a layer whose onClose refuses stays, and its step runs', () => {
  const p = fresh();
  let steps = 1;
  const w = kitLayer(p, { onClose: (why) => { if (why === 'escape' && steps > 0) { steps--; return false; } return undefined; } });
  p.press('Escape');
  assert.equal(w.isOpen(), true);
  assert.equal(steps, 0);
  p.press('Escape');
  assert.equal(w.isOpen(), false);
});

test('Tab closes the newest window that takes it, and never one under a modal dialog', () => {
  const p = fresh();
  const pack = oldWindow(p);
  const dialog = kitLayer(p, { modal: true });
  p.press('Tab');
  assert.equal(pack.open, true, 'Tab under a modal dialog leaves the pack');
  assert.equal(dialog.isOpen(), true, 'a dialog does not close on Tab');
  dialog.close();
  p.press('Tab');
  assert.equal(pack.open, false, 'Tab closes the pack once it is on top');
  const board = kitLayer(p);
  p.press('Tab');
  assert.equal(board.isOpen(), false, 'a kit window that is not modal closes on Tab');
});

test('Tab spares a window that did not ask for it, and text fields keep their Tab', () => {
  const p = fresh();
  const map = oldWindow(p, { tabCloses: false });
  p.press('Tab');
  assert.equal(map.open, true);
  const pack = oldWindow(p);
  p.press('Tab', { target: { tagName: 'INPUT' } });
  assert.equal(pack.open, true);
  p.press('Tab', { repeat: true });
  assert.equal(pack.open, true, 'a held Tab closes nothing more');
  p.press('Tab');
  assert.equal(pack.open, false);
  clearOverlays();
});

test('a layer with escape off keeps its Escape (the name window)', () => {
  const p = fresh();
  const pack = oldWindow(p);
  const names = kitLayer(p, { modal: true, escape: false });
  p.press('Escape');
  assert.equal(names.isOpen(), true);
  assert.equal(pack.open, true, 'the pack under it heard nothing');
  names.close();
  clearOverlays();
});

test('a kit window brought to the front is the newest again', () => {
  const p = fresh();
  const board = kitLayer(p);
  const pack = oldWindow(p);
  board.toFront();
  p.press('Escape');
  assert.equal(board.isOpen(), false);
  assert.equal(pack.open, true);
  clearOverlays();
});

test('Tab still closes a kit window that registers after it opens (the notice board, the counters)', () => {
  const p = fresh();
  let off = null;
  const win = kitLayer(p, { modal: true, onClose: () => { off?.(); } });
  off = registerOverlay(() => { off?.(); win.close('closed'); });
  p.press('Tab');
  assert.equal(win.isOpen(), false);
  assert.equal(overlayOpen(), false);
});
