// Live clone of FACTION.TXT with reputation, flags, and power, ported from Daggerfall Unity PersistentFactionData.
import { GUILD_GROUPS, FACTION_TYPES, FACTION_FLAGS } from '../formats/factionFile.js';
import { customFactions, relinkChildren } from '../formats/factionFile.js';
import { restoreFactionRep } from '../saves/save.js';
import { MIN_REPUTATION, MAX_REPUTATION } from './guildFactions.js';

export { MIN_REPUTATION, MAX_REPUTATION };
export const MIN_POWER = 1;
export const MAX_POWER = 100;

export { FACTION_FLAGS };

export const THE_THIEVES_GUILD = 42;
export const THE_DARK_BROTHERHOOD = 108;
export const GENERIC_TEMPLE = 450;
export const GENERIC_KNIGHTLY_ORDER = 844;

// A questor takes the full delta inside a propagating walk where its siblings take half.
export const QUESTOR_IDS = Object.freeze(new Set([
  63,
  851,
  804,
  807,
  240,
  846,
]));

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// C# int division truncates toward zero; Math.floor would drift on negative deltas.
const half = (n) => Math.trunc(n / 2);

// Clones each record and its children array: JS objects are references, so sharing them would let a reputation
// change corrupt the shared reader.
export function addCustomFactions(dict, nameToId = null) {
  let relink = false;
  for (const [id, f] of customFactions()) {
    if (dict.has(id)) continue;
    dict.set(id, { ...f, children: f.children ? [...f.children] : f.children });
    nameToId?.set?.(f.name, id);
    if (f.parent > 0) relink = true;
  }
  if (relink) relinkChildren(dict);
  return relink;
}

export function createFactionRep(factionDict) {
  const dict = new Map();
  for (const [id, f] of factionDict) dict.set(id, { ...f, children: f.children ? [...f.children] : f.children });
  addCustomFactions(dict);
  return { dict };
}

export function getReputation(store, factionID) {
  const f = store.dict.get(factionID);
  return f ? f.rep : 0;
}

export function setReputation(store, factionID, value) {
  const f = store.dict.get(factionID);
  if (!f) return false;
  f.rep = clamp(value, MIN_REPUTATION, MAX_REPUTATION);
  return true;
}

// Allies take half and enemies the opposite half first, without fanning out. A knightly order takes its own change
// flat and passes a propagating one to the generic order. Any other faction walks up to its root (the Dark
// Brotherhood counts as one) and down its children. A God root also reaches Generic Temple.
export function changeReputation(store, factionID, amount, propagate = false) {
  const f = store.dict.get(factionID);
  if (!f) return false;

  if (!propagate) {
    f.rep = clamp(f.rep + amount, MIN_REPUTATION, MAX_REPUTATION);
    return true;
  }

  const allies = [f.ally1, f.ally2, f.ally3];
  const enemies = [f.enemy1, f.enemy2, f.enemy3];
  for (let i = 0; i < 3; i++) {
    changeReputation(store, allies[i], half(amount));
    changeReputation(store, enemies[i], half(-amount));
  }

  if (f.ggroup === GUILD_GROUPS.KnightlyOrder) {
    changeReputation(store, factionID, amount, false);
    changeReputation(store, GENERIC_KNIGHTLY_ORDER, amount, true);
    return true;
  }

  let root = f;
  while (store.dict.has(root.parent) && root.id !== THE_DARK_BROTHERHOOD) {
    root = store.dict.get(root.parent);
  }

  if (root.children) propagateReputationChange(store, root, factionID, amount);
  else changeReputation(store, factionID, amount);

  if (root.type === FACTION_TYPES.God) {
    changeReputation(store, GENERIC_TEMPLE, amount, true);
  }
  return true;
}

// Down the tree from a root: the starting faction, any root parent, and a questor take the full amount; the rest
// take half.
export function propagateReputationChange(store, faction, factionID, amount) {
  const full = faction.id === factionID || faction.parent === 0 || QUESTOR_IDS.has(faction.id);
  changeReputation(store, faction.id, full ? amount : half(amount));
  if (faction.children) {
    for (const id of faction.children) {
      const child = store.dict.get(id);
      if (child) propagateReputationChange(store, child, factionID, amount);
    }
  }
}

// Reputations reset to their FACTION.TXT values, not to zero, and every region's legal reputation resets to 0.
export function zeroAllReputations(store, factionDict, player) {
  // Refills the existing map instead of rebinding it, so callers holding store.dict keep seeing current data.
  const fresh = createFactionRep(factionDict);
  store.dict.clear();
  for (const [id, f] of fresh.dict) store.dict.set(id, f);
  // player.legalRep is an object keyed by region index, created lazily by changeLegalRep in court.js.
  const legal = player?.legalRep;
  if (legal) for (const k of Object.keys(legal)) legal[k] = 0;
}

// Drains the reputation changes biography.js parked on the entity, propagating as Daggerfall Unity does. The
// pending list is cleared, so a second call cannot double-apply them.
export function attachFactionRep(entity, factionDict) {
  if (!entity || !factionDict) return null;
  const store = createFactionRep(factionDict);
  entity.factionRep = store;
  // A save restored before the store existed parks its faction columns on the entity; replay them first, then drain
  // the pending deltas.
  if (entity.savedFactionRep) {
    restoreFactionRep(store, entity.savedFactionRep);
    delete entity.savedFactionRep;
  }
  const pending = entity.pendingFactionRep;
  if (pending?.length) {
    for (const { id, amount } of pending) changeReputation(store, id, amount, true);
    entity.pendingFactionRep = [];
  }
  return store;
}

// Attaches a store when absent and returns the existing one otherwise. It returns null without a FACTION.TXT
// dictionary.
export function ensureFactionRep(entity, factionDict) {
  if (!entity) return null;
  return entity.factionRep ?? attachFactionRep(entity, factionDict);
}

export function getFlag(store, factionID, flag) {
  const f = store.dict.get(factionID);
  return f ? (f.flags & flag) > 0 : false;
}

export function setFlag(store, factionID, flag) {
  const f = store.dict.get(factionID);
  if (!f) return false;
  f.flags |= flag;
  return true;
}

// The power floor is MIN_POWER (1), not 0.
export function changePower(store, factionID, amount) {
  const f = store.dict.get(factionID);
  if (!f) return false;
  f.power = clamp(f.power + amount, MIN_POWER, MAX_POWER);
  return true;
}
