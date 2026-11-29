// @ts-check
export const HUB_SHARDS = 16;
const HUB_BUS = 'chat:world';
const SHARD_RE = /^chat:world\.(\d{1,2})$/;
export const chatHubRoom = (k) => (Number.isInteger(k) && k >= 0 && k < HUB_SHARDS ? `${HUB_BUS}.${k}` : null);
export const HUB_SHARD_ROOMS = Object.freeze(Array.from({ length: HUB_SHARDS }, (_, k) => /** @type {string} */ (chatHubRoom(k))));
export const isHubShard = (key) => { const m = SHARD_RE.exec(String(key ?? '')); return !!m && Number(m[1]) < HUB_SHARDS && String(Number(m[1])) === m[1]; };

// FNV-1a over UTF-16 code units, so every device and both ends pick the same shard for an account.
export function shardHash(s) {
  let h = 0x811c9dc5;
  const t = String(s ?? '');
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export const hubOfSubject = (sub) => (typeof sub === 'string' && sub ? chatHubRoom(shardHash(sub) % HUB_SHARDS) : null);

export const REGION_SHARDS = 4;
// Equals CHAT_REGION_COUNT in wire.js, which imports this module.
export const REGION_CHANNELS = 62;
const REGION_BUS_RE = /^chat:region\.(\d{1,2})$/;
const REGION_SHARD_RE = /^chat:region\.(\d{1,2})\.(\d{1,2})$/;
const canon = (d, n) => String(Number(d)) === d && Number(d) < n;
export const isRegionBus = (key) => { const m = REGION_BUS_RE.exec(String(key ?? '')); return !!m && canon(m[1], REGION_CHANNELS); };
export const isRegionShard = (key) => { const m = REGION_SHARD_RE.exec(String(key ?? '')); return !!m && canon(m[1], REGION_CHANNELS) && canon(m[2], REGION_SHARDS); };
export const regionShardRoom = (r, k) => (Number.isInteger(r) && r >= 0 && r < REGION_CHANNELS && Number.isInteger(k) && k >= 0 && k < REGION_SHARDS ? `chat:region.${r}.${k}` : null);
export const REGION_SHARD_ROOMS = Object.freeze(Array.from({ length: REGION_CHANNELS * REGION_SHARDS }, (_, i) => /** @type {string} */ (regionShardRoom(Math.floor(i / REGION_SHARDS), i % REGION_SHARDS))));
export const busOf = (key) => (isHubShard(key) ? HUB_BUS : isRegionShard(key) ? String(key).slice(0, String(key).lastIndexOf('.')) : null);
export const isChannelShard = (key) => busOf(key) != null;
export const isChannelBus = (key) => key === HUB_BUS || isRegionBus(key);
export const channelOf = (key) => busOf(key) ?? key;
export const NO_REGIONS = Object.freeze(new Set());
const shardedByVar = new Map();
export function regionsSharded(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return NO_REGIONS;
  let regions = shardedByVar.get(text);
  if (!regions) {
    regions =
      text === 'all'
        ? new Set(Array.from({ length: REGION_CHANNELS }, (_, region) => region))
        : new Set(
            text
              .split(',')
              .map((part) => part.trim())
              .filter((part) => /^\d{1,2}$/.test(part) && canon(part, REGION_CHANNELS))
              .map(Number),
          );
    if (shardedByVar.size < 64) shardedByVar.set(text, regions);
  }
  return regions;
}
export const shardOf = (bus, sub, sharded = NO_REGIONS) => {
  if (bus === HUB_BUS) return hubOfSubject(sub);
  if (!isRegionBus(bus) || typeof sub !== 'string' || !sub || !sharded.has(Number(String(bus).slice(String(bus).lastIndexOf('.') + 1)))) return null;
  return `${bus}.${shardHash(sub) % REGION_SHARDS}`;
};

export const COURT_COPY_RE = /^(gate:(?:0|[1-9]\d{0,8})(?:\.(?:[1-9]|1[0-5]))?)#([1-7])$/;
export const isCourtCopy = (name) => typeof name === 'string' && COURT_COPY_RE.test(name);
export const courtOfCopy = (name) => (typeof name === 'string' ? COURT_COPY_RE.exec(name)?.[1] ?? null : null);
export const upOf = (name) => busOf(name) ?? courtOfCopy(name);

export const HUB_INTERNAL_UP = '/internal/hub/up';
export const HUB_INTERNAL_POLL = '/internal/hub/poll';
// A shard polls the bus and the bus never calls a shard, because a call nested in another hits the depth limit.
export const HUB_POLL_MS = 20_000;
export const HUB_OUTBOX_MAX = 1024;
export const HUB_OUTBOX_BYTES = 2 * 1024 * 1024;
export const HUB_BATCH_MS = 25;
export const HUB_SYNC_MS = 60_000;
export const HUB_KEY_KEY = 'hubkey';
export const HUB_COUNT_MS = 1000;
export const HUB_BATCH_MAX = 512;
export const HUB_BATCH_BYTES = 1024 * 1024;
export const HUB_UP_QUEUE_BYTES = 8 * 1024 * 1024;
export const HUB_SILENT_MS = 3 * HUB_SYNC_MS;
export const SHARD_LAW_KEYS = Object.freeze(['mu', 'gi', 'gt', 'gm', 'gio', 'rb', 'lv', 'fz', 'lt']);
export const HUB_FRAME_MAX = 64 * 1024;
export const HUB_UP_HZ_MAX = 16;
export const HUB_UP_BURST = 32;
export const shardKeeps = (s) => s.startsWith('{"t":"hello"') || s.startsWith('{"t":"ping"') || s.startsWith('{"t":"pose"') || s.startsWith('{"t":"lease"');
export const CLOSE_HUB = 4001;
export const HUB_SHARDS_RELAY_MIN = 192;
export const hubShardsSupported = (v) => Number(/^world(\d+)$/.exec(String(v ?? ''))?.[1]) >= HUB_SHARDS_RELAY_MIN;

/**
 * @param {any} m
 * @returns {string|null}
 */
export const hubHopOf = (m) => (m && typeof m === 'object' && m.t === 'hub' && (isChannelShard(m.key) || isChannelBus(m.key)) ? m.key : null);

export const HUB_FIND_MAX = 32;
export const HUB_FIND_Q_MAX = 24;
export const foldFind = (s) => String(s ?? '').toLowerCase().replace(/['’\s-]/g, '');
export const HUB_FIND_ROOM_HZ_MAX = 10;
export const HUB_GUILD_WHO_MS = 30_000;
export const HUB_WHO_MS = 15_000;
export const HUB_WHO_KEEP_MS = 1000;
export const HUB_GUILD_WHO_MAX = 100;
