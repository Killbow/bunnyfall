// A staff event run through the real raid code with a fake world and a fake relay cell: the game's raidFrame on one
// side, the law's foldStaffWord on the other. Used by tools/staffEventBoss.test.mjs.
import * as rp from '../src/worldEvents/raidingParties.js';
import { _resetStaffEvents } from '../src/worldEvents/staffEvents.js';
import { validStaffEvent, staffEventFault, newStaffLedger, foldStaffWord, staffBossCall, staffEventDone, staffLedgerState } from '../src/net/staffEvent/staffEventLaw.js';
import { worldRoom } from '../src/net/wire.js';

export const PX = 100, PY = 100;
export const T0 = 1_000_000;

/** @param {any} over */
export const eventOf = (over = {}) => ({ id: 'abc123', rg: 17, loc: 5, px: PX, py: PY, nm: 'Testburg', ct: 1, mt: [24], n: 60, m: 40, b: 20, bs: 200, bh: 10, hp: 0, at: T0, ue: 0, eb: 1, fb: 0, by: 'me', an: 1, ...over });

/**
 * @param {{ ev?: any, players?: any[], foot?: number[]|null, failKinds?: number[], seconds?: number, killEvery?: number, bossDies?: boolean, onFrame?: (t: number, run: any) => void, host?: any, cellWord?: (w: any) => any }} o
 */
export async function runEvent({ ev = eventOf(), players = [['me', [0, 0, 0], 5]], foot = [0, 0, 0], failKinds = [], seconds = 200, killEvery = 0.5, bossDies = false, onFrame, host = {}, cellWord = (w) => w } = {}) {
  rp._resetRaidingParties();
  _resetStaffEvents();
  const e = validStaffEvent(ev);
  if (!e) throw new Error(`event refused: ${staffEventFault(ev)}`);
  const run = { ms: T0, foes: /** @type {any[]} */ ([]), stands: /** @type {{ kind: number, at: any }[]} */ ([]), words: /** @type {any[]} */ ([]), said: /** @type {any[]} */ ([]), led: newStaffLedger(e, T0), e, maxBosses: 0 };
  const cell = worldRoom(PX, PY);
  rp.setRaidingPartiesHost({
    random: Math.random,
    maps: () => ({ regionCount: 0 }),
    picker: () => new Uint8Array(0),
    now: () => 60 * 24 * 10,
    regionIndex: () => 17,
    regionName: () => 'Testshire',
    townHere: (/** @type {boolean} */ outdoors) => (outdoors ? true : { regionIndex: 17, locationIndex: 5 }),
    playerPixel: () => ({ x: PX, y: PY }),
    selfId: () => 'me',
    wallNow: () => run.ms,
    say: (/** @type {string} */ line) => { run.said.push({ how: 'notice', line }); },
    standRaider: (/** @type {number} */ kind, /** @type {any} */ at) => {
      run.stands.push({ kind, at, t: run.ms - T0 });
      if (failKinds.includes(kind)) return Promise.resolve(null);
      const f = { mobileType: kind, dead: false, corpse: false, entity: { health: 10, maxHealth: 10, level: 5 }, ai: { feet: [...(at?.at ?? at?.near ?? [0, 0, 0])] } };
      run.foes.push(f);
      return Promise.resolve(f);
    },
    removeFoe: (/** @type {any} */ f) => { f.dead = true; },
    eventFoot: () => foot,
    peersInTown: () => [],
    peerFeetInTown: () => players,
    raidPuppets: () => [],
    ownRaidFoes: () => run.foes.filter((f) => !f.dead && f.raidKey),
    relayRaids: () => true,
    sendRaid: (/** @type {any} */ w, /** @type {string} */ room) => {
      if (room !== cell) return false;
      run.words.push(w);
      const called = staffBossCall(run.led, e);
      const r = foldStaffWord(run.led, e, 'acct1', 'Rae', cellWord(w), run.ms);
      if ((called || r.boss || r.credited) && staffEventDone(run.led, e)) run.led.ended = 1;
      queueMicrotask(() => rp.raidRelayWord({ k: 'sev', sev: staffLedgerState(run.led) }, cell));
      return true;
    },
    ...host,
  });
  rp.raidRelayWord({ k: 'sev', sev: { k: 'ev', l: [ev] } }, 'social');
  let clock = 0;
  for (let i = 0; i < seconds * 10 && !run.led.ended; i++) {
    run.ms += 100;
    rp.raidFrame(0.1);
    await new Promise((r) => setImmediate(r));
    clock += 0.1;
    if (clock >= killEvery) {
      clock = 0;
      const f = run.foes.find((x) => !x.dead && !x.entity.staffBoss);
      if (f) { f.dead = true; f.corpse = true; }
    }
    const bosses = run.foes.filter((x) => !x.dead && x.entity.staffBoss && !x.entity.staffBoss.mid);
    run.maxBosses = Math.max(run.maxBosses, bosses.length);
    if (bossDies && bosses.length) for (const b of bosses) { b.dead = true; b.corpse = true; }
    onFrame?.(run.ms - T0, run);
  }
  return run;
}
