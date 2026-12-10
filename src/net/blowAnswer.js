// @ts-check
// The answer to a blow on an enemy another player runs: what the blow did after the enemy's Ward, its resistance, and
// the split between fighters. The enemy's owner sends it to the striker on a hit frame as `an`, the way a kill notice
// travels. The striker's game shows its number, labels, and Combat tab lines from it.
import { captureNotes, tellCombatNote } from '../combat/core/combatNotes.js';
import { ATTUNE_MOST } from '../combat/balance/spellArmor.js';
import { PARTY_ME } from '../party/partyScale.js';
import { showFoeDamage, foeHeadPos } from '../ui/spellFeedbackIndicators.js';
import { foeTitle } from '../characters/foeTitle.js';
import { enemyDisplayName } from '../characters/enemyBasics.js';

export const BLOW_ANSWER_MAX = 1_000_000;
const KINDS = Object.freeze(['spell', 'melee', 'arrow']);
const CHANGES = Object.freeze(['add', 'switch', 'shed']);
const WARD_KIND_RE = /^[a-z]{1,12}$/;
const STACKS_MAX = 9;
const amount = (/** @type {unknown} */ n) => Math.max(0, Math.min(BLOW_ANSWER_MAX, Math.round(Number(n) || 0)));
const isElement = (/** @type {unknown} */ el) => Number.isInteger(el) && /** @type {number} */ (el) >= 0 && /** @type {number} */ (el) <= 4;

/** The `an` fields for one blow's note, or null when the blow did nothing worth telling.
 * @param {any} note the owner's 'hit' note @param {unknown} [q] the blow's sequence number on the striker's frame */
export function blowAnswerFields(note, q = null) {
  const kn = KINDS.indexOf(note?.kind);
  if (kn < 0) return null;
  const spell = kn === 0;
  /** @type {Record<string, any>} */
  const out = { d: amount(note.dealt) };
  if (kn > 0) out.kn = kn;
  if (Number.isSafeInteger(q) && /** @type {number} */ (q) > 0) out.q = q;
  if (spell && isElement(note.element)) out.el = note.element;
  if (note.round) out.rd = 1;
  const rs = spell ? Math.max(0, Math.min(100, Math.round((Number(note.resisted) || 0) * 100))) : 0;
  if (rs > 0) out.rs = rs;
  const w = note.ward;
  if (w?.ward > 0) {
    out.wd = Math.max(1, amount(w.ward));
    if (w.wardX >= 2) out.wx = 1;
    if (w.broke) out.wb = 1;
    if (typeof w.wardKind === 'string' && WARD_KIND_RE.test(w.wardKind)) out.wk = w.wardKind;
  }
  const a = note.attune, change = CHANGES.indexOf(a?.change);
  if (change >= 0 && isElement(a.el) && Number.isInteger(a.n) && a.n >= 0 && a.n <= STACKS_MAX) out.at = [change, a.el, a.n];
  return out.d > 0 || out.rs || out.wd || out.at ? out : null;
}

/** Reads an `an` field back into the parts of a 'hit' note, or null for one outside the bounds.
 * @param {any} an */
export function blowAnswerOf(an) {
  if (!an || typeof an !== 'object' || Array.isArray(an)) return null;
  const int = (/** @type {unknown} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Number.isInteger(v) && /** @type {number} */ (v) >= lo && /** @type {number} */ (v) <= hi;
  const flag = (/** @type {unknown} */ v) => v === undefined || v === 1;
  if (!int(an.d, 0, BLOW_ANSWER_MAX) || !(an.kn === undefined || int(an.kn, 1, 2))) return null;
  if (!(an.q === undefined || (Number.isSafeInteger(an.q) && an.q > 0)) || !(an.el === undefined || isElement(an.el))) return null;
  if (!flag(an.rd) || !flag(an.wx) || !flag(an.wb) || !(an.rs === undefined || int(an.rs, 1, 100))) return null;
  if (!(an.wd === undefined || int(an.wd, 1, BLOW_ANSWER_MAX)) || !(an.wk === undefined || (typeof an.wk === 'string' && WARD_KIND_RE.test(an.wk)))) return null;
  if (an.wd === undefined && (an.wx !== undefined || an.wb !== undefined || an.wk !== undefined)) return null;
  const at = an.at;
  if (!(at === undefined || (Array.isArray(at) && at.length === 3 && int(at[0], 0, CHANGES.length - 1) && isElement(at[1]) && int(at[2], 0, STACKS_MAX)))) return null;
  const kind = KINDS[an.kn ?? 0];
  if (kind !== 'spell' && (an.el !== undefined || an.rs !== undefined)) return null;
  return {
    kind, q: an.q ?? null, element: an.el ?? null, round: an.rd === 1, dealt: an.d, resisted: (an.rs ?? 0) / 100,
    ward: an.wd ? { ward: an.wd, wardX: an.wx === 1 ? 2 : 1, broke: an.wb === 1, wardKind: an.wk ?? 'ward' } : null,
    attune: at ? { change: CHANGES[at[0]], el: at[1], n: Math.min(ATTUNE_MOST, at[2]) } : null,
  };
}

/** The owner's side: runs a peer's blow and sends one answer for each blow of that peer told while it ran. A blow
 *  that told nothing (a city guard's) is answered with the health it took.
 * @param {{ from: any, q?: unknown, entity?: any, kind?: string, element?: number|null, round?: boolean }} blow
 * @param {() => void} run @param {(an: Record<string, any>) => void} send */
export function answerPeerBlow({ from, q = null, entity = null, kind = 'melee', element = null, round = false }, run, send) {
  const before = Number(entity?.health);
  const notes = captureNotes(run).filter((n) => n?.type === 'hit' && n.peer && !n.ally && String(n.by) === String(from));
  if (!notes.length && entity && Number.isFinite(before)) {
    const lost = before - Math.max(0, Number(entity.health) || 0);
    if (lost > 0) notes.push({ kind, element, round, dealt: lost });
  }
  for (const n of notes) {
    const an = blowAnswerFields(n, q);
    if (an) send(an);
  }
}

/** The striker's side: shows an answered blow as a blow on an enemy this game runs is shown.
 * @param {any} foe this game's copy of the enemy @param {any} an @returns {boolean} */
export function landBlowAnswer(foe, an) {
  const a = blowAnswerOf(an);
  if (!a || !foe?.entity) return false;
  tellCombatNote({ type: 'hit', by: PARTY_ME, peer: false, ally: false, kind: a.kind, element: a.element, round: a.round, cast: a.kind === 'spell' ? a.q : null,
    whole: false, dealt: a.dealt, resisted: a.resisted, attune: a.attune, ward: a.ward, foe, name: foeTitle(foe.entity, enemyDisplayName(foe.mobileType)) ?? '' });
  if (a.kind === 'spell') showFoeDamage(a.dealt, 'health', foeHeadPos(foe));
  return true;
}
