import { salvageRecipeOf, salvageDescriptor, previewSalvage, SALVAGE_BATCH_MAX } from '../net/salvageLaw.js';
import { salvageShards, salvageRefusal, salvagePiece } from '../items/reforge.js';
import { profBookNow } from './profPages.js';
import { materialLabel } from '../professions/profItems.js';
import { isBound } from '../items/itemBound.js';
import { isLocked } from '../items/itemLock.js';
import { isEquipped } from '../characters/equip.js';
import { socketGems } from '../items/lootRarity.js';
import { welkyndShards } from '../worldEvents/gateSpoils.js';
import { t } from './textManager.js';
import { addItem } from '../items/inventory.js';

let realmAct = null;
export const setSalvageRealmAct = (/** @type {((o: any) => Promise<any>) | null} */ fn) => { realmAct = fn; };

export function materialRefusal(item) {
  if (!item) return 'not';
  if (!profBookNow()) return 'offline';
  if (typeof item.provenance === 'string') return 'not';
  if (!salvageRecipeOf(item)) return 'not';
  if (item.questItem) return 'quest';
  if (item.artifact || item.rarity === 'artifact') return 'artifact';
  if (item.rarity === 'aetheric') return 'aetheric';
  if (item.rarity === 'gilded') return 'gilded';
  if (socketGems(item).length) return 'gems';
  if (isBound(item)) return 'bound';
  if (isEquipped(item)) return 'worn';
  if (isLocked(item)) return 'locked';
  return null;
}
export const salvagesToMaterials = (item) => materialRefusal(item) == null;

export function anySalvageRefusal(item, selfName = null) {
  const m = materialRefusal(item);
  if (m == null) return null;
  const s = salvageRefusal(item, selfName);
  return s == null ? null : (m === 'not' || m === 'offline' ? s : m);
}

export function materialsText(items) {
  const list = previewSalvage(items.filter(salvagesToMaterials));
  if (!list.length) return '';
  return `about ${list.map((y) => `${y.n} ${materialLabel(y.key)}`).join(', ')}`;
}
export function yieldsText(data) {
  const parts = (data?.yields ?? []).map((y) => `${y.n} ${materialLabel(y.key)}`);
  const xp = Object.entries(data?.xp ?? {}).map(([t, n]) => `${n} ${t[0].toUpperCase()}${t.slice(1)} experience`);
  const all = [...parts, ...xp];
  return all.length ? all.join(', ') : t('salvage.nothingUsable', 'nothing usable');
}

/**
 * @param {any[]} pieces
 * @param {{ items: any[] }} pack
 */
export async function salvageForMaterials(pieces, { items }, selfName = null) {
  const chosen = [...new Set(pieces)].filter((it) => items.includes(it));
  const toMaterials = chosen.filter(salvagesToMaterials).slice(0, SALVAGE_BATCH_MAX);
  const shardOnly = chosen.filter((it) => !toMaterials.includes(it) && salvageRefusal(it, selfName) == null);
  let data = null, count = 0, shards = 0, lastPicks = null;
  if (toMaterials.length) {
    const book = profBookNow();
    if (!book) return { ok: false, error: 'offline', count: 0, shards: 0 };
    const descriptors = toMaterials.map(salvageDescriptor);
    let r;
    const gone = [];
    if (realmAct) {
      let asked = false;
      r = await realmAct({
        // The pieces leave the pack inside call, and the function reserve returns puts them back in place.
        reserve: () => () => { for (const g of gone.sort((x, y) => x.at - y.at)) items.splice(Math.min(g.at, items.length), 0, g.it); gone.length = 0; },
        call: (at) => {
          let picks;
          if (!asked) {
            asked = true;
            picks = toMaterials.map((it) => items.indexOf(it));
            if (picks.some((i) => i < 0)) return Promise.resolve({ ok: false, error: 'prof-piece-gone' });
            for (const i of [...picks].sort((x, y) => y - x)) gone.push({ at: i, it: items.splice(i, 1)[0] });
            lastPicks = picks;
          }
          return book.salvage(descriptors, { realm: at, picks: lastPicks });
        },
      });
    } else {
      r = await book.salvage(descriptors);
    }
    if (!r?.ok) return { ok: false, error: r?.error ?? 'offline', count: 0, shards: 0 };
    data = r.data ?? null;
    if (realmAct) {
      for (const g of gone) {
        const sh = salvageShards(g.it, selfName);
        if (sh > 0) { addItem(items, welkyndShards(sh)); shards += sh; }
        count++;
      }
      gone.length = 0;
    }
    for (const it of realmAct ? [] : toMaterials) {
      if (!items.includes(it)) continue;
      if (salvageShards(it, selfName) > 0) {
        const s = salvagePiece(it, { items }, selfName);
        if (s.ok) { shards += s.shards; count++; continue; }
      }
      items.splice(items.indexOf(it), 1);
      count++;
    }
  }
  for (const it of shardOnly) {
    const s = salvagePiece(it, { items }, selfName);
    if (s.ok) { shards += s.shards; count++; }
  }
  return { ok: true, count, shards, data };
}
