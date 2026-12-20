# FEEL: the combat interaction loop and game feel

Audit of the player's combat loop (input, action start, animation, simulation, feedback, recovery, next decision) on
`main` @ 7a58ed84f2 (2026-12-14). Numbers, formulas and caps are out of scope; they are covered by
`docs/archive/combat-audit/` and fixes R0-R8. Timings below are quoted only where they shape feel. No code was changed.

Method: read the code paths from the input listeners to the feedback sinks, checked each module's import site and the
setting that gates it, and computed swing timings with the game's own functions (`swingFrameSeconds`,
`rriMeleeWeaponAnimTime`) in a node script. Nothing was run in the browser; items that need an in-game check say so.

Defaults that decide what a new player gets (verified):

| Setting | Default | Where |
|---|---|---|
| `Controls/WeaponSwingMode` | `2` (Click or Hold: random direction, held button repeats) | `src/platform/settings.js:144` (`PORT_DEFAULTS`) |
| `Controls/BowDrawback` | `True` (press to draw, release to loose) | `src/platform/settings.js:144` |
| `Controls/CameraRecoilStrength` | `3` | `src/platform/settingsDefaults.js:154` |
| Combat impact (hit-stop, camera nod, hurt edge) | on (`combatImpact` pref, `initial: true`) | `src/mods/features.js:370-376`, `src/combat/combatFeel.js:34-37` |
| Technique camera motion | `1` | `src/ui/uiPrefs.js:43`, `src/combat/technique/techniqueFx.js:136-139` |
| Enhanced AI (telegraphed blows, poise, stagger) | on (`enhancedAI`, `initial: true`) | `src/mods/features.js:218-228`, `src/ai/tactics.js:18` |
| Weapon Widget | on; `Modules.Recoil` off | `src/mods/modSettings.js:580-598` |
| Shield Widget | on; `Modules.Recoil` off | `src/mods/modSettings.js:532-556` |
| Better Ambience damage shake | on | `src/mods/modSettings.js:821-840` |
| RRI weapon balance (swing time override) | on | `src/mods/modSettings.js:487`, `src/mods/rriKits.js:34-45` |
| RR advanced archery (draw-priced bows) | on | `src/mods/modSettings.js:504`, `src/combat/bowDraw.js:16` |

## 1. Execution map

### 1.1 Melee

1. **Input.** The swing button (`SwingWeapon`, right mouse by default; `src/ui/input.js:238-250`) is fed as a level,
   not an edge: `mousedown` calls `weaponRig.attackInput(0, 0, true)` and `mouseup` calls it with `false`
   (`src/ui/worldKeys.js:156,159`; the same in `src/scenes/exterior.js:3925-3926`). A swing bound to a key or pad
   button is polled once a frame (`src/scenes/frame/motorFrame.js:131-137`). Mouse motion with the button held is fed as
   drag only in Gesture mode (`routeMouseDrag`, `src/scenes/shared.js:1191-1196`); the click modes keep looking.
2. **Latch.** `attackInput` stores `_held` and accumulates the drag (`src/combat/weaponRig.js:624-637`). The press edge
   it computes (`pressed`) is used only for a bow while an ability is busy.
3. **Start.** Once a frame `weaponRig.frame()` steps the ability rig first, then calls
   `playerWeapon.gesture(_dx, _dy, _held, ...)` behind the `canAttack` gate (`src/combat/weaponRig.js:710,738-751`).
   In mode 2 `gesture` rolls one of six directions at random on the rising edge, or on every frame while held
   (`src/combat/playerWeapon.js:287-294,308-310`). The swing goes through `requestBasicAttack`
   (`src/combat/abilities/rig.js:761-770`), which starts it now, or queues it one deep if an ability owns the hands.
   `basicSwing` -> `machineAttack` refuses while the machine is not Idle (`src/characters/weaponStates.js:136-145`).
4. **Action start.** `fpAttack` tells the motor to drop a dodge or leap charge (`attackStarted`), bumps `swing.n` for the
   third-person body and peers, and hands the Morrowind arm the blow schedule (`src/combat/weaponRig.js:525-532`).
   No sound plays at the press.
5. **Timing.** One machine for player and foes (`src/characters/weaponStates.js:176-218`): 5 ticks per strike, the hit
   at the end of tick 2 (`HIT_FRAME_MELEE = 2`, `:104-105`), `done` after tick 5. Tick length is
   `swingFrameSeconds` (`:61-63`, bounds 0.09-0.40 s) or, by default, the RRI override (`src/mods/rriRealism.js:153-165`),
   then swing-pace mods (weapon mastery, up to +50%). Hits land at a fixed frame; the hit is 40% into the swing and 60%
   is recovery. RRI timing at Speed 50, Strength 50, before mastery (computed):

   | Weapon | Hit (ms) | Swing (ms) | Recovery after hit (ms) |
   |---|---|---|---|
   | Hand-to-hand, Dagger | 358-361 | 895-903 | 537-542 |
   | Shortsword | 372 | 931 | 559 |
   | Katana / Longsword | 414 / 427 | 1035 / 1067 | 621 / 640 |
   | Mace / Battle Axe | 439 / 458 | 1099 / 1145 | 660 / 687 |
   | Dai-katana / Claymore | 445 / 472 | 1114 / 1181 | 669 / 709 |
   | Warhammer / War Axe / Flail | 493-497 | 1231-1243 | 738-746 |

   At Speed 80 every row is about 23% shorter; at Speed 30 about 16% longer. Each tick is rounded up to whole frames,
   because the accumulator is reset instead of carried (`m.acc = m.tick == null ? 0 : m.acc - tick`, `:191`).
