# The Royal Caravan: phase D design (travel and multiplayer)

Date: 2026-12-02. Branch: `feat/royal-wagon`. This builds on phase A (`2026-12-02-royal-caravan-design.md`), phase B
(`2026-12-02-royal-caravan-phase-b-design.md`) and the notes next to them, whose list "After phase A: what the later
plans must do" is the core of this phase. Phase C (furnishing) is planned and built at the same time, on the same
branch.

## Intent

Phase A made the Royal Caravan look right in pictures. Phase D makes it behave right in the world, for its owner and
for everyone who sees it:
- it stands on its leg when parked and on its pole when pulled;
- it is pulled by four real horses in royal caparisons;
- its dome is glass, not a hole;
- where it is too big to go, it stays outside;
- the servers, not the clients, decide who owns one and who may step inside.

The feature stays switched off. Phase D ends with the list of what must be true before the owner turns it on
(phase E).

## Goals

1. **The rig in the world.**
   - **Resting on its leg:** a parked caravan with no horses in harness rests nose down on its support leg
     (`restPitchOf('royal')`). Its leg's foot and its bottom step meet the ground.
   - **The pole at rest:** the pole becomes its own part. At rest it lies with its tip on the ground. In harness it
     is held level at the collars.
   - **Its size counted:** `rigLengthOf('royal')` counts the whole rig, cabin rear to the leaders' noses (about 19 m).
     The box used to cull and press a team covers it.
   - **No invisible walls:** the parked collider is the cabin and wheels only, not an air box around the pole.
2. **Four horses.**
   - `WAGON_KINDS.royal.horses` becomes 4. The team needs four horses bought at a stable, and with fewer the
     refusal says so, as today's pair rule does.
   - All four are drawn and harnessed when pulling, for the owner and for every other player. They share the one
     3D horse rig and the one harness mesh of their team.
   - Parked with horses in harness, the four stand on the pole. Parked unhitched, the owner's horses he isn't
     riding stand by it, as the pair rule does today.
3. **Caparisons.** The team's horses wear royal purple caparisons with an antique gold border and small gold stars,
   painted by code onto the horse's own texture. The harness ropes of a royal team are gold.
4. **The road.**
   - **Pitch:** a two-wheeled caravan in harness pitches by the line from its axle to the pole's end at the collars,
     not by the ground under its wheels. Steering stays the single-axle trail it has today.
   - **Town gates:** the city gate is measured from the game's own files. If the rig doesn't fit through it, a
     Royal Caravan pulled into a walled city is parked where it stands, outside, with a line saying why. If it is
     found inside walls (after a journey or a teleport), it is parked at the town's edge, the Wagon Warden's way.
     It is never shrunk.
   - **The turning room** at 19 m is measured and written down, not limited.
5. **The glass in the world.** The exterior dome glass is uploaded and drawn in the world's translucent pass, after
   the sky. A caravan far away draws a simpler body with its glass folded in, opaque.
6. **The server decides.**
   - **Ownership:** the relay asks the account service once a session whether an account's online save holds a
     Royal Caravan. Until then it passes the kind on. Once the answer is no, it strips the royal kind from that
     player's team records and never stores a royal record for them.
   - **Access:** joining a Royal Caravan's room is judged by the relay from the owner's parked record. Strangers
     are turned away unless the caravan is parked and its door is open to them.
   - **Position and persistence:** the relay's park records stay what they are: kept by cell, bounded, warden-checked.
   - **Furniture:** it rides the Caravan's decor path. Phase C owns it. Only the owner can publish it, and the relay
     already enforces that.
7. **Remote players see it right:** four horses with caparisons, the glass, the rest and pull pose, the gold
   harness, with no duplicate after a reconnect and nothing left behind when it goes.
8. **Screenshots** of all of it (`--phase=d`), a codex card, the notes, and the switch-on checklist.

## Non-goals

- **Turning the `royalWagon` switch on.** It stays `false` in every commit.
- **Furnishing,** the room's decor scene and texts, the royal furniture and the Decorate menu (phase C).
- **The Caravan and the other wagons:** no change to their rules, look, relay gate or horses.
- **Collisions while pulled.** A pulled wagon doesn't collide with buildings today, and the royal doesn't start.
- **Folding steps** or any new animation of the body.
- **Caparisons on the 2D horse pictures** (the fallback before the 3D rig loads), and a cloth skirt mesh that hangs
  below the belly.
- **Lights outdoors.** The lanterns stay painted. No new dynamic light in the world.
- **Throwing a guest out** of the room when the caravan leaves. The visitor's client already steps out when the
  owner's park record says the caravan moved (`caravanVisitLink.js`). The relay judges entry, not staying.
- **The stand-alone exterior scene** (`bootExterior`, `src/scenes/exterior.js`). It is near its budget and has no
  translucent pass. If the builder finds a Royal Caravan can reach it, they report it, and E decides.
- **The overland hold-up,** which waits for PR #324.

## Anti-goals

- **Never shrink the rig** to make it fit somewhere.
- **No four systems:** the four horses are one team in one rig, one harness mesh, one texture look.
- **No hidden trust:** no new rule may be checked only by the client. If the relay can't judge something, it stays
  as today and is written down.
