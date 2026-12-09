// BUNNYFALL (2026-12-03, cavern boss): Vaskarra in the world (src/systems/mine/widowHost.js) - drawn where the relay's
// clock puts her, her charge and spit hurting the local player, weapons glancing off, her parts pointed at only while
// she is stuck, her theme while she is awake and near - and her bar (src/ui/widowBar.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWidowHost, WIDOW_HURT } from '../src/systems/mine/widowHost.js';
import { createWidowBar } from '../src/ui/widowBar.js';
import { newWidow, WIDOW, WIDOW_PARTS } from '../src/net/mine/mineWidowLaw.js';
import { widowPartAt } from '../src/world/mine/widowModel.js';

const FLOOR = -40;
const layout = { den: { s: 0, c: 0 }, sections: [{ chambers: [{ id: 'den', c: [0, FLOOR, 0], rx: 20, rz: 20 }] }], tunnels: [] };
const den = { c: [0, FLOOR, 0], r: 20, doors: [] };
const at = (/** @type {number} */ x, /** @type {number} */ z) => [x, FLOOR, z];

function rig({ clock = 0 } = {}) {
  const said = /** @type {string[]} */ ([]), hurts = /** @type {any[]} */ ([]), spawned = /** @type {any[]} */ ([]);
  let on = false, now = clock;
  const audio = { start: () => { on = true; }, stop: () => { on = false; }, playing: () => on };
  const ctx = { dynamicDraws: [], addTeardown() {}, spawnFoeNear: (/** @type {any[]} */ ...a) => { spawned.push(a); return Promise.resolve(null); } };
  const host = createWidowHost({
    renderer: null, ctx, layout, say: (/** @type {string} */ s) => said.push(s), hurt: (/** @type {any[]} */ ...a) => hurts.push(a), audio, clock: () => now,
  });
  return { host, said, hurts, spawned, playing: () => on, set: (/** @type {number} */ v) => { now = v; } };
}
const boss = (/** @type {any} */ o) => ({ ...newWidow(den), ...o });

test('a client whose clock is 5 s off sees her where the relay says', () => {
  const r = rig({ clock: 6000 });
  // the relay says 11 000: halfway through a roam from x -10 to x 10
  r.host.state(boss({ ph: 'roam', a: 10000, u: 12000, fx: -10, fz: 0, tx: 10, tz: 0, x: 10, z: 0, now: 11000 }));
  r.host.frame(at(0, 15), 6000);
  const p = r.host.pose();
  assert.ok(p && Math.abs(p.x) < 1e-6 && p.ph === 'roam', `${JSON.stringify(p)}`);
  r.set(6500); r.host.frame(at(0, 15), 6500);
  assert.ok(Math.abs(r.host.pose().x - 5) < 1e-6);
});

test('a charge hurts the player in her path once, and not one beside it', () => {
  const run = (/** @type {number} */ side) => {
    const r = rig({ clock: 10000 });
    r.host.state(boss({ ph: 'charge', a: 10000, u: 12000, fx: -10, fz: 0, tx: 10, tz: 0, x: 10, z: 0, yaw: Math.PI / 2, now: 10000 }));
    for (let ms = 10000; ms <= 12000; ms += 50) { r.set(ms); r.host.frame(at(0, side), ms); }
    return r.hurts;
  };
  const hit = run(0);
  assert.equal(hit.length, 1);
  assert.equal(hit[0][0], WIDOW_HURT.charge);
  assert.equal(hit[0][2], 'charge');
  assert.ok(hit[0][1].every(Number.isFinite));
  assert.equal(run(WIDOW.bodyR + 1.5).length, 0);
});

