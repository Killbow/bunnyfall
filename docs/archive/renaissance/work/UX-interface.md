# UX: interface consistency and interaction friction

Audit of the interface unification and of the main player flows, 2026-12-14, from the code on `main` (no browser run).
Every number below comes from a command run in this checkout; the commands are listed under "Method". Findings marked
**unverified** were read from code and not reproduced in a running game.

## 1. Measured state of the unification

### 1.1 What `tools/uiCheck.mjs` holds

`node tools/uiCheck.mjs` passes today:

```
uiCheck: ok (literalColours 3666, styleSites 155, legacyNames 1077, rawZIndex 329, roundCorners 274, frameSelectors 465; 0 movable)
```

| Count | 2026-12-03 (`docs/archive/UI-UNIFICATION.md`) | Now | Note |
|---|---|---|---|
| Literal colours in sheets | 3921 | 3666 | -255 |
| Style elements made by hand | 155 | 155 | unchanged |
| Pre-token colour names (`--ink`, `--slate`, ...) | 1101 | 1077 | -24 |
| z-index written as a number | 280 | 329 | +49: commit `779d9efedd` widened the count to inline `style.cssText` strings and rewrote the baseline |
| Rounded corners | 401 | 274 | -127 |
| Selectors listed by hand in `FRAME_ROLES` | not reported | 465 | the frozen legacy opt-in list (`src/ui/enhancedFrame.js`) |

Exemptions in the check (`tools/uiTokenize.mjs:20` `TOKENIZE_SKIP`): `src/ui/theme/`, `src/ui/kit/`, every `src/ui/grimoire*`
file, `src/ui/enhancedFrame.js`, `src/ui/pixelifyFive.js` and all of `src/tools/staff*` are not counted for literal colours.
227 files carry a non-zero baseline row; the two shared sheets dominate: `src/ui/enhancedStyle.js` (988 literal colours,
599 legacy names) and `src/ui/enhancedPlusStyle.js` (758 literal colours).

What the check does **not** see (measured with a scratch AST/grep script over `src/`):

| Not counted | Amount | Where most |
|---|---|---|
| `font-size` in px (CSS strings and `style.fontSize`) | 2185 in `src/ui` (142 files); token reads `var(--ui-fs-*)`: 77 | `socialPanel.js` 54, `worldMapStyle.js` 33, `chatPanel.js` 28, `decorPanel.js` 28 |
| Literal `font-family` (not `var(...)`) | 296 in `src/ui` (49 files) | `firmamentWindow.js` 12, `tavernChargen.js` 10, `vampKit.js` 9 |
| Colours written through `Object.assign(el.style, …)`, `el.style.x = …`, `setProperty` | 62 in 19 files | `vampire/disciplineWheel.js` 15, `poiDmPanel.js` 9, `modeWheel.js` 6, `skinRing.js` 6 |
| Reads of the old dress attribute (`data-plus-dress`, `dataset.plusDress`) | 18 in 7 files | see UX-10 |

### 1.2 How far the kit has reached

