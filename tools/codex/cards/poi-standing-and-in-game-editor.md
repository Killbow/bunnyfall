---
slug: poi-standing-and-in-game-editor
title: POI World Host, Ground Snap, and In-Game Editor
domain: poi
kind: subcard
parent: poi-editor-and-approvals-overview
files:
  - src/poi/poiHost.js
  - src/poi/poiRuntime.js
  - src/render/meshAlpha.js
  - src/poi/poiEdit.js
  - src/poi/poiGizmo.js
  - src/poi/poiEditorMount.js
  - src/poi/poiEditorHost.js
  - src/ui/poi/poiEditorPanel.js
  - src/ui/poi/poiMapMark.js
  - src/poi/poiImageDecode.js
  - src/poi/poiGizmoLook.js
  - src/ui/poi/poiDialogueMapView.js
  - src/ui/domRepaint.js
  - src/ui/poi/poiDmPanel.js
  - src/ui/poi/poiFlatUi.js
  - src/poi/poiFlats.js
  - src/ui/poi/poiReviewPanel.js
  - src/ui/poi/poiSceneActs.js
routes: []
tables: []
replacesBible:
  - "06-Systems/POI-Editor-Arc.md"
related:
  - poi-editor-and-approvals-overview
  - poi-runtime-and-world-builder
  - pixel-streaming-and-origin-shift
invariants:
  - "`createPoiHost` limits per-frame instantiation work to `POI_STAND_BUDGET_MS` (`4` ms) and decodes meshes incrementally through `decodePoiMeshSteps`."
  - "A `'snap'` POI has height `NaN` while the terrain beneath it is unknown, neither rendering nor colliding until terrain resolves, and re-samples terrain every `POI_GROUND_EVERY` (`30`) frames."
  - "A part collider stays disabled while the player's feet are inside its bounding box (`carry`), preventing a newly loaded POI from trapping a character."
  - "The outer view ring is pushed before the axis rings so the axis rings draw over it where they overlap."
  - "`POI_TEXTURE_ARCHIVE` (600000) must stay clear of every archive number the game draws; each archive has one owner, registered in `src/world/eliteGates/pseudoArchives.js`."
  - "Only the picked line box carries `data-focus`, because the DM panel redraw passes `focus: true` to `repaintKeepingScroll` in `src/ui/domRepaint.js`, which returns focus to the control with the same `data-focus`."
  - "An item flat row stores the resolved `[archive, record]` in `flat`, which `poiFlatPicture` in `src/poi/poiFlats.js` reads before the item, so every client draws the same sprite."
  - "`partsLast` orders pasted and duplicated ids with parts last, because `selectionOf` in `src/poi/poiEdit.js` takes the last id as the primary, which should be a part when one was made."
  - "`stored()` is read before the page's own `held` copy for paste and `clip`, because another browser tab may have copied since this page last did."
