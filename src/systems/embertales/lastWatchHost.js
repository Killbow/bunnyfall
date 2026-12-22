// @ts-check
// BUNNYFALL (2026-12-22, Embertales Chapter III): THE LAST WATCH ON THE GROUND. The courier, the road bell, the supply cart
// and crate, and the survivor in the ditch, set around Sentinel's envoy (lastWatchLaw.js WATCH_SPOTS); the bell's strike
// volley, drawn with the Legend fights' ground warnings (legend/legendZones.js); and the acts the quest file
// (src/quests/files/ET01.js) waits for. A leaf the Cromwark host carries (world/wild/cromwarkHost.js), as the envoy is.
// The quest starts when a character first comes near the courier. What a character chose is kept per character in
// local storage, so the post shows it afterwards: the survivor by the fire, the braced cart, or a lit lantern at the bell.
import { sentinelNobleSite } from '../../net/sentinelLaw.js';
import { questSwitchOn } from '../../quests/index.js';
import { notedQuestMachine } from '../../quests/staffQuest.js';
import { qsOf } from '../../quests/questState.js';
import { noteAct } from '../questlines/qlActs.js';
import { createLegendZones } from '../legend/legendZones.js';
import { hurtPlayer } from '../../characters/playerEntity.js';
import { characterIdOf } from '../../characters/characterId.js';
import { ENEMY_BASICS } from '../../characters/enemyBasics.js';
import { IDLE_ANIMS } from '../../characters/mobileUnit.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { mobileBillboardSize } from '../../world/rmbFlats.js';
import { addPropTextures } from '../../world/city/cityStreetBuild.js';
import { trs } from '../../world/mat4.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { t } from '../../ui/textManager.js';
import { lastWatchModels } from './lastWatchMeshes.js';
import { isCartBrace } from '../../professions/expeditionItems.js';
import { mintHoodedLantern, isHoodedLantern } from '../../items/hoodedLantern.js';
import { addItem } from '../../items/inventory.js';
import './dispatchNotice.js';   // the chapter's featured note on Notices of the Realm
import {
  LAST_WATCH_SLUG, WATCH_ACTS, WATCH_SPOTS, VOLLEY, VOLLEY_END_S, VOLLEY_LEASH_M, laneThrough, strikeHarm, strikeYaw, watchWayOf,
} from './lastWatchLaw.js';

const SWITCH = 'quests.embertales';
const SEEN_M = 400, START_M = 14, NPC_H = 1.8, FOLLOW_M = 1.6;
const KEY = Object.freeze({ courier: 'watch:courier', bell: 'watch:bell', cart: 'watch:cart', crate: 'watch:crate', survivor: 'watch:survivor' });
const WHO = Object.freeze({ courier: MOBILE_TYPES.Rogue, survivor: MOBILE_TYPES.Archer });