| Measure | Value |
|---|---|
| JS files under `src/ui` (tests excluded) | 647 |
| Of those, files that build DOM (`createElement` or `innerHTML`) | 286 |
| Files under `src/ui` importing `src/ui/kit/*` | 31 (34 in all of `src/`) |
| Windows actually built from kit pieces (8 or more kit builder calls) | 12 groups: `quests/questBook.js` (92 calls), the counter's three windows, `tavernServiceWindow.js`, `worldEventsBoard.js`, `conversation/conversationWindow.js`, `tavernChoreWindow.js`, `namePicker.js`, `theme/themePicker.js`, the `legend/*Plate.js` cards |
| Files wearing `ui-` role classes without importing the kit | 22 (`craftWindow.js`, `characterRespecWindow.js`, `decorPanel.js`, `provisioning/provPage.js`, `staffDock.js`, ...) |
| DOM-building `src/ui` files with neither kit import nor role classes | 260 of 286 (dressed, if at all, through the 465 `FRAME_ROLES` selectors) |
| Kit pieces with no or almost no users | `uiList` 0, `attachTip` 0, `openLayer` called directly 0 (only through `openWindow`, 14 files), `uiEmpty`/`uiLoading` 1 (`questBook.js`), `toast` 3 call sites, `confirmDialog` 5 call sites |
| Canvas window classes still in `src/ui` (`draw(renderer…)`) | 58 files, 17,817 lines; most are window models behind a DOM face (`enhancedPorts.js` `PORT_SPECS`: 10 kinds), some still reachable as canvas (classic pause flow's `ControlsWindow`, `pauseWindow.js:264`) |

### 1.3 Window table

Columns are counts in the window's own file (comments stripped; SVG and data URLs removed). Kit: "built" = 8 or more kit
builder calls, "partial" = imports the kit for a few pieces, "roles" = wears `ui-` role classes, "no" = neither. Many
windows have 0 colours here because their sheet lives in `enhancedStyle.js`/`enhancedPlusStyle.js` (counted above), not
because they are on tokens. "Theme branch" counts reads of `data-plus-dress`, `dataset.plusDress`, `themeFamily()`,
`activeTheme()`, `activeUiPack()`, `data-ui-family/theme`. "Own Escape/back" counts `'Escape'` literals and
`overlayAction(` calls (each is a window handling Escape itself instead of through the kit's layer stack).

| Window | File | Lines | Kit | Hex | rgba() | px font-size | font-family literal | Theme branch | Own Escape/back | Own style el |
|---|---|---|---|---|---|---|---|---|---|---|
| Main menu / pause hub | `src/ui/enhancedMenu.js` | 4568 | partial (3 kit calls) | 1 | 0 | 1 | 1 | 2 | 6 | 1 |
| Opening gate | `src/ui/introScreen.js` | 388 | partial (1 kit calls) | 24 | 2 | 4 | 0 | 0 | 1 | 0 |
| Chargen wizard (DOM) | `src/ui/enhancedChargen.js` | 1453 | no | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| Chargen tavern stages | `src/ui/tavernChargen.js` | 589 | no | 61 | 45 | 21 | 10 | 3 | 0 | 1 |
| Chargen classic (canvas fallback) | `src/ui/chargen.js` | 1311 | no | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Name picker | `src/ui/namePicker.js` | 65 | built (8 kit calls) | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Inventory | `src/ui/enhancedInventory.js` | 2951 | partial (6 kit calls) | 0 | 0 | 0 | 0 | 0 | 17 | 0 |
| Item compare (armourCard) | `src/ui/armourCard.js` | 180 | no | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Character sheet door | `src/ui/charSheetDoor.js` | 226 | no | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| Character sheet model | `src/ui/enhancedCharSheet.js` | 100 | no | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Stats card | `src/ui/statsCard.js` | 405 | no | 16 | 5 | 14 | 5 | 0 | 0 | 1 |
| Level up | `src/ui/enhancedLevelUp.js` | 406 | no | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| Growth tab | `src/ui/growth/growthTab.js` | 187 | no | 0 | 0 | 2 | 1 | 7 | 0 | 1 |
| Character Reset | `src/ui/characterRespecWindow.js` | 1484 | roles (9) | 0 | 0 | 15 | 4 | 0 | 2 | 1 |
| Spellbook (+Abilities page) | `src/ui/enhancedSpellbook.js` | 523 | no | 0 | 0 | 0 | 0 | 0 | 3 | 0 |
| Ability codex | `src/ui/abilityCodex.js` | 405 | no | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Hotbar | `src/ui/enhancedHotbar.js` | 1262 | partial (2 kit calls) | 50 | 26 | 17 | 2 | 0 | 0 | 1 |
| Quests window | `src/ui/quests/questBook.js` | 571 | built (92 kit calls) | 0 | 0 | 1 | 1 | 0 | 0 | 0 |
| Quest door (LogBook) | `src/ui/chronicleDoor.js` | 120 | no | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Held map | `src/ui/heldMap.js` | 2920 | no | 2 | 2 | 1 | 0 | 0 | 5 | 0 |
| World map 3D | `src/ui/worldMap3d/worldMapWindow.js` | 631 | no | 18 | 0 | 0 | 0 | 0 | 4 | 1 |
| World map style | `src/ui/worldMap3d/worldMapStyle.js` | 175 | no | 40 | 10 | 33 | 1 | 0 | 0 | 0 |
| Sea chart | `src/ui/etherChartWindow.js` | 801 | no | 38 | 34 | 2 | 0 | 0 | 1 | 1 |
| Social (friends/party/company) | `src/ui/socialPanel.js` | 2230 | no | 11 | 11 | 54 | 0 | 0 | 1 | 1 |
| Party panel | `src/ui/partyPanel.js` | 563 | no | 14 | 9 | 9 | 0 | 0 | 0 | 1 |
| Companion roster | `src/ui/companionRoster.js` | 505 | no | 31 | 0 | 23 | 0 | 0 | 0 | 1 |
| Profile card | `src/ui/profileWindow.js` | 414 | no | 12 | 4 | 19 | 0 | 0 | 1 | 1 |
| Chat panel | `src/ui/chatPanel.js` | 1872 | no | 37 | 28 | 28 | 0 | 0 | 4 | 1 |
| Crafting window | `src/ui/craftWindow.js` | 931 | roles (10) | 52 | 5 | 3 | 4 | 0 | 0 | 1 |
| Workstation modal | `src/ui/workstation/workstationModal.js` | 124 | no | 2 | 2 | 4 | 0 | 0 | 1 | 1 |
| Profession pages | `src/ui/profPages.js` | 2085 | no | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Workshop style | `src/ui/crafting/workshopStyle.js` | 120 | roles (1) | 11 | 2 | 17 | 0 | 0 | 0 | 1 |
| Provisioning page | `src/ui/provisioning/provPage.js` | 338 | roles (7) | 11 | 2 | 0 | 1 | 0 | 0 | 0 |
| Merchant trade | `src/ui/enhancedTrade.js` | 930 | no | 0 | 0 | 0 | 0 | 0 | 3 | 0 |
| Player trade | `src/ui/enhancedPlayerTrade.js` | 286 | no | 4 | 0 | 3 | 0 | 0 | 1 | 1 |
| Overland trade | `src/ui/tradeWindow.js` | 333 | no | 0 | 0 | 4 | 0 | 0 | 1 | 1 |
| Counter haggle | `src/ui/counterWindow.js` | 124 | built (21 kit calls) | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| Counter shell | `src/ui/counterShell.js` | 61 | partial (1 kit calls) | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| Hired traders page | `src/ui/vendorPage.js` | 235 | no | 7 | 0 | 5 | 0 | 0 | 0 | 1 |
| Broker | `src/ui/brokerWindow.js` | 382 | no | 0 | 0 | 0 | 0 | 0 | 1 | 1 |
| Account vault | `src/ui/accountVaultWindow.js` | 155 | no | 0 | 0 | 3 | 0 | 0 | 2 | 1 |
| Decorator panel | `src/ui/decorPanel.js` | 1623 | roles (4) | 0 | 0 | 28 | 3 | 0 | 2 | 1 |
| Firmament | `src/ui/firmamentWindow.js` | 1111 | no | 16 | 18 | 22 | 12 | 1 | 4 | 1 |
| Holdings pages | `src/ui/holdingsPages.js` | 427 | no | 35 | 4 | 17 | 0 | 0 | 0 | 1 |
| Family pages | `src/ui/familyPages.js` | 628 | no | 16 | 0 | 12 | 0 | 0 | 0 | 1 |
| Death screen | `src/ui/enhancedDeath.js` | 187 | no | 15 | 15 | 3 | 5 | 0 | 0 | 1 |
| Fortune (rp) | `src/ui/rp/fortuneWindow.js` | 201 | no | 53 | 8 | 14 | 7 | 0 | 1 | 1 |
| Naval plunder | `src/ui/navalPlunderWindow.js` | 251 | no | 19 | 5 | 11 | 0 | 0 | 1 | 1 |
| Gate boss bar | `src/ui/gateBossBar.js` | 390 | no | 52 | 57 | 10 | 0 | 0 | 0 | 1 |
| Vampire kit | `src/ui/vampire/vampKit.js` | 315 | no | 92 | 10 | 19 | 9 | 0 | 1 | 1 |
| Vampire court | `src/ui/vampire/courtWindow.js` | 148 | no | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| Vampire haven | `src/ui/vampire/havenWindow.js` | 183 | no | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| Discipline wheel | `src/ui/vampire/disciplineWheel.js` | 170 | no | 22 | 6 | 0 | 0 | 1 | 0 | 0 |
| Staff dock (in game) | `src/ui/staffDock.js` | 155 | roles (8) | 0 | 0 | 3 | 3 | 0 | 0 | 1 |
| Staff tags overlay | `src/ui/staffTags.js` | 184 | no | 6 | 6 | 4 | 0 | 0 | 0 | 0 |
| Staff flat map | `src/ui/staffFlatMap.js` | 156 | no | 2 | 8 | 4 | 0 | 0 | 0 | 0 |
| Staff panel page | `staff.html` | 235 | roles (3) | 35 | 3 | 26 | 1 | 0 | 0 | 0 |
| Staff panel shared ui | `src/tools/staff/ui.js` | 193 | no | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| Staff theme | `src/tools/staff/theme.js` | 60 | sheet only | 0 | 0 | 0 | 0 | 0 | 0 | 1 |


Summary of the table: 3 of the 58 surfaces are kit-built (quests, counter, name picker); 6 more import the kit for a
few pieces; 7 wear role classes. The vampire windows run a second kit (`vampire/vampKit.js`: its own window shell,
buttons, meters, `z-index: 13`, 92 hex colours) whose classic dress (`.vk-cls`, 17 rules) is dead because
`skinClass()` is the constant `'vk-enh'` (`vampKit.js:99`); `disciplineWheel.js:58-65` keeps a dead `enh ? … : …`
arm with literal colours. The staff panel is token-backed (every `staff.html` hex is a `var(--ui-*, fallback)`) but
has its own dialog, toast and button set (`src/tools/staff/ui.js`, `core.js`), not the kit's.

## 2. Flow walkthroughs

### 2.1 First launch to the first minutes in the world

Path (from `src/main.js:83-160`, `tools/firstHourProbe.mjs`):

1. Opening gate (`introScreen.js`, kit buttons): Begin or Skip intro. 1 press.
2. Main menu (`enhancedMenu.js`): New (offline) or Online. 1-2 presses. The ARENA2 data gate runs only after this choice
   (`main.js:111`, `ensureData()`).
3. Chargen hall (`scenes/chargenHall.js`) with the DOM wizard over it (`characters/chargenSession.js:319`,
   `ui/enhancedChargen.js`, stages in `ui/tavernChargen.js`). Journey (`tavernChargen.js:28-34`):
   Homeland (race pick, "Is that you?" confirm, gender) -> Class (method, then list pick, 10 questions, or custom) ->
   History (method, optional biography questions) -> Sheet (stats, skills, reflexes) -> Signature (ledger: first and
   last name, "How will you grow?", "Will your line endure?", Sign). The name and face screens are skipped
   automatically (`skipHidden`, `tavernChargen.js:59-76`).
4. `bootWorld` with `classic=1`: the starting dungeon. The name picker (`namePicker.js`) only asks if names are missing.
   Tips wait behind an opt-in "?" button with a count (`tutorialPopup.js:172`, `askForTips` at `:191`).

Counted steps for the shortest path: about 10 wizard screens, plus every bonus point spent by hand: the stat pool is
6-14 points (`characters/chargen.js:21-22`) and each skill group 6 (`:46`, three groups), so 24-32 single presses. The
probe spends them with 30 `=` presses per row over 10 rows (`firstHourProbe.mjs:145-149`). The game already has an
automatic spender (`spendPoolLowest`, `characters/chargen.js:127`) used for level-ups and headless characters, but the
wizard offers none (see UX-05).

Friction points:
- The ledger's Sign button reads "{n} points left to spend" but stays enabled (`tavernChargen.js:392-408`); pressing it
  raises the points box (`ui/chargen.js:803-807`). `left_` is computed once when the stage is built.
- The wizard's key handler sits on `window` in the capture phase and stops every Escape, Enter and arrow key
  (`enhancedChargen.js:1383-1394`, `:1428-1429`), so kit dialogs opened inside chargen cannot be answered from the
  keyboard (UX-02).
- Escape on the race screen cancels creation (`ui/chargen.js:873-874`) and the hall answers a cancel with a full page
  reload (`main.js:156`), with no question asked.
- If the DOM wizard fails to load, the classic canvas wizard takes over (`chargenSession.js:290-297`): a second
  implementation of the whole flow is still live as a fallback.

### 2.2 Inventory and equipping

Open: I (or F6), a toggle (`input.js:401`, `enhancedInventory.js:2829`). Equip: double-click (1 action), select then
Wear (2), drag onto the doll (1 drag), or right-click menu (2) (`enhancedInventory.js:1399-1412`, `:1652-1676`). Take
from a container: one click (`:1664`). Shift-click stows into an open store or drops (`:1656-1661`). Hover card on by
default (pref `plusItemHover`). Several paths for one action is good. Friction: the primary act labels "Wear", "Light"
and "Douse" are untranslated literals (`enhancedInventory.js:290-294`) beside the translated "Take off".

### 2.3 Item tooltips and comparison

One card builder (`infoCard` in `enhancedInventory.js`) serves the pack, the merchant (`showItemHover`,
`enhancedInventory.js:1532`), chat item links and the Company vault. The armour comparison runs the real equip and
entity-mods functions on a stand-in entity (`armourCard.js:44-70`). The weapon damage line and comparison do not use
what combat uses (UX-01).

### 2.4 Character sheet, skills and abilities

C / F5 opens the sheet page (`charSheetDoor.js:58`, host `#enhanced-sheetpage` with an inline `z-index:13`); if a
level is pending, the level-up page takes its place. The stats card computes hit and damage through the combat
formulas (`combat/combatStats.js:1`, `:137-153`).

Abilities have no window or key of their own: they are a "Spells / Abilities" toggle inside the Spellbook
(`enhancedSpellbook.js:149-159`, labels untranslated), reset to Spells on every open (`:499`). `inputActions.js` has no
Abilities action. A character without spells needs 2 actions every time (UX-06).

### 2.5 Quest window

One kit implementation (`quests/questBook.js`) mounted in the pause menu's Quests tab (`enhancedPauseTabs.js:43`) and
opened as a window by the LogBook key (`chronicleDoor.js:58`). This is the model the rest should follow. The canvas
`QuestJournalWindow` is still constructed for the canvas character sheet (`charSheetNav.js:18`), which only the
headless branch reaches (`charSheetDoor.js:48-52`, where the second `typeof document` test after a `return` is dead).

### 2.6 Maps

Nine map surfaces, none on the kit, each with its own Escape code: `heldMap.js` (2920 lines), `inkMap.js`,
`worldMap3d/worldMapWindow.js`, `automapWindow.js`, `exteriorAutomapWindow.js`, `travelMapWindow.js` (1671),
`wildZoneMap.js`, `etherChartWindow.js` (sea chart), `starChartWindow.js`.

### 2.7 Party and Company

`socialPanel.js` (2230 lines, 54 px font sizes) draws Friends, Party, Letters and the Company. Its empty, loading,
signed-out, guest and error states are complete (`:709`, `:792`, `:844-854`, `:1946-1952`). Friction:
- Removing a friend is an inline "Sure?" that expires after 4 s (`SOCIAL_CONFIRM_MS`, `:77`; `:726-728`), unlike every
  other confirmation in the game.
- The player's actions are defined twice: `socialRowActions` in `net/onlineWorld.js:229-236` (chat name menu, literals
  "Add friend", "Invite to party") and `ui/socialMenu.js:44` (plaque menu, translated); the panel's own button says
  "Invite" (`socialPanel.js:723`, literal).

### 2.8 Crafting

Five surfaces: the bench and provisioning in `workstation/workstationModal.js` (`craftWindow.js`, `provisioning/provPage.js`),
the pause menu's Crafting tab (`crafting/craftTab.js`), `craftHall.js`, and the classic potion, item and spell makers
through `enhancedPorts.js`. In the workstation, Escape is refused while a craft act runs, but the backdrop press and
the "Close (Esc)" button (literal) close it anyway (`workstationModal.js:73-79`; what happens to the running bench act
is unverified).

### 2.9 Shop and trade

Merchant: click the item (stage), Buy, then the Yes/No offer: 3 actions; quick sell: select, Quick sell, Yes
(`enhancedTrade.js:446-480`). This is Daggerfall's flow and the offer is the only confirmation. Six trade surfaces
exist (`enhancedTrade.js`, `enhancedPlayerTrade.js`, `tradeWindow.js` overland, `counterWindow.js`, `vendorPage.js`,
`brokerWindow.js`); only the counter is on the kit.

Housing transfer to another player takes five modal steps in a row (target, price prompt, furnishings Y/N, goods Y/N,
final confirm; `homeTransferWindow.js:85-143`), each a separate `ChoiceWindow` or `InputMessageBoxWindow`.

## 3. What works (preserve)

- The kit's layer stack (`kit/layerStack.js`): one Escape per press, focus returned, modal key isolation, the busy hold on
  a press, the ladder. The design is right; its reach is the problem (UX-03).
- Live theme switching through tokens (`theme/themeManager.js`) and the ratchet in `tools/uiCheck.mjs`.
- One item card for pack, shop, chat link and vault (`infoCard`).
- The armour comparison through the real equip functions (`armourCard.js:44-70`) and the stats card through the real
  combat formulas (`combat/combatStats.js`, header comment at `:1`).
- Spell cost shown with the same function casting charges (`calculateCastCost`: `playerWindows.js:136`,
  `magic/hostMagic.js:959`).
- The Quests window: one kit implementation, three doors.
- `socialPanel.js` state coverage and the safe refusal fallback (`net/accountClient.js:786`).
- Opt-in tips behind the "?" counter, and several equip paths (double-click, drag, menu, button).
- `counterShell.js`: the bridge that puts a kit window into the game's overlay slot.
- `tools/firstHourProbe.mjs` as the end-to-end regression for the first hour.

## 4. Findings

### UX-01 Weapon damage on the item card and in the comparison is not what combat deals

- **System**: item card, wear comparison, combat.
- **Files**: `src/items/itemInfo.js:155-158` (`weaponDamageRange`), `:134-137` (`itemDamageLine`); `src/ui/armourCard.js:72-77`,
  `:162-170`; `src/combat/meleeRework.js:17`, `:20-49`, `:89`, `:144-152`; `src/combat/pcaao.js:376-391`;
  `src/combat/formulas.js:235-236`; `src/combat/combatStats.js:137-153`; `src/characters/entityMods.js:87-91`.
- **Evidence**: the card shows `itemMinDamage + material .. itemMaxDamage + material`. Both combat cores roll that range
  and then apply `weaponDamageMods` (loot affix %, heirloom %, the straight-blade steady floor), the strength modifier,
  and the blow mods, which with `MELEE_REWORK.on = true` multiply every player blow by `WEAPON_POWER` (dagger 1.33,
  short bow 1.42, crossbow 1.60, longsword 1.00). The stats card applies all of these (`combatStats.js:137`, `:149-153`),
  so the Stats page and the item card disagree for the same weapon. Example: Dagger 1-6 against Longsword 2-16
  (`characters/weapons.js:57-58`, `:80`, `:85`): the comparison shows +1/+10, while the rework's own table says a
  dagger was measured at 0.71 of a longsword before the 1.33 lift. A rare weapon's "+N% damage" affix is not in the range.
  Two copies of the material table also exist: `WEAPON_MATERIAL_MODIFIER` (`formulas.js:89`, used by combat) and the
  `weaponMaterialModifier` switch (`weapons.js:117-130`, used by the card); equal today. `ROUND_SECONDS` is defined
  twice (`combat/abilities/buffDuration.js:4`, `items/sigilSets.js:29`).
- **Player impact**: players compare weapons by a number that ranks them differently from what they deal; short blades,
  bows and crossbows read weaker than they are, affixed weapons read like plain ones.
- **Root-cause solution**: one estimate function in `combat/combatStats.js` (the damage part of `computeCombatStats`,
  with `ESTIMATE` and a reference foe) that returns the expected per-hit range for an entity and a weapon; the card's
  damage line and `wearComparison` call it and label the old range as "Base". Make `weapons.js` read
  `WEAPON_MATERIAL_MODIFIER` instead of its own switch; export one `ROUND_SECONDS`.
- **Dependencies/risks**: the estimate needs the entity (the shop and chat-link cards have one: `deps.entity`); blow mods
  must not spend state (they already honour `info.estimate`). Weapons in `customItemClass` and the crossbow/ballista spans
  go through the same functions.
- **Verification**: a node test that for dagger, longsword, short bow and an affixed sword the card's numbers equal
  `computeCombatStats` for the same entity; open the pack and the Stats page side by side.
- **Severity**: High.

### UX-02 Chargen swallows Escape and Enter before kit dialogs see them

- **System**: character creation, kit dialogs.
- **Files**: `src/ui/enhancedChargen.js:1383-1394`, `:1428-1429`; `src/ui/tavernChargen.js:244`, `:266-283`;
  `src/ui/skinsPanel.js:102`; `src/ui/kit/layerStack.js:26-49`.
- **Evidence**: the wizard listens on `window` in the capture phase and calls `preventDefault` and `stopPropagation` for
  every `overlayAction` (Escape, Enter, arrows, `+`, letters outside text fields). The kit's layer stack listens on
  `document` in the capture phase, which runs after `window`. The appearance stage's "own paperdoll" tab mounts the
  skins panel, whose Delete opens a kit `confirmDialog`. Escape on that dialog moves the wizard back a step instead of
  answering the dialog; Enter on its focused button is prevented. The sign-in layer (`accountLayer`,
  `tavernChargen.js:287-300`) has the same exposure for Escape. **Unverified in a browser** (read from code).
- **Player impact**: the keyboard and the controller's back (sent as Escape) stop working in dialogs during the first
  ten minutes of the game; the wizard changes screen behind an open dialog.
- **Root-cause solution**: the wizard's `onKey` returns at once while `topLayer(document)` is set (exported by
  `layerStack.js:131`); better, the wizard stands as a kit layer itself so the stack orders it.
