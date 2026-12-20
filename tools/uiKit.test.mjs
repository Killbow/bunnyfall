// The interface kit: the role table, the ladder, motion, the layer stack, the busy hold and the token codemod.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};

const { UI, KIT_ROLES, withKitRoles } = await import('../src/ui/kit/roles.js');
const { Z, Z_CSS, LAYERS_PER_RUNG } = await import('../src/ui/kit/layers.js');
const { MOTIONS, MOTION_CSS, motionReduced, applyMotion, play } = await import('../src/ui/kit/motion.js');
const { KIT_CSS } = await import('../src/ui/kit/kitCss.js');
const { openLayer, openLayerCount, topLayer, closeAllLayers } = await import('../src/ui/kit/layerStack.js');
const { holdBusy } = await import('../src/ui/kit/kit.js');
const { FRAME_ROLES, frameCss, STATES_CSS } = await import('../src/ui/enhancedFrame.js');
const { contextCss } = await import('../src/ui/theme/themeManager.js');
const { TOKEN_NAMES } = await import('../src/ui/theme/tokens.js');
const prefs = await import('../src/ui/uiPrefs.js');
const { tokenizeValue, tokenizeCss, tokenizeSource } = await import('./uiTokenize.mjs');

// The least of a page the layer stack needs.
function fakeDoc({ reduced = false } = {}) {
  const listeners = new Map();
  const doc = {
    activeElement: null,
    defaultView: { matchMedia: () => ({ matches: reduced }), setTimeout: (fn) => { fn(); return 0; } },
    documentElement: { dataset: {} },
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    fire(type, e) { for (const fn of [...(listeners.get(type) ?? [])]) fn(e); },
    count: (type) => listeners.get(type)?.size ?? 0,
  };
  doc.body = fakeNode(doc);
  doc.body.isConnected = true;
  return doc;
}
function fakeNode(doc) {
  const attrs = new Map();
  const node = {
    ownerDocument: doc, style: {}, dataset: {}, children: [], parent: null, isConnected: false, nodeType: 1,
    setAttribute: (k, v) => { attrs.set(k, String(v)); }, getAttribute: (k) => attrs.get(k) ?? null,
    removeAttribute: (k) => { attrs.delete(k); },
    addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    contains(x) { return x === node || node.children.some((c) => c.contains?.(x)); },
    append(...kids) { for (const k of kids) { node.children.push(k); k.parent = node; k.isConnected = node.isConnected; } },
    remove() { if (node.parent) node.parent.children = node.parent.children.filter((c) => c !== node); node.parent = null; node.isConnected = false; },
    get offsetWidth() { return 0; },
  };
  return node;
}
const key = (k, target = null) => ({ key: k, code: k, target, stopped: false, prevented: false,
  preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, stopPropagation() {} });

test('every kit role is in the frame table, so every theme paints it', () => {
  for (const [role, sels] of Object.entries(KIT_ROLES)) for (const sel of sels) assert.ok(FRAME_ROLES[role].includes(sel), `${sel} in ${role}`);
  const folded = withKitRoles({ window: ['.old-win'], extra: ['.x'] });
  assert.deepEqual(folded.window, ['.old-win', '.ui-window']);
  assert.deepEqual(folded.extra, ['.x']);
  assert.deepEqual(folded.button, [...KIT_ROLES.button]);
  assert.equal(UI.window, 'ui-window');
  const css = frameCss();
  for (const cls of ['.ui-window', '.ui-btn', '.ui-tab', '.ui-row']) assert.ok(css.includes(cls), cls);
});

test('the kit and the shared states read tokens only, and only tokens that exist', () => {
  for (const [name, css] of [['KIT_CSS', KIT_CSS], ['MOTION_CSS', MOTION_CSS], ['STATES_CSS', STATES_CSS]]) {
    assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(css), false, `${name} holds a literal colour`);
    for (const m of css.matchAll(/var\(\s*(--ui-[a-z0-9-]+)\s*\)/g)) {
      assert.ok(TOKEN_NAMES.includes(m[1]) || m[1].startsWith('--ui-z-') || css.includes(`${m[1]}:`), `${name} reads ${m[1]}`);
    }
  }
});

