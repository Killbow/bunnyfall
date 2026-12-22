---
slug: interface-size-and-dialog-face
title: "Interface Size, the Shared Question Box, and Font Size Tokens"
domain: ui
kind: subcard
parent: interface-themes-and-kit
files:
  - src/ui/windowScale.js
  - src/ui/dialogFace.js
  - src/ui/enhancedDialogStyle.js
  - src/ui/enhancedDialog.js
  - src/ui/yesNoBox.js
  - src/ui/staffMessageBox.js
  - src/ui/enhancedMenu.js
  - tools/uiFontTokens.mjs
  - tools/uiCheck.mjs
  - tools/windowScale.test.mjs
routes: []
tables: []
related:
  - interface-themes-and-kit
invariants:
  - "Pref windowScale ('auto' by default) sets --ui-window-scale on the root; WINDOW_SCALE_CSS zooms each root in WINDOW_ROOTS once and a nested root resets to 1. Auto is min(w/1920, h/1080) in steps of 0.05, never below 1, at most 2."
  - "The held map (#enhanced-travelmap) is not a WINDOW_ROOTS entry: it sizes its canvases in device pixels and maps pointer positions itself (heldMap.js _paperPoint), so a zoom blurred its ink and moved its clicks. It scales with its own pref mapScale."
  - "The HUD is not scaled by it; it keeps hudScale."
  - "Decision boxes, keyed choice menus and the Yes/No box draw through buildDialogFace: a kit window and kit buttons, the way out first, one primary, the key letter in a ui-key chip. Their shells (dlg-shell) and key handling stay their own."
  - "An untitled box removes its header; a hidden header still left the themes' rule and padding."
  - "A px font size equal to a --ui-fs-* token is written var(--ui-fs-*, Npx); uiCheck counts the remaining px sizes (pxFontSizes) against its baseline."
traps:
  - "grimoireDress writes old .dlg-btn answers as text with no plank; kit buttons (.ui-btn) are excluded so they keep the kit's dress."
  - "Inside a zoomed root, getBoundingClientRect is in page pixels but offsetWidth, clientWidth and style lengths are not. Divide by zoomOf(el), or use pointInside(el, e) for a canvas's pointer (Firmament, Captain's stars, pause marks' placeBeside)."
  - "A vw or dvh length inside a zoomed root is zoomed too, so a window's size cap (min(920px, 94vw)) ran off a small screen at 150%. Caps divide viewport units by --ui-wz, the zoom a window sits under (1 outside the roots). Media queries still read the unzoomed viewport."
  - "Enter still answers No on the Yes/No box (DFU parity)."
  - "The staff message box (shell .dlg-shell.staffmsg) neither dims play nor takes the pointer from the world, and takes no key or focus; only OK closes it."
  - "The pause menu's askCard (Master Skills, Growth swaps) puts its first line in the title, drops blank lines, and keeps No as the primary: Y yes; N, Enter or Escape no."
---

Interface size is in Settings, Interface. DOM hit-testing stays right under CSS zoom; code that measures rects itself
must convert them (see traps).