6. **Simulation.** On the `hit` event the host resolves the blow: exterior in
   `src/scenes/frame/combatFrame.js:95-132`, dungeon at `src/scenes/dungeonContext.js:4664` and `:7827-7841`, interiors
   in `src/scenes/worldModes.js:11907-11950`. `resolveHit` strikes every foe whose body centre is within
   `WEAPON_REACH = 2.5` m of the eye, inside the camera frustum, with a clear line (`src/combat/playerWeapon.js:37-39,61-63,
   500-517`); `canSee` measures eye to body centre (`src/characters/exteriorFoes.js:1191-1198`). Fatigue is drained at
   the hit frame, hit or miss (`combatFrame.js:100,107`).
7. **Feedback on a landed blow** (all default on): hit sound and blood at the foe
   (`exteriorFoes.js:1210-1215`), pain voice, knockback that can push the foe into its hurt animation
   (`src/combat/hostCombat.js:293-299`, `src/characters/enemyMotor.js:823-856`), red sprite flash for 0.3 s
   (`src/combat/hitFlash.js:1-24`), hit spark or critical burst (`src/combat/meleeHitFx.js:30-38`, drawn through
   `src/systems/sifrit/sifritFx.js:144`), hit number with a Backstab tag (`src/ui/hitNumbers.js:9-20,111-117`, mounted by
   `src/ui/enhancedHud.js:492`), hit-stop of 45-160 ms scaled by the share of health taken, critical and kill
   (`src/combat/combatFeel.js:20-31,51-59,72-83`) that runs the player's weapon machine and every foe pool at 6% speed
   (`src/combat/hitStop.js:5-16`, `src/combat/playerWeapon.js:402`, `src/characters/enemyMotor.js:25`), and a camera
   and hands nod alternating left and right (`combatFeel.js:78-82`). With Enhanced AI, a blow on a foe winding up a
   telegraphed attack adds to its poise and can break it into a stagger (`src/ai/tactics.js:135-161`,
   `src/combat/hostCombat.js:317-340`).
8. **Feedback on a miss.** Against a foe in reach: the swing sound or, for parrying foes, a parry sound
   (`exteriorFoes.js:1216-1224`) and "Miss" (`hitNumbers.js:12`). Against nothing: the swing sound at the hit frame
   (`combatFrame.js:129`), as in DFU (`WeaponManager.cs:424`). The Weapon Widget also plays the swing sound at the hit
   frame (`src/combat/weaponWidget.js:276`).
9. **Recovery.** Ticks 3-5. The Weapon Widget (default renderer for the sprite weapon) shows a lean during the 2 wind-up
   ticks and plays the strike frames from the hit, at a fifth of a tick each (`weaponWidget.js:260-297`). The next
   swing can start the frame after `done`.
10. **Cancels.** A double-tap dodge with any weapon grip, or a fully charged two-handed leap, calls `movementStarted` ->
    `movementRig.interrupt` -> `playerWeapon.endLoadoutAttack()`, which resets the machine to Idle at once
    (`src/player/motor.js:422-428,1933-1934`, `src/combat/weaponMovement.js:19`, `src/combat/weaponRig.js:403-411`,
    `src/combat/playerWeapon.js:376-384`). Movement speed is not reduced while attacking: the motor's speed depends on
    run, crouch, sneak, swim, rattle and racial pace only (`src/player/motor.js:1875-1896`), and ground velocity is set
    from input each fixed step with no acceleration unless `MovementAcceleration` is on (`motor.js:1903-1906`,
    `src/player/moveAxes.js:29-40`).

### 1.2 Bows and crossbow (BowDrawback on, the default)

1. Press: `gesture` starts `StrikeUp` on the rising edge only (`src/combat/playerWeapon.js:260-271`). The draw sprite
   reaches its held frame after 3 ticks of 62.5 ms, 187 ms (`BOW_DRAWN_HOLD_FRAME = 3`, `weaponStates.js:109`;
   `weaponWidget.js:356-366`).
2. Release at the held frame: `StrikeDown` continues from frame 3; the loose sound at frame 4 (62.5 ms) and the shot at
   frame 5 (125 ms) (`weaponStates.js:200-208`). A release before frame 3 fires automatically when frame 3 is reached.