test('the ladder rises in the order a player expects, and its names reach the sheet', () => {
  const order = ['world', 'hud', 'hudOver', 'window', 'windowOver', 'ghost', 'picker', 'modal', 'menu', 'tip', 'toast', 'system'];
  assert.deepEqual(Object.keys(Z), order);
  for (let i = 1; i < order.length; i++) assert.ok(Z[order[i]] > Z[order[i - 1]], order[i]);
  assert.ok(Z_CSS.includes('--ui-z-hud-over: 20;'));
  assert.ok(Z_CSS.includes('--ui-z-modal: 60;'));
  // The layers that share a rung never reach the next one. (The ghost is one afterimage, never a stack.)
  for (let i = 1; i < order.length - 1; i++) assert.ok(order[i] === 'ghost' || Z[order[i]] + LAYERS_PER_RUNG - 1 < Z[order[i + 1]], order[i]);
});

test('reduced motion comes from the pref or the system, marks the page and stills every movement', async () => {
  prefs._resetForTests();
  const quiet = fakeDoc({ reduced: true }), lively = fakeDoc();
  assert.equal(motionReduced(quiet), true);
  assert.equal(motionReduced(lively), false);
  assert.equal(applyMotion(quiet), true);
  assert.equal(quiet.documentElement.dataset.uiMotion, 'reduced');
  assert.equal(applyMotion(lively), false);
  assert.equal(lively.documentElement.dataset.uiMotion, undefined);
  prefs.setPref('reducedMotion', true);
  assert.equal(applyMotion(lively), true);
  assert.equal(lively.documentElement.dataset.uiMotion, 'reduced');
  const el = fakeNode(lively);
  assert.equal(await play(el, 'pop'), false, 'no movement plays while motion is reduced');
  assert.equal(el.dataset.uiAnim, undefined);
  prefs.setPref('reducedMotion', false);
  assert.equal(applyMotion(lively), false);
  assert.equal(lively.documentElement.dataset.uiMotion, undefined);
  assert.equal(await play(el, 'no-such-movement'), false);
  assert.equal(await play(el, 'pop'), true);
  assert.equal(el.dataset.uiAnim, undefined, 'the mark is taken off when the movement ends');
  for (const name of MOTIONS) assert.ok(MOTION_CSS.includes(`[data-ui-anim="${name}"]`), name);
  assert.match(MOTION_CSS, /:root\[data-ui-motion="reduced"\] \{ --ui-dur-fast: 0ms; --ui-dur: 0ms; --ui-dur-slow: 0ms; \}/);
});

test('Escape closes the top layer only, once, and the listeners leave with the last layer', () => {
  const doc = fakeDoc();
  const closed = [];
  const a = openLayer({ node: fakeNode(doc), onClose: (why) => { closed.push(`a:${why}`); } });
  const b = openLayer({ node: fakeNode(doc), modal: true, onClose: (why) => { closed.push(`b:${why}`); } });
  assert.equal(openLayerCount(doc), 2);
  assert.equal(doc.count('keydown'), 1, 'one listener a page, however many layers');
  assert.equal(topLayer(doc), b);
  assert.equal(b.node.getAttribute('aria-modal'), 'true');
  assert.equal(b.node.getAttribute('role'), 'dialog');
  assert.equal(b.node.style.zIndex, String(Z.modal));
  assert.equal(a.node.style.zIndex, String(Z.window));

  const esc = key('Escape');
  doc.fire('keydown', esc);
  assert.deepEqual(closed, ['b:escape']);
  assert.equal(esc.stopped, true, 'what is under the layer, the pause menu included, does not hear this Escape');
  assert.equal(a.isOpen(), true);
  assert.equal(b.close(), false, 'a closed layer does not close twice');
  doc.fire('keydown', key('Escape'));
  assert.deepEqual(closed, ['b:escape', 'a:escape']);
  assert.equal(openLayerCount(doc), 0);
  assert.equal(doc.count('keydown'), 0);
  assert.equal(doc.count('pointerdown'), 0);
});

