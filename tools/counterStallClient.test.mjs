// The market stall on the client (src/trade/counter/counterStall.js and stallPlace.js) over a fake service: renting sends
// the town's band, a hold lapses with its ghost, the stalls near load as camps do, the ghost's ground check, and every
// refusal the stall can meet has words. And the frame the client sends a spot in is the one the service measures the
// checkpointed save in (net/counterStallLaw.js stallSpotOfWorld), through the world's own conversions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCounterStall } from '../src/trade/counter/counterStall.js';
import { isOpenKey, CHAT_OPEN_ACTION } from '../src/ui/chatPanel.js';
import { createStallPlace, stallGroundAt, stallGhostRefusal } from '../src/trade/counter/stallPlace.js';
import { counterRefusalText } from '../src/trade/counter/counterWords.js';
import { accountRefusalText } from '../src/net/accountClient.js';
import { STALL_HOLD_S, STALL_FEES, stallSpotOfWorld, stallReaches } from '../src/net/counterStallLaw.js';
import { StreamingWorldState, worldCoordToMapPixel, mapPixelToWorldCoords } from '../src/world/streamingWorld.js';

const MAP = 1001, REGION = 17, PX = 207, PY = 213;
const stallRow = (o = {}) => ({ id: 'cstall-0123456789abcdef', map: MAP, region: REGION, owner: 'Shopkeep', mine: false, px: PX, py: PY, at: [400, 3, 400], yaw: 0, until: 2_000_000_000, ...o });

