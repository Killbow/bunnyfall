# Devotion pictures

Generated art made for the project (an image model, then sliced and scaled down). It is not taken from Daggerfall or
any other game. Used by `src/systems/devotion/devotionArt.js` in the altar window and the temple work games.

| Files | What |
| --- | --- |
| `god-<name>.png` | Medallions of the eight Divines (gold rim) and seven Daedric Princes (red rim), 96 x 96 |
| `candle-lit-0..3.png` | The vigil candle burning, a four-frame flicker, 80 x 148 |
| `candle-gutter-0..1.png` | The candle guttering, two frames |
| `candle-smoke.png`, `candle-cold.png` | Just blown out with smoke, then cold |
| `sign-<sun,moon,star,flame>-<off,on>.png` | The litany's sign tiles, unlit and lit, 96 x 96 |

Source sheets: a 4 x 2 candle sheet and a 4 x 6 medallion sheet with a magenta background keyed to transparent.
Each picture was cut from its sheet by its own outline, magenta fringe pixels were cleared, and it was scaled down
with premultiplied alpha.
