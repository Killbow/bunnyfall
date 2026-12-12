---
slug: wire-protocol-and-frame-dispatch
title: Wire Protocol and Relay Frame Dispatch
domain: multiplayer
kind: overview
files:
  - src/net/wire.js
  - src/net/online.js
  - server/src/relay.js
  - server/src/index.js
  - server/src/message/frames/hello.js
  - src/ai/puppetBlows.js
related:
  - identity-tokens-and-relay-seam
  - room-engine-and-hub-sharding
invariants:
  - "`src/net/wire.js` (re-exported by `server/src/relay.js`) stays pure with zero DOM or database imports so client and relay enforce identical validation and rate limits."
  - Every WebSocket must pass `hello` within `HELLO_WAIT_MS`, proving its identity token and binding a reconnect `secret` to its peer `id`.
  - "`Room._message` (`server/src/index.js`) enforces prefix budgets (`quest`, `own`, `world`, `foes`) before `parseClient` parses JSON."
  - "A `hello` that carries an id the room already holds must carry the `secret` its first hello minted, or the relay refuses it as `id taken`. A reconnect with the same id and secret replaces the old socket, which closes with `CLOSE_REPLACED`. The relay holds these secrets in its own account and secret tables (`_secrets`, `_asecrets`)."
  - "Optional pose, look, and enemy record fields are omitted at their default, never written as `null` or zero, so a pose, look, or record without them serializes to the bytes it always had."
  - "A pose is `x`, `y`, `z`, `yaw`, `pitch`, then `mv` (1 walk, 2 run), `wd` (1 weapon drawn, 2 bow at full draw), `an` swing count, `as` index into `POSE_STRIKES` (the DFU WeaponStates order), `am` (1 when the player has arrows), `sr` (1 when a spell is readied), `cn` cast count, `cr` index into the DFU TargetTypes order (`POSE_CAST_RANGES`), `ce` element 0 to 4 (fire, frost, poison, shock, magic), `ar` arrows loosed, and `fk` footstep kind 0 to 5. `slimPose` drops the ones at `POSE_DEFAULTS`."
  - "Pose `x` and `z` are in MapsFile units (40 per meter) in rooms where `nativePoseRoom` is true (cell, battle, and private interior rooms) and in scene meters in every other room. `y` is always in scene meters."
  - "Mount and look keys on a pose: `rd` 1 horse or 2 cart (`POSE_RIDE`), with `rv` rider sprite 0 to 4, `hs` 1 for a slow ride, and `rc` horse look 1 to `HORSE_LOOK_MAX`, all omitted when `rd` is 0. `lh` is 1 when the left hand is in use, `ah` is 1 for a left-hand strike, `wb` is the beast form 1 or 2, `hl` is the waist lantern bit, `lt` is the torch byte, `lc` is 1 for the light effect, `cv` holds concealment bits 0 to 7, and `ef` holds effect bits 0 to 63."
  - "Climb, gather, and seat keys on a pose: `cl` 1 to 3 climb state with `cw` wall yaw, and only when `cl` is 3 do `ck` (index into `CLIMB_MOVE_KINDS`, from 1), `cy` rise, and `cd` time follow. `ga` is 1 to `POSE_GATHER_ACTS`, `gb` the beat, and `gm` 1 to `POSE_GATHER_THROW_MAX` only with `ga`. `st` is a seat 1 to `POSE_SEAT_TOP_MAX`."
  - "Peer effect, tavern, and clock keys on a pose: `hk`, `hp` (a position), `hb`, and `hq` travel together or not at all, and `hu` brings `uq` 0 to 100. `tq` and `bp` are tavern bits, and `tt`, `tn`, and `tg` are written only together. `ts` is the send time in ms modulo `POSE_TS_MOD`, and an older client omits it."
  - "A streamed enemy record (`validFoeRecord`) uses `i` sequence number, `t` mobile type, `x` 1 for female, `d` 1 when dead, `m` 1 when moving, `f` feet, `y` yaw, `h` health, `k` maximum health, `g` target (`.` the owner, a peer id, or empty for none), `l` level, `w` weapon as `[templateIndex, material]` or `null`, `a` attack count with the ranged bit low, `b` attack target, `c` cast count, `s` spell index, `u` cast target, and `o` corpse item count."
  - "More enemy record keys: `cp` champion trait, `gg` Greater Giant 0 to 7, `gr` grant as `[grant, member]`, `n` fighter count, `e` heir account with `it` its items (only while `d` is 0), `lr` living-world resident id, and `z`, `bt`, `bw`, `bv`, `rl`, `cth`, `cwa`, `crs` for elite, boss, raid, and reach roles. `v`, `bg` (1 or 2, body gone), and `j` with `q` (soul trap account and chance) are accepted only when `d` is 1."
  - "Enemy look and revenant keys: `ls` look seed, `lw` worn pieces as `[slot, group, template, material, dye, variant]`, `la` appearance rows (only with `lw`), `nm` revenant name, `yd`, `ex`, and `sp` revenant fate flags, `ad` adaptation mask, `wq` weakness, `rt` the master's sequence number, and `p2` and `rb` further revenant feud fields."
  - "Enemy wind-up keys come together: `wk` is the shape 0 to 6 (`WIRE_KINDS` in `src/ai/puppetBlows.js`) plus 8 for iron, 16 for a feint, 32 for landed, and 64 for a revenant signature, with `wy` yaw, `wl` milliseconds to the landing (at most `FOE_WINDUP_MS`), `wo` origin, and `wn` serial. `wp` is a leap or shot distance and `ws` is 1 staggered or 2 overreached. Any present field outside its allowed range makes `validFoeRecord` refuse the whole record."
  - "One tab per account is online: a hub `hello` with `cl` 1 claims the seat and closes the account's other hub tabs with `CLOSE_REPLACED`. The client sets `cl` only when it goes online, not on a reconnect. A `hello` without `cl` is refused with `SEAT_ELSEWHERE` while another tab holds the seat."