- **Dependencies/risks**: small; touches only the wizard's key path. Same pattern exists in 57 other window-level
  capture handlers (UX-03).
- **Verification**: in chargen, open own paperdoll, press Delete, press Escape: the dialog closes and the stage stays.
  Add a case to `tools/uiKit.test.mjs` with a window-capture handler and a kit dialog.
- **Severity**: High.

### UX-03 Three close stacks; the kit's Escape guarantee holds only inside kit windows

- **System**: Escape, QuickDial (Tab), outside press, controller back.
- **Files**: `src/ui/windowStack.js` (the game's window stack), `src/ui/enhancedOverlays.js:7-41` (`registerOverlay`,
  48 users, closes the top overlay on the QuickDial key), `src/ui/kit/layerStack.js` (14 `openWindow` users); 58
  `window`/`globalThis` capture `keydown` listeners in `src/ui` (e.g. `enhancedInventory.js:2892`, `charSheetDoor.js:130`,
  `workstation/workstationModal.js:85`, `vampire/vampKit.js:286`, `socialPanel.js:2128`).
- **Evidence**: `docs/UI.md` states "Escape and the controller's back close the top layer, once". Only kit layers are on
  that stack. Kit windows that must also close on QuickDial add `registerOverlay` by hand (`counterShell.js:57`,
  `tavernServiceWindow.js`, `worldEventsBoard.js`); `namePicker.js`, `questBook.js` (when opened directly),
  `conversationWindow.js` and `written/writingWindow.js` do not. Closing on an outside press differs by window: 29 files
  use `closeOnOutsideTap`, 5 close on a backdrop `mousedown`, 6 kit windows pass `outside: true`, the kit default is off.
  68 files under `src/ui` compare `key === 'Escape'` themselves.
