// Run: node --test tools/skinLooksRuntime.test.mjs
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cs from '../src/characters/customSkins.js';
import { createSkinLooks, currentSkinLooks, setCurrentSkinLooks, SKIN_SETTLE_MS } from '../src/characters/skinLooks.js';

const H = 'sk-111111111111', D = 'sk-222222222222', I = 'sk-333333333333';
const NONE = { beast: false, swim: false, ride: false, drawn: false, rest: false, inside: false, dungeon: false, town: false, night: false };

function mem() { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); } }; }
/** A fake account door: looks per character; `fail` makes the looks door reject. */
function door(looks, o = {}) {
  const skinGets = [];
  return {
    skinGets,
    io: () => ({
      base: 'http://x',
      fetch: async (url, init) => {
        const body = init?.body ? JSON.parse(init.body) : {};
        const u = String(url);
        if (u.endsWith('/v1/skins/mine')) return { ok: true, status: 200, json: async () => ({ worn: null, skins: [H, D, I].map((id) => ({ id, name: id, status: 'approved' })) }) };
        if (u.includes('/looks/get')) { if (o.fail) throw new Error('down'); if (o.delay) await new Promise((r) => setTimeout(r, o.delay)); return { ok: true, status: 200, json: async () => looks[body.character] ?? { default: null, rules: {} } }; }
        if (u.includes('/looks/set')) { looks[body.character] = { default: body.default, rules: body.rules }; return { ok: true, status: 200, json: async () => ({ ok: true, default: body.default, rules: body.rules }) }; }
        if (u.endsWith('/v1/skins/get')) { skinGets.push(body.id); return { ok: false, status: 404, json: async () => ({ error: 'skin-gone' }) }; }
        return { ok: false, status: 404, json: async () => ({ error: 'not-found' }) };
      },
    }),
  };
}
const flush = () => new Promise((r) => setTimeout(r, 5));
async function make(looks, { sit = {}, char = 'c1', storage = mem(), fail = false, delay = 0 } = {}) {
  const d = door(looks, { fail, delay });
  await cs.connectSkins(d.io);
  const s = { ...NONE, ...sit }, c = { id: char }, t = { ms: 0 };
  const lk = createSkinLooks({ io: d.io, character: () => c.id, situation: () => s, now: () => t.ms, storage });
  return { lk, s, c, t, storage, d };
}

beforeEach(() => { cs._resetSkinsForTests(); setCurrentSkinLooks(null); });

/** Loads c1 with `drawn: D`, applies the first (plain) look, then counts look changes. */
async function settled() {
  const m = await make({ c1: { default: null, rules: { drawn: D } } });
  m.lk.tick(); await flush(); m.lk.tick();
  const seen = []; cs.onSkinsChange(() => { seen.push(cs.lookSkinId()); });
  return { ...m, seen };
}

test('an even number of quick toggles changes nothing', async () => {
  const { lk, s, t, seen } = await settled();
  for (let i = 0; i < 4; i++) { t.ms = 5000 + i * 300; s.drawn = !s.drawn; lk.tick(); }
  assert.equal(s.drawn, false);
  for (t.ms = 5900; t.ms <= 12000; t.ms += 100) lk.tick();
  assert.deepEqual(seen, []);
  assert.equal(cs.lookSkinId(), null);
});

test('an odd number of quick toggles changes once, after the last has held', async () => {
  const { lk, s, t, seen } = await settled();
  for (let i = 0; i < 5; i++) { t.ms = 5000 + i * 300; s.drawn = !s.drawn; lk.tick(); }
  assert.equal(s.drawn, true);
  t.ms = 6200 + SKIN_SETTLE_MS - 1; lk.tick();
  assert.deepEqual(seen, []);
  t.ms = 6200 + SKIN_SETTLE_MS; lk.tick();
  assert.deepEqual(seen, [D]);
  for (t.ms = 8300; t.ms <= 12000; t.ms += 100) lk.tick();
  assert.deepEqual(seen, [D]);
});

test('a hand pick and returning to rules apply immediately', async () => {
  const { lk, t, seen } = await settled();
  t.ms = 5000; lk.pickByHand(H);
  assert.deepEqual(seen, [H]);
  t.ms = 5100; lk.followRules();
  assert.deepEqual(seen, [H, null]);
});

test('a hand pick holds until the situation changes', async () => {
  const { lk, s, t } = await make({ c1: { default: null, rules: { inside: I } } }, { sit: { town: true } });
  lk.tick(); await flush();
  lk.pickByHand(H);
  for (let i = 1; i <= 3; i++) { t.ms = i * 3000; lk.tick(); assert.equal(lk.state().id, H); }
  s.drawn = true; lk.tick();
  assert.equal(lk.state().why, 'hand');
  s.town = false; s.inside = true; t.ms = 20000; lk.tick();
  assert.equal(lk.state().id, I);
  assert.equal(lk.state().why, 'inside');
});

test('a hand pick that is no longer approved is dropped', async () => {
  const { lk } = await make({ c1: { default: D, rules: {} } });
  lk.tick(); await flush();
  lk.pickByHand('sk-999999999999'); lk.tick();
  assert.equal(lk.state().why, 'default');
});

