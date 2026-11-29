// @ts-check
// One bout on the relay. Pure: now and rng are handed to every call, which returns the words to fan. The state is
// plain data, so the room can checkpoint it whole.
import {
  newBout, boutTick, boutHit, boutMiss, boutFell, boutYield, boutPos, boutAtMarks, takeBoutEvents, boutLive, boutFighter, boutOver,
} from '../arena/arenaBout.js';
import {
  ARENA_FLOOR_CENTRE, ARENA_RING_R, ARENA_PVP_MARKS, ARENA_HIT, ARENA_HIT_HZ_MAX, ARENA_BUCKET_RATE, ARENA_BUCKET_DEPTH, ARENA_MELEE_REACH,
  ARENA_POSE_SLACK, ARENA_BOW_REACH, ARENA_SPELLS_IN, ARENA_SPELL_WINDOW_MS, ARENA_SPEED_MAX, ARENA_SPEED_SLACK, ARENA_JOIN_WAIT_MS,
  ARENA_GONE_MS, arenaBlowCap, arenaArmsOk, pvpVitality, ladderVitality, arenaLadderBout, ARENA_SPECTATORS_MAX, ARENA_CHEER_MS, arenaFoeStats, bannerClaim, ARENA_EX_BANNERS,
  ARENA_PRIVATE_VITALITY, ARENA_PRIVATE_MEMBERS_MAX, ARENA_PRIVATE_HIST_MAX, ARENA_PRIVATE_KICKED_MAX, ARENA_MEMBER_ID_RE,
  ARENA_BLOW_TIER_LEVEL, ARENA_BLOW_CHANCE, ARENA_BLOW_COOLDOWN_MIN_MS, ARENA_BLOW_COOLDOWN_MAX_MS, LADDER_JUDGES_SHARE, ARENA_TICKET_RE,
} from './arenaLaw.js';
import { BLOW, blowShapesOf, inBlow } from '../ai/blowShapes.js';

const C = ARENA_FLOOR_CENTRE;
const toLevel = (xz) => [C[0] + xz[0], C[2] + xz[1]];
// Equals boutMarks in src/arena/arenaFighters.js.
export const MARK_APART = 6;
export function arenaMarks(sides, perSide) {
  const out = [];
  for (let s = 0; s < sides; s++) {
    const marks = [];
    for (let k = 0; k < perSide[s]; k++) {
      if (sides === 2) marks.push([(s === 0 ? -1 : 1) * MARK_APART, (k - (perSide[s] - 1) / 2) * 2.5]);
      else { const a = (s / sides) * Math.PI * 2 + Math.PI; marks.push([Math.cos(a) * MARK_APART + k * 1.5, Math.sin(a) * MARK_APART]); }
    }
    out.push(marks);
  }
  return out;
}
// The client names the relay's fighters from this seed (fighterIdentity in src/arena/arenaFighters.js), so every
// screen bills them alike.
export const arenaBoutSeed = (o) => parseInt(String(o).slice(0, 8), 16) >>> 0;
export const arenaAiTemper = (seed, i, mobile) => (mobile < 128 ? 0 : 0.2 + (((Math.imul((seed ^ (0x9e3779b1 * (i + 1))) >>> 0, 0x85ebca6b) >>> 8) % 1000) / 1000) * 0.7);

export const AI_ENGAGE = 0.85;
export const AI_RESAY_M = 1.2;
export const AI_RESAY_MS = 900;

