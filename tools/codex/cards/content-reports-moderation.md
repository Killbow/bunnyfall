---
slug: content-reports-moderation
title: "Content Reports: Books, Notes, POIs and Adventures"
domain: multiplayer
kind: subcard
parent: chat-safety-overview
files:
  - src/net/safety/contentReportLaw.js
  - server-account/src/contentReports.js
  - server-account/src/routes/writtenRoutes.js
  - server-account/src/staff.js
  - src/tools/staff/pages/contentReports.js
  - src/written/writtenClient.js
routes:
  - /v1/written/content/report
  - /v1/staff/content
  - /v1/staff/content/act
tables:
  - written_reports
related:
  - chat-safety-overview
invariants:
  - "Every content report is a `written_reports` row (kind, item, reporter); kinds are book, note, poi, adventure (CONTENT_KINDS)."
  - "Books and notes report through reportWritten unchanged, so their auto-hide at NOTE_REPORTS_HIDE credible reporters stays; POIs and adventures are queued only."
  - "A maker cannot report their own book, note or POI; a POI must be live to be reported."
  - "The queue and the acts are staff panel routes (staffRoute: a staff session); unpublish, restore and dismiss each write a staff_audit row (`content-<act>`, target `<kind>:<id>`)."
  - "Unpublishing a POI clears live_rev, recomputes live assets and moves poi_feed on; it comes back only through an approved revision (`content-reapprove`). An adventure has no stored form yet (`content-unsupported`)."
traps:
  - "Both routes need ROUTES in service.js; the staff ones also the line in staff.js."
dfu: []
tags:
  - moderation
  - reports
---

# Content Reports

Players report with `/book report <n>`, the note card's Report, or `writtenApi.reportContent(kind, id)`. Moderators read the Content reports page of `staff.html`, grouped by thing with the count and last report, and act there. Tests: `tools/contentReports.test.mjs` (every migration in node SQLite).
