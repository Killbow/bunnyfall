// @ts-check
// BUNNYFALL: the work of the Company callings (src/net/callingWorkLaw.js), kept per Company in company_calling. Each
// calling's room reads `callingWorkView` (open to anyone in the hall) and members act through `callingAct`. The work
// reads only what the account service already records: Renown XP per region and seat week (company_territory), the
// treasury and the Company Stores (guild_prof_stores rows the Company owns).
import { guildActorOf } from './guilds.js';
import { mustChange } from './realm.js';
import { seatWeekOf } from '../../src/net/townSeatLaw.js';
import { callingOfTag } from '../../src/net/callingLaw.js';
import { GUILD_TREASURY_MAX } from '../../src/net/guildLaw.js';
import { REGION_NAMES } from '../../src/formats/mapsTables.js';
import {
  dayOf, contractBoard, clientWalks, PRICES, WORD_GAIN, WORD_LOSS, WORD_MAX, wordTier,
  XP_PER_SAMPLE, STUDY_PER_DAY, BREACH_AT, SEAL_COST, researchTier, WROTHGARIAN_REGION,
  EYE_COST, EYES_MAX, eyeDay, SIGNATURE_DAYS, SIGNATURE_XP, BAY_REGIONS,
  pleaBoard, PLEA_XP, RESIDENTS_MAX, FOOD_PER_RESIDENT,
  WORKS, workOf, voteWinner, STRONGHOLD_STAGES,
} from '../../src/net/callingWorkLaw.js';

const LOG_MAX = 12;
const CATCH_UP_DAYS = 14;
const weekOfS = (/** @type {number} */ s) => seatWeekOf(s * 1000);
const weekOfDay = (/** @type {number} */ d) => weekOfS(d * 86_400);
const who = (/** @type {any} */ me) => String(me?.name ?? 'A member').slice(0, 40);
const regionName = (/** @type {number} */ r) => REGION_NAMES[r] ?? 'the Bay';

/** Renown XP the Company earned in `region` from seat week `fromWeek` on. */
async function xpIn(db, gid, region, fromWeek) {
  const r = await db.prepare('SELECT COALESCE(SUM(xp), 0) AS xp FROM company_territory WHERE guild_id = ?1 AND region = ?2 AND week >= ?3').bind(gid, region, fromWeek).first();
  return Number(r?.xp ?? 0);
}

/** Statements that take `units` from the Company's own Stores rows whose material starts with one of `prefixes`,
 *  or null when the Stores hold fewer. `upTo` takes what there is, up to `units`, and says how many in `.taken`. */
async function storesTake(db, gid, prefixes, units, by, nowS, { upTo = false } = {}) {
  const { results } = await db.prepare("SELECT rowid AS rid, material, qty FROM guild_prof_stores WHERE guild_id = ? AND dep_player = '' AND dep_char = '' AND qty > 0 ORDER BY material").bind(gid).all();
  let left = units;
  const stmts = [];
  for (const r of results ?? []) {
    if (!left) break;
    if (!prefixes.some((p) => String(r.material).startsWith(p))) continue;
    const k = Math.min(left, Number(r.qty));
    left -= k;
    stmts.push(db.prepare('UPDATE guild_prof_stores SET qty = qty - ?2, moved_by = ?3, moved_at = ?4 WHERE rowid = ?1 AND guild_id = ?5 AND qty >= ?2').bind(r.rid, k, by, nowS, gid), mustChange(db));
  }
  if (left && !upTo) return null;
  return { stmts, taken: units - left };
}

const treasury = (db, gid, delta, by, nowS, kind) => (delta >= 0
  ? db.prepare(`UPDATE guilds SET treasury = treasury + ?2, realm_gold = realm_gold + ?2, moved_by = ?3, moved_at = ?4, moved_kind = ?5 WHERE id = ?1 AND treasury <= ?6 - ?2`).bind(gid, delta, by, nowS, kind, GUILD_TREASURY_MAX)
  : db.prepare(`UPDATE guilds SET treasury = treasury - ?2, realm_gold = MIN(realm_gold, treasury - ?2), moved_by = ?3, moved_at = ?4, moved_kind = ?5 WHERE id = ?1 AND treasury >= ?2`).bind(gid, -delta, by, nowS, kind));

const logged = (st, nowS, line) => { st.log = [{ at: nowS, line: String(line).slice(0, 160) }, ...(st.log ?? [])].slice(0, LOG_MAX); };

