---
slug: "automap-chrome-camera-and-marker-parity"
title: "Automap Chrome, Camera, Markers, and Strings: Classic Parity Quirks"
domain: "ui"
kind: "subcard"
parent: "enhanced-maps-overview"
files:
  - "src/ui/automapChrome.js"
  - "src/ui/automapCamera.js"
  - "src/ui/automapMarkers.js"
  - "src/ui/automapText.js"
routes: []
tables: []
replacesBible: []
related:
  - "enhanced-maps-overview"
  - "enhanced-maps-automap-storeys-and-sheets"
invariants:
  - "A pointer release ends that side's panel drag wherever it lands, even outside the render panel, because Daggerfall Unity latches the drag there and the map would keep panning."
traps:
  - "`RIGHT_DOWN_GUARD` maps the rotate buttons to the left flag on purpose, matching a Daggerfall Unity quirk in both windows, so right-holding rotate blocks a left hold elsewhere; do not tidy it to 'right'."
  - "`resetCameraTransformView3D` offsets from the main camera along world forward (0, 0, 1), not the player's facing, so a 3D reset always looks the same way."
  - "`actionMovePivotLeft` and `actionMovePivotRight` move the pivot along the camera's full right vector without zeroing y, matching Daggerfall Unity, unlike the forward and backward pivot moves in 3D."
  - "`teleporterMarkerRows` gives both portal ends the entrance's yaw, as Daggerfall Unity does, so a portal pair always lies parallel whichever way the exit faces."
  - "`EXTERIOR_AUTOMAP_STRINGS` keeps the unbalanced parentheses in the zoom rows and the double space in the rotate-left row, matching the shipped strings, so they are not typos to fix."
  - "`EXTERIOR_AUTOMAP_TOOLTIPS` lists shortcut names in the order of Daggerfall Unity's format arguments: the zoom rows use the ZoomIn and ZoomOut shortcuts, and the grid row takes eight slots."
dfu: []
tags:
  - "automap"
  - "dfu-parity"
---

# Automap Chrome, Camera, Markers, and Strings: Classic Parity Quirks

The automap window files copy several Daggerfall Unity quirks on purpose: hold flags in the chrome, pivot and reset math in the camera, portal marker yaw, and the shipped tooltip and zoom strings.

- **Chrome and camera:** `src/ui/automapChrome.js` and `src/ui/automapCamera.js` keep the classic hold flags, drag release, and pivot math.
- **Markers:** `src/ui/automapMarkers.js` places both ends of a portal pair with the entrance yaw.
- **Strings:** `src/ui/automapText.js` keeps the shipped strings and shortcut order unchanged.
