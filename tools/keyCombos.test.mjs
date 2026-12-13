import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createKeyCapture, captureDown, captureUp, captureWaitingOn, captureWaitText,
} from '../src/ui/controlsConfig.js';
import { ControlsWindow } from '../src/ui/controlsWindow.js';
import { MouseControlsWindow } from '../src/ui/mouseControlsWindow.js';
import { createUnsavedKeybinds, currentDict } from '../src/ui/controlsConfig.js';
import { setBinding, clearBinding, getBinding, DEFAULT_BINDINGS, ACTIONS, ACTION_GROUPS } from '../src/ui/inputActions.js';
import { bindings, held, actionsOf, swallowBrowserKey, POLLED_ACTIONS } from '../src/ui/input.js';

const key = (code, flags = {}) => ({ code, shiftKey: false, ctrlKey: false, altKey: false, ...flags });

test('a modifier pressed first waits, and the next key binds the combo', () => {
  const cap = createKeyCapture();
  assert.equal(captureDown(cap, 'ShiftLeft', key('ShiftLeft', { shiftKey: true })), null);
  assert.equal(captureWaitingOn(cap), 'ShiftLeft');
  assert.equal(captureWaitText(cap), 'LSHIFT + ...');
  assert.equal(captureDown(cap, 'KeyK', key('KeyK', { shiftKey: true })), 'ShiftLeft+KeyK');
  assert.equal(captureWaitingOn(cap), null);
});

test('each modifier, either side, binds its combo with the left key', () => {
  for (const [code, flag, left] of [['ControlRight', 'ctrlKey', 'ControlLeft'], ['AltRight', 'altKey', 'AltLeft'], ['ShiftRight', 'shiftKey', 'ShiftLeft']]) {
    const cap = createKeyCapture();
    captureDown(cap, code, key(code, { [flag]: true }));
    assert.equal(captureDown(cap, 'Digit3', key('Digit3', { [flag]: true })), `${left}+Digit3`);
  }
});

test('a modifier released on its own binds by itself', () => {
  const cap = createKeyCapture();
  captureDown(cap, 'ShiftLeft', key('ShiftLeft', { shiftKey: true }));
  assert.equal(captureUp(cap, 'KeyK'), null);
  assert.equal(captureUp(cap, 'ShiftLeft'), 'ShiftLeft');
});

test('a modifier the page saw let go no longer makes a combo', () => {
  const cap = createKeyCapture();
  captureDown(cap, 'AltLeft', key('AltLeft', { altKey: true }));
  assert.equal(captureDown(cap, 'KeyK', key('KeyK')), 'KeyK');
});

test('a mouse button after a held modifier binds the combo', () => {
  const cap = createKeyCapture();
  captureDown(cap, 'ControlLeft', key('ControlLeft', { ctrlKey: true }));
  assert.equal(captureDown(cap, 'Mouse1'), 'ControlLeft+Mouse1');
});

test('a plain key still binds alone, and a modifier held before arming still counts', () => {
  assert.equal(captureDown(createKeyCapture(), 'KeyK', key('KeyK')), 'KeyK');
  assert.equal(captureDown(createKeyCapture(), 'KeyK', key('KeyK', { ctrlKey: true })), 'ControlLeft+KeyK');
});

test('the classic controls window stages Shift + K, and a bare Shift on release', () => {
  const w = new ControlsWindow();
  w.capture = 'Inventory';
  w.input('ShiftLeft', key('ShiftLeft', { shiftKey: true }));
  assert.equal(w.capture, 'Inventory', 'still waiting for the second key');
  w.input('KeyK', key('KeyK', { shiftKey: true }));
  assert.equal(currentDict(w.unsaved).get('Inventory'), 'ShiftLeft+KeyK');

  w.capture = 'LogBook';
  w.input('ControlRight', key('ControlRight', { ctrlKey: true }));
  w.keyup('ControlRight', key('ControlRight'));
  assert.equal(w.top, null);
  assert.equal(currentDict(w.unsaved).get('LogBook'), 'ControlRight');
});

test('the classic mouse controls window waits on a modifier too', () => {
  const w = new MouseControlsWindow(createUnsavedKeybinds(bindings()));
  w.capture = 'FreeMouse';
  w.input('AltLeft', key('AltLeft', { altKey: true }));
  w.input('KeyQ', key('KeyQ', { altKey: true }));
  assert.equal(currentDict(w.unsaved).get('FreeMouse'), 'AltLeft+KeyQ');
});

test('in play a combo fires with either side of its modifier, and the bare key stays its own', () => {
  const b = bindings();
  clearBinding(b, 'FollowPaths', true);
  setBinding(b, 'ControlLeft+KeyK', 'Inventory', true);
  setBinding(b, 'KeyK', 'LogBook', true);
  for (const mod of ['ControlLeft', 'ControlRight']) {
    const keys = new Set([mod]);
    actionsOf(key(mod, { ctrlKey: true }), keys);
    keys.add('KeyK');
    assert.ok(held(keys, 'Inventory'), `${mod} + K holds Inventory`);
    assert.deepEqual(actionsOf(key('KeyK', { ctrlKey: true }), keys), ['Inventory']);
  }
  assert.ok(held(new Set(['KeyK']), 'LogBook'));
  assert.ok(!held(new Set(['KeyK']), 'Inventory'));
});

