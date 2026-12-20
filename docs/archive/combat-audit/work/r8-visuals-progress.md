# R8: ability visual identity (progress)

Branch `combat/r8-visuals` from `combat/integration`. Made with the pixelfx skill (draft, render, look, refine; sheets
exported with pixelfx's own `tools/lib/fxlib.mjs`).

## Done

- 15 pixelfx effects in `tools/abilityFx/` (10 impacts, one wind-up with a sign per family, 4 procs), refined over
  three render-and-look rounds; `node tools/check.mjs bunnyfall` passes (warnings only: long descriptions, 1-3 px over
  a canvas edge).
- `tools/abilityFxBake.mjs --pixelfx <checkout> [--contact]` bakes 56 sheets (1.2 MB) into
  `public/art/bunnyfall-abilities/`, writes `src/render/abilityPixelSheets.js` and the contact sheets in
  `docs/archive/combat-audit/work/r8-visuals/` (one PNG per group, `icons.png`, `overview.gif`).
- Wiring: `abilityArt.js showAbilityArt` (wind-up, self, impact to pixel sheets; ribbons recoloured per family),
  `showAbilityProc` (opening and rider from `previewDamage noteProc` and the mark/slow arms in rig.js; shield and buff
  from `release`). `render/abilityPixelFx.js` is imported lazily and draws through the sprite pass beside the melee
  hit sparks (`meleeHitFx.registerSpriteFxLayer`). No host file touched.
- Icons: `ui/abilityPixelIcon.js` redraws the SVG icon parts as 32 px pixel art in the family ramp.
- Setting: Settings > Combat > Pixel ability effects (`abilityPixelFx`, on by default) restores the old look.
- Card `combat-abilities-visual-identity`, CHANGELOG line.

## Checks

lint, types, worldBudgetCheck, routesCheck, codex:check pass; combatAbilities 25/25, combatAbilityMilestones 59/59;
golden `abilityDps`, `maxHitChain` identical. `npx vite build` fails with EMFILE (known on this machine).
`node tools/l10nExtract.mjs` refuses to write because of `src/systems/sifrit/sifritArenaHost.js:16` (already on
`combat/integration`), so the two new strings are not in `Port_Strings.csv` yet.

## Not verified

Nothing was seen in the game: sizes and offsets of the sheets drawn at the caster (`PLACE` in `abilityPixelFx.js`)
are set blind, as is how the pixel icons read at hotbar size.