- **Player impact**: the same key does different things by window: Tab closes some windows and not others; a click
  beside a window closes some and not others; with a legacy window under a kit dialog, the legacy window's capture
  handler hears Escape first.
- **Root-cause solution**: make the layer stack the one authority: `registerOverlay` becomes a thin call that opens a
  non-visual layer entry (or the stack consults it), QuickDial is handled by the stack, `openWindow` registers itself;
  window-capture handlers return while `topLayer()` is not theirs. Pick one outside-press rule per window kind (menus
  close, windows do not) in the kit.
- **Dependencies/risks**: high fan-out (48 + 58 call sites); do it in two steps: the bridge first (no window changes),
  then remove the hand-added `registerOverlay` calls. The game's `windowStack.js` for canvas windows stays.
- **Verification**: `tools/uiKit.test.mjs` cases for QuickDial and Escape order across a legacy overlay and a kit dialog;
  manual: open the pack, open a kit dialog over it, press Escape and Tab.
- **Severity**: High.

### UX-04 Five families of confirmation dialog

- **System**: confirmations and questions.
- **Files**: kit `confirmDialog` (5 call sites in 4 files); `ChoiceWindow` (`talkWindow.js:46`; 79 sites in 21 files);
  `YesNoBox`/`MessageBox`/`DecisionBox`/`InputMessageBoxWindow` (53 sites in 29 files); staff `confirmAct`
  (`tools/staff/ui.js:181`); `socialPanel.js` inline "Sure?" (`:726-728`); about 14 bespoke confirm functions
  (`enhancedRest.js:229`, `enhancedMenu.js:572`, `enhancedTrade.js:446`, `enhancedSpellbook.js:437`,
  `firmamentWindow.js:569`, `homeTransferWindow.js:91`/`:136`, `enhancedTavern.js:126`, `worldModes.js:8576`, ...).