test('a bound Ctrl combo is kept from the browser, an unbound one and text fields are not', () => {
  const ev = (code, flags, target = null) => {
    let prevented = false;
    return { e: { ...key(code, flags), target, preventDefault: () => { prevented = true; } }, was: () => prevented };
  };
  setBinding(bindings(), 'ControlLeft+KeyD', 'AutoMap', true);
  const bound = ev('KeyD', { ctrlKey: true });
  swallowBrowserKey(bound.e);
  assert.ok(bound.was());
  const free = ev('KeyJ', { ctrlKey: true });
  swallowBrowserKey(free.e);
  assert.ok(!free.was());
  const typing = ev('KeyD', { ctrlKey: true }, { tagName: 'INPUT' });
  swallowBrowserKey(typing.e);
  assert.ok(!typing.was());
});

test('Switch hand and Switch loadout are separate actions with their own keys', () => {
  assert.ok(ACTIONS.includes('SwitchLoadout'));
  const defaults = new Map(DEFAULT_BINDINGS.map(([code, action]) => [action, code]));
  assert.equal(defaults.get('SwitchHand'), 'KeyH');
  assert.equal(defaults.get('SwitchLoadout'), 'F1');
  assert.equal(DEFAULT_BINDINGS.filter(([code]) => code === 'F1').length, 1);
  const rows = new Map(ACTION_GROUPS.flatMap((g) => g.rows.map((r) => [r.action, r.label])));
  assert.equal(rows.get('SwitchHand'), 'Switch hand');
  assert.equal(rows.get('SwitchLoadout'), 'Switch loadout');
  assert.ok(POLLED_ACTIONS.has('SwitchLoadout'));
  assert.equal(getBinding(bindings(), 'SwitchLoadout', true), 'F1');
});

test('a combo does not clash with its modifier bound alone, so Shift + K never takes Run', async () => {
  const { getDuplicates, bindingHolders } = await import('../src/ui/controlsConfig.js');
  assert.equal(getDuplicates(['ShiftLeft', 'ShiftLeft+KeyK', 'KeyK']).size, 0);
  assert.deepEqual([...getDuplicates(['ShiftLeft+KeyK', 'ShiftLeft+KeyK'])], ['ShiftLeft+KeyK']);
  const u = createUnsavedKeybinds(bindings());
  assert.equal(u.primary.get('Run'), 'ShiftLeft');
  assert.deepEqual(bindingHolders(u, 'Inventory', 'ShiftLeft+KeyK'), []);
});

test('Shift held first gives its key to the combo: H alone switches hand, Shift + H only the loadout', () => {
  const b = bindings();
  setBinding(b, 'ShiftLeft+KeyH', 'SwitchLoadout', true);
  assert.equal(getBinding(b, 'Run', true), 'ShiftLeft');
  assert.equal(getBinding(b, 'SwitchHand', true), 'KeyH');
  const keys = new Set(['ShiftLeft']);
  assert.ok(held(keys, 'Run'));
  keys.add('KeyH');
  assert.ok(held(keys, 'SwitchLoadout'));
  assert.ok(!held(keys, 'SwitchHand'), 'the bare key stays quiet under its combo');
  assert.ok(held(keys, 'Run'), 'running carries on through the combo');
  const right = new Set(['ShiftRight']);
  held(right, 'SwitchLoadout');
  right.add('KeyH');
  assert.ok(held(right, 'SwitchLoadout'), 'Right Shift holds the combo too');
  assert.ok(!held(right, 'SwitchHand'));
  assert.ok(held(new Set(['KeyH']), 'SwitchHand'));
  assert.ok(!held(new Set(['KeyH']), 'SwitchLoadout'));
  setBinding(b, 'F1', 'SwitchLoadout', true);
});

test('F7, F10 and the right Alt key are swallowed', () => {
  for (const code of ['F7', 'F10', 'AltRight']) {
    let prevented = false;
    assert.ok(swallowBrowserKey({ ...key(code), target: null, preventDefault: () => { prevented = true; } }));
    assert.ok(prevented, code);
  }
});

test('with the pointer locked, Ctrl bound alone keeps Ctrl + W, A, S, D from the browser', () => {
  const prior = globalThis.document;
  const swallowed = (code, locked, flags = { ctrlKey: true }) => {
    globalThis.document = { pointerLockElement: locked ? {} : null };
    let prevented = false;
    swallowBrowserKey({ ...key(code, flags), target: null, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  try {
    setBinding(bindings(), 'ControlLeft', 'Crouch', true);
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
      assert.ok(swallowed(code, true), `${code} locked`);
      if (code !== 'KeyD') assert.ok(!swallowed(code, false), `${code} unlocked`);
    }
    assert.ok(!swallowed('IntlBackslash', true), 'a key bound to nothing stays the browser\'s');
  } finally {
    clearBinding(bindings(), 'Crouch', true);
    if (prior === undefined) delete globalThis.document; else globalThis.document = prior;
  }
});
