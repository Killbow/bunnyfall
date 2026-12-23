// @ts-check
// Rain catching (src/net/rainLaw.js): the Rain Bucket is used from the pack to set it out on open ground, fills while
// it rains with the player near, and is emptied at the bucket like any gathering node. The bucket stays in the pack;
// only its place and its fill are kept, per character, in app storage. With `host.art` the bucket shows the
// pictures of rainArt.js (its fill, and a rain loop when full) instead of the classic bucket flat.
import {
  RAIN_BUCKET, RAIN_KEY, RAIN_BUCKET_HOLDS, RAIN_UNIT_S, rainKey, rainUnits, rainFalls, rainNear, rainDayOk,
} from '../net/rainLaw.js';
import { goneIn, storesFullIn, fullWordsIn } from '../net/professionLaw.js';
import { foragingToolIn } from './foragingInstall.js';
import { materialCountLabel } from './profItems.js';
import { registerItemUseHandler } from '../items/itemTemplates.js';
import { hudText } from '../ui/notify.js';
import { t } from '../ui/textManager.js';
import { RAIN_ART_ARCHIVE, RAIN_ART_FILES, RAIN_ART_SCALE, RAIN_ART_HALF_H, rainArtRecord } from './rainArtLaw.js';

export const BUCKET_FLAT = RAIN_BUCKET.icon;
export const BUCKET_SCALE = 0.55;
export const BUCKET_HALF_H = 0.29;
export const BUCKET_AHEAD_M = 1.2;
export const BUCKET_REACH_M = 3;
export const BUCKET_MARK = Object.freeze({ w: 0.8, h: 0.8 });
const SAVE_EVERY_S = 5;
const STEP_MAX_S = 0.5;
const POUR_S = 1.2;
export const storeKeyOf = (character) => `bunnyfall.rainBucket.${character}`;

/** @param {any} v */
export function bucketOk(v) {
  return !!v && typeof v === 'object' && Number.isSafeInteger(v.px) && Number.isSafeInteger(v.py) && Number.isSafeInteger(v.day)
    && typeof v.id === 'string' && /^[0-9a-f]{12}$/.test(v.id) && Array.isArray(v.local) && v.local.length === 3 && v.local.every(Number.isFinite)
    && Number.isFinite(v.fillS) && v.fillS >= 0;
}
export const bucketKey = (b) => rainKey({ x: b.px, y: b.py, day: b.day, id: b.id });
export function bucketId(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 12; i++) s += Math.floor(rand() * 16).toString(16);
  return s;
}

/** One pour: a short wait while the water goes into the Stores or the bag. */
export function createPourAct(units) {
  const st = { kind: 'pour', t: 0, length: POUR_S, done: false, cancelled: false };
  return {
    state: st,
    get progress() { return Math.min(1, st.t / st.length); },
    tick(dt) {
      if (st.done || st.cancelled) return st;
      st.t += Math.max(0, Math.min(0.25, Number(dt) || 0));
      if (st.t >= st.length) st.done = true;
      return st;
    },
    cancel() { if (!st.done) st.cancelled = true; return st; },
    report() { return st.done && !st.cancelled ? { units } : null; },
  };
}

export const RAIN_LINES = Object.freeze({
  set: () => t('rain.set', 'You set the Rain Bucket out. It fills while it rains and you stay nearby, one Rain Water a minute, up to {n}.', { n: RAIN_BUCKET_HOLDS }),
  setDry: () => t('rain.setDry', 'You set the Rain Bucket out. It is not raining here now; the bucket fills once it rains while you stay nearby.'),
  moved: () => t('rain.moved', 'You fetch your Rain Bucket and set it out here instead. Any water in it was spilled.'),
  inside: () => t('rain.inside', 'Set the Rain Bucket out under the open sky, not indoors or underground.'),
  busy: () => t('rain.busy', 'You cannot set the bucket out right now.'),
  noBucket: () => t('rain.noBucket', 'You need your Rain Bucket in your pack to empty it.'),
});