- **Evidence**: counts above. `homeTransferWindow.js:85-143` chains five modals for one offer.
- **Player impact**: confirmations look, read and answer differently (letter keys "Y: ...", Yes/No buttons, a word that
  changes in place, a dialog); a multi-field action becomes a wizard of single questions.
- **Root-cause solution**: `ChoiceWindow` and `YesNoBox` keep their canvas model but render through one DOM face that uses
  `confirmDialog`'s markup and roles (as `enhancedPorts.js` does for the guild windows); multi-question flows such as the
  house offer become one kit form with a summary and one confirm.
- **Dependencies/risks**: `ChoiceWindow` carries key codes per option that some callers depend on (Escape as "cancel");
  keep them as button hotkeys.
- **Verification**: grep counts fall; the house offer is one window in a probe.
- **Severity**: Medium.

### UX-05 Character creation makes every bonus point a separate press

- **System**: chargen stats and skills.
- **Files**: `src/ui/enhancedChargen.js:517`, `:590`, `:937-946`, `:991-1009`; `src/ui/chargen.js:803-807`, `:1029-1037`;
  `src/characters/chargen.js:21-22`, `:46`, `:127-135`.
- **Evidence**: 6-14 stat points and 3 x 6 skill points are spent one press each; Sign and the skills step refuse while
  any remain. `spendPoolLowest` exists and is used for level-ups (`charSheetDoor.js:213`, `characters/advancement.js:115`)
  but not offered here. Pool words are untranslated ("balanced", "N to distribute", `enhancedChargen.js:517`, `:590`).
