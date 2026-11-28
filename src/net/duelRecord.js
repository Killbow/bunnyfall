// @ts-check
export function duelKd(wins, losses) {
  const w = Number.isFinite(wins) && wins > 0 ? Math.trunc(wins) : 0;
  const l = Number.isFinite(losses) && losses > 0 ? Math.trunc(losses) : 0;
  return l ? w / l : w;
}

export function duelRecordText(rec) {
  if (!rec || typeof rec !== 'object') return null;
  const w = Number.isSafeInteger(rec.wins) && rec.wins > 0 ? rec.wins : 0;
  const l = Number.isSafeInteger(rec.losses) && rec.losses > 0 ? rec.losses : 0;
  if (!w && !l) return 'No duels yet';
  return `${w} won, ${l} lost (K/D ${duelKd(w, l).toFixed(2)})`;
}

export function duelUncountedText(why) {
  switch (why) {
    case 'draw': return null;
    case 'guest': return 'This duel did not count toward your record: only duels between registered accounts count.';
    case 'gap': return 'This duel did not count toward your record: it came too soon after your last.';
    case 'pair': return 'This duel did not count toward your record: you have fought them enough times today.';
    case 'winner': return 'This duel did not count toward your record: they have won enough duels today.';
    default: return 'This duel did not count toward your record.';
  }
}

export const DUEL_RECORD_TTL_MS = 60_000;

/** @param {{ read: (id: string) => Promise<any>, now?: () => number, onRecord?: (id: string, rec: any) => void, ttlMs?: number }} o */
export function createDuelRecords({ read, now = () => Date.now(), onRecord = () => {}, ttlMs = DUEL_RECORD_TTL_MS }) {
  /** @type {Map<string, { rec: any, at: number, asking: boolean }>} */
  const kept = new Map();
  const fetchOne = (id) => {
    const e = kept.get(id) ?? { rec: null, at: -Infinity, asking: false };
    e.asking = true;
    kept.set(id, e);
    Promise.resolve().then(() => read(id)).then((r) => {
      const d = r?.ok ? r.data : null;
      const gates = Number.isSafeInteger(d?.gates?.closed) ? { gates: { closed: d.gates.closed } } : {};
      const more = {
        ...(Number.isSafeInteger(d?.raids?.defended) ? { raids: { defended: d.raids.defended } } : {}),
        ...(Number.isSafeInteger(d?.serpents?.slain) ? { serpents: { slain: d.serpents.slain } } : {}),
        ...(Number.isSafeInteger(d?.sds?.broken) ? { sds: { broken: d.sds.broken } } : {}),
      };
      const rec = d && Number.isSafeInteger(d.wins) && Number.isSafeInteger(d.losses) ? { wins: d.wins, losses: d.losses, ...gates, ...more } : null;
      e.rec = rec; e.at = now(); e.asking = false;
      onRecord(id, rec);
    }, () => { e.at = now(); e.asking = false; onRecord(id, e.rec); });
  };
  return {
    get(id) {
      if (typeof id !== 'string' || !id) return null;
      const e = kept.get(id);
      if (!e || (!e.asking && now() - e.at >= ttlMs)) fetchOne(id);
      const cur = kept.get(id);
      return cur?.rec ?? (cur?.asking ? 'asking' : null);
    },
    forget(id) { kept.delete(id); },
  };
}