/** @param {{ o: string, kind: 'pvp'|'pve'|'ex', f: any[], tier?: number, bout?: number, ex?: any, casual?: boolean, equal?: boolean, priv?: boolean, now: number }} p */
export function openBout({ o, kind, f, tier = 0, bout = 0, ex = null, casual = false, equal = false, priv = false, now }) {
  const seed = arenaBoutSeed(o);
  const st = {
    o, kind, at: now, seed, phase: 'wait', tier: kind === 'ex' ? ex.tier : tier, bout, b: null, res: null, owed: [], said: false, endAt: NaN, spectators: 0, cheer: {},
    f: f.map((x, i) => ({ id: `p${i}`, sub: x.sub, name: x.name, side: i, lv: x.lv ?? 1, cl: x.cl ?? null, rating: x.rating ?? null, title: x.title ?? null, banner: bannerClaim(x.banner), in: false, ...(typeof x.tk === 'string' && ARENA_TICKET_RE.test(x.tk) ? { tk: x.tk } : {}) })),
    ai: [], ref: {}, last: {}, gone: {},
    casual: kind === 'pvp' && casual === true,
    equal: kind === 'pvp' && equal === true,
    priv: kind === 'pvp' && priv === true,
  };
  if (kind === 'ex') {
    st.hour = ex.hour;
    const marks = arenaMarks(2, [1, 1]);
    st.ai = ex.opponents.map((x, i) => {
      const body = arenaFoeStats(x.mobile, x.level);
      return { id: `a${i}`, i, mobile: body.mobile, level: body.level, hp: body.hp, dmg: body.dmg, speed: body.speed, every: body.every, windup: body.windup, reach: body.reach, side: i,
        temper: arenaAiTemper(seed, i, body.mobile), pos: toLevel(marks[i][0]), mv: null, atk: null, nextAt: 0, said: null, elite: !!body.elite, blowAt: 0 };
    });
    startLaw(st, now);
    return st;
  }
  if (kind === 'pve') {
    const L = arenaLadderBout(tier, bout);
    if (!L) throw new Error('arenaBrain: no such ladder bout');
    st.free = L.free;
    const sides = L.free ? L.foes.length + 1 : 2;
    const per = Array(sides).fill(0); per[0] = 1;
    L.foes.forEach((x, i) => { per[L.free ? i + 1 : 1]++; });
    const marks = arenaMarks(sides, per);
    const used = Array(sides).fill(0); used[0] = 1;
    st.ai = L.foes.map((x, i) => {
      const side = L.free ? i + 1 : 1;
      const mark = marks[side][used[side]++];
      return { id: `a${i}`, i, mobile: x.mobile, level: x.level, hp: x.hp, dmg: x.dmg, speed: x.speed, every: x.every, windup: x.windup, reach: x.reach, side,
        temper: arenaAiTemper(seed, i, x.mobile), pos: toLevel(mark), mv: null, atk: null, nextAt: 0, said: null, elite: !!x.elite, blowAt: 0 };
    });
    st.mark0 = marks[0][0];
  }
  return st;
}

export const fighterOfSub = (st, sub) => st.f.find((x) => x.sub === sub) ?? null;

export function joinBout(st, sub, r, now) {
  if (st.phase === 'void' || (st.b && boutOver(st.b) && st.b.phase === 'done')) return { no: 'no bout' };
  const me = fighterOfSub(st, sub);
  if (r === 'f') {
    if (!me) return { no: 'not yours' };
    me.in = true;
    delete st.gone[me.id];
    if (st.phase === 'wait' && st.f.every((x) => x.in)) startLaw(st, now);
    return { role: 'f', id: me.id };
  }
  if (me) return { role: 'f', id: me.id };
  if (st.spectators >= ARENA_SPECTATORS_MAX) return { no: 'seats full' };
  st.spectators++;
  return { role: 's' };
}
export function leaveSeat(st) { st.spectators = Math.max(0, st.spectators - 1); }

function startLaw(st, now) {
  st.phase = 'law';
  const fighters = st.f.map((x) => ({
    id: x.id, name: x.name, side: x.side, ai: false, temper: 0,
    // A ladder fighter's vitality comes from the signed level alone, never from the health the client claimed. A
    // private session gives every fighter the same vitality.
    maxHealth: st.kind === 'pvp' ? (st.equal ? ARENA_PRIVATE_VITALITY : pvpVitality(x.lv)) : ladderVitality(x.cl, x.lv, st.tier),
  }));
  for (const a of st.ai) fighters.push({ id: a.id, name: '-', side: a.side, ai: true, temper: a.temper, maxHealth: a.hp });
  st.b = newBout({ id: st.o, kind: st.kind === 'pvp' ? 'pvp' : st.kind === 'ex' ? 'exhibition' : 'ladder', fighters, ring: { centre: [C[0], C[2]], radius: ARENA_RING_R }, now, tier: st.tier,
    judgesFloor: st.kind === 'pve' ? LADDER_JUDGES_SHARE : 0 });
  for (const x of fighters) st.ref[x.id] = { bucket: ARENA_BUCKET_DEPTH, bucketAt: now, hits: [], spells: [], q: -1, qAt: -Infinity };
}

