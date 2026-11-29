// @ts-check
export const DUEL_RADIUS_M = 12;
export const DUEL_RANGE_M = 10;
export const DUEL_ASK_TTL_MS = 30_000;
export const DUEL_START_WAIT_MS = 8000;
export const DUEL_COUNTDOWN_MS = 3000;
export const DUEL_MAX_MS = 5 * 60_000;
export const DUEL_GONE_MS = 10_000;
export const DUEL_OUT_SLACK_M = 4;
export const DUEL_OUT_MS = 2000;
export const DUEL_HEAL_HOLD_MS = 2000;
export const DUEL_OUTBOX_TTL_MS = 6000;
export const DUEL_REASK_MS = 15_000;

/** @param {any} v */
const isPos = (v) => (Array.isArray(v) || ArrayBuffer.isView(v)) && /** @type {ArrayLike<number>} */ (v).length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);

export function groundDistance(a, b) {
  if (!isPos(a) || !isPos(b)) return Infinity;
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

export function ringCentre(a, b) {
  if (!isPos(a) || !isPos(b)) return null;
  return [(a[0] + b[0]) / 2, Math.min(a[1], b[1]), (a[2] + b[2]) / 2];
}

export function clampToRing(pos, centre, radius = DUEL_RADIUS_M, bodyR = 0) {
  if (!isPos(pos) || !isPos(centre)) return null;
  const lim = Math.max(0, radius - bodyR);
  const dx = pos[0] - centre[0], dz = pos[2] - centre[2];
  const d = Math.hypot(dx, dz);
  if (d <= lim) return null;
  if (d < 1e-9) return [centre[0], centre[2]];
  const k = lim / d;
  return [centre[0] + dx * k, centre[2] + dz * k];
}

export const NATIVES_PER_M = 40;
export const worldGroundMetres = (a, b) => groundDistance(a, b) / NATIVES_PER_M;

export const DUEL_REF_LATE_MS = 10_000;
export const DUEL_REF_TEXT = Object.freeze({
  refused: 'The duel could not be refereed and is called off.',
  old: 'The server cannot referee a duel yet.',
});
export function duelLostText(why, name = 'They') {
  if (why === 'yield') return `You yield. ${name} wins the duel.`;
  if (why === 'fell') return `You have fallen. ${name} wins the duel.`;
  return `You left the duel. ${name} wins it.`;
}
export function duelWonText(why, name = 'They') {
  if (why === 'fell') return `${name} has fallen. You won the duel!`;
  if (why === 'yield') return `${name} yields. You won the duel!`;
  return `${name} left the duel. You won!`;
}

export function duelWhyText(why, name = 'They') {
  switch (why) {
    case 'declined': return `${name} declined the duel.`;
    case 'busy': return `${name} cannot duel right now.`;
    case 'timeout': return 'The duel challenge lapsed.';
    case 'range': return `You are more than ${DUEL_RANGE_M} m apart. The duel is called off.`;
    case 'outdoors': return 'A duel must be fought outdoors. The duel is called off.';
    case 'left': return 'The duel is called off. A duelist left the ring.';
    case 'dead': return 'The duel is called off. A duelist was killed by something else.';
    case 'draw': return 'Time is up. The duel is a draw.';
    case 'fell': return `${name} has fallen. You won the duel!`;
    case 'yield': return `${name} yields. You won the duel!`;
    default: return `${name} called off the duel.`;
  }
}

const SID_RE = /^[A-Za-z0-9]{6,16}$/;
const PEER_RE = /^[A-Za-z0-9_-]{4,40}$/;
export function validRingRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  if (typeof r.s !== 'string' || !SID_RE.test(r.s) || typeof r.p !== 'string' || !PEER_RE.test(r.p)) return null;
  const c = r.c;
  if (!Array.isArray(c) || c.length !== 3 || !c.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  if (c[0] < 0 || c[2] < 0 || c[0] > 1024 * 32768 || c[2] > 1024 * 32768 || Math.abs(c[1]) > 1e5) return null;
  return { s: r.s, c: [c[0], c[1], c[2]], p: r.p };
}

/**
 * @param {object} o
 * @param {(data: any) => boolean} o.send
 * @param {() => number} [o.now]
 * @param {(text: string) => void} [o.say]
 * @param {(id: string) => string|null} [o.peerName]
 * @param {() => string} [o.selfId]
 * @param {(peer: string) => boolean} [o.near]
 * @param {() => string|null} [o.can]
 * @param {(peer: string) => number[]|null} [o.ringFor]
 * @param {(peer: string) => boolean} [o.reaches]
 * @param {() => ArrayLike<number>|null} [o.myPos]
 * @param {(peer: string) => ArrayLike<number>|null} [o.peerPos]
 * @param {(peer: string) => void} [o.onPrompt]
 * @param {(duel: any) => void} [o.onStart]
 * @param {(g: any, duel: any) => void} [o.onHp]
 * @param {(duel: any) => void} [o.onBout]
 * @param {(duel: any, end: { why: string, won: boolean, lost: boolean, by: string }) => void} [o.onEnd]
 * @param {(rc: string) => void} [o.onReceipt]
 * @param {(duel: any) => void} [o.onHeal]
 * @param {() => number} [o.rand]
 */
export function createDuelManager({
  send, now = () => Date.now(), say = () => {}, peerName = () => null, selfId = () => '', near = () => true, can = () => null,
  ringFor = () => null, reaches = () => true, myPos = () => null, peerPos = () => null, onPrompt = () => {}, onStart = () => {},
  onHp = () => {}, onBout = (/** @type {any} */ _d) => {}, onEnd = () => {}, onReceipt = () => {}, onHeal = () => {}, rand = Math.random,
}) {
  /** @type {{ peer: string, s: string, at: number } | null} */
  let outgoing = null;
  /** @type {Map<string, { s: string, at: number, sub: string|null }>} */
  const incoming = new Map();
  /** @type {Map<string, number>} */
  const quiet = new Map();
  /** @type {{ peer: string, s: string, at: number, sub: string|null } | null} */
  let waiting = null;
  /** @type {{ peer: string, s: string, at: number, c: number[], sub: string|null } | null} */
  let starting = null;
  /** @type {any} */
  let duel = null;
  let outbox = [];
  const nameOf = (id) => peerName(id) ?? 'Someone';
  const mint = () => { let s = ''; while (s.length < 10) s += rand().toString(36).slice(2); return s.slice(0, 10).padEnd(10, '0'); };

  const post = (data) => {
    let ok = false;
    try { ok = send(data) === true; } catch { ok = false; }
    if (!ok) outbox.push({ data, at: now() });
    return ok;
  };
  const once = (data) => { try { return send(data) === true; } catch { return false; } };
  const flush = () => {
    const t = now();
    const keep = [];
    for (const f of outbox) {
      if (t - f.at > DUEL_OUTBOX_TTL_MS) continue;
      if (!once(f.data)) keep.push(f);
    }
    outbox = keep;
  };

  const liveDuel = () => (duel && duel.phase === 'live' ? duel : null);
  const counting = (d) => now() - d.startedAt < DUEL_COUNTDOWN_MS;

  const begin = (peer, s, c, sub) => {
    incoming.delete(peer);
    for (const [p, a] of incoming) once({ k: 'no', to: p, s: a.s });
    incoming.clear();
    if (outgoing && outgoing.peer !== peer) once({ k: 'cancel', to: outgoing.peer, s: outgoing.s, why: 'busy' });
    outgoing = null; waiting = null; starting = null;
    duel = { peer, s, c: [c[0], c[1], c[2]], sub: sub ?? null, startedAt: now(), n: 0, phase: 'live', overAt: 0, end: null, goneSince: null, outSince: null, fightSaid: false, h: null };
    say(`The duel with ${nameOf(peer)} begins. Fight in ${DUEL_COUNTDOWN_MS / 1000} seconds!`);
    onStart(duel);
    mgr.onChange?.();
  };

  const answered = new Map();
  const answer = (peer, frame) => {
    const t = now();
    if (t - (answered.get(peer) ?? -Infinity) < DUEL_REASK_MS) return false;
    if (answered.size > 64) for (const [p, at] of answered) if (t - at >= DUEL_REASK_MS) answered.delete(p);
    answered.set(peer, t);
    return once(frame);
  };
  const engagedElsewhere = (peer) => (duel?.peer ?? waiting?.peer ?? starting?.peer ?? peer) !== peer;

  const finish = (why, { won = false, lost = false, by = 'me', text = null } = {}) => {
    const d = liveDuel();
    if (!d) return;
    d.phase = 'over'; d.overAt = now();
    d.end = { why, won, lost, by };
    const line = text ?? (lost ? duelLostText(why, nameOf(d.peer))
      : won ? duelWonText(why, nameOf(d.peer))
        : by === 'me' ? duelWhyText(why, 'You') : duelWhyText(why, nameOf(d.peer)));
    say(line);
    onEnd(d, d.end);
    mgr.onChange?.();
  };

  const mgr = {
    /** @type {(() => void) | null} */
    onChange: null,
    get duel() { return duel; },
    get live() { return liveDuel(); },
    get fighting() { const d = liveDuel(); return !!d && !counting(d); },
    get opponent() { const d = liveDuel(); return d ? d.peer : null; },
    stateFor(peer) {
      if (duel) return duel.peer === peer && duel.phase === 'live' ? 'live' : 'busy';
      if (waiting || starting) return (waiting ?? starting)?.peer === peer ? 'waiting' : 'busy';
      if (incoming.has(peer)) return 'incoming';
      if (outgoing?.peer === peer) return 'outgoing';
      return outgoing ? 'busy' : 'none';
    },
    request(peer) {
      const st = mgr.stateFor(peer);
      if (st === 'incoming') return mgr.accept(peer);
      if (st !== 'none') return { ok: false, why: st === 'outgoing' ? 'challenge sent' : st === 'live' ? 'already duelling' : 'you are busy' };
      const no = can();
      if (no) return { ok: false, why: no === 'outdoors' ? 'a duel is fought outdoors' : no === 'dead' ? 'you have fallen' : 'you are busy' };
      if (near(peer) !== true) return { ok: false, why: `too far away (max ${DUEL_RANGE_M} m)` };
      const s = mint();
      if (!once({ k: 'ask', to: peer, s })) return { ok: false, why: 'try again' };
      outgoing = { peer, s, at: now() };
      say(`You challenged ${nameOf(peer)} to a duel.`);
      mgr.onChange?.();
      return { ok: true };
    },
    accept(peer) {
      const a = incoming.get(peer);
      if (!a || duel || waiting || starting) return { ok: false, why: 'gone' };
      const no = can();
      if (no) return { ok: false, why: no === 'outdoors' ? 'a duel is fought outdoors' : no === 'dead' ? 'you have fallen' : 'you are busy' };
      if (near(peer) !== true) return { ok: false, why: `too far away (max ${DUEL_RANGE_M} m)` };
      if (!once({ k: 'yes', to: peer, s: a.s })) return { ok: false, why: 'try again' };
      incoming.delete(peer);
      if (outgoing) { once({ k: 'cancel', to: outgoing.peer, s: outgoing.s, why: 'busy' }); outgoing = null; }
      waiting = { peer, s: a.s, at: now(), sub: a.sub };
      say(`You accepted ${nameOf(peer)}'s challenge.`);
      mgr.onChange?.();
      return { ok: true };
    },
    decline(peer) {
      const a = incoming.get(peer);
      if (!a) return { ok: false };
      incoming.delete(peer);
      quiet.set(peer, now());
      once({ k: 'no', to: peer, s: a.s });
      mgr.onChange?.();
      return { ok: true };
    },
    yieldDuel() {
      const d = liveDuel();
      if (!d) return { ok: false };
      post({ k: 'end', to: d.peer, s: d.s, why: 'yield' });
      finish('yield', { lost: true });
      return { ok: true };
    },
    blow(kind, body) {
      const d = liveDuel();
      if (!d || counting(d) || (kind !== 'strike' && kind !== 'spell')) return 0;
      const n = d.n + 1;
      if (!once({ ...body, k: kind, to: d.peer, s: d.s, n })) return 0;
      d.n = n;
      return n;
    },
    onFrame(from, d, sub = null) {
      if (!d || typeof d.k !== 'string') return;
      switch (d.k) {
        case 'ask': {
          const busy = duel || waiting || starting;
          if (busy) { if (!engagedElsewhere(from)) answer(from, { k: 'no', to: from, s: d.s }); return; }
          if (can()) { answer(from, { k: 'cancel', to: from, s: d.s, why: can() === 'outdoors' ? 'outdoors' : 'busy' }); return; }
          if (near(from) !== true) { answer(from, { k: 'cancel', to: from, s: d.s, why: 'range' }); return; }
          if (outgoing?.peer === from) {
            if (from < selfId()) { outgoing = null; incoming.set(from, { s: d.s, at: now(), sub }); mgr.accept(from); }
            return;
          }
          if (incoming.size >= 4 && !incoming.has(from)) return;
          if (!incoming.has(from) && now() - (quiet.get(from) ?? -Infinity) < DUEL_REASK_MS) { answer(from, { k: 'no', to: from, s: d.s }); return; }
          if (quiet.size > 64) for (const [p, at] of quiet) if (now() - at >= DUEL_REASK_MS) quiet.delete(p);
          const fresh = !incoming.has(from);
          incoming.set(from, { s: d.s, at: now(), sub });
          if (fresh) { say(`${nameOf(from)} challenges you to a duel. Answer on the prompt, or press F on them.`); onPrompt(from); }
          mgr.onChange?.();
          return;
        }
        case 'yes': {
          if (!outgoing || outgoing.peer !== from || outgoing.s !== d.s || duel || starting) {
            if (!(duel && duel.peer === from && duel.s === d.s) && !engagedElsewhere(from)) answer(from, { k: 'cancel', to: from, s: d.s, why: duel ? 'busy' : 'timeout' });
            return;
          }
          const s = outgoing.s;
          outgoing = null;
          const no = can();
          if (no || near(from) !== true) { once({ k: 'cancel', to: from, s, why: no === 'outdoors' ? 'outdoors' : no ? 'busy' : 'range' }); say(duelWhyText(no === 'outdoors' ? 'outdoors' : no ? 'busy' : 'range', 'You')); mgr.onChange?.(); return; }
          const c = ringFor(from);
          if (!c) { once({ k: 'cancel', to: from, s, why: 'range' }); mgr.onChange?.(); return; }
          if (once({ k: 'start', to: from, s, c })) { begin(from, s, c, sub); return; }
          starting = { peer: from, s, at: now(), c, sub };
          return;
        }
        case 'no':
          if (outgoing && outgoing.peer === from && outgoing.s === d.s) { outgoing = null; say(duelWhyText('declined', nameOf(from))); mgr.onChange?.(); }
          return;
        case 'start': {
          if (duel && duel.peer === from && duel.s === d.s) return;
          if (!waiting || waiting.peer !== from || waiting.s !== d.s) { if (!engagedElsewhere(from)) answer(from, { k: 'cancel', to: from, s: d.s, why: duel ? 'busy' : 'timeout' }); return; }
          const no = can();
          if (no) { once({ k: 'cancel', to: from, s: d.s, why: no === 'outdoors' ? 'outdoors' : 'busy' }); waiting = null; say(duelWhyText(no === 'outdoors' ? 'outdoors' : 'busy', 'You')); mgr.onChange?.(); return; }
          begin(from, d.s, d.c, sub ?? waiting.sub);
          return;
        }
        case 'cancel': {
          const dl = liveDuel();
          if (dl && dl.peer === from && dl.s === d.s) { finish(d.why ?? 'cancelled', { by: 'them' }); return; }
          if (outgoing && outgoing.peer === from && outgoing.s === d.s) { outgoing = null; say(duelWhyText(d.why ?? 'cancelled', nameOf(from))); mgr.onChange?.(); return; }
          if (waiting && waiting.peer === from && waiting.s === d.s) { waiting = null; say(duelWhyText(d.why ?? 'cancelled', nameOf(from))); mgr.onChange?.(); return; }
          if (starting && starting.peer === from && starting.s === d.s) { starting = null; mgr.onChange?.(); return; }
          if (incoming.get(from)?.s === d.s) { incoming.delete(from); quiet.set(from, now()); if (d.why === 'timeout') say(`${nameOf(from)}'s challenge lapsed.`); mgr.onChange?.(); }
          return;
        }
        case 'end': {
          const dl = liveDuel();
          if (!dl || dl.peer !== from || dl.s !== d.s) return;
          if (sub && !dl.sub) dl.sub = sub;
          finish(d.why === 'yield' || d.why === 'fell' ? 'cancelled' : d.why, { by: 'them' });
          return;
        }
        default:
      }
    },
    onRef(g) {
      if (!g || typeof g.k !== 'string') return;
      if (g.k === 'no') {
        if (starting?.s === g.s) { starting = null; mgr.onChange?.(); }
        const d = liveDuel();
        if (d && d.s === g.s) finish(g.why, { text: DUEL_REF_TEXT.refused });
        return;
      }
      if (g.k === 'bout' || g.k === 'hp') {
        if (!duel || duel.s !== g.s) return;
        duel.h = g.h;
        if (g.k === 'hp') { try { onHp(g, duel); } catch { } }
        else { try { onBout(duel); } catch { } }
        mgr.onChange?.();
        return;
      }
      if (g.k === 'end') {
        if (g.rc) { try { onReceipt(g.rc); } catch { } }
        const d = liveDuel();
        if (!d || d.s !== g.s) return;
        const won = g.w !== '' && g.w === selfId(), lost = g.w !== '' && g.w !== selfId();
        finish(g.why, { won, lost, by: lost ? 'me' : 'them' });
      }
    },
    tick() {
      const t = now();
      flush();
      for (const p of [...incoming.keys()]) if (!reaches(p)) mgr.peerGone(p);
      for (const x of [outgoing, waiting, starting]) if (x && !reaches(x.peer)) mgr.peerGone(x.peer);
      if (outgoing && t - outgoing.at > DUEL_ASK_TTL_MS) {
        const o = outgoing; outgoing = null;
        once({ k: 'cancel', to: o.peer, s: o.s, why: 'timeout' });
        say(`${nameOf(o.peer)} did not answer your challenge.`);
        mgr.onChange?.();
      }
      for (const [p, a] of incoming) if (t - a.at > DUEL_ASK_TTL_MS) { incoming.delete(p); quiet.set(p, t); say(`${nameOf(p)}'s challenge lapsed.`); mgr.onChange?.(); }
      if (waiting && t - waiting.at > DUEL_START_WAIT_MS) {
        const w = waiting; waiting = null;
        once({ k: 'cancel', to: w.peer, s: w.s, why: 'timeout' });
        say(`${nameOf(w.peer)} never started the duel. It is called off.`);
        mgr.onChange?.();
      }
      if (starting) {
        const st = starting;
        if (t - st.at > DUEL_START_WAIT_MS / 2) { starting = null; once({ k: 'cancel', to: st.peer, s: st.s, why: 'timeout' }); mgr.onChange?.(); }
        else if (once({ k: 'start', to: st.peer, s: st.s, c: st.c })) begin(st.peer, st.s, st.c, st.sub);
      }
      if (duel && duel.phase === 'over') {
        if (t - duel.overAt >= DUEL_HEAL_HOLD_MS) { const d = duel; duel = null; try { onHeal(d); } finally { mgr.onChange?.(); } }
        return;
      }
      const d = liveDuel();
      if (!d) return;
      if (!d.fightSaid && !counting(d)) { d.fightSaid = true; say('Fight!'); }
      const no = can();
      if (no === 'dead' || no === 'outdoors') { const why = no === 'dead' ? 'dead' : 'left'; post({ k: 'end', to: d.peer, s: d.s, why }); finish(why, { lost: !counting(d) }); return; }
      const me = myPos();
      if (me && worldGroundMetres(me, d.c) > DUEL_RADIUS_M + DUEL_OUT_SLACK_M) { post({ k: 'end', to: d.peer, s: d.s, why: 'left' }); finish('left', { lost: !counting(d) }); return; }
      if (t - d.startedAt > DUEL_MAX_MS + DUEL_COUNTDOWN_MS + DUEL_REF_LATE_MS) { finish('draw'); return; }
      if (!reaches(d.peer)) {
        d.goneSince ??= t;
        if (t - d.goneSince > DUEL_GONE_MS + DUEL_REF_LATE_MS) { finish('cancelled', { by: 'them' }); return; }
      } else d.goneSince = null;
      const them = peerPos(d.peer);
      if (them && worldGroundMetres(them, d.c) > DUEL_RADIUS_M + DUEL_OUT_SLACK_M) {
        d.outSince ??= t;
        if (t - d.outSince > DUEL_OUT_MS + DUEL_REF_LATE_MS) { finish('cancelled', { by: 'them' }); return; }
      } else d.outSince = null;
    },
    peerGone(peer) {
      if (incoming.delete(peer)) mgr.onChange?.();
      if (outgoing?.peer === peer) { outgoing = null; mgr.onChange?.(); }
      if (waiting?.peer === peer) { waiting = null; mgr.onChange?.(); }
      if (starting?.peer === peer) { starting = null; mgr.onChange?.(); }
    },
    reset() {
      const d = liveDuel();
      if (d) { once({ k: 'end', to: d.peer, s: d.s, why: 'left' }); finish('left'); }
      if (outgoing) once({ k: 'cancel', to: outgoing.peer, s: outgoing.s, why: 'cancelled' });
      for (const [p, a] of incoming) once({ k: 'no', to: p, s: a.s });
      incoming.clear(); outgoing = null; waiting = null; starting = null; outbox = [];
      mgr.onChange?.();
    },
    asks() { return [...incoming.entries()].map(([peer, a]) => ({ peer, at: a.at })).sort((x, y) => y.at - x.at); },
  };
  return mgr;
}
