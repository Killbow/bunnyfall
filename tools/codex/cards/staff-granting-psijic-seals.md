---
slug: staff-granting-psijic-seals
title: "Staff Panel: Granting Psijic Seals to One Player or Everyone"
domain: account
kind: subcard
parent: staff-panel-overview
files:
  - server-account/src/psijicSeals.js
  - server-account/src/staffPanelDesk.js
  - src/tools/staffPanelActions.js
routes:
  - /v1/staff/seals/grant
  - /v1/staff/seals/grant-all
tables:
  - psijic_seals
  - psijic_seal_ledger
replacesBible: []
related:
  - psijic-seals-and-character-respec
invariants:
  - "grantPsijicSealsAll writes one ledger row per account with rid all:<grant name>:<account>, guarded by NOT EXISTS in the same batch, so a retry or a second press with the same name never pays an account twice."
traps:
  - "Neither grant reaches offline characters; they get Seals only when PSIJIC_SEAL_EPOCH is raised in a release."
dfu: []
tags:
  - staff-panel
  - psijic-seals
---

# Staff Panel: Granting Psijic Seals

Admins only. Both grants write an audit row. Open the Players tab, Moderation group.

- **One player:** pick the player in the Player box, open `Grant Psijic Seals`, enter `seals (+/-)` (1 to 100; negative takes back, never below 0) and an optional reason, press Go. The Player box takes an account id, a handle, or a character name.
- **Everyone:** open `Grant Psijic Seals to everyone`, enter `seals each` (1 to 100), a `grant name` (4 to 40 letters, digits, `-` or `_`) and an optional reason, press Go, and confirm. Every account with a handle gets the Seals once per grant name; guests get none. Pressing Go again with the same name pays only accounts made since. A new name grants again, so use one name per intended gift. The audit act is `seals-grant-all`.
- **Players see:** the new count in the Wallet; Master Celarus then opens the reset.
