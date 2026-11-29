// @ts-check
export const EG_FEAT_SWIFT_MS = 180_000;
export const EG_FEAT_TWINS_MS = 3000;
export const EG_FEAT_BRIDGE = 'Burning Bridge';
export const egCaughtBy = (F, nm) => F?.cg?.[nm] ?? [];

/** @type {Readonly<Record<string, Readonly<{ name: string, what: string, test: (said: Record<string, number>, F: any, ctx: { covenant?: number, now: number }) => boolean }>>>} */
export const EG_FEAT_SIGNS = Object.freeze({
  hound: Object.freeze({ name: 'Unsinged', what: 'Grath felled with no member caught by a burning bridge', test: (s, F) => (F.mem?.burnI ?? -1) >= 0 && !egCaughtBy(F, EG_FEAT_BRIDGE).length }),
  spellmaster: Object.freeze({ name: 'Perfect Marks', what: 'every Examination passed, none failed', test: (s) => (s.passed ?? 0) >= 1 && !(s.failed > 0) }),
  armsmaster: Object.freeze({ name: 'Every Challenge Met', what: 'two Challenges met', test: (s) => (s.challengewon ?? 0) >= 2 }),
  ilthys: Object.freeze({ name: 'No Ground Conceded', what: 'three of her banners broken', test: (s, F) => (F?.mem?.broke?.banner ?? 0) >= 3 }),
  cairnkeeper: Object.freeze({ name: 'The Tithe Paid', what: 'the Keeper laid bare twice', test: (s) => (s.bare ?? 0) >= 2 }),
  twins: Object.freeze({ name: 'Together', what: 'the Twin Lords falling within 3 s of each other', test: (s, F) => egTwinsTogether(F) }),
  morvayn: Object.freeze({ name: 'Unchained', what: 'two soul-chainings endured', test: (s) => (s.chaining ?? 0) >= 2 }),
  dusk: Object.freeze({ name: 'Wings Clipped', what: 'the Mother of Dusk dragged down twice', test: (s) => (s.grounded ?? 0) >= 2 }),
  stalker: Object.freeze({ name: 'Blood Unbound', what: 'two Blood Tethers broken', test: (s) => (s.tetherbroken ?? 0) >= 2 }),
  seyth: Object.freeze({ name: 'Through the Long Night', what: 'two Eclipses endured', test: (s) => (s.eclipse ?? 0) >= 2 }),
  colossus: Object.freeze({ name: 'Hearts Stilled', what: 'into its Breakdown with no heart relit', test: (s, F) => !(s.relit > 0) && (F?.bodies ?? []).some((b) => b.key === 'colossus' && (b.kneelUntil ?? 0) > 0) }),
  wyrm: Object.freeze({ name: 'Brought to Earth', what: 'the Wyrm landed twice', test: (s) => (s.landed ?? 0) >= 2 }),
  garoth: Object.freeze({ name: 'Before the Covenant', what: 'Garoth felled before the Covenant pressed', test: (s, F, ctx) => !ctx.covenant }),
});
export function egTwinsTogether(F) {
  const T = (F?.bodies ?? []).filter((b) => b.key === 'twins');
  return T.length === 2 && T.every((b) => (b.fellAt ?? 0) > 0) && Math.abs(T[0].fellAt - T[1].fellAt) <= EG_FEAT_TWINS_MS;
}
export const EG_FEAT_UNBROKEN = 'Unbroken';
export const EG_FEAT_SWIFT = 'Swift';
export const EG_FEAT_BANDS = Object.freeze([
  Object.freeze(['hound', 'spellmaster', 'armsmaster', 'ilthys']), Object.freeze(['cairnkeeper', 'twins', 'morvayn']),
  Object.freeze(['dusk', 'stalker', 'seyth']), Object.freeze(['colossus', 'wyrm', 'garoth']),
]);
export const EG_FEATS_ALL = 0b111;

/**
 * @param {string} lord
 * @param {any} F
 * @param {{ covenant?: number, now: number }} ctx
 */
export function egFeatBits(lord, F, ctx) {
  const S = EG_FEAT_SIGNS[lord];
  if (!S || !F) return 0;
  let bits = 0;
  if (!((F.fellThisHall ?? 0) > 0)) bits |= 1;
  if ((F.lordAt ?? 0) > 0 && ctx.now - F.lordAt <= EG_FEAT_SWIFT_MS) bits |= 2;
  if (S.test(F.said ?? {}, F, ctx)) bits |= 4;
  return bits;
}
export function egFeatName(lord, k) {
  if (k === 0) return EG_FEAT_UNBROKEN;
  if (k === 1) return EG_FEAT_SWIFT;
  return EG_FEAT_SIGNS[lord]?.name ?? '';
}
export const egBandMastered = (held, b) => (EG_FEAT_BANDS[b] ?? []).every((k) => ((held?.[k] ?? 0) & EG_FEATS_ALL) === EG_FEATS_ALL);
