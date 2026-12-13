// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, the forts' people in the open world (FortSoldiers.cs LinkSoldiers,
// FortLeaders.cs LinkLeader, FortArchers.cs LinkArchers, FortKennels, FortPrisoners, FortCages, FortCityTies, and the
// crews of FortBallistas). A world addon (exteriorSim): a fort the pixel build raised (fortPixel.js fortRecords) gets its
// people while a player stands within FORT_NEAR of it, and loses them past FORT_FAR.
//
// - A town fort: half its townsfolk are soldiers of the region (fortPeopleLaw soldierSlots), its guard posts soldiers,
//   its wall walks and keep roof archers (some walking their stretch), its ballista towers a crew, a fort near a city a
//   patrol of two on a ring round it, and its keep cage maybe a captive outlaw. All of them calm until one of them is
//   struck: then the ones within ALERT_RADIUS turn on the player.
// - A raider fort: the plan's inhabitants (the mod's Populate), its lord (a champion, fortPeopleLaw leaderLevel and
//   leaderTrait) in the plan slot it takes, brigand archers on the walls, crews on the ballista towers, hounds on a stake
//   in the courtyard, captives in the cages. Its lord's death clears the fort: on the next visit the band is gone
//   (FortLeaders.Disband) until REGARRISON_DAYS later; his corpse carries his head (fortHeads.js) and his spoils.
// - Every fort's state (the lord's death day, the fallen, opened cages, loose hounds) is saved under
//   `fortsofdaggerfall.people`, and shared in a room: one player streams a fort's people (its garrison site,
//   `px,py:fort.g`) and the others draw puppets; the facts ride a claimed site `px,py:fort.<day>.<cages>.<hounds>` that
//   every player merges (fortPeopleLaw mergeFacts).
// Hooks left for later phases: `onFortSession` (the traps and quests phases add their own people), `fortState(mapId)`.
import { registerModSaveData } from '../../../saves/modSaveData.js';
import { MOBILE_TYPES } from '../../../characters/mobileTypes.js';
import { createRandomWeapon, createRandomArmor, createRandomPotion } from '../../../items/loot.js';
import { goldStack } from '../../../items/inventory.js';
import { HOUND, BODIUS, archerFor, fortRng, fortMix } from './fortKinds.js';
import {
  holdersOf, soldierKindOf, soldierSlots, leaderSlot, posOf, fortLord, leaderLevel, leaderTrait, leaderSpoils, archerPosts,
  ballistaTowers, crewType, hasKennel, prisonerRoll, townCageRoll, newFortState, fortClear, ageFortState, mergeFacts, factsOf,
  factSite, parseFactSite, garrisonSite, ALERT_RADIUS, HOUND_LEASH, PATROL_SIZE, CITY_EDGE_MIN, PATROL_RING, WARLORD_LEVEL_UP,
} from './fortPeopleLaw.js';
import { makeHead } from './fortHeads.js';
import { RAY_DISTANCE } from '../../../player/activate.js';

export const FORT_NEAR = 170, FORT_FAR = 240;
export const FORT_PEOPLE_SAVE = 'fortsofdaggerfall.people';
const TICK = 0.25, FACT_TICK = 2;

/** @type {{ forts: Record<string, any> }} */
let book = { forts: {} };
registerModSaveData(FORT_PEOPLE_SAVE, {
  newSaveData: () => ({ forts: {} }),
  getSaveData: () => JSON.parse(JSON.stringify(book)),
  restoreSaveData: (r) => {
    book = { forts: {} };
    for (const [k, s] of Object.entries(r?.forts ?? {}).slice(0, 512)) {
      if (!/^\d{1,10}$/.test(k) || !s || typeof s !== 'object') continue;
      book.forts[k] = {
        ...newFortState(), slainDay: Number.isSafeInteger(s.slainDay) ? s.slainDay : 0,
        fallen: Object.fromEntries(Object.entries(s.fallen ?? {}).filter(([, d]) => Number.isSafeInteger(d)).slice(0, 128)),
        cages: Array.isArray(s.cages) ? s.cages.filter((c) => typeof c === 'string').slice(0, 16) : [],
        houndsLoose: s.houndsLoose === true, freed: Array.isArray(s.freed) ? s.freed.filter((c) => typeof c === 'string').slice(0, 32) : [],
      };
    }
  },
});
/** A fort's remembered state, aged to today (the later phases read it). */
export const fortState = (/** @type {number} */ mapId, /** @type {number} */ today) => ageFortState(book.forts[mapId >>> 0], today);

