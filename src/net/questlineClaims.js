// @ts-check
// Shared by the client's line registry and server-account/src/questlines.js; the service pays only witnessed steps.

export const QL_WITNESS_KINDS = Object.freeze(['rite', 'breach', 'redoubt', 'redoubts3', 'valkynaz', 'hour', 'serpent', 'star', 'stars3', 'ketch']);

export const QL_SERVICE_LINES = Object.freeze({
  burningDoors: Object.freeze({ steps: 5, witness: Object.freeze({ 2: 'rite', 3: 'breach' }), title: 'doorwarden', titleAt: 3 }),
  covensHoard: Object.freeze({ steps: 3, witness: Object.freeze({}), title: 'covenbane', titleAt: 2, after: 'burningDoors', key: Object.freeze({ at: 2, choice: 'keep' }) }),
  weirRoad: Object.freeze({ steps: 4, witness: Object.freeze({ 0: 'redoubt', 1: 'redoubts3', 2: 'valkynaz' }), title: 'weirwalker', titleAt: 2 }),
  hourThatWasNot: Object.freeze({ steps: 2, witness: Object.freeze({ 1: 'hour' }), title: 'hourwitness', titleAt: 1 }),
  oldCoil: Object.freeze({ steps: 3, witness: Object.freeze({ 2: 'serpent' }), title: 'satakalwitness', titleAt: 2 }),
  thirteenthFrostfall: Object.freeze({ steps: 4, witness: Object.freeze({ 0: 'star', 2: 'stars3' }), title: 'starwarden', titleAt: 2 }),
  skyKetch: Object.freeze({ steps: 4, witness: Object.freeze({ 2: 'ketch' }), title: 'skyfarer', titleAt: 2 }),
});

export const QL_TITLES = Object.freeze(Object.values(QL_SERVICE_LINES).map((l) => l.title));

export const qlTitleBit = (title) => { const i = QL_TITLES.indexOf(title); return i < 0 ? 0 : 1 << i; };

const CHOICE_RE = /^[a-z]{1,16}$/;
export const QL_PHASES = Object.freeze(['open', 'end']);

/**
 * @param {any} body
 * @returns {{ line: string, step: number, phase: 'open'|'end', choice: string|null } | null}
 */
export function qlClaimOf(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { line, step, phase, choice } = body;
  if (typeof line !== 'string' || !Object.hasOwn(QL_SERVICE_LINES, line)) return null;
  if (!Number.isSafeInteger(step) || step < 0 || step >= QL_SERVICE_LINES[line].steps) return null;
  if (!QL_PHASES.includes(phase)) return null;
  if (choice !== undefined && choice !== null && (typeof choice !== 'string' || !CHOICE_RE.test(choice))) return null;
  return { line, step, phase, choice: choice ?? null };
}

export function qlStepClaimed(line, step) {
  const l = QL_SERVICE_LINES[line];
  if (!l) return false;
  return Object.hasOwn(l.witness, step) || l.titleAt === step || l.key?.at === step;
}
