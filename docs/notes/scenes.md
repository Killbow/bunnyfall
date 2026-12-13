# Design notes: Scenes

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/scenes/cinema.js`

BUNNYFALL: ?cinema, a clean view of the world for pictures and film (the intro film, store shots, docs).

  /play/?world&cinema&region=Daggerfall&loc=Daggerfall&tod=06:10

It implies ?shot (so the probe hooks __pose, __look, __move, __camPos, __heightAt, __streamIdle and __shotReady are
there), a ready-made character (?class=1), no intro video and no foes. On top of that it skips the name prompt, draws
no HUD, weapon or hover labels, and hides every page element but the game canvas. The page gets window.__cinema: a
camera that flies keyframes (play) or trails a townsperson (follow), and a recorder for the canvas (record).
tools/cinema.mjs drives it from the command line: stills from a spots file, or a filmed flight.
