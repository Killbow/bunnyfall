#!/usr/bin/env node
// Two live clients in one party, on the self-hosted relay and account service (selfhost/start.mjs), in the classic
// start's dungeon: checks what node tests cannot, each move seen on both screens.
//   E2  an enemy spell's wind-up, seen by the owner and the other peer
//   C3  a springboard off a crouching party mate (and the control: no boost off a standing one)
//   C4  a party throw, the lines on both sides, and the cool-down refusal
//   C2  shield cover: the marks on both reticles, a covered blow, its cost paid by the holder
//   F3  a puppet foe's blow parried by the peer and held by its owner
// Run: ARENA2_PATH=... node tools/twoClientProbe.mjs [--only e2,c3,c4,c2,f3] (SHOTS=dir for the screenshots).
// Exit 1 when a check fails. About 25 minutes in this container (software GL, about 5 frames a second).
// Driving notes, from the first runs:
// - A foe's AI takes the nearest body, so C2 and F3 hold a host-owned foe on the joiner (__peerCandidate); all that
//   follows (the blow, the verdict, the frames, the cost and the hold) runs the real code.
// - Both players get 5000 health so a long fight cannot kill one: a death leaves the room for the 60 s hold.
// - The joiner raises its shield by its own drawing of the wind-up (the landing mid-window), as a player would; this
//   holds at any frame rate since the drawing follows the owner's clock (ai/tacticsClock.js tacticsRate).
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isMain } from './lib/isMain.mjs';
import { standTwoClients, formParty, settleWindows, until, sleep } from './lib/twoClients.mjs';

const SHOTS = process.env.SHOTS || join(tmpdir(), 'twoClientProbe');
const KITE_SHIELD = 111, SABER = 119, ORC = 7, SORCERER = 131;

const ev = (c, fn, arg) => c.page.evaluate(fn, arg);
const shot = async (c, name) => { const p = join(SHOTS, `${name}.png`); await c.page.screenshot({ path: p }); return p; };

/** Every HUD line a client says, kept (lines fade after a few seconds). */
export const recordLines = (c) => ev(c, () => {
  clearInterval(window.__lineTimer); window.__said = [];
  window.__lineTimer = setInterval(() => { for (const l of JSON.parse(window.__hudLines?.() || '[]')) if (!window.__said.includes(l)) window.__said.push(l); }, 100);
});
const said = (c) => ev(c, () => window.__said.slice());
const clearSaid = (c) => ev(c, () => { window.__said = []; });
const key = async (c, code, ms = 300) => { await c.page.keyboard.down(code); await sleep(ms); await c.page.keyboard.up(code); };
const guard = (c, up) => ev(c, (u) => window.dispatchEvent(new MouseEvent(u ? 'mousedown' : 'mouseup', { button: 3 })), up);
const feetOf = (c) => ev(c, () => [...window.__two.player().pos]);
const warp = (c, at) => ev(c, (p) => window.__two.player().spawn(p[0], p[1], p[2]), at);
const foeRate = (c) => ev(c, async () => {
  const tc = await import('/src/ai/tacticsClock.js');
  const t0 = tc.tacticsNow(), w0 = performance.now();
  await new Promise((r) => { setTimeout(r, 4000); });
  return (tc.tacticsNow() - t0) / ((performance.now() - w0) / 1000);
});