/** A host over a fake service. `script(body)` answers data, `{ error }` or `{ unknown: true }`. */
function rig(script = () => ({ ok: true }), o = {}) {
  let clock = 1_800_000_000, gold = 10_000;
  const bodies = [], said = [], acts = [], held = [];
  const pixel = { px: PX, py: PY };
  const answer = (body) => {
    const r = script(body);
    if (r?.unknown) return { ok: false, error: 'offline', unknown: true };
    if (r?.error) return { ok: false, error: r.error };
    return { ok: true, data: { ok: true, ...r } };
  };
  const host = createCounterStall({
    api: { counterStall: async (body) => { bodies.push(body); return answer(body); } },
    act: async (body, opts) => {
      acts.push(body);
      const undo = opts?.reserve?.() ?? null;
      const r = answer(body);
      if (!r.ok && !r.unknown) undo?.();
      return r;
    },
    character: () => 'r' + 'a'.repeat(20), say: (s) => said.push(s), bandOf: () => 'Thriving',
    wallet: () => ({ gold, pay: (n) => { gold -= n; return () => { gold += n; }; } }),
    pixel: () => pixel, outside: () => true, onHold: (h) => held.push(h), runs: () => true, now: () => clock,
    ...o,
  });
  return { host, bodies, said, acts, held, pixel, tick: (s) => { clock += s; }, get now() { return clock; }, get gold() { return gold; } };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

test('renting sends the town\'s band', async () => {
  const r = rig((b) => (b.op === 'rent' ? { held: { map: b.map, until: 0 } } : { stall: null, held: null }));
  const row = r.host.yardRow(MAP);
  assert.equal(row.id, 'stall');
  assert.match(row.label, /1,500/);
  assert.match(row.label, /pay when you set it down/);
  const out = await r.host.rent(MAP, REGION);
  assert.equal(out.ok, true);
  assert.deepEqual(r.acts[0], { op: 'rent', map: MAP, region: REGION, band: 'Thriving' });
  assert.equal(r.held.length, 1, 'the ghost is asked to open');
  assert.equal(r.gold, 10_000, 'nothing is paid at renting');
  assert.match(r.said.at(-1), /1,500 gold/);
  // While the hold runs the row sets the stall down instead of renting another.
  assert.equal(r.host.yardRow(MAP).label, 'Set down your market stall');
  // No band (offline, or a town with no market): no row, and no rent sent.
  const off = rig(() => ({}), { bandOf: () => null });
  assert.equal(off.host.yardRow(MAP), null);
  assert.equal((await off.host.rent(MAP, REGION)).error, 'stall-market');
  assert.equal(off.acts.length, 0);
  // Switched off: no row.
  assert.equal(rig(() => ({}), { runs: () => false }).host.yardRow(MAP), null);
});

test('a hold lapses after ten minutes', async () => {
  const r = rig((b) => (b.op === 'rent' ? { held: { map: b.map, until: 0 } } : {}));
  const ghost = createStallPlace({
    stall: r.host, feet: () => [10, 0, 10], facing: () => 0, ground: () => ({ inTown: true, inBuilding: false, doorM: 9, water: false, map: MAP }),
    spotOf: (pos, yaw) => ({ px: PX, py: PY, at: [pos[0], pos[1], pos[2]], yaw }), say: (s) => r.said.push(s),
  });
  await r.host.rent(MAP, REGION);
  assert.equal(ghost.open(), true);
  assert.equal(r.host.mine()?.held, true);
  assert.equal(ghost.ghost().ok, true);
  r.tick(STALL_HOLD_S - 1);
  ghost.frame();
  assert.equal(ghost.isOpen(), true, 'still open a second before');
  r.tick(1);
  ghost.frame();
  assert.equal(ghost.isOpen(), false, 'the ghost closes at STALL_HOLD_S');
  assert.equal(r.host.mine(), null);
  assert.match(r.said.join('\n'), /Nothing was paid/);
  // Setting down after the lapse is refused without a call.
  assert.equal((await r.host.place({ px: PX, py: PY, at: [1, 0, 1], yaw: 0 })).error, 'stall-unrented');
  assert.equal(r.acts.filter((b) => b.op === 'place').length, 0);
});

test('setting down pays the fee once and the stall stands; a refusal gives the purse back', async () => {
  let refuse = 'stall-too-near';
  const r = rig((b) => {
    if (b.op === 'rent') return { held: { map: b.map, until: 0 } };
    if (b.op === 'place') return refuse ? { error: refuse } : { gold: 1500, stall: stallRow({ mine: true, at: b.spot.at, until: 1_800_010_800 }) };
    return {};
  });
  await r.host.rent(MAP, REGION);
  const spot = { px: PX, py: PY, at: [12, 1, 30], yaw: 1.5 };
  assert.equal((await r.host.place(spot)).error, 'stall-too-near');
  assert.equal(r.gold, 10_000, 'the purse comes back');
  refuse = null;
  const out = await r.host.place(spot);
  assert.equal(out.ok, true);
  const sent = r.acts.filter((b) => b.op === 'place');
  assert.deepEqual(sent[1].spot, spot);
  assert.ok(sent[1].txn && sent[1].txn !== sent[0].txn);
  assert.equal(r.gold, 8_500);
  assert.equal(r.host.mine().id, 'cstall-0123456789abcdef');
  assert.equal(r.host.held(), null);
  // Renewing sends the town's band today, at that band's fee.
  refuse = null;
  const renewed = rig((b) => (b.op === 'renew' ? { gold: 1500, stall: stallRow({ mine: true, until: 1_800_021_600 }) } : b.op === 'read' ? { stall: stallRow({ mine: true }), held: null } : {}), { bandOf: () => 'Booming' });
  await renewed.host.read();
  await renewed.host.renew();
  assert.equal(renewed.acts[0].band, 'Booming');
  assert.equal(renewed.gold, 10_000 - STALL_FEES.Booming);
});

test('near loads once per pixel and drops lapsed stalls', async () => {
  const r = rig((b) => (b.op === 'near' ? { stalls: [stallRow(), stallRow({ id: 'cstall-fedcba9876543210', until: 1_800_000_030, at: [300, 3, 300] })] } : { stall: null, held: null }));
  r.host.near(); r.host.near();
  await settle();
  r.host.near();
  await settle();
  assert.equal(r.bodies.filter((b) => b.op === 'near').length, 1, 'one request for the same pixel within 60 s');
  assert.deepEqual(r.bodies.find((b) => b.op === 'near'), { op: 'near', px: PX, py: PY });
  assert.equal(r.host.near().length, 2);
  r.tick(31);
  assert.deepEqual(r.host.near().map((s) => s.id), ['cstall-0123456789abcdef'], 'a stall whose until passed is not drawn');
  await settle();
  assert.equal(r.bodies.filter((b) => b.op === 'near').length, 1, 'and dropping it asks nothing');
  r.tick(30);
  r.host.near();
  await settle();
  assert.equal(r.bodies.filter((b) => b.op === 'near').length, 2, 'a minute later it asks again');
  r.pixel.px += 1;
  r.host.near();
  await settle();
  assert.equal(r.bodies.filter((b) => b.op === 'near').length, 3, 'a new pixel asks at once');
  // A failed read waits before it is asked again, whatever the pixel.
  const down = rig((b) => (b.op === 'near' ? { error: 'server' } : { error: 'server' }));
  down.host.near(); await settle();
  down.pixel.px += 1; down.host.near(); await settle();
  assert.equal(down.bodies.filter((b) => b.op === 'near').length, 1);
  down.tick(31); down.host.near(); await settle();
  assert.equal(down.bodies.filter((b) => b.op === 'near').length, 2);
  // Indoors, nothing is asked.
  const inside = rig(() => ({ stalls: [] }), { outside: () => false });
  inside.host.near(); await settle();
  assert.equal(inside.bodies.length, 0);
});

test('refusals read as words', () => {
  const generic = accountRefusalText('zz-not-a-code');
  const source = ['server-account/src/counterStall.js', 'server-account/src/vendorStands.js', 'src/net/counterStallLaw.js', 'src/trade/counter/counterStall.js', 'src/trade/counter/stallPlace.js']
    .map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  const codes = new Set([...source.matchAll(/'(stall-[a-z-]+)'/g)].map((m) => m[1]));
  for (const c of ['stall-bad', 'stall-full', 'stall-gone', 'stall-have', 'stall-not-yours', 'stall-place', 'stall-too-near', 'stall-unrented', 'stall-ahead']) codes.add(c);
  assert.ok(codes.size >= 13, [...codes].join(' '));
  for (const c of codes) {
    const line = counterRefusalText(c);
    assert.ok(line && line !== generic && line !== c, `${c} has words`);
  }
  // At a stall, the home's words speak of the stall.
  for (const c of ['counter-place', 'counter-not-yours', 'vendor-gone']) {
    const line = counterRefusalText(c, { stall: true });
    assert.ok(line && line !== generic && line !== counterRefusalText(c) && !/home/i.test(line), `${c} at a stall: ${line}`);
  }
  assert.equal(counterRefusalText('counter-place', { stall: true }), 'Stand at your stall to sell.');
});

test('the ghost refuses a building, a door, water, the wrong town and a near stall; open street is green', () => {
  // A town of two blocks by two in the middle of its pixel (its rect, widened by a block, runs 204.8 to 614.4 m from the
  // pixel's corner), with a building box and a door in it; the floating origin moved off the pixel.
  const state = new StreamingWorldState();
  state.init(PX, PY);
  state.compensation = [-120.5, 3.25, 77.75];
  const t = state.pixelTranslation(PX, PY);
  const loc = { exterior: { exteriorData: { width: 2, height: 2 } }, mapTableData: { mapId: MAP } };
  const door = { pixelKey: `${PX},${PY}`, door: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 360, 0, 340, 1], centre: { x: 0, y: 0, z: 0 } } };
  const built = new Map([[`${PX},${PY}`, { buildings: [{ aabb: { min: [320, 0, 320], max: [340, 8, 340] } }] }]]);
  const ground = (lx, lz, water = false) => stallGroundAt({ pos: [t[0] + lx, t[1], t[2] + lz], state, built, locationAt: (k) => (k === `${PX},${PY}` ? loc : null), doors: () => [door], tileAt: () => (water ? 0 : 2) });
  const spot = { px: PX, py: PY, at: [380, 0, 380] };
  const why = (g, others = []) => stallGhostRefusal({ ground: g, map: MAP, spot, others });
  assert.equal(why(ground(380, 380)), null, 'open street');
  assert.equal(why(ground(330, 330)), 'stall-building');
  assert.equal(why(ground(341, 330)), 'stall-building', 'the footprint, not the middle alone');
  assert.equal(why(ground(362, 340)), 'stall-door');
  assert.equal(why(ground(380, 380, true)), 'stall-water');
  assert.equal(why(ground(380, 380), [{ px: PX, py: PY, at: [385, 0, 380] }]), 'stall-too-near');
  assert.equal(why(ground(380, 380), [{ px: PX, py: PY, at: [389, 0, 380] }]), null);
  assert.equal(stallGhostRefusal({ ground: ground(380, 380), map: MAP + 1, spot, others: [] }), 'stall-town', 'another town');
  assert.equal(why(ground(700, 700)), 'stall-town', 'out past the town');
  assert.equal(why(ground(900, 380)), 'stall-town', 'the next pixel, no town');
});

