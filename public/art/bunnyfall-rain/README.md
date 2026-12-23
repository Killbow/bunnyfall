# Rain Bucket art

Generated art made for this project (Campfire: Embertales) and reduced to the game's palette with
`tools/critterSprites.mjs` (sheet `d1-rain`, `--grid 4x3 --height 46`). Read by `src/professions/rainArt.js`.

- `bucket-0.png` to `bucket-4.png`: the placed Rain Bucket holding 0 to 4 Rain Water. `bucket-0.png` is also its item picture.
- `rain-0.png` to `rain-3.png`: the full bucket in the rain, a loop shown while the bucket is filling.

Every frame shares one 54x53 canvas with the bucket's base on the bottom row.
