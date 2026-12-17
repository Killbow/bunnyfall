// R2: the body glint of a winding-up foe follows the Danger colors choice, as its floor mark does. Found in the
// validation lane's accessibility pass: foeGlint drew the blow's raw colour, so on the contrast, deutan and tritan
// palettes the glint stayed standard orange or red while the mark beneath changed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { foeGlint, resetTactics } from '../src/ai/tactics.js';
import { setTacticsClock } from '../src/ai/tacticsClock.js';
import { makeBlow, BLOW_COLOR, IRON_COLOR } from '../src/ai/foeBlows.js';
import { BLOW_PALETTES, blowColorOf } from '../src/render/dangerPalette.js';
import { setPref, _resetForTests } from '../src/ui/uiPrefs.js';

const foeWinding = (guard, color) => ({ _tac: { state: 'windup', blow: makeBlow('lunge', [0, 0, 0], 0, 0, color, guard, 1), seen: 0.5 } });

test.afterEach(() => { setTacticsClock(null); resetTactics(); _resetForTests(); });

for (const key of Object.keys(BLOW_PALETTES)) {
  for (const [guard, color] of [['poise', BLOW_COLOR], ['iron', IRON_COLOR]]) {
    test(`${key}: the ${guard} wind-up glints in the colour of its floor mark`, () => {
      setTacticsClock(() => 0.5);
      setPref('dangerPalette', key);
      const ai = foeWinding(guard, color);
      const g = foeGlint(ai, 0.5);
      assert.ok(g, 'a glint mid wind-up');
      const want = blowColorOf(ai._tac.blow, BLOW_PALETTES[key]);
      assert.deepEqual([g[0], g[1], g[2]], [...want]);
    });
  }
}

test('a signature colour is kept on every palette', () => {
  setTacticsClock(() => 0.5);
  setPref('dangerPalette', 'deutan');
  const sig = [0.2, 0.9, 0.3];
  const g = foeGlint(foeWinding('poise', sig), 0.5);
  assert.deepEqual([g[0], g[1], g[2]], sig);
});
