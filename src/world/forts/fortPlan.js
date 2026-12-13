// BUNNYFALL: Forts of Daggerfall's layouts (vendor/fortsofdaggerfall/Layouts/<site>.json, the C#'s FortPlan), read
// lazily, one file a fort, in the builder's shapes (fortPlanShapes.js).
import { planShapes } from './fortPlanShapes.js';

// import.meta.glob exists only under Vite; under node (tests, tools) a layout is imported as JSON by its path.
const LAYOUTS = import.meta.env ? import.meta.glob('../../../vendor/fortsofdaggerfall/Layouts/*.json', { import: 'default' }) : null;
const nodeLayout = (/** @type {string} */ plan) => () => import(/* @vite-ignore */ new URL(`../../../vendor/fortsofdaggerfall/Layouts/${plan}.json`, import.meta.url).href, { with: { type: 'json' } }).then((m) => m.default);

/** The layout of a fort site (`plan` from sites.json), a fresh copy each time (the builder edits its cells). */
export async function loadFortPlan(plan) {
  const load = LAYOUTS ? LAYOUTS[`../../../vendor/fortsofdaggerfall/Layouts/${plan}.json`] : nodeLayout(plan);
  if (!load) throw new Error(`no fort layout ${plan}`);
  return planShapes(await load());
}
