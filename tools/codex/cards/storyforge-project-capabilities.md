---
slug: storyforge-project-capabilities
title: "Storyforge: Project Capabilities"
domain: poi
kind: subcard
parent: poi-editor-and-approvals-overview
files:
  - src/net/storyforge/sfCapabilityLaw.js
  - tools/sfCapability.test.mjs
  - docs/archive/renaissance/STORYFORGE.md
routes: []
tables: []
related:
  - poi-revision-store-and-shelf
invariants:
  - "A capability (view, edit, test, direct, publish, members) is scoped to one project. The law takes no staff flags, and no project capability implies a staff role."
  - "The owner holds every capability. A member holds its role's list (editor, director, tester, publisher, manager) or its own caps list, filtered to the known capabilities; unknown names, including prototype keys, grant nothing."
  - "Only a holder of members grants, never more than it holds, never to the owner or itself, and not past SF_MEMBERS_MAX (12) new members."
  - "Only the owner transfers a project, and only to a current member. A member may leave; removing one needs members plus every capability the removed member holds."
traps:
  - "The account service must check these inside the same SQL write it guards (the OWNS pattern), not in a read before it, or two requests race past the check."
---

Storyforge (player-authored adventures, docs/archive/renaissance/STORYFORGE.md) gives creators rights inside a project
without the global builder and approver handle lists the POI store uses. `sfCapabilityLaw.js` is the shared rule: the
client asks it what to offer, and the account service will ask it what to allow once projects have tables (roadmap
SF1, then the Storyforge 0.3 migration). Returns from the refusal functions are null when allowed, else a reason
string such as `escalation`, `not-allowed`, `not-member`, `full` or `unknown-capability`.