// ---------------------------------------------------------------------------------------------------------------
// Each calling: `init` (a new Company's first state), `settle` (the days and weeks gone by, before anything is read),
// `view` (what the room shows) and `acts` (what members do). Each act returns `{ error }` or `{ stmts?, line? }`.

const tacc = {
  init: (_db, _gid, nowS) => ({ word: 0, day: dayOf(nowS), taken: {}, walked: [], done: [], log: [] }),
  async settle(_db, _gid, st, nowS) {
    const day = dayOf(nowS);
    if (st.day === day) return;
    const lost = Object.keys(st.taken ?? {}).filter((s) => !(st.done ?? []).includes(Number(s))).length;
    if (lost) { st.word = Math.max(0, (st.word ?? 0) - WORD_LOSS * lost); logged(st, nowS, `${lost} contract${lost > 1 ? 's' : ''} left unfinished. The Word fell.`); }
    Object.assign(st, { day, taken: {}, walked: [], done: [] });
  },
  async view(db, gid, st) {
    const board = contractBoard(gid, st.day, st.word);
    const rows = [];
    for (const c of board) {
      const t = st.taken?.[c.slot];
      const row = { ...c, state: st.done.includes(c.slot) ? 'done' : st.walked.includes(c.slot) ? 'walked' : t ? 'taken' : 'open', price: t?.price ?? null, have: 0, need: 0 };
      if (t) {
        const work = PRICES[t.price].work;
        row.need = c.kind === 'provisions' ? Math.ceil(c.food * work) : Math.ceil(c.xp * work);
        row.have = c.kind === 'provisions' ? 0 : Math.max(0, (await xpIn(db, gid, c.region, t.week)) - t.base);
      }
      rows.push(row);
    }
    return { word: st.word, tier: wordTier(st.word).name, board: rows, log: st.log };
  },
  acts: {
    async take(db, gid, st, me, nowS, { slot, price }) {
      const c = contractBoard(gid, st.day, st.word).find((x) => x.slot === slot);
      if (!c || !Object.hasOwn(PRICES, price)) return { error: 'calling-act' };
      if (st.taken[slot] || st.walked.includes(slot) || st.done.includes(slot)) return { error: 'calling-taken' };
      if (clientWalks(gid, st.day, slot, price)) { st.walked.push(slot); return { line: `${who(me)} named a ${price} price. The client walked away.` }; }
      const week = weekOfS(nowS);
      st.taken[slot] = { price, week, base: c.kind === 'provisions' ? 0 : await xpIn(db, gid, c.region, week), by: who(me) };
      return { line: `${who(me)} took the ${c.kind} contract at a ${price} price.` };
    },
    async deliver(db, gid, st, me, nowS, { slot }) {
      const c = contractBoard(gid, st.day, st.word).find((x) => x.slot === slot), t = st.taken?.[slot];
      if (!c || !t || st.done.includes(slot)) return { error: 'calling-act' };
      const p = PRICES[t.price], stmts = [];
      if (c.kind === 'provisions') {
        const take = await storesTake(db, gid, ['food:'], Math.ceil(c.food * p.work), 'Provisions', nowS);
        if (!take) return { error: 'calling-stores' };
        stmts.push(...take.stmts);
      } else if ((await xpIn(db, gid, c.region, t.week)) - t.base < Math.ceil(c.xp * p.work)) return { error: 'calling-unfinished' };
      const pay = Math.round(c.pay * p.pay);
      stmts.push(treasury(db, gid, pay, 'Crimson Ledger', nowS, 'calling'), mustChange(db));
      st.done.push(slot);
      st.word = Math.min(WORD_MAX, (st.word ?? 0) + WORD_GAIN[t.price]);
      return { stmts, line: `${who(me)} closed the ${c.kind} contract: ${pay} gold to the strongbox.` };
    },
  },
};