const DOWN = [0, -1, 0];
const dist2 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/**
 * The fort's roster: every person it fields, in a fixed order (the slot is the index), fort-frame positions.
 * @param {any} rec a fortPixel record @param {(o: number[], max: number) => number[] | null} standAt a standing point
 *   under a fort-frame point (null: none within max metres down) @param {number} today
 */
export function fortRoster(rec, standAt, today) {
  const L = rec.level, plan = L.Plan, site = rec.site, locId = L.LocationId >>> 0;
  const holders = holdersOf(plan), state = ageFortState(book.forts[site.mapId >>> 0], today);
  /** @type {any[]} */
  const out = [];
  const add = (/** @type {any} */ p) => { out.push({ slot: out.length, yaw: 0, leash: 30, stop: 0.6, ...p }); };
  const cages = L.hooks.doors.filter((/** @type {any} */ h) => (h?.kind === 'cage' || h?.kind === 'gibbet') && h.places?.length);
  // The wall walk (FortArchers.cs ArcherPosts): the top of every full-height curtain cell with standing room.
  const walk = [];
  if (plan.Cells) {
    for (let z = 0; z < plan.Depth; z++) for (let x = 0; x < plan.Width; x++) {
      const k = plan.Cells[z * plan.Width + x];
      if (k !== 10 && k !== 12) continue;
      const p = standAt(L.cell(x + 0.5, 9, z + 0.5), 4.5);
      if (p && p[1] >= 5.3 && p[1] <= 6.9) walk.push(p);
    }
  }
  const keep = (plan.Buildings ?? []).find((/** @type {any} */ b) => b.Kind === 38);
  const roof = [];
  if (keep && L.NobleRoute && plan.KeepStyle !== 'RoundDonjon') {
    const inset = 0.9 / L.S, top = L.KeepTop[1];
    for (const [gx, gz] of [[keep.X + inset, keep.Z + inset], [keep.X + keep.Width - inset, keep.Z + inset], [keep.X + inset, keep.Z + keep.Depth - inset], [keep.X + keep.Width - inset, keep.Z + keep.Depth - inset]]) {
      const p = standAt(L.cell(gx, top + 0.25, gz), 0.7);
      if (p && Math.abs(p[1] - top) < 0.45 && dist2(p, L.KeepTop) >= 1.6) roof.push(p);
    }
  }
  const towerTops = ballistaTowers(plan, holders, (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => L.cell(x, y, z))
    .map((/** @type {any} */ t) => standAt(L.cell(t.X + t.Width / 2 - 0.6 / L.S, 14, t.Z + t.Depth / 2), 12)).filter((/** @type {any} */ p) => p && p[1] > 3);

  if (plan.Town) {
    const soldier = soldierKindOf(plan, site.region, false);
    const slots = new Set(soldierSlots(plan));
    for (const s of L.hooks.spots) {
      if (s.kind === 'person' && slots.has(s.index)) add({ role: 'soldier', type: soldier, at: s.at, yaw: s.yaw ?? 0, passive: true, wander: 4 });
      else if (s.kind === 'guard') add({ role: 'soldier', type: soldier, at: s.at, yaw: s.yaw ?? 0, passive: true, leash: 20 });
    }
    const archer = archerFor(soldier);
    if (archer) for (const post of archerPosts(walk, roof, locId)) add({ role: 'archer', type: archer, at: post.at, yaw: post.yaw, walk: post.walk, passive: true, leash: 45, stop: 0.4 });
    towerTops.forEach((/** @type {number[]} */ top, /** @type {number} */ i) => add({ role: 'crew', type: soldier, at: top, gun: i, passive: true, leash: 8, stop: 0.4 }));
    const caged = townCageRoll(locId, plan, cages);
    if (caged) add({ role: 'outlaw', type: caged.kind, at: caged.place, cage: caged.cage, passive: true, leash: 1, stop: 0.3 });
    if ((site.cityGapM ?? Infinity) < CITY_EDGE_MIN) {
      for (let i = 0; i < PATROL_SIZE; i++) add({ role: 'patrol', type: soldier, at: L.Courtyard, ring: { r: PATROL_RING, phase: i * 0.12 }, passive: true, leash: 30, stop: 1 });
    }
    return { out, holders, state, cages, lord: null, guns: gunsOf(towerTops) };
  }

  const clear = fortClear(state, today);
  // FortLevel.cs:865: the plan's SurfaceType stands in for the site's dungeon type before FortLeaders looks for a lord
  const lordSlot = leaderSlot(plan, plan.SurfaceType || rec.site.dungeon, (p) => {
    if (!keep) return false;
    const c = L.cell(keep.X + keep.Width / 2, 0, keep.Z + keep.Depth / 2);
    return Math.abs(p[0] - c[0]) < (keep.Width * L.S) / 2 && Math.abs(p[2] - c[2]) < (keep.Depth * L.S) / 2;
  });
  const lord = lordSlot >= 0 ? fortLord(locId, plan) : null;
  (plan.Enemies ?? []).forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    if (clear) return;   // FortLeaders.Disband: the band scattered with its lord
    if (lord && i === lordSlot) {
      const at = lord.orcs && L.OrcThronePost && Number.isFinite(L.OrcThronePost[0]) ? L.OrcThronePost : posOf(e.Position);
      add({ role: 'lord', type: lord.look.id, at, yaw: lord.orcs ? (L.OrcThroneYaw ?? 0) : 0, leash: 40, lord });
      return;
    }
    const type = MOBILE_TYPES[e.Type];
    if (Number.isInteger(type)) add({ role: 'raider', type, at: posOf(e.Position), leash: 30, stop: 0.6 });
  });
  if (plan.Special === 'Bodius' && !clear) add({ role: 'warlord', type: BODIUS, at: L.KeepTop, leash: 40 });
  if (!clear && holders === 'brigands') for (const post of archerPosts(walk, roof, locId)) add({ role: 'archer', type: MOBILE_TYPES.Archer, at: post.at, yaw: post.yaw, walk: post.walk, leash: 45, stop: 0.4 });
  if (!clear) towerTops.forEach((/** @type {number[]} */ top, /** @type {number} */ i) => add({ role: 'crew', type: MOBILE_TYPES[crewType(holders)], at: top, gun: i, leash: 8, stop: 0.4 }));
  if (hasKennel(locId, plan)) {
    const stake = [L.Courtyard[0] + 2.5, L.Courtyard[1], L.Courtyard[2] + 1.5];
    const n = 2 + (fortMix('hounds', locId) % 2);
    for (let i = 0; i < n; i++) add({ role: 'hound', type: HOUND, at: [stake[0] + i * 0.8, stake[1], stake[2]], stake, leash: HOUND_LEASH, stop: 0.5 });
  }
  for (const p of prisonerRoll(locId, plan, cages)) add({ role: 'prisoner', type: p.kind, at: p.place, cage: p.cage, passive: true, leash: 1, stop: 0.3 });
  return { out, holders, state, cages, lord, guns: clear ? [] : gunsOf(towerTops) };
}
/** A ballista per tower top, facing out of the fort (the plan is centred). */
const gunsOf = (/** @type {number[][]} */ tops) => tops.map((at) => ({ at, yaw: (Math.atan2(at[0], at[2]) * 180) / Math.PI }));

