# Co-op combat moves: design note

Owner request (2026-12-15): more depth in combat, with moves between players. Three moves:

1. **Throw** another player forward.
2. **Springboard**: leap off another player.
3. **Cover** another player with your raised shield (F3).

Throw moves another player's body, so it is at the "unrestricted PvP" boundary. **Owner's answer (D-16, 2026-12-15):
throwing is limited only by the party.** Any party mate may throw another; there is no Company rule, no opt-in and no
place rule. What is kept is not about who: a block still refuses, the motor's own states refuse (climbing, swimming,
riding and the rest), the thrown client refuses a throw into a hazard, and a movement key cancels it. Throw (C1, C4)
is built; cover and springboard wait for the owner's word on the rest of this note.

## What exists today

- Each client runs its own motor (`src/player/motor.js`); peers see a pose stream. A foe's blow on me is decided on
  my client, and so is my shield guard (`src/combat/shieldGuard.js`).
- Directed frames between players (`trade`, `duel`, `wed`, `page`, `wild`) go through the relay to `to`, with the
  sender's account stamped as `sub` and a per-sender funnel (`server/src/message/frames/duel.js` is the pattern). On
  arrival, `_directedIn` (`src/net/online.js`) gates them and `mayReach(kind, sub, me)` (`src/net/reachLaw.js`)
  decides: a block refuses, each kind can be from everyone, friends or nobody, and Busy or AFK holds the ask.
