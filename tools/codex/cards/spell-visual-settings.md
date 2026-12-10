---
slug: spell-visual-settings
title: Spell Effect and Aura Visibility
domain: magic
kind: subcard
files:
  - src/magic/spellVisualSettings.js
  - src/magic/effectVfxHost.js
  - src/magic/hostMagic.js
  - src/magic/magicCandle.js
  - src/player/mwView.js
  - src/render/auraRing.js
  - src/render/airPass.js
  - src/render/enhancedLighting.js
  - src/render/renderer.js
  - src/ui/settingsMap.js
invariants:
  - "Spell effects and worn auras have independent first- and third-person preferences, with Full as the default."
  - "Changing the visual preferences leaves spell simulation, worn aura identity, and multiplayer replication intact."
  - "In first person the caster's own Light candle sprite is not drawn (`withoutOwnCandle`); its light, peers' candles and the third-person view still show."
  - "In first person the caster's own candle light also casts no fog glow: `candleLight()` marks it `noFogGlow`, `withPlayerLights` writes carried value 2, and the renderer uploads `uNoFogGlow` (one bit per light) that both glow paths (`volFs` in `src/render/airPass.js`, `elInScatter` in `src/render/enhancedLighting.js`) skip. It does not depend on the shadow pass."
tags:
  - spells
  - auras
  - paperdoll
  - settings
---

# Spell Effect and Aura Visibility

Settings > Graphics > Character display offers Full, Reduced, and Off for spell effects and cosmetic auras in each view. The preferences are local to this game installation. The shared camera selects the perspective for world effects in both the Eye of the Beholder and Morrowind camera modes.

The spell settings affect body motes, casting effects, projectile art, and impact effects. Readied spell hands, active spell icons, danger indicators, Light spell candles, and conjured walls remain visible. The one exception is the caster's own candle in first person: it floats just above the eye, so `withoutOwnCandle` leaves its sprite out of the drawn batches and its light out of the fog glow, while the light still shines on surfaces. Weapon technique effects share the impact pass and retain full intensity. Aura opacity covers the whole worn effect and its associated light. The aura still appears to other players according to their own settings.