3. The draw time is noted at release (`noteRelease`, `src/combat/bowDraw.js:40-42`) and prices the shaft:
   below 200 ms -40 to-hit, below 500 ms -10, and damage `x(ms/500)` up to 500 ms (`src/mods/rrRealism.js:25-45`).
4. The arrow flies straight at 33.75 m/s (`src/magic/spellcast.js:11-12`, `src/combat/arrowFlight.js:245`). A landed
   arrow gives half a melee hit-stop and no camera nod (`combatFeel.js:24,75-77`), a red flash, blood, a hit number and
   a 3D hit sound (inverse rolloff from 1 m, `arrowFlight.js:432`, maxDistance 16, `src/audio/audio.js:34-42`).
5. Recovery starts at `done` (frame 7): `getBowCooldownTime` x0.9 for draw-priced bows (1.19 s at Speed 50), x2 for the
   crossbow (`weaponStates.js:92-94,209-213`, `bowDraw.js:19`, `playerWeapon.js:407-414`).

### 1.3 Spells

The readied spell takes the swing press (`magic.interceptAttack`, `src/magic/hostMagic.js:1218-1222`) and fires on the
next frame (`firePending`, `:1223-1230`; the `held` argument is the pause state). `castInput` spends the magicka and
starts the hands (`:907-947`); the release frame comes after 5 x 40 ms divided by the cast rate (0.2 s at rate 1) and the
hands recover for 0.7 s / rate (`src/combat/fpsSpellCasting.js:19-29,98-113`). The missile leaves along the aim taken at
the click and flies at 25 m/s (`hostMagic.js:940,1054`).

### 1.4 Defence

- **Passive:** a held shield cuts every physical blow by 5/8/12/18% (Buckler/Round/Kite/Tower), a staff by 10%
  (`src/combat/meleeRework.js:84-102,159`). The glance turns a landed foe blow into a quarter by Dodging, Agility and
  armour weight, with the line "The blow glances off." (`src/combat/glance.js:29-46`, `src/combat/formulas.js:400`).
- **Active:** there is no block, guard or parry input. The player's options are stepping out of reach before a foe's
  hit frame (foe melee checks reach and facing at its own hit frame, `exteriorFoes.js:749-779`), the double-tap dodge
  (any direction, 250 ms window, 1.2 m in 0.16 s, 2.4 m with a one-handed grip, no fatigue, no cooldown, no
  invulnerability; `motor.js:410-442`), the two-handed charged leap, and ability shields from the hotbar
  (`src/combat/abilities/abilityShieldNote.js`).
- **Telegraphed blows (Enhanced AI):** big blows draw a ground mark and glint during the wind-up. Being inside the mark
  0.25 s before it lands and outside when it lands is a perfect dodge: a parry sound, a "Perfect" word and a punish
  window 1.5x longer, during which the foe takes 1.3x damage (`src/ai/tactics.js:193-201,516,553-575`,
  `src/ai/tells.js:55-58,169-172`, `src/combat/hostCombat.js:403`). Breaking poise staggers the foe for 0.8-1.4 s at
  1.25x damage taken (`tells.js:36-39`, `tactics.js:157-161,184-185`). Each foe throws one of these every 8-15 s
  (6-11 s elite) (`tells.js:77`); ordinary swings between them have no telegraph beyond the sprite.
- **Taking a hit:** red damage flash, Better Ambience shake (`src/audio/betterAmbience.js:317,495`), a kick away from
  the attacker and a hurt-edge flash toward it (`combatFeel.js:85-97`), the DFU camera recoil
  (`src/player/cameraRecoiler.js`, driven from `src/scenes/frame/inputFrame.js:83`; per-frame `healthLost` from
  `src/ui/hudVitals.js:162-174` keeps its sway near 0.5 degrees after the first frame), and a pain voice. Foe blow
  effects (push, rattle, knockdown, bleed) arrive through `src/combat/blowEffects.js:40-54`.

### 1.5 Abilities

Hotbar presses call `requestHotbarAbility` (`src/combat/abilities/rig.js:779-815`); the engine runs wind-up, active
beats and recovery (`src/combat/abilities/engine.js:77-140`). A press during a committed delivery is queued one deep
(`rig.js:798-804`), and a basic attack during a wind-up cancels it (`rig.js:761-770`). The hotbar flashes on a good
press, shakes on a refusal with the reason as a caption (`src/ui/enhancedHotbar.js:612-640`), and shows the cooldown as
whole seconds over a dimmed slot (`src/items/quickslots.js:741-753`). Cooldowns run 6-60 s.

## 2. What works well (preserve)

- **One machine for everything.** Player, foes, sprite, widget, Morrowind arm, third-person body and peers all read
  `weaponStates.js`; the arm gets the blow schedule so its contact pose lines up with the hit
  (`weaponRig.js:525-532`, `playerWeapon.js:423-425`), and a ranged hit waits for the arm's release key
  (`weaponRig.js:569-599`).