- Party mates: `isPartyMate(id)` (`src/net/onlineWorld.js`). Companies: `src/net/guildLaw.js` (up to 10 members).
- Motor hooks: `blowPush(vx, vz)` (a foe's shove, stepped by `_pushStep`), `_captureDodge` (a short scripted move),
  the two-handed weapon leap (`JUMP_SPEED * sqrt(3)`) and `techniqueLaunch(dir, along, up)`. `fallStart` is set on the
  first airborne frame (about the takeoff height), not at the top of the arc; fall damage is read from
  `landedFallDistance = fallStart - landing height` on the frame after touchdown.
- Guard registrants on the blow-taken door multiply, then pass the smooth guard floor (`DEFENCE.GUARD`: keep never
  below 0.15, knee at 0.40), so one more guard cannot make anyone close to immune.

## Consent (as built, D-16)

A throw is decided on the **moved player's** client:

1. **Party.** The two are party mates (`isPartyMate`). Anyone else gets no menu row, and a forged request is dropped
   without an answer.
2. **Block.** `coop` is in `BLOCKED_KINDS`, so a blocked account's request never arrives.
3. **The moved player's state.** The motor refuses while swimming, climbing, riding, levitating, knocked down,
   paralyzed or frozen (`techniqueLaunch`).
4. **No juggling.** One throw by the same thrower in `COOP.THROW.coolS` (1.5 s), one waiting at a time.
5. **No hazard.** The moved client predicts its own arc (the motor's gravity, sampled every 0.05 s against the
   collider) and refuses the throw if the arc ends in deep water, lava or another damaging floor, off the navigable
   area, or more than the safe fall height below the launch point. The throw is refused, never shortened. As built:
   a sample with no floor under it, a floor more than `FALL_DAMAGE_THRESHOLD` (5 m) below the launch anywhere under
   the arc, or a landing below the motor's water plane (`waterSurfaceY`, where the scene sets one). Lava and other
   damaging floors are not known to the player side yet.
6. **A way out.** A change of movement keys in the first 0.15 s cancels the throw before it lifts.

Springboard (owner, 2026-12-15): **only off a crouching party mate.** Crouching is the base's consent, so nobody is
used as a springboard while doing something else. Cover (agreed as described below) moves nobody and needs no
consent; it works between party mates only.

## Online

- **Throw** is a request, not a command. The thrower's client sends a directed frame `{ t: 'coop', data: { to, k:
  'throw', d: [dx, dz] } }` (relay `world307`; the client sends none to an older relay, which would close the socket). The relay routes it like `duel` (to the named player in the same room, with
  `sub`, a per-sender funnel of a few a second). The thrown player's client runs the consent checks above and, if
  all pass, applies the launch to its own motor and answers `{ k: 'thrown' }` (or nothing). This matches F3, where
  the defender's client decides its own guard. The relay does not need to know the rules.
- **The pose field `gd`** (as built, `combat/coopStance.js`): bit 0 crouching, bit 1 guard up, bits 2-3 the shield
  (Buckler to Tower). Left out at 0; `validPose` refuses anything outside 1-15 rather than clamping it (a clamp would
  turn junk into "Tower shield raised"); `lerpPose` carries it to the peer's drawn pose.
- **Springboard** runs on the jumper's client only: the motor's `jumpBoost` asks `springBoost()`, which looks for a
  crouching party mate within 1 m and level within 0.6 m and multiplies the launch by `sqrt(3)` (about three times as
  high). The base gets a `{ k: 'boost' }` frame for the line. No body but the jumper's moves.
- **Cover** runs on the ally's client: a guard registrant `shield-cover` reads the party mates' `gd`. The struck
  listener sends the covered blow's damage to the holder (`{ k: 'cover', n }`), whose client spends it through
  `guardCovered` (the same poise and fatigue code as a guarded blow).
- Frames are small and rare (a throw a few seconds apart), so the relay's existing per-sender funnels are enough.
  A new relay frame needs `server/src/message/frames/coop.js`, a `parseClient` case in `wire.js` with bounds, and
  a codex check (`npm run codex -- routes`).

## Motor hooks

- The throw uses the existing `motor.techniqueLaunch(dir, along, up)`: it refuses the states listed under Consent, sets
  `velY` and a fixed air velocity, and interrupts weapon movement. No new motor code was needed.
- **No fall damage from the throw's own arc** comes from the motor as it is: a fall is measured from where the flight
  began, so a level landing deals nothing and a drop is measured from the launch height
  (`tools/benchThrow.test.mjs` proves both through the real motor).
- **Springboard** would reuse the jump with a larger launch speed, under the same rule.
- Numbers (throw speed, arc, springboard factor, cover angles and costs) go in a new `COOP` table in
  `src/combat/balance/`, like `DEFENCE.SHIELD_GUARD`.

## Cover

- **Who is covered:** an ally within 1.5 m of the holder, behind the holder relative to the attacker: the angle at the
  holder between the attacker and the ally is at least 120 degrees. In short, the holder stands between the blow and
  the ally. Melee blows and arrows only; spells and area blows (the `ring` and `slam` shapes) are not covered.
- **On the ally's client:** a guard registrant `shield-cover` (`registerBlowTakenMod(..., { guard: true })`), fed
  the holder's pose bits. Its keep is the holder's shield keep (Buckler 0.55 to Tower 0.25). It multiplies with the
  ally's own guard and passes the guard floor like every other guard, so an ally guarding behind a Tower shield
  keeps no less than the floor allows. The holder's parry window is not shared: only the holder parries.
- **What it costs the holder:** each covered blow costs the holder the poise and fatigue of a guarded blow, as if the
  holder had taken it. The ally's client sends `{ k: 'cover', dmg }`, and the holder's client spends it through the
  same code as `guardStruck` (it can break the guard). The holder harms only themselves by trusting it, and it is
  rate-limited. Holding the guard already drains fatigue, so covering is a real choice.

## Feedback

- **Sounds** (`src/audio/coopSounds.js`, made in WebAudio, no files, through the master bus so Sound volume applies):
  a throw is a low heave and air sweeping up (both players); a springboard a thump and a rising twang (the jumper and
  the base); a covered blow a struck-metal clang of four inharmonic partials (the covered player, and the holder while
  their guard pays).
- **Lines** (through `t()`): "You throw {name}.", "{name} throws you.", "{name} can't be thrown right now.", "You keep
  your feet.", "You leap off {name}.", "{name} leaps off you.", "Covered by {name}." and "You cover {name}." (the
  cover lines at most every 3 s); the "Throw forward" row in the peer menu.
- **HUD marks** on both crosshairs (`hudCrosshair.js` quads; the enhanced reticle's classes `covered`, `covering`,
  `spring` with `var(--ui-info)` and `var(--ui-mark)`): a bar above while a party mate's raised shield is within reach
  (it covers me from blows on its far side), a bar below while my raised shield is within reach of a party mate, and a
  gold chevron while I stand beside a crouching party mate (jump now). Set each online frame; they lapse after 0.5 s
  unset, so leaving online play clears them.

## Testing

- **Node, two clients in one process** (the pattern of `tools/puppetParry.test.mjs`): the throw request through
  `parseClient`; each consent rule refuses (stranger, opt-in off, block, Busy, wrong state, hazard ahead); cover's
  angle rule; the cost reaching the holder's guard poise.
- **Bench** (`tools/lib/bench.mjs`): the throw arc through the real motor lands where predicted, takes no fall damage
  landing level or higher, and the full fall from the launch height when far below; springboard height; a movement
  key cancels.
- **Browser:** two clients (two pages on one dev server) to see the throw, the pip and the sounds; the container's
  software GL is slow, so this is a look, not a timing test.
- Mutation-check each new test.

## Order

1. C1: the `COOP` balance table and the motor's `throwLaunch` with the fall cap (bench tests). Changes nothing yet.
2. C2: cover (pose bits, registrant, the cost frame). Built; the HUD pip is not.
3. C3: springboard off a crouching party mate. Built.
4. C4: throw (the `coop` frame, consent, hazard check, feedback). **Waits for the owner's answers.**
5. C5: two-client browser check of all three and a changelog entry.

## Questions for the owner

1. Answered (D-16): throwing is limited only by the party.
2. Answered: springboard only off a crouching party mate.
3. Answered: cover agreed as described.