- **Player impact**: 24-32 presses of busywork before the first step in the world, for players who do not care to tune.
- **Root-cause solution**: a "Spend for me" button on the stats and skills stages calling a flow method that applies
  `spendPoolLowest` to the working values; the ledger's Sign reads the live pool.
- **Dependencies/risks**: none for rules (same spender as level-up); a changelog line.
- **Verification**: `tools/firstHourProbe.mjs` uses the button instead of 300 `=` presses; chargen still refuses with
  points left when the button is not used.
- **Severity**: Medium.

### UX-06 Combat abilities are hidden in the Spellbook

- **System**: abilities window.
- **Files**: `src/ui/enhancedSpellbook.js:149-159`, `:491-499`; `src/ui/spellbookDoor.js:60`; `src/ui/inputActions.js`
  (no Abilities action).
- **Evidence**: the ability codex (`abilityCodex.js`) is reachable only as the second page of the Spellbook, which opens
  on Spells every time; the page labels are untranslated literals.
- **Player impact**: a warrior looks for abilities under "Spellbook"; two actions every visit.
- **Root-cause solution**: an `Abilities` input action (unbound by default if no key is free) that opens the same window
  on the Abilities page; remember the last page for the session; open on Abilities for a character with no spells.
- **Dependencies/risks**: low; the codex and drag-to-hotbar code are unchanged.
- **Verification**: bind the action, press it, the Abilities page opens; a mage still lands on Spells.
- **Severity**: Medium.

### UX-07 The controller sees DOM windows by an id prefix; two pad models

- **System**: controller navigation in menus.
- **Files**: `src/ui/gamepadInput.js:333-347`, `:402`, `:463-465`; `src/ui/kit/kit.js:100-104`; `src/ui/menuPad.js:25-40`, `:196`;
  `src/main.js:93`.
- **Evidence**: in the world the pad switches to its pointer mode (virtual cursor, back sent as Escape) when
  `overlayActive()`, `overlayOpen()` (the `registerOverlay` list) or a visible body child whose id starts with
  `enhanced-` exists. Kit windows are a `div.ui-layer` with no id. A kit window opened without `registerOverlay` and
  without the host's `townTalk.overlayActive` therefore may leave the pad driving the character. The front door uses
  spatial focus navigation (`menuPad.js` `nextFocus`), attached only there (`main.js:93`) and detached after; in game the
  pad is a cursor. **Unverified** which kit windows are affected in play.