test('a spit hurts where it lands, not where the player has moved from', () => {
  const run = (/** @type {number[]} */ late) => {
    const r = rig({ clock: 10000 });
    r.host.state(boss({ ph: 'spit', a: 10000, u: 11400, x: -8, z: 0, tx: 5, tz: 5, now: 10000 }));
    r.host.frame(at(5, 5), 10000);
    r.set(10700); r.host.frame(at(5, 5), 10700);
    // the relay has moved on before this page's next frame: the spit still lands where it was aimed
    r.host.state(boss({ ph: 'roam', a: 11400, u: 14000, fx: -8, fz: 0, tx: -8, tz: 0, x: -8, z: 0, now: 11400 }));
    r.set(11500); r.host.frame(at(late[0], late[1]), 11500);
    r.set(11600); r.host.frame(at(late[0], late[1]), 11600);
    return r.hurts;
  };
  assert.equal(run([12, 5]).length, 0, 'stepped out of it');
  const hit = run([5.6, 5]);
  assert.equal(hit.length, 1);
  assert.deepEqual([hit[0][0], hit[0][2]], [WIDOW_HURT.spit, 'spit']);
});

test('a weapon ray at her glances off with the line; a ray past her does not', () => {
  const r = rig();
  r.host.state(boss({ ph: 'stuck', a: 0, u: 7000, x: 0, z: 0, now: 0 }));
  r.host.frame(at(0, -4), 0);
  assert.equal(r.host.glance([0, FLOOR + 1.6, -4], [0, 0, 1]), true);
  assert.ok(r.said.some((s) => /pick/i.test(s)), r.said.join('|'));
  const n = r.said.length;
  assert.equal(r.host.glance([0, FLOOR + 1.6, -4], [1, 0, 0]), false);
  assert.equal(r.host.glance([0, FLOOR + 1.6, -40], [0, 0, 1]), false, 'out of reach');
  assert.equal(r.said.length, n);
  // dead, she is nothing to swing at
  r.host.state(boss({ ph: 'dead', a: 0, u: 0, x: 0, z: 0, now: 0 }));
  assert.equal(r.host.glance([0, FLOOR + 1.6, -4], [0, 0, 1]), false);
});

test('a part is pointed at only while she is stuck', () => {
  const r = rig();
  const crystal = widowPartAt(2, 'stuck', 0);
  const eye = [crystal[0], FLOOR + crystal[1], crystal[2] - 2.5], dir = [0, 0, 1];
  r.host.state(boss({ ph: 'stuck', a: 0, u: 7000, x: 0, z: 0, yaw: 0, now: 0 }));
  r.host.frame(at(0, -6), 0);
  assert.equal(r.host.part(eye, dir), 2);
  // a broken part is not there to point at
  r.host.state(boss({ ph: 'stuck', a: 0, u: 7000, x: 0, z: 0, yaw: 0, hp: WIDOW_PARTS.map((p) => (p.id === 2 ? 0 : p.hp)), now: 0 }));
  assert.notEqual(r.host.part(eye, dir), 2);
  r.host.state(boss({ ph: 'roam', a: 0, u: 7000, fx: 0, fz: 0, tx: 0, tz: 0, x: 0, z: 0, yaw: 0, now: 0 }));
  assert.equal(r.host.part(eye, dir), null);
});

test('the theme plays while she is awake and the player is near the den, and stops at her death', () => {
  const r = rig();
  r.host.state(boss({ ph: 'sleep', now: 0 }));
  r.host.frame(at(0, 5), 0);
  assert.equal(r.playing(), false);
  r.host.state(boss({ ph: 'wake', a: 0, u: 3000, now: 0 }));
  r.host.frame(at(0, 5), 0);
  assert.equal(r.playing(), true);
  r.host.frame(at(den.r + 30, 0), 10);
  assert.equal(r.playing(), false, 'far from the den');
  r.host.frame(at(den.r + 5, 0), 20);
  assert.equal(r.playing(), true, 'at the den\'s mouth');
  assert.equal(r.host.inDen(at(den.r + 5, 0)), false);
  assert.equal(r.host.inDen(at(3, 3)), true);
  r.host.state(boss({ ph: 'dead', a: 30, u: 30, now: 30 }));
  r.host.frame(at(0, 5), 30);
  assert.equal(r.playing(), false);
});