test('a modal layer keeps the game\'s keys, a refusing layer stays, and a scene change clears the rest', () => {
  const doc = fakeDoc();
  let keep = true;
  const stubborn = openLayer({ node: fakeNode(doc), modal: true, onClose: () => (keep ? false : undefined) });
  const menu = openLayer({ node: fakeNode(doc), rung: 'menu', outside: true });
  assert.equal(menu.node.style.zIndex, String(Z.menu));
  doc.fire('pointerdown', { target: fakeNode(doc) });
  assert.equal(menu.isOpen(), false, 'a press outside closes a menu');
  const game = key('w', fakeNode(doc));
  doc.fire('keydown', game);
  assert.equal(game.stopped, true, 'a key pressed outside a modal layer does not reach the game');
  assert.equal(closeAllLayers(doc), 0);
  assert.equal(stubborn.isOpen(), true);
  keep = false;
  assert.equal(closeAllLayers(doc), 1);
  assert.equal(openLayerCount(doc), 0);
});

test('layers that share a rung stack in the order they opened, and toFront reorders them', () => {
  const doc = fakeDoc();
  const a = openLayer({ node: fakeNode(doc) }), b = openLayer({ node: fakeNode(doc) });
  assert.equal(Number(b.node.style.zIndex), Number(a.node.style.zIndex) + 1);
  a.toFront();
  assert.equal(topLayer(doc), a);
  assert.equal(Number(a.node.style.zIndex), Number(b.node.style.zIndex) + 1);
  closeAllLayers(doc);
});

test('a control stays busy until its request answers, so one press sends one request', async () => {
  const doc = fakeDoc({ reduced: true });
  const btn = fakeNode(doc);
  let answer;
  const held = holdBusy(btn, new Promise((resolve) => { answer = resolve; }));
  assert.equal(btn.getAttribute('aria-busy'), 'true');
  answer('ok');
  assert.equal(await held, 'ok');
  assert.equal(btn.getAttribute('aria-busy'), null);
  await assert.rejects(holdBusy(btn, Promise.reject(new Error('refused'))), /refused/);
  assert.equal(btn.getAttribute('aria-busy'), null, 'a refusal frees the control too');
});

test('a page with selectors of its own gets the same token contexts as the game', () => {
  const css = contextCss({ page: ['.card'], control: ['.card button'] });
  assert.ok(css.includes(':root[data-ui-theme="bunnyfall-grimoire"] :is(.card)'));
  assert.ok(css.includes(':root[data-ui-theme="grimoire"] :is(.card button)'));
  assert.equal(css.includes('data-ui-theme="enhanced"'), false, 'a stone theme has one context: nothing to set back');
  assert.equal(contextCss({}), '');
});

