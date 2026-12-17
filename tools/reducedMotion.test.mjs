// READ-02 and READ-03: the in-game Reduced motion switch reaches every sheet's still version (the motion mirror) and
// the camera (shakes, kicks, recoil, the heartbeat edge); Screen flashes softens or stops the red flash, the
// near-death flicker and the hurt edge's flash; one low-health line for the HUD and the edge.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };

const { setPref } = await import('../src/ui/uiPrefs.js');
const { mirrorReducedCss, underReduced } = await import('../src/ui/kit/motionMirror.js');
const { CameraShaker } = await import('../src/audio/betterAmbience.js');
const { kickFx, stepTechniqueFx, techniqueView, resetTechniqueFx } = await import('../src/combat/technique/techniqueFx.js');
const { CameraRecoiler } = await import('../src/player/cameraRecoiler.js');
const { HudFlickerController } = await import('../src/ui/hudFlicker.js');
const { createDamageFlash } = await import('../src/ui/damageFlash.js');
const { edgeFlashOpacity, lowLayerOpacity, HURT_EDGE } = await import('../src/ui/hurtEdge.js');
const { LOW_HEALTH_PCT } = await import('../src/ui/enhancedHud.js');
const { flashScale, REDUCED_FLASH_SCALE } = await import('../src/ui/screenFlashes.js');

const styleRule = (selectorText, cssText) => ({ selectorText, style: { cssText } });
const media = (conditionText, cssRules) => ({ conditionText, cssRules });

test('the mirror copies every reduced-motion rule under the switch, and nothing else', () => {
  const sheets = [
    { cssRules: [
      styleRule('.hud-vital.low .hud-track', 'animation: 0.9s steps(1, end) infinite hud-vlow;'),
      media('(prefers-reduced-motion: reduce)', [
        styleRule('.hud-vital.low .hud-track', 'animation: none;'),
        styleRule(':root[data-plus-dress="grimoire"] .hud-chunk, .a:is(.b, .c)', 'display: none !important;'),
        { cssText: '@keyframes hitnum-still { 0% { opacity: 1; } 100% { opacity: 0; } }' },
      ]),
      media('(max-width: 720px)', [styleRule('.x', 'width: 1px;')]),
      { cssRules: [media('(prefers-reduced-motion: reduce)', [styleRule('.inside-supports', 'transition: none;')])] },
    ] },
    { get cssRules() { throw new Error('cross-origin'); } },
  ];
  const css = mirrorReducedCss(sheets);
  assert.match(css, /^:root\[data-ui-motion="reduced"\]:root \.hud-vital\.low \.hud-track \{ animation: none; \}/m);
  assert.match(css, /:root\[data-ui-motion="reduced"\]:root\[data-plus-dress="grimoire"\] \.hud-chunk, :root\[data-ui-motion="reduced"\]:root \.a:is\(\.b, \.c\)/);
  assert.match(css, /@keyframes hitnum-still/);
  assert.match(css, /inside-supports/, 'rules inside @supports are found');
  assert.doesNotMatch(css, /infinite/, 'the moving rule is not copied');
  assert.doesNotMatch(css, /width: 1px/, 'other media are not copied');
  assert.equal(underReduced('html .a, .b'), ':root[data-ui-motion="reduced"]:root .a, :root[data-ui-motion="reduced"]:root .b');
});

test('Reduced motion stops shakes, kicks and recoil', () => {
  setPref('reducedMotion', false);
  const shaker = new CameraShaker(() => 0.5);
  assert.ok(shaker.shakeOnce(3, 4, 0.1, 0.5), 'a shake with the switch off');
  resetTechniqueFx();
  kickFx({ pitch: 4 }, { y: 0.1 }, 1);
  stepTechniqueFx(1 / 60);
  assert.notEqual(techniqueView().pitch, 0, 'a kick moves the view with the switch off');
  setPref('reducedMotion', true);
  assert.equal(new CameraShaker(() => 0.5).shakeOnce(3, 4, 0.1, 0.5), null, 'no shake');
  resetTechniqueFx();
  kickFx({ pitch: 4 }, { y: 0.1 }, 1);
  stepTechniqueFx(1 / 60);
  assert.equal(techniqueView().pitch, 0, 'no kick');
  const cam = { pitch: 0, yaw: 0 };
  const rec = new CameraRecoiler();
  for (let i = 0; i < 30; i++) rec.update(1 / 60, cam, { healthLost: i === 0 ? 30 : 0, healthLostPercent: i === 0 ? 0.3 : 0, rolls: () => 0.3 });
  assert.deepEqual(cam, { pitch: 0, yaw: 0 }, 'no recoil sway');
  assert.notEqual(lowLayerOpacity(0.5, 0, false), lowLayerOpacity(0.5, 1, false), 'the heartbeat pulses with the switch off');
  assert.equal(lowLayerOpacity(0.5, 0, true), lowLayerOpacity(0.5, 1, true), 'held still with it on');
  setPref('reducedMotion', false);
});