export function poseOf(st, id, x, z, now) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const was = st.last[id];
  if (was) {
    const dt = Math.max(0, now - was[2]) / 1000;
    if (Math.hypot(x - was[0], z - was[1]) > ARENA_SPEED_MAX * dt + ARENA_SPEED_SLACK + (dt > 2 ? ARENA_SPEED_MAX : 0)) return false;
  }
  st.last[id] = [x, z, now];
  if (st.b) boutPos(st.b, id, [x, z]);
  return true;
}

// Only a fighter with no place yet is seated on its mark: a reconnect mid-fight keeps its own place.
export function seatOnMark(st, id, now) {
  const f = st.f.find((x) => x.id === id);
  if (!f || st.last[id]) return false;
  const xz = toLevel(ARENA_PVP_MARKS[f.side] ?? ARENA_PVP_MARKS[0]);
  st.last[id] = [xz[0], xz[1], now];
  if (st.b) boutPos(st.b, id, xz);
  return true;
}

function whereIs(st, id, now) {
  const a = st.ai.find((q) => q.id === id);
  if (a) return aiAt(a, now);
  const p = st.last[id];
  return p ? [p[0], p[1]] : null;
}
export function aiAt(a, now) {
  const m = a.mv;
  if (!m || !(m.v > 0)) return a.pos;
  const len = Math.hypot(m.tx - m.x, m.tz - m.z);
  if (len < 1e-6) return [m.tx, m.tz];
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return [m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along];
}

const hpOf = (st, id) => boutFighter(st.b, id);
export function hpWord(st) {
  return { k: 'hp', h: st.b ? st.b.fighters.map((x) => [x.id, Math.max(0, Math.round(x.health)), Math.max(1, Math.round(x.maxHealth))]) : [] };
}

export function refBlow(st, id, { i: to, d, r, w = -1, m = 0, q = null }, now, wa = null) {
  const out = { words: [], got: 0 };
  if (!st.b || !boutLive(st.b) || id === to) return out;
  const a = hpOf(st, id), t = hpOf(st, to);
  if (!a || !t || a.out || t.out || a.side === t.side) return out;
  const M = st.ref[id];
  M.hits = M.hits.filter((x) => now - x < 1000);
  const same = q != null && q === M.q && now - M.qAt < 250;
  if (!same) {
    if (M.hits.length >= ARENA_HIT_HZ_MAX) return out;
    if (r === ARENA_HIT.Spell) {
      M.spells = M.spells.filter((x) => now - x < ARENA_SPELL_WINDOW_MS);
      if (M.spells.length >= ARENA_SPELLS_IN) return out;
      M.spells.push(now);
    }
    M.hits.push(now); M.q = q ?? -1; M.qAt = now;
  }
  const from = whereIs(st, id, now), at = whereIs(st, to, now);
  if (!from || !at) return out;
  const gap = Math.hypot(from[0] - at[0], from[1] - at[1]);
  if (r === ARENA_HIT.Melee && gap > ARENA_MELEE_REACH + ARENA_POSE_SLACK) { boutMiss(st.b, { from: id, now }); return { words: takeWords(st), got: 0 }; }
  if (r === ARENA_HIT.Shaft && (gap > ARENA_BOW_REACH || (arenaArmsOk(wa) && wa[1] !== 1))) return out;
  M.bucket = Math.min(ARENA_BUCKET_DEPTH, M.bucket + (Math.max(0, now - M.bucketAt) / 1000) * ARENA_BUCKET_RATE);
  M.bucketAt = now;
  const want = Math.max(0, Number(d) || 0);
  const got = Math.max(0, Math.floor(Math.min(want, arenaBlowCap({ r, w, m, wa }), M.bucket)));
  M.bucket -= got;
  if (!(got > 0)) { boutMiss(st.b, { from: id, now }); return { words: takeWords(st), got: 0 }; }
  land(st, id, to, got, now, got >= t.maxHealth * 0.15);
  return { words: takeWords(st), got };
}

function land(st, from, to, dmg, now, crit = false) {
  const t = hpOf(st, to);
  const health = t.health - dmg;
  boutHit(st.b, { from, to, dmg, health: Math.max(1, health), crit, now });
  if (health <= 1) boutFell(st.b, to, now);
}

export function yieldOf(st, id, now) {
  if (!st.b) return { words: [], no: 'not-live' };
  const no = boutYield(st.b, id, now);
  return { words: takeWords(st), no };
}

