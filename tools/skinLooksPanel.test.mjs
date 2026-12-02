import test from 'node:test';
import assert from 'node:assert/strict';
import { reasonLabel } from '../src/ui/skinLooksPanel.js';

test('reasonLabel words every reason', () => {
  assert.equal(reasonLabel('ride'), 'Riding');
  assert.equal(reasonLabel('hand'), 'Picked by hand');
  assert.equal(reasonLabel('usual'), 'The usual paperdoll');
  assert.equal(reasonLabel('dungeon'), 'In a dungeon');
});

import { createSaveQueue } from '../src/ui/skinLooksPanel.js';

const gate = () => { let go; const p = new Promise((r) => { go = r; }); return { p, go }; };

test('queue runs saves one at a time and the second carries both changes', async () => {
  const sent = []; const gates = [];
  const q = createSaveQueue(async (p) => { sent.push(p); const g = gate(); gates.push(g); await g.p; return { ok: true }; });
  const a = q.push({ rules: { swim: 'a' } });
  const b = q.push({ rules: { swim: 'a', ride: 'b' } });
  await Promise.resolve();
  assert.equal(sent.length, 1);
  gates[0].go();
  await a;
  await new Promise((r) => setImmediate(r));
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[1], { rules: { swim: 'a', ride: 'b' } });
  gates[1].go();
  assert.equal((await b).ok, true);
});

test('queue sends only the last of several pushes made during one save', async () => {
  const sent = []; const gates = [];
  const q = createSaveQueue(async (p) => { sent.push(p); const g = gate(); gates.push(g); await g.p; return { ok: true }; });
  const first = q.push(1);
  const rest = [q.push(2), q.push(3), q.push(4)];
  gates[0].go(); await first;
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(sent, [1, 4]);
  gates[1].go();
  await Promise.all(rest);
});

test('queue turns a thrown save into a refusal', async () => {
  const q = createSaveQueue(async () => { throw new Error('x'); });
  assert.deepEqual(await q.push(1), { ok: false, error: 'network' });
});

import { pruneLooks } from '../src/ui/skinLooksPanel.js';

const A = 'sk-aaaaaaaaaaaa', B = 'sk-bbbbbbbbbbbb', GONE = 'sk-999999999999';

test('pruneLooks drops ids that are no longer approved and keeps the rest', () => {
  assert.deepEqual(pruneLooks({ defaultSkin: GONE, rules: { swim: A, ride: GONE, town: B } }, [A, B]), { defaultSkin: null, rules: { swim: A, town: B } });
  assert.deepEqual(pruneLooks({ defaultSkin: A, rules: {} }, [A]), { defaultSkin: A, rules: {} });
  assert.deepEqual(pruneLooks({ defaultSkin: A, rules: { swim: B } }, []), { defaultSkin: null, rules: {} });
});

test('pruneLooks leaves the looks alone while the approved list is unknown', () => {
  const work = { defaultSkin: GONE, rules: { ride: GONE } };
  assert.deepEqual(pruneLooks(work, null), { defaultSkin: GONE, rules: { ride: GONE } });
});

import { openSkinLooks, closeSkinLooks, skinLooksOpen } from '../src/ui/skinLooksPanel.js';

/** Just enough of a document for the Looks window's frame. */
function stubDoc() {
  const listeners = [];
  const node = (tag) => {
    const n = {
      tag, id: '', className: '', textContent: '', kids: [], parent: null, focused: false, style: {},
      append(...k) { for (const c of k) { if (typeof c === 'object') { c.parent = n; n.kids.push(c); } } },
      replaceChildren(...k) { n.kids = []; n.append(...k); },
      remove() { if (n.parent) { n.parent.kids.splice(n.parent.kids.indexOf(n), 1); n.parent = null; } },
      get isConnected() { let p = n; while (p.parent) p = p.parent; return p === doc.root; },
      addEventListener() {}, focus() { n.focused = true; },
    };
    return n;
  };
  const doc = {
    root: node('html'),
    createElement: node,
    getElementById(id) { const f = (n) => (n.id === id ? n : n.kids.map(f).find(Boolean)); return f(doc.root) ?? null; },
    defaultView: {
      addEventListener: (type, f, cap) => { listeners.push({ type, f, cap }); },
      removeEventListener: (type, f, cap) => { const i = listeners.findIndex((l) => l.type === type && l.f === f && l.cap === cap); if (i >= 0) listeners.splice(i, 1); },
    },
    listeners,
    press(key) { const e = { key, stopped: false, prevented: false, stopPropagation() { e.stopped = true; }, preventDefault() { e.prevented = true; } }; for (const l of [...listeners]) if (l.type === 'keydown') l.f(e); return e; },
  };
  doc.head = node('head'); doc.body = node('body'); doc.root.append(doc.head, doc.body);
  return doc;
}
const windows = (doc) => doc.body.kids.filter((k) => k.className === 'bf-skinwin');

test('opening the Looks window again returns the open one', () => {
  const doc = stubDoc();
  const a = openSkinLooks({ looks: null, doc });
  const b = openSkinLooks({ looks: null, doc });
  assert.equal(b, a);
  assert.equal(windows(doc).length, 1);
  assert.equal(a.focused, true);
  closeSkinLooks();
});

test('Escape closes the Looks window and goes no further', () => {
  const doc = stubDoc();
  openSkinLooks({ looks: null, doc });
  assert.equal(skinLooksOpen(), true);
  assert.equal(doc.listeners.some((l) => l.type === 'keydown' && l.cap === true), true);
  const e = doc.press('Escape');
  assert.equal(e.stopped, true);
  assert.equal(windows(doc).length, 0);
  assert.equal(skinLooksOpen(), false);
  assert.equal(doc.listeners.length, 0);
  assert.equal(doc.press('Escape').stopped, false);
});

test('closeSkinLooks shuts the window', () => {
  const doc = stubDoc();
  openSkinLooks({ looks: null, doc });
  closeSkinLooks();
  assert.equal(windows(doc).length, 0);
  assert.equal(doc.listeners.length, 0);
  closeSkinLooks();
});

test('the window brings its own styles', () => {
  const doc = stubDoc();
  openSkinLooks({ looks: null, doc });
  assert.ok(doc.head.kids.some((s) => s.textContent.includes('.bf-skinwin')));
  closeSkinLooks();
});