/** A shield in the left hand and a saber in the right, drawn: what the guard and the cover need. */
export async function armForGuard(c) {
  const ok = await ev(c, async ({ shieldT, saberT }) => {
    const loot = await import('/src/items/loot.js'); const eq = await import('/src/characters/equip.js'); const mr = await import('/src/combat/meleeRework.js');
    const e = window.__playerEntity;
    let s = null;
    for (let i = 0; i < 50000 && !s; i++) { const a = loot.createRandomArmor(1); if (a?.templateIndex === shieldT) s = a; }
    // The starting kit is rolled; a saber (one-handed) is made like the shield when the roll gave none.
    let saber = e.items.find((i) => i.templateIndex === saberT) ?? null;
    if (!saber) { for (let i = 0; i < 50000 && !saber; i++) { const w = loot.createRandomWeapon(1); if (w?.templateIndex === saberT) saber = w; } if (saber) e.items.push(saber); }
    if (!s || !saber) return `no ${s ? 'saber' : 'shield'}`;
    e.items.push(s); eq.equipItem(e, saber); eq.equipItem(e, s);
    e.maxHealth = 5000; e.health = 5000;
    return mr.heldShield(e) ? 'ok' : 'the shield is not in hand';
  }, { shieldT: KITE_SHIELD, saberT: SABER });
  if (ok !== 'ok') return ok;
  const drawn = () => ev(c, () => window.__dctx()?.weaponRig?.()?.playerWeapon?.sheathed === false);
  for (let k = 0; k < 4 && !(await drawn()); k++) {
    // The dungeon's own ready-weapon door first, the Z key after it.
    if (k < 2) await ev(c, () => window.__dctx()?.readyWeapon?.()); else await key(c, 'KeyZ', 400);
    await sleep(3000);
  }
  return (await drawn()) ? 'ok' : `still sheathed (${await ev(c, () => JSON.stringify({ rig: !!window.__dctx()?.weaponRig?.(), state: window.__dctx()?.weaponRig?.()?.playerWeapon?.machine?.state, mode: window.__mode?.() }))})`;
}

/** A host-owned foe of `type`, `dist` or less from the host, held on the joiner's peer. Returns its index on the host. */
export async function foeOnJoiner(host, joinerPeer, type, dist = 4) {
  return ev(host, async ({ type, dist, peer }) => {
    const i = await window.__dungeonSpawn(type, dist);
    const f = i == null ? null : window.__dctx().foes[i];
    const t = globalThis.__peerCandidate?.(peer);
    if (!f || !t) return null;
    Object.defineProperty(f.ai, 'target', { configurable: true, get: () => t, set() {} });
    f.ai.detected = true;
    return i;
  }, { type, dist, peer: joinerPeer });
}
const killFoe = (c, i) => ev(c, (n) => window.__damageFoe(n, 1e6), i);
/** The joiner's copy of a host foe: the live puppet of that type nearest the joiner. */
const puppetOf = (c, type) => ev(c, (t) => {
  const fs = window.__dctx().foes, me = window.__two.player().pos;
  let best = null, bd = Infinity;
  fs.forEach((f, i) => { if (f && !f.dead && f.mobileType === t && f.ai?._tac?.puppet) { const d = Math.hypot(f.ai.feet[0] - me[0], f.ai.feet[2] - me[2]); if (d < bd) { bd = d; best = i; } } });
  return best;
}, type);

// --- scenarios -------------------------------------------------------------------------------------------------

export async function springboard(host, joiner) {
  const out = [];
  await ev(host, () => {
    const P = window.__two.player();
    if (!P.__boostLog) { const base = P.jumpBoost; P.jumpBoost = () => { const v = base(); P.__boostLog.push(v); return v; }; }
    P.__boostLog = [];
  });
  const jump = async () => {
    await ev(host, () => { const P = window.__two.player(); P.__boostLog.length = 0; window.__peak = P.pos[1]; clearInterval(window.__peakT); window.__peakT = setInterval(() => { window.__peak = Math.max(window.__peak, P.pos[1]); }, 20); });
    const y0 = (await feetOf(host))[1];
    await key(host, 'Space', 300);
    await sleep(5000);
    return ev(host, (y) => ({ boost: window.__two.player().__boostLog[0] ?? null, rise: +(window.__peak - y).toFixed(2) }), y0);
  };
  await warp(host, await feetOf(joiner));
  await sleep(2000);
  await key(joiner, 'KeyC', 400);
  await until(host.page, () => window.__two.coop().marks(false).spring, null, { what: 'the springboard mark', timeout: 30000 }).catch(() => null);
  const mark = await ev(host, () => window.__two.coop().marks(false).spring);
  const markShot = await shot(host, 'c3-host-spring-mark');
  await clearSaid(host); await clearSaid(joiner);
  const up = await jump();
  await sleep(1000);
  const hostLines = await said(host), joinerLines = await said(joiner);
  out.push({ id: 'C3', check: 'springboard off a crouching party mate', pass: mark && up.boost > 1.6 && hostLines.some((l) => /You leap off/.test(l)) && joinerLines.some((l) => /leaps off you/.test(l)),
    detail: `mark ${mark}; boost ${up.boost?.toFixed(3)}, rise ${up.rise} m; host "${hostLines.join(' | ')}"; joiner "${joinerLines.join(' | ')}"`, shots: [markShot] });
  await key(joiner, 'KeyC', 400);
  await until(joiner.page, () => !window.__two.player().crouching, null, { what: 'the joiner standing', timeout: 20000 });
  await sleep(4000);
  const plain = await jump();
  out.push({ id: 'C3', check: 'no springboard off a standing party mate (control)', pass: plain.boost != null && plain.boost < 1.2 && plain.rise < up.rise,
    detail: `boost ${plain.boost?.toFixed(3)}, rise ${plain.rise} m` });
  return out;
}

