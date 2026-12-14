# Decisions for the owner

Each item changes the economy, the combat model or a system's purpose, so it waits for an answer. Record the answer
in the last column; the roadmap item it unblocks is named.

| # | Question | Evidence | Options | Recommendation | Answer |
|---|---|---|---|---|---|
| D-1 | The Favor shop's Random Legendary is unbound and uncapped: about one sellable legendary every 10-15 minutes of tavern shifts (LOOP-01). Change it? | `tavernServiceLaw.js:6-11`, `tavernFavorLaw.js:2-9`, `favorLegendary.js:5-12`; twenty test mints worth 3,205-6,630 gold | (a) bind new mints, keep existing items; (b) bind plus a weekly limit; (c) leave as is | (b): new mints bound, a weekly limit, items already owned untouched | (c) leave as is (2026-12-14) |
| D-2 | Double-tap dodges fire with the weapon sheathed and have no cue or off switch (FEEL-06). | `motor.js:420-431` | (a) dodges only with a weapon drawn; (b) keep unarmed dodges, add a sound and a setting | (b), so travel is not changed | (b) keep unarmed dodges; add a sound and a setting (2026-12-14) |
| D-3 | Active defence (F3). The combat has no block or parry input; enemies have nothing to react to (FEEL-05, FOES-13). | `shieldGate.js`, `glance.js`; poise in `src/ai/` | (a) a held guard with a shield (more reduction, fatigue cost, poise damage to the guard); (b) (a) plus a short timed parry that staggers the attacker; (c) no active defence, feedback only | (b), built only after E1/E2 so there are tells to answer | (b) held shield guard plus a short timed parry that staggers; after E1/E2 (2026-12-14) |
| D-4 | Garrison troop types differ only in price (LOOP-03). | `garrisonLaw.js:39-72` | (a) give each type a role (patrol reach, blight push, upkeep); (b) merge into one troop | (a) | (a) a role per troop type (2026-12-14) |
| D-5 | Only combat grows Company land (LOOP-04). | `onlineWorld.js:511,518`, `territoryLaw.js:2-6` | (a) credit server-decided harvest, craft and farm work; (b) leave land to fighters | (a), capped per member per day so it does not become a chore | (a) credit server-decided harvest, craft and farm work, capped per member per day (2026-12-14) |
| D-6 | Starfall never runs: it is tied to the Witches' Festival switch and a 2026 date window (LOOP-07). | `starfallLaw.js:4,7`, `festivalLaw.js:8` | (a) give Starfall its own switch; (b) retire it | (a) if it is wanted, else (b) | (b) retire Starfall (2026-12-14) |
| D-7 | Orc raids put a level-19 elite Warlord in front of any party (FOES-08). Treating this as a fairness bug (E5) changes what low-level raids drop. | `raidingParties.js:91-96,400,674`, `eliteFoes.js:195-201` | (a) leader and species by encounter level (E5); (b) keep | (a) | (a) raid leader and species by encounter level (2026-12-14) |