test('her lines and her brood: she wakes, jams, loses a part, calls spiderlings and dies', () => {
  const r = rig();
  r.host.state(boss({ ph: 'stuck', a: 0, u: 7000, x: 3, z: 4, now: 0 }));
  r.host.heard(['w:wake', 'w:stuck', 'part:2', 'brood:3', 'w:dead']);
  assert.equal(r.said.length, 4);
  assert.ok(r.said.some((s) => /rock/i.test(s)));
  assert.equal(r.spawned.length, 3);
  assert.ok(r.spawned.every((a) => Math.abs(a[1][0] - 3) < 1e-9 && Math.abs(a[1][2] - 4) < 1e-9 && a[1][1] === FLOOR));
  r.host.heard(['wave:1:0:0:2', 'brood:x']);
  assert.equal(r.spawned.length, 3);
});

// the least of a page the kit's builder needs
function fakeDoc() {
  const el = (/** @type {string} */ tag) => {
    const attrs = new Map();
    const n = /** @type {any} */ ({
      tagName: tag, nodeType: 1, className: '', dataset: {}, children: [], hidden: false, textContent: '',
      style: { props: /** @type {Record<string, string>} */ ({}), setProperty(/** @type {string} */ k, /** @type {string} */ v) { this.props[k] = v; } },
      setAttribute: (/** @type {string} */ k, /** @type {any} */ v) => attrs.set(k, String(v)), getAttribute: (/** @type {string} */ k) => attrs.get(k) ?? null,
      append: (/** @type {any[]} */ ...k) => { n.children.push(...k); }, addEventListener() {}, remove() { n.removed = true; },
    });
    n.ownerDocument = doc;
    return n;
  };
  const doc = { createElement: el, createTextNode: (/** @type {string} */ s) => ({ nodeType: 3, textContent: s }), body: /** @type {any} */ (null) };
  doc.body = el('body');
  return doc;
}
const all = (/** @type {any} */ n) => [n, ...(n.children ?? []).flatMap(all)];
const text = (/** @type {any} */ n) => all(n).map((k) => k.textContent).join(' ');

test('the bar shows her five parts from the state', () => {
  const doc = fakeDoc();
  const bar = createWidowBar({ doc });
  assert.ok(doc.body.children.includes(bar.node));
  bar.set(null, false);
  assert.equal(bar.node.hidden, true);
  assert.equal(bar.node.style.display, 'none', 'hidden even under a sheet that sets display');
  bar.set(boss({ ph: 'sleep' }), true);
  assert.equal(bar.node.style.display, 'none', 'asleep, no bar');
  const solo = boss({ ph: 'roam', hp: [25, 50, 0, 40, 62] });
  bar.set(solo, true);
  assert.equal(bar.node.hidden, false);
  assert.equal(bar.node.style.display, '');
  assert.match(text(bar.node), /Vaskarra/);
  const meters = all(bar.node).filter((k) => k.getAttribute?.('role') === 'progressbar');
  assert.equal(meters.length, 5);
  assert.deepEqual(meters.map((m) => m.style.props['--ui-meter']), ['0.5', '1', '0', '1', '1']);
  bar.set({ ...solo, party: 2 }, true);
  assert.equal(meters[0].style.props['--ui-meter'], '0.25');
  bar.set({ ...solo, party: undefined, hp: [75, 150, 0, 120, 185] }, true);
  assert.deepEqual(meters.map((m) => m.style.props['--ui-meter']), ['0.5', '1', '0', '1', '1']);
  bar.set(boss({ ph: 'roam' }), false);
  assert.equal(bar.node.hidden, true, 'out of the den');
  bar.dispose();
  assert.equal(bar.node.removed, true);
});

