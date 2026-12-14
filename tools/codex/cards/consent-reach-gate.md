---
slug: consent-reach-gate
title: "Consent Gate: Who May Ask Me, Busy and AFK"
domain: multiplayer
kind: subcard
parent: chat-safety-overview
files:
  - src/net/reachLaw.js
  - src/net/reachHost.js
  - src/net/chatSafetyHost.js
  - src/net/online.js
  - src/net/social.js
  - src/rp/rolls/rpRolls.js
  - src/scenes/touchFx.js
  - src/rp/rpProfileHost.js
  - src/ui/rp/roleplayPane.js
  - tools/reach.test.mjs
routes: []
tables: []
related:
  - chat-safety-block-list-and-conduct
  - rp-rolls-checks-contests-fortunes
invariants:
  - "Every request another player can put on screen asks `mayReach(kind, sub, me)` (reachLaw.js): `blocked` (block list), `declined` (the kind is taken from nobody, or friends only and the sender is not a friend), `held` (RP status Busy or AFK), else `yes`."
  - "Kinds: trade, duel, wed, party, friend, contest, touch, page (`REACH_KINDS`). A kind outside the list, such as `card`, is refused only by a block."
  - "Only an opening ask is gated (`askOf`): the later frames of a trade, duel or wedding already taken up always pass, so Busy never breaks a session."
  - "Refusals are silent; the sender's ask lapses on its own timer. Held requests are named in one chat line when the status ends (`createReach().check`, called by rpProfileHost.js setStatus)."
  - "Held party invites stay in the social list without a pop-up; declined invites and friend requests leave the list (`SocialState._lets`, `refilter` on a pref change)."
  - "Choices live in the device pref `reachPrefs` (kind -> 'friends' or 'none'), set in the Roleplay tab, Friends and chat, Who may ask me."
traps:
  - "A new request kind must go through `reach`, or a block and the player's choices will not cover it."
tags:
  - consent
  - safety
  - rp
---

# Consent Gate

chatSafetyHost.js owns one `createReach` desk built from the block list, the social friends map, the RP status and the
`reachPrefs` pref. It sets `link.reach` on every online link (checked in `_directedIn` after the block check),
`social.reach`, and exposes `reach` and `reachCheck` for contests (rpRolls.js) and touch effects (touchFx.js, a touch
verb aimed at me; the chat line stays).
