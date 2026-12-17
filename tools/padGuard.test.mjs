// D-19: the gamepad Guard is LB, which also holds the quickslot crossbar. LB alone must press Guard on its first frame
// (a parry needs the guard at once, so no tap/hold wait), and LB with a slot's button must still use that slot, then
// let the guard down for the rest of that hold. Driven through the real pad module with a fake pad.
import test from 'node:test';
import assert from 'node:assert/strict';

const { attachGamepad } = await import('../src/ui/gamepadInput.js');
const { registerCrossbar, crossbarSlot, PLUS_PAD_LAYOUT_VERSION, applyPlusPadLayout, ensurePlusPadLayout } = await import('../src/ui/plusPad.js');
const { bindRefusal, bindPlusRow, rowCode, PLUS_BIND_ROWS } = await import('../src/ui/plusPadBinds.js');
const { bindings, held } = await import('../src/ui/input.js');
const { getBinding, setBinding, createBindings } = await import('../src/ui/inputActions.js');
const { setPref } = await import('../src/ui/uiPrefs.js');
// The pad module listens on window; set after the imports so modules that test for a browser still see node.
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };

const LB = 4, A = 0, Y = 3;
function rig({ crossbar = true } = {}) {
  const down = new Set();
  const pad = () => ({ id: 'Xbox pad (STANDARD GAMEPAD)', mapping: 'standard', connected: true, index: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.has(i), value: down.has(i) ? 1 : 0 })) });
  const log = [], slots = [];
  registerCrossbar({ inForce: () => crossbar, press: (i) => slots.push(i), setActive: () => {} });
  const g = attachGamepad(null, { look: () => {} }, { getPads: () => [pad()], dispatch: (type, code) => log.push([type, code]) });
  const guardCode = () => getBinding(bindings(), 'Guard', false);
  const guarding = () => held(new Set(g.held()), 'Guard');
  return { g, down, log, slots, guardCode, guarding, tick: () => g.tick(1 / 60) };
}

test('the Plus pad layout puts Guard on LB', () => {
  const r = rig();
  r.tick();
  assert.equal(r.guardCode(), 'JoystickButton4');
  r.g.dispose();
});

test('LB alone raises the guard on its first frame and lowers it on release', () => {
  const r = rig();
  r.tick();
  r.down.add(LB); r.tick();
  assert.ok(r.log.some(([t, c]) => t === 'keydown' && c === 'JoystickButton4'), 'LB reached the input on the press frame');
  assert.equal(r.guarding(), true);
  r.tick(); r.tick();
  assert.equal(r.guarding(), true, 'held');
  r.down.delete(LB); r.tick();
  assert.equal(r.guarding(), false);
  assert.deepEqual(r.slots, []);
  r.g.dispose();
});

test('LB with a slot button still uses the slot, and the guard drops for the rest of that hold', () => {
  const r = rig();
  r.tick();
  r.down.add(LB); r.tick();
  assert.equal(r.guarding(), true);
  r.down.add(Y); r.tick();
  assert.deepEqual(r.slots, [crossbarSlot(0, 'JoystickButton3')]);
  assert.equal(r.guarding(), false, 'slot used: guard down');
  assert.equal(held(new Set(r.g.held()), 'Jump'), false, 'Y went to the slot, not to Jump');
  r.down.delete(Y); r.tick();
  assert.equal(r.guarding(), false, 'still the same hold');
  r.down.delete(LB); r.tick();
  r.down.add(LB); r.tick();
  assert.equal(r.guarding(), true, 'a new hold guards again');
  r.down.add(A); r.tick();
  assert.deepEqual(r.slots, [crossbarSlot(0, 'JoystickButton3'), crossbarSlot(0, 'JoystickButton0')]);
  r.g.dispose();
});

test('with the crossbar off, LB only guards and slot buttons keep their own actions', () => {
  const r = rig({ crossbar: false });
  r.tick();
  r.down.add(LB); r.down.add(Y); r.tick();
  assert.equal(r.guarding(), true);
  assert.equal(held(new Set(r.g.held()), 'Jump'), true);
  assert.deepEqual(r.slots, []);
  r.g.dispose();
});

test('a pad on layout 2 gets only Guard; one that used LB keeps it', () => {
  const fresh = createBindings();
  setBinding(fresh, 'JoystickButton9', 'Interact', false);
  const changed = applyPlusPadLayout(fresh, { from: 2 });
  assert.deepEqual(changed.filter((c) => !/Click|Back/.test(c)), ['Guard on JoystickButton4']);
  assert.equal(fresh.secondary.get('JoystickButton9'), 'Interact', 'an older row is not re-added over the player\'s choice');
  const mine = createBindings();
  setBinding(mine, 'JoystickButton4', 'Jump', false);
  applyPlusPadLayout(mine, { from: 2 });
  assert.equal(mine.secondary.get('JoystickButton4'), 'Jump');
  setPref('plusPadLayout', 2);
  const v2 = createBindings();
  assert.equal(ensurePlusPadLayout(v2, { save: () => {} }), true);
  assert.equal(v2.secondary.get('JoystickButton4'), 'Guard');
  assert.equal(v2.secondary.get('JoystickButton3'), undefined, 'layout 2 rows are not applied again');
  assert.equal(PLUS_PAD_LAYOUT_VERSION, 3);
  const v1 = createBindings();
  applyPlusPadLayout(v1, { from: 1 });
  assert.equal(v1.secondary.get('JoystickButton3'), 'Jump', 'a pad on layout 1 still gets the whole layout');
});

test('only the shield row may take LB while the crossbar holds it', () => {
  const guard = PLUS_BIND_ROWS.find((r) => r.id === 'guard');
  const jump = PLUS_BIND_ROWS.find((r) => r.id === 'jump');
  assert.equal(bindRefusal('JoystickButton4', { crossbar: true, row: guard }), null);
  assert.ok(bindRefusal('JoystickButton4', { crossbar: true, row: jump }));
  assert.equal(bindRefusal('JoystickButton4', { crossbar: false, row: jump }), null);
  const store = createBindings();
  setBinding(store, 'JoystickButton4', 'Guard', false);
  setBinding(store, 'JoystickButton9', 'Crouch', false);
  const r = bindPlusRow(store, 'guard', 'JoystickButton9', { save: () => {}, crossbar: true });
  assert.equal(r.ok, true);
  assert.equal(r.cleared, true, 'the player is told Crouch is unbound');
  assert.equal(rowCode(store, guard), 'JoystickButton9');
  assert.equal(rowCode(store, PLUS_BIND_ROWS.find((x) => x.id === 'crouch')), null, 'Crouch is not handed LB');
});
