---
slug: desktop-shell-storage-and-updates
title: "Desktop Shell Storage, Update State, and Game Channel"
domain: overview
kind: subcard
parent: code-map-repository-layout-overview
files:
  - app/main.cjs
  - app/preload.cjs
  - app/lib/fileStorage.cjs
  - app/lib/launcherState.cjs
  - app/lib/gameChannel.cjs
  - app/lib/gamePermissions.cjs
  - app/lib/daggerFiles.cjs
routes: []
tables: []
replacesBible: []
related:
  - code-map-repository-layout-overview
  - launcher-parchment-face
invariants:
  - "Only canonical integer keys under the save prefixes (`dagger.save.3`, never `dagger.save.03`) map to `Saves/SAVE<n>/` files in `app/lib/fileStorage.cjs`; every other key is a pref file under `Prefs/`."
  - "`fetchPackRange` in `app/main.cjs` sends exactly one HTTP range per request, because the release-asset host responds to a request with several ranges by returning 501."
  - "A failed update check or download is tried again by `retryLater` in `app/main.cjs`, after `retryDelay` in `app/lib/launcherState.cjs` (10 s, 30 s, 1 min, 2 min, then every 5 min), for as long as the app runs; a check or download still under way makes the try wait. A found version, no update, a finished download, or an arrived game resets it."
  - "A version whose install already failed (`installFailedFor`, set from `installAttemptFor` in `app/lib/launcherState.cjs`) goes to `stuck` after its download instead of `installing`, so a failing installer cannot close the app on every launch."
traps:
  - "The packaged game keeps DevTools on purpose: the View menu in `app/main.cjs` has `toggleDevTools`, and no shell code removes it."
  - "Writing a save key with a leading zero (`dagger.save.03`) stores it as a pref file, not as a save slot."
  - "The game window gets only the permissions in `GAME_PERMISSIONS` (`app/lib/gamePermissions.cjs`): pointer lock, fullscreen, clipboard, and MIDI without sysex. The launcher gets none. A new browser API that needs a permission must be added there, or the desktop app refuses it while the browser build allows it."
dfu: []
tags:
  - desktop
  - electron
  - storage
  - updates
---

# Desktop Shell Storage, Update State, and Game Channel

The Electron shell in `app/` gives the game a file-backed `localStorage` (`app/lib/fileStorage.cjs`, loaded by `app/preload.cjs`). Slot data, info, and screenshot keys land in `Saves/SAVE<n>/`, and everything else lands in `Prefs/` under an escaped file name.

`app/lib/launcherState.cjs` holds the launcher's update state machine. `offline` and `failed` keep the Play button and offer Try now (`retry-update`) while `app/main.cjs` keeps trying in the background. A download that finishes for a version at or below one whose installer already failed moves to `stuck`, and the launcher offers "Get the installer" instead of installing before play.

`app/lib/gameChannel.cjs` routes game pack downloads, and `fetchPackRange` in `app/main.cjs` fetches each pack in single-range requests.

`createDaggerFiles({ stat, open, join })` in `app/lib/daggerFiles.cjs` serves `dagger://` requests for `app/main.cjs`. It runs one async stat per file (caching build file hits per process, while checking ARENA2 and player files each request) and returns `Content-Length`, `Last-Modified`, and `ETag`, or 304 when `If-None-Match` (checked first) or `If-Modified-Since` matches. Only `assets/<name>-<8 chars>.<ext>` files are `immutable`; others are `no-cache`.