traps:
  - "Mirrored parts with a negative determinant flip triangle winding in `src/poi/poiRuntime.js`."
  - "Gizmo handles nearly parallel to the view ray enter `hidden` state (`END_ON` or `EDGE_ON` in `src/poi/poiGizmo.js`) and cannot be picked."
  - "POI pictures are read back through a WebGL2 texture with `premultipliedAlpha: false`, never a 2D canvas, because a 2D canvas premultiplies and returns black or quantized colors for transparent texels, which darkens filtered cutout edges."
  - "A gizmo drag measures its rays in the scene frame captured at drag start from the POI's pixel translation, because a floating-origin recenter mid-drag would otherwise mix two frames and throw the POI about 819 m."
  - "`lineMeasure` mutates and returns one shared `MEASURE` object, so a caller must read its fields before calling `lineMeasure` again."
  - "`poiPartModels` bakes the part's own scale into positions and normals, because the mesh shader lights through the model matrix and a stretched matrix tilts normals; a two-sided blended submesh draws its back faces first."
  - "The map's keydown and keyup handlers stop propagation for every key except Tab and Ctrl, Meta, or Alt chords, so plain keys never reach the editor's shortcuts."
  - "The map's first fit and scroll to the picked line run in a microtask and only if `vp.isConnected`, because the panel puts the returned root into the page after the function returns."
  - "The DM dock sets `painting` during its redraw, and its focusout handler skips scheduling then, because a redraw that removes the focused control fires focusout and would queue another redraw."
  - "The DM dock redraw waits while a select list or color picker is open (`pickerOpenIn`), because the browser closes an open list or picker when its element is redrawn."
  - "keyInput in src/ui/poi/poiDmPanel.js applies the rename only while stillThere() holds, so a later change event from a field whose key already changed (such as blur after Enter) does nothing."
  - "The editor panel delays the bar and right dock redraw while a text field in them has focus, and the left dock only refreshes its list. A focused button does not delay it, because the dock would show stale state."
  - "A pointer press delays the dock redraw from the root's capture phase until just after release, capped at `PRESS_HOLD_MS`; a redraw during mousedown removes the pressed button, so its click never arrives."
  - "While the editor panel is on, its redraw waits while a select list or color picker is open in the bar, left, or right dock (pickerOpenIn from src/ui/poi/poiDmPanel.js), because the browser closes it when its element is redrawn."
  - "The revision-compare selects stop keydown and keyup propagation so arrow keys used in the dropdown do not reach the editor's own key handling."
  - "`learned` skips the queue redraw only while the player is typing in a text field, because a pressed button keeps focus and holding on it left the validation report stuck on "checking"."
dfu: []
tags:
  - poi
  - editor
  - gizmo
  - collision
  - streaming
  - undo
---

# POI World Host, Ground Snap, and In-Game Editor

`createPoiHost` (`src/poi/poiHost.js`) streams and instantiates POIs in the world, while `startPoiEditor` (`src/poi/poiEditorMount.js`) mounts the in-game `?editor` mode over the shared `createPoiEdit` state machine (`src/poi/poiEdit.js`).

- **Frame-budgeted world host (`src/poi/poiHost.js`, `src/poi/poiRuntime.js`):** `createPoiHost` caps per-frame setup at `POI_STAND_BUDGET_MS` (`4` ms), stepping through `decodePoiMeshSteps` and retrying failed asset loads after `POI_RETRY_MS` (`60,000` ms). Ground-snapped POIs wait at `NaN` height without rendering or colliding until terrain resolves, re-checking ground height every `POI_GROUND_EVERY` (`30`) frames (`POI_Y_EPS = 1e-4`). Part colliders remain suppressed under `carry` while the player's feet overlap their bounds. Rendering binds `MESH_ALPHA_GLSL` (`uMeshAlpha` in `src/render/meshAlpha.js`), derives WebGL sampler parameters via `samplerParams` and `samplerKey`, caches textures in `POI_TEXTURE_ARCHIVE` (`600000`), and caps map markers at `POI_MARKS_MAX` (`256` in `src/ui/poi/poiMapMark.js`).
- **In-game editor mount (`src/poi/poiEditorMount.js`, `src/poi/poiEditorHost.js`):** Loaded only under `?editor`, `startPoiEditor` verifies the session and builder role via `poiMe`. `mountPoiEditor` freezes the player body, suppresses incoming damage through `registerPlayerDamageMod`, and drives the world `cam` directly so floating-origin shifts continue tracking the camera.
- **Undo, inspector, and gizmos (`src/poi/poiEdit.js`, `src/poi/poiGizmo.js`, `src/ui/poi/poiEditorPanel.js`):** `createPoiEdit` retains `POI_UNDO_DEPTH` (`200`) undo steps, converts rotations with `eulerOfQuat` and `quatOfEuler` (`POLE_COS = 1e-5`), and mints part keys via `uniqueKey`. `gizmoSize` maintains constant screen-pixel handle scale, hiding `END_ON` and `EDGE_ON` handles, while `PRESS_HOLD_MS` (`1500` ms) guards destructive panel buttons.
