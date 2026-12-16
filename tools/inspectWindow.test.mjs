// RP7: the inspect window leads with the portrait and the story (ui/profileWindow.js, rp/rpPortrait.js). The profile
// itself is hidden from a blocked reader on the server (tools/rpProfileBlock.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfileWindow, profileView, setProfileStoryTab, setProfilePortrait } from '../src/ui/profileWindow.js';
import { portraitPixels } from '../src/rp/rpPortrait.js';

function fakeDoc() {
  const node = (tag) => {
    const n = { tag, className: '', id: '', textContent: '', children: [], dataset: {}, style: {}, type: '',
      append(...c) { n.children.push(...c); }, prepend(...c) { n.children.unshift(...c); }, replaceChildren(...c) { n.children = [...c]; },
      setAttribute() {}, addEventListener() {}, remove() {}, focus() {} };
    return n;
  };
  const byId = new Map();
  const body = node('body'), head = node('head');
  return { createElement: node, createElementNS: (_ns, tag) => node(tag), getElementById: (id) => byId.get(id) ?? null, head, body };
}
const classesIn = (n, out = []) => { if (n?.className) out.push(n.className); for (const c of n?.children ?? []) classesIn(c, out); return out; };
const win = { addEventListener() {}, removeEventListener() {} };

test('with a story, the window opens on it and the portrait heads the card', () => {
  const doc = fakeDoc();
  setProfileStoryTab((_id, d) => { const s = d.createElement('div'); s.className = 'story-body'; return s; });
  setProfilePortrait((_id, d) => { const p = d.createElement('canvas'); p.className = 'dfprofile-portrait'; return p; });
  const w = createProfileWindow({ doc, win });
  assert.ok(w.show('peer1', profileView({ name: 'Ann', state: 'answered' })));
  const card = w.root.children[0];
  const head = card.children[0];
  assert.equal(head.className, 'dfprofile-head');
  assert.equal(head.children[0].className, 'dfprofile-portrait', 'the portrait comes first');
  const all = classesIn(card);
  assert.ok(all.includes('story-body'), 'the story is shown');
  assert.ok(!all.includes('dfprofile-sheet'), 'the stat sheet is not');
  const tabs = card.children.find((c) => c.className === 'dfprofile-tabs');
  assert.equal(tabs.children[0].textContent, 'Story', 'the Story tab comes first');
  assert.match(tabs.children[0].className, /\bon\b/);
  w.destroy();
});

test('without a story, the card shows the sheet as before; asked for the card, it shows the card', () => {
  const doc = fakeDoc();
  setProfileStoryTab(null);
  setProfilePortrait(null);
  const w = createProfileWindow({ doc, win });
  w.show('peer2', profileView({ name: 'Bea', state: 'answered' }));
  assert.ok(classesIn(w.root).includes('dfprofile-sheet'));
  setProfileStoryTab((_id, d) => { const s = d.createElement('div'); s.className = 'story-body'; return s; });
  w.show('peer3', profileView({ name: 'Cid', state: 'answered' }), { tab: 'card' });
  assert.ok(classesIn(w.root).includes('dfprofile-sheet'));
  setProfileStoryTab(null);
  w.destroy();
});

test('portrait pixels are composed once per look and kept', async () => {
  let n = 0;
  const compose = async () => { n++; return { width: 1, height: 1, rgba: new Uint8Array(4) }; };
  const look = { race: 'Nord', gender: 'male', faceIndex: 3, items: [] };
  await portraitPixels(look, compose);
  await portraitPixels({ ...look }, compose);
  assert.equal(n, 1);
  await portraitPixels({ ...look, faceIndex: 4 }, compose);
  assert.equal(n, 2);
});
