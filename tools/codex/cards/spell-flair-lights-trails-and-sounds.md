---
slug: spell-flair-lights-trails-and-sounds
title: "Spell Flair: Cast Flash, Missile Lights, Trails and Sounds"
domain: magic
kind: subcard
files:
  - src/magic/spellFlair.js
  - src/magic/spellImpactSound.js
  - src/render/spellImpactFx.js
  - src/magic/hostMagic.js
  - src/scenes/frame/sceneFrame.js
  - src/scenes/exterior.js
  - src/scenes/worldModes.js
  - src/scenes/dungeon.js
  - src/scenes/dungeonContext.js
related:
  - spell-visual-settings
  - projectile-and-spell-raycasts-across-modes
invariants:
  - "Visual and audible only: nothing in `spellFlair.js` reads or changes damage, cost, range or timing."
  - "Hosts light the player's magic through `magic.spellLights()` (Light candle, hand flash, the `MISSILE_LIGHTS_MAX` nearest missiles, the `LANDING_LIGHTS_MAX` brightest landings). `candleLight()` still returns one light for callers that want only that."
  - "Spell lights scale with the spell-visuals setting and are all `carried` (no shadow casting). Only the caster's own hand flash in first person is `noFogGlow`."
  - "A missile's trail starts `TRAIL_CLEAR_M` from where it was fired, so the first frames do not fill the first-person view."
  - "Flight hums are capped at `FLIGHT_HUMS_MAX` across all cast engines; `retireMissile` always calls `flair.land`, which fades the hum."
dfu:
  - "Assets/Scripts/Game/DaggerfallMissile.cs"
tags:
  - spells
  - lights
  - particles
  - audio
---

# Spell Flair: Cast Flash, Missile Lights, Trails and Sounds

`createSpellFlair` (`src/magic/spellFlair.js`) is built by `createPlayerMagic` beside the impact effects and shares its `SpellImpactFx`.

- **Release:** `releaseFrame`'s `done` calls `releaseFlair`, which puts `fx.castFlash` and a short light in front of the eye (at the body's hands in third person) and plays `playCast`, a generated whoosh per element layered over the classic cast sound. Enemy missiles and other players' casts get the same flash without the fog exemption.
- **Flight:** each missile step calls `flair.fly`: `fx.trail` sheds element particles (embers, frost stars and mist, poison drops, shock sparks and arcs, arcane motes) paced by `dt`, and `flightLoop` starts a looping 3D hum that follows the missile. DFU's missiles carry a light (`DaggerfallMissile.EnableLight`); here `flair.lights` gives each of the nearest flying missiles a pulsing point light of its element colour.
- **Sounds:** `buildCastSound` and `buildFlightLoop` in `spellImpactSound.js` are synthesized at the archive rate; the loop crossfades its tail into its head. Nobody has listened to them on speakers yet.
- **Touch with no target:** the cast still aborts before the spend as in DFU, and `castInput` says "Nothing in reach to touch." at most every `TOUCH_MISS_GAP_MS`.
