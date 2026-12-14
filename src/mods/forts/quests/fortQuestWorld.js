// BUNNYFALL: Forts of Daggerfall phase 4, the world's side of the fort quests: the FortQuestHost (fortQuestBus.js) the
// actions ask, built over phase 3's garrison (fortGarrison.js) by fortWorld.js, so world.js keeps its one call. It places
// the people the quests talk to (Duke Vocco, Lady Karis, Bodius's terms, a town fort's noble, quest figures and captives),
// the quests' foes and allies, keeps a garrison calm during a parley or truce, and shares conquered forts with the room.
// Every quest-made actor is transient: never saved with the fort, placed again on each visit.

import { fortState, FORT_NEAR } from '../people/fortGarrison.js';
import { VOCCO_NOBLE, LADY_KARIS, KARIS_ORC, BODIUS, OUTLAWS, FEMALE_PRISONERS, MALE_PRISONERS, NOBLE, fortKind, soldierForRegion, bandKind, nobleFor, marshalFor, HAMMERFELL_REGIONS } from '../people/fortKinds.js';
import { WARDEN_IDLE_RECORD } from '../people/bountyWarden.js';
import { RAY_DISTANCE } from '../../../player/activate.js';
import { discoverLocation } from '../../../maps/discovery.js';
import { fortHost, setFortQuestHost, tryClick, nobleKey, noteNobleClick, liveOf } from './fortQuestBus.js';
import { fortFacts, fortFactsOfKey, servedForts, holdSite, parseHoldSite, mergeHold, MQ_ROWS, ALLY_BAND, EXTRA_DEFENDERS, mapPixelId, textRows } from './fortQuestLaw.js';
import { allHolds, setHold, refillAsked, refillDone, holderOf } from './fortQuestSave.js';
import { fortQuestsOn, beginMainQuest, refreshPoolRows, voccoOffer } from './fortQuestOffers.js';
import { bodiusClicked } from './fortMainQuestActions.js';
import { notedQuestMachine } from '../../../quests/staffQuest.js';
import { staticNpcData, NPC_CONTEXT } from '../../../characters/staticNpc.js';
import { mintQuestFoeWave } from '../../../systems/quest/questFoeHost.js';

const TICK = 0.5;
const VOCCO_KEY = MQ_ROWS.FodMqVocco, KARIS_KEY = MQ_ROWS.FodMqKaris;
const flat = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const alive = (/** @type {any} */ f) => !!f && !f.dead && (f.entity?.health ?? 1) > 0;
/** The map pixel of the town the player is outdoors in (DFU's CurrentMapID & 0xfffff), or -1. The DFLocation keeps its map id
 * in mapTableData; it has no mapId of its own. */
const townPixel = (/** @type {any} */ t) => (t ? mapPixelId(t.loc?.mapTableData?.mapId ?? (t.py * 1000 + t.px)) : -1);
const foeName = (/** @type {any} */ foe) => String(foe?.displayName || foe?.symbol?.name || '');

/** The UI the world host borrows from the mode host (worldModes.js): a message box, a yes/no, a pick list, an offer. */
let ui = /** @type {{ box?: (t: string) => void, ask?: (t: string, yes: () => void) => void, pick?: (o: string[], p: (i: number) => void) => void, offer?: (step: any) => void }} */ ({});
export function setFortQuestUi(/** @type {typeof ui} */ u) { ui = u ?? {}; }

/**
 * @param {any} w what fortWorld.js hands over (the phase 3 world, plus region, pixel, night)
 * @param {any} garrison the phase 3 garrison (createFortPeople)
 */