export function cheerOf(st, key, c, now) {
  if (now - (st.cheer[key] ?? -Infinity) < ARENA_CHEER_MS) return null;
  st.cheer[key] = now;
  st.crowd = (st.crowd && now - st.crowd.at < 1500 && st.crowd.c === c) ? { c, n: Math.min(ARENA_SPECTATORS_MAX, st.crowd.n + 1), at: now } : { c, n: 1, at: now };
  return { k: 'cr', c, n: st.crowd.n };
}

function takeWords(st) {
  const e = st.b ? takeBoutEvents(st.b) : [];
  if (!e.length) return [];
  // The relay hosts the bout, so a heal event restores every fighter to full health and the hp word says so.
  if (e.some((x) => x.k === 'heal')) for (const f of st.b.fighters) f.health = f.maxHealth;
  /** @type {any[]} */
  const words = [{ k: 'ev', e: e.map(evWire) }];
  if (e.some((x) => x.k === 'hit' || x.k === 'heal' || x.k === 'fall')) words.push(hpWord(st));
  return words;
}
const evWire = (x) => {
  const o = { k: x.k, at: x.at };
  for (const f of ['a', 'b', 'dmg', 'n', 'side', 'how']) if (x[f] !== undefined) o[f] = x[f];
  return o;
};

function foeOf(st, a, now) {
  const me = aiAt(a, now);
  let best = null, bd = Infinity;
  for (const x of st.b.fighters) {
    if (x.out || x.side === a.side || x.id === a.id) continue;
    const p = whereIs(st, x.id, now);
    if (!p) continue;
    const d = Math.hypot(p[0] - me[0], p[1] - me[1]);
    if (d < bd) { bd = d; best = { id: x.id, p, d }; }
  }
  return best;
}

export function stepBout(st, now, rng = Math.random) {
  const words = [];
  if (st.phase === 'void') return words;
  if (st.phase === 'wait') {
    if (now - st.at >= ARENA_JOIN_WAIT_MS) { st.phase = 'void'; words.push({ k: 'no', m: 'void' }); }
    return words;
  }
  const b = st.b;
  if (b.phase === 'walk') for (const x of b.fighters) if (!x.atMark) boutAtMarks(b, x.id, now);
  // Both players gone together void the bout; the forfeit below would hand one of them a win nobody fought for.
  if (boutLive(b) && st.kind === 'pvp' && st.f.length === 2 && st.f.every((x) => st.gone[x.id] != null && now - st.gone[x.id] >= ARENA_GONE_MS)) {
    st.phase = 'void';
    words.push({ k: 'no', m: 'no contest' });
    return words;
  }
  if (boutLive(b)) for (const x of st.f) {
    const g = st.gone[x.id];
    const lf = boutFighter(b, x.id);
    if (g != null && now - g >= ARENA_GONE_MS && lf && !lf.out) {
      boutFell(b, x.id, now);
      if (b.result) b.result.how = 'forfeit';
      for (const e of b.events) if (e.k === 'end' && e.how === 'fall') e.how = 'forfeit';
    }
  }
  if (boutLive(b)) for (const a of st.ai) words.push(...aiStep(st, a, now, rng));
  boutTick(b, now, rng);
  words.push(...takeWords(st));
  if (b.result && !st.said) {
    st.said = true;
    st.endAt = now;
    st.res = { side: b.result.side, how: b.result.how };
    st.owed = receiptsOwed(st);
  }
  return words;
}