test('the codemod moves a tone by what it is used for, and leaves what it does not know', () => {
  assert.equal(tokenizeValue('color', '#e9e4d9'), 'var(--ui-text)');
  assert.equal(tokenizeValue('border', '1px solid #2b323b'), '1px solid var(--ui-line)');
  assert.equal(tokenizeValue('background', '#2b323b'), 'var(--ui-line)');
  assert.equal(tokenizeValue('color', '#2b323b'), '#2b323b', 'a line tone used as a word has no token');
  assert.equal(tokenizeValue('text-shadow', '1px 1px 0 #050608'), '1px 1px 0 var(--ui-text-edge)');
  assert.equal(tokenizeValue('box-shadow', '0 0 0 1px #050608'), '0 0 0 1px var(--ui-outline)');
  assert.equal(tokenizeValue('border-color', 'rgba(192, 138, 62, .5)'), 'color-mix(in srgb, var(--ui-accent) 50%, transparent)');
  assert.equal(tokenizeValue('background', 'url(x.png) #c08a3e'), 'url(x.png) #c08a3e', 'a value with an image is left whole');
  assert.equal(tokenizeValue('width', '#e9e4d9'), '#e9e4d9');

  const { css, n } = tokenizeCss('.a { color: #e9e4d9; background: url("data:image/svg+xml,<svg fill=\'#e9e4d9\'/>"); border: 1px solid #c08a3e; }');
  assert.equal(n, 2);
  assert.ok(css.includes('color: var(--ui-text)'));
  assert.ok(css.includes("fill='#e9e4d9'"), 'a colour inside an image is sealed');

  const src = 'const A = `.a { color: #e9e4d9; }`;\nconst B = "#e9e4d9";\nconst C = `:root { --ink: #0e1013; color: #e9e4d9; }`;\n';
  const out = tokenizeSource(src);
  assert.equal(out.n, 1);
  assert.ok(out.src.includes('`.a { color: var(--ui-text); }`'));
  assert.ok(out.src.includes('const B = "#e9e4d9"'), 'only CSS written in a template string is read');
  assert.ok(out.src.includes('--ink: #0e1013; color: #e9e4d9'), 'the old names\' own block keeps its values');
  assert.equal(tokenizeSource(out.src).n, 0, 'run twice, it changes nothing more');
});

test('a press on a modal layer stays in it; a plain window lets it through', () => {
  const doc = fakeDoc();
  const heard = (node) => {
    const on = new Map();
    node.addEventListener = (type, fn) => { if (!on.has(type)) on.set(type, []); on.get(type).push(fn); };
    return (type) => { const e = { type, stopped: false, stopPropagation() { this.stopped = true; } }; for (const fn of on.get(type) ?? []) fn(e); return e.stopped; };
  };
  const modalNode = fakeNode(doc), plainNode = fakeNode(doc);
  const pressModal = heard(modalNode), pressPlain = heard(plainNode);
  const m = openLayer({ node: modalNode, modal: true });
  const p = openLayer({ node: plainNode });
  assert.equal(pressModal('mousedown'), true, 'the world under a modal window does not hear the press');
  assert.equal(pressModal('mouseup'), false, 'the release goes through, so a held button lets go');
  assert.equal(pressPlain('mousedown'), false);
  m.close(); p.close();
});

test('uiError carries one Try again button only when it can retry, and uiListState spans a list', async () => {
  const { uiError, uiListState } = await import('../src/ui/kit/kit.js');
  const mk = (doc, tag) => {
    const n = { tagName: tag.toUpperCase(), nodeType: 1, ownerDocument: doc, className: '', dataset: {}, style: {}, attrs: {}, kids: [], heard: {},
      append(...k) { this.kids.push(...k); }, setAttribute(a, v) { this.attrs[a] = v; }, getAttribute(a) { return this.attrs[a] ?? null; },
      addEventListener(e, fn) { this.heard[e] = fn; }, disabled: false, type: '', title: '' };
    return n;
  };
  const doc = { createElement: (tag) => mk(doc, tag), createTextNode: (s) => ({ nodeType: 3, text: s }) };
  let tries = 0;
  const err = uiError('The board did not load.', { onRetry: () => { tries++; }, doc });
  assert.equal(err.className, UI.empty);
  assert.equal(err.dataset.kind, 'error');
  const btn = err.kids.find((k) => k.tagName === 'BUTTON');
  assert.ok(btn, 'a retry button');
  btn.heard.click({});
  assert.equal(tries, 1);
  const shut = uiError('Closed to you.', { doc });
  assert.equal(shut.kids.some((k) => k.tagName === 'BUTTON'), false);
  const li = uiListState(shut, 'li', doc);
  assert.equal(li.tagName, 'LI');
  assert.equal(li.className, UI.listState);
  assert.match(KIT_CSS, /\.ui-liststate \{ grid-column: 1 \/ -1;/);
});