/**
 * @param {{ book: any, host: { character: () => string|null, pixel: () => ({ x: number, y: number }|null), mode: () => string, free: () => boolean,
 *   feet: () => number[], yaw: () => number, pixelTranslation: (px: number, py: number, out: number[]) => number[], groundY: (x: number, z: number) => number|null,
 *   ground: () => ({ climate: number, region: number }|null), day: () => number, weather: () => string, snow: () => number, restand: (px: number, py: number) => void,
 *   storage: () => any, rand?: () => number, art?: { upload: (archive: number, record: number) => void } | null } }} deps
 * @returns {import('./gatherHost.js').GatherKind & { setOut: () => string, bucket: () => any, _setBucket: (b: any) => void, _shown: () => any }}
 */
export function rainKind({ book, host }) {
  let bucket = /** @type {any} */ (null);
  let loadedFor = /** @type {string|null} */ (null);
  let unsaved = 0;
  let clockS = 0;
  /** The placed bucket's own batch (new art only), whose record frame() keeps in step. */
  let shown = /** @type {any} */ (null);
  const art = host.art ?? null;
  const raining = () => rainFalls(host.weather(), host.snow());
  const recordOf = (b) => rainArtRecord(rainUnits(b?.fillS ?? 0), raining(), clockS);
  const rand = host.rand ?? Math.random;
  function load() {
    const c = host.character();
    if (c === loadedFor) return bucket;
    loadedFor = c;
    bucket = null;
    if (!c) return null;
    try { const v = JSON.parse(host.storage()?.getItem(storeKeyOf(c)) ?? 'null'); bucket = bucketOk(v) ? v : null; } catch { bucket = null; }
    if (bucket && !rainDayOk(bucket.day, host.day())) bucket = null;
    return bucket;
  }
  function save() {
    unsaved = 0;
    const c = host.character();
    if (!c) return;
    try {
      const s = host.storage();
      if (bucket) s?.setItem(storeKeyOf(c), JSON.stringify(bucket));
      else s?.removeItem(storeKeyOf(c));
    } catch { /* storage full or gone: the bucket lives on in memory */ }
  }
  function clear(b) {
    if (!b || bucket !== b) return;
    bucket = null;
    shown = null;
    save();
    host.restand(b.px, b.py);
  }

  function setOut() {
    load();
    if (!host.free()) return RAIN_LINES.busy();
    if (host.mode() !== 'exterior') return RAIN_LINES.inside();
    const px = host.pixel();
    if (!px) return RAIN_LINES.busy();
    const f = host.feet(), yaw = host.yaw();
    const wx = f[0] + Math.sin(yaw) * BUCKET_AHEAD_M, wz = f[2] + Math.cos(yaw) * BUCKET_AHEAD_M;
    const gy = host.groundY(wx, wz);
    const tr = host.pixelTranslation(px.x, px.y, [0, 0, 0]);
    const was = bucket;
    bucket = { px: px.x, py: px.y, day: host.day(), id: bucketId(rand), local: [wx - tr[0], (Number.isFinite(gy) ? /** @type {number} */ (gy) : f[1]) - tr[1], wz - tr[2]], fillS: 0 };
    save();
    if (was) host.restand(was.px, was.py);
    host.restand(px.x, px.y);
    if (was) return RAIN_LINES.moved();
    return rainFalls(host.weather(), host.snow()) ? RAIN_LINES.set() : RAIN_LINES.setDry();
  }

  const nodeOf = (b) => ({ key: bucketKey(b), local: [b.local[0], b.local[1], b.local[2]], bucket: b, reach: BUCKET_REACH_M });
  const gone = (n) => goneIn(book, n.key, 'water');
  return {
    id: 'rain',
    professions: Object.freeze(['provisioning']),
    nodesOf: ({ px, py }) => { const b = load(); return b && b.px === px && b.py === py ? [nodeOf(b)] : []; },
    flatsOf: (n) => (art
      ? [{ archive: RAIN_ART_ARCHIVE, record: recordOf(n.bucket), scale: RAIN_ART_SCALE, centers: [[n.local[0], n.local[1] + RAIN_ART_HALF_H, n.local[2]]], pictured: (batch) => {
        // Every record goes up once, so frame() only has to change the batch's record.
        for (let r = 0; r < RAIN_ART_FILES.length; r++) art.upload(RAIN_ART_ARCHIVE, r);
        shown = batch;
      } }]
      : [{ archive: BUCKET_FLAT[0], record: BUCKET_FLAT[1], scale: BUCKET_SCALE, centers: [[n.local[0], n.local[1] + BUCKET_HALF_H, n.local[2]]] }]),
    gone,
    mark: (n) => (gone(n) ? null : BUCKET_MARK),
    tools: Object.freeze([RAIN_BUCKET.templateIndex]),
    nodeName: () => t('rain.name', 'Rain Bucket'),
    frame(dt) {
      const b = load();
      if (!b) return;
      const step = Math.max(0, Math.min(STEP_MAX_S, Number(dt) || 0));
      clockS = (clockS + step) % 3600;
      if (shown) { const r = recordOf(b); if (shown.record !== r) shown.record = r; }
      if (host.mode() === 'dungeon' || b.fillS >= RAIN_BUCKET_HOLDS * RAIN_UNIT_S) return;
      if (!rainNear(host.pixel(), { x: b.px, y: b.py }) || !rainFalls(host.weather(), host.snow())) return;
      const units = rainUnits(b.fillS);
      b.fillS = Math.min(RAIN_BUCKET_HOLDS * RAIN_UNIT_S, b.fillS + step);
      unsaved += step;
      if (unsaved >= SAVE_EVERY_S || rainUnits(b.fillS) !== units) save();
    },
    plan(n, { entity }) {
      const b = n.bucket;
      const units = rainUnits(b?.fillS ?? 0);
      const harvest = 'water', profession = 'provisioning';
      const verb = t('rain.verb', 'Empty the Rain Bucket');
      if (book.taken(n.key, harvest) || book.counting(n.key, harvest)) return { harvest, verb, rest: 'being counted', ready: false, profession };
      if (!foragingToolIn(entity, RAIN_BUCKET.templateIndex)) return { harvest, verb, rest: t('rain.restNoBucket', 'your Rain Bucket is not in your pack'), ready: false, profession };
      if (units < 1) {
        // An empty bucket is picked up without asking the service.
        return { harvest, verb: t('rain.pickUp', 'Pick up the empty Rain Bucket'), rest: '', ready: false, profession, open: () => { clear(b); hudText(t('rain.pickedUp', 'You pick up the Rain Bucket. It caught no water.')); } };
      }
      if (storesFullIn(book, RAIN_KEY)) return { harvest, verb, rest: `${fullWordsIn(book)} - ${materialCountLabel(RAIN_KEY, 2)}`, ready: false, profession };
      return { harvest, verb, rest: t('rain.rest', '{n} of {most} Rain Water', { n: units, most: RAIN_BUCKET_HOLDS }), ready: true, profession };
    },
    start(n, plan, { keyLabel }) {
      const b = n.bucket;
      const units = rainUnits(b?.fillS ?? 0);
      const g = host.ground();
      if (!b || units < 1 || !g) return { refused: t('rain.nothing', 'There is no rain water to pour out.') };
      return {
        act: createPourAct(units), harvest: plan.harvest, tool: null, profession: 'provisioning', label: keyLabel('Interact'),
        ask: { climate: g.climate, region: g.region }, material: RAIN_KEY, hand: () => null,
      };
    },
    cleanNote: () => '',
    storesLine: (d) => `+${d.qty} ${materialCountLabel(RAIN_KEY, Number(d.qty) || 1)} ${d.carry === true ? t('rain.toBag', 'into your bag') : t('rain.toStores', 'into your Stores')}`,
    answered(d) { if (bucket && d?.node === bucketKey(bucket)) clear(bucket); },
    refused(key, error) { if (bucket && key === bucketKey(bucket) && (error === 'node-taken' || error === 'rain-old')) clear(bucket); },
    title: () => t('rain.title', 'Rain Catcher'),
    setOut,
    bucket: () => load(),
    _shown: () => shown,
    _setBucket: (b) => { load(); bucket = b; save(); },
  };
}

/** @param {{ setOut: () => string }} kind */
export function installRainBucket(kind) {
  const use = () => { hudText(kind.setOut()); return { kind: 'rain', popToHUD: true }; };
  registerItemUseHandler(RAIN_BUCKET.templateIndex, use);
}
