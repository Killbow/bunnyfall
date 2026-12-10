// @ts-check
// The save fields a save card shows, stored on the slot's SaveInfo so the save list does not parse the save data.
// Fields are only added, so an older build still reads the card.

/** @typedef {{ v?: number, name?: string, classicMinutes?: number, race?: string, gender?: string, faceIndex?: number, career?: string|null, level?: number|null, health?: number, maxHealth?: number, goldPieces?: number|null, chargenDone?: boolean, testRoom?: boolean, realmCopy?: boolean }} SaveSummary */

/** @param {any} snap the save envelope @returns {SaveSummary} */
export function summaryOf(snap) {
  return {
    v: snap.v,
    name: snap.name,
    classicMinutes: snap.classicMinutes,
    race: snap.race,
    gender: snap.gender,
    faceIndex: snap.faceIndex,
    career: snap.career?.name ?? null,
    level: snap.level ?? null,
    health: snap.health,
    maxHealth: snap.maxHealth,
    goldPieces: snap.goldPieces ?? null,
    chargenDone: snap.chargenDone !== false,
    testRoom: snap.testRoom === true,
    realmCopy: snap.realmCopy === true,
  };
}

/** A parsed SaveInfo's summary, or null when the card has none or it is not an object.
 *  @param {any} info @returns {SaveSummary|null} */
export function summaryFromInfo(info) {
  const s = info?.summary;
  return s && typeof s === 'object' && !Array.isArray(s) ? s : null;
}

/** The fields the menu's save card shows, read from a summary. */
export function cardFieldsOf(/** @type {SaveSummary} */ s) {
  return {
    classicMinutes: s.classicMinutes,
    name: s.name,
    race: typeof s.race === 'string' ? s.race : null,
    gender: s.gender === 'female' ? 'female' : 'male',
    faceIndex: Number.isInteger(s.faceIndex) ? s.faceIndex : 0,
    career: s.career ?? null,
    level: s.level ?? null,
    health: s.health,
    maxHealth: s.maxHealth,
    gold: s.goldPieces ?? null,
    chargenDone: s.chargenDone !== false,
    testRoom: s.testRoom === true,
    realmCopy: s.realmCopy === true,
  };
}