- **Layered, scaled hit feedback.** Hit-stop grows with the share of health taken and with critical and kill
  (`combatFeel.js:51-59`), the nod alternates sides, sparks differ for criticals, and foes flash. One feature switch
  (`combat-impact`) and one motion slider govern the camera parts, in every theme.
- **Directional hurt feedback.** The kick leans away from the attacker and the edge toward it lights (`combatFeel.js:85-97`).
- **A real read-and-react loop for big blows.** Ground marks, glint, wind-up audio, poise breaking, iron blows that
  cannot be broken, perfect dodges with their own sound and word, and punish windows (`tactics.js`, `tells.js`).
- **Click modes keep the camera free** while the button is held (`shared.js:1191-1196`); the held button repeats swings
  in the default mode.
- **Ability input forgiveness.** "One press is enough": a basic attack or hotbar press during a committed ability is
  kept and fired at the first opening (`rig.js:761-770,798-804,615-624`); spells readied from the hotbar queue through
  the hands' recovery (`hostMagic.js:416-418`).
- **Jump forgiveness hooks** (buffer and late jump) in the motor (`motor.js:14-19,1917-1924`).
- **The leap trap was already found and fixed** for jumps: only a full-charge leap cancels a swing
  (`motor.js:10-13`, card `weapon-grip-dodges-and-charged-leaps`). The same reasoning applies to dodges (FEEL-01).
- **Foe melee is fair at the hit frame**: reach and facing are checked when the blow lands, so stepping back works
  (`exteriorFoes.js:754`).

## 3. Findings

### FEEL-01 (high): a double-tap dodge skips the rest of any swing or shot, for free

- **System:** melee and bow recovery; weapon-grip dodges.
- **Path:** `motor.js:_captureDodge` (`:410-433`) -> `if (grip || this._airDodge) this.stats.movementStarted?.()` (`:427`)
  -> `weaponMovement.js:19` -> `weaponRig.js:405-410` `movementRig.interrupt()` -> `playerWeapon.js:376-384`
  `endLoadoutAttack()`, which rebuilds the machine as Idle and keeps only `now` and `cooldownUntil`.
- **Evidence:**
  - A dodge is allowed mid-swing: `_captureDodge`'s `allowed` test reads ground, swim, ride, paralysis, wall, parkour
    and climb state, nothing about the weapon machine (`motor.js:411-412`).
  - The hit has already landed at tick 2 of 5 (`weaponStates.js:105`), so the remaining 3 ticks (537-746 ms at Speed 50,
    table in 1.1) are thrown away and `machineAttack` accepts the next swing at once (only `cooldownUntil` blocks it,
    and melee never sets it).
  - Bows: `cooldownUntil` is set only at `done` (`weaponStates.js:209-213`). A dodge after the shot (frame 5) and
    before `done` (frame 7), a 125 ms window, leaves the previous shot's `cooldownUntil` in place, so the 1.19 s
    recovery is skipped. Bows are two-handed, so their grip is 2 and the dodge interrupts (`weaponMovement.js:11-18`).
  - The leap version of this was fixed on 2026-12-10 (commit 6d7555e392) with the trap "a tap then cancels a two-handed
    swing's recovery for free, which players used to chain heavy swings"
    (`tools/codex/cards/weapon-grip-dodges-and-charged-leaps.md`). The card notes "Dodges are unchanged".
  - The dodge costs no fatigue and has no cooldown; the swing's fatigue was already paid at the hit.
- **Player impact:** holding attack and tapping a direction twice after each hit gives a swing roughly every
  0.45-0.6 s instead of 0.9-1.24 s, close to double the swing rate, with no cost. Recovery stops being a commitment, which
  flattens the difference between weapon families and makes enemy punish windows less relevant.
- **Root-cause solution:** let the dodge cancel the animation but not the time. In the interrupt, when the strike is
  past its hit (`machine.frame >= hitFrame`, or `damageDone`), convert the remaining strike ticks into a lockout:
  `machine.cooldownUntil = machine.now + remainingTicks * tick` (melee) and, for a ranged machine past its shot, the
  normal recovery (`machine.cooldown ?? getBowCooldownTime`). Before the hit, keep the free cancel (the changelog's
  "Dodge out of your own swing"). Implement as a `PlayerWeapon.interruptForMovement()` beside `endLoadoutAttack`, so a
  loadout swap keeps today's behaviour.
- **Dependencies/risks:** `machineAttack` already honours `cooldownUntil` for every machine, so no new gate is needed.
  The Weapon Widget waits on `machineIsAttacking()`, so it will idle during the lockout; check that the widget's
  offset slide reads well. Ability interrupts (`interruptCombatAbility`) are separate and unchanged. Update the card
  and the changelog.
