// @ts-check
// The Borrowed Skins: the druid kit's ids, its spell records' settings and every tuning number. Pure, so tests and the
// relay can read it. Card: tools/codex/cards/druids.md. Every number here is a first guess for the owner to review.

export const DRUID_BOOK_ID = 430;

/** Spell record indexes, persisted in the spellbook, so the band never moves (-46301..-46309). */
export const DRUID_INDEX_BASE = -46300;

export const FORMS = Object.freeze(['bear', 'spider', 'rat', 'bat', 'fish']);
export const SPELLS = Object.freeze(['entangle', 'spores', 'bark', 'commune']);
export const DRUID_KINDS = Object.freeze([...FORMS, ...SPELLS]);
export const isFormKind = (/** @type {any} */ k) => FORMS.includes(k);

/** Each kind's index, English name and icon (classic icons 0..68, the added pack from 69). */
export const DRUID_RECORDS = Object.freeze({
  bear: Object.freeze({ n: 1, name: 'Bear Form', icon: 204 }),
  spider: Object.freeze({ n: 2, name: 'Spider Form', icon: 183 }),
  rat: Object.freeze({ n: 3, name: 'Rat Form', icon: 211 }),
  bat: Object.freeze({ n: 4, name: 'Bat Form', icon: 106 }),
  fish: Object.freeze({ n: 5, name: 'Fish Form', icon: 163 }),
  entangle: Object.freeze({ n: 6, name: 'Entangle', icon: 127 }),
  spores: Object.freeze({ n: 7, name: 'Spore Bloom', icon: 99 }),
  bark: Object.freeze({ n: 8, name: 'Barkskin', icon: 169 }),
  commune: Object.freeze({ n: 9, name: 'Commune with Nature', icon: 120 }),
});
export const druidIndexOf = (/** @type {string} */ kind) => DRUID_INDEX_BASE - (DRUID_RECORDS[/** @type {keyof typeof DRUID_RECORDS} */ (kind)]?.n ?? 0);
/** The kind of a druid spell index, or null. @param {any} index */
export function druidKindOfIndex(index) {
  if (!Number.isInteger(index)) return null;
  for (const k of DRUID_KINDS) if (druidIndexOf(k) === index) return k;
  return null;
}

// A form lasts 3 magic rounds plus one per level (a round is 5 seconds: 20 s at level 1, 5 s more each level).
export const FORM_ROUNDS = Object.freeze({ base: 3, perLevel: 1 });
// The classic slot of each spell (what sets its magicka cost); the rest of each spell is done in code.
export const SPELL_ROUNDS = Object.freeze({ entangle: 2, spores: 5, bark: 6, commune: 4 });

export const FORM = Object.freeze({
  bear: Object.freeze({ strength: 15, endurance: 15, pool: Object.freeze({ base: 20, perLevel: 4 }), regenHp: 1, regenS: 5 }),
  spider: Object.freeze({ speed: 25, climbing: 40, scale: 0.7, ceilingReach: 0.6, crawl: 2.2, biteDamage: 0.25, biteParalyzeChance: 0.25 }),
  rat: Object.freeze({ scale: 0.35, stealth: 40 }),
  bat: Object.freeze({ fallRounds: 1 }),
  fish: Object.freeze({ swimming: 60, speed: 25 }),
});

export const ENTANGLE = Object.freeze({ paralyzeChance: 60, slowRounds: 4 });
export const SPORES = Object.freeze({ radius: 4, seconds: 25, tickS: 1, perTick: 2, perTickPerLevel: 0.25, caps: 8 });
export const BARK = Object.freeze({ keep: 0.8, reflect: 0.25 });
export const FLOWER = Object.freeze({
  seconds: 80, follow: 2.2, speed: 3.5, lost: 30, talkEveryS: 16, teachAfterS: 45, nearS: 8, scale: 1.6,
  senseMetres: 120,
});

export const GROVE = Object.freeze({
  cellPixels: 2, chance: 0.5, ringRadius: 7, stones: 8, buildMetres: 320, dropMetres: 450, checkMetres: 1200, steepMetres: 6,
});

/** Classic records the kit draws: flats for the spores, the flower and the groves; creature sprites for forms. */
export const ART = Object.freeze({
  mushroom: Object.freeze([504, 23]),
  flower: Object.freeze([504, 21]),
  flowers: Object.freeze([[504, 22], [504, 2], [254, 24], [254, 25]]),
  stone: Object.freeze([504, 5]),
  trees: Object.freeze([[504, 16], [504, 17], [504, 18], [504, 12]]),
  stump: Object.freeze([504, 19]),
  keeper: Object.freeze([177, 4]),
  /** Each form's creature sprite archive (walking, facing front is record 0) and its drawn size. */
  form: Object.freeze({
    bear: Object.freeze({ archive: 259, scale: 1 }),
    spider: Object.freeze({ archive: 261, scale: 0.8 }),
    rat: Object.freeze({ archive: 255, scale: 0.6 }),
    bat: Object.freeze({ archive: 258, scale: 0.8 }),
    fish: Object.freeze({ archive: 266, scale: 0.8 }),
  }),
});

/** The pose field `dk`: the form a peer wears, 1..5 in FORMS order; anything else leaves it off. @param {any} v */
export const validDruidPose = (v) => (Number.isInteger(v) && v >= 1 && v <= FORMS.length ? v : null);
export const formCode = (/** @type {string|null} */ kind) => (kind ? FORMS.indexOf(kind) + 1 : 0);
export const formOfCode = (/** @type {any} */ code) => (validDruidPose(code) ? FORMS[code - 1] : null);