test('her top is a billboard handed to the draw at her waist, and gone when she is dead', async () => {
  const made = /** @type {any[]} */ ([]);
  const renderer = { createMesh: (/** @type {any} */ m) => m, uploadTexture() {}, createBillboardBatch: (/** @type {any[]} */ ...a) => { const b = { a }; made.push(b); return b; } };
  const ctx = { dynamicDraws: [], addTeardown() {} };
  const host = createWidowHost({ renderer, ctx, layout, say() {}, hurt() {}, audio: { start() {}, stop() {}, playing: () => false }, clock: () => 0, deps: {},
    dollTexture: async () => ({ archive: 900000, rec: 'widow_doll', w: 0.8, h: 1.1 }) });
  host.state(boss({ ph: 'sleep', now: 0 }));
  host.frame(at(0, 9), 0);
  await new Promise((r) => setTimeout(r, 0));
  host.frame(at(0, 9), 0);
  assert.equal(made.length, 1);
  assert.equal(host.batches().length, 1);
  const o = host.batches()[0].origin;
  assert.ok(o[1] > FLOOR + 1.5 && o[1] < FLOOR + 2.5 && Math.hypot(o[0], o[2]) < 1.5, `waist at ${o}`);
  host.state(boss({ ph: 'dead', now: 0 }));
  host.frame(at(0, 9), 0);
  assert.equal(host.batches().length, 0);
});

// BUNNYFALL (2026-12-09): her charge and spit land on this page's own companions and summons as on the player.
test('a charge and a spit hurt this page\'s allies in her path, once each; peers\' puppets and foes are left alone', () => {
  const hurtBy = /** @type {Map<string, number[]>} */ (new Map());
  const mk = (/** @type {string} */ name, /** @type {number[]} */ feet, o = {}) => ({
    name, ai: { feet }, entity: { team: 'PlayerAlly', health: 100, maxHealth: 100 }, ...o,
    hurtFromFoe: (/** @type {number} */ n) => { hurtBy.set(name, [...(hurtBy.get(name) ?? []), n]); },
  });
  const foes = [
    mk('mech', at(0, 0)), mk('summon', at(5, 5)),
    mk('peer', at(0, 0), { puppet: true }),
    mk('foe', at(0, 0), { entity: { team: 'PlayerEnemy', health: 100, maxHealth: 100 } }),
    mk('beside', at(0, WIDOW.bodyR + 1.5)),
  ];
  let now = 10000;
  const host = createWidowHost({
    renderer: null, ctx: { dynamicDraws: [], foes }, layout, say: () => {}, hurt: () => {}, clock: () => now,
    audio: { start() {}, stop() {}, playing: () => false },
  });
  host.state(boss({ ph: 'charge', a: 10000, u: 12000, fx: -10, fz: 0, tx: 10, tz: 0, x: 10, z: 0, yaw: Math.PI / 2, now: 10000 }));
  for (; now <= 12000; now += 50) host.frame(at(0, 15), now);
  assert.deepEqual(hurtBy.get('mech'), [Math.ceil(WIDOW_HURT.charge * 100)], 'the charge, once');
  assert.equal(hurtBy.has('peer'), false, 'a peer\'s companion is judged on its owner\'s page');
  assert.equal(hurtBy.has('foe'), false);
  assert.equal(hurtBy.has('beside'), false);
  host.state(boss({ ph: 'spit', a: 12000, u: 13400, x: -8, z: 0, tx: 5, tz: 5, now: 12000 }));
  for (; now <= 13600; now += 50) host.frame(at(0, 15), now);
  assert.deepEqual(hurtBy.get('summon'), [Math.ceil(WIDOW_HURT.spit * 100)], 'the spit where it landed');
  assert.deepEqual(hurtBy.get('mech'), [Math.ceil(WIDOW_HURT.charge * 100)], 'nothing more where it did not');
});