// Reversals a second of the flicker's red, over 10 s at 25% health (below the low line) with a hit every half second.
function flickerRate(flashes) {
  const fl = new HudFlickerController();
  let last = 0, dir = 0, flips = 0;
  const seed = { s: 7 };
  const rolls = () => { seed.s = (seed.s * 16807) % 2147483647; return seed.s / 2147483647; };
  for (let f = 0; f < 600; f++) {
    const c = fl.nextCycle({ health: 25, maxHealth: 100, healthLost: f % 30 === 0 ? 5 : 0, dt: 1 / 60, rolls, flashes });
    const a = c ? c[3] : 0;
    const d = Math.sign(a - last);
    if (d !== 0 && dir !== 0 && d !== dir) flips++;
    if (d !== 0) dir = d;
    last = a;
  }
  return flips / 10;
}

test('Screen flashes: Reduced never flickers faster than 3 reversals a second; Off draws none', () => {
  assert.ok(flickerRate('full') > 3, `the classic flicker is fast (${flickerRate('full')}/s), so the check can fail`);
  assert.ok(flickerRate('reduced') <= 3, `reduced: ${flickerRate('reduced')}/s`);
  assert.equal(new HudFlickerController().nextCycle({ health: 25, maxHealth: 100, healthLost: 5, dt: 1 / 60, flashes: 'off' }), null);
});

test('Screen flashes scales the red flash and the hurt edge', () => {
  const draws = [];
  const renderer = { drawScreenQuad: (...a) => draws.push(a[3][3]) };
  const fl = createDamageFlash();
  fl.flash();
  assert.equal(fl.draw(renderer, { width: 1, height: 1 }, flashScale('full')), true);
  assert.equal(fl.draw(renderer, { width: 1, height: 1 }, flashScale('reduced')), true);
  assert.equal(fl.draw(renderer, { width: 1, height: 1 }, flashScale('off')), false);
  assert.deepEqual(draws, [0.4, 0.4 * REDUCED_FLASH_SCALE]);
  assert.equal(edgeFlashOpacity(0.1, 1, flashScale('off')), 0);
  assert.ok(Math.abs(edgeFlashOpacity(0.1, 1, flashScale('reduced')) - edgeFlashOpacity(0.1, 1) * REDUCED_FLASH_SCALE) < 1e-9);
});

test('one low-health line for the HUD bar, the hurt edge and the start of the flicker', async () => {
  const { playerCondition, WOUNDED_THRESHOLD } = await import('../src/ui/hudFlicker.js');
  assert.equal(LOW_HEALTH_PCT, HURT_EDGE.LOW_SHARE * 100);
  const line = HURT_EDGE.LOW_SHARE * 100;
  assert.equal(playerCondition(line + 1, 100), 'Normal', 'no flicker while the bar is not low');
  assert.equal(playerCondition(line - 1, 100), 'Injured', 'the slow flicker starts where the bar turns low');
  assert.ok(WOUNDED_THRESHOLD < HURT_EDGE.LOW_SHARE, 'the fast flicker is a deeper tier, near death');
});

test('Reduced motion stops the shield\'s jolt on a block, and the block is still heard', async () => {
  const { createShieldWidget, readShieldWidgetSettings } = await import('../src/combat/shieldWidget.js');
  const settings = () => ({ ...readShieldWidgetSettings(() => ({})), recoil: true, recoilOffset: false, recoilCondition: 3 });
  const block = (reduced) => {
    setPref('reducedMotion', reduced);
    const heard = [];
    const sw = createShieldWidget({ settings, audio: { playOneShot: (c) => heard.push(c) }, rolls: () => 0 });
    sw.onAttackDamageCalculated({ targetIsPlayer: true, bodyPart: -1, damage: 20, item: { isShield: true, conditionPercentage: 100 } });
    return { jolt: sw._w.recoilCurrent.some((v) => v !== 0) || sw.recoiling, heard: heard.length };
  };
  assert.deepEqual(block(false), { jolt: true, heard: 1 }, 'with the switch off the shield jolts');
  assert.deepEqual(block(true), { jolt: false, heard: 1 }, 'held still with it on, the ring kept');
  setPref('reducedMotion', false);
});

test('Reduced motion caps Screen flashes at Reduced: no fast flicker for a player who asked for less motion', async () => {
  const { screenFlashes } = await import('../src/ui/screenFlashes.js');
  setPref('screenFlashes', 'full');
  setPref('reducedMotion', false);
  assert.equal(screenFlashes(), 'full');
  assert.ok(flickerRate(screenFlashes()) > 3, 'Full alone keeps the classic flicker');
  setPref('reducedMotion', true);
  assert.equal(screenFlashes(), 'reduced');
  assert.ok(flickerRate(screenFlashes()) <= 3, `with Reduced motion: ${flickerRate(screenFlashes())}/s`);
  setPref('screenFlashes', 'off');
  assert.equal(screenFlashes(), 'off', 'Off stays off');
  setPref('reducedMotion', false);
  setPref('screenFlashes', 'full');
});
