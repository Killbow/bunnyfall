---
slug: rp-venues
title: "Venues: Taverns Players Run in Their Homes"
domain: economy
kind: subcard
parent: accounts-and-cloud-saves-overview
files:
  - src/net/venueLaw.js
  - server-account/src/venues.js
  - server-account/src/routes/venueRoutes.js
  - server-account/migrations/0267_venues.sql
  - src/homes/venueHost.js
  - src/ui/venueWindow.js
  - server/src/social/storyteller.js
  - tools/venues.test.mjs
  - tools/venueTwoClientProbe.mjs
routes:
  - /v1/venue/set
  - /v1/venue/drop
  - /v1/venue/open
  - /v1/venue/staff
  - /v1/venue/list
  - /v1/venue/get
tables:
  - venues
  - venue_staff
  - venue_audit
related:
  - bard-tips-and-gold-post
  - rp-storyteller-tools
invariants:
  - "A venue is a row on a private home (guild_id NULL) and stands only while venues.player still owns the home; a sold home's sign, opening and staff are gone for everyone."
  - "Only the owner sets the sign and names staff; roles are bartender (serve), host (serve, host) and steward (open, serve, host). Nothing grants staff powers."
  - "A venue opens only while the home's entry is public, for at most VENUE_OPEN_HOURS_MAX hours; the open list reads open_until > now and public entry."
  - "The menu is the home trader's stock: getVenue names the vendor stations and buying goes through /v1/market/buy as at the trader."
  - "A tip naming a venue (tavernTips.js `venue`) is refused unless the recipient serves there; the letter names the venue."
  - "Decision D-13: owners and hosts get a `vh` token claim (up to VENUE_HOSTED_MAX places); the relay lets them use the storyteller tools only in that property's interior room. Sets, openings and staff changes are written to venue_audit."
traps:
  - "mintToken copies claims by a whitelist: a new claim must be added there or it is silently dropped."
---

RP11-RP15 (docs/renaissance/ROLEPLAY.md, vertical slice A). Door rows come from `venueHost.rows` through the
`venues` host object in worldModes; `/venues` opens the open list. Grants reach the relay with the next token (five
minutes at most); a refused host inside their own venue reconnects once.
