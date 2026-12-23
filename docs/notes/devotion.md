# Devotion

A patron god, a daily prayer and temple work. Code: `src/net/devotionLaw.js` (rules), `src/systems/devotion/` (state
and save, words, the two temple games, wiring), `src/ui/devotionWindow.js`, `src/ui/templeWorkWindow.js`. Card:
`tools/codex/cards/devotion.md`. Switch: `devotion` in `src/mods/contentOff.js`.

## How it plays

- The Eight Divines are prayed to at their temples: the priest's window has a Pray row (key P). The first prayer
  chooses the patron.
- The Daedric Princes are prayed to at a Witches' Coven (Pray row, key P) or at a placed household shrine.
- A prayer blesses the character until midnight UTC. One prayer counts a day.
- The patron can change once every 7 real days. Devotion to the old god is kept.
- Temple work ("Tend the altar"): the candle vigil or the litany, scored 0 to 100. Only the patron's altar counts.
- Per character, client side, saved as mod data `bunnyfall-devotion`. No server part and no gold.

## Numbers (approved by the owner on 2026-12-23)

| What | Amount | Where |
|---|---|---|
| Divine blessing, tier 1 / 2 / 3 | +2 / +4 / +6 attribute, +3 / +6 / +10 skill | `DIVINE_ATTR`, `DIVINE_SKILL` |
| Devotion for tier 2 / 3 | 30 / 100 | `TIER_DEVOTION` |
| Prince blessing (no tiers) | +6 attribute, +8 skill, -4 another attribute | `PRINCE_ATTR`, `PRINCE_SKILL`, `PRINCE_COST` |
| Devotion a prayer | 2 | `PRAYER_DEVOTION` |
| Devotion a work game | score 50: 1, 75: 2, 95: 3 | `WORK_BANDS` |
| Work games that count a day | 3 | `WORK_COUNTED_A_DAY` |
| Days between patron changes | 7 | `SWITCH_DAYS` |

Praying daily and doing the three games well gives 11 devotion a day: tier 2 in 3 days, tier 3 in about 10. Prayer
alone reaches tier 3 in 50 days.

## Gods

| God | Attribute | Skill | Price (Princes) |
|---|---|---|---|
| Akatosh | Speed | Running | |
| Arkay | Endurance | Medical | |
| Dibella | Personality | Etiquette | |
| Julianos | Intelligence | Mysticism | |
| Kynareth | Agility | Jumping | |
| Mara | Willpower | Restoration | |
| Stendarr | Strength | Dodging | |
| Zenithar | Luck | Mercantile | |
| Azura | Willpower | Illusion | Strength |
| Boethiah | Strength | Backstabbing | Personality |
| Clavicus Vile | Luck | Mercantile | Willpower |
| Hermaeus Mora | Intelligence | Thaumaturgy | Personality |
| Hircine | Speed | Archery | Intelligence |
| Malacath | Endurance | Blunt Weapon | Personality |
| Nocturnal | Agility | Stealth | Endurance |

## Guild and shop work (`src/net/hallWorkLaw.js`)

The temple games under other words, paying skill practice (uses through `tallySkill`), no gold and no standing.
Saved as mod data `bunnyfall-hall-work`.

| Where | Row (key) | Game | Skill |
|---|---|---|---|
| Fighters Guild | Sword drill (K) | litany of guards | Dodging |
| Mages Guild | Watch the wards (K) | vigil of wards | Thaumaturgy |
| Any shop keeper | Help at the counter (H) | litany of orders | Mercantile |

Approved by the owner on 2026-12-23: score 50 / 75 / 95 gives 3 / 6 / 10 uses (`PRACTICE_BANDS`); 3 counted games a day at each
kind of place (`HALL_WORK_A_DAY`).

## Not built yet

- A HUD tile for the blessing. It shows in the altar window and in the stats it raises.
