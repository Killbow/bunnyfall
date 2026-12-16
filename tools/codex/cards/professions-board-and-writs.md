---
slug: professions-board-and-writs
title: "Notice Board Notes, Court and Guild Writs, Commissions, Crafting Writs"
domain: economy
kind: subcard
parent: professions-arc-overview
files:
  - src/net/boardLaw.js
  - src/net/noticeBook.js
  - src/net/writLaw.js
  - src/net/writBook.js
  - src/net/craftWritLaw.js
  - src/ui/noticeWindow.js
  - src/ui/workTab.js
  - src/ui/workSift.js
  - server-account/src/board.js
  - server-account/src/writs.js
  - server-account/src/craftWrits.js
  - src/ui/marketTab.js
  - src/net/profBook.js
  - src/trade/marketWorld.js
  - src/net/townSeatLaw.js
routes:
  - /v1/board/read
  - /v1/board/pin
  - /v1/board/report
  - /v1/board/take-down
  - /v1/writs/list
  - /v1/writs/post
  - /v1/writs/supply
  - /v1/writs/withdraw
  - /v1/writs/budget
  - /v1/writs/commission
  - /v1/writs/fulfil
  - /v1/writs/cancel
  - /v1/writs/decline
  - /v1/writs/craft
tables:
  - board_notes
  - board_reports
  - board_notices
  - writs
  - writ_days
  - guild_writs
  - guild_writ_fills
  - guild_writ_budgets
  - guild_prof_stores
  - guild_store_ledger
  - guild_store_moves
  - commissions
  - craft_writs
replacesBible:
  - "06-Systems/Professions-Arc.md"
related:
  - professions-arc-overview
  - professions-market-auctions-and-orders
  - market-vendors-and-professions
invariants:
  - "`NOTES_LIVE_MAX` allows 3 live notes per account for `NOTE_DAYS` (1, 3, or 7 days), using subject, body, and line limits re-exported from `letterLaw.js` (60, 800, and 40)."
  - "RP9: a note may be a listing: `kind` adventure or event, and `starts` (unix seconds) at least NOTE_START_LEAD_S ahead and no later than its expiry (columns `kind`, `starts_at`, migration 0267; tools/boardListings.test.mjs)."
  - "`NOTE_REPORTS_HIDE` (3) counts only reports from accounts that are neither muted nor sprouts."
  - "`courtWritCount` seeds `6 * max(1, ceil(active / 100))` regional writs per UTC day, and `COURT_WRITS_PER_DAY` caps fills at 3 per account."
  - "`GUILD_WRITS_MAX` caps open guild writs at 20 per guild; `COMMISSIONS_MAX` allows 5 open commissions per poster and `COMMISSIONS_FOR_MAX` allows 20 per named crafter."
  - "Crafting writs (`CRAFT_WRIT_SLOTS = 3` per day) pay `CRAFT_PAY_PCT = 150` with a 20-Mark floor and a `CRAFT_WRIT_PAY_MAX = 200` ceiling."
  - "marketAtOpen records whether the Market was open when the window opened, so the Market tab stays available for that opening and shows its shut message when pressed."
  - "Work reload clears the book's writ cache, then forces loadWrits, which numbers each request and drops any answer that is not the newest, so a read begun before an act never paints."
  - "`SEAT_WEEK_ZERO_S` in `src/net/writLaw.js` must equal `SEAT_WEEK0_MS` in `src/net/townSeatLaw.js`, in seconds."
