---
slug: rp-clue-documents
title: "Clue Documents and Their Read Rule"
domain: accounts
kind: subcard
parent: accounts-and-cloud-saves-overview
files:
  - src/net/clueLaw.js
  - server-account/src/clues.js
  - server-account/src/routes/clueRoutes.js
  - server-account/migrations/0271_clue_documents.sql
  - tools/clues.test.mjs
  - src/rp/clues/clueWindow.js
  - src/rp/clues/clueCommand.js
routes:
  - /v1/clue/write
  - /v1/clue/read
  - /v1/clue/give
  - /v1/clue/cast
  - /v1/clue/reveal
  - /v1/clue/mine
tables:
  - clue_documents
  - clue_access
related:
  - written-world-overview
invariants:
  - "A clue is read only by its author, a holder, a participant the author named, or anyone after the author's reveal (clueReadAs); the read route checks this for the asker on every read."
  - "Anyone else gets `no-clue`, the same answer as for an id that does not exist; ids are random (`c` + 24 hex), never a counter."
  - "The author hands a clue to a player; a holder passes it on and stops holding it. Only the author casts participants and reveals."
  - "Player books (written.js readBook, copyBook) are separate and unchanged; a clue takes no book id."
traps:
  - "`/clues` in chat opens the window (clueCommand.js), which builds its own clue routes; it shows only what the service answers."
---

RP8 (docs/archive/renaissance/ROLEPLAY.md, SF-SOCIAL 2.7 and 3.4). Text is masked on read; at most CLUE_WRITTEN_MAX clues an
author and CLUE_PEOPLE_MAX holders or participants a clue. Reports for clues belong with RP10.