test('the spot the client sends and the checkpointed save agree (the service\'s reach frame)', () => {
  // The world's own conversions with the floating origin moved: the client's spot is the scene point less its pixel's
  // translation (homes/homeYards.js campPixelOf); the save's world block is state.worldCoords of the same point
  // (world/worldSaveLoad.js), which the service turns into the camp frame with stallSpotOfWorld.
  for (const [ox, oy, comp] of [[PX, PY, [0, 0, 0]], [PX - 1, PY + 2, [-401.3, 12.5, 233.9]], [10, 480, [7.25, -3, -9.5]]]) {
    const state = new StreamingWorldState();
    state.init(ox, oy);
    state.compensation = /** @type {number[]} */ (comp);
    for (const [lx, lz] of [[0.5, 0.5], [400.2, 17.9], [818.9, 818.7], [233, 612]]) {
      const t0 = state.pixelTranslation(PX, PY);
      const pos = [t0[0] + lx, t0[1] + 4.5, t0[2] + lz];
      const wc = state.worldCoords(pos);
      const pix = worldCoordToMapPixel(wc.x, wc.z);
      const t = state.pixelTranslation(pix.x, pix.y);
      const client = { px: pix.x, py: pix.y, at: [pos[0] - t[0], pos[1] - t[1], pos[2] - t[2]] };
      const saved = stallSpotOfWorld({ pixel: { x: pix.x, y: pix.y }, nativeX: wc.x, nativeZ: wc.z, y: pos[1] - comp[1] });
      assert.ok(saved, 'the save gives a spot');
      assert.deepEqual([saved.px, saved.py], [client.px, client.py]);
      const d = Math.hypot(saved.at[0] - client.at[0], saved.at[2] - client.at[2]);
      assert.ok(d < 1, `within 1 m (${d.toFixed(3)} m) at origin ${ox},${oy}`);
      assert.ok(stallReaches(saved, client));
      // Three metres ahead (the ghost) is in reach; eight is not.
      assert.ok(stallReaches(saved, { ...client, at: [client.at[0] + 3, client.at[1], client.at[2]] }));
      assert.ok(!stallReaches(saved, { ...client, at: [client.at[0], client.at[1], client.at[2] + 8] }));
      assert.equal(mapPixelToWorldCoords(pix.x, pix.y).z, (499 - pix.y) * 32768);
    }
  }
});

