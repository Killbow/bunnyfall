// BUNNYFALL RP suite: the storyteller's tools on the relay (src/net/storytellerLaw.js is the law). An NPC's line and a
// sound go to everyone in range of where they are said; a scene note and a scene's music are kept with the room
// (storage key `story:here`, STORY_KEEP_MS) and told to everyone in it, and to anyone who asks on entering; a handout
// goes to one named player in the room or to everyone near; a storyteller's narration goes to everyone in range, like an
// NPC's line. Only a storyteller (the /dm roles, or a staff grant signed into the token as `sy`), or a venue's host inside
// that venue (`vh`), may speak; anyone may ask what the room holds.
import { inRange, isChatRoom, tokenGate } from '../relay.js';
import { foldFind } from '../../../src/net/hubShards.js';
import { contentOn } from '../../../src/mods/contentOff.js';
import { storyRight, STORY_HZ_MAX, STORY_BURST, STORY_KEEP_MS } from '../../../src/net/storytellerLaw.js';
import { venueHostRight } from '../../../src/net/venueLaw.js';

export const STORY_KEY = 'story:here';

async function heldOf(room, now) {
  if (room._story === undefined) {
    let kept = null;
    try { kept = await room.state.storage.get(STORY_KEY); } catch { kept = null; }
    room._story = kept && typeof kept === 'object' ? { sc: kept.sc ?? null, mu: kept.mu ?? null } : { sc: null, mu: null };
  }
  const h = room._story;
  const stale = (w) => !!w && !(w.at + STORY_KEEP_MS > now);
  if (stale(h.sc) || stale(h.mu)) {
    if (stale(h.sc)) h.sc = null;
    if (stale(h.mu)) h.mu = null;
    await keep(room);
  }
  return h;
}

async function keep(room) {
  const h = room._story;
  try {
    if (!h?.sc && !h?.mu) await room.state.storage.delete(STORY_KEY);
    else await room.state.storage.put(STORY_KEY, h);
  } catch (e) { console.warn('[story] keep failed', e?.message ?? e); }
}

const fan = (room, ws, key, at, out) => {
  for (const [other, b] of room._all()) if (b.id && (other === ws || inRange(key ?? '', at, b.pose))) room._send(other, out);
};
const all = (room, out) => { for (const [other, b] of room._all()) if (b.id) room._send(other, out); };

function namedIn(room, ws, raw) {
  const q = foldFind(raw);
  if (!q) return { none: true };
  const exact = String(raw).trim().toLowerCase();
  const starts = [];
  for (const [other, b] of room._all()) {
    if (!b.id || b.hid || other === ws || room._dead.has(other) || room._gone.has(other)) continue;
    if (String(b.name ?? '').trim().toLowerCase() === exact) return { to: [other] };
    const f = foldFind(b.name);
    if (f === q || f.startsWith(q)) starts.push(other);
  }
  return starts.length === 1 ? { to: starts } : starts.length ? { many: true } : { none: true };
}

export async function storyFrame(ws, a, m) {
  const now = Date.now(), nowS = Math.floor(now / 1000);
  if (isChatRoom(a.key) || !contentOn('storyteller')) { this._junk(ws); return; }
  const meters = this._meterOf(ws);
  const gate = tokenGate(meters.story, now, STORY_HZ_MAX, STORY_BURST);
  meters.story = gate.bucket;
  if (!gate.pass) return;
  const tell = (o) => this._send(ws, JSON.stringify({ t: 'story', ...o }));
  if (m.k === 'ask') {
    const h = await heldOf(this, now);
    tell({ k: 'here', ...(h.sc ? { sc: h.sc } : {}), s: h.mu?.s ?? '' });
    return;
  }
  // Decision D-13: a venue's owner or host may use the tools inside that property only (venueLaw.js).
  if (!storyRight(a, nowS) && !venueHostRight(a)) { tell({ k: 'no', w: 'not-storyteller' }); return; }
  if (a.mu && a.mu > nowS) { tell({ k: 'no', w: 'muted' }); return; }
  const by = a.name ?? '';
  const at = m.p ? { x: m.p[0], y: m.p[1], z: m.p[2] } : a.pose;
  if (m.k === 'npc') { fan(this, ws, a.key, at, JSON.stringify({ t: 'story', k: 'npc', n: m.n, x: m.x, ...(m.p ? { p: m.p } : {}), by, at: now })); return; }
  if (m.k === 'sound') { fan(this, ws, a.key, at, JSON.stringify({ t: 'story', k: 'sound', i: m.i, ...(m.p ? { p: m.p } : {}) })); return; }
  if (m.k === 'narrate') { fan(this, ws, a.key, at, JSON.stringify({ t: 'story', k: 'narrate', x: m.x, ...(m.p ? { p: m.p } : {}), by, at: now })); return; }
  if (m.k === 'scene' || m.k === 'music') {
    const h = await heldOf(this, now);
    if (m.k === 'scene') h.sc = m.x ? { x: m.x, by, at: now } : null;
    else h.mu = m.s ? { s: m.s, by, at: now } : null;
    await keep(this);
    all(this, JSON.stringify(m.k === 'scene' ? { t: 'story', k: 'scene', x: m.x, by, at: now } : { t: 'story', k: 'music', s: m.s, by }));
    return;
  }
  // handout: to one named player in the room, or ('' or "here") to everyone near the storyteller. `f`, when the
  // storyteller gave one, is the sender the letter shows instead of their name ('' for none).
  const out = JSON.stringify({ t: 'story', k: 'handout', h: m.h, x: m.x, by: typeof m.f === 'string' ? m.f : by, at: now });
  if (m.to === '' || m.to.toLowerCase() === 'here') {
    let n = 0;
    for (const [other, b] of this._all()) if (b.id && other !== ws && inRange(a.key ?? '', a.pose, b.pose)) { this._send(other, out); n++; }
    tell(n ? { k: 'sent', n: Math.min(n, 255) } : { k: 'no', w: 'no-one' });
    return;
  }
  const found = namedIn(this, ws, m.to);
  if (!found.to) { tell({ k: 'no', w: found.many ? 'many' : 'no-one' }); return; }
  for (const other of found.to) this._send(other, out);
  tell({ k: 'sent', n: found.to.length });
}