export async function partyThrow(host, joiner, joinerPeer) {
  await warp(joiner, await feetOf(host));
  await sleep(3000);
  await clearSaid(host); await clearSaid(joiner);
  const p0 = await feetOf(joiner);
  await ev(joiner, () => { const P = window.__two.player(); window.__peak = P.pos[1]; clearInterval(window.__peakT); window.__peakT = setInterval(() => { window.__peak = Math.max(window.__peak, P.pos[1]); }, 20); });
  const row = await ev(host, (id) => window.__two.coop().actionsFor(id), joinerPeer);
  const sent = await ev(host, (id) => window.__two.coop().throwAt(id), joinerPeer);
  await sleep(1500);
  const thrownShot = await shot(joiner, 'c4-joiner-thrown');
  await sleep(4000);
  const p1 = await feetOf(joiner);
  const rise = await ev(joiner, (y) => +(window.__peak - y).toFixed(2), p0[1]);
  const along = +Math.hypot(p1[0] - p0[0], p1[2] - p0[2]).toFixed(2);
  const h1 = await said(host), j1 = await said(joiner);
  const out = [{ id: 'C4', check: 'a party mate thrown: flies, both told', pass: row?.throwRow?.enabled === true && sent && along > 2 && rise > 0.5 && h1.some((l) => /You throw/.test(l)) && j1.some((l) => /throws you/.test(l)),
    detail: `menu row ${JSON.stringify(row)}; ${along} m along, ${rise} m up; host "${h1.join(' | ')}"; joiner "${j1.join(' | ')}"`, shots: [thrownShot] }];
  await warp(joiner, await feetOf(host));
  await sleep(3000);
  await clearSaid(host);
  await ev(host, async (id) => { window.__two.coop().throwAt(id); await new Promise((r) => { setTimeout(r, 600); }); window.__two.coop().throwAt(id); }, joinerPeer);
  await sleep(5000);
  const h2 = await said(host);
  out.push({ id: 'C4', check: 'a second throw inside the cool-down is refused', pass: h2.some((l) => /can't be thrown right now/.test(l)), detail: `host "${h2.join(' | ')}"` });
  return out;
}

export async function cover(host, joiner, joinerPeer) {
  const out = [];
  await warp(host, await feetOf(joiner));
  await guard(joiner, false); await guard(host, true);
  await sleep(4000);
  const hostMarks = await ev(host, () => window.__two.coop().marks(window.__two.guard().up));
  const joinerMarks = await ev(joiner, () => window.__two.coop().marks(window.__two.guard().up));
  const bits = await ev(joiner, () => window.__two.near().map((p) => p.gd ?? 0));
  const shots = [await shot(host, 'c2-host-covering'), await shot(joiner, 'c2-joiner-covered')];
  out.push({ id: 'C2', check: 'cover marks: the holder\'s bar below, the mate\'s bar above', pass: hostMarks.covering && joinerMarks.covered && bits.includes(10),
    detail: `host ${JSON.stringify(hostMarks)}, joiner ${JSON.stringify(joinerMarks)}, the holder's gd on the joiner ${JSON.stringify(bits)} (10 = guard up, Kite)`, shots });
  const orc = await foeOnJoiner(host, joinerPeer, ORC);
  if (orc == null) { out.push({ id: 'C2', check: 'a covered blow', pass: false, detail: 'no orc could be spawned and held' }); return out; }
  // The holder steps half a metre in front of the mate, toward the orc, and keeps there.
  await ev(host, (i) => {
    clearInterval(window.__keepT);
    window.__keepT = setInterval(() => {
      const o = window.__dctx().foes[i]?.ai?.feet, m = window.__two.near()[0]?.feet;
      if (!o || !m) return;
      const dx = o[0] - m[0], dz = o[2] - m[2], L = Math.hypot(dx, dz) || 1;
      const at = [m[0] + dx / L * 0.5, m[1], m[2] + dz / L * 0.5], me = window.__two.player().pos;
      if (Math.hypot(me[0] - at[0], me[2] - at[2]) > 0.35) window.__two.player().spawn(at[0], at[1], at[2]);
    }, 1500);
  }, orc);
  await clearSaid(host); await clearSaid(joiner);
  const got = await until(joiner.page, () => window.__said.some((l) => /Covered by/.test(l)), null, { what: 'a covered blow', timeout: 240000, every: 2000 }).catch(() => false);
  await sleep(2000);
  const paid = await ev(host, async () => { const kc = await import('/src/combat/kits/kitCore.js'); return +(kc.kitNow() - window.__two.guard().hitAt).toFixed(2); });
  const h = await said(host), j = await said(joiner);
  out.push({ id: 'C2', check: 'a covered blow: the mate told, the holder pays', pass: !!got && h.some((l) => /You cover/.test(l)) && paid < 30,
    detail: `joiner "${j.join(' | ')}"; host "${h.join(' | ')}"; the holder's guard last struck ${paid} s ago (foe clock)`, shots: [await shot(joiner, 'c2-joiner-cover-line'), await shot(host, 'c2-host-cover-line')] });
  await ev(host, () => clearInterval(window.__keepT));
  await guard(host, false);
  await killFoe(host, orc);
  return out;
}

export async function puppetParry(host, joiner, joinerPeer) {
  const at = await feetOf(joiner);
  await warp(host, [at[0] + 3, at[1], at[2]]);
  await guard(host, false); await guard(joiner, false);
  const orc = await foeOnJoiner(host, joinerPeer, ORC);
  if (orc == null) return [{ id: 'F3', check: 'puppet parry held by its owner', pass: false, detail: 'no orc could be spawned and held' }];
  const pup = await until(joiner.page, (t) => { const fs = window.__dctx().foes; const i = fs.findIndex((f) => f && !f.dead && f.mobileType === t && f.ai?._tac?.puppet && Math.hypot(f.ai.feet[0] - window.__two.player().pos[0], f.ai.feet[2] - window.__two.player().pos[2]) < 8); return i >= 0 ? i + 1 : null; }, ORC, { what: 'the joiner\'s puppet orc', timeout: 60000 }).then((v) => v - 1);
  const hostRate = await foeRate(host);
  await ev(host, async (i) => {
    const pb = await import('/src/ai/puppetBlows.js');
    const f = window.__dctx().foes[i];
    window.__holds = []; clearInterval(window.__holdT);
    window.__holdT = setInterval(() => { if (pb.blowWire(f.ai).ws === 1) { const l = window.__holds; if (!l.length || Date.now() - l[l.length - 1] > 1500) l.push(Date.now()); } }, 20);
  }, orc);
  // The raise: when the owner's wind-up of `left` foe seconds lands, in wall time at the owner's clock rate.
  await ev(joiner, async ({ i, hostRate }) => {
    const sg = await import('/src/combat/shieldGuard.js');
    const tc = await import('/src/ai/tacticsClock.js');
    const f = window.__dctx().foes[i];
    const log = window.__parry = { raises: 0, parried: [], staggered: [] };
    let seen = null, lastP = sg.guardState().parries, wasStag = false;
    clearInterval(window.__parryT);
    window.__parryT = setInterval(() => {
      const s = f.ai._tac, b = s?.state === 'windup' ? s.blow : null;
      if (b && b.n !== seen && b.kind !== 'cast' && b.guard !== 'iron') {
        seen = b.n;
        // By the joiner's own drawing, as a player times it: the landing in the middle of the 0.2 s window.
        const rate = tc.tacticsRate();
        const wall = Math.max(0, (b.land - tc.tacticsNow() - 0.1) / rate) * 1000;
        setTimeout(() => { log.raises++; window.dispatchEvent(new MouseEvent('mousedown', { button: 3 })); setTimeout(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 3 })), 2500); }, wall);
      }
      const p = sg.guardState().parries;
      if (p !== lastP) { log.parried.push(Date.now()); lastP = p; }
      const stag = s?.state === 'staggered';
      if (stag && !wasStag) log.staggered.push(Date.now());
      wasStag = stag;
    }, 10);
  }, { i: pup, hostRate });
  const ok = await until(joiner.page, () => window.__parry.parried.length > 0 && window.__parry.staggered.some((t) => t >= window.__parry.parried[0] - 500), null, { what: 'a parry held', timeout: 360000, every: 3000 }).catch(() => false);
  await sleep(3000);
  const j = await ev(joiner, () => window.__parry);
  const holds = await ev(host, () => window.__holds);
  const near = (t) => holds.some((h) => Math.abs(h - t) < 3000);
  await killFoe(host, orc);
  return [{ id: 'F3', check: 'a puppet foe\'s blow parried by the peer, held by its owner', pass: !!ok && j.parried.some(near),
    detail: `owner foe clock ${hostRate.toFixed(2)}x wall; raises ${j.raises}; parried at ${j.parried.join(', ')}; owner holds at ${holds.join(', ')}; the joiner's puppet staggered at ${j.staggered.join(', ')}` }];
}

