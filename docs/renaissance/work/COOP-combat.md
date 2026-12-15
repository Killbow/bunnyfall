# Co-op combat moves: design note

Owner request (2026-12-15): more depth in combat, with moves between players. Three moves:

1. **Throw** another player forward.
2. **Springboard**: leap off another player.
3. **Cover** another player with your raised shield (F3).

Throw moves another player's body, so it is at the "unrestricted PvP" boundary. **Nothing that moves another player
is built until the owner answers the consent questions at the end.** Cover and springboard move only their own
player, so they can be built first once the owner agrees with the plan.

## What exists today

- Each client runs its own motor (`src/player/motor.js`); peers see a pose stream. A foe's blow on me is decided on
  my client, and so is my shield guard (`src/combat/shieldGuard.js`).
- Directed frames between players (`trade`, `duel`, `wed`, `page`, `wild`) go through the relay to `to`, with the
  sender's account stamped as `sub` and a per-sender funnel (`server/src/message/frames/duel.js` is the pattern). On
  arrival, `_directedIn` (`src/net/online.js`) gates them and `mayReach(kind, sub, me)` (`src/net/reachLaw.js`)
  decides: a block refuses, each kind can be from everyone, friends or nobody, and Busy or AFK holds the ask.
- Party mates: `isPartyMate(id)` (`src/net/onlineWorld.js`). Companies: `src/net/guildLaw.js` (up to 10 members).
- Motor hooks: `blowPush(vx, vz)` (a foe's shove, stepped by `_pushStep`), `_captureDodge` (a short scripted move),
  the two-handed weapon leap (`JUMP_SPEED * sqrt(3)`), and `fallStart`, which follows the highest point of an arc.
  Fall damage is read from `landedFallDistance = fallStart - landing height`.
- Guard registrants on the blow-taken door multiply, then pass the smooth guard floor (`DEFENCE.GUARD`: keep never
  below 0.15, knee at 0.40), so one more guard cannot make anyone close to immune.

## Consent (proposal)

A move that changes where another player's body goes needs all of these on the **moved player's** client:

1. **Group.** The two are party mates, or members of the same Company. Strangers can never throw each other.
2. **Opt-in.** A new reach kind `coop` in `REACH_KINDS` with its own choice. Default **nobody**, so nobody is thrown
   until they turn it on: "Party and Company members may throw me" in the Roleplay tab's "Who may ask me" card.
   `friends` there means group members who are also friends.
3. **mayReach.** Blocks, the choice and Busy/AFK apply as for every other ask; a refusal is silent to the thrower.
4. **The moved player's state.** Refused while swimming, climbing, riding, levitating, knocked down, paralyzed,
   casting, mid-swing, in a duel or arena bout, or in a town (no throws where guards keep the peace).
5. **No hazard.** The moved client predicts its own arc (the motor's gravity, sampled every 0.05 s against the
   collider) and refuses the throw if the arc ends in deep water, lava or another damaging floor, off the navigable
   area, or more than the safe fall height below the launch point. The throw is refused, never shortened.
6. **A way out.** Any movement key in the first 0.15 s cancels the throw before it lifts.

Springboard needs the **base** player's consent instead, by stance: the base must be braced (crouched with the Guard
action held). Nobody is used as a springboard while doing something else. Cover moves nobody and needs no consent;
the covered player can turn off "Others' shields cover me" if it ever confuses them.

## Online

- **Throw** is a request, not a command. The thrower's client sends a directed frame `{ t: 'coop', data: { to, k:
  'throw', d: [dx, dz], p: power } }`. The relay routes it like `duel` (to the named player in the same room, with
  `sub`, a per-sender funnel of a few a second). The thrown player's client runs the consent checks above and, if
  all pass, applies the launch to its own motor and answers `{ k: 'thrown' }` (or nothing). This matches F3, where
  the defender's client decides its own guard. The relay does not need to know the rules.
- **Springboard** runs on the jumper's client only: it reads the base's pose (feet and a braced bit) and launches its
  own motor. The base's client gets a `{ k: 'boost' }` frame for the sound and the line. No body but the jumper's
  moves, so no request is needed.
- **Cover** needs the holder's guard on the wire: two pose bits (guard up, parry open) and the shield's keep class
  (four values), about one byte in the existing pose frame. The ally's client reads them each frame.
- Frames are small and rare (a throw a few seconds apart), so the relay's existing per-sender funnels are enough.
  A new relay frame needs `server/src/message/frames/coop.js`, a `parseClient` case in `wire.js` with bounds, and
  a codex check (`npm run codex -- routes`).

## Motor hooks

- `motor.throwLaunch({ vx, vy, vz, fromY })`, modelled on `_captureDodge` and `blowPush`: refused in the states listed
  under Consent; sets `velY` and a horizontal velocity that decays like `_pushStep`; interrupts weapon movement;
  marks `_thrown = { fromY }` until the next landing.
- **No fall damage from the throw's own arc.** While `_thrown` is set, `fallStart` is capped at `fromY` (the launch
  height) instead of the apex. Landing at or above the launch height deals nothing; landing far below it (a throw off
  a ledge, which the hazard check normally refuses) deals what a fall from the launch height would.
- **Springboard** reuses the jump with a larger launch speed (about the weapon leap's `sqrt(3)` factor) and the same
  `fromY` cap, so it never deals more fall damage than jumping down from where it started.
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

- **Sounds:** throw and springboard use the dodge whoosh at a lower pitch; a covered blow plays the shield block
  clip at the holder's position on both clients.
- **Words** (through `t()`): "You throw {name}.", "{name} throws you.", "{name} boosts you.", "Covered by {name}."
  A refused throw tells the thrower only "{name} can't be thrown right now." (no reason, as with other refusals).
- **HUD marks** (UI kit, `var(--ui-*)` tokens, all four themes): a small shield pip beside the covered ally's
  nameplate and on the party frame while cover is live; a context chip "Hold Interact: throw {name}" when aiming at
  a party mate who allows it; a bracing glyph over a braced base.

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
2. C2: cover (pose bits, registrant, the cost frame, the pip). Moves nobody.
3. C3: springboard (braced stance, launch, feedback). Moves only the jumper.
4. C4: throw (the `coop` frame, consent, hazard check, feedback). **Waits for the owner's answers.**
5. C5: two-client browser check of all three and a changelog entry.

## Questions for the owner

1. **Who may throw whom?** Proposal: party mates or same-Company members only, and only with the thrown player's
   opt-in (default off). Should friends outside the group count too?
2. **Default of the opt-in:** off (proposed), or on for party mates?
3. **Where may throws happen?** Proposal: not in towns, duels or arena bouts. Allowed in dungeons and the wilds.
4. **The hazard rule:** refuse any throw whose landing is deep water, lava or a fall below the launch point
   (proposed), or allow throws into water?
5. **Springboard consent by stance** (the base braces by crouching with Guard held): agreed, or should it need the
   same opt-in as throws?