test('a read sent before renting does not drop the hold', async () => {
  // The read on entering town goes out first and comes back (no hold yet) after the rent has landed.
  let release = () => {};
  const r = rig((b) => (b.op === 'rent' ? { held: { map: b.map, until: 0 } } : { stall: null, held: null }), {
    api: { counterStall: (body) => new Promise((res) => { release = () => res({ ok: true, data: { ok: true, stall: null, held: null } }); void body; }) },
  });
  const reading = r.host.read();
  assert.equal((await r.host.rent(MAP, REGION)).ok, true);
  release();
  await reading;
  assert.equal(r.host.held()?.map, MAP, 'the stale read leaves the fresh hold');
  // A later read that knows of no hold does drop it (packed elsewhere, or lapsed on the service).
  const later = r.host.read();
  release();
  await later;
  assert.equal(r.host.held(), null);
});

// A paying act whose answer is lost holds the purse until the service says whether it landed. The service answers a
// resent txn from its receipt before it checks the hold, so a resend settles it either way.
const lostPlace = (after = () => ({ error: 'stall-unrented' })) => {
  let placed = 0;
  const r = rig((b) => {
    if (b.op === 'rent') return { held: { map: b.map, until: 0 } };
    if (b.op === 'place') return placed++ === 0 ? { unknown: true } : after(b);
    return { stall: null, held: null };
  });
  return r;
};
const SPOT = { px: PX, py: PY, at: [12, 1, 30], yaw: 1.5 };