export async function castWindup(host, joiner) {
  // A Sorcerer past the ranged minimum (6 m): the summon spot keeps to the player's room, 2 to 4 m away at the start,
  // so the spot is the farthest floor point 8 to 14 m away in a clear line from the host's eye.
  const sorc = await ev(host, async ({ type }) => {
    const col = window.__dctx().collider, me = window.__two.player().pos, eye = [me[0], me[1] + 1.5, me[2]];
    let best = null;
    for (let a = 0; a < 360; a += 15) {
      for (const d of [8, 10, 12, 14]) {
        const dx = Math.sin(a * Math.PI / 180), dz = Math.cos(a * Math.PI / 180);
        const wall = col.raycast(eye, [dx, 0, dz], d + 0.5);
        if (Number.isFinite(wall) && wall < d) continue;
        const p = [me[0] + dx * d, me[1] + 1.5, me[2] + dz * d], down = col.raycast(p, [0, -1, 0], 3);
        if (!Number.isFinite(down) || Math.abs(down - 1.5) > 0.3) continue;
        if (!best || d > best.d) best = { d, at: [p[0], p[1] - down, p[2]] };
      }
    }
    if (!best) return { why: 'no floor 8 to 14 m away in sight' };
    const i = await window.__dungeonSpawn(type, 14, best.at);
    return i == null ? { why: `the spawn at ${best.at} failed` } : { i, d: best.d };
  }, { type: SORCERER }).then((r) => r.i ?? r.why);
  if (typeof sorc !== 'number') return [{ id: 'E2', check: 'an enemy cast\'s wind-up on both peers', pass: false, detail: sorc }];
  const watch = (i) => {
    window.__casts = []; clearInterval(window.__castT);
    window.__castT = setInterval(() => {
      const f = window.__dctx()?.foes?.[i]; const s = f?.ai?._tac; const b = s?.state === 'windup' ? s.blow : null;
      if (b?.kind === 'cast') { const l = window.__casts; if (!l.length || l[l.length - 1].n !== b.n) l.push({ n: b.n, at: Date.now(), puppet: !!s.puppet }); }
    }, 20);
  };
  await ev(host, watch, sorc);
  const pup = await until(joiner.page, (t) => { const fs = window.__dctx().foes; const i = fs.findIndex((f) => f && !f.dead && f.mobileType === t && f.ai?._tac?.puppet); return i >= 0 ? i + 1 : null; }, SORCERER, { what: 'the joiner\'s puppet Sorcerer', timeout: 60000 }).then((v) => v - 1).catch(() => null);
  if (pup == null) return [{ id: 'E2', check: 'an enemy cast\'s wind-up on both peers', pass: false, detail: 'the joiner never drew the Sorcerer' }];
  await ev(joiner, watch, pup);
  let shots = [];
  const seenBoth = await until(joiner.page, () => window.__casts.length > 0, null, { what: 'a cast wind-up on the joiner', timeout: 300000, every: 500 }).then(async () => {
    shots = await Promise.all([shot(host, 'e2-host-cast'), shot(joiner, 'e2-joiner-cast')]);
    return true;
  }).catch(() => false);
  await sleep(2000);
  const h = await ev(host, () => window.__casts), j = await ev(joiner, () => window.__casts);
  const pairs = j.map((x) => { const o = h.find((y) => (y.n & 255) === x.n); return o ? x.at - o.at : null; }).filter((d) => d != null);
  const diag = await ev(host, (i) => { const a = window.__dctx().foes[i].ai; return { dist: +a._dist.toFixed(1), inSight: a.inSight, state: a._tac?.state, mag: window.__dctx().foes[i].entity.magicka }; }, sorc);
  await killFoe(host, sorc);
  return [{ id: 'E2', check: 'an enemy cast\'s wind-up on both peers', pass: seenBoth && pairs.length > 0,
    detail: `owner wind-ups ${h.length}, joiner ${j.length}; the joiner drew each ${pairs.map((d) => `${d} ms`).join(', ') || '-'} after the owner; the Sorcerer ${JSON.stringify(diag)}`, shots }];
}

