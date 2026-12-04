// @ts-check
// BUNNYFALL: the Merchant's Counter's customers in the room. One at a time, the resident the shift's seed deals
// (patronOf, as a patron sale does) walks from the home's landing to stand in front of the trader, faces it while the
// haggle lasts, and on leaving walks back to the door and is gone. A creature kind keeps that resident's body; dressing
// it is a later art task. With the town not loaded, a generic townsperson walks in. Drawn through the room's traveller
// sprites (world/travellerSprites.js), as the living world's own indoor people are (livingIndoors.js).
import { patronOf } from '../../systems/livingWorld/patrons.js';
import { INDOOR_WALK_SPEED } from '../../systems/livingWorld/livingIndoors.js';
import { PERSON_TEXTURES, PERSON_FACE_RECORDS } from '../../characters/mobilePerson.js';

/** How far in front of the trader a customer stands, in metres. */
export const COUNTER_STAND_M = 1.2;
// The floor is looked for this far above and below a point.
const FLOOR_UP_M = 0.5, FLOOR_REACH_M = 3;

/** @param {number} res a generic townsperson, the same one for the same seed */
function townsperson(res) {
  const seed = res >>> 0, female = (seed & 1) === 1;
  const set = female ? PERSON_TEXTURES.Breton.female : PERSON_TEXTURES.Breton.male;
  const faces = female ? PERSON_FACE_RECORDS.Breton.female : PERSON_FACE_RECORDS.Breton.male;
  const variant = (seed >>> 1) % set.length;
  return { id: `counter:${seed}`, roll: 'h', guard: false, name: '', sex: female ? 'female' : 'male', race: 'Breton', variant,
    archive: set[variant], face: faces[variant], cls: null, job: 'commoner' };
}

/** Who a customer of the seed `res` is: the resident patronOf deals from the town, else a generic townsperson. The
 *  street at a market stall (counterStreet.js) dresses its customers the same way. @param {number} res @param {any[]} residents */
export function counterCustomerLook(res, residents) {
  let resident = null;
  try { resident = patronOf(res, residents ?? []); } catch { resident = null; }
  return resident ?? townsperson(res);
}

/**
 * @param {{ sprites: any, residents: () => any[], door: () => number[] | null, counter: () => number[] | null, collider: () => any }} deps
 */
export function createCounterCustomers(deps) {
  /** @type {{ res: any, kind: string, phase: 'wait' | 'in' | 'stand' | 'out', from: number[], to: number[], t: number, dur: number, yaw: number, feet: number[], happy: boolean } | null} */
  let c = null;

  const floorOf = (/** @type {number[]} */ p) => {
    let d = NaN;
    try { d = Number(deps.collider()?.raycast?.([p[0], p[1] + FLOOR_UP_M, p[2]], [0, -1, 0], FLOOR_REACH_M)); } catch { d = NaN; }
    return Number.isFinite(d) ? [p[0], p[1] + FLOOR_UP_M - d, p[2]] : [p[0], p[1], p[2]];
  };
  const walk = (/** @type {NonNullable<typeof c>} */ s, /** @type {number[]} */ from, /** @type {number[]} */ to) => {
    s.from = from; s.to = to; s.t = 0; s.feet = [...from];
    s.dur = Math.hypot(to[0] - from[0], to[2] - from[2]) / INDOOR_WALK_SPEED;
    if (s.dur > 0) s.yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
  };
  const facing = (/** @type {NonNullable<typeof c>} */ s) => {
    const counter = deps.counter();
    if (counter) s.yaw = Math.atan2(counter[0] - s.feet[0], counter[2] - s.feet[2]);
  };
  // The customer's walk in begins once the room knows both its door and its trader (the home's pieces land late).
  function begin(/** @type {NonNullable<typeof c>} */ s) {
    const door = deps.door(), counter = deps.counter();
    if (!door || !counter) return;
    const dx = door[0] - counter[0], dz = door[2] - counter[2], d = Math.hypot(dx, dz);
    // In front of the trader is the side its customers come from: toward the door.
    const ux = d > 1e-6 ? dx / d : 0, uz = d > 1e-6 ? dz / d : 1;
    const to = floorOf([counter[0] + ux * COUNTER_STAND_M, counter[1], counter[2] + uz * COUNTER_STAND_M]);
    s.phase = 'in';
    walk(s, floorOf(door), to);
    if (!(s.dur > 0)) { s.phase = 'stand'; facing(s); }
  }

  return {
    /** A customer walks in: the resident the seed deals from the town, or a generic townsperson. */
    arrive(/** @type {number} */ res, /** @type {string} */ kind) {
      let residents = [];
      try { residents = deps.residents() ?? []; } catch { residents = []; }
      c = { res: counterCustomerLook(res, residents), kind, phase: 'wait', from: [0, 0, 0], to: [0, 0, 0], t: 0, dur: 0, yaw: 0, feet: [0, 0, 0], happy: false };
      begin(c);
    },
    /** The customer leaves, back to the door. */
    leave(/** @type {boolean} */ happy) {
      if (!c) return;
      const door = deps.door();
      if (c.phase === 'wait' || !door) { c = null; return; }
      c.happy = !!happy; c.phase = 'out';
      walk(c, [...c.feet], floorOf(door));
      if (!(c.dur > 0)) c = null;
    },
    clear() { c = null; deps.sprites.clear(); },
    frame(/** @type {number} */ dt) {
      if (!c) return;
      if (c.phase === 'wait') { begin(c); return; }
      if (c.phase === 'stand') { facing(c); return; }
      c.t = Math.min(c.dur, c.t + Math.max(0, dt || 0));
      const k = c.dur > 0 ? c.t / c.dur : 1;
      for (let i = 0; i < 3; i++) c.feet[i] = c.from[i] + (c.to[i] - c.from[i]) * k;
      if (k < 1) return;
      if (c.phase === 'out') { c = null; return; }
      c.phase = 'stand'; facing(c);
    },
    /** Same arguments as the living world's indoor drawBodies. Places the customer, then draws their body. */
    draw(/** @type {any} */ canvas, /** @type {any} */ proj, /** @type {any} */ view, /** @type {number[]} */ eye, /** @type {number} */ dt) {
      const list = c && c.phase !== 'wait' ? [{ key: `counter:${c.res.id}`, res: c.res, feet: c.feet, yaw: c.yaw, moving: c.phase === 'in' || c.phase === 'out',
        distM: eye ? Math.hypot(c.feet[0] - eye[0], c.feet[2] - eye[2]) : 0, talk: false }] : [];
      deps.sprites.sync(list, { dt, eye, ground: true });
      deps.sprites.drawBodies?.(canvas, proj, view, eye, dt);
    },
    /** The customer's billboards, drawn on the room's billboard pass. */
    batches: () => (c ? deps.sprites.batches() : []),
    standing: () => c?.phase === 'stand',
  };
}