- **Player impact**: on a controller, some windows cannot be closed with back or pointed at; menus behave differently
  before and after entering the world.
- **Root-cause solution**: `domWindowUp` also returns true when `openLayerCount(document) > 0`; longer term, attach
  `menuPad` focus navigation to kit layers (they already trap Tab and focus their first control).
- **Dependencies/risks**: depends on UX-03's bridge for a clean single signal.
- **Verification**: with a pad, open the name picker and the Quests window in the world; back closes, the stick moves the
  cursor and not the character.
- **Severity**: Medium.

### UX-08 The Grimoire runtime re-inker still runs in the default theme

- **System**: theming (default theme `bunnyfall-grimoire`).
- **Files**: `src/ui/grimoireDress.js:2428-2497` (`reink`, `MutationObserver`, `setInterval(reink, 2000)`), `:477` (`inkCss`).
- **Evidence**: decision D3 says the token contexts replace runtime repainting; the re-inker still reads every `<style>`
  and repaints it every 2 s, keyed by text length, and never repaints inline styles. The 62 inline colour writes and the
  `vampKit.js` / `disciplineWheel.js` inline palette (`#2b323b`, `#e9e4d9`) are therefore stone on parchment.
- **Player impact**: windows built with inline colours do not follow the default theme; a 2 s timer and a body-wide
  observer run for every player by default.
- **Root-cause solution**: keep lowering literal colours until `inkCss` has nothing to do, then delete the re-inker; in
  the meantime move `vampKit.js` and `disciplineWheel.js` onto tokens and delete the dead `.vk-cls` dress.
- **Dependencies/risks**: the long tail is the 3666 counted colours; vampKit alone is a contained PR.
- **Verification**: `uiCheck` counts; Bunnyfall Grimoire screenshots of the court, haven and discipline wheel.
- **Severity**: Medium.

### UX-09 Type is outside the tokens, and the text size preference is dead

- **System**: typography, accessibility.
- **Files**: `src/ui/theme/themes.js:20` (`--ui-fs-*`); `src/ui/uiPrefs.js:102` (`textScale: 0`); `src/ui/enhancedMenu.js:4278`
  (the only read); `tools/uiCheck.mjs` (no font count).
- **Evidence**: 2185 px font sizes and 296 literal font families in `src/ui` against 77 `var(--ui-fs-*)` reads. The
  `textScale` pref has no setting row and no reader that applies it. Only the chat has a text size (`chatLook.js`).
- **Player impact**: no way to enlarge window text; themes cannot set a reading size.
- **Root-cause solution**: add `pxFontSizes` and `fontFamilies` to `uiCheck` COUNTS so they only fall; scale the
  `--ui-fs-*` tokens from a real text size setting; convert the largest files (`socialPanel.js`, `worldMapStyle.js`,
  `chatPanel.js`, `decorPanel.js`) first.
- **Dependencies/risks**: counting is free; converting changes layout and needs screenshots in four themes.
- **Verification**: `uiCheck` shows the new counts; the setting changes the Quests and Social windows' text.
- **Severity**: Medium.

### UX-10 Theme branches that remain, including one that moves layout

- **System**: themes.
- **Files**: `src/ui/growth/growthTab.js:88` (the level page door depends on `data-plus-dress`) and `:169-175`
  (layout rules keyed on the dress); `src/ui/skyWindow.js:48`; `src/ui/collections/wardrobePart.js:123`;
  `src/ui/tavernChargen.js:555-557` (`!important` hex on the dress); `src/ui/speakerStage.js:43`; `src/ui/farmingHud.js:28`;
  `src/ui/uiCalmStyle.js:10`; `src/ui/enhancedStyle.js:2391`; `src/ui/vampire/vampKit.js:99` and
  `disciplineWheel.js:58` (dead branch).
- **Evidence**: D10 ("a theme paints and never moves or resizes a piece") is broken by `growthTab.js:88` and `:169-175`;
  `docs/UI.md` lists it as still to move. `uiCheck` blocks `isEnhanced()` and the old prefs but not `dataset.plusDress`
  or `data-plus-dress` selectors.
- **Player impact**: the Growth tab behaves differently by theme; a few pieces keep dark-theme colours in parchment.
- **Root-cause solution**: a `uiCheck` rule refusing `data-plus-dress`/`dataset.plusDress` outside `grimoireDress.js`
  (with the 7 current files as a shrinking allowlist); move the Growth layout into a neutral sheet.
- **Dependencies/risks**: low.
- **Verification**: `uiCheck` rule; Growth tab looks the same in Enhanced Plus and Bunnyfall Grimoire at 720 px height.
- **Severity**: Low (Medium for the Growth layout).

### UX-11 Empty, loading and error states are hand-written per window

- **System**: window states.
- **Files**: kit `uiEmpty`/`uiLoading` (`kit.js:162-178`, used by `questBook.js` only), `uiList` (0 users); phrases in
  `decorPanel.js:1181`, `:1328`, `accountVaultWindow.js:87`, `noticeWindow.js:60`, `:70`, `vendorPage.js:19`, `:218`,
  `enhancedReport.js:110`, `growth/growthTab.js:83`, ...; 216 empty `catch {}` blocks and 90 `.catch(() => {})` in `src/ui`
  (e.g. `accountVaultWindow.js:141`, `brokerWindow.js:360-361`).
- **Evidence**: more than 30 loading lines with five verbs ("Loading", "Reading", "Looking", "Asking", "Checking"); one
  names the server to the player: "Asking the account service about your rooms..." (`decorPanel.js:1328`). Several
  windows read data with `.catch(() => null)` and render, so a failed read shows the loading line or an empty list.