function aiStep(st, a, now, rng) {
  const out = [];
  const me = boutFighter(st.b, a.id);
  if (!me || me.out) { if (a.mv) { a.pos = aiAt(a, now); a.mv = null; } a.atk = null; return out; }
  if (a.atk && now >= a.atk.at) {
    const { tg, s, yw, ox, oz } = a.atk;
    a.atk = null;
    const t = boutFighter(st.b, tg), p = whereIs(st, tg, now), here = aiAt(a, now);
    const hit = !!(t && !t.out && p) && (s ? inBlow({ kind: s, origin: [ox, 0, oz], yaw: yw }, p[0], p[1]) : Math.hypot(p[0] - here[0], p[1] - here[1]) <= a.reach + ARENA_POSE_SLACK * 0.5);
    if (hit && t) {
      const roll = a.dmg[0] + Math.floor(rng() * (a.dmg[1] - a.dmg[0] + 1));
      const dmg = s ? Math.max(1, Math.round(roll * BLOW[s].mult)) : roll;
      if (tg.startsWith('p')) out.push({ k: 'blow', i: a.id, d: dmg, to: tg });
      land(st, a.id, tg, dmg, now, dmg >= t.maxHealth * 0.15);
    } else boutMiss(st.b, { from: a.id, now });
    return out;
  }
  if (a.atk) return out;
  const foe = foeOf(st, a, now);
  if (!foe) { if (a.mv) { a.pos = aiAt(a, now); a.mv = null; out.push(mvWord(a, now)); } return out; }
  if (foe.d <= a.reach * AI_ENGAGE) {
    if (a.mv) { a.pos = aiAt(a, now); a.mv = null; out.push(mvWord(a, now)); }
    if (now >= a.nextAt) {
      const shapes = (a.level >= ARENA_BLOW_TIER_LEVEL || a.elite) && now >= (a.blowAt ?? 0) && !st.ai.some((o) => o !== a && o.atk?.s && o.atk.at > now) ? blowShapesOf(a.mobile) : [];
      if (shapes.length && rng() < ARENA_BLOW_CHANCE) {
        const s = shapes[Math.floor(rng() * shapes.length)];
        const at = aiAt(a, now), yw = Math.atan2(foe.p[0] - at[0], foe.p[1] - at[1]);
        a.atk = { at: now + Math.round(BLOW[s].windup * 1000), tg: foe.id, s, yw: r2(yw), ox: r2(at[0]), oz: r2(at[1]) };
        a.blowAt = now + ARENA_BLOW_COOLDOWN_MIN_MS + Math.floor(rng() * (ARENA_BLOW_COOLDOWN_MAX_MS - ARENA_BLOW_COOLDOWN_MIN_MS));
        a.nextAt = a.atk.at + a.every;
        out.push({ k: 'atk', i: a.id, at: a.atk.at, x: foe.p[0], z: foe.p[1], tg: foe.id, s, yw: a.atk.yw, ox: a.atk.ox, oz: a.atk.oz });
        return out;
      }
      a.atk = { at: now + a.windup, tg: foe.id };
      a.nextAt = now + a.every;
      out.push({ k: 'atk', i: a.id, at: a.atk.at, x: foe.p[0], z: foe.p[1], tg: foe.id });
    }
    return out;
  }
  const here = aiAt(a, now);
  const dx = foe.p[0] - here[0], dz = foe.p[1] - here[1], d = Math.hypot(dx, dz);
  const stop = Math.max(0, d - a.reach * 0.7);
  const tx = here[0] + (dx / d) * stop, tz = here[1] + (dz / d) * stop;
  const said = a.said;
  if (!a.mv || !said || Math.hypot(said[0] - tx, said[1] - tz) > AI_RESAY_M || now - a.mv.at > AI_RESAY_MS) {
    a.pos = here;
    a.mv = { x: here[0], z: here[1], tx, tz, v: a.speed, at: now };
    a.said = [tx, tz];
    out.push(mvWord(a, now));
  }
  return out;
}
const r2 = (v) => Math.round(v * 100) / 100;
const mvWord = (a, now) => (a.mv ? { k: 'mv', i: a.id, x: r2(a.mv.x), z: r2(a.mv.z), tx: r2(a.mv.tx), tz: r2(a.mv.tz), v: a.mv.v, at: a.mv.at } : { k: 'mv', i: a.id, x: r2(a.pos[0]), z: r2(a.pos[1]), tx: r2(a.pos[0]), tz: r2(a.pos[1]), v: 0, at: now });

function receiptsOwed(st) {
  const r = st.res;
  if (st.kind === 'ex' || st.casual) return [];
  if (st.kind === 'pvp') return [{ a: 'p', j: st.o, f: [st.f[0].sub, st.f[1].sub], r: r.side === 0 ? 0 : r.side === 1 ? 1 : 2, h: r.how === 'judges' && r.side === null ? 'judges' : r.how }];
  return [{ a: 'l', j: st.o, s: st.f[0].sub, q: st.tier, u: st.bout, r: r.side === 0 ? 1 : 0, h: r.how, ...(st.f[0].tk ? { z: st.f[0].tk } : {}) }];
}

export function fighterGone(st, sub, now, gone = true) {
  const me = fighterOfSub(st, sub);
  if (!me) return;
  if (gone) st.gone[me.id] = now; else delete st.gone[me.id];
}

