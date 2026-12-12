// BUNNYFALL: Forts of Daggerfall's layouts (vendor/fortsofdaggerfall/Layouts/<site>.json, the C#'s FortPlan), read
// lazily, one file a fort, in the builder's shapes (fortPlanShapes.js).
import { planShapes } from './fortPlanShapes.js';

const LAYOUTS = import.meta.glob('../../../vendor/fortsofdaggerfall/Layouts/*.json', { import: 'default' });

/** The layout of a fort site (`plan` from sites.json), a fresh copy each time (the builder edits its cells). */
export async function loadFortPlan(plan) {
  const load = LAYOUTS[`../../../vendor/fortsofdaggerfall/Layouts/${plan}.json`];
  if (!load) throw new Error(`no fort layout ${plan}`);
  return planShapes(await load());
}