/**
 * @param {{
 *   on: () => boolean, ready: () => boolean, feet: () => number[], records: () => any[],
 *   translation: (px: number, py: number) => number[], ray: (o: number[], d: number[], max: number) => { dist: number } | null,
 *   ground: (x: number, z: number) => number,
 *   foes: { list: () => any[], spawn: (type: number, feet: number[], o: any) => Promise<any>, remove: (f: any) => void, drop: (site: string) => void, reclaim: (site: string) => void },
 *   encounter: () => number, day: () => number, say: (text: string) => void,
 *   peerSites?: () => Iterable<string>, peerHeldAgo?: (site: string) => number, forgetPeer?: (site: string) => void,
 *   sprang?: (site: string) => void, unsprang?: (site: string) => void, saved?: () => void,
 *   ballistas?: { open: (id: string, guns: Array<{ at: number[], yaw: number }>, origin: () => number[]) => any },
 * }} d
 */
export function createFortPeople(d) {
  /** @type {Map<number, any>} mapId -> the fort's live session */
  const sessions = new Map();
  let acc = 0, factAcc = 0, serial = 0;

  const worldOf = (/** @type {any} */ s, /** @type {number[]} */ p) => {
    const t = d.translation(s.rec.site.px, s.rec.site.py), o = s.rec.origin;
    return [t[0] + o[0] + p[0], t[1] + o[1] + p[1], t[2] + o[2] + p[2]];
  };
  /** A standing point under a fort-frame point (fort frame), or null. */
  const standIn = (/** @type {any} */ rec) => (/** @type {number[]} */ p, /** @type {number} */ max) => {
    const t = d.translation(rec.site.px, rec.site.py), o = rec.origin;
    const w = [t[0] + o[0] + p[0], t[1] + o[1] + p[1], t[2] + o[2] + p[2]];
    const hit = d.ray(w, DOWN, max);
    return hit ? [p[0], p[1] - hit.dist, p[2]] : null;
  };
  const stateOf = (/** @type {number} */ mapId) => (book.forts[mapId >>> 0] = ageFortState(book.forts[mapId >>> 0], d.day()));

  function open(/** @type {any} */ rec) {
    const today = d.day();
    const r = fortRoster(rec, standIn(rec), today);
    const s = { rec, id: rec.site.mapId >>> 0, site: garrisonSite(rec.site.px, rec.site.py), roster: r.out, lord: r.lord, holders: r.holders,
      cageIds: r.cages.map((/** @type {any} */ c) => c.id), alarmed: false, pending: false, retry: 0, factSite: '', token: serial, guns: /** @type {any} */ (null) };
    s.guns = d.ballistas?.open(String(s.id), r.guns, () => worldOf(s, [0, 0, 0])) ?? null;
    sessions.set(s.id, s);
    return s;
  }
  function close(/** @type {any} */ s) {
    s.guns?.dispose();
    d.foes.drop(s.site);
    d.unsprang?.(s.site);
    sessions.delete(s.id);
  }
  const mine = (/** @type {any} */ s) => d.foes.list().filter((f) => f.site === s.site && !f.puppet);

  function spawn(/** @type {any} */ s, /** @type {number} */ now) {
    if (s.pending || now < s.retry) return;
    const list = d.foes.list().filter((f) => f.site === s.site);
    if (list.some((f) => f.puppet && !f.dead)) return;   // a peer streams this fort
    const state = stateOf(s.id);
    const todo = s.roster.filter((/** @type {any} */ e) => state.fallen[e.slot] == null && !list.some((f) => f.reachSlot === e.slot)
      && !(e.role === 'prisoner' && state.freed.includes(`${e.cage}:${e.slot}`)));
    if (!todo.length) return;
    if (!list.some((f) => !f.puppet && !f.dead) && [...(d.peerSites?.() ?? [])].includes(s.site)) {
      if ((d.peerHeldAgo?.(s.site) ?? Infinity) < 10000) return;
      d.forgetPeer?.(s.site);
    }
    s.pending = true; s.retry = now + 5;
    if (!list.some((f) => !f.puppet && !f.dead)) { d.foes.reclaim(s.site); d.sprang?.(s.site); }
    const token = serial, enc = d.encounter();
    Promise.allSettled(todo.map(async (/** @type {any} */ e) => {
      const w = worldOf(s, e.at);
      const hit = d.ray([w[0], w[1] + 1.2, w[2]], DOWN, 3);
      const feet = hit ? [w[0], w[1] + 1.2 - hit.dist, w[2]] : w;
      const o = { site: s.site, reachSlot: e.slot, yaw: (e.yaw ?? 0) * Math.PI / 180, transient: true, eliteFoe: false, champion: null };
      if (e.role === 'lord') Object.assign(o, { level: leaderLevel(enc, e.lord.orcs), champion: leaderTrait(s.id, e.lord.orcs) });
      if (e.role === 'warlord') Object.assign(o, { level: Math.max(16, Math.round(enc) + WARLORD_LEVEL_UP), champion: 1 });
      const f = await d.foes.spawn(e.type, feet, o);
      if (!f) return;
      if (token !== serial || sessions.get(s.id) !== s) { d.foes.remove(f); return; }
      dress(s, e, f, o.level ?? enc);
    })).finally(() => { s.pending = false; });
  }

  /** What a spawned person does: his post, his calm, his loot. */
  function dress(/** @type {any} */ s, /** @type {any} */ e, /** @type {any} */ f, /** @type {number} */ level) {
    f.reachSlot = e.slot; f.fortRole = e.role; f.fortId = s.id;
    if (e.passive) { f.ai.isHostile = false; f.fortCalm = true; }
    if (e.role === 'crew') s.guns?.crew(e.gun, f);
    const home = () => worldOf(s, e.at);
    if (e.ring) {
      const pts = Array.from({ length: 8 }, (_, i) => () => {
        const c = home(), a = (i / 8 + e.ring.phase) * Math.PI * 2, x = c[0] + Math.sin(a) * e.ring.r, z = c[2] + Math.cos(a) * e.ring.r, y = d.ground(x, z);
        return [x, Number.isFinite(y) ? y : c[1], z];
      });
      f.fortWalk = { pts, i: 0, ring: true };
    } else if (e.walk) f.fortWalk = { pts: e.walk.map((/** @type {number[]} */ p) => () => worldOf(s, p)), i: e.slot % 2 };
    else if (e.wander) f.fortWalk = { pts: [home], i: 0, wander: e.wander, next: 0, at: home() };
    const target = () => {
      const w = f.fortWalk;
      if (!w) return home();
      if (w.wander) return w.at;
      const p = w.pts[w.i];
      return typeof p === 'function' ? p() : p;
    };
    if (e.role !== 'hound' || !stateOf(s.id).houndsLoose) f.ai.follow = { feet: target, stop: e.stop, leash: e.leash };
    if (e.role === 'lord') {
      f.entity.raidLeader = { name: e.lord.title };
      const rng = fortRng(fortMix('spoils', s.id) ^ (Date.now() & 0xffff));
      const sp = leaderSpoils(level, rng);
      const items = (f.entity.items ??= []);
      items.push(goldStack(sp.gold));
      if (sp.weaponOrArmour === 'weapon') items.push(createRandomWeapon(level, rng));
      if (sp.weaponOrArmour === 'armour') items.push(createRandomArmor(level, rng));
      if (sp.potion) items.push(createRandomPotion(rng));
      items.push(makeHead(e.lord.name, e.lord.orcs, s.id));
    }
  }

  function walkOn(/** @type {any} */ f, /** @type {number} */ now) {
    const w = f.fortWalk;
    if (!w || f.ai.target || f.dead) return;
    if (w.wander) {
      if (now < w.next) return;
      const c = w.pts[0](), a = Math.random() * Math.PI * 2, r = Math.random() * w.wander;
      w.at = [c[0] + Math.sin(a) * r, c[1], c[2] + Math.cos(a) * r]; w.next = now + 8 + Math.random() * 10;
      return;
    }
    const p = w.pts[w.i], at = typeof p === 'function' ? p() : p;
    if (dist2(at, f.ai.feet) >= 1.2) return;
    if (w.free) { freed(f); return; }
    w.i = (w.i + 1) % w.pts.length;
  }
  /** A freed captive at the cage's way out: thanks the player and goes home (FortPrisoners.cs, "my own way home"). */
  function freed(/** @type {any} */ f) {
    const s = sessions.get(f.fortId), e = s?.roster[f.reachSlot];
    if (!s || !e) return;
    const st = stateOf(s.id), key = `${e.cage}:${e.slot}`;
    if (!st.freed.includes(key)) st.freed.push(key);
    d.say('"Thank you, stranger. I will find my own way home."');
    d.foes.remove(f); d.saved?.();
  }

  /** The garrison keeps its calm until one of its own is struck (DFU's area hostility is undone for the others). */
  function calm(/** @type {any} */ s, /** @type {any[]} */ own) {
    const hurt = own.find((f) => f.fortCalm && !f.dead && (f.entity?.health ?? 0) < (f.entity?.maxHealth ?? 0));
    if (hurt && !s.alarmed) {
      s.alarmed = true;
      for (const f of own) if (!f.dead && dist2(f.ai.feet, hurt.ai.feet) <= ALERT_RADIUS && f.fortRole !== 'prisoner' && f.fortRole !== 'outlaw') {
        f.fortCalm = false; f.ai.isHostile = true; f.ai.makeHostileToPlayer?.(undefined, d.feet());
      }
    }
    for (const f of own) if (f.fortCalm && f.ai.isHostile && !((f.entity?.health ?? 0) < (f.entity?.maxHealth ?? 0))) {
      f.ai.isHostile = false; f.ai.target = null; f.ai.lastKnownTargetPos = null; f.ai.predictedTargetPos = null;
    }
  }

  function deaths(/** @type {any} */ s, /** @type {any[]} */ own) {
    const state = stateOf(s.id), today = d.day();
    let changed = false;
    for (const f of own) {
      if (!(f.dead || (f.entity?.health ?? 1) <= 0) || f.fortCounted) continue;
      f.fortCounted = true; changed = true;
      if (f.fortRole === 'lord' || f.fortRole === 'warlord') {
        state.slainDay = Math.max(1, today);
        const e = s.roster[f.reachSlot];
        if (e?.lord) d.say(`${e.lord.title.split(',')[0]} is dead. ${s.rec.site.name} is clear: the ${e.lord.orcs ? 'orcs' : 'brigands'} lose heart.`);
      } else state.fallen[f.reachSlot] = today;
    }
    if (changed) d.saved?.();
  }

  /** The facts players share: mine out as a claimed site, theirs merged in. */
  function facts(/** @type {any} */ s) {
    const today = d.day();
    for (const site of d.peerSites?.() ?? []) {
      const p = parseFactSite(site);
      if (!p || p.px !== s.rec.site.px || p.py !== s.rec.site.py) continue;
      book.forts[s.id] = mergeFacts(book.forts[s.id], p, s.cageIds, today);
    }
    const f = factsOf(stateOf(s.id), s.cageIds);
    const next = f.slainDay || f.cageBits || f.hounds ? factSite(s.rec.site.px, s.rec.site.py, f) : '';
    if (next !== s.factSite) { if (s.factSite) d.unsprang?.(s.factSite); if (next) d.sprang?.(next); s.factSite = next; }
  }

  return {
    exteriorSim(/** @type {number} */ now, /** @type {number} */ dt) {
      if (!d.on()) { if (sessions.size) for (const s of [...sessions.values()]) close(s); return; }
      if (!d.ready()) return;
      for (const s of sessions.values()) s.guns?.tick(dt);   // the ballistas turn every frame
      acc += dt; factAcc += dt;
      if (acc < TICK) return;
      acc = 0;
      const feet = d.feet(), t = now / 1000;
      for (const rec of d.records()) {
        const id = rec.site.mapId >>> 0, c = [0, 0, 0], tr = d.translation(rec.site.px, rec.site.py);
        for (let k = 0; k < 3; k++) c[k] = tr[k] + rec.origin[k];
        const far = dist2(c, feet);
        let s = sessions.get(id);
        if (s && (s.rec !== rec || far > FORT_FAR)) { close(s); s = undefined; }
        if (!s && far <= FORT_NEAR) s = open(rec);
        if (!s) continue;
        spawn(s, t);
        const own = mine(s);
        calm(s, own);
        deaths(s, own);
        for (const f of own) walkOn(f, t);
        if (factAcc >= FACT_TICK) facts(s);
      }
      if (factAcc >= FACT_TICK) factAcc = 0;
    },
    exteriorDraw(/** @type {any} */ renderer) { for (const s of sessions.values()) s.guns?.draw(renderer); },
    /** The open forts (the probes and the later phases read them). */
    sessions: () => [...sessions.values()],
    /** Opens a fort's cage for good (the lever; shared as a fact): its captives walk out and go home. */
    openCage(/** @type {number} */ mapId, /** @type {string} */ cage) {
      const st = stateOf(mapId);
      if (!st.cages.includes(cage)) { st.cages.push(cage); d.saved?.(); }
      const s = sessions.get(mapId >>> 0), door = s?.rec.hooks.doors.find((/** @type {any} */ h) => h.id === cage);
      if (!s || !door) return;
      const out = door.exit?.[1] ?? door.exit?.[0] ?? s.rec.level.Courtyard;
      for (const f of mine(s)) if (f.fortRole === 'prisoner' && s.roster[f.reachSlot]?.cage === cage) {
        f.fortWalk = { pts: [() => worldOf(s, out)], i: 0, free: true };
        f.ai.follow = { feet: () => worldOf(s, out), stop: 0.5, leash: 60 };
      }
    },
    /** The levers of the raider forts' cages with someone in them (the activation pick). */
    targets() {
      const out = [];
      for (const s of sessions.values()) {
        if (s.rec.plan.Town) continue;
        const st = stateOf(s.id);
        for (const id of new Set(s.roster.filter((/** @type {any} */ e) => e.role === 'prisoner').map((/** @type {any} */ e) => e.cage))) {
          const door = s.rec.hooks.doors.find((/** @type {any} */ h) => h.id === id);
          if (!door?.lever || st.cages.includes(id)) continue;
          const c = worldOf(s, door.lever.pos);
          out.push({ key: `fortcage:${s.id}:${id}`, aabb: { min: [c[0] - 0.25, c[1] - 0.3, c[2] - 0.25], max: [c[0] + 0.25, c[1] + 0.3, c[2] + 0.25] }, distance: RAY_DISTANCE, reach: 2.5, noSurface: true });
        }
      }
      return out;
    },
    activate(/** @type {any} */ key) {
      const m = /^fortcage:(\d+):(.+)$/.exec(String(key));
      if (!m) return false;
      this.openCage(+m[1], m[2]);
      d.say('The cage door swings open.');
      return true;
    },
    hoverName: (/** @type {any} */ key) => (String(key).startsWith('fortcage:') ? { title: 'Cage lever' } : null),
    /** Lets the hounds off their stake (shared as a fact). */
    loose(/** @type {number} */ mapId) {
      stateOf(mapId).houndsLoose = true; d.saved?.();
      const s = sessions.get(mapId >>> 0);
      if (s) for (const f of mine(s)) if (f.fortRole === 'hound') { f.ai.follow = null; f.ai.makeHostileToPlayer?.(undefined, d.feet()); }
    },
    reset() { serial++; for (const s of [...sessions.values()]) close(s); },
    dispose() { serial++; for (const s of [...sessions.values()]) close(s); },
  };
}