test('a lost set-down whose hold lapses is asked again, and the purse comes back when it never landed', async () => {
  const r = lostPlace();
  await r.host.rent(MAP, REGION);
  assert.equal((await r.host.place(SPOT)).unknown, true);
  assert.equal(r.gold, 8_500, 'held while the answer is lost');
  r.tick(STALL_HOLD_S + 1);
  assert.equal(r.host.held(), null);
  await settle(); await settle();
  const sent = r.acts.filter((b) => b.op === 'place');
  assert.equal(sent.length, 2, 'the lapse resends the lost set-down once');
  assert.equal(sent[1].txn, sent[0].txn, 'with its own txn');
  assert.equal(r.gold, 10_000, 'it never landed: the purse comes back');
  // Had it landed, the receipt answers and the stall stands, paid once.
  const landed = lostPlace((b) => ({ gold: 1500, replayed: true, stall: stallRow({ mine: true, at: b.spot.at }) }));
  await landed.host.rent(MAP, REGION);
  await landed.host.place(SPOT);
  landed.tick(STALL_HOLD_S + 1);
  landed.host.held();
  await settle(); await settle();
  assert.equal(landed.gold, 8_500);
  assert.equal(landed.host.mine()?.id, 'cstall-0123456789abcdef');
});

test('renting again gives back the purse a lost set-down held', async () => {
  // The resend on lapse is lost too; a new hold proves the old set-down never landed.
  const r = lostPlace(() => ({ unknown: true }));
  await r.host.rent(MAP, REGION);
  await r.host.place(SPOT);
  r.tick(STALL_HOLD_S + 1);
  r.host.held();
  await settle(); await settle();
  assert.equal(r.gold, 8_500);
  assert.equal((await r.host.rent(MAP, REGION)).ok, true);
  assert.equal(r.gold, 10_000);
  // And without a lapse: a hold in another town, rented while the set-down's answer is lost.
  const o = lostPlace();
  await o.host.rent(MAP, REGION);
  await o.host.place(SPOT);
  assert.equal((await o.host.rent(MAP + 1, REGION)).ok, true);
  assert.equal(o.gold, 10_000);
  // Renting the moment the hold lapses waits for the resend rather than being turned away.
  const q = lostPlace();
  await q.host.rent(MAP, REGION);
  await q.host.place(SPOT);
  q.tick(STALL_HOLD_S + 1);
  assert.equal((await q.host.rent(MAP, REGION)).ok, true);
  assert.equal(q.gold, 10_000);
  assert.equal(q.host.held()?.map, MAP);
});

test('a lost renewal is asked again after its stall is gone, and the purse comes back when it never landed', async () => {
  let renews = 0, stall = stallRow({ mine: true, until: 1_800_000_100 });
  const r = rig((b) => {
    if (b.op === 'read') return { stall, held: null };
    if (b.op === 'renew') return renews++ === 0 ? { unknown: true } : { error: 'stall-gone' };
    return {};
  });
  await r.host.read();
  assert.equal((await r.host.renew()).unknown, true);
  assert.equal(r.gold, 10_000 - STALL_FEES.Thriving);
  r.tick(200);
  stall = null;
  const out = await r.host.renew();
  assert.equal(out.error, 'stall-gone');
  const sent = r.acts.filter((b) => b.op === 'renew');
  assert.equal(sent.length, 2);
  assert.equal(sent[1].txn, sent[0].txn);
  assert.equal(r.gold, 10_000);
});

test('packing up after a lost set-down settles it without taking the packed stall back', async () => {
  // The set-down landed but its answer was lost; packing up resends it, and its receipt answers with the stall as it
  // stood. The stall is packed now: it is not taken back, its "stands for three hours" is not said, and the record is
  // read again once the resend is answered.
  let reads = 0;
  const r = rig((b) => {
    if (b.op === 'rent') return { held: { map: b.map, until: 0 } };
    if (b.op === 'place') return r.acts.filter((x) => x.op === 'place').length === 1 ? { unknown: true } : { gold: 1500, replayed: true, stall: stallRow({ mine: true, at: b.spot.at }) };
    if (b.op === 'pack') return { packed: 'cstall-0123456789abcdef' };
    if (b.op === 'read') { reads++; return { stall: null, held: null }; }
    return {};
  });
  await r.host.rent(MAP, REGION);
  assert.equal((await r.host.place(SPOT)).unknown, true);
  const readsBefore = reads;
  r.said.length = 0;
  assert.equal((await r.host.pack()).ok, true);
  await settle(); await settle();
  assert.equal(r.acts.filter((b) => b.op === 'place').length, 2, 'the lost set-down was asked again');
  assert.equal(r.host.mine(), null, 'the packed stall is not taken back');
  assert.ok(!r.said.some((l) => /stands for three hours/.test(l)), `no "stands" line after packing: ${r.said}`);
  assert.ok(reads > readsBefore, 'the record is read again after the resend is answered');
  assert.equal(r.gold, 8_500, 'it landed: paid once');
  assert.ok(!r.host.near().length, 'nor drawn');
});

