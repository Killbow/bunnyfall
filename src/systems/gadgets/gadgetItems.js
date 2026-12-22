// @ts-check
// The traversal toys as items: their templates, lore, the crafted batches minted from their recipes (net/recipeLaw.js,
// kind 'expedition') and the found versions rolled into dungeon piles. Headless, so the item law can import it; the
// play side (use handlers, motion, throws) lives in gadgetRuntime.js. Card: tools/codex/cards/gadgets.md.
import { ITEM_TEMPLATES, registerCustomTemplates, setItemFields, mintCondition, registerTemplateLore } from '../../items/itemTemplates.js';
import { registerTabledLootHandler } from '../../items/loot.js';
import { GADGET, GADGET_BATCH, SPENT_ON_USE } from './gadgetIds.js';

export { GADGET };
const PARCHMENT = 279;
const base = ITEM_TEMPLATES[PARCHMENT];
/** @param {number} index @param {string} name @param {number} weight @param {number} price @param {[number, number]} art @param {boolean} stacks */
const row = (index, name, weight, price, art, stacks) => Object.freeze({
  ...base, index, name, baseWeight: weight, basePrice: price, hitPoints: 400, enchantmentPoints: 0, rarity: 3, variants: 0,
  isOneHanded: false, isIngredient: false, stackable: stacks, worldTextureArchive: art[0], worldTextureRecord: art[1],
  playerTextureArchive: 0, playerTextureRecord: 0,
});
export const GADGET_ROWS = Object.freeze([
  row(GADGET.GliderCloak, 'Glider Cloak', 1.5, 120, [254, 53], false),
  row(GADGET.SpringBoots, 'Spring Boots', 2, 110, [204, 1], false),
  row(GADGET.ZiplineKit, 'Zipline Kit', 1, 30, [205, 18], true),
  row(GADGET.SlopeBoard, 'Slope Board', 3, 70, [211, 19], false),
  row(GADGET.BlinkStone, 'Blink Stone', 0.25, 40, [254, 2], true),
  row(GADGET.GustBomb, 'Gust Bomb', 0.5, 25, [205, 3], true),
  row(GADGET.DecoyDoll, 'Decoy Doll', 1, 25, [211, 20], true),
  row(GADGET.ShrinkPotion, 'Shrink Potion', 0.5, 35, [205, 6], true),
  row(GADGET.Fireworks, 'Fireworks', 0.25, 10, [210, 6], true),
  row(GADGET.RollingBarrel, 'Rolling Barrel', 6, 40, [205, 0], false),
  row(GADGET.SilkwingGlider, 'Silkwing Glider', 1, 900, [254, 37], false),
  row(GADGET.ThunderBoots, 'Thunderstep Boots', 2, 850, [204, 1], false),
  row(GADGET.HomingBlinkStone, 'Homing Blink Stone', 0.25, 800, [254, 3], false),
]);
registerCustomTemplates(GADGET_ROWS);

const LORE = Object.freeze({
  [GADGET.GliderCloak]: 'Waxed linen on a light frame. Carry it in your pack and press Jump while falling to open it. Look down to dive and gather speed, look up to trade that speed for height, and press Jump again to fold it.',
  [GADGET.SpringBoots]: 'Boots with coiled steel in the heels. Use them to wind the springs, and your next jump throws you high into the air. Hold forward to leap far. The landing is your problem.',
  [GADGET.ZiplineKit]: 'A crossbow-fired line with a hook at each end. Use it while looking at a wall or the ground up to 40 metres away, then jump onto the line to slide along it. Anyone can ride it until it comes down two minutes later.',
  [GADGET.SlopeBoard]: 'A waxed board for the Alik\'r dunes and the Wrothgarian snow. Use it outdoors to stand on it. Slopes speed you up, you steer by looking, and Jump hops. Use it again to step off.',
  [GADGET.BlinkStone]: 'A stone that remembers where it lands. Use it to throw it, and you find yourself where it came down. Aim with care.',
  [GADGET.GustBomb]: 'A jar of bottled storm. Use it to throw it, and it bursts into a gale that throws everything around it away. Drop it at your own feet to be thrown upward yourself.',
  [GADGET.DecoyDoll]: 'A straw puppet that dances when it lands. Enemies near it forget you while it dances, unless you strike them.',
  [GADGET.ShrinkPotion]: 'Drink it and you stand a hand high for a minute: small enough to pass under things, and slow on your little legs.',
  [GADGET.Fireworks]: 'A paper rocket. Use it to send it up, and it bursts in colour overhead for everyone around to see.',
  [GADGET.RollingBarrel]: 'A sturdy barrel with a hatch. Use it to climb in and roll. Slopes take you, movement pushes you, and Jump hops you out.',
  [GADGET.SilkwingGlider]: 'A glider of Dwemer silk, lighter than any linen cloak. It sinks slower and flies faster than the common kind.',
  [GADGET.ThunderBoots]: 'Spring boots wound by a storm spirit. They throw you higher and farther, and wind themselves again sooner.',
  [GADGET.HomingBlinkStone]: 'A blink stone that finds its way back to your pack after every throw, ready again after a short while.',
});
for (const [t, text] of Object.entries(LORE)) registerTemplateLore(Number(t), text);

/** A gadget record; a spent kind comes as a stack of `count`. @param {number} templateIndex @param {number} [count] */
export function mintGadget(templateIndex, count = 1) {
  const item = /** @type {any} */ (mintCondition(setItemFields({ group: 'UselessItems2', templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 })));
  item.name = GADGET_ROWS.find((r) => r.index === templateIndex)?.name ?? item.name;
  item.isIdentified = true;
  if (SPENT_ON_USE.includes(templateIndex)) item.stackCount = Math.max(1, Math.trunc(count) || 1);
  return item;
}

/** A crafted batch for a gadget recipe (kind 'expedition', templateIndex a gadget), or null. @param {any} r @param {string} provenance @param {string|null} mark */
export function mintGadgetPiece(r, provenance, mark = null) {
  if (!GADGET_ROWS.some((g) => g.index === r?.templateIndex)) return null;
  const item = mintGadget(r.templateIndex, GADGET_BATCH[r.templateIndex] ?? 1);
  item.recipe = r.id;
  item.provenance = provenance;
  if (mark) item.maker = mark;
  return item;
}

// Percent chance in a dungeon pile for each found version (classic loot keys J to O are the dungeon piles).
export const FANCY_PILE_PERCENT = 0.6;
export const FANCY_GADGETS = Object.freeze([GADGET.SilkwingGlider, GADGET.ThunderBoots, GADGET.HomingBlinkStone]);
/** Found only (no bench makes it): the Shrink Potion, a pair at a time. Placeholder rate. */
export const SHRINK_PILE_PERCENT = 2.5;
const isDungeonPileKey = (/** @type {any} */ key) => { const n = String(key ?? '').charCodeAt(0) - 64; return n >= 10 && n <= 15; };
export function rollFancyGadget(/** @type {any[]} */ items, rolls = Math.random) {
  for (const t of FANCY_GADGETS) if (rolls() * 100 < FANCY_PILE_PERCENT) items.push(mintGadget(t));
  if (rolls() * 100 < SHRINK_PILE_PERCENT) items.push(mintGadget(GADGET.ShrinkPotion, GADGET_BATCH[GADGET.ShrinkPotion] ?? 1));
  return items;
}

let _installed = false;
export function installGadgetLoot() {
  if (_installed) return;
  _installed = true;
  registerTabledLootHandler('GADGETS', ({ key, items, rolls }) => { if (isDungeonPileKey(key)) rollFancyGadget(items, rolls); });
}