- **Verification:** extend `tools/combatAbilities.test.mjs` (it already covers the leap): start a swing, step past the
  hit, call `movementStarted`, assert a new `basicSwing` is refused until the lockout passes; same for a bow between
  frames 5 and 7. In the browser, hold attack with a longsword and double-tap after each hit; the swing rate must match
  plain holding.

### FEEL-02 (medium): with draw-and-release bows, a press during recovery is dropped, and holding does nothing

- **System:** bow input (default `BowDrawback = True`).
- **Path:** `playerWeapon.js:256-272`. `rise` is true only on the first frame the button is down (`:257-258`);
  `machineAttack(m, 'StrikeUp')` returns false while `m.now < m.cooldownUntil` (`weaponStates.js:137`).
- **Evidence:** `if (rise && m.state !== 'StrikeUp' && machineAttack(m, 'StrikeUp')) return 'StrikeUp'; return null;`
  The press is consumed on that frame whatever the result, and later frames see `rise === false`. The drawback-off path
  has a queue for exactly this (`_bowQueued`, `:273-283`, "a press made while the bow recovers is kept until then"); the
  default path does not. Recovery after a release is 250 ms of release frames plus 1.19 s at Speed 50 (crossbow x2).
- **Player impact:** an archer who presses a little early, which is natural after a 1.4 s wait, gets no draw and must
  let go and press again. It reads as an unresponsive bow.
- **Root-cause solution:** remember a press made while the machine cannot draw (`_bowPressPending = true` when
  `rise && !machineAttack(...)`), and start `StrikeUp` on the first frame the machine accepts it if the button is still
  held; clear the flag on release. This is the drawback-on twin of `_bowQueued`.
- **Dependencies/risks:** small; `cancelHold()` (`:324-331`) and `endLoadoutAttack()` must clear the new flag. The
  ability-busy path in `weaponRig.attackInput` (`weaponRig.js:629-635`) already re-checks `_held`.
- **Verification:** unit test on `PlayerWeapon` with `bowDrawback: true`: release, step into recovery, press and hold,
  step past `cooldownUntil`, expect `StrikeUp`. In game: hold the button through the recovery and see the draw start.

### FEEL-03 (medium): melee presses are not buffered, and a press shorter than a frame is lost

- **System:** melee input.
- **Path:** `weaponRig.js:624-637` stores only the level `_held`; `weaponRig.js:740-751` passes `_held` to `gesture`;
  `playerWeapon.js:287-294` derives `rise` from that level once a frame; `basicSwing` fails while the machine is busy
  and nothing keeps the press (`requestBasicAttack` keeps it only while an ability owns the hands, `rig.js:761-770`).
- **Evidence:**
  - A `mousedown` and `mouseup` that both arrive between two frames leave `_held === false` when `gesture` runs, so no
    swing starts. The press edge `pressed` (`weaponRig.js:626`) is used only for bows.
  - In mode 2 a press during a swing that is released before the swing ends is dropped; in mode 1 (Click) every press
    during a swing is dropped, held or not (`playerWeapon.js:291`).
  - The changelog promises the opposite for abilities: "One press is enough: the attack waits for you, so there is no
    need to mash through recovery" (2026-12-08).
- **Player impact:** taps in the last part of a swing do nothing, which invites mashing. Very short clicks (trackpad
  taps, low frame rates) can miss entirely. Unverified: how often real clicks fall inside one frame; trackpad
  tap-to-click is the likely case.
- **Root-cause solution:** latch press edges in `attackInput` (`_pressQueued = true; _pressAt = now`) and let `frame()`
  pass `pressed` to `gesture` alongside `held`. In `gesture`, treat a queued press as a rise, and keep it for a short
  window (about 200 ms) if `basicSwing` refuses because the machine is busy, so a press in the last part of a swing
  fires on the next free frame. One press, one swing.
- **Dependencies/risks:** keep the buffer one deep and short, or mashing players get extra swings. The dodge cancel
  (FEEL-01) should land first, or a buffered press after a dodge-cancel will make that loop easier. Hosts that call
  `attackInput` directly (`dungeonContext.js:4442`, `worldModes.js:12678`) need no change.
- **Verification:** unit test: `attackInput(0,0,true)` then `attackInput(0,0,false)` before `frame()`; expect one
  swing. Press during the last tick of a swing; expect the next swing to start the frame after `done`.

### FEEL-04 (medium): the bow gives no sign of a full draw

- **System:** bow feedback.
- **Path:** `weaponWidget.js:356-366` (sprite reaches frame 3 after 3 x 62.5 ms and holds), `bowDraw.js:13`
  (`BOW_FULL_DRAW_TICKS`, 8 ticks at 500 ms), `rrRealism.js:25-45`.
- **Evidence:** the drawn pose appears at 187 ms, while the shot keeps -40 to-hit below 200 ms, -10 below 500 ms and
  scales damage by `ms/500` up to 500 ms. Nothing reads the draw time for display: `restedDrawFull`,
  `BOW_FULL_DRAW_TICKS` and `fullDrawMs` are referenced only in `playerWeapon.js`, `balance/ranged.js`, `bowDraw.js` and
  `rrRealism.js`. A quick tap fires automatically when frame 3 arrives, at about 37% damage and -40 to-hit.
