// Registries for enemies past the classic MobileTypes: an id is an enemy exactly when a mod registered a career
// template for it. It imports nothing, so the enemy table and the entity builder both read it without a cycle.

/** `kind` says whether the enemy is a class or a monster when its id cannot: classic ids mark a class with bit 128,
 *  which ids past the classic range (the bestiary kit's 3200-3583) carry or not by chance.
 *  @typedef {{ name: string, load: (fetchBytes: Function) => Promise<object|null>, kind?: 'class'|'monster' }} CustomCareerTemplate */

/** @type {Map<number, CustomCareerTemplate>} */
const _careers = new Map();

// A later registration for the same id overwrites an earlier one.
export function registerCustomCareerTemplate(enemyId, template) {
  if (!Number.isInteger(enemyId) || typeof template?.load !== 'function') throw new Error(`registerCustomCareerTemplate: ${enemyId} needs a template with load()`);
  const kind = template.kind === 'class' || template.kind === 'monster' ? template.kind : undefined;
  _careers.set(enemyId, Object.freeze({ name: String(template.name ?? ''), load: template.load, ...(kind ? { kind } : {}) }));
}

/** Whether an id is a class enemy: its registered kind, else classic's bit 128 (DFU IsClassEnemyId).
 *  @param {number} id */
export const isClassEnemy = (id) => { const k = _careers.get(Number(id))?.kind; return k ? k === 'class' : (id & 128) !== 0; };

export const customCareerTemplate = (enemyId) => _careers.get(Number(enemyId)) ?? null;

export const customEnemyIds = () => [..._careers.keys()].sort((a, b) => a - b);

/** @type {Array<(enemyId: number) => (string|null|undefined)>} */
const _names = [];
// The last registered provider is asked first and passes on ids it does not know.
export function registerCustomEnemyName(fn) {
  if (typeof fn !== 'function') throw new Error('registerCustomEnemyName: a function of the enemy id');
  _names.unshift(fn);
}

export function customEnemyName(enemyId) {
  for (const fn of _names) {
    const n = fn(Number(enemyId));
    if (typeof n === 'string' && n !== '') return n;
  }
  return null;
}

export function clearCustomEnemies() { _careers.clear(); _names.length = 0; }