export async function main(argv = process.argv.slice(2)) {
  const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : ['e2', 'c3', 'c4', 'c2', 'f3'];
  mkdirSync(SHOTS, { recursive: true });
  const t0 = Date.now();
  const stage = await standTwoClients({ n: 2 });
  const results = [];
  try {
    const [host, joiner] = stage.clients;
    for (const c of stage.clients) { await settleWindows(c); await recordLines(c); }
    await formParty(stage.clients);
    const seat = JSON.parse(await ev(host, () => window.__seat()));
    if (!seat.authority) throw new Error('the first client does not hold the room - the scenarios spawn foes on it');
    const joinerPeer = await ev(joiner, () => window.__two.online().id);
    for (const c of stage.clients) { const why = await armForGuard(c); if (why !== 'ok') throw new Error(`${c.label} could not be armed with a shield and a drawn saber: ${why}`); }
    console.log(`== stage ready after ${((Date.now() - t0) / 1000).toFixed(0)} s: one party, the host holds ${seat.location}`);
    const run = { e2: () => castWindup(host, joiner), c3: () => springboard(host, joiner), c4: () => partyThrow(host, joiner, joinerPeer), c2: () => cover(host, joiner, joinerPeer), f3: () => puppetParry(host, joiner, joinerPeer) };
    // Each scenario starts with both players back on the start marker, guards down, facing the same way.
    const home = await feetOf(host);
    for (const k of only) {
      const t = Date.now();
      for (const c of stage.clients) { await guard(c, false); await warp(c, home); }
      await sleep(3000);
      let rows;
      try { rows = await run[k](); } catch (e) { rows = [{ id: k.toUpperCase(), check: k, pass: false, detail: `threw: ${e.message}` }]; }
      for (const r of rows) { results.push(r); console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} ${r.check} (${((Date.now() - t) / 1000).toFixed(0)} s) - ${r.detail}${r.shots ? `\n     ${r.shots.join('\n     ')}` : ''}`); }
    }
    const errs = stage.clients.flatMap((c) => c.errors.map((e) => `${c.label}: ${e}`));
    if (errs.length) console.log(`== page errors: ${errs.slice(0, 8).join(' | ')}`);
  } finally {
    await stage.close();
  }
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${failed ? 'FAIL' : 'PASS'}: ${results.length - failed} of ${results.length} checks (${((Date.now() - t0) / 60000).toFixed(1)} min); screenshots in ${SHOTS}`);
  return failed ? 1 : 0;
}

if (isMain(import.meta.url)) main().then((code) => process.exit(code), (e) => { console.error(`the two-client probe failed: ${e?.stack ?? e}`); process.exit(2); });
