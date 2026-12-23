---
slug: caverns-mech-companion
title: "Caverns: the Mech Companion (a Clockwork Walker Built by the Mining Society)"
domain: economy
kind: subcard
parent: caverns-mines-overview
files:
  - src/net/mine/mineMech.js
  - server-account/src/mineMech.js
  - src/party/mechCompanion.js
  - src/party/mechDraw.js
  - src/world/mine/mechModel.js
  - src/guilds/societyMech.js
  - src/characters/enemyAttack.js
  - tools/mechCompanion.test.mjs
routes:
  - /v1/society/mech
tables:
  - mine_mech
  - mine_mech_parts
related:
  - caverns-kit-ladder
  - caverns-vaskarra-the-ore-widow
invariants:
  - "Eight steps, bought in order, per character, with ore the character gathered (`origin = 'own'`) and, for steps 7 and 8, mech parts (from Vaskarra's kill or the deep big hunter's `beast` find, 15% each per player). One batch moves the step `n-1 -> n` and debits each ore and the parts, guarded, or nothing."
  - "No cost asks more than `STORES_MAX` (5000) of one material, or it could never be paid."
  - "It fights as an allied Archer (mobile 141) spawned by `createCrewAshore`: health, damage and arrow chance scale by step, but only up to the step its maker's level allows (`mechFights`); the ally damage cap still applies. It never swings: `mechStood` sets `ai.rangedOnly`, so the attack choice (`enemyAttack.js`) shoots at any range up to 51 m and starts no melee strike, the movement code stops to shoot instead of closing in, and tactics keep it a shooter that steps back when it can. Every other Archer is unchanged."
  - "It is bloodless: `mechStood` sets the body's `bloodIndex` to `BLOODLESS_INDEX`, which the pools' bleed views, an enemy's blow on it (`applyDamageToNonPlayer`), and a fall read before the Archer row's red blood."
  - "It takes one companion slot while out, fallen or not, and while its step is still being read after a load; fallen, it rebuilds after `MECH_REBUILD_MIN` game minutes, a wait the save stores (`down`)."
  - "A step bought or a level gained reaches an already-spawned mech in place: `mechStood` works from the body's own rolled pool (`mechBase`)."
  - "Its sprite is hidden (`foeDraw`); its model is drawn from `hostMagic.drawFx` in every place. Peers learn its step from `cm` beside `cp` in the `foes` frame."
traps:
  - "Its health is stored as a share (`healthK`), never as the member's `maxHealth`: crewAshore copies that over each new body before `onStood`, which would compound the step's multiplier."
  - "Its images are records 340-347 of `MINE_ART_ARCHIVE`, which every code-built mine model shares; `tools/mineArtRecords.test.mjs` keeps them apart."
  - "`mechCompanion` in `contentOff.js`: when it is off, there is no tab, steps are refused (`mech-off`), the mech is not spawned, and there is no `cm`."
tags:
  - caverns
  - mining
  - companions
---

The Mech tab on the Society desk builds the walker and sells its steps, and lets the player take it along or leave it at the
workshop (the save stores that choice). Each step adds visible pieces: plates, barrels, a bigger frame, a glowing heart,
a crest.
