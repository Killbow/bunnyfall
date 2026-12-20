// @ts-check
// Storyforge project permissions (docs/archive/renaissance/STORYFORGE.md): who may do what inside one project. Shared by the
// client (what to offer) and the account service (what to allow, checked inside each write). A capability is scoped to
// its project and never implies a staff role; this law takes no staff flags at all.
// A project is { owner, members: { [accountId]: { role?: string, caps?: string[] } } }.

export const SF_CAPS = Object.freeze(['view', 'edit', 'test', 'direct', 'publish', 'members']);
export const SF_ROLES = Object.freeze({
  editor: Object.freeze(['view', 'edit', 'test']),
  director: Object.freeze(['view', 'test', 'direct']),
  tester: Object.freeze(['view', 'test']),
  publisher: Object.freeze(['view', 'test', 'publish']),
  manager: Object.freeze(['view', 'edit', 'test', 'direct', 'publish', 'members']),
});
export const SF_MEMBERS_MAX = 12;

const known = (/** @type {unknown} */ c) => typeof c === 'string' && SF_CAPS.includes(c);
const idOk = (/** @type {unknown} */ id) => typeof id === 'string' && id.length > 0 && id.length <= 64;

/** The capabilities an account holds in a project: all for the owner, its role's or listed ones for a member. */
export function capsOf(/** @type {any} */ project, /** @type {unknown} */ who) {
  if (!project || !idOk(who)) return new Set();
  if (who === project.owner) return new Set(SF_CAPS);
  const m = project.members && Object.hasOwn(project.members, /** @type {string} */ (who)) ? project.members[/** @type {string} */ (who)] : null;
  if (!m) return new Set();
  const listed = Array.isArray(m.caps) ? m.caps : (typeof m.role === 'string' && Object.hasOwn(SF_ROLES, m.role) ? SF_ROLES[/** @type {keyof typeof SF_ROLES} */ (m.role)] : []);
  return new Set(listed.filter(known));
}

export const may = (/** @type {any} */ project, /** @type {unknown} */ who, /** @type {string} */ cap) => capsOf(project, who).has(cap);

/**
 * Whether actor may give target exactly these capabilities. Only a holder of 'members' grants, never more than it
 * holds itself, never to the owner or to itself, and never past the member limit. Returns null when allowed, else why.
 */
export function grantRefusal(/** @type {any} */ project, /** @type {unknown} */ actor, /** @type {unknown} */ target, /** @type {unknown} */ caps) {
  if (!project || !idOk(actor) || !idOk(target) || !Array.isArray(caps)) return 'body';
  if (!caps.every(known)) return 'unknown-capability';
  const mine = capsOf(project, actor);
  if (!mine.has('members')) return 'not-allowed';
  if (target === project.owner || target === actor) return 'not-allowed';
  if (caps.some((c) => !mine.has(c))) return 'escalation';
  const isNew = !(project.members && Object.hasOwn(project.members, /** @type {string} */ (target)));
  if (isNew && caps.length && Object.keys(project.members ?? {}).length >= SF_MEMBERS_MAX) return 'full';
  return null;
}

/** Only the owner hands the project on, and only to a current member. Returns null when allowed, else why. */
export function transferRefusal(/** @type {any} */ project, /** @type {unknown} */ actor, /** @type {unknown} */ to) {
  if (!project || !idOk(actor) || !idOk(to)) return 'body';
  if (actor !== project.owner) return 'not-allowed';
  if (to === actor || !(project.members && Object.hasOwn(project.members, /** @type {string} */ (to)))) return 'not-member';
  return null;
}

/** A member leaves, or is removed by a holder of 'members' who holds every capability the member has. */
export function removeRefusal(/** @type {any} */ project, /** @type {unknown} */ actor, /** @type {unknown} */ target) {
  if (!project || !idOk(actor) || !idOk(target)) return 'body';
  if (target === project.owner) return 'not-allowed';
  if (!(project.members && Object.hasOwn(project.members, /** @type {string} */ (target)))) return 'not-member';
  if (actor === target) return null;
  const mine = capsOf(project, actor);
  if (!mine.has('members')) return 'not-allowed';
  if ([...capsOf(project, target)].some((c) => !mine.has(c))) return 'escalation';
  return null;
}
