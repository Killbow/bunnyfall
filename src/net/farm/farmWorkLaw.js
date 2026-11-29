// @ts-check
export const FARM_WORK_DAY_CAP = 400;
export const FARM_TITLES = /** @type {ReadonlyArray<readonly [string, number]>} */ (Object.freeze([
  Object.freeze(['furrowhand', 3000]),
  Object.freeze(['harvestwarden', 15000]),
  Object.freeze(['sheafsovereign', 45000]),
]));
export const FARM_TITLE_AURA = Object.freeze({ sheafsovereign: 'firstlight' });

export const FARM_WORK = Object.freeze({
  bed: 1,
  crop: 1,
  sack: 2,
  game: 5,
  animal: 3,
  batch: 10,
});

export function farmWorkOf(op, { worked = 0, harvested = 0, sacks = 0, game = false, horse = false, tended = 0, batches = 0 } = {}) {
  const played = game ? FARM_WORK.game : 0;
  if (op === 'harvest') return harvested * FARM_WORK.crop + played;
  if (op === 'haul') return sacks * (FARM_WORK.sack + (horse ? 1 : 0));
  if (op === 'workshop') return batches * FARM_WORK.batch;
  if (op === 'herd') return tended * FARM_WORK.animal + played;
  if (op === 'hoe' || op === 'plough' || op === 'plant' || op === 'water' || op === 'weed' || op === 'pull') return worked * FARM_WORK.bed + played;
  if (op === 'birds') return played;
  return 0;
}

export const farmTitlesFor = (total) => FARM_TITLES.filter(([, n]) => Number(total) >= n).map(([t]) => t);
export function nextFarmTitle(total) {
  const next = FARM_TITLES.find(([, n]) => Number(total) < n);
  return next ? { title: next[0], needed: next[1], left: next[1] - Number(total) } : null;
}
export const farmTitleCrossed = (before, after) => FARM_TITLES.find(([, n]) => Number(before) < n && Number(after) >= n)?.[0] ?? null;

export function farmWorkStep(day0, today0, day, points) {
  const before = day0 === day ? Math.max(0, today0) : 0;
  const today = Math.min(FARM_WORK_DAY_CAP, before + Math.max(0, points));
  return { day, today, gained: today - before };
}
