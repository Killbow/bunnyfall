One quest per file: `export default { slug, title, switch, cast, stages, messages, ... }`, the shape `src/quests/questLaw.js`
describes. `node tools/questCheck.mjs` checks them all; `node tools/questWalk.mjs <slug>` plays one through.
