// @ts-check
// The pose is composed inside the bounds of the party pose check in net/wire.js, so the wire never trims it.
import { liveBundles } from '../magic/mysticism.js';
import { PARTY_FX_MAX, PARTY_FX_NAME_MAX, PARTY_FX_ROUNDS_MAX, CAST_ICON_MAX } from './wire.js';

export function composePartyFx(entity) {
  const buffs = [], debuffs = [];
  for (const b of liveBundles(entity)) {
    if (!b.showIcon || b.bundleType === 'HeldMagicItem') continue;
    const most = (b.entries ?? []).reduce((m, e) => Math.max(m, Number(e.roundsRemaining) || 0), 0);
    const r = Math.max(0, Math.min(PARTY_FX_ROUNDS_MAX, Math.round(most)));
    const i = Number.isInteger(b.icon) && b.icon >= 0 && b.icon <= CAST_ICON_MAX ? b.icon : 0;
    const n = String(b.name ?? '').replace(/^!+/, '').slice(0, PARTY_FX_NAME_MAX);
    if (b.selfCast || b.ally) buffs.push({ i, r, n });
    else debuffs.push({ i, r, n, d: 1 });
  }
  return [...buffs, ...debuffs].slice(0, PARTY_FX_MAX);
}

export const partyFxKey = (fx) => (Array.isArray(fx) ? fx.map((e) => `${e.i}:${e.r}:${e.d ? 1 : 0}:${e.n}`).join('|') : '');

export function partyFxAbbrev(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 3);
  return words.slice(0, 3).map((w) => w[0].toUpperCase()).join('');
}

export function partyHealOf(prevH, pose) {
  const h = Number(pose?.h);
  if (!Number.isFinite(h) || prevH == null || !Number.isFinite(prevH) || prevH <= 0 || pose?.rest || pose?.rs) return 0;
  return h > prevH ? Math.round(h - prevH) : 0;
}