- **Player impact:** the animation says "ready" at 187 ms but full power comes at 500 ms; players release early and read
  bows as weak or erratic, with no way to learn the threshold.
- **Root-cause solution:** a full-draw cue at `RR_FULL_DRAW_MS`: a short existing sound (a creak or tick from
  `SOUND`), a one-frame brightening or tightening of the crosshair (`src/ui/hudCrosshair.js`), or both. Detect the
  crossing in `weaponRig.frame()` from `m.isBow && m.state === 'StrikeUp'` and `m.ticks * tick`. Only for draw-priced
  bows (`drawPriced`).
- **Dependencies/risks:** low; no balance change. The crossbow has no draw price and needs no cue.
- **Verification:** probe that holds a draw and logs the cue time (expect 500 ms of game time, paused time excluded);
  by ear and eye in game.

### FEEL-05 (medium): defence has almost no active decisions, and the passive ones give no feedback

- **System:** defence.
- **Path:** shield `meleeRework.js:84-102,159`; glance `glance.js:38-46`, `formulas.js:400`; shield widget recoil
  `shieldWidget.js:342-372`, default off at `modSettings.js:556`; dodge `motor.js:410-442`; telegraph cooldown
  `tells.js:77`.
- **Evidence:** no block, guard or parry input exists (no action, no handler; `grep` of `src/combat`, `src/player`,
  `src/ui/input.js`). The shield's 5-18% applies to every physical blow with no sound or motion, because the shield
  widget's recoil and its impact sound only run with `Modules.Recoil` on (`shieldWidget.js:343,368`), and even then
  the default condition `Attack On Shield` reacts only to body parts the shield covers (`:370-371`), while the block
  share applies to all parts. The glance is text only. Telegraphed blows, the one read-and-react loop, come once every
  8-15 s per foe.
- **Player impact:** between telegraphs, defence is spacing and the dodge; a shield's value is invisible, so carrying
  one feels like nothing. Fights against ordinary foes reduce to trading swings.
- **Root-cause solution (two separate pieces):**
  1. Feedback now: show and sound the existing block. Turn the shield widget's `Modules.Recoil` on by default with
     `Recoil.Condition` `Any Hit` (3), so every physical hit the share reduced kicks the shield and rings
     (`shieldWidget.js:342-357`). Optionally show a small "Blocked" word with the amount the share removed.
  2. Design later (owner decision): an active guard on a held key (raise the shield or weapon: a larger share from the
     front, a fatigue drain per blocked blow, slower walk, no attacking), with a timed-guard bonus against telegraphed
     blows. Large; needs its own plan and numbers through `src/combat/balance/defence.js`.
- **Dependencies/risks:** piece 1 is a default change in `modSettings.js`; check that the Morrowind-arm path, which does
  not draw the shield sprite, still plays the impact sound or skips it consistently. Piece 2 touches balance (the audit's
  guard floor counts `shield-block` as a guard registrant, `blowTaken.js:8-13`).
- **Verification:** piece 1: with a shield, take hits from a rat and from an archer; the shield kicks and rings each
  time. Unit test that the default condition reacts to an uncovered body part.

### FEEL-06 (medium): dodges fire by accident and have no cue

- **System:** movement and dodge.
- **Path:** `motor.js:410-433,435-442`; `weaponMovement.js:11-18` (grip 0 when sheathed or empty-handed).
- **Evidence:** `allowed` does not test the grip, so a double-tap of any movement key within 250 ms dashes 1.2 m in
  0.16 s with the weapon sheathed, in town, near ledges or while lining up a jump. Tapping W twice to nudge forward is
  enough. No sound, FOV change or camera motion marks the dodge; `_stepDodge` only moves the collider. There is no
  setting to turn it off. The changelog describes dodges with a weapon drawn ("With a one-handed weapon drawn,
  double-tap a direction to dash twice as far"); the card says "any grip".
- **Player impact:** unexpected short dashes out of combat (including toward ledges and water), and in combat a dodge
  that is hard to read as an action.
- **Root-cause solution:** require `grip > 0` (a drawn weapon) for a ground dodge, as the changelog describes; add a
  short whoosh and a small camera roll or FOV kick through `kickFx`; add an on/off switch in the controls settings.
- **Dependencies/risks:** confirm with the owner that unarmed dodges are not wanted (Hand-to-hand kits read the glance,
  not the dodge). The air dodge after a leap is grip 2 already.
- **Verification:** unit test on the motor: grip 0, double-tap, expect no dodge. In game: walk in town tapping W.

### FEEL-07 (medium, partly verified): melee reach is measured to the body centre, so short foes can out-reach the player

- **System:** hit detection.
- **Path:** `playerWeapon.js:61-63,506`; `canSee` in `exteriorFoes.js:1191-1198` (eye to `feet + height/2`);
  foe reach `enemyMotor.js:45,339` (`_dist` is foe centre to player centre, `MELEE_DISTANCE = 2.25`).
- **Evidence:** DFU casts a ray from the camera toward the collider centre and accepts it if it hits the collider within
  the reach (`WeaponManager.cs:977-985`), i.e. to the body surface; the port compares the distance to the centre
  (`dist <= WEAPON_REACH`). Geometry: a 1.8 m foe stopping at 2.25 m is reached with 0.11 m to spare (eye 1.7 m,
  centre 0.9 m: 2.39 m). A foe 0.8 m tall stops 2.19 m away horizontally and its centre is 2.55 m from the eye: out of
  reach, while it can still hit. Unverified: the idle heights of the small foes (rats, spiders, imps) in practice.
- **Player impact:** swings that visibly overlap a small foe count as out of range; the player must step in to land
  blows the foe lands from where it stands.
- **Root-cause solution:** subtract the foe's body radius from the measured distance (or test the nearest point of its
  capsule), as DFU's surface ray does, in the shared `canSee` builders (exterior foes, city guards, dungeon), keeping
  `WEAPON_REACH` unchanged.