export function stateWord(st, me = '') {
  const b = st.b;
  const ph = st.phase === 'void' ? 'void' : st.phase === 'wait' ? 'wait' : b.phase;
  const fighters = b ? b.fighters : st.f.map((x) => ({ id: x.id, name: x.name, side: x.side, health: 1, maxHealth: 1, out: null, ai: false, temper: 0 }));
  const meta = (id) => { const a = st.ai.find((q) => q.id === id); return a ? { mob: a.mobile, ai: 1 } : { mob: -1, ai: 0 }; };
  return {
    k: 'st', o: st.o, kind: st.kind, ph, pa: b ? b.phaseAt : st.at, fa: b && Number.isFinite(b.fightAt) ? b.fightAt : null, lim: b ? b.limitMs : 0,
    f: fighters.map((x) => { const m = meta(x.id); return [x.id, x.name, x.side, Math.max(0, Math.round(x.health)), Math.max(1, Math.round(x.maxHealth)), x.out ?? '', m.ai, m.mob, Math.round((x.temper ?? 0) * 100), '', '']; }),
    me, sp: st.spectators, ...(st.kind === 'pve' ? { tier: st.tier, bout: st.bout } : {}), ...(st.kind === 'ex' ? { h: st.hour } : {}), ...(st.casual ? { u: 1 } : {}), ...(st.res ? { res: st.res } : {}),
  };
}
export const aiWords = (st, now) => st.ai.map((a) => mvWord(a, now));
export function liveEntry(st) {
  if (st.kind === 'ex') return { o: st.o, kind: 'ex', h: st.hour, a: { b: ARENA_EX_BANNERS[0] }, b: { b: ARENA_EX_BANNERS[1] }, tier: st.tier, sp: st.spectators, at: st.at };
  const bill = (x) => ({ n: x.name, ...(x.rating != null ? { r: x.rating } : {}), ...(x.title ? { t: x.title } : {}), ...(x.banner ? { b: x.banner } : {}) });
  return { o: st.o, kind: st.kind, a: bill(st.f[0]), ...(st.f[1] ? { b: bill(st.f[1]) } : {}), ...(st.kind === 'pve' ? { tier: st.tier } : {}), ...(st.casual ? { u: 1 } : {}), sp: st.spectators, at: st.at };
}
export const boutFinished = (st) => st.phase === 'void' || (!!st.b && st.b.phase === 'done');

// Session state is stored in the room's storage as arenasession: { v, code, host, hostName, at, hostGoneAt,
// members, kicked, hist, red, blue, bout, locked }. The wire names a member by its m<n> id, never by account.

export function openSession({ code, host, now }) {
  const S = { v: 1, code, host: host.sub, hostName: host.name, at: now, hostGoneAt: null, members: {}, kicked: [], hist: [], red: null, blue: null, bout: null, locked: false };
  S.members[host.sub] = { id: 'm1', name: host.name, guest: false, title: host.title ?? null, banner: bannerClaim(host.banner), seen: now };
  return S;
}
function freeMemberId(S) {
  const used = new Set(Object.values(S.members).map((x) => x.id));
  for (let n = 1; n <= 999; n++) if (!used.has(`m${n}`)) return `m${n}`;
  return null;
}
export const sessionSubOf = (S, id) => (typeof id === 'string' && ARENA_MEMBER_ID_RE.test(id) ? Object.entries(S.members).find(([, x]) => x.id === id)?.[0] ?? null : null);
/**
 * @param {any} S
 * @param {any} who
 * @param {number} now
 * @param {(sub: string) => boolean} [here]
 * @param {string[]} [keep]
 */