- **No leaks:** every mesh, batch, texture and peer entry made for a Royal Caravan is freed when it goes, and a
  reconnect never leaves two.
- **Nothing breaks:** the cart, the open wagon and the Caravan drive, park, harness and sync exactly as before, and
  their geometry tests stay byte-for-byte.

## Constraints

- **Host files** (`world.js`, `worldModes.js`, the relay's `Room`): no net growth in lines.
  - `node tools/worldBudgetCheck.mjs` passes.
  - The `createRoyalWagonHost` deps line in `world.js` moves into `src/systems/royalWagon/royalWiring.js`. The line
    that replaces it also registers the royal host as a world addon. That is how D gets its per-frame hook
    (`exteriorSim`) and its translucent hook (`translucentDraw`, already run in `airFrame.js`).
  - Relay frames (`foes.js`, `park.js`, `hello.js`) gain one call each into a new module under `server/src/world/`.
- **The account route** goes in `ROUTES` (`server-account/src/service.js`) and `index.js`. Check with
  `node tools/routesCheck.mjs`. The service version moves (acct207), and so does the relay's (world284).
- **Sealed calls:** the relay talks to the account service the way the hidden-seen note does: a body sealed with the
  relay's key, sent over the `ACCOUNTS` binding to a URL in `selfhost/relay.toml`. `server/wrangler.toml` stays
  upstream's. Without a signing key, the relay trusts the kind as today and says so once in its log.
- **Text:** `t()`, then `node tools/l10nExtract.mjs`.
- **Tests:** `node:test`, in a new file `tools/royalCaravanWorld.test.mjs`, so phase C's tests and D's never edit
  the same lines. Relay tests use the fake room from `tools/engineRelay.test.mjs`.
- **Codex:** a new card `royal-caravan-world` (250 words or fewer), `royal-wagon.md` trimmed to point to it, and the
  wagon cards that say "2 horses" corrected. `npm run codex:check` passes.
- **No CHANGELOG line** while the switch is off.

## Approaches

**The caparisons.**
1. **Painted onto the horse's texture** (recommended). The 3D horse's texel map already knows where each texel
   sits on the body (along, down, across); the coat dye uses it. A second pass paints the trapping there. A royal
   team's look is one texture, cached by the rig like any coat. It costs no extra draw and no new mesh. It can't
   hang below the belly.
2. **A skinned cloth mesh** on the horse's bones. It hangs like real cloth, but it needs a second skinned draw for
   each horse, and the character-picture path draws one mesh per body. That is four extra pictures per team.
   Rejected for now. Offered to the owner as a later step if the painted cloth looks too flat.

**Who owns a Royal Caravan, for the relay.**
1. **The relay asks the account service** (recommended). It posts a sealed question once per account per session.
   The service looks in that account's online saves for a bound royal wagon item and answers yes or no. The answer
   is cached on the attachment. Live frames pass until the answer is no, so nobody sees a cart flicker at login.
   Park frames wait for the answer before anything is stored.
2. **A signed deed** carried by the client in its hello. It needs a new receipt kind and a key flow in the other
   direction. Rejected: more parts for the same answer.
3. **Trust the client** (today). Rejected: the owner asked for the server to decide.

**Who may enter, for the relay.**
1. **Judge the join from the owner's park record** (recommended). The relay already keeps it, written only by the
   owner and placed by cell. It says whether the caravan is parked (`Deployed`), its kind and its door (`we`). The
   caravan room asks the park registry for the cell, then the cell for the record.
   - It refuses a stranger when the record is missing, not parked, or private.
   - It admits when the door is open to anyone.
   - Party and guild doors are admitted at the relay and still judged by the client, as today. The relay's
     caravan room doesn't know the joiner's party or guild. If the builder finds it does, they judge those too.
2. **An access stamp sent by the owner** with the decor frame. Rejected: it would trust the owner's client about
   being parked, which the park record already answers.

**The town gates.** Measure the gate model (`CITY_GATE_OPEN_MODEL_ID`) from ARENA2 with a probe and keep the
numbers as constants with a test (recommended). The alternative, keeping the royal out of every walled city
without measuring, was rejected: the owner asked to check.

## Decided by the owner

- **Four real horses,** bought at a stable, pulling all four, like today's team rule.
- **Caparisons** in royal purple and gold, in this phase, procedural only.
- **An enormous rig:** where it can't pass, it is parked outside, never shrunk.
- **The interior** is a separate scene, visited only while the caravan is parked.
- **Guests** may enter, look, read the stars and stargaze. Only the owner furnishes and buys upgrades.
- **The server is authoritative** over ownership, position, access, furniture and persistence.
- **The switch** stays off. Turning it on is phase E.

## Left to the builder

- **The far distance** (between 80 and 200 m), and which small parts the far body drops (trim, lanterns, banners,
  steps, as long as the outline stays).
- **The caparison's pattern:** where the cloth starts and stops on the body, the border's width and the stars'
  spacing, as long as it reads purple and gold at 20 m.
- **The gate rule's last details** if the measurement says the rig fits: then the park-outside step is left out,
  and the report says so.
- **How long the ownership answer is cached** (at least the session), and the line the relay logs once without a
  key.
- **The words** of the refusal and the gate line.