const twc = {
  init: async (db, gid) => ({ bankedXp: await xpIn(db, gid, WROTHGARIAN_REGION, 0), jars: 0, studied: 0, studyDay: 0, studyToday: 0, breached: false, log: [] }),
  async settle(_db, _gid, st, nowS) { if (st.studyDay !== dayOf(nowS)) { st.studyDay = dayOf(nowS); st.studyToday = 0; } },
  async view(db, gid, st) {
    const waiting = Math.floor(Math.max(0, (await xpIn(db, gid, WROTHGARIAN_REGION, 0)) - st.bankedXp) / XP_PER_SAMPLE);
    return { jars: st.jars, studied: st.studied, tier: researchTier(st.studied), waiting, studyLeft: Math.max(0, STUDY_PER_DAY - st.studyToday), breached: st.breached, log: st.log };
  },
  acts: {
    async bank(db, gid, st, me) {
      const total = await xpIn(db, gid, WROTHGARIAN_REGION, 0), n = Math.floor(Math.max(0, total - st.bankedXp) / XP_PER_SAMPLE);
      if (!n) return { error: 'calling-nothing' };
      st.bankedXp += n * XP_PER_SAMPLE;
      st.jars += n;
      if (st.jars >= BREACH_AT) st.breached = true;
      return { line: st.breached ? `${who(me)} sealed ${n} jars into the bell. It cracked: haze in the lab.` : `${who(me)} sealed ${n} jars of haze into the bell.` };
    },
    async study(_db, _gid, st, me) {
      if (st.breached) return { error: 'calling-breached' };
      const n = Math.min(st.jars, STUDY_PER_DAY - st.studyToday);
      if (n <= 0) return { error: 'calling-nothing' };
      const before = researchTier(st.studied);
      st.jars -= n; st.studied += n; st.studyToday += n;
      const after = researchTier(st.studied);
      return { line: `${who(me)} studied ${n} jars.${after > before ? ' A new finding.' : ''}` };
    },
    async seal(db, gid, st, me, nowS) {
      if (!st.breached) return { error: 'calling-act' };
      const take = await storesTake(db, gid, [SEAL_COST.prefix], SEAL_COST.units, 'Lab seal', nowS);
      if (!take) return { error: 'calling-stores' };
      st.breached = false;
      st.jars = Math.min(st.jars, BREACH_AT - 1);
      return { stmts: take.stmts, line: `${who(me)} sealed the bell with reagents from the Stores.` };
    },
  },
};

const frat = {
  init: (_db, _gid, nowS) => ({ eyes: [], sigs: [], leads: 0, lastDay: dayOf(nowS), log: [] }),
  async settle(db, gid, st, nowS) {
    const today = dayOf(nowS);
    for (let d = Math.max(st.lastDay + 1, today - CATCH_UP_DAYS); d <= today; d++) {
      for (const e of st.eyes) {
        if (e.burned != null || e.placed >= d) continue;
        const seen = eyeDay(gid, e.region, d);
        if (seen.burned) { e.burned = d; logged(st, d * 86_400, `The Eye in ${regionName(e.region)} was found out.`); continue; }
        if (seen.sig) st.sigs.push({ region: e.region, day: d, week: weekOfDay(d), base: await xpIn(db, gid, e.region, weekOfDay(d)) });
      }
    }
    st.lastDay = today;
    st.sigs = st.sigs.filter((s) => today - s.day < SIGNATURE_DAYS);
  },
  async view(db, gid, st) {
    const sigs = [];
    for (const s of st.sigs) sigs.push({ region: s.region, day: s.day, have: Math.max(0, (await xpIn(db, gid, s.region, s.week)) - s.base), need: SIGNATURE_XP });
    const reports = st.eyes.filter((e) => e.burned == null).map((e) => ({ region: e.region, rumour: eyeDay(gid, e.region, st.lastDay).rumour }));
    return { eyes: st.eyes.map((e) => ({ region: e.region, burned: e.burned != null })), sigs, leads: st.leads, reports, log: st.log };
  },
  acts: {
    async place(db, gid, st, me, nowS, { region }) {
      if (!BAY_REGIONS.includes(region)) return { error: 'calling-act' };
      const g = await db.prepare('SELECT treasury FROM guilds WHERE id = ?').bind(gid).first();
      if (Number(g?.treasury ?? 0) < EYE_COST) return { error: 'calling-gold' };
      if (st.eyes.filter((e) => e.burned == null).length >= EYES_MAX) return { error: 'calling-full' };
      if (st.eyes.some((e) => e.region === region && e.burned == null)) return { error: 'calling-taken' };
      st.eyes = st.eyes.filter((e) => e.region !== region);
      st.eyes.push({ region, placed: dayOf(nowS), burned: null });
      return { stmts: [treasury(db, gid, -EYE_COST, who(me), nowS, 'calling'), mustChange(db)], line: `${who(me)} placed an Eye in ${regionName(region)}.` };
    },
    async follow(db, gid, st, me, _nowS, { i }) {
      const s = Number.isInteger(i) ? st.sigs[i] : null;
      if (!s) return { error: 'calling-act' };
      if ((await xpIn(db, gid, s.region, s.week)) - s.base < SIGNATURE_XP) return { error: 'calling-unfinished' };
      st.sigs.splice(i, 1);
      st.leads += 1;
      return { line: `${who(me)} followed a signature in ${regionName(s.region)} to a lead.` };
    },
  },
};

