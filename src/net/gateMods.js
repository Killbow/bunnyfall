// @ts-check
import { t } from '../ui/textManager.js';

/**
 * @typedef {{id: string, name: string, epithet: string, el: string, ground: string, names: Readonly<Record<string, string>>,
 *   omen: string, stuff: string}} GateAspect
 * @typedef {{id: string, name: string, text: string, size?: number, hp?: number, slamR?: number, shieldMs?: number,
 *   hit?: number, dmg?: number, groundMs?: number, threatPick?: number, threatDecay?: number, heal?: number, feeds?: number,
 *   legion?: boolean}} GateTrial
 */
export const GATE_FEEDS_MAX = 5;
/** @type {ReadonlyArray<Readonly<GateAspect>>} */
export const GATE_ASPECTS = Object.freeze([
  Object.freeze({
    id: 'burning', name: 'Burning', epithet: 'the Burning', el: 'fire', ground: 'Burning ground',
    names: Object.freeze({ hellfire: 'Hellfire', nova: 'Flame Nova', meteor: 'Meteor of Oblivion', spokes: 'Spokes of Dagon' }),
    omen: 'Dagon\'s fire burns in him.', stuff: 'fire',
  }),
  Object.freeze({
    id: 'rime', name: 'Rime-Wrought', epithet: 'the Rime-Wrought', el: 'frost', ground: 'Rime',
    names: Object.freeze({ hellfire: 'Rimefall', nova: 'Frost Nova', meteor: 'Hailstone of Oblivion', spokes: 'Spokes of Rime' }),
    omen: 'His fire burns cold.', stuff: 'rime',
  }),
  Object.freeze({
    id: 'storm', name: 'Storm-Crowned', epithet: 'the Storm-Crowned', el: 'shock', ground: 'Storm-scorched ground',
    names: Object.freeze({ hellfire: 'Stormfall', nova: 'Thunder Nova', meteor: 'Thunderbolt of Oblivion', spokes: 'Spokes of Storm' }),
    omen: 'Lightning crowns him.', stuff: 'lightning',
  }),
  Object.freeze({
    id: 'venom', name: 'Venom-Blooded', epithet: 'the Venom-Blooded', el: 'poison', ground: 'Venom',
    names: Object.freeze({ hellfire: 'Venomfall', nova: 'Venom Nova', meteor: 'Plague Star of Oblivion', spokes: 'Spokes of Venom' }),
    omen: 'Venom runs in his veins.', stuff: 'venom',
  }),
]);

/** @type {ReadonlyArray<Readonly<GateTrial>>} */
export const GATE_TRIALS = Object.freeze([
  Object.freeze({ id: 'colossal', name: 'Colossal', text: 'Larger and tougher, with a wider Ground Slam', size: 1.25, hp: 1.25, slamR: 8.5 }),
  Object.freeze({ id: 'unyielding', name: 'Unyielding', text: 'His ward lasts twice as long, and blows on him deal 15% less', shieldMs: 6000, hit: 0.85 }),
  Object.freeze({ id: 'vengeful', name: 'Vengeful', text: 'His blows and his ground deal 25% more', dmg: 1.25 }),
  Object.freeze({ id: 'scarring', name: 'Scarring', text: 'Ground Slam and Crushing Leap scar the floor, and his ground lasts 50% longer', groundMs: 1.5 }),
  Object.freeze({ id: 'grudge', name: 'Grudge-Bearer', text: 'He hunts whoever hurts him most', threatPick: 0.85, threatDecay: 0 }),
  Object.freeze({ id: 'soulhungry', name: 'Soul-Hungry', text: 'Each challenger who falls heals him 3%', heal: 0.03, feeds: GATE_FEEDS_MAX }),
  Object.freeze({ id: 'favoured', name: 'Dagon\'s Favoured', text: 'Hellfire and meteors from the first phase, the Spokes from the second' }),
  Object.freeze({ id: 'echoing', name: 'Echoing', text: 'Every meteor falls twice' }),
  Object.freeze({ id: 'legion', name: 'Legion-Lord', text: 'His Imps, Atronachs and Ward-Bearers fight beside him', legion: true }),
]);
export const GATE_TRIALS_A_DAY = 2;

const ASPECT_BY_ID = new Map(GATE_ASPECTS.map((a) => [a.id, a]));
const TRIAL_BY_ID = new Map(GATE_TRIALS.map((t) => [t.id, t]));
export const gateAspectOf = (id) => ASPECT_BY_ID.get(id) ?? null;
export const gateTrialOf = (id) => TRIAL_BY_ID.get(id) ?? null;

/**
 * @param {unknown} md
 * @returns {{aspect: Readonly<GateAspect>, trials: Readonly<GateTrial>[]}}
 */
