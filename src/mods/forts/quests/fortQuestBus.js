// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 4, the seam between the fort quests' actions (fortQuestActions.js and friends) and
// the world that runs them. The world host (fortQuestWorld.js) sets itself here while a world is up; the actions read it
// through fortHost(), which answers "not here, nothing happened" when no host is set (a headless parse, questCheck, the
// tests without a fake host). Also the small state the C# kept in statics: the click listening of "fort met" and the
// live condition of each running quest (FortQuestCaptive.Of, FortSpy.Of, FortConquered.Of).

/**
 * What the actions ask of the world. Every member is optional; a missing one reads as "not here".
 * @typedef {{
 *   today?: () => number,
 *   region?: () => { name: string, index: number },
 *   pixel?: () => { x: number, y: number },
 *   inside?: () => boolean,
 *   isNight?: () => boolean,
 *   say?: (text: string, seconds?: number) => void,
 *   box?: (text: string) => void,
 *   ask?: (text: string, yes: () => void) => void,
 *   pick?: (options: string[], picked: (index: number) => void) => void,
 *   atFort?: (fort: number) => boolean,
 *   lordSlain?: (fort: number) => boolean,
 *   placeQuestFoe?: (fort: number, quest: any, foe: any, left: number) => boolean,
 *   rally?: (fort: number, quest: any, foe: any) => void,
 *   ballistasSilenced?: (fort: number) => boolean,
 *   onKeepTop?: (fort: number) => boolean,
 *   fortCleared?: (fort: number) => boolean,
 *   cacheTaken?: (fort: number) => boolean,
 *   restock?: (fort: number) => void,
 *   gateOpen?: (fort: number) => boolean,
 *   allies?: (fort: number, regionName: string, at: 'arrival' | 'courtyard') => void,
 *   captive?: (fort: number, quest: any, c: { key: string, kind: string, look: number, name: string, female?: boolean }) => { cage: boolean, open: boolean, near: boolean } | null,
 *   captiveGone?: (key: string) => void,
 *   parley?: (fort: number, quest: any, p: { key: string, offer: (lordName: string) => void, broken: () => boolean }) => { struck: boolean } | null,
 *   breakParley?: (fort: number) => void,
 *   skulk?: (mapId: number, quest: any, foe: any) => { placed: boolean, near: boolean, hint: string } | null,
 *   occupy?: (mapId: number, quest: any, o: { band: any, leader: any, region: string }) => boolean,
 *   conquest?: (fort: number, quest: any, o: { region: string, town: boolean, key: string }) => { done: boolean, yielded: boolean } | null,
 *   figure?: (fort: number, quest: any, o: { key: string, look: string, name: string }) => void,
 *   truce?: (fort: number, quest: any) => void,
 *   warlordSlain?: (fort: number) => boolean,
 *   sacked?: (fort: number, quest: any) => boolean,
 *   fallenLady?: (fort: number, quest: any, items: any[]) => void,
 *   battle?: (fort: number, quest: any, o: { kind: 'siege' | 'storm', key: string }) => { done: boolean } | null,
 *   dress?: (quest: any, person: any) => void,
 *   spyGuards?: (quest: any) => any[] | null,
 *   revealFort?: (fort: number, note?: string | null) => string | null,
 *   offerAgain?: () => void,
 *   startQuest?: (name: string) => any,
 *   holds?: any,
 * }} FortQuestHost
 */

/** @type {FortQuestHost | null} */
let host = null;
const NONE = /** @type {FortQuestHost} */ (Object.freeze({}));
/** The world host, or one that answers nothing. */
export const fortHost = () => host ?? NONE;
export function setFortQuestHost(/** @type {FortQuestHost | null} */ h) { host = h; }
export const today = () => fortHost().today?.() ?? 0;

// --- "fort met": FoD's own people are not quest Persons; a waiting condition listens for a click on them ----------------
let clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
export function setFortClock(/** @type {() => number} */ c) { clock = c; }
const listening = new Map();
const clicked = new Set();
/** A waiting "fort met" condition calls this each tick; true once its person was clicked (FortMainQuest.Heard). */
export function heard(/** @type {string} */ key) { listening.set(key, clock()); return clicked.delete(key); }
/** A condition is waiting on this person now (within the last 1.5 s of ticks). */
export function isListening(/** @type {string} */ key) { const at = listening.get(key); return at != null && clock() - at < 1.5; }
/** From a click handler: true when a waiting quest takes this click (no talk menu then). */
export function tryClick(/** @type {string} */ key) {
  if (!isListening(key)) return false;
  clicked.add(key);
  return true;
}
export const nobleKey = (/** @type {number} */ fort) => `noble:${fort >>> 0}`;

// --- the fort noble last talked to (FortNoble.LastClicked), for "toting _item_ to fort noble at _fort_" -------------
let lastNoble = { fort: 0, at: -Infinity };
export function noteNobleClick(/** @type {number} */ fort) { lastNoble = { fort: fort >>> 0, at: clock() }; }
/** The fort whose noble the player clicked within the last ten seconds, else 0. */
export const recentNoble = () => (clock() - lastNoble.at <= 10 ? lastNoble.fort : 0);
export function spendNobleClick() { lastNoble = { fort: 0, at: -Infinity }; }

// --- the live conditions of running quests (by quest uid) ---------------------------------------------------------------
/** @type {Map<string, Map<string, any>>} */
const live = new Map();
/** Remembers a quest's live condition of one kind ('captive', 'spy', 'conquest', 'ransom'). */
export function setLive(/** @type {string} */ kind, /** @type {any} */ uid, /** @type {any} */ action) {
  if (!live.has(kind)) live.set(kind, new Map());
  /** @type {Map<string, any>} */ (live.get(kind)).set(String(uid), action);
}
export const liveOf = (/** @type {string} */ kind, /** @type {any} */ uid) => live.get(kind)?.get(String(uid)) ?? null;
export function resetFortQuestBus() { live.clear(); listening.clear(); clicked.clear(); lastNoble = { fort: 0, at: -Infinity }; }