- **Dependencies/risks:** a small reach increase against every foe; the combat audit's TTK figures assume today's reach
  only implicitly (positioning was not modelled, `docs/archive/combat-audit/11-NUMERICAL-BENCHMARKS.md:241`). Three `canSee`
  copies must change together.
- **Verification:** a node probe over `ENEMY_BASICS` idle heights computing the reach margin at `MELEE_DISTANCE`; then
  in game against a rat standing still.

### FEEL-08 (low): with the Weapon Widget, the hit lands before the blade reaches its contact frame

- **System:** melee animation and feedback order.
- **Path:** `weaponWidget.js:260-284`.
- **Evidence:** the widget holds the idle lean while `machineFrame() < hitFrame()`, then starts the strike frames on the
  frame the machine emits `hit` and advances one frame per `tickTime = tick / 5` (`:262,283`), so the sprite reaches its
  own hit frame (2) about 80 ms (Speed 50) after the blood, sound, number and hit-stop. With the widget off, the plain
  sprite shows frame 2 on the hit (`weaponRig.js:956-958`).
- **Player impact:** a faint "effect before cause" on every landed swing with the default renderer.
- **Root-cause solution:** start the widget's strike frames one or two widget ticks before the machine's hit (it can
  read `playerWeapon.strikeSchedule().hitAt`, as the Morrowind arm does), so its contact frame and the hit coincide.
- **Dependencies/risks:** low; widget-only. Keep the Recoil path consistent.
- **Verification:** frame-by-frame capture of a swing with timestamps of the `hit` event and the widget's frame 2.

### FEEL-09 (low): hit-stop holds the foes and the swing's clock, not the visible weapon

- **System:** hit-stop.
- **Path:** `playerWeapon.js:402` (machine at 6%), `weaponWidget.js:440-450` (`stepSecondsWaits(dt)` with raw `dt`),
  `weaponRig.js:837` (widget gets raw `dt`).
- **Evidence:** the widget keeps playing its strike frames through the hold, while the machine's remaining ticks are
  delayed by up to 0.15 s (0.16 s hold at 6% speed). The pause is therefore seen on the foes and the camera nod, and
  felt as a longer recovery after a hit than after a miss.
- **Player impact:** the hold reads weaker than intended, and the next swing after a landed blow comes slightly later
  than after a miss, with no visual reason.
- **Root-cause solution:** scale the widget's `dt` by `hitStopScale()` for its swing coroutine (not for bob or inertia),
  so the blade freezes with the foe.
- **Dependencies/risks:** low; also check the twin `offWidget` and the Morrowind arm (`fpArm.update(dt)`), which should
  follow the same rule.
- **Verification:** capture a hit with a long hold (a kill) and check the blade pauses.

### FEEL-10 (low): direction modifiers are random in the default swing mode

- **System:** melee input.
- **Path:** `playerWeapon.js:43-50,308-310,461,548-551`; default mode 2 at `settings.js:144`.
- **Evidence:** in Click and Click or Hold, the direction is drawn at random from six, and its modifier (StrikeDown +4
  damage -10 to-hit, StrikeUp -4 damage +10 to-hit, and so on) still applies. Only Gesture mode lets the player choose.
- **Player impact:** a per-swing variance the player cannot see or control; no choice of attack per swing in the
  default controls.
- **Root-cause solution:** either use neutral modifiers when the direction was not chosen (as abilities already do with
  `ABILITY_SWING`, `:42`), or let the movement keys choose it in the click modes (strafe left/right -> side cuts,
  forward -> StrikeDown, back -> StrikeUp). The second is a design change and needs the owner.
