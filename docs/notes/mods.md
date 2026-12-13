# Design notes: Mods

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/mods/dungeonSystems/dsSession.js`

Dungeon Systems: the library (DungeonSystemsMod.cs, DungeonSession and its parts). A session is one place's set of
saved mechanisms under a stable namespaced id ("forts:<fort>", "dungeonsystems:demo-v1"); every mechanism keeps a
plain record, so the session's records are its save, its room memory and what goes to other players. Nodes come
from dsScene.js; everything the game does (sound, words, damage, the player's numbers) comes in through `env`.

env: {
  scene, rng(): 0..1, level(): number, say(text, seconds?), message(text), play(sound, pos, volume?),
  player(): { feet, eye, height, radius, grounded, groundKey, health, maxHealth, fatigue, strength, destruction,
              lockpicking, lockpickChance(difficulty), mode: 'grab'|'steal'|'info'|'talk', jumping },
  hurtPlayer(n), healPlayer(n), spendFatigue(n), tally(skill), gold(n),
  foes(): [{ ref, feet, radius, height, alive }], damageFoe(ref, n, { fromPlayer, at }),
  raycast(origin, dir, max): { dist, key } | null,
  changed(sessionId, recordId): the record changed here (the host sends it to the room),
}
