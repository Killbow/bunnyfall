// @ts-check
// Relay settings are set at run time from the hub with `/relay <setting> <value>`.
// The hub's value wins, and the Worker var applies when the hub holds none.

export const RELAY_CFG_VARS = Object.freeze({
  bossBody: 'BOSS_BODY',
  gateRole: 'GATE_DISCORD_ROLE',
  serpentRole: 'SERPENT_DISCORD_ROLE',
  sdRole: 'SD_DISCORD_ROLE',
  gateThread: 'GATE_DISCORD_THREAD',
  serpentThread: 'SERPENT_DISCORD_THREAD',
  sdThread: 'SD_DISCORD_THREAD',
  egThread: 'EG_DISCORD_THREAD',
  ktRole: 'KT_DISCORD_ROLE',
  ktThread: 'KT_DISCORD_THREAD',
  egDrain: 'EG_DRAIN',
  groundGate: 'GROUND_GATE',
  grantMode: 'GRANT_MODE',
  grantRoll: 'GRANT_ROLL',
  grantStrip: 'GRANT_STRIP',
  grantDoor: 'GRANT_DOOR',
  cellSeed: 'CELL_SEED',
  leaseDoor: 'LEASE_DOOR',
  lootDoor: 'LOOT_DOOR',
  // R5.1 (13 WP-30): 'enforce' has the owners refuse and clip peers' blows past reach, rate and level (net/peerBlowLaw.js);
  // anything else (the default) has them only count and log what they would.
  peerBlows: 'PEER_BLOWS',
});
export const RELAY_CFG_KEYS = Object.freeze(Object.keys(RELAY_CFG_VARS));
export const RELAY_CFG_VALUE_MAX = 512;
export const RELAY_CFG_TTL_MS = 60_000;
export const RELAY_INTERNAL_CFG = '/internal/relay/cfg';
// The first relay version that takes the settings frame.
export const RELAY_CFG_RELAY_MIN = 192;
// An older relay closes the hub link on a setting it does not know,
// so the client sends each setting only to a relay at these versions or later.
export const RELAY_CFG_KEY_MIN = Object.freeze({ gateThread: 250, serpentThread: 250, sdThread: 250, egThread: 250, ktRole: 255, ktThread: 255, cellSeed: 260, lootDoor: 273, peerBlows: 280 });
export const relayCfgSupported = (v, k = null) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= Math.max(RELAY_CFG_RELAY_MIN, RELAY_CFG_KEY_MIN[k] ?? 0);
export const mayRelayCfg = (glyphs) => Array.isArray(glyphs) && glyphs.includes('dev');

/**
 * @param {any} m
 * @returns {{ k: string, v: string|null }|null}
 */
export function validRelayCfgIn(m) {
  if (!m || typeof m !== 'object' || !RELAY_CFG_KEYS.includes(m.k)) return null;
  if (m.v === null) return { k: m.k, v: null };
  if (typeof m.v !== 'string' || m.v.length > RELAY_CFG_VALUE_MAX) return null;
  return { k: m.k, v: m.v };
}

/**
 * @param {any} m
 * @returns {{ k: string, v?: string, error?: string }|null}
 */
export function validRelayCfgOut(m) {
  if (!m || typeof m !== 'object' || !RELAY_CFG_KEYS.includes(m.k)) return null;
  if (typeof m.error === 'string') return { k: m.k, error: m.error.slice(0, 120) };
  if (typeof m.v !== 'string' || m.v.length > RELAY_CFG_VALUE_MAX) return null;
  return { k: m.k, v: m.v };
}

/**
 * @param {any} cfg
 * @param {any} env
 * @param {string} k
 * @returns {string|undefined}
 */
export function relayCfgValue(cfg, env, k) {
  const held = cfg && typeof cfg === 'object' ? cfg[k] : undefined;
  if (typeof held === 'string') return held;
  const v = env?.[RELAY_CFG_VARS[k]];
  return typeof v === 'string' ? v : undefined;
}

/**
 * @param {string} rest
 * @returns {{ cmd: 'relay', k?: string, v?: string|null }|{ error: string }}
 */
export function parseRelayCfgCommand(rest) {
  const text = String(rest ?? '').trim();
  if (!text) return { cmd: 'relay' };
  const m = /^(\S+)\s*([\s\S]*)$/.exec(text);
  const k = RELAY_CFG_KEYS.find((x) => x.toLowerCase() === String(m?.[1] ?? '').toLowerCase());
  if (!k) return { error: `No relay setting called "${String(m?.[1] ?? '').slice(0, 24)}". Settings: ${RELAY_CFG_KEYS.join(', ')}.` };
  const v = (m?.[2] ?? '').trim();
  if (!v) return { error: `Usage: /relay ${k} <value>, or /relay ${k} - to hand it back to the Worker’s own value.` };
  if (v.length > RELAY_CFG_VALUE_MAX) return { error: `A setting is ${RELAY_CFG_VALUE_MAX} characters at most.` };
  return { cmd: 'relay', k, v: v === '-' ? null : v };
}
