---
slug: written-world-overview
title: "Written World: Player Books, Notes Left in the World, Rumours"
domain: multiplayer
kind: overview
parent: null
files:
  - src/net/writtenLaw.js
  - server-account/src/written.js
  - server-account/src/routes/writtenRoutes.js
  - src/written/writtenClient.js
  - src/written/writtenBooks.js
  - src/written/writingWindow.js
  - src/written/writtenNotes.js
  - src/written/writtenRumours.js
  - src/written/writtenWorld.js
routes:
  - "/v1/written/bind"
  - "/v1/notes/leave"
  - "/v1/rumours"
tables:
  - written_books
  - written_drafts
  - world_notes
  - rumours
  - rumour_optout
replacesBible: []
related:
  - abyss-dungeons-overview
invariants:
  - "A journal is a Books item with `message` WRITTEN_MSG_BASE (20000); a bound book's is base + id. Binding or copying changes that item, never mints one, and both are priced WRITTEN_ITEM_VALUE (books.js bookFilePrice)."
  - "Ids stay below 0xffff - base, because decor keeps a book's message as `p` (decorLaw `small(p, 0xffff)`)."
  - "A note is stored by relay room and wire pose; drawn through `remotePlayers.extras`, read through `claimActivation` in activateGate.js."
  - "Rumours are harvested from homes, player_festivals, raid_cleanses, serpent_kills, duel_results, realm_unions, city_charters at most every 300 s; `src` is unique, so a harvest twice adds nothing."
traps:
  - "Draft pages go one a request: the service's body is 4 KB (WRITTEN_PAGE_MAX 1000)."
  - "Opting out filters at serve time by char_id, so a festival row finds its character by host name."
dfu: []
tags:
  - rp
  - books
  - notes
  - rumours
---

# Written World

Blank journals sit on general stores' and booksellers' first shelf online. Using one opens the writing desk (one draft an account, saved page by page); Bind turns it into the book, read in Daggerfall's reader through `bookDoor.js`. `/note`, `/anonnote` leave a parchment flat; the author takes it back, others report it (two credible reports hide it), staff remove it. NPC news (`questSessionWorld.js`) and the innkeeper's Gossip row mix in rumours; `/rumours off` opts a character out. Switch: `writtenWorld` in contentOff.
