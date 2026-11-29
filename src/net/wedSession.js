// @ts-check
// Pure wedding handshake: the socket, account service, and house are passed in.
// A frame never makes a union: only the two halves at the account service do.

export const WED_ASK_TTL_MS = 60_000;
export const WED_DONE_WAIT_MS = 20_000;
export const WED_REASK_MS = 30_000;
export const WED_INCOMING_MAX = 4;

export function wedWhyText(why, name = 'They') {
  switch (why) {
    case 'declined': return `${name} declined your proposal.`;
    case 'busy': return `${name} cannot answer a proposal now.`;
    case 'temple': return 'Weddings take place in a temple. Both of you must stand inside one.';
    case 'house': return 'Only characters who belong to a house (Project Legacy) can wed in the realm.';
    case 'wed': return `${name} is wed already.`;
    case 'timeout': return 'No answer came, and the proposal lapsed.';
    case 'cancelled': return `${name} took the proposal back.`;
    case 'refused': return 'The temple could not record the wedding.';
    default: return 'The wedding did not happen.';
  }
}

export function wedMineText(why) {
  switch (why) {
    case 'house': return 'Only a character who belongs to a house (Project Legacy) can wed in the realm.';
    case 'wed': return 'You are wed already.';
    case 'temple': return 'Weddings take place in a temple. Stand inside one together.';
    case 'busy': return 'Not now.';
    default: return 'The wedding did not happen.';
  }
}

/**
 * @param {object} o
 * @param {(data: any) => boolean} o.send
 * @param {() => number} [o.now]
 * @param {(line: string) => void} [o.say]
 * @param {(peer: string) => (string|null)} [o.peerName]
 * @param {() => string} [o.selfId]
 * @param {() => (string|null)} [o.can]
 * @param {(peer: string) => boolean} [o.peerCan]
 * @param {(s: string, partner: string, partnerChar: string, opts?: { withdraw?: boolean }) => Promise<{ ok: boolean, wed?: boolean, union?: any, error?: string }>} o.half
 * @param {(peer: string) => void} [o.onPrompt]
 * @param {(peer: string) => void} [o.onUnprompt]
 * @param {(union: any, peer: string) => void} [o.onWed]
 * @param {(error: string) => string} [o.refusalText]
 * @param {() => number} [o.rand]
 */