export function readGateMods(md) {
  const ids = Array.isArray(md) ? md.filter((x) => typeof x === 'string') : [];
  const aspect = ids.map(gateAspectOf).find(Boolean) ?? GATE_ASPECTS[0];
  const trials = [];
  for (const id of ids) { const t = gateTrialOf(id); if (t && !trials.includes(t)) trials.push(t); }
  return { aspect, trials };
}

export function validGateMods(md) {
  if (md == null) return null;
  if (!Array.isArray(md) || md.length > GATE_TRIALS_A_DAY + 1) return undefined;
  if (!md.every((x) => typeof x === 'string' && (ASPECT_BY_ID.has(x) || TRIAL_BY_ID.has(x)))) return undefined;
  if (md.filter((x) => ASPECT_BY_ID.has(x)).length > 1) return undefined;
  return [...md];
}

export function gateModsWords(md) {
  const { aspect, trials } = readGateMods(md);
  return trials.length ? `${aspect.epithet} - ${trials.map((t) => t.name).join(', ')}` : aspect.epithet;
}

/** @typedef {{id: string, name: string, line: string, tip: string, bit: number}} GatePortent */
/**
 * @param {string} id
 * @param {number} bit
 * @param {() => string} name
 * @param {() => string} line
 * @param {() => string} tip
 */
const portentRow = (id, bit, name, line, tip) => /** @type {Readonly<GatePortent>} */ (Object.freeze(Object.defineProperties({ id, bit }, {
  name: { enumerable: true, get: name }, line: { enumerable: true, get: line }, tip: { enumerable: true, get: tip },
})));
/** @type {ReadonlyArray<Readonly<GatePortent>>} */
export const GATE_PORTENTS = Object.freeze([
  portentRow('vanguard', 1, () => t('gate.portent.vanguard.name', 'The Vanguard'), () => t('gate.portent.vanguard.line', 'His vanguard holds the approach.'),
    () => t('gate.portent.vanguard.tip', 'Clear both platforms to open the way to him.')),
  portentRow('sunder', 2, () => t('gate.portent.sunder.name', 'The Sundering'), () => t('gate.portent.sunder.line', 'He tears in two at the second phase.'),
    () => t('gate.portent.sunder.tip', 'Bring both halves down within 20 seconds of each other.')),
  portentRow('captive', 4, () => t('gate.portent.captive.name', 'The Captive'), () => t('gate.portent.captive.line', 'A knight of the Covenant lies chained in the Pen.'),
    () => t('gate.portent.captive.tip', 'Free the knight to ward off one Reckoning.')),
]);
export const GATE_DIRE = Object.freeze(['vanguard', 'sunder']);
export const gateDireLine = () => t('gate.portent.dire.line', 'Dagon\'s Breach runs deep.');
export const GATE_PORTENTS_MAX = 2;
const PORTENT_BY_ID = new Map(GATE_PORTENTS.map((p) => [p.id, p]));
export const portentOf = (id) => PORTENT_BY_ID.get(id) ?? null;
export const portentBits = (pt) => (Array.isArray(pt) ? pt.reduce((m, id) => m | (PORTENT_BY_ID.get(id)?.bit ?? 0), 0) : 0);

/**
 * @param {unknown} pt
 * @returns {ReadonlyArray<string>|null|undefined}
 */
export function validGatePortents(pt) {
  if (pt == null) return null;
  if (!Array.isArray(pt) || pt.length < 1 || pt.length > GATE_PORTENTS_MAX) return undefined;
  if (!pt.every((id) => typeof id === 'string' && PORTENT_BY_ID.has(id)) || new Set(pt).size !== pt.length) return undefined;
  const ordered = GATE_PORTENTS.map((p) => p.id).filter((id) => pt.includes(id));
  if (ordered.length === 2 && !(ordered[0] === GATE_DIRE[0] && ordered[1] === GATE_DIRE[1])) return undefined;
  return Object.freeze(ordered);
}
export const hasPortent = (pt, id) => Array.isArray(pt) && pt.includes(id);
export const gatePortentsWords = (pt) => (validGatePortents(pt) ?? []).map((id) => PORTENT_BY_ID.get(id).name).join(' · ');
export const CAPTIVE_NAMES = Object.freeze([
  () => t('gate.captive.evrard', 'Sir Evrard'), () => t('gate.captive.lysandre', 'Dame Lysandre'), () => t('gate.captive.gaelan', 'Sir Gaelan'),
  () => t('gate.captive.tavia', 'Dame Tavia'), () => t('gate.captive.aldric', 'Sir Aldric'), () => t('gate.captive.ysolde', 'Dame Ysolde'),
  () => t('gate.captive.corvin', 'Sir Corvin'), () => t('gate.captive.marisse', 'Dame Marisse'),
]);
export const CAPTIVE_DAMES = Object.freeze([false, true, false, true, false, true, false, true]);