const store = {
  get(/** @type {string} */ k) { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set(/** @type {string} */ k, /** @type {string} */ v) { try { globalThis.localStorage?.setItem(k, v); } catch { } },
};

/** @param {any} deps the Cromwark host's own */
export function createLastWatchHost(deps) {
  const { renderer = null } = deps;
  const site = sentinelNobleSite();
  const doneKey = () => `bunnyfall.embertales.lastWatch.${characterIdOf(deps.entity) ?? 'local'}`;
  const way = () => watchWayOf(store.get(doneKey()));

  // ── THE QUEST, AS THE MACHINE KEEPS IT ───────────────────────────────────────
  function running() {
    for (const q of notedQuestMachine()?.quests?.values?.() ?? []) if (q.questName === LAST_WATCH_SLUG && !q.questComplete && !q.questTombstoned) return q;
    return null;
  }
  const stageNow = () => { const q = running(); return q ? qsOf(q).stage : null; };
  function start() {
    const m = notedQuestMachine();
    if (!m || running() || way()) return;
    try { m.startQuestByName(LAST_WATCH_SLUG); } catch (e) { console.warn(`[last watch] did not start: ${/** @type {any} */ (e)?.message ?? e}`); }
  }

  // ── THE ROAD BELL AND ITS VOLLEY ─────────────────────────────────────────────
  let volleyAt = -1, struck = 0, cartBroken = false;
  const zones = createLegendZones({
    onLand: (z, inside) => {
      const k = /** @type {any} */ (z);
      if (k.harmless) { cartBroken = true; deps.shake?.(0.6); return; }
      if (!inside || !deps.alive?.()) return;
      const e = deps.entity, n = strikeHarm(e?.health, e?.maxHealth);
      if (n > 0) hurtPlayer(e, n, { kind: 'env' });
      deps.shake?.(0.8);
    },
  });
  function bellSound() {
    const c = deps.audio?.ctx, out = deps.audio?._out?.();
    if (!c || !out || c.state !== 'running') return;
    const now = c.currentTime, g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.35, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
    g.connect(out);
    for (const [f, k] of [[392, 1], [784, 0.5], [1047, 0.3], [1480, 0.15]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.frequency.value = f; og.gain.value = k;
      o.connect(og).connect(g); o.start(now); o.stop(now + 3.3);
    }
    setTimeout(() => { try { g.disconnect(); } catch { } }, 3600);
  }
  function ring(/** @type {number} */ now) {
    bellSound();
    if (stageNow() !== 'bell' || volleyAt >= 0) return;
    volleyAt = now; struck = 0;
    deps.mid?.(t('watch.watchGround', 'Watch the ground, not the sky.'));
  }
  function volleyFrame(/** @type {number} */ now, /** @type {number[]} */ origin, /** @type {number[] | null} */ me) {
    if (volleyAt < 0) return;
    const s = (now - volleyAt) / 1000, bell = spotAt(origin, 'bell');
    if (!me || Math.hypot(me[0] - bell[0], me[2] - bell[2]) > VOLLEY_LEASH_M || !deps.alive?.()) {
      volleyAt = -1; zones.clear();
      deps.mid?.(t('watch.walkedOff', 'The shadows fade. Ring the bell again when you are ready.'));
      return;
    }
    while (struck < VOLLEY.length && s >= VOLLEY[struck].at - VOLLEY[struck].warn) {
      const v = VOLLEY[struck], yaw = strikeYaw(struck);
      const aim = v.aim === 'cart' ? spotAt(origin, 'cart') : me;
      const lane = laneThrough(aim[0], aim[2], yaw, v.len);
      zones.add(/** @type {any} */ ({ shape: 'line', at: [lane.x, lane.z], yaw, len: v.len, halfW: v.halfW, show: 0, land: v.warn, harmless: v.harmless }), aim[1]);
      struck++;
    }
    if (s >= VOLLEY_END_S) { volleyAt = -1; noteAct(WATCH_ACTS.bell); }
  }

  // ── THE SURVIVOR AND THE BRACE ───────────────────────────────────────────────
  // The way the road was made safe, kept until the dispatch is taken (a reload between the two keeps it); the road made
  // safe with none of the host's own means the Judge fell.
  const wayKey = () => `${doneKey()}.way`;
  const setWay = (/** @type {string} */ w) => store.set(wayKey(), w);
  let following = false, braceHeld = false;
  /** @type {string | null | undefined} */
  let sawStage;
  function stageChanged(/** @type {string|null} */ st) {
    if (st === sawStage) return;
    if (sawStage === 'road' && st === 'back' && !watchWayOf(store.get(wayKey()))) setWay('judge');
    if (st !== 'road') { following = false; braceHeld = false; }
    sawStage = st;
  }

  // ── STANDING THEM ────────────────────────────────────────────────────────────
  /** World [x, y, z] of a spot, from the envoy's own place. */
  function spotAt(/** @type {number[]} */ origin, /** @type {keyof typeof WATCH_SPOTS} */ name) {
    const s = WATCH_SPOTS[name], x = origin[0] + s.x, z = origin[2] + s.z, y = deps.heightAt?.(x, z);
    return [x, Number.isFinite(y) ? y : origin[1], z];
  }
  /** @type {Record<string, { tex?: any, archive?: number, failed?: boolean }>} */
  const looks = {};
  /** @type {Record<string, any>} */
  const batches = {};
  function batchOf(/** @type {'courier'|'survivor'} */ who) {
    if (batches[who] || !renderer?.createBillboardBatch || !deps.getTexture) return batches[who] ?? null;
    const look = looks[who];
    if (!look) {
      looks[who] = {};
      const b = ENEMY_BASICS[WHO[who]], archive = who === 'survivor' ? b?.femaleTexture ?? b?.maleTexture : b?.maleTexture;
      Promise.resolve(archive ? deps.getTexture(archive) : null).then((tex) => { looks[who] = tex ? { tex, archive } : { failed: true }; }, () => { looks[who] = { failed: true }; });
      return null;
    }
    if (!look.tex) return null;
    const rec = IDLE_ANIMS[0].record;
    if (!renderer.textures?.has?.(`${look.archive}_${rec}#0`)) deps.uploadRecordFrame?.(look.archive, rec, 0);
    const sz = mobileBillboardSize(look.tex, rec), k = NPC_H / Math.max(0.01, sz.h);
    batches[who] = renderer.createBillboardBatch(look.archive, `${rec}#0`, { w: sz.w * k, h: NPC_H }, [[0, 0, 0]]);
    if (batches[who]) batches[who].origin = [0, 0, 0];
    return batches[who];
  }
  /** @type {Record<string, any> | null} */
  let gpu = null;
  function ensureGpu() {
    if (gpu || !renderer?.createMesh) return;
    addPropTextures();
    gpu = Object.fromEntries(Object.entries(lastWatchModels()).map(([k, m]) => [k, renderer.createMesh(m)]));
  }

  /** What stands this frame: billboards and meshes at world places, and the boxes a press finds. */
  let shown = /** @type {{ npcs: { who: 'courier'|'survivor', at: number[] }[], meshes: { name: string, mat: any }[], boxes: any[] } | null} */ (null);
  let survivorAt = /** @type {number[] | null} */ (null);
  const box = (/** @type {string} */ key, /** @type {number[]} */ p, /** @type {number} */ r, /** @type {number} */ h) => ({
    key, aabb: { min: [p[0] - r, p[1], p[2] - r], max: [p[0] + r, p[1] + h, p[2] + r] }, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE + 1, noSurface: false,
  });

  function frame() {
    shown = null;
    if (!questSwitchOn(SWITCH) || deps.mode?.() !== 'exterior') return;
    const tr = deps.pixelTranslation?.(site.px, site.py);
    if (!tr) return;
    const ox = tr[0] + site.x, oz = tr[2] + site.z, oy = deps.heightAt?.(ox, oz);
    if (!Number.isFinite(oy)) return;
    const origin = [ox, oy, oz];
    probe.origin = origin;
    const me = deps.feet?.() ?? deps.cam?.() ?? null;
    if (!me || Math.hypot(me[0] - ox, me[2] - oz) > SEEN_M) return;
    const now = performance.now();
    const done = way(), st = stageNow();
    stageChanged(st);
    const courier = spotAt(origin, done || st === 'back' || st === 'road' ? 'camp' : 'courier');
    if (!done && !st && Math.hypot(me[0] - courier[0], me[2] - courier[2]) < START_M) start();
    zones.frame(me);
    volleyFrame(now, origin, me);
    if (st === 'road' && following) {
      if (!survivorAt) survivorAt = spotAt(origin, 'survivor');
      const dx = me[0] - survivorAt[0], dz = me[2] - survivorAt[2], d = Math.hypot(dx, dz);
      if (d > FOLLOW_M) { const k = (d - FOLLOW_M) / d; survivorAt = [survivorAt[0] + dx * k, me[1], survivorAt[2] + dz * k]; }
      const camp = spotAt(origin, 'camp');
      if (Math.hypot(survivorAt[0] - camp[0], survivorAt[2] - camp[2]) <= WATCH_SPOTS.camp.r) { following = false; setWay('cover'); noteAct(WATCH_ACTS.cover); deps.say?.(t('watch.covered', 'You get the survivor to the post. The courier wraps her in his cloak.')); }
    } else if (st !== 'road') survivorAt = null;

    ensureGpu();
    /** @type {{ who: 'courier'|'survivor', at: number[] }[]} */
    const npcs = [{ who: 'courier', at: courier }];
    const meshes = [], boxes = [box(KEY.courier, courier, 0.5, NPC_H)];
    const bell = spotAt(origin, 'bell');
    meshes.push({ name: 'bell', mat: trs(bell[0], bell[1], bell[2], 0, 40, 0) });
    if (!done) boxes.push(box(KEY.bell, bell, 0.9, 2.6));
    if (done === 'cover') npcs.push({ who: 'survivor', at: spotAt(origin, 'camp').map((v, i) => (i === 0 ? v + 1.4 : v)) });
    if (done === 'judge') { const l = spotAt(origin, 'bell'); meshes.push({ name: 'lantern', mat: trs(l[0] + 1.6, l[1], l[2], 0, 0, 0) }); }
    if (done === 'brace') { const c = spotAt(origin, 'camp'); meshes.push({ name: 'cart', mat: trs(c[0] - 2.2, c[1], c[2] + 1.5, 0, 70, 0) }); }
    if (!done) {
      const cart = spotAt(origin, 'cart'), broken = cartBroken || st === 'road' || st === 'back';
      meshes.push({ name: 'cart', mat: trs(cart[0], cart[1] + (broken ? 0.1 : 0), cart[2], 0, 120, broken ? 16 : 0) });
      if (st === 'road') boxes.push(box(KEY.cart, cart, 1.1, 1.3));
      const crate = spotAt(origin, 'crate');
      meshes.push({ name: 'crate', mat: trs(crate[0], crate[1], crate[2], 0, 15, 0) });
      if (st === 'road') boxes.push(box(KEY.crate, crate, 0.9, 1.2));
      if (st === 'road') { const p = survivorAt ?? spotAt(origin, 'survivor'); npcs.push({ who: 'survivor', at: p }); boxes.push(box(KEY.survivor, p, 0.5, NPC_H)); }
    }
    shown = { npcs, meshes, boxes };
  }

  /** A Cart Brace from the pack (professions/expeditionItems.js), used up on the cart: true when one was there. */
  function takeBrace() {
    const items = deps.items?.() ?? [], i = items.findIndex(isCartBrace);
    if (i < 0) return false;
    items.splice(i, 1);
    braceHeld = true;
    return true;
  }
  function take() {
    // The courier's lantern for the roads (items/hoodedLantern.js), unless one is already carried.
    const items = deps.items?.();
    if (items && !items.some(isHoodedLantern)) { addItem(items, mintHoodedLantern()); deps.saved?.(); deps.say?.(t('watch.lantern', 'The courier presses his hooded lantern into your hands. "You will need it more than I will."')); }
    noteAct(WATCH_ACTS.back);
    store.set(doneKey(), watchWayOf(store.get(wayKey())) ?? 'judge');
  }

  function activate(/** @type {string} */ key, mode = 'grab') {
    if (!shown || !shown.boxes.some((b) => b.key === key)) return false;
    const st = stageNow();
    if (mode === 'steal') { deps.say?.(t('watch.steal', 'There is nothing here worth taking.')); return true; }
    if (key === KEY.courier) {
      if (mode === 'info') { deps.say?.(t('watch.courierInfo', 'A courier from Cromwark, bandaged and pale. He keeps watching the ground.')); return true; }
      if (st === 'courier') { noteAct(WATCH_ACTS.courier); return true; }
      if (st === 'bell') deps.say?.(t('watch.courierBell', '"The bell is down the road. Ring it, and watch the ground."'));
      else if (st === 'road') deps.say?.(t('watch.courierRoad', '"Get her out of the ditch, brace the cart, or deal with the Judge. Any of it."'));
      else if (st === 'back') take();
      else deps.say?.(t('watch.courierAfter', '"The shell is still up there. I keep waiting for it to fall."'));
      return true;
    }
    if (key === KEY.bell) {
      if (mode === 'info') deps.say?.(t('watch.bellInfo', 'A road bell on a wooden frame. Ringing it warns the post.'));
      else ring(performance.now());
      return true;
    }
    if (key === KEY.crate) {
      if (mode === 'info') deps.say?.(t('watch.crateInfo', 'A supply crate. Planks and rope are lashed to its side.'));
      else if (braceHeld) deps.say?.(t('watch.braceHeld', 'You already have a brace.'));
      else { braceHeld = true; deps.say?.(t('watch.braceTaken', 'You pull a plank and a length of rope from the crate. That will brace the cart.')); }
      return true;
    }
    if (key === KEY.cart) {
      if (mode === 'info') deps.say?.(t('watch.cartInfo', 'The supply cart. A wheel is smashed and it lies on its side.'));
      else if (!braceHeld && !takeBrace()) deps.say?.(t('watch.cartNeed', 'The axle is cracked. You need something to brace it with. The supply crate has planks.'));
      else { braceHeld = false; setWay('brace'); noteAct(WATCH_ACTS.brace); deps.say?.(t('watch.braced', 'You lash the plank under the axle. The cart can be pulled clear now.')); }
      return true;
    }
    if (key === KEY.survivor) {
      if (mode === 'info') deps.say?.(t('watch.survivorInfo', 'A garrison archer, hurt and half buried in the ditch.'));
      else if (!following) { following = true; deps.say?.(t('watch.follow', 'You help her up. She leans on you. Get her back to the post.')); }
      return true;
    }
    return false;
  }

  // A probe's view of the pieces (tools/lastWatchShots.mjs): only on ?shot pages.
  const probe = /** @type {{ origin: number[] | null }} */ ({ origin: null });
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('shot')) {
    globalThis.__lastWatch = { spot: (/** @type {any} */ name) => (probe.origin ? spotAt(probe.origin, name) : null), stage: () => stageNow(), way: () => way(), ring: () => ring(performance.now()),
      press: (/** @type {keyof typeof KEY} */ name) => activate(KEY[name]), qs: () => { const q = running(); return q ? JSON.stringify(q.qs) : null; } };
  }
  const KEYS = /** @type {string[]} */ (Object.values(KEY));
  const ours = (/** @type {string} */ key) => KEYS.includes(key);
  return {
    frame,
    batches() {
      if (!shown) return [];
      const out = [];
      for (const n of shown.npcs) {
        const b = batchOf(n.who);
        if (!b) continue;
        b.origin[0] = n.at[0]; b.origin[1] = n.at[1]; b.origin[2] = n.at[2];
        out.push(b);
      }
      return out;
    },
    draw(r = renderer) {
      if (!shown || !gpu || !r?.drawMesh) return 0;
      for (const m of shown.meshes) if (gpu[m.name]) r.drawMesh(gpu[m.name], m.mat, null);
      return shown.meshes.length;
    },
    targets: () => (shown ? shown.boxes : []),
    hoverName(/** @type {string} */ key) {
      if (!shown || !ours(key) || !shown.boxes.some((b) => b.key === key)) return null;
      if (key === KEY.courier) return { title: t('watch.courierName', 'Wounded courier'), subs: [t('watch.courierSub', 'Back from Cromwark')] };
      if (key === KEY.bell) return { title: t('watch.bellName', 'Road bell') };
      if (key === KEY.cart) return { title: t('watch.cartName', 'Broken supply cart') };
      if (key === KEY.crate) return { title: t('watch.crateName', 'Supply crate') };
      return { title: t('watch.survivorName', 'Hurt archer'), subs: [following ? t('watch.survivorWith', 'Leaning on you') : t('watch.survivorSub', 'In the ditch')] };
    },
    activate,
    ours,
  };
}
