// @ts-check
import { bunnyGuildOfKey, bunnyGuildOfFaction } from './bunnyGuilds.js';
import { isChildNPCTexture } from '../characters/staticNpc.js';
import { t } from '../ui/textManager.js';
import { bunnyMembershipOf, bunnyRepOf, joinBunnyGuild, leaveBunnyGuild, reviewBunnyRank, bunnyJoinRep, BUNNY_RANK_CEILING } from './bunnyMembership.js';
import { RANK_REQ_REPUTATION } from './guildFactions.js';

/**
 * @param {Array<{ textureArchive?: number, textureRecord?: number, bunnyClerk?: string }>} people
 * @param {string | null | undefined} key
 * @returns {boolean}
 */
export function markBunnyClerk(people, key) {
  if (!bunnyGuildOfKey(key)) return false;
  const clerk = people.find((pn) => !isChildNPCTexture(pn.textureArchive ?? -1, pn.textureRecord ?? -1));
  if (!clerk) return false;
  clerk.bunnyClerk = /** @type {string} */ (key);
  return true;
}

const CLERK_FLAT = Object.freeze({ archive: 182, record: 0 });

/**
 * @param {Array<any>} people
 * @param {string | null | undefined} key
 * @param {Array<[number, number, number]>} [spots]
 * @returns {any | null}
 */
export function ensureBunnyClerk(people, key, spots = []) {
  if (!bunnyGuildOfKey(key)) return null;
  markBunnyClerk(people, key);
  let clerk = people.find((pn) => pn.bunnyClerk === key) ?? null;
  if (!clerk) {
    const base = people[0] ?? null;
    const at = base ? [base.x + 0.8, base.y, base.z] : spots[0] ?? null;
    if (!at) return null;
    clerk = {
      ...(base ?? {}), x: at[0], y: at[1], z: at[2], textureArchive: CLERK_FLAT.archive, textureRecord: CLERK_FLAT.record,
      drawArchive: undefined, drawRecord: undefined, factionID: 0, flags: 0, questBehaviour: null, bunnyClerk: /** @type {string} */ (key),
    };
    people.push(clerk);
  }
  // Keeps the clerk on the floor at every hour; a house's people go home at night.
  clerk.active = true;
  return clerk;
}

export const bunnyClerkName = (/** @type {string} */ key) => {
  const g = bunnyGuildOfKey(key);
  return g ? t('bguild.clerk', '{guild} Clerk', { guild: g.name }) : null;
};

/**
 * @param {string} key
 * @param {any} entity
 * @param {(view: { lines: string[], options: any[] }) => void} show
 * @param {((key: string, ctx: { member: { rank: number } | null, again: (note?: string) => void }) => any[]) | null} [services]
 * @param {string | null} [note]
 */
export function openBunnyHall(key, entity, show, services = null, note = null) {
  const g = bunnyGuildOfKey(key);
  if (!g) return false;
  const rose = reviewBunnyRank(entity, key);
  const m = bunnyMembershipOf(key);
  const rep = bunnyRepOf(entity, key);
  // Deferred a tick so the window that answered a choice has left its slot before the next one shows.
  /** @type {(said?: string) => void} */ const again = (said) => { Promise.resolve().then(() => openBunnyHall(key, entity, show, services, said ?? null)).catch(() => {}); };
  const lines = note ? [note, ''] : [];
  lines.push(t('bguild.greeting.welcome', 'Welcome to the {guild}.', { guild: g.name }));
  const options = [...(services?.(key, { member: m, again }) ?? [])];
  if (rose != null) lines.unshift(t('bguild.hall.promoted', 'You have risen to the rank of {title}.', { title: g.ranks[rose] }), t('bguild.hall.promotedWord', 'The {guild} is proud to call you one of its own.', { guild: g.name }), '');
  if (m) {
    lines.push(t('bguild.hall.rank', 'Your rank: {title} ({rank} of 9).', { title: g.ranks[m.rank], rank: m.rank }),
      t('bguild.hall.rep', 'Your standing with us: {rep}.', { rep }));
    if (m.rank < BUNNY_RANK_CEILING) {
      lines.push(t('bguild.hall.next', 'The next rank, {title}, needs a standing of {need}.', { title: g.ranks[m.rank + 1], need: RANK_REQ_REPUTATION[m.rank + 1] }));
    } else {
      lines.push(t('bguild.hall.top', "You've risen as far as standing alone can take you. The ranks above are chapter seats, won by Merit."));
    }
    options.push({ code: 'KeyL', label: t('bguild.hall.leave', 'L - Leave the guild'), action: () => {
      Promise.resolve().then(() => show({
        lines: [t('bguild.hall.leaveAsk', "Are you sure you want to leave the {guild}? You'll keep your standing, but lose your rank.", { guild: g.name })],
        options: [
          { code: 'KeyY', label: t('bguild.hall.leaveYes', 'Y - Leave the guild'), action: () => { leaveBunnyGuild(key); again(t('bguild.hall.left', "You've left the {guild}. Our door is open if you ever want to return.", { guild: g.name })); } },
          { code: 'KeyN', label: t('bguild.hall.leaveNo', 'N - Stay'), action: () => again() },
          { code: 'Escape', label: undefined, action: () => again() },
        ],
      })).catch(() => {});
    } });
  } else if (rep >= bunnyJoinRep(key)) {
    lines.push(t('bguild.hall.invite', "We're always looking for new members. Will you join us?"));
    options.push({ code: 'KeyJ', label: t('bguild.hall.join', 'J - Join the guild'), action: () => {
      joinBunnyGuild(entity, key);
      const joined = bunnyMembershipOf(key);
      again(t('bguild.hall.joined', 'Welcome to the {guild}, {title}. Your name is written in our book.', { guild: g.name, title: g.ranks[joined?.rank ?? 0] }));
    } });
  } else {
    lines.push(t('bguild.hall.refused', "People don't speak well of you here. Mend your standing with us, then ask again."));
  }
  options.push({ code: 'KeyG', label: t('bguild.hall.goodbye', 'G - Goodbye'), action: () => {} });
  options.push({ code: 'Escape', label: undefined, action: () => {} });
  show({ lines, options });
  return true;
}

export const bunnyHallsCaption = () => t('bguild.whereIs', 'Guild halls');

/** @param {Array<{ factionId?: number, name?: string, bunnyHall?: string }>} rows */
export function markBunnyHallRows(rows) {
  for (const r of rows) {
    const g = bunnyGuildOfFaction(r.factionId);
    if (g) Object.assign(r, { name: g.name, bunnyHall: g.key });
  }
  return rows;
}