const star = {
  init: (_db, _gid, nowS) => ({ residents: [], fedDay: dayOf(nowS), pleaDay: -1, pleas: {}, answered: [], log: [] }),
  async settle(db, gid, st, nowS) {
    const today = dayOf(nowS);
    if (st.pleaDay !== today) {
      st.pleaDay = today; st.answered = []; st.pleas = {};
      for (const p of pleaBoard(gid, today)) st.pleas[p.slot] = { week: weekOfS(nowS), base: await xpIn(db, gid, p.region, weekOfS(nowS)) };
    }
    const days = Math.min(CATCH_UP_DAYS, today - st.fedDay);
    st.fedDay = today;
    if (days <= 0 || !st.residents.length) return [];
    // Each resident eats from the Stores each day; whoever cannot be fed leaves, the newest first.
    const want = days * st.residents.length * FOOD_PER_RESIDENT;
    const take = await storesTake(db, gid, ['food:'], want, 'The Hearth', nowS, { upTo: true });
    const fedFor = Math.floor((take?.taken ?? 0) / days / FOOD_PER_RESIDENT);
    if (fedFor < st.residents.length) {
      const gone = st.residents.splice(fedFor);
      logged(st, nowS, `${gone.map((r) => r.name).join(', ')} left the Hearth: the Stores ran out of food.`);
    }
    return take?.stmts ?? [];
  },
  async view(db, gid, st) {
    const pleas = [];
    for (const p of pleaBoard(gid, st.pleaDay)) {
      const b = st.pleas[p.slot];
      pleas.push({ ...p, answered: st.answered.includes(p.slot), have: b ? Math.max(0, (await xpIn(db, gid, p.region, b.week)) - b.base) : 0, need: PLEA_XP });
    }
    return { residents: st.residents, pleas, log: st.log };
  },
  acts: {
    async home(db, gid, st, me, nowS, { slot }) {
      const p = pleaBoard(gid, st.pleaDay).find((x) => x.slot === slot), b = st.pleas[slot];
      if (!p || !b || st.answered.includes(slot)) return { error: 'calling-act' };
      if (st.residents.length >= RESIDENTS_MAX) return { error: 'calling-full' };
      if ((await xpIn(db, gid, p.region, b.week)) - b.base < PLEA_XP) return { error: 'calling-unfinished' };
      st.answered.push(slot);
      st.residents.push({ name: p.name, role: p.role, region: p.region, since: dayOf(nowS) });
      return { line: `${who(me)} brought ${p.name} home to the Hearth.` };
    },
  },
};

const orc = {
  init: (_db, _gid, nowS) => ({ week: weekOfS(nowS), work: 'mountain', votes: {}, filled: 0, done: false, stage: 0, log: [] }),
  async settle(_db, _gid, st, nowS) {
    const week = weekOfS(nowS);
    if (st.week === week) return;
    const next = voteWinner(st.votes, st.work);
    Object.assign(st, { week, work: next, votes: {}, filled: 0, done: false });
    logged(st, nowS, `The Council voted. This week's Work: ${workOf(next)?.name ?? next}.`);
  },
  async view(_db, _gid, st) {
    const tally = Object.fromEntries(WORKS.map((w) => [w.key, 0]));
    for (const v of Object.values(st.votes)) if (Object.hasOwn(tally, v)) tally[v] += 1;
    const w = workOf(st.work);
    return { work: st.work, filled: st.filled, units: w?.units ?? 0, done: st.done, stage: st.stage, stageName: STRONGHOLD_STAGES[st.stage], tally, log: st.log };
  },
  acts: {
    async vote(_db, _gid, st, me, _nowS, { work }, character) {
      if (!workOf(work)) return { error: 'calling-act' };
      st.votes[character] = work;
      return { line: `${who(me)} laid a hammer on ${workOf(work).name}.` };
    },
    async give(db, gid, st, me, nowS, { units }) {
      const w = workOf(st.work);
      const n = Math.min(Math.trunc(Number(units)), (w?.units ?? 0) - st.filled);
      if (!w || st.done || !(n > 0)) return { error: 'calling-act' };
      const take = await storesTake(db, gid, w.prefixes, n, 'Council Stone', nowS, { upTo: true });
      if (!take?.taken) return { error: 'calling-stores' };
      st.filled += take.taken;
      let line = `${who(me)} gave ${take.taken} from the Stores to ${w.name}.`;
      if (st.filled >= w.units) {
        st.done = true;
        if (w.key === 'mountain' && st.stage < STRONGHOLD_STAGES.length - 1) { st.stage += 1; line += ` Reytry grows: ${STRONGHOLD_STAGES[st.stage]}.`; } else line += ' The Work is done.';
      }
      return { stmts: take.stmts, line };
    },
  },
};