traps:
  - "`board_notes` and `writs` were rebuilt in `0034_writs.sql` and `0099_npc_halls.sql`, superseding the initial `0026` and `0027` table definitions."
  - "`NOTES_PINNED_MAX` limits pins to 10 per hour, while `BOARD_OPS_MAX` caps all board actions at 60 per hour."
  - "`render` coalesces a paint requested during `paint` into `paintAgain`, because emptying the window blurs a focused list whose handler repaints, and a nested `replaceChildren` throws."
  - "`render` waits while a pointer press is held, up to two seconds, then repaints from a timer after the click, because a paint between pointer down and up removes the pressed node."
  - "In the notice window back handler, a Work tab with an open form closes it and redraws; otherwise back exits the window from a tab or the board, and returns to the board from other views."
  - "The window keydown handler ignores keys in text fields except Escape, so typing in a field never triggers window shortcuts but Escape still closes."
  - "The tab strip scrolls the chosen tab into view in a microtask, after the tabs node is attached to the window, so the scroll acts on a mounted node."
  - "deliverCraft marks the writ card filled and clears busy before the list rereads, so the filled card no longer offers Deliver during the reread."
  - "takeWrit calls onTaken before checking whether the board is still open, so balance and Renown refresh even if it closed mid-request; sayLate then posts the returned line to chat."
  - "A redraw captures the focused field's data-focus key, caret, and body scroll before the window empties, and restores them after drawing; scroll returns only if the tab and view are unchanged."
  - "The caret read and restore are wrapped in try because some inputs, such as number fields, have no selection range."
  - "A redraw is skipped while a window field marked data-composing, such as the Work sift input in src/ui/workSift.js, is composing, and runs on compositionend or blur."
tags:
  - notice-board
  - writs
  - commissions
  - guild-stores
  - craft-writs
---

Town notice boards (`src/ui/noticeWindow.js`, `src/ui/workTab.js`, and `src/ui/workSift.js`) combine player notes, notices, Court writs, guild supply orders, private commissions, and daily crafting writs.

## Notice Board Notes and Moderation

`src/net/boardLaw.js`, `src/net/noticeBook.js`, and `server-account/src/board.js` serve `/v1/board/read` (`BOARD_CACHE_MS` 60,000), showing up to `BOARD_NOTES_SHOWN` (30) player notes (`board_notes`) and `BOARD_NOTICES_SHOWN` (20) notices (`board_notices`, up to `NOTICE_DAYS_MAX` 14 days). Accounts keep `NOTES_LIVE_MAX` (3) live notes via `/v1/board/pin` and `/v1/board/take-down` for `NOTE_DAYS` (1, 3, or 7) with `NOTE_BUTTONS` (`party`, `guild`, `duel`, and `commission`). Text bounds follow `letterLaw.js` (60 subject chars, 800 body chars, and 40 lines). Pinning caps at `NOTES_PINNED_MAX` (10/h) inside `BOARD_OPS_MAX` (60/h). Three valid `/v1/board/report` filings (`board_reports`, `NOTE_REPORTS_HIDE` 3, excluding muted or sprout accounts) hide a note.

## Court Writs, Guild Writs, Commissions, and Crafting Writs

`src/net/writLaw.js`, `src/net/writBook.js`, and `server-account/src/writs.js` handle contracts across `/v1/writs/list`, `/v1/writs/post`, `/v1/writs/supply`, `/v1/writs/withdraw`, `/v1/writs/budget`, `/v1/writs/commission`, `/v1/writs/fulfil`, `/v1/writs/cancel`, and `/v1/writs/decline`:

- **Court and guild writs:** `courtWritCount` seeds `6 * max(1, ceil(active / 100))` regional rows (`writs`) per UTC day, and accounts fill `COURT_WRITS_PER_DAY` (3 in `writ_days`). Guilds hold up to `GUILD_WRITS_MAX` (20) open orders (`guild_writs`, `guild_writ_fills`, and `guild_writ_budgets`) backed by `guild_prof_stores`, `guild_store_ledger`, and `guild_store_moves`.
- **Commissions and crafting writs:** Posters open up to `COMMISSIONS_MAX` (5) contracts (`commissions`, `COMMISSIONS_FOR_MAX` 20 per crafter). `src/net/craftWritLaw.js` and `server-account/src/craftWrits.js` (`/v1/writs/craft`, `craft_writs`) offer `CRAFT_WRIT_SLOTS` (3/day) across `CRAFT_KINDS` (`potion` and `dish` to Provisioning, with `NOVICE_YIELD.potion` 2; `kit` to Smithing), paying `CRAFT_PAY_PCT` (150%, floor 20, cap `CRAFT_WRIT_PAY_MAX` 200).