export function sessionJoin(S, who, now, here = () => false, keep = []) {
  if (S.kicked.includes(who.sub)) return { no: 'removed' };
  let me = S.members[who.sub];
  if (!me) {
    if (S.locked) return { no: 'locked' };
    if (Object.keys(S.members).length >= ARENA_PRIVATE_MEMBERS_MAX) {
      const gone = Object.entries(S.members).filter(([sub]) => sub !== S.host && !here(sub) && !keep.includes(sub)).sort((a, b) => a[1].seen - b[1].seen)[0];
      if (!gone) return { no: 'session full' };
      delete S.members[gone[0]];
      if (S.red === gone[0]) S.red = null;
      if (S.blue === gone[0]) S.blue = null;
    }
    me = S.members[who.sub] = { id: /** @type {string} */ (freeMemberId(S)), name: who.name, guest: !!who.guest, title: who.title ?? null, banner: bannerClaim(who.banner), seen: now };
  } else Object.assign(me, { name: who.name, guest: !!who.guest, title: who.title ?? me.title ?? null, banner: bannerClaim(who.banner) ?? me.banner ?? null, seen: now });
  if (who.sub === S.host) S.hostGoneAt = null;
  return { member: me };
}
function fighterNo(S, sub, here) {
  const x = sub ? S.members[sub] : null;
  if (!x || !here(sub)) return 'not here';
  if (x.guest) return 'guest fighter';
  return null;
}
export function sessionPick(S, { r, b }, here, standing = false) {
  if (standing) return { no: 'bout on' };
  const red = r === undefined ? undefined : r === '' ? null : sessionSubOf(S, r) ?? false;
  const blue = b === undefined ? undefined : b === '' ? null : sessionSubOf(S, b) ?? false;
  if (red === false || blue === false) return { no: 'not here' };
  for (const sub of [red, blue]) if (sub) { const no = fighterNo(S, sub, here); if (no) return { no }; }
  if (red && blue && red === blue) return { no: 'same fighter' };
  if (red !== undefined) { S.red = red; if (red && S.blue === red && blue === undefined) S.blue = null; }
  if (blue !== undefined) { S.blue = blue; if (blue && S.red === blue && red === undefined) S.red = null; }
  return { ok: true };
}
export function sessionGoFighters(S, here, standing = false) {
  if (standing) return { no: 'bout on' };
  if (!S.red || !S.blue) return { no: 'no picks' };
  if (S.red === S.blue) return { no: 'same fighter' };
  for (const sub of [S.red, S.blue]) { const no = fighterNo(S, sub, here); if (no) return { no }; }
  return { f: [S.red, S.blue].map((sub) => ({ sub, name: S.members[sub].name, lv: 1, title: S.members[sub].title ?? null, banner: S.members[sub].banner ?? null })) };
}
export function sessionKick(S, id) {
  const sub = sessionSubOf(S, id);
  if (!sub) return { no: 'not here' };
  if (sub === S.host) return { no: 'host only' };
  delete S.members[sub];
  if (S.red === sub) S.red = null;
  if (S.blue === sub) S.blue = null;
  if (!S.kicked.includes(sub)) S.kicked.push(sub);
  if (S.kicked.length > ARENA_PRIVATE_KICKED_MAX) S.kicked.splice(0, S.kicked.length - ARENA_PRIVATE_KICKED_MAX);
  return { sub };
}
export function sessionHist(S, st, now) {
  if (!st?.res || st.f.length !== 2) return false;
  S.hist.push({ red: st.f[0].name, blue: st.f[1].name, winner: st.res.side === 0 || st.res.side === 1 ? st.res.side : null, how: String(st.res.how ?? '').slice(0, 12), at: now });
  if (S.hist.length > ARENA_PRIVATE_HIST_MAX) S.hist.splice(0, S.hist.length - ARENA_PRIVATE_HIST_MAX);
  return true;
}
export function sessionWord(S, sub, here, st = null) {
  const idOf = (s) => (s && S.members[s] ? S.members[s].id : '');
  const num = (id) => Number(String(id).slice(1));
  const list = Object.entries(S.members).sort((a, b) => (a[0] === S.host ? -1 : b[0] === S.host ? 1 : num(a[1].id) - num(b[1].id)));
  const standing = st && st.priv ? st : null;
  const ph = standing ? (standing.phase === 'void' ? 'void' : standing.phase === 'wait' ? 'wait' : standing.b?.phase ?? 'wait') : '';
  return {
    k: 'pss', c: S.code, hn: S.hostName, hm: idOf(S.host), h: sub === S.host ? 1 : 0, me: idOf(sub),
    m: list.map(([s, x]) => [x.id, x.name, x.guest ? 1 : 0, here(s) ? 1 : 0, x.title ?? '', x.banner ?? '']),
    r: idOf(S.red), b: idOf(S.blue), o: standing ? standing.o : '', ph,
    f: standing && standing.f.every((x) => idOf(x.sub)) ? standing.f.map((x) => idOf(x.sub)) : [],
    hist: [...S.hist].reverse().map((h) => [h.red, h.blue, h.winner === 0 || h.winner === 1 ? h.winner : -1, h.how]),
    lo: S.locked ? 1 : 0,
  };
}
