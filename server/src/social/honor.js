import { HONOR_BEAT_MS, HONOR_FRESH_MS, HONOR_POINT_MS, honorActive, honorNear } from '../../../src/party/honorLaw.js';
import { isCellRoom, nativePoseRoom, POSE_NATIVES_PER_M } from '../../../src/net/wire.js';

const CHECKPOINT_MS = 60_000;

export function withHonorCredit(rec, pending) {
  if (!pending) return rec;
  const total = pending + (rec.honorMs ?? 0);
  return { ...rec, honor: (rec.honor ?? 0) + Math.floor(total / HONOR_POINT_MS), honorMs: total % HONOR_POINT_MS };
}

export async function updatePartyHonor(room, ws, party, pose, now) {
  const a = room._attach(ws);
  if (a.party !== party.id) return;
  const prev = a.honor?.party === party.id ? a.honor : null;
  if (prev && now < prev.at) return;
  const rec = room._recs.get(a.acct);
  if (!rec || rec.party !== party.id) return;
  if (!pose.ho && !prev) return;
  const live = pose.hr && pose.ho && pose.h > 0 && !pose.rest && !pose.rs && !pose.dd;
  const scale = nativePoseRoom(pose.hr) ? POSE_NATIVES_PER_M : 1;
  const scene = isCellRoom(pose.hr) ? 'world' : pose.hr;
  const current = live ? { scene, ly: pose.ly, ho: pose.ho, x: pose.ho[0] / scale, y: pose.ho[1], z: pose.ho[2] / scale } : null;
  const anchor = prev?.anchor;
  const changed = current && (!anchor || anchor.scene !== scene || anchor.ly !== current.ly
    || Math.hypot(current.x - anchor.x, current.y - anchor.y, current.z - anchor.z) >= 0.25
    || current.ho.slice(3).some((value, i) => Math.abs(value - anchor.ho[i + 3]) >= (i < 2 ? 0.03 : 1)));
  const sample = { party: party.id, pose: current, anchor: changed ? current : anchor, at: now, activeAt: changed ? now : prev?.activeAt ?? 0 };
  const nearby = honorActive(sample, now) ? party.members.filter((id) => {
    if (id === a.acct) return false;
    const peer = room._speaker(id);
    const attachment = peer && room._attach(peer);
    const other = attachment?.honor;
    return attachment?.party === party.id && other?.party === party.id && honorActive(other, now) && honorNear(current, other.pose);
  }) : [];
  const continuous = prev?.nearby.some((id) => nearby.includes(id))
    && prev.pose.scene === scene && prev.pose.ly === pose.ly && honorActive(prev, now);
  const elapsed = continuous ? Math.min(now - prev.at, HONOR_FRESH_MS) : 0;
  const pending = (prev?.pending ?? 0) + Math.max(0, elapsed);
  const lastSent = prev?.sent ?? -Infinity;
  const award = pending + (rec.honorMs ?? 0) >= HONOR_POINT_MS;
  const send = award || nearby.join() !== prev?.nearby.join() || now - lastSent >= HONOR_BEAT_MS;
  const save = award || pending >= CHECKPOINT_MS || (pending > 0 && !nearby.length);
  if (!room._setAttach(ws, { ...a, honor: { ...sample, nearby, pending: save ? 0 : pending, sent: send ? now : lastSent } })) return;
  const next = save ? withHonorCredit(rec, pending) : rec;
  if (next !== rec) await room._putAcct(a.acct, next);
  if (send && room._attach(ws).honor?.at === now) {
    room._send(ws, JSON.stringify({ t: 'social', k: 'honor', party: party.id, nearby, honor: next.honor ?? 0 }));
  }
}