export function createWedManager({
  send, now = () => Date.now(), say = () => {}, peerName = () => null, selfId = () => '', can = () => null,
  peerCan = () => true, half, onPrompt = () => {}, onUnprompt = () => {}, onWed = () => {}, refusalText = () => wedWhyText('refused'),
  rand = Math.random,
}) {
  /** @type {{ peer: string, s: string, at: number } | null} */
  let outgoing = null;
  /** @type {Map<string, { s: string, at: number, sub: string|null, sc: string|null }>} */
  const incoming = new Map();
  /** @type {Map<string, number>} */
  const quiet = new Map();
  /** @type {{ peer: string, s: string, at: number, sub: string|null, sc: string|null, posting: boolean, asked: boolean } | null} */
  let waiting = null;
  /** @type {{ peer: string, s: string } | null} */
  let closing = null;
  /** @type {{ peer: string, s: string, sub: string|null, sc: string|null } | null} */
  let lapsed = null;
  const nameOf = (id) => peerName(id) ?? 'Someone';
  const mint = () => { let s = ''; while (s.length < 10) s += rand().toString(36).slice(2); return s.slice(0, 10).replace(/[^a-z0-9]/gi, '0').padEnd(10, '0'); };
  const once = (data) => { try { return send(data) === true; } catch { return false; } };
  // Answers to one peer are rate limited because every answer spends the outgoing frame budget.
  const answered = new Map();
  const answer = (peer, frame) => {
    const t = now();
    if (t - (answered.get(peer) ?? -Infinity) < WED_REASK_MS) return false;
    if (answered.size > 64) for (const [p, at] of answered) if (t - at >= WED_REASK_MS) answered.delete(p);
    answered.set(peer, t);
    return once(frame);
  };
  const changed = () => { mgr.onChange?.(); };
  let recorded = '';
  const wedNow = (union, peer) => {
    if (!union?.sid || union.sid === recorded) return;
    recorded = union.sid;
    onWed(union, peer);
  };
  const withdrawHalf = async (/** @type {{ peer: string, s: string, sub: string|null, sc: string|null }} */ w) => {
    let r;
    try { r = await half(w.s, w.sub ?? '', w.sc ?? '', { withdraw: true }); } catch { r = { ok: false, error: 'offline' }; }
    if (!r?.ok) lapsed = { peer: w.peer, s: w.s, sub: w.sub, sc: w.sc };
    else if (lapsed?.s === w.s) lapsed = null;
    return r;
  };
  // A half is withdrawn whenever the player sees that the wedding did not happen.
  const takeBack = (w, onWedded = () => {}) => {
    void withdrawHalf(w).then((r) => { if (r?.ok && r.wed) { wedNow(r.union, w.peer); onWedded(); changed(); } });
  };
  const askAgain = async (w) => {
    const r = await withdrawHalf(w);
    if (r?.ok && r.wed) { if (waiting === w) waiting = null; wedNow(r.union, w.peer); changed(); return; }
    if (waiting !== w) return;
    waiting = null;
    say(r?.ok ? `${nameOf(w.peer)}'s answer never reached the temple. The wedding did not happen.` : refusalText(r?.error ?? 'server'));
    changed();
  };

  const mgr = {
    /** @type {(() => void) | null} */
    onChange: null,
    stateFor(/** @type {string} */ peer) {
      if (waiting || closing) return (waiting ?? closing)?.peer === peer ? 'waiting' : 'busy';
      if (incoming.has(peer)) return 'incoming';
      if (outgoing?.peer === peer) return 'outgoing';
      return outgoing ? 'busy' : 'none';
    },
    request(/** @type {string} */ peer) {
      const st = mgr.stateFor(peer);
      if (st === 'incoming') return { ok: false, why: 'incoming' };
      if (st !== 'none') return { ok: false, why: st === 'outgoing' ? 'sent' : 'busy' };
      const no = can();
      if (no) return { ok: false, why: no };
      if (!peerCan(peer)) return { ok: false, why: 'house' };
      const s = mint();
      if (!once({ k: 'ask', to: peer, s })) return { ok: false, why: 'link' };
      outgoing = { peer, s, at: now() };
      say(`You ask ${nameOf(peer)} for their hand, here before the gods.`);
      changed();
      return { ok: true };
    },
    async accept(/** @type {string} */ peer) {
      const a = incoming.get(peer);
      if (!a || waiting || closing) return { ok: false, why: 'gone' };
      const no = can();
      if (no) { incoming.delete(peer); once({ k: 'no', to: peer, s: a.s, why: no }); changed(); return { ok: false, why: no }; }
      if (!a.sub || !a.sc) { incoming.delete(peer); once({ k: 'no', to: peer, s: a.s, why: 'refused' }); changed(); return { ok: false, why: 'refused' }; }
      incoming.delete(peer);
      for (const [p, x] of incoming) once({ k: 'no', to: p, s: x.s, why: 'busy' });
      for (const p of incoming.keys()) onUnprompt(p);
      incoming.clear();
      if (outgoing) { once({ k: 'no', to: outgoing.peer, s: outgoing.s, why: 'cancelled' }); outgoing = null; }
      const w = { peer, s: a.s, at: now(), sub: a.sub, sc: a.sc, posting: true, asked: false };
      waiting = w;
      changed();
      let r;
      try { r = await half(a.s, a.sub, a.sc); } catch { r = { ok: false, error: 'offline' }; }
      // A no that arrives while the half is posting is withdrawn after the post finishes, never during it.
      if (waiting !== w) { if (r?.ok && r.wed) { wedNow(r.union, peer); changed(); } else takeBack(w); return { ok: false, why: 'cancelled' }; }
      if (!r?.ok) {
        waiting = null;
        // A refused or lost answer may still have written the half, so it is withdrawn.
        takeBack(w);
        once({ k: 'no', to: peer, s: a.s, why: 'refused' });
        say(refusalText(r?.error ?? 'server'));
        changed();
        return { ok: false, why: 'refused' };
      }
      if (r.wed) { waiting = null; wedNow(r.union, peer); changed(); return { ok: true }; }
      w.posting = false;
      w.at = now();
      if (!once({ k: 'yes', to: peer, s: a.s })) { waiting = null; takeBack(w); say(`${nameOf(peer)} could not be reached.`); changed(); return { ok: false, why: 'link' }; }
      say(`You said yes to ${nameOf(peer)}. The priest waits on their word.`);
      changed();
      return { ok: true };
    },
    decline(/** @type {string} */ peer) {
      const a = incoming.get(peer);
      if (!a) return { ok: false };
      incoming.delete(peer);
      quiet.set(peer, now());
      once({ k: 'no', to: peer, s: a.s, why: 'declined' });
      changed();
      return { ok: true };
    },
    withdraw() {
      if (!outgoing) return { ok: false };
      once({ k: 'no', to: outgoing.peer, s: outgoing.s, why: 'cancelled' });
      outgoing = null;
      changed();
      return { ok: true };
    },
    onFrame(/** @type {string} */ from, /** @type {any} */ d, /** @type {string|null} */ sub = null, /** @type {string|null} */ sc = null) {
      if (!d || typeof d.k !== 'string') return;
      switch (d.k) {
        case 'ask': {
          if (waiting || closing) { if ((waiting ?? closing)?.peer !== from) answer(from, { k: 'no', to: from, s: d.s, why: 'busy' }); return; }
          const no = can();
          if (no) { answer(from, { k: 'no', to: from, s: d.s, why: no }); return; }
          if (!peerCan(from)) { answer(from, { k: 'no', to: from, s: d.s, why: 'house' }); return; }
          if (outgoing?.peer === from) {
            // Crossed proposals: the player with the smaller id keeps their own and the other accepts it.
            if (from < selfId()) { outgoing = null; incoming.set(from, { s: d.s, at: now(), sub, sc }); void mgr.accept(from); }
            return;
          }
          if (incoming.size >= WED_INCOMING_MAX && !incoming.has(from)) return;
          if (!incoming.has(from) && now() - (quiet.get(from) ?? -Infinity) < WED_REASK_MS) { answer(from, { k: 'no', to: from, s: d.s, why: 'declined' }); return; }
          if (quiet.size > 64) for (const [p, at] of quiet) if (now() - at >= WED_REASK_MS) quiet.delete(p);
          const fresh = !incoming.has(from);
          incoming.set(from, { s: d.s, at: now(), sub, sc });
          if (fresh) { say(`${nameOf(from)} asks for your hand. Answer on the prompt, or on their Inspect card.`); onPrompt(from); }
          changed();
          return;
        }
        case 'yes': {
          if (!outgoing || outgoing.peer !== from || outgoing.s !== d.s || closing) {
            if (!waiting && !closing) answer(from, { k: 'no', to: from, s: d.s, why: 'timeout' });
            return;
          }
          const s = outgoing.s;
          outgoing = null;
          const no = can();
          if (no || !sub || !sc) { once({ k: 'no', to: from, s, why: no ?? 'refused' }); say(no ? wedMineText(no) : wedWhyText('refused')); changed(); return; }
          const c = { peer: from, s };
          closing = c;
          changed();
          void (async () => {
            let r;
            try { r = await half(s, sub, sc); } catch { r = { ok: false, error: 'offline' }; }
            if (closing !== c) return;
            closing = null;
            if (r?.ok && r.wed) { wedNow(r.union, from); once({ k: 'done', to: from, s }); }
            else {
              takeBack({ peer: from, s, sub, sc }, () => once({ k: 'done', to: from, s }));
              once({ k: 'no', to: from, s, why: 'refused' });
              say(r?.ok ? `${nameOf(from)}'s answer never reached the temple. The wedding did not happen.` : refusalText(r?.error ?? 'server'));
            }
            changed();
          })();
          return;
        }
        case 'no': {
          if (outgoing && outgoing.peer === from && outgoing.s === d.s) { outgoing = null; say(wedWhyText(d.why ?? 'declined', nameOf(from))); changed(); return; }
          if (waiting && waiting.peer === from && waiting.s === d.s) {
            const w = waiting;
            waiting = null;
            if (!w.posting) takeBack(w);
            say(wedWhyText(d.why ?? 'cancelled', nameOf(from)));
            changed();
            return;
          }
          if (incoming.get(from)?.s === d.s) {
            incoming.delete(from); quiet.set(from, now()); onUnprompt(from);
            say(d.why === 'timeout' ? `${nameOf(from)}'s proposal lapsed.` : wedWhyText('cancelled', nameOf(from)));
            changed();
          }
          return;
        }
        case 'done': {
          if (lapsed && lapsed.peer === from && lapsed.s === d.s) { const w = lapsed; lapsed = null; takeBack(w); return; }
          if (!waiting || waiting.peer !== from || waiting.s !== d.s || waiting.posting || waiting.asked) return;
          waiting.asked = true;
          void askAgain(waiting);
          return;
        }
        default:
      }
    },
    tick() {
      const t = now();
      if (outgoing && t - outgoing.at > WED_ASK_TTL_MS) {
        once({ k: 'no', to: outgoing.peer, s: outgoing.s, why: 'timeout' });
        outgoing = null;
        say(wedWhyText('timeout'));
        changed();
      }
      for (const [p, a] of incoming) {
        if (t - a.at <= WED_ASK_TTL_MS) continue;
        incoming.delete(p);
        quiet.set(p, t);
        onUnprompt(p);
        changed();
      }
      if (waiting && !waiting.posting && !waiting.asked && t - waiting.at > WED_DONE_WAIT_MS) {
        waiting.asked = true;
        void askAgain(waiting);
      }
    },
    peers() { return [...(outgoing ? [outgoing.peer] : []), ...incoming.keys()]; },
    gone(/** @type {string} */ peer) {
      if (outgoing?.peer === peer) { outgoing = null; changed(); }
      if (incoming.delete(peer)) { onUnprompt(peer); changed(); }
    },
  };
  return mgr;
}
