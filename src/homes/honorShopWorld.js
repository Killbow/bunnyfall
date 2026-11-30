import { honorRewardForPiece } from './honorShopLaw.js';
import { redeemHonorAura, equipAura } from '../net/accountClient.js';
import { t } from '../ui/textManager.js';

const SAVE_KEY = 'dagger.honor.lantern';
export const hasWayfarerLantern = (pieces) => Array.isArray(pieces) && pieces.some((p) => honorRewardForPiece(p)?.id === 'wayfarer-lantern');

export function createHonorLantern({ storage, account, town, list, refuse, travel, say, ask }) {
  let cached = null;
  let loadedFor = null;
  function get() {
    const id = account();
    if (!id) return null;
    if (id !== loadedFor) {
      loadedFor = id;
      try { cached = JSON.parse(storage()?.getItem(`${SAVE_KEY}.${id}`) ?? 'null'); } catch { cached = null; }
    }
    return cached;
  }
  function set(value) {
    const id = account();
    if (!id) return;
    loadedFor = id;
    cached = value;
    try {
      const store = storage();
      if (value) store?.setItem(`${SAVE_KEY}.${id}`, JSON.stringify(value));
      else store?.removeItem(`${SAVE_KEY}.${id}`);
    } catch { }
  }
  const mark = () => {
    const dest = get();
    const loc = dest && town(dest.mapId);
    return loc ? { px: loc.px, py: loc.py, town: loc.name, label: dest.label } : null;
  };
  function bind(room, force = false) {
    const had = get();
    if (!room?.mapId || !room.buildingKey || (!force && had)) return;
    set({ mapId: room.mapId, buildingKey: room.buildingKey, seat: !!room.seat, label: room.hall ? 'Wayfarer Lantern: Hall' : 'Wayfarer Lantern: Home' });
    if (force) say(t('honor.lantern.bound', 'The Wayfarer Lantern now marks this building on your travel map.'));
  }
  async function go() {
    const dest = get(), m = mark();
    if (!dest || !m) return;
    const why = refuse();
    if (why) { say(why); return; }
    ask([t('honor.lantern.travel', 'Travel to your Wayfarer Lantern in {town} for free?', { town: m.town })], async () => {
      const res = await Promise.resolve().then(() => list(dest)).catch(() => null);
      if (get() !== dest) return;
      if (!res?.ok) { say(t('honor.lantern.lookup', 'The Wayfarer Lantern could not be reached.')); return; }
      if (!hasWayfarerLantern(res.data?.pieces)) {
        set(null);
        say(t('honor.lantern.gone', 'The Wayfarer Lantern has been removed.'));
        return;
      }
      const blocked = refuse();
      if (blocked) { say(blocked); return; }
      try { await travel(dest, m); }
      catch { say(t('honor.lantern.arrival', 'You could not reach the Wayfarer Lantern.')); }
    });
  }
  return { bind, mark, go };
}

export async function wearHonorAura(proof, { io, adopt, refresh, say }) {
  if (!io) { say(t('honor.aura.account', 'Sign in to equip Hearthfire.')); return; }
  const receipt = await redeemHonorAura(io, proof);
  if (!receipt?.ok) { say(t('honor.aura.unavailable', 'Hearthfire could not be added to your wardrobe.')); return; }
  const equipped = await equipAura(io, 'hearthfire');
  if (!equipped?.ok) { say(t('honor.aura.wardrobe', 'Hearthfire is available in your wardrobe.')); return; }
  adopt(equipped.data);
  refresh(equipped.data, io.secret);
  say(t('honor.aura.equipped', 'Hearthfire equipped.'));
}