/** @type {Record<string, any>} */
export const CALLING_WORK = Object.freeze({ 'free-blades': tacc, 'haze-research': twc, eyes: frat, hearth: star, 'council-vote': orc });
export const callingWorkOf = (/** @type {string | null | undefined} */ tag) => CALLING_WORK[callingOfTag(tag)?.key ?? ''] ?? null;

async function loadState(db, gid, work, nowS) {
  const row = await db.prepare('SELECT state, rev FROM company_calling WHERE guild_id = ?').bind(gid).first();
  let st = null;
  try { st = row ? JSON.parse(String(row.state)) : null; } catch { st = null; }
  if (!st || typeof st !== 'object') st = await work.init(db, gid, nowS);
  return { st, rev: row ? Number(row.rev) : -1 };
}

const saveStmt = (db, gid, st, rev, nowS) => (rev < 0
  ? db.prepare("INSERT INTO company_calling (guild_id, state, rev, updated_at) VALUES (?1, ?2, 1, ?3) ON CONFLICT (guild_id) DO NOTHING").bind(gid, JSON.stringify(st), nowS)
  : db.prepare('UPDATE company_calling SET state = ?2, rev = rev + 1, updated_at = ?3 WHERE guild_id = ?1 AND rev = ?4').bind(gid, JSON.stringify(st), nowS, rev));

/** Settle the Company's calling work to now, write what moved, and return what its room shows. Null for a calling
 *  with no work here (the House of Spiders' web is read by companyWeb.js). */
export async function callingWorkView(db, gid, tag, nowS) {
  const work = callingWorkOf(tag);
  if (!work) return null;
  const { st, rev } = await loadState(db, gid, work, nowS);
  const stmts = (await work.settle(db, gid, st, nowS)) ?? [];
  // A view that lost the race to another write still answers; the next read settles again.
  await db.batch([...stmts, saveStmt(db, gid, st, rev, nowS), ...(stmts.length ? [mustChange(db)] : [])]).catch(() => null);
  return work.view(db, gid, st);
}

/**
 * A member's act on their Company's calling: `{ character, act, ...args }`. Answers the room's new view.
 * @param {{ db: any, nowS: number }} ctx
 */
export async function callingAct({ db, nowS }, player, { character, act, ...args } = {}) {
  const a = await guildActorOf(db, player, character);
  if ('error' in a) return a;
  const g = await db.prepare('SELECT id, tag FROM guilds WHERE id = ?').bind(a.me.guild_id).first();
  const work = callingWorkOf(g?.tag);
  const fn = work && typeof act === 'string' && Object.hasOwn(work.acts, act) ? work.acts[act] : null;
  if (!g || !fn) return { error: 'calling-act' };
  const { st, rev } = await loadState(db, g.id, work, nowS);
  const settled = (await work.settle(db, g.id, st, nowS)) ?? [];
  const r = await fn(db, g.id, st, a.me, nowS, args, character);
  if (r.error) return r;
  if (r.line) logged(st, nowS, r.line);
  try {
    await db.batch([...settled, ...(r.stmts ?? []), saveStmt(db, g.id, st, rev, nowS), mustChange(db)]);
  } catch {
    return { error: 'calling-busy' };
  }
  return { ok: true, tag: g.tag, work: await work.view(db, g.id, st) };
}
