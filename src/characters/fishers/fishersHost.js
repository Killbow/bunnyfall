// @ts-check
// Fishing NPCs in the world: each built town finds its spots once, then every spot's fisher walks in by morning,
// casts, fishes, packs up in the evening and walks off. A fisher appears and goes only out of the player's sight.
// Fishers are townsfolk: a talk seat (directions, rumours, pickpocketing) and a murder if killed.
// Ported from FishingNPCs.dll (FishingTown, Fisher); the rules are in fishersLaw.js.
import {
  ANIM, FPS, WALK_SPEED, FAR_ENOUGH, PIXEL_SIZE, TILE, FISHER_ARCHIVES, WALK_IN_WINDOW,
  townGround, findLakeSpots, findDockSpots, seeded, spotDay, spotWanted, spotLate, pickFisher, viewOf, linePoint, waterAt, compass,
} from './fishersLaw.js';
import { frameColors } from './fishersSprites.js';
import { MobilePerson, PERSON_TEXTURES, PERSON_FACE_RECORDS, NUM_PERSON_FACE_VARIANTS, walkerRace } from '../mobilePerson.js';
import { mobileOrientation } from '../mobileUnit.js';
import { fullName, getNameBank, GENDERS } from '../nameHelper.js';
import { srand } from '../../formats/dfRandom.js';

export const FISHER_ARCHIVE_BASE = 71000;
const LINE_ARCHIVE = 71000;
const LINE_DOTS = 520;
const LINE_DOT = 0.014;
const SETUP_DELAY_S = 2;
const SETUP_RANGE = 200;
const S = Object.freeze({ waiting: 0, walkIn: 1, casting: 2, fishing: 3, packing: 4, walkOut: 5, walkAway: 6 });
const STATE_NAMES = ['waiting', 'walking in', 'casting', 'fishing', 'packing up', 'walking out', 'walking away'];
const WALK_IN_ANGLES = [0, 35, -35, 70, -70];
const STEER_ANGLES = [0, 45, -45, 90, -90, 135, -135];

let _test = false;
/** @param {boolean} on */
export function setFishersTest(on) { _test = !!on; }
export const fishersTest = () => _test;