test('another character of the account does not take the stall as theirs', async () => {
  // The service marks a stall `mine` for the whole account; only the character's own read makes it this character's.
  const r = rig((b) => (b.op === 'near' ? { stalls: [stallRow({ mine: true })] } : { stall: null, held: null }));
  r.host.near(); await settle(); await settle();
  assert.equal(r.host.mine(), null);
  assert.equal(r.host.isMine(r.host.near()[0]), false);
});

test('a second rent is refused in words that fit why', async () => {
  const OTHER = 2002;
  // A hold at another yard goes back by itself; this character cannot pack it from here.
  const hold = rig((b) => (b.op === 'rent' ? (b.map === MAP ? { held: { map: b.map, until: 0 } } : { error: 'stall-have' }) : {}));
  await hold.host.rent(MAP, REGION);
  assert.equal((await hold.host.rent(OTHER, REGION)).error, 'stall-have');
  assert.match(hold.said.at(-1), /another yard goes back there in a few minutes/);
  // Another character's stall on the account.
  const sibling = rig((b) => (b.op === 'rent' ? { error: 'stall-have' } : { stall: null, held: null }));
  await sibling.host.rent(MAP, REGION);
  assert.match(sibling.said.at(-1), /other character/);
  // This character's own standing stall: the plain line, which it can follow.
  const own = rig((b) => (b.op === 'rent' ? { error: 'stall-have' } : { stall: stallRow({ mine: true }) }));
  await own.host.read();
  await own.host.rent(OTHER, REGION);
  assert.match(own.said.at(-1), /Pack it up first/);
});

test('the ghost leaves the keys alone indoors', async () => {
  const keys = [];
  const doc = { addEventListener: (_t, fn) => keys.push(fn), removeEventListener: () => {} };
  const r = rig((b) => (b.op === 'rent' ? { held: { map: b.map, until: 0 } } : {}));
  let outside = true, placed = 0;
  const host = { ...r.host, place: async () => { placed++; return { ok: true }; } };
  const ghost = createStallPlace({
    stall: host, feet: () => [10, 0, 10], facing: () => 0, ground: () => ({ inTown: true, inBuilding: false, doorM: 9, water: false, map: MAP }),
    spotOf: (pos, yaw) => ({ px: PX, py: PY, at: pos, yaw }), say: (s) => r.said.push(s), doc, outside: () => outside,
  });
  await r.host.rent(MAP, REGION);
  assert.equal(ghost.open(), true);
  const press = (code) => { const e = { code, stopped: false, prevented: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } }; keys[0](e); return e; };
  const opensChat = (code) => isOpenKey({ code }, { action: () => CHAT_OPEN_ACTION, overlay: () => false });
  for (const code of ['Enter', 'NumpadEnter']) assert.equal(opensChat(code), false);
  assert.equal(opensChat('KeyT'), true, 'a separate chat binding still works');
  outside = false;
  assert.equal(opensChat('Enter'), true);
  for (const code of ['Enter', 'KeyR', 'Escape']) { const e = press(code); assert.equal(e.stopped || e.prevented, false, `${code} indoors passes through`); }
  assert.equal(placed, 0); assert.equal(ghost.isOpen(), true, 'Esc indoors does not close the ghost');
  outside = true;
  assert.equal(press('KeyR').stopped, true, 'outdoors it is the ghost\'s again');
  assert.equal(press('Enter').prevented, true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(placed, 1);
  assert.equal(opensChat('Enter'), true, 'normal chat resumes after placement');
});