traps:
  - Editing any module in the relay bundle graph bumps `RELAY_VERSION` and disconnects active WebSocket rooms on deploy.
  - Non-host `world` frames count as junk strikes via `_junk` rather than disconnecting immediately, avoiding false drops during host handovers.
  - "Each `*_RELAY_MIN` constant is the first relay version that knows a frame type, and a client sends that frame only after the welcome's `v` reaches it (`relaySupports*`), because an older relay closes the socket on an unknown type."
tags:
  - multiplayer
  - wire
  - websocket
  - frames
  - rate-limits
---

# Wire Protocol and Relay Frame Dispatch

`src/net/wire.js` (re-exported by `server/src/relay.js`) defines the JSON WebSocket protocol, pure validators, and token-bucket rate gates shared by the browser (`src/net/online.js`) and the relay Worker (`server/src/index.js`).

- **Shared bundle boundary:** `src/net/wire.js` must stay pure, with zero DOM or database imports. Editing any file in the relay module graph bumps `RELAY_VERSION` and disconnects active WebSocket rooms on deploy.
- **Handshake (`Room._message` and `_named` in `server/src/index.js`):** Every socket must send `hello` within `HELLO_WAIT_MS` first, proving its signed identity token via `verifyToken` and binding a reconnect `secret` to its public peer `id` to prevent peer impersonation.
- **Pre-parse gates and dispatch (`Room._message`):** `_message` checks oversized prefixes (`QUEST_PREFIX`, `OWN_PREFIX`, `WORLD_PREFIX`, and `FOES_PREFIX`) against room byte budgets before `parseClient` runs, checks room leases (`_leaseHeard`) and freezes (`frozenFrame`), handles `hello`, `lease`, and `pose`/`ping` (`_poseFrame`), and dispatches the remaining 54 frame types inside `Room`.
- **Rate buckets (`Room._spend`):** `_spend` enforces per-socket buckets (such as `poseGate`, `foesGate`, `actGate`, `socialGate`, `tradeGate`, and `castGate`) and closes sockets past `DROP_STRIKES_MAX`. Non-host `world` frames count as junk (`_junk`) instead of closing immediately, avoiding handover disconnects.
