// @ts-check
// Storyforge variable scopes (docs/archive/renaissance/STORYFORGE.md). A project keeps its state in four scopes: scene (memory
// of one play session, never stored), run (one adventure instance), campaign (a chain of runs) and character (one
// player character). A world binding reads a world moment (quests/momentLaw.js) and is read-only, except for moment
// keys the publisher was allowed to set. Scope ids follow the poi_state_vars form: run:<id>, camp:<id>, char:<id>.

import { momentKeyOk } from '../../quests/momentLaw.js';
import { varsRead } from '../../poi/poiDmCore.js';

export const SF_SCOPES = Object.freeze(['scene', 'run', 'campaign', 'character']);
export const SF_WORLD = 'world';

const PREFIX = Object.freeze({ run: 'run', campaign: 'camp', character: 'char' });
const ID_OF = Object.freeze({ run: 'run', campaign: 'campaign', character: 'char' });

/** @param {any} doc @param {string} key */
export const sfVarOf = (doc, key) => (Array.isArray(doc?.variables) ? doc.variables.find((/** @type {any} */ v) => v?.key === key) : undefined);

/** Whether a variable reads a world moment; only through a well-formed moment key. @param {any} v */
export const isWorldBinding = (v) => v?.scope === SF_WORLD && momentKeyOk(v.bind);

/**
 * Where a variable's value is kept: 'scene' (memory only), a scope id, `world:<moment key>`, or null when the scope is
 * unknown or the id it needs was not given.
 * @param {any} v @param {{ run?: string, campaign?: string, char?: string }} ids
 */
export function scopeIdOf(v, ids) {
  if (v?.scope === 'scene') return 'scene';
  if (v?.scope === SF_WORLD) return isWorldBinding(v) ? `world:${v.bind}` : null;
  const prefix = PREFIX[/** @type {keyof typeof PREFIX} */ (v?.scope)];
  if (!prefix) return null;
  const id = ids?.[ID_OF[/** @type {keyof typeof ID_OF} */ (v.scope)]];
  return typeof id === 'string' && id ? `${prefix}:${id}` : null;
}

/** Whether the account service holds the value, so it can read it when it settles a run. @param {any} v */
export const keptByService = (v) => v?.scope === 'run' || v?.scope === 'campaign' || v?.scope === 'character' || isWorldBinding(v);

/** Whether the service can judge a condition: it reads only values the service holds, never scene state. @param {any} doc @param {any} c */
export const readsOnlyKept = (doc, c) => [...varsRead(c)].every((k) => keptByService(sfVarOf(doc, k)));

/**
 * Why a write to this variable is refused, or null. World bindings are read-only unless their moment key is in allow.
 * @param {any} v @param {{ run?: string, campaign?: string, char?: string }} ids @param {readonly string[]} [allow]
 */
export function writeRefusal(v, ids, allow = []) {
  if (!v) return 'unknown';
  if (v.scope === SF_WORLD) return isWorldBinding(v) && allow.includes(v.bind) ? null : 'world';
  return scopeIdOf(v, ids) ? null : 'no-scope';
}