/** @param {number} x @param {number} z @param {number} deg */
function turn(x, z, deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/**
 * @param {{ built: () => Iterable<any>, renderer: any, collider: any, surfaceAt: (x: number, z: number) => number,
 *   standAt: (x: number, z: number) => number, translation: (p: any) => number[], minutes: () => number,
 *   loadSprite: (archive: number) => Promise<import('./fishersSprites.js').FnpcSprite | null>,
 *   on: () => boolean, log?: (s: string) => void }} deps
 */
export function createFishers({ built, renderer, collider, surfaceAt, standAt, translation, minutes, loadSprite, on, log = console.log }) {
  const towns = new Map();
  /** @type {Map<number, any>} */
  const sprites = new Map();
  const loading = new Set();
  /** @type {any[]} */
  const batches = [];
  /** @type {{ person: any, pos: number[] }[]} */
  const seats = [];
  const byPerson = new Map();
  let clock = 0;
  let lineTex = false;

  function sprite(archive) {
    const s = sprites.get(archive);
    if (s || loading.has(archive)) return s ?? null;
    loading.add(archive);
    loadSprite(archive).then((v) => { sprites.set(archive, v); }, (e) => { console.warn(`[fishers] sprite ${archive}:`, e?.message ?? e); sprites.set(archive, null); })
      .finally(() => loading.delete(archive));
    return null;
  }

  function ensureLineTextures() {
    if (lineTex) return;
    lineTex = true;
    renderer.uploadTexture(LINE_ARCHIVE, 0, { width: 1, height: 1, colors: new Uint8Array([128, 130, 124, 255]) });
    const red = [186, 38, 28, 255], white = [232, 228, 214, 255];
    renderer.uploadTexture(LINE_ARCHIVE, 1, { width: 2, height: 4, colors: new Uint8Array([...red, ...red, ...red, ...red, ...red, ...red, ...white, ...white]) });
  }

  /** World from town-local. */
  const world = (t, x, y, z) => [x + t.lo[0] + t.tr()[0], y + t.tr()[1], z + t.lo[2] + t.tr()[2]];

  function covered(t, x, z, limit) {
    const w = world(t, x, 0, z), g = surfaceAt(w[0], w[2]);
    if (!Number.isFinite(g)) return false;
    const hit = collider.raycast([w[0], g + limit, w[2]], [0, -1, 0], limit - 0.15);
    return Number.isFinite(hit);
  }
  /** @returns {number | null} the deck top in local y */
  function deckAt(t, x, z) {
    const w = world(t, x, 0, z), g = surfaceAt(w[0], w[2]), top = standAt(w[0], w[2]);
    if (!Number.isFinite(g) || !Number.isFinite(top)) return null;
    const rise = top - g;
    return rise >= 0.05 && rise <= 2.5 ? top - t.tr()[1] : null;
  }
  function groundLocal(t, x, z) {
    const w = world(t, x, 0, z), y = standAt(w[0], w[2]);
    return Number.isFinite(y) ? y - t.tr()[1] : null;
  }

  /** FishingTown.ClearSpot: no bridge over the fisher, line or float, and nothing solid along the line. */
  function blocked(t, s, reach) {
    const f = [s.fx, s.fz], side = [s.fz, -s.fx];
    if (!s.onDeck) {
      for (const [ox, oz] of [[0, 0], [side[0] * 0.35, side[1] * 0.35], [-side[0] * 0.35, -side[1] * 0.35], [f[0] * 0.35, f[1] * 0.35], [-f[0] * 0.35, -f[1] * 0.35]]) {
        if (covered(t, s.x + ox, s.z + oz, 5)) return 'stands on or under a bridge or other structure';
      }
    }
    for (let d = s.onDeck ? 1.2 : 0.8; d <= reach + 0.6; d += 0.4) {
      for (const lat of [0, 0.3, -0.3]) {
        if (covered(t, s.x + f[0] * d + side[0] * lat, s.z + f[1] * d + side[1] * lat, 12)) return 'line or float would be under a bridge or other structure';
      }
    }
    const gy = s.onDeck ? s.deckY : groundLocal(t, s.x, s.z);
    if (gy == null) return null;
    const ex = s.x + f[0] * reach, ez = s.z + f[1] * reach, ey = groundLocal(t, ex, ez);
    if (ey == null) return null;
    const eye = world(t, s.x + f[0] * 0.6, gy + 1.45, s.z + f[1] * 0.6), end = world(t, ex, ey + 0.1, ez);
    const d = [end[0] - eye[0], end[1] - eye[1], end[2] - eye[2]], len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-3) return null;
    const hit = collider.raycast(eye, [d[0] / len, d[1] / len, d[2] / len], len);
    return Number.isFinite(hit) ? 'line would pass through something solid' : null;
  }

  function setup(p) {
    const g = p.fishGround;
    const t = { p, lo: p.locOrigin, tr: () => translation(p), ground: townGround(g.blocks), mapId: g.mapId >>> 0, race: g.race, name: g.name,
      spots: [], lakes: 0, lakeTiles: 0, docks: 0, rejected: 0, fishers: [] };
    const rng = seeded(t.mapId, 7919, 17);
    const lakes = findLakeSpots(t.ground, rng, (s, reach) => blocked(t, s, reach));
    let docks = { spots: [], rejected: 0 };
    try { docks = findDockSpots(t.ground, (x, z) => deckAt(t, x, z), rng, lakes.spots, (s, reach) => blocked(t, s, reach)); }
    catch (e) { console.warn('[fishers] dock search failed:', /** @type {any} */ (e)?.message ?? e); }
    t.spots = [...lakes.spots, ...docks.spots].map((s, i) => ({ ...s, index: i, day: -1, plan: null, person: 0, fisher: null, blockedWhy: null }));
    t.lakes = lakes.lakes; t.lakeTiles = lakes.lakeTiles; t.docks = docks.spots.length; t.rejected = lakes.rejected + docks.rejected;
    log(`[fishers] ${t.name}: ${t.lakes} lake(s), ${t.lakeTiles} water tiles, ${t.spots.length} fishing spot(s), ${t.docks} on docks, ${t.rejected} place(s) skipped`);
    return t;
  }

  function makePerson(t, spot, archive, rng) {
    const nav = t.p.population?.nav;
    const person = /** @type {any} */ (new MobilePerson(nav, { archive, guard: false, frameCount: () => 1, rand: rng }));
    let race = 'Breton', variant = 0;
    for (const [r, tab] of Object.entries(PERSON_TEXTURES)) {
      const m = tab.male.indexOf(archive), f = tab.female.indexOf(archive);
      if (m >= 0) { race = r; variant = m; person.gender = GENDERS.Male; break; }
      if (f >= 0) { race = r; variant = f; person.gender = GENDERS.Female; break; }
    }
    srand(Math.floor(rng() * 0x7fffffff));
    person.nameNPC = fullName(getNameBank(t.race ?? race), person.gender);
    srand((Math.random() * 0x80000000) >>> 0);
    const faces = PERSON_FACE_RECORDS[/** @type {keyof typeof PERSON_FACE_RECORDS} */ (race)];
    person.personFaceRecordId = (person.gender === GENDERS.Female ? faces.female : faces.male)[variant] + Math.floor(rng() * NUM_PERSON_FACE_VARIANTS);
    person.race = race;
    person.fisher = true;
    return person;
  }

  /** Fisher.Build: the walk in comes from the longest clear way behind the spot, or along the dock from its end. */
  function createFisher(t, spot, walk) {
    const s = sprite(spot.person);
    if (!s) return null;
    ensureLineTextures();
    const archive = FISHER_ARCHIVE_BASE + spot.person;
    const stand = [spot.x, spot.z];
    let off = [-spot.fx * 3, -spot.fz * 3], best = -1;
    const sy = spot.onDeck ? spot.deckY : (groundLocal(t, stand[0], stand[1]) ?? 0);
    for (const a of WALK_IN_ANGLES) {
      const [dx, dz] = turn(-spot.fx, -spot.fz, a);
      const from = world(t, stand[0], sy + 1, stand[1]);
      const hit = collider.raycast(from, [dx, 0, dz], 14);
      let d = Number.isFinite(hit) ? hit : 14;
      for (let b = 1; b < d; b++) if (waterAt(t.ground, stand[0] + dx * b, stand[1] + dz * b)) { d = b - 0.5; break; }
      if (d > best + 0.5) { best = d; off = [dx * Math.max(3, d - 1.5), dz * Math.max(3, d - 1.5)]; }
    }
    if (spot.onDeck) {
      const bx = -spot.fx, bz = -spot.fz;
      let ex = stand[0], ez = stand[1];
      for (let i = 0; i < 120 && deckAt(t, ex + bx * 0.5, ez + bz * 0.5) != null; i++) { ex += bx * 0.5; ez += bz * 0.5; }
      off = [ex + bx * 4 - stand[0], ez + bz * 4 - stand[1]];
    }
    const person = makePerson(t, spot, spot.person, seeded(t.mapId, spot.day, spot.index, 0x50455253));
    const from = [stand[0] + off[0], stand[1] + off[1]];
    const f = {
      t, spot, person, sprite: s, archive, state: S.waiting, after: walk ? S.walkIn : S.fishing, clock: Math.random() * 2,
      stand, from, length: Math.hypot(off[0], off[1]), walked: 0, away: [0, 0], awayDir: [0, 0], nextSteer: 0,
      face: [spot.fx, spot.fz], pos: [0, 0, 0], shown: false, gone: false, dead: false,
      batch: renderer.createBillboardBatch(archive, '0#0', { w: 1, h: 1 }, [[0, 0, 0]]),
      line: renderer.createBillboardBatch(LINE_ARCHIVE, 0, { w: LINE_DOT, h: LINE_DOT }, Array.from({ length: LINE_DOTS }, () => [0, 0, 0]), { dynamic: true }),
      float: renderer.createBillboardBatch(LINE_ARCHIVE, 1, { w: 0.05, h: 0.09 }, [[0, 0, 0]]),
      dots: Array.from({ length: LINE_DOTS }, () => [0, 0, 0]),
    };
    place(f, walk ? from[0] : stand[0], walk ? from[1] : stand[1]);
    byPerson.set(person, f);
    return f;
  }

  function place(f, x, z) {
    let y = groundLocal(f.t, x, z);
    if (f.spot.onDeck && Math.hypot(x - f.stand[0], z - f.stand[1]) < 0.5) y = f.spot.deckY;
    f.pos = [x, y ?? f.pos[1], z];
    f.person.pos = f.pos;
  }

  function drop(f) {
    if (f.gone) return;
    f.gone = true;
    byPerson.delete(f.person);
    renderer.destroyBatch(f.batch); renderer.destroyBatch(f.line); renderer.destroyBatch(f.float);
    if (f.spot.fisher === f) f.spot.fisher = null;
  }

  /** Fisher.GoHome: late, an unseen fisher just goes; otherwise one fishing packs up. */
  function goHome(f, late, seen) {
    if (f.gone) return;
    if (f.state === S.waiting) { drop(f); return; }
    if (late) {
      if (!seen(f)) { drop(f); return; }
      if (f.state !== S.walkOut && f.state !== S.walkAway) { f.state = S.walkOut; f.clock = 0; f.walked = 0; }
      return;
    }
    if (f.state === S.fishing || f.state === S.casting) { f.state = S.packing; f.clock = 0; }
  }

  /** Fisher.Update: the state machine; returns the animation group and frame. */
  function step(f, dt, seen) {
    f.clock += dt;
    let anim = /** @type {number} */ (ANIM.fish), frame = 0;
    switch (f.state) {
      case S.waiting:
        if (seen(f)) return null;
        f.state = f.after; f.clock = 0; f.walked = 0; f.shown = true;
        return step(f, 0, seen);
      case S.walkAway: {
        if (!seen(f)) { drop(f); return null; }
        if (clock >= f.nextSteer) {
          f.nextSteer = clock + 0.4;
          let ok = false;
          for (const a of STEER_ANGLES) {
            const [dx, dz] = turn(f.awayDir[0], f.awayDir[1], a);
            const ax = f.away[0] + dx * 2.5, az = f.away[1] + dz * 2.5;
            if (waterAt(f.t.ground, ax, az) && deckAt(f.t, ax, az) == null) continue;
            const from = world(f.t, f.pos[0], f.pos[1] + 1, f.pos[2]);
            if (Number.isFinite(collider.raycast(from, [dx, 0, dz], 2.5))) continue;
            f.awayDir = [dx, dz]; ok = true; break;
          }
          if (!ok) f.awayDir = [-f.awayDir[0], -f.awayDir[1]];
        }
        f.away = [f.away[0] + f.awayDir[0] * WALK_SPEED * dt, f.away[1] + f.awayDir[1] * WALK_SPEED * dt];
        place(f, f.away[0], f.away[1]);
        f.face = f.awayDir;
        anim = ANIM.walk; frame = Math.floor(f.clock * FPS.walk) % 4;
        break;
      }
      case S.walkIn: case S.walkOut: {
        f.walked += WALK_SPEED * dt;
        const k = Math.min(1, f.walked / Math.max(1e-3, f.length));
        const a = f.state === S.walkIn ? f.from : f.stand, b = f.state === S.walkIn ? f.stand : f.from;
        place(f, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        f.face = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        anim = ANIM.walk; frame = Math.floor(f.clock * FPS.walk) % 4;
        if (f.state === S.walkOut && f.walked > 2 && !seen(f)) { drop(f); return null; }
        if (k >= 1) {
          if (f.state === S.walkIn) { f.state = S.casting; f.clock = 0; place(f, f.stand[0], f.stand[1]); f.face = [f.spot.fx, f.spot.fz]; }
          else { f.state = S.walkAway; f.away = [f.from[0], f.from[1]]; f.awayDir = [f.from[0] - f.stand[0], f.from[1] - f.stand[1]].map((v) => v / (f.length || 1)); f.nextSteer = 0; }
        }
        break;
      }
      case S.casting: {
        anim = ANIM.cast; frame = Math.floor(f.clock * FPS.cast);
        f.face = [f.spot.fx, f.spot.fz];
        if (frame >= f.sprite.anims[ANIM.cast].frames.length) { f.state = S.fishing; f.clock = 0; anim = ANIM.fish; frame = 0; }
        break;
      }
      case S.packing: {
        anim = ANIM.pack; frame = Math.floor(f.clock * FPS.pack);
        if (frame >= f.sprite.anims[ANIM.pack].frames.length) { f.state = S.walkOut; f.clock = 0; f.walked = 0; anim = ANIM.walk; frame = 0; }
        break;
      }
      default:
        f.face = [f.spot.fx, f.spot.fz];
        anim = ANIM.fish; frame = Math.floor(f.clock * FPS.fish) % 4;
    }
    return { anim, frame };
  }

  /** Fisher.Draw: the view from the camera's side, the foot on the spot, the line from the rod tip to the float. */
  function draw(f, anim, frame, camLocal, camRight) {
    const yaw = Math.atan2(f.face[0], f.face[1]);
    const { view, flip } = viewOf(mobileOrientation(yaw, f.pos, camLocal));
    const a = f.sprite.anims[anim + view];
    frame = Math.max(0, Math.min(a.frames.length - 1, frame));
    const record = `${anim + view}#${frame}`;
    if (!renderer.textures.has(`${f.archive}_${record}`)) renderer.uploadTexture(f.archive, record, frameColors(f.sprite, anim + view, frame));
    const w = a.w * PIXEL_SIZE, h = a.h * PIXEL_SIZE;
    const shift = (flip ? 1 : -1) * (a.footX / a.w - 0.5) * w;
    const foot = world(f.t, f.pos[0], f.pos[1], f.pos[2]);
    f.batch.archive = f.archive;
    f.batch.record = record;
    f.batch.size = { w: flip ? -w : w, h };
    f.batch.origin = [foot[0] + camRight[0] * shift, foot[1] - a.footFromBottom * PIXEL_SIZE, foot[2] + camRight[2] * shift];
    batches.push(f.batch);
    seats.push({ person: f.person, pos: f.batch.origin });
    const fr = a.frames[frame];
    if (!(fr.floatCm > 0)) return;
    const tipSide = (flip ? -1 : 1) * (fr.tipX - a.footX) * PIXEL_SIZE;
    const tip = [foot[0] + camRight[0] * tipSide, foot[1] + h - fr.tipY * PIXEL_SIZE, foot[2] + camRight[2] * tipSide];
    const reach = (fr.floatCm + f.spot.extraCast * 100) / 100;
    const fx = f.pos[0] + f.spot.fx * reach, fz = f.pos[2] + f.spot.fz * reach;
    const fw = world(f.t, fx, 0, fz), water = surfaceAt(fw[0], fw[2]);
    const fy = (Number.isFinite(water) ? water : foot[1]) + 0.01 + Math.sin(clock * 2.3) * 0.008;
    f.float.origin = [fw[0], fy - 0.015, fw[2]];
    batches.push(f.float);
    const end = [fw[0], fy + 0.075, fw[2]];
    const span = Math.hypot(end[0] - tip[0], end[1] - tip[1], end[2] - tip[2]);
    const n = Math.max(2, Math.min(LINE_DOTS, Math.ceil(span / (LINE_DOT * 0.8))));
    for (let i = 0; i < LINE_DOTS; i++) {
      const q = linePoint(tip, end, Math.min(1, i / (n - 1)));
      const d = f.dots[i];
      d[0] = q[0] - tip[0]; d[1] = q[1] - tip[1] - LINE_DOT / 2; d[2] = q[2] - tip[2];
    }
    renderer.moveBillboardBatch(f.line, f.dots);
    f.line.origin = tip;
    batches.push(f.line);
  }

  /** FishingTown.Update: once a game day each spot rolls its fisher; the hour sends them in and home. */
  function tick(t, now, seen) {
    const day = Math.floor(now / 1440), minute = ((now % 1440) + 1440) % 1440;
    for (const spot of t.spots) {
      if (spot.day !== day) {
        spot.day = day;
        spot.plan = spotDay(t.mapId, day, spot.index);
        if (!spot.fisher) spot.person = pickFisher(t.race, spot.plan.rng);
      }
      const want = spotWanted(spot.plan, minute, _test);
      if (!spot.fisher) {
        if (!want || !spot.person || spot.blockedWhy) continue;
        const walk = !_test && minute - spot.plan.arrive < WALK_IN_WINDOW;
        const why = blocked(t, spot, 3 + spot.extraCast);
        if (why) { spot.blockedWhy = why; log(`[fishers] ${t.name}: spot ${spot.index} dropped: ${why}`); continue; }
        spot.fisher = createFisher(t, spot, walk);
      } else if (!want) goHome(spot.fisher, spotLate(spot.plan, minute), seen);
    }
  }

  function clearTown(t) {
    for (const s of t.spots) if (s.fisher) drop(s.fisher);
    towns.delete(t.p);
  }

  return {
    /**
     * @param {number} dt
     * @param {number[]} camPos world
     * @param {number[]} camRight world
     * @param {(w: number[]) => boolean} inView whether a world point is on screen
     */
    frame(dt, camPos, camRight, inView) {
      batches.length = 0; seats.length = 0;
      clock += dt;
      if (!on()) { for (const t of [...towns.values()]) clearTown(t); return batches; }
      const now = minutes();
      const seen = (f) => {
        const w = world(f.t, f.pos[0], f.pos[1] + 1, f.pos[2]);
        return Math.hypot(w[0] - camPos[0], w[1] - camPos[1], w[2] - camPos[2]) <= FAR_ENOUGH && inView(w);
      };
      const live = new Set();
      for (const p of built()) {
        if (!p?.fishGround || !p.population?.nav || !p.locOrigin) continue;
        live.add(p);
        let t = towns.get(p);
        if (!t) {
          const tr = translation(p);
          const cx = camPos[0] - tr[0] - p.locOrigin[0], cz = camPos[2] - tr[2] - p.locOrigin[2];
          let w = 0, h = 0;
          for (const b of p.fishGround.blocks) { w = Math.max(w, (b.x + 1) * TILE * 16); h = Math.max(h, (b.y + 1) * TILE * 16); }
          if (Math.hypot(Math.max(0, -cx, cx - w), Math.max(0, -cz, cz - h)) > SETUP_RANGE) continue;
          const wait = (p._fishersSeen ??= clock);
          if (clock - wait < SETUP_DELAY_S) continue;
          t = setup(p);
          towns.set(p, t);
        }
        if (dt > 0 || !t.ticked) { tick(t, now, seen); t.ticked = true; }
        const tr = t.tr();
        const camLocal = [camPos[0] - tr[0] - t.lo[0], camPos[1] - tr[1], camPos[2] - tr[2] - t.lo[2]];
        for (const spot of t.spots) {
          const f = spot.fisher;
          if (!f || f.gone) continue;
          const o = step(f, dt, seen);
          if (o && !f.gone) draw(f, o.anim, o.frame, camLocal, camRight);
        }
      }
      for (const t of [...towns.values()]) if (!live.has(t.p)) clearTown(t);
      return batches;
    },
    /** The talk seats of this frame's fishers ({ person, pos }). */
    seats: () => seats,
    owns: (person) => byPerson.has(person),
    alive: (person) => { const f = byPerson.get(person); return !!f && !f.gone && f.state !== S.waiting; },
    /** A fisher killed: gone, and the spot stays empty for the day. */
    kill(person) {
      const f = byPerson.get(person);
      if (!f) return;
      f.spot.plan && (f.spot.plan.shows = false);
      f.dead = true;
      drop(f);
    },
    /** The `fishers` console line for the town nearest the camera. @param {number[]} camPos */
    describe(camPos) {
      let best = null, bestD = Infinity;
      for (const t of towns.values()) {
        const tr = t.tr(), d = Math.hypot(camPos[0] - tr[0] - t.lo[0] - t.ground.W * TILE / 2, camPos[2] - tr[2] - t.lo[2] - t.ground.H * TILE / 2);
        if (d < bestD) { bestD = d; best = t; }
      }
      if (!best) return 'Fishing NPCs: not in a town (or the town is still loading).';
      const lines = [`Fishing NPCs: ${best.name} - ${best.lakes} lake(s), ${best.lakeTiles} water tiles, ${best.spots.length} spot(s), ${best.docks} on docks, ${best.rejected} skipped.${_test ? ' Test mode on.' : ''}`];
      const tr = best.tr(), cl = [camPos[0] - tr[0] - best.lo[0], camPos[2] - tr[2] - best.lo[2]];
      for (const s of best.spots) {
        const dx = s.x - cl[0], dz = s.z - cl[1];
        const hh = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        const plan = s.plan ? (s.plan.shows ? `${hh(s.plan.arrive)}-${hh(s.plan.leave)}` : 'not today') : '-';
        lines.push(`  spot ${s.index}${s.onDeck ? ' (dock)' : ` (lake ${s.lake + 1})`}: ${Math.round(Math.hypot(dx, dz))} away to the ${compass(dx, dz)}, facing ${compass(s.fx, s.fz)}, ${plan}, ${s.blockedWhy ?? (s.fisher ? STATE_NAMES[s.fisher.state] : 'nobody there now')}`);
      }
      return lines.join('\n');
    },
    clear() { for (const t of [...towns.values()]) clearTown(t); },
  };
}

/** Which people fish here: the race the town's walkers use. @param {any} climate @param {number} region */
export const fisherRaceOf = (climate, region) => walkerRace(climate?.people, region);
export { FISHER_ARCHIVES };

/**
 * On screen with the mod's margin (15% past each edge), from column-major projection and view matrices.
 * @param {ArrayLike<number>} proj @param {ArrayLike<number>} view
 */
export function inViewOf(proj, view) {
  return (w) => {
    const vx = view[0] * w[0] + view[4] * w[1] + view[8] * w[2] + view[12];
    const vy = view[1] * w[0] + view[5] * w[1] + view[9] * w[2] + view[13];
    const vz = view[2] * w[0] + view[6] * w[1] + view[10] * w[2] + view[14];
    const vw = view[3] * w[0] + view[7] * w[1] + view[11] * w[2] + view[15];
    const cx = proj[0] * vx + proj[4] * vy + proj[8] * vz + proj[12] * vw;
    const cy = proj[1] * vx + proj[5] * vy + proj[9] * vz + proj[13] * vw;
    const cw = proj[3] * vx + proj[7] * vy + proj[11] * vz + proj[15] * vw;
    if (!(cw > 0)) return false;
    return Math.abs(cx / cw) < 1.3 && Math.abs(cy / cw) < 1.3;
  };
}