- **Player impact**: a failure can look like "nothing here" or an endless "Loading"; inconsistent wording.
- **Root-cause solution**: a small state helper in the kit (`uiState({ loading, error, empty })`) built on `uiEmpty` and
  `uiLoading`, used first by the account-backed windows (vault, broker, decorator, notices, traders); errors go through
  `accountRefusalText`.
- **Dependencies/risks**: low per window.
- **Verification**: with the account service stopped, each converted window shows an error line and a retry.
- **Severity**: Low to Medium.

### UX-12 Terminology, labels and feedback channels

- **System**: words and notices.
- **Files/evidence**: 51 distinct translation keys whose English is "Close" (`kit.close`, `trade.close`, `heldMap.close`,
  ...), plus "Exit", "Done", "Leave", "Back", "Cancel"; close glyphs `✕`, `×`, `X`, `×`, `✕` in 35 places.
  Untranslated: "Wear"/"Light"/"Douse" (`enhancedInventory.js:290-294`), "Spells"/"Abilities" (`enhancedSpellbook.js:152`),
  "Close (Esc)" (`workstationModal.js:73`), "Add friend"/"Invite to party" (`net/onlineWorld.js:233-234`), "Invite"
  (`socialPanel.js:723`). Feedback: 131 `setMidScreenText` calls in 32 files, the kit `toast` (3 calls), and separate
  toast stacks in `socialPanel.js:588`, `profHud.js:51`, `eventBoard.js:82` and the staff panel.
- **Player impact**: the same action has different names; untranslated strings in translated windows.
- **Root-cause solution**: one shared key per common verb (`kit.close`, `kit.cancel`, `kit.back`) and the kit's close
  button in every window head; route passing notices that are not combat text through `toast`.
- **Severity**: Low.

### UX-13 Workstation closes on a backdrop press during a craft act, not on Escape

- **Files**: `src/ui/workstation/workstationModal.js:73-79`.
- **Evidence**: Escape returns early while `.cw-act` exists; the backdrop `mousedown` and the Close button call
  `closeWorkstation()` without that test; `closeWorkstation` sets down provisioning work only. What happens to a running
  bench act is **unverified**.
- **Solution**: one guard used by all three close paths. **Severity**: Low.

## 5. Top 5 improvements (benefit against complexity and risk, one PR each)

1. **Item card damage from the combat estimate** (UX-01). Files: `src/combat/combatStats.js` (export a per-weapon
   estimate), `src/items/itemInfo.js` (`itemDamageLine`, `weaponDamageRange` labelled base), `src/ui/armourCard.js`
   (`wearComparison`, `compareBlock`), `src/ui/enhancedInventory.js` (card label), `src/characters/weapons.js` (read
   `WEAPON_MATERIAL_MODIFIER`), a new `tools/itemCardDamage.test.mjs`, `CHANGELOG.md`. High benefit, contained, the
   functions exist.
2. **Kit dialogs answerable during chargen** (UX-02). Files: `src/ui/enhancedChargen.js` (`onKey` returns while
   `topLayer()` is set), `tools/uiKit.test.mjs`. Very small, removes a keyboard and controller dead end in the first
   minutes.
3. **"Spend for me" in chargen** (UX-05). Files: `src/ui/chargen.js` (flow `autoSpend()` with `spendPoolLowest`),
   `src/ui/enhancedChargen.js` (button on the stats and skills stages, translated pool words), `src/ui/tavernChargen.js`
   (live Sign label), `tools/firstHourProbe.mjs`, `CHANGELOG.md`. Small, high benefit for new players.
4. **Abilities door** (UX-06). Files: `src/ui/inputActions.js` (action and label), `src/ui/spellbookDoor.js` (open on a
   page), `src/ui/enhancedSpellbook.js` (remember the page, default for spell-less characters, translated labels),
   `src/ui/tutorialCatalogue.js` (mention the key), `CHANGELOG.md`. Small.
5. **Bridge the close stacks for Tab and the controller** (UX-03 step 1, UX-07). Files: `src/ui/kit/layerStack.js`
   (QuickDial closes the top layer), `src/ui/enhancedOverlays.js` (consult the layer stack), `src/ui/gamepadInput.js`
   (`domWindowUp` also checks `openLayerCount()`), remove the hand-added `registerOverlay` in `src/ui/counterShell.js`,
   `src/ui/tavernServiceWindow.js`, `src/ui/worldEventsBoard.js`; tests in `tools/uiKit.test.mjs`. Medium: shared input
   code, needs a pad test in the browser.

Next in line: add px font sizes, font families and `data-plus-dress` reads to `tools/uiCheck.mjs` (UX-09, UX-10) so they
can only fall; move `vampire/vampKit.js` onto tokens and delete its dead classic dress (UX-08).

## Method

- `node tools/uiCheck.mjs` (node_modules present); `git log` on `tools/uiCheck.baseline.json` for the history.
- A scratch Node script over `src/ui`, `src/tools` and `staff.html` (comments, data URLs and SVG removed) counting hex
  colours, `rgba(`, px `font-size`, literal `font-family`, theme reads, `'Escape'`/`overlayAction(`, `createElement('style')`
  and kit builder calls; an acorn walk for colours written through `Object.assign(el.style)`, `el.style.x =` and
  `setProperty`.
- `grep` for dialog classes, close labels, loading phrases, keydown listeners and kit users; reading of the flows'
  modules. The host files (`world.js`, `worldModes.js`, `dungeonContext.js`, `exterior.js`) were grepped by name only.
- The `codex` MCP server did not connect in this session; no codex card was consulted.
