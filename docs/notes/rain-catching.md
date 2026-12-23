# Rain catching

A Rain Bucket (template 604, `src/net/rainLaw.js`) is sold online where the Skinning Knife is. Used from the pack on open
ground, it is set out about a metre ahead of the player (`src/professions/rainHost.js`, the `rain` gather kind). Only
one bucket a character is out at a time; using the item again moves it and spills its water. The bucket stays in the
pack, so no item is minted or taken; its place and fill live in app storage under `bunnyfall.rainBucket.<character>`.

- Filling: one Rain Water for each `RAIN_UNIT_S` (60) seconds of rain or storm, up to `RAIN_BUCKET_HOLDS` (4), while the
  player is within `RAIN_NEAR_PIXELS` (1) map pixel of the bucket and not in a dungeon. Sheltering in a nearby building
  counts. Snow does not fill it. The weather read is the player's own (`currentWeather`), so the service cannot check
  it; the service caps the catches instead.
- Emptying: the bucket is a gathering node in its pixel. With at least one Rain Water it pours (a short act) and claims
  `/v1/prof/harvest` with node `rain:<x>:<y>:<day>:<id>`, kind `water`, act `{ units }`. An empty bucket is picked up
  with no claim.
- Service (`server-account/src/profHarvest.js`): no experience, no Firmament/territory/companion/levy/silver bonuses;
  a key's day may be up to `RAIN_KEEP_DAYS` (7) old; one node is emptied once per account; at most
  `RAIN_CATCHES_PER_DAY` (10) buckets an account a UTC day. Migration 0277 widened `node_harvests.kind`.
- Distilling: work `distil:water` (2 Rain Water to 1 Pure Water) at an alchemy station, on `/v1/prof/smelt`, no
  experience. It is a chain work, so a brew short of Pure Water may distil it first.
- Numbers approved by the owner on 2026-12-23: holds 4, 60 s a unit, 10 a day, 2:1 distil, price 30.
- Art: `public/art/bunnyfall-rain/` (generated for the project, cut to the palette with `tools/critterSprites.mjs`),
  archive 38411. `rainArtLaw.js` picks the record: the fill level, or a 6 fps rain loop when full and raining. Without
  `host.art` the classic TEXTURE.205 record 30 stands instead.