- **Dependencies/risks:** the first touches balance numbers (the audit's lane); the second changes animations seen by
  peers (`swing.strike` is already on the wire).
- **Verification:** unit test on `playerAttackOptions` for a click swing.

### FEEL-11 (low): the "Hit Detection" setting does nothing

- **System:** settings.
- **Path:** `src/ui/mouseControlsWindow.js:150,181`, `src/ui/settingsMap.js:74`, `src/ui/settingsLaw.js:11`.
- **Evidence:** `MeleeAttacks/MeleeAttackDetection` (Performance/Quality) is shown and saved, but no combat code reads
  it (`grep MeleeAttackDetection src` finds only UI, law and defaults). DFU's Quality mode also tests points above,
  below and beside the centre for view and line of sight (`WeaponManager.cs:956-1010`).
- **Player impact:** a setting that changes nothing; players who pick Quality expect fewer whiffs on partly hidden foes.
- **Root-cause solution:** implement the four extra view and line tests in the shared `canSee` when the setting is 1,
  or remove the setting from the window.
- **Verification:** unit test of `canSee` with a foe whose centre is just off screen.

### FEEL-12 (low, partly verified): a missed swing plays the swing sound twice

- **System:** audio.
- **Path:** `weaponWidget.js:114,276` (widget, every swing at the hit frame) and `combatFrame.js:129`,
  `dungeonContext.js:7841`, `worldModes.js:11950` (host, on a swing that meets nothing).
- **Evidence:** both call `audio.playOneShot(swingSoundFor(weapon), 1.1)` within a frame of each other on a miss into
  the air. Unverified by ear: whether the two instances read as one louder sound or a flam.
- **Player impact:** misses sound louder than hits' swing layer; minor.
- **Root-cause solution:** let the host skip its no-enemy swing sound while the widget is on and drawing (the widget
  already owns the swing sound), or have the widget skip it when the host will play it.
- **Verification:** count `playOneShot` calls per swing in a probe.

### FEEL-13 (low): swing ticks are rounded up to whole frames

- **System:** timing.
- **Path:** `weaponStates.js:191` (`m.acc = m.tick == null ? 0 : m.acc - tick`), acknowledged in `blowSchedule`
  (`:157-170`).
- **Evidence:** each of the 5 ticks lasts `ceil(tick / dt) * dt`; at 60 fps a 105 ms tick lasts 117 ms (+11%), at
  30 fps 133 ms. DFU's coroutine timing behaves similarly, so this is parity.
- **Player impact:** fast weapons and high Speed feel slower at low frame rates; the swing rate differs between
  players' machines.
- **Root-cause solution:** carry the remainder (`m.acc -= tick`) for melee as for fixed-tick machines, and drop the
  `ceil` in `blowSchedule` to match.
- **Dependencies/risks:** changes swing rate slightly upward at low fps; the audit's benchmarks assume the formula
  time, so this moves the game toward them.
- **Verification:** unit test stepping a machine at dt = 1/30 and 1/144 and comparing `done` times.

## 4. Top 5 improvements (benefit relative to complexity and risk)

1. **Dodges keep the recovery (FEEL-01).** Convert the skipped part of a strike past its hit, and a shot's recovery,
   into `cooldownUntil` on a movement interrupt. Touch: `src/combat/playerWeapon.js` (new `interruptForMovement`),
   `src/combat/weaponRig.js:403-411`, `tools/combatAbilities.test.mjs`,
   `tools/codex/cards/weapon-grip-dodges-and-charged-leaps.md`, `CHANGELOG.md`.
2. **Bow presses during recovery are kept (FEEL-02).** Add the drawback-on queue beside `_bowQueued`. Touch:
   `src/combat/playerWeapon.js:256-272,324-331,376-384`, a unit test in `tools/`, `CHANGELOG.md`.
3. **Full-draw cue for bows (FEEL-04).** A sound and a crosshair flick at 500 ms of draw for draw-priced bows. Touch:
   `src/combat/weaponRig.js` (detect the crossing in `frame()`), `src/ui/hudCrosshair.js`, `src/audio/soundClips.js`
   (pick an existing clip), `CHANGELOG.md`.
4. **Melee press latch and short buffer (FEEL-03).** Edge latch in `attackInput`, 200 ms one-deep buffer in `gesture`.
   Touch: `src/combat/weaponRig.js:624-637,740-751`, `src/combat/playerWeapon.js:248-306`, a unit test, `CHANGELOG.md`.
   Land after item 1.
5. **Make the shield's block visible (FEEL-05 piece 1).** Shield widget recoil on by default with condition Any Hit.
   Touch: `src/mods/modSettings.js:556,576`, optionally `src/combat/shieldWidget.js:367-372`, `CHANGELOG.md`.

Next in line: FEEL-06 (grip-gated dodge with a cue, small but needs the owner's word on unarmed dodges) and FEEL-07
(reach to the body surface, small code but a balance-visible change).
