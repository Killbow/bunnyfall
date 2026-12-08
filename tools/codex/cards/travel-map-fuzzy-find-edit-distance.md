---
slug: "travel-map-fuzzy-find-edit-distance"
title: "Travel Map Fuzzy Find (Edit Distance)"
domain: "ui"
kind: "subcard"
parent: "travel-view-overworld-overview"
files:
  - "src/ui/editDistance.js"
routes: []
tables: []
replacesBible: []
related:
  - "travel-view-overworld-overview"
invariants:
  - "`setDictionary` dedupes by display name and keeps an ordinal sort. The order only shows once the match heap starts dropping entries, which can happen in the largest regions because `MAX_MATCHING_RESULTS` in `src/ui/travelMapWindow.js` is 1000."
traps:
  - "Equal-relevance matches come back in ascending text order because `compareMatches` reverses the text compare as Daggerfall Unity does. This game compares text ordinally where C# is culture-sensitive, so names that differ only by an apostrophe or hyphen can list in a different order than Daggerfall Unity."
dfu: []
tags:
  - "travel-map"
  - "dfu-parity"
  - "find-box"
---

# Travel Map Fuzzy Find (Edit Distance)

The travel map find box in `src/ui/editDistance.js` reimplements the Daggerfall Unity weighted edit distance matcher. It ranks location names by relevance instead of searching by prefix.

- **Order:** matches with equal relevance list in ascending text order.
- **Differences:** the game computes in doubles and compares text ordinally.