export function createFortQuestWorld(w, garrison) {
  /** quest-made actors by key: { f (the foe), fort, kind, onClick?, name, unharmed, calm } */
  const actors = new Map();
  /** per fort: the visit's state (parley, truce, battle, sack, cache, spawn guards) */
  const visits = new Map();
  /** per occupied-town quest (by uid): spawn numbering, and the arrival line and the captain's rally said once a session */
  const occupations = new Map();
  let acc = 0, poolsIndoors = false;
  /** @type {{ quest: any, hunt: any } | null} */
  let spy = null;

  const session = (/** @type {number} */ fort) => garrison.sessions().find((/** @type {any} */ s) => s.id === (fort >>> 0)) ?? null;
  const worldOf = (/** @type {any} */ s, /** @type {number[]} */ p) => {
    const t = w.translation(s.rec.site.px, s.rec.site.py), o = s.rec.origin;
    return [t[0] + o[0] + p[0], t[1] + o[1] + p[1], t[2] + o[2] + p[2]];
  };
  const ground = (/** @type {number[]} */ p) => { const y = w.ground(p[0], p[2]); return [p[0], Number.isFinite(y) ? y : p[1], p[2]]; };
  /** A point on the floor right under a layout spot (a cage on a keep's upper floor), as fortGarrison.js stands its people. */
  const floorAt = (/** @type {number[]} */ p) => { const hit = w.ray?.([p[0], p[1] + 1.2, p[2]], [0, -1, 0], 3); return hit ? [p[0], p[1] + 1.2 - hit.dist, p[2]] : p; };
  const visit = (/** @type {number} */ fort) => { let v = visits.get(fort); if (!v) visits.set(fort, v = { spawned: new Set(), quests: new Map() }); return v; };
  const siteFoes = (/** @type {any} */ s) => w.foes.list().filter((/** @type {any} */ f) => f.site === s.site && !f.puppet);
  const garrisonFoes = (/** @type {any} */ s) => siteFoes(s).filter((/** @type {any} */ f) => f.fortRole && f.fortRole !== 'prisoner' && !f.fortQuestActor);
  const today = () => w.day();
  const player = () => w.entity;

  /** Spawns a transient quest actor once per key while its fort is open. */
  function actor(/** @type {string} */ key, /** @type {number} */ fort, /** @type {number} */ type, /** @type {number[]} */ at, /** @type {any} */ o = {}) {
    const have = actors.get(key);
    if (have) return have;
    const a = { key, fort, f: /** @type {any} */ (null), pending: true, at, spot: /** @type {number[] | null} */ (null), ...o };
    actors.set(key, a);
    const spot = o.exact ? floorAt(at) : ground(at);
    Promise.resolve(w.foes.spawn(type, spot, { transient: true, managed: true, eliteFoe: false, champion: null, allied: !!o.allied, questBehaviour: o.questBehaviour ?? null, level: o.level ?? null }))
      .then((f) => {
        if (!f) { actors.delete(key); return; }
        if (actors.get(key) !== a) { w.foes.remove(f); return; }
        a.f = f; a.pending = false; f.fortQuestActor = key; f.pressYields = true;   // its own fortq target takes the press (player/activate.js allyYields)
        if (o.name && f.entity) f.entity.raidLeader = { name: o.name };
        if (o.calm) { f.ai.isHostile = false; f.fortCalm = true; }
        // a captive stays in the cage, as fortGarrison.js holds its prisoners (the tick seats him once the keep's floor is there)
        if (o.cage) { a.spot = spot; f.ai.follow = { feet: () => a.spot, stop: 0.3, leash: 1 }; }
        if (o.hostile) f.ai.makeHostileToPlayer?.(undefined, w.feet());
      }).catch(() => actors.delete(key));
    return a;
  }
  function dropActor(/** @type {string} */ key) {
    const a = actors.get(key);
    if (!a) return;
    actors.delete(key);
    if (a.f) w.foes.remove(a.f);
  }
  function dropFort(/** @type {number} */ fort) {
    for (const [k, a] of [...actors]) if (a.fort === fort) dropActor(k);
    visits.delete(fort);
  }
  const keepCalm = (/** @type {any} */ f) => { if (alive(f) && f.ai) { f.ai.isHostile = false; f.ai.target = null; f.ai.lastKnownTargetPos = null; } };
  const struck = (/** @type {any[]} */ list) => list.some((f) => alive(f) && (f.entity?.health ?? 0) < (f.entity?.maxHealth ?? 0));
  const rouse = (/** @type {any[]} */ list) => { for (const f of list) if (alive(f)) { f.fortCalm = false; f.ai.isHostile = true; f.ai.makeHostileToPlayer?.(undefined, w.feet()); } };
  const courtyard = (/** @type {any} */ s, turn = 0, r = 0) => {
    const c = s.rec.level.Courtyard, a = (turn * Math.PI) / 180;
    return worldOf(s, [c[0] + Math.sin(a) * r, c[1], c[2] + Math.cos(a) * r]);
  };

  // --- the people the quests talk to, in their forts ---------------------------------------------------------------
  function seatPeople(/** @type {any} */ s) {
    const f = fortFacts(s.id);
    if (!f) return;
    const v = visit(s.id);
    if (f.key === VOCCO_KEY) {
      actor(`vocco:${s.id}`, s.id, VOCCO_NOBLE, courtyard(s, 180, 3), { name: 'Duke Vocco', calm: true, unharmed: true, talk: () => voccoClicked() });
    }
    if (f.key === KARIS_KEY) {
      actor(`karis:${s.id}`, s.id, LADY_KARIS, courtyard(s, 150, 3), { name: 'Lady Karis', calm: true, unharmed: true,
        talk: () => tryClick('karis') || box('"If you are not here to fight, or to admire my hair, you are wasting my afternoon."') });
    }
    if (f.town && f.key !== VOCCO_KEY && !v.noble) {
      v.noble = true;
      const kind = nobleFor(f.locationId, HAMMERFELL_REGIONS.includes(f.region));
      actor(`noble:${s.id}`, s.id, kind, courtyard(s, 200, 2.5), { name: fortKind(kind)?.female ? `Lady of ${f.name}` : `Lord of ${f.name}`, calm: true, unharmed: true,
        talk: () => { noteNobleClick(s.id); if (!tryClick(nobleKey(s.id))) box('"Welcome to the fort. Keep the peace while you are within these walls."'); } });
    }
  }
  function voccoClicked() {
    if (tryClick('vocco')) return;
    const qb = w.questBridge?.();
    const r = voccoOffer(qb);
    if (r.say) { box(r.say); return; }
    // The Duke is no static person of a building: his questor record is made here, fixed by his fort, so a later click
    // finds him again (machine.setLastNPCClicked, as a building person's click does).
    const f = fortFactsOfKey(VOCCO_KEY);
    notedQuestMachine()?.setLastNPCClicked(staticNpcData({ position: 0x564f43, flags: 0, factionID: 0, textureArchive: fortKind(VOCCO_NOBLE)?.archive ?? 0, textureRecord: 0 },
      { mapId: f?.mapId ?? 0, locationIndex: 0, buildingKey: 0, context: NPC_CONTEXT.Custom }));
    ui.offer?.(r.step);
  }
  const box = (/** @type {string} */ text) => { if (ui.box) ui.box(textRows(text).join('\n')); else w.say(text); return true; };

  // --- the host the actions ask ---------------------------------------------------------------------------------------
  /** @type {import('./fortQuestBus.js').FortQuestHost & Record<string, any>} */
  const host = {
    today,
    region: () => w.region?.() ?? { name: '', index: -1 },
    pixel: () => w.pixel?.() ?? { x: 0, y: 0 },
    isNight: () => !!w.night?.(),
    inside: () => !w.ready(),
    say: (text) => w.say(text),
    box: (text) => box(text),
    ask: (text, yes) => (ui.ask ? ui.ask(text, yes) : yes()),
    pick: (options, picked) => ui.pick?.(options, picked),
    player,
    goldHooks: () => ({ getGoldPieces: () => w.gold?.amount?.() ?? 0, deductGoldPieces: (/** @type {number} */ n) => w.gold?.take?.(n) }),
    atFort: (fort) => { const s = session(fort); return !!s && w.ready() && flat(worldOf(s, s.rec.level.Courtyard), w.feet()) <= FORT_NEAR; },
    lordSlain: (fort) => (fortState(fort, today()).slainDay ?? 0) > 0,
    warlordSlain: (fort) => (fortState(fort, today()).slainDay ?? 0) > 0,
    placeQuestFoe(fort, quest, foe, left) {
      const s = session(fort);
      if (!s) return false;
      const key = `qfoe:${quest.uid}:${foe.symbol?.name}`;
      const placed = [...actors.values()].filter((a) => a.key.startsWith(key));
      if (placed.length) { host.rally(fort, quest, foe); return true; }
      const machine = notedQuestMachine();
      const handles = machine ? mintQuestFoeWave(machine, foe, left) : [];
      handles.forEach((h, i) => actor(`${key}:${i}`, fort, foe.foeType, courtyard(s, i * 72, i ? 1.6 : 0), { questBehaviour: h.behaviour, hostile: true }));
      return true;
    },
    rally(fort, quest, foe) {
      const s = session(fort), v = visit(fort), key = `rally:${quest.uid}:${foe.symbol?.name}`;
      if (!s || v.quests.has(key)) return;
      v.quests.set(key, true);
      const soldiers = garrisonFoes(s).filter((f) => f.fortRole === 'soldier' || f.fortRole === 'archer' || f.fortRole === 'patrol');
      if (!soldiers.length) return;   // a beast's lair: nobody to fight beside
      for (let i = 0; i < EXTRA_DEFENDERS; i++) actor(`defender:${quest.uid}:${i}`, fort, soldiers[0].mobileType, courtyard(s, 90 + i * 180, 3), { allied: true });
    },
    ballistasSilenced(fort) {
      const st = session(fort)?.guns?.state?.();
      const guns = Array.isArray(st) ? st : st?.guns;
      return Array.isArray(guns) && guns.length > 0 && guns.every((g) => g?.unmanned || g?.crewAlive === false || g?.crew === 0);
    },
    onKeepTop(fort) {
      const s = session(fort);
      if (!s) return false;
      const feet = w.feet(), top = worldOf(s, s.rec.level.KeepTop);
      return feet[1] >= top[1] - 0.6 && (s.rec.keep ?? []).some((/** @type {any} */ b) => {
        const c = worldOf(s, b.c), hx = (b.s?.[0] ?? 0) / 2 + 0.5, hz = (b.s?.[2] ?? 0) / 2 + 0.5;
        return Math.abs(feet[0] - c[0]) <= Math.max(hx, hz) && Math.abs(feet[2] - c[2]) <= Math.max(hx, hz);
      });
    },
    fortCleared(fort) {
      const s = session(fort);
      if (!s || s.pending) return false;
      const st = fortState(fort, today());
      const fallen = Object.keys(st.fallen ?? {}).length + (st.slainDay ? 1 : 0);
      return fallen > 0 && !siteFoes(s).some((f) => alive(f) && f.fortRole !== 'prisoner' && !f.fortQuestActor && f.ai?.isHostile !== false || (alive(f) && f.fortRole && f.fortRole !== 'prisoner' && !f.fortQuestActor));
    },
    cacheTaken: (fort) => !!visit(fort).cacheTaken,
    restock(fort) { garrison.restock?.(fort); visit(fort).cacheTaken = false; },
    gateOpen: (fort) => !!session(fort),   // no moving portcullis yet (the traps phase): the gate counts as open at the fort
    allies(fort, regionName, at) {
      const s = session(fort);
      if (!s) return;
      const kind = soldierForRegion(regionName);
      const base = at === 'arrival' ? s.rec.level.Arrival : s.rec.level.Courtyard;
      for (let i = 0; i < ALLY_BAND; i++) actor(`ally:${fort}:${regionName}:${i}`, fort, bandKind(kind, i), worldOf(s, [base[0] + Math.sin(i * 1.57) * 1.5, base[1], base[2] + Math.cos(i * 1.57) * 1.5]), { allied: true });
    },
    captive(fort, quest, c) {
      const s = session(fort);
      if (!s) return null;
      const st = fortState(fort, today());
      const doors = (s.rec.hooks.doors ?? []).filter((/** @type {any} */ h) => s.cageIds.includes(h.id) || h.kind === 'cage');
      const v = visit(fort);
      let cage = v.quests.get(`cage:${c.key}`);
      if (cage === undefined) {
        const held = new Set(s.roster.filter((/** @type {any} */ e) => e.role === 'prisoner').map((/** @type {any} */ e) => e.cage));
        cage = (doors.find((/** @type {any} */ d) => !held.has(d.id) && !st.cages.includes(d.id)) ?? doors.find((/** @type {any} */ d) => !st.cages.includes(d.id)) ?? null)?.id ?? null;
        v.quests.set(`cage:${c.key}`, cage);
      }
      const door = doors.find((/** @type {any} */ d) => d.id === cage);
      const at = door?.places?.[0] ?? door?.exit?.[0] ?? s.rec.level.KeepTop;
      const n = Number(BigInt.asUintN(16, BigInt(quest.uid ?? 0)));
      const kind = c.kind === 'lady' ? NOBLE.Lady : c.kind === 'soldier' ? soldierForRegion(host.region().name)
        : c.female ? FEMALE_PRISONERS[n % FEMALE_PRISONERS.length] : MALE_PRISONERS[n % MALE_PRISONERS.length];   // the person's own sex (FODMQ01's witness is a man)
      const a = actor(`captive:${c.key}`, fort, kind, worldOf(s, at), { name: c.name, calm: true, unharmed: true, exact: !!door?.places?.[0], cage, lever: door?.lever ? worldOf(s, door.lever.pos) : null });
      const open = !!cage && fortState(fort, today()).cages.includes(cage);
      const near = !!a.f && flat(a.f.ai.feet, w.feet()) < 2.5;
      return { cage: !!cage, open, near };
    },
    captiveGone: (key) => dropActor(`captive:${key}`),
    parley(fort, quest, p) {
      const s = session(fort), v = visit(fort);
      if (!s) return null;
      const own = garrisonFoes(s);
      if (v.parleyCalmed && struck(own)) return { struck: true };
      for (const f of own) { f.fortCalm = true; keepCalm(f); }
      v.parleyCalmed = true; v.parley = p;
      return { struck: false };
    },
    breakParley(fort) { const s = session(fort), v = visit(fort); v.parley = null; v.parleyCalmed = false; if (s) rouse(garrisonFoes(s)); },
    truce(fort, quest) {
      const s = session(fort), v = visit(fort);
      if (!s || v.truceBroken) return;
      const own = garrisonFoes(s);
      const cagesNow = fortState(fort, today()).cages.length;
      if (v.truceCages == null) v.truceCages = cagesNow;
      if ((v.truceCalmed && struck(own)) || cagesNow > v.truceCages) { v.truceBroken = true; rouse(own); w.say('The truce is broken!'); return; }
      for (const f of own) { f.fortCalm = true; keepCalm(f); }
      v.truceCalmed = true;
    },
    figure(fort, quest, o) {
      const s = session(fort);
      if (!s) return;
      const kind = o.look === 'orc' ? KARIS_ORC : OUTLAWS[Number(BigInt.asUintN(16, BigInt(quest.uid ?? 0))) % OUTLAWS.length];
      actor(`figure:${o.key}`, fort, kind, courtyard(s, o.look === 'orc' ? 40 : -40, 4), { name: o.name, calm: true, unharmed: true, talk: () => tryClick(o.key) || box(o.line) });
    },
    figureGone: (key) => dropActor(`figure:${key}`),
    sacked(fort, quest) {
      const s = session(fort), v = visit(fort);
      if (!s) return false;
      v.sackFrom ??= performance.now();
      let killed = 0;
      for (const f of garrisonFoes(s)) if (alive(f)) { f.entity.health = 0; killed++; }
      return !killed && performance.now() - v.sackFrom > 2000;
    },
    fallenLady(fort, quest, items) {
      const s = session(fort), v = visit(fort);
      if (!s || v.ladyFound) return;
      if (flat(courtyard(s, 90, 2.5), w.feet()) > 4) return;
      v.ladyFound = true;
      for (const it of items) quest.hooks?.giveItemToPlayer?.(it, true);
      box('A woman in a noble gown lies dead in the courtyard. You take what she carried.');
    },
    battle(fort, quest, o) {
      const s = session(fort);
      if (!s) return null;
      const v = visit(fort);
      if (!v.quests.has(o.key)) {
        v.quests.set(o.key, true);
        const out = s.rec.level.Arrival, c = s.rec.level.Courtyard, dir = [out[0] - c[0], 0, out[2] - c[2]], len = Math.hypot(dir[0], dir[2]) || 1;
        const along = (/** @type {number} */ d) => worldOf(s, [out[0] + (dir[0] / len) * d, out[1], out[2] + (dir[2] / len) * d]);
        if (o.kind === 'siege') {
          for (let i = 0; i < 8; i++) actor(`${o.key}:orc:${i}`, fort, KARIS_ORC, along(16 + Math.floor(i / 2) * 3), { name: 'Orc of the Gold K', hostile: true });
          actor(`${o.key}:karis`, fort, LADY_KARIS, along(30), { name: 'Lady Karis', hostile: true, yieldAt: 0.5, yieldLine: 'Lady Karis throws down her blade: "Fine! FINE! I yield! Don\'t you dare touch my hair!"' });
          const band = [marshalFor('Kambria'), soldierForRegion('Kambria'), soldierForRegion('Kambria'), soldierForRegion('Kambria')];
          band.forEach((k, i) => actor(`${o.key}:ally:${i}`, fort, k, courtyard(s, i * 90, 1.5), { allied: true }));
          w.say('Pink banners on the bridge! Karis\'s warband is coming!');
        } else {
          if (!host.isNight()) { v.quests.delete(o.key); return { done: false }; }
          for (let i = 0; i < 6; i++) actor(`${o.key}:orc:${i}`, fort, KARIS_ORC, courtyard(s, i * 60, 2), { name: 'Orc of the Gold K', allied: true });
          rouse(garrisonFoes(s));
          const vocco = actors.get(`vocco:${fort}`);
          if (vocco) Object.assign(vocco, { unharmed: false, calm: false, yieldAt: 0.4, yieldLine: 'Duke Vocco lowers his sword: "Enough. Enough! Tell my daughter... tell Ashley she has won."' });
          if (vocco?.f) rouse([vocco.f]);
          w.say('The portcullis is up - Karis\'s orcs pour into Fort Vocco!');
        }
      }
      const mine = [...actors.values()].filter((a) => a.key.startsWith(`${o.key}:orc:`));
      if (o.kind === 'siege') {
        const karis = actors.get(`${o.key}:karis`);
        const orcsDown = mine.length > 0 && mine.every((a) => a.f && !alive(a.f));
        return { done: orcsDown && !!karis && (karis.yielded || (karis.f && !alive(karis.f))) };
      }
      const vocco = actors.get(`vocco:${fort}`);
      if (vocco?.yielded) for (const f of garrisonFoes(s)) { f.fortCalm = true; keepCalm(f); }
      return { done: !!vocco?.yielded };
    },
    conquest(fort, quest, o) {
      const s = session(fort);
      if (!s) return null;
      const v = visit(fort);
      if (!v.quests.has(`war:${o.key}`)) {
        v.quests.set(`war:${o.key}`, true);
        host.allies(fort, o.region, 'courtyard');
        if (o.town) { rouse(garrisonFoes(s)); w.say(`War! The garrison of ${fortFacts(fort)?.name ?? 'the fort'} takes up arms.`); }
        else w.say(`Soldiers of ${o.region} are already fighting here!`);
      }
      if (!o.town) return { done: false, yielded: false };
      const defenders = garrisonFoes(s).filter((f) => f.fortRole === 'soldier' || f.fortRole === 'archer' || f.fortRole === 'patrol');
      const left = defenders.filter(alive);
      return { done: !s.pending && defenders.length > 0 && left.length === 0, yielded: false };
    },
    skulk(mapPixel, quest, foe) {
      const t = w.town?.(), feet = w.feet();
      if (townPixel(t) !== mapPixel || !w.ready()) return null;
      const key = `skulk:${quest.uid}`;
      const had = actors.get(key);
      if (had && !had.pending && (!had.f || !w.foes.list().includes(had.f))) actors.delete(key);   // a jump let him go: hide him again
      if (!actors.has(key)) {
        const at = w.street?.(feet, 40);
        if (!at || flat(at, feet) < 15) return null;
        const machine = notedQuestMachine();
        const h = machine ? mintQuestFoeWave(machine, foe, 1)[0] : null;
        actor(key, -mapPixel, foe.foeType, at, { questBehaviour: h?.behaviour ?? null, calm: true, nervous: true, name: foe.displayName });
      }
      return { placed: true, near: false, hint: '' };
    },
    occupy(mapPixel, quest, o) {
      const t = w.town?.(), feet = w.feet();
      if (townPixel(t) !== mapPixel || !w.ready()) return false;
      const machine = notedQuestMachine();
      if (!machine) return false;
      const live = new Set(w.foes.list()), base = `occupy:${quest.uid}:`;
      // Kept apart from the fort visits (the tick drops a visit whose fort is not open, and a town is no fort).
      let v = occupations.get(quest.uid);
      if (!v) occupations.set(quest.uid, v = { occupied: 0, occupyNoted: false, rallied: false });
      // The world lets every live foe go on a jump (fast travel, a teleport): forget those, so the next visit stands them
      // again and says so again.
      for (const [k, a] of [...actors]) if (k.startsWith(base) && !a.pending && (!a.f || !live.has(a.f))) { actors.delete(k); v.occupyNoted = false; v.rallied = false; }
      for (const [foe, tag] of /** @type {Array<[any, string]>} */ ([[o.leader, 'cap'], [o.band, 'men']])) {
        const key = `${base}${tag}:`;
        // FortOccupy.Missing: alive and not standing here now (a fallen one counts until the quest has counted its kill).
        const present = [...actors.values()].filter((a) => a.key.startsWith(key) && (a.pending || !a.questBehaviour?.isFoeDead)).length;
        const missing = Math.max(0, foe.spawnCount - foe.killCount - present);
        for (let i = 0; i < missing; i++) {
          const at = w.street?.(feet, 45);
          if (!at) break;   // no clear street spot this tick: the next tick tries again
          const h = mintQuestFoeWave(machine, foe, 1)[0];
          const n = ++v.occupied;
          const type = tag === 'men' ? bandKind(foe.foeType, foe.spawnCount - missing + i) : foe.foeType;
          actor(`${key}${n}`, -mapPixel, type, at, { questBehaviour: h.behaviour, hostile: true, name: tag === 'cap' ? foeName(foe) : '' });
          if (!v.occupyNoted) { v.occupyNoted = true; w.say(`Soldiers of ${o.region} hold the streets. They are coming for you!`); }
        }
      }
      // FortOccupy.Rally: once his men are dead, a captain out of sight comes out to face the player, once a visit.
      if (o.band.killCount >= o.band.spawnCount && o.leader.killCount < o.leader.spawnCount && !v.rallied) {
        const cap = [...actors.values()].find((a) => a.key.startsWith(`${base}cap:`) && a.f && alive(a.f));
        if (cap) {
          v.rallied = true;
          if (flat(cap.f.ai.feet, feet) >= 20) {
            let spot = null;
            for (let k = 0; k < 12 && !spot; k++) { const p = w.street?.(feet, 18); if (p && flat(p, feet) >= 10) spot = p; }
            if (spot) { cap.f.ai.feet[0] = spot[0]; cap.f.ai.feet[1] = spot[1]; cap.f.ai.feet[2] = spot[2]; }
            cap.f.ai.isHostile = true;
            cap.f.ai.makeHostileToPlayer?.(undefined, feet);
            w.say(`${foeName(o.leader)} comes out to face you!`);
          }
        }
      }
      return true;
    },
    warCost(fort, court, legal) { w.warCost?.(fortFacts(fort)?.regionIndex ?? -1, court, legal); },
    holdsChanged() { shareHolds(true); },
    revealFort(fort) {
      const f = fortFacts(fort);
      if (!f) return null;
      discoverLocation(f.mapId, { regionName: f.region, locationName: f.name });
      return f.name;
    },
    /** "fort dress": the quest-placed person wears a Fort Vocco soldier's look (worldModes.js standQuestFlatIn reads it). */
    dress(quest, person) { if (!person.fortDress) person.fortDress = [fortKind(soldierForRegion('Kambria'))?.archive ?? 0, WARDEN_IDLE_RECORD]; },
    /** The spy hunt's guards: the palace's guards answer questions (worldModes.js, the Marshal's hall). */
    spyGuards(quest, hunt) { spy = { quest, hunt }; },
    beginMainQuest: (name) => beginMainQuest(notedQuestMachine(), name),
    mainEnded: () => { for (const k of [...actors.keys()]) if (k.startsWith('vocco:') || k.startsWith('karis:')) dropActor(k); },
  };

  // --- conquered forts, shared with the room (the phase 3 fact sites carry them) ------------------------------------
  let shared = '';
  /** @type {Set<string>} */
  let mineOut = new Set();
  function shareHolds(force = false) {
    const day = today(), want = new Set();
    for (const { fort, hold } of allHolds()) {
      if (!holderOf(fort, day)) continue;
      const f = fortFacts(fort);
      if (f) want.add(holdSite(f.px, f.py, hold.regionIndex, hold.takenDay, hold.raider));
    }
    for (const site of w.sprung ?? []) {
      const p = parseHoldSite(site);
      if (!p || want.has(site)) continue;
      const f = servedForts().find((x) => x.px === p.px && x.py === p.py);
      if (!f) continue;
      const name = w.regionName?.(p.regionIndex) ?? '';
      const merged = mergeHold(holderOf(f.mapId, day), { region: name, regionIndex: p.regionIndex, takenDay: p.takenDay, raider: p.raider });
      setHold(f.mapId, /** @type {any} */ ({ ...merged, regionIndex: merged.regionIndex ?? p.regionIndex }));
    }
    const key = [...want].sort().join('|');
    if (!force && key === shared) return;
    shared = key;
    for (const s of mineOut) if (!want.has(s)) w.wodUnsprang?.(s);
    for (const s of want) if (!mineOut.has(s)) w.wodSprang?.(s);
    mineOut = want;
  }

  // --- the tick: seat, keep calm, keep unharmed, yield, take the clicks -----------------------------------------------
  const addon = {
    exteriorSim(/** @type {number} */ _now, /** @type {number} */ dt) {
      if (!fortQuestsOn()) { if (actors.size) for (const k of [...actors.keys()]) dropActor(k); return; }
      if (fortHost() !== host) setFortQuestHost(host);
      poolsIndoors = false;
      acc += dt;
      if (acc < TICK) return;
      acc = 0;
      if (!w.ready()) return;
      const open = new Set(garrison.sessions().map((/** @type {any} */ s) => s.id));
      for (const fort of [...visits.keys()]) if (!open.has(fort)) dropFort(fort);
      for (const [k, a] of [...actors]) if (a.fort > 0 && !open.has(a.fort)) dropActor(k);
      for (const s of garrison.sessions()) { seatPeople(s); if (refillAsked(s.id)) { garrison.restock?.(s.id); refillDone(s.id); } }
      for (const a of actors.values()) {
        const f = a.f;
        if (!f || !alive(f)) continue;
        if (a.unharmed && f.entity) f.entity.health = f.entity.maxHealth;
        if (a.cage && !a.walking && a.exact) {
          // the spawn pushes a captive out through the bars, and the keep's upper floor may not stand yet: seat him on it
          const p = floorAt(a.at);
          if (p !== a.at && Math.hypot(f.ai.feet[0] - p[0], f.ai.feet[1] - p[1], f.ai.feet[2] - p[2]) > 0.8) { f.ai.feet[0] = p[0]; f.ai.feet[1] = p[1]; f.ai.feet[2] = p[2]; a.spot = p; }
        }
        if (a.cage && !a.walking && fortState(a.fort, today()).cages.includes(a.cage)) { a.walking = true; f.ai.follow = { feet: () => w.feet(), stop: 1.5, leash: 80 }; }
        if (a.calm) keepCalm(f);
        if (a.nervous && flat(f.ai.feet, w.feet()) < 3.5) { a.nervous = false; a.calm = false; f.ai.isHostile = true; f.ai.makeHostileToPlayer?.(undefined, w.feet()); w.say('"You\'ll never take me alive!"'); }
        if (a.yieldAt && !a.yielded && (f.entity?.health ?? 1) <= (f.entity?.maxHealth ?? 1) * a.yieldAt) {
          a.yielded = true; a.calm = true; a.unharmed = true; keepCalm(f);
          if (a.yieldLine) w.say(a.yieldLine);
        }
      }
      shareHolds();
    },
    /** Indoors: the givers' fort rows follow the player (FortQuestPools.Refresh on entering a building). */
    indoorFrame() {
      if (!fortQuestsOn() || poolsIndoors) return;
      poolsIndoors = true;
      if (fortHost() !== host) setFortQuestHost(host);
      refreshPoolRows(notedQuestMachine());
    },
    reset() { for (const k of [...actors.keys()]) dropActor(k); visits.clear(); },
    dispose() { for (const k of [...actors.keys()]) dropActor(k); visits.clear(); if (fortHost() === host) setFortQuestHost(null); },
  };

  /** The quest people and the captives' cage levers, for the activation pick. */
  function targets() {
    if (!fortQuestsOn()) return [];
    const out = [];
    for (const a of actors.values()) {
      if (a.talk && a.f && alive(a.f)) {
        const p = a.f.ai.feet;
        out.push({ key: `fortq:${a.key}`, aabb: { min: [p[0] - 0.4, p[1], p[2] - 0.4], max: [p[0] + 0.4, p[1] + 1.8, p[2] + 0.4] }, distance: RAY_DISTANCE, reach: 3, noSurface: true });
      }
      if (a.lever && a.cage && !fortState(a.fort, today()).cages.includes(a.cage)) {
        const c = a.lever;
        out.push({ key: `fortcage:${a.fort}:${a.cage}`, aabb: { min: [c[0] - 0.25, c[1] - 0.3, c[2] - 0.25], max: [c[0] + 0.25, c[1] + 0.3, c[2] + 0.25] }, distance: RAY_DISTANCE, reach: 2.5, noSurface: true });
      }
    }
    // Bodius Copper-Beard: his terms while the main quest waits on him.
    for (const s of garrison.sessions()) for (const f of siteFoes(s)) if (f.mobileType === BODIUS && alive(f)) {
      const p = f.ai.feet;
      out.push({ key: `fortq:bodius:${s.id}`, aabb: { min: [p[0] - 0.5, p[1], p[2] - 0.5], max: [p[0] + 0.5, p[1] + 2, p[2] + 0.5] }, distance: RAY_DISTANCE, reach: 3, noSurface: true });
    }
    // The parley: talk to the fort's lord.
    for (const [fort, v] of visits) if (v.parley) {
      const s = session(fort), lord = s ? siteFoes(s).find((f) => f.fortRole === 'lord' && alive(f)) : null;
      if (!lord) continue;
      const p = lord.ai.feet;
      out.push({ key: `fortq:parley:${fort}`, aabb: { min: [p[0] - 0.5, p[1], p[2] - 0.5], max: [p[0] + 0.5, p[1] + 2, p[2] + 0.5] }, distance: RAY_DISTANCE, reach: 3, noSurface: true });
    }
    return out;
  }
  function activate(/** @type {any} */ key) {
    const k = String(key);
    if (!k.startsWith('fortq:')) return false;
    const rest = k.slice(6);
    if (rest.startsWith('bodius:')) { if (!bodiusClicked()) box('Bodius Copper-Beard spits. "Buying or selling? Neither? Then get out of my fort."'); return true; }
    if (rest.startsWith('parley:')) {
      const fort = Number(rest.slice(7)), v = visits.get(fort), s = session(fort);
      const lord = s ? siteFoes(s).find((f) => f.fortRole === 'lord') : null;
      v?.parley?.offer?.(String(lord?.entity?.raidLeader?.name ?? 'The bandit lord').split(',')[0]);
      return true;
    }
    const a = actors.get(rest);
    if (a?.talk) { a.talk(); return true; }
    return false;
  }
  function hoverName(/** @type {any} */ key) {
    const k = String(key);
    if (!k.startsWith('fortq:')) return null;
    const rest = k.slice(6);
    if (rest.startsWith('bodius:')) return { title: 'Bodius Copper-Beard' };
    if (rest.startsWith('parley:')) return { title: 'Parley' };
    const a = actors.get(rest);
    return a?.name ? { title: a.name } : null;
  }

  // The probe (the dev server's preview).
  if (import.meta.env?.DEV && typeof window !== 'undefined') {
    /** @type {any} */ (window).__fortQuests = () => ({ on: fortQuestsOn(), host: fortHost() === host, actors: [...actors.values()].map((a) => ({ key: a.key, fort: a.fort, live: !!a.f && alive(a.f), feet: a.f?.ai?.feet?.map((/** @type {number} */ x) => +x.toFixed(1)), lever: a.lever ?? null })), visits: [...visits.keys()], town: (() => { const t = w.town?.(); return t ? { px: t.px, py: t.py, name: t.loc?.name ?? '', pixel: townPixel(t) } : null; })() });
    /** @type {any} */ (window).__fortQuestHost = host;
    /** @type {any} */ (window).__fortGarrison = () => ({ garrison, foes: w.foes, hurt: w.damageFoe, feet: w.feet });
  }
  setFortQuestHost(host);
  return { host, addon, targets, activate, hoverName, spyHunt: () => spy };
}