test('falls back to the cached copy', async () => {
  const storage = mem();
  storage.setItem('bunnyfall.skinLooks.c1', JSON.stringify({ default: D, rules: { swim: I } }));
  const { lk } = await make({}, { storage, fail: true });
  lk.tick(); await flush();
  assert.deepEqual(lk.state().rules, { swim: I });
  assert.equal(lk.state().defaultSkin, D);
});

test('a new character starts fresh', async () => {
  const { lk, c } = await make({ c1: { default: null, rules: { town: D } }, c2: { default: null, rules: { town: I } } }, { sit: { town: true } });
  lk.tick(); await flush();
  lk.pickByHand(H);
  assert.equal(lk.state().id, H);
  c.id = 'c2'; lk.tick(); await flush(); lk.tick();
  assert.deepEqual(lk.state().rules, { town: I });
  assert.equal(lk.state().id, I);
});

test('prefetches rule skins and caches the load', async () => {
  const { lk, storage, d } = await make({ c1: { default: D, rules: { swim: I } } });
  lk.tick(); await flush();
  assert.deepEqual([...d.skinGets].sort(), [D, I].sort());
  assert.deepEqual(JSON.parse(storage.getItem('bunnyfall.skinLooks.c1')), { default: D, rules: { swim: I } });
});

test('save stores, caches and applies new rules', async () => {
  const looks = {};
  const { lk, storage } = await make(looks);
  lk.tick(); await flush();
  const r = await lk.save(D, { swim: I });
  assert.equal(r.ok, true);
  assert.deepEqual(looks.c1, { default: D, rules: { swim: I } });
  assert.deepEqual(lk.state().rules, { swim: I });
  assert.equal(JSON.parse(storage.getItem('bunnyfall.skinLooks.c1')).default, D);
});

test('the current slot holds the runtime', async () => {
  const { lk } = await make({});
  assert.equal(currentSkinLooks(), null);
  setCurrentSkinLooks(lk);
  assert.equal(currentSkinLooks(), lk);
});

test('a cached copy gives the right look on the first tick, with one change', async () => {
  const storage = mem();
  storage.setItem('bunnyfall.skinLooks.c1', JSON.stringify({ default: null, rules: { town: D } }));
  const { lk } = await make({ c1: { default: null, rules: { town: D } } }, { storage, sit: { town: true } });
  let n = 0, last = cs.lookSkinId(); cs.onSkinsChange(() => { if (cs.lookSkinId() !== last) { last = cs.lookSkinId(); n++; } });
  lk.tick();
  assert.equal(cs.lookSkinId(), D);
  await flush(); lk.tick();
  assert.equal(n, 1);
});

test('with no cache the first apply waits for the load, then changes once', async () => {
  const { lk, t } = await make({ c1: { default: null, rules: { town: D } } }, { sit: { town: true }, delay: 30 });
  let n = 0, last = cs.lookSkinId(); cs.onSkinsChange(() => { if (cs.lookSkinId() !== last) { last = cs.lookSkinId(); n++; } });
  lk.tick(); t.ms = 10; lk.tick();
  assert.equal(n, 0);
  await new Promise((r) => setTimeout(r, 60));
  lk.tick();
  assert.equal(n, 1);
  assert.equal(cs.lookSkinId(), D);
});

test('nothing is applied until the account skins are known, then the rule skin once', async () => {
  const storage = mem();
  storage.setItem('bunnyfall.skinLooks.c1', JSON.stringify({ default: null, rules: { town: D } }));
  const d = door({ c1: { default: null, rules: { town: D } } });
  let answer;
  const gate = new Promise((r) => { answer = r; });
  const io = () => { const inner = d.io(); return { ...inner, fetch: async (url, init) => { if (String(url).endsWith('/v1/skins/mine')) await gate; return inner.fetch(url, init); } }; };
  const known = cs.connectSkins(io);
  assert.equal(cs.skinsKnown(), false);
  const s = { ...NONE, town: true }, t = { ms: 0 };
  const lk = createSkinLooks({ io, character: () => 'c1', situation: () => s, now: () => t.ms, storage });
  const seen = []; cs.onSkinsChange(() => { seen.push(cs.lookSkinId()); });
  lk.tick(); await flush(); t.ms = 500; lk.tick();
  assert.equal(cs.lookSkinKnown(), false);
  answer(); await known;
  assert.equal(cs.skinsKnown(), true);
  t.ms = 600; lk.tick();
  assert.equal(cs.lookSkinId(), D);
  assert.deepEqual(seen.filter((x) => x !== null), [D]);
  assert.equal(seen.at(-1), D);
});

test('a failed skins refresh still counts as known', async () => {
  assert.equal(cs.skinsKnown(), false);
  await cs.connectSkins(() => ({ base: 'http://x', fetch: async () => { throw new Error('down'); } }));
  assert.equal(cs.skinsKnown(), true);
  cs._resetSkinsForTests();
  assert.equal(cs.skinsKnown(), false);
});
