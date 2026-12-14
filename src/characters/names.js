// @ts-check

export const LIKE_REACTION = 10;

export const STRANGER_TITLES = Object.freeze({
  male: Object.freeze(['Sir', 'Master']),
  female: Object.freeze(['Lady', 'Mistress']),
});

export const NAME_PART_MAX = 20;
// The whole name, first and last with the space, as others see it online: equal to NAME_MAX in src/net/wire.js, which
// the account service enforces (tools/names.test.mjs checks they agree). A longer name would be refused online.
export const NAME_FULL_MAX = 24;

export const cleanNamePart = (s) => String(s ?? '').replace(/[<>%{}"\\$]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_PART_MAX);

export const fullName = (first, last) => [cleanNamePart(first), cleanNamePart(last)].filter(Boolean).join(' ');

/** Whether a first and last name fit together. @param {unknown} first @param {unknown} last */
export const nameFits = (first, last) => fullName(first, last).length <= NAME_FULL_MAX;
/** How many more characters the whole name may take (negative when over). @param {unknown} first @param {unknown} last */
export const nameRoomLeft = (first, last) => NAME_FULL_MAX - fullName(first, last).length;

/** A drawn name that fits NAME_FULL_MAX: the High Elf banks can join a 25-letter name, so it draws again, and keeps
 *  the first name alone if no draw fits. @param {() => string} draw @param {number} [tries] */
export function fittingName(draw, tries = 40) {
  let name = '';
  for (let i = 0; i < tries; i++) {
    name = String(draw() ?? '').trim();
    if (name.length <= NAME_FULL_MAX) return name;
  }
  return splitName(name).first.slice(0, NAME_FULL_MAX);
}

export function splitName(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? '', last: parts.slice(1).join(' ') };
}

export const needsNames = (entity) => !!entity && entity.chargenDone === true && !cleanNamePart(entity.firstName);

export function setNames(entity, first, last) {
  const f = cleanNamePart(first), l = cleanNamePart(last);
  if (!entity || !f || !nameFits(f, l)) return false;
  entity.firstName = f;
  entity.lastName = l;
  entity.name = fullName(f, l);
  return true;
}

export const firstNameOf = (entity) => cleanNamePart(entity?.firstName) || splitName(entity?.name).first;
export const lastNameOf = (entity) => (cleanNamePart(entity?.firstName) ? cleanNamePart(entity?.lastName) : splitName(entity?.name).last);

export function strangerTitle(entity, roll = Math.random) {
  const list = STRANGER_TITLES[entity?.gender === 'male' ? 'male' : 'female'];
  return list[Math.min(list.length - 1, Math.floor(roll() * list.length))];
}

export function spokenName(entity, reaction, roll = Math.random) {
  if (Number(reaction) >= LIKE_REACTION) return firstNameOf(entity);
  const last = lastNameOf(entity);
  const title = strangerTitle(entity, roll);
  return last ? `${title} ${last}` : title;
}
