import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecorHold } from '../src/homes/decorHold.js';

function rig({ handle = null } = {}) {
  const log = [];
  const gizmo = {
    pick: () => handle,
    begin: (h) => { log.push(['begin', h]); return true; },
    drag: () => { log.push(['drag']); return { readout: '1 m' }; },
    end: () => log.push(['end']),
    lines: () => ({ lines: [], tris: [], L: 1 }),
  };
  const hold = createDecorHold({
    gizmo: () => gizmo,
    lockAt: (o = null) => { log.push(['lockAt', o ? 'ray' : 'aim']); return true; },
    cursor: { hold: () => { log.push(['hold']); return () => log.push(['release']); }, look: () => log.push(['look']) },
    ray: () => ({ o: [0, 1, 0], d: [0, 0, -1] }),
    view: () => ({ eye: [0, 1, 0] }),
    place: () => log.push(['place']),
    back: () => log.push(['back']),
    snap: () => false,
  });
  return { hold, log, names: () => log.map((l) => l[0]) };
}
const mouse = (button, extra = {}) => ({ button, clientX: 10, clientY: 10, shiftKey: false, ...extra });

test('a left click while aiming locks the aim and holds the cursor', () => {
  const { hold, names } = rig();
  assert.equal(hold.down(mouse(0)), true);
  assert.deepEqual(names(), ['lockAt', 'hold']);
  assert.equal(hold.active(), true);
});

test('E while aiming places at once and never holds the cursor', () => {
  const { hold, names } = rig();
  assert.equal(hold.key({ code: 'KeyE' }, 'Interact'), true);
  assert.deepEqual(names(), ['place']);
  assert.equal(hold.active(), false);
});

test('Escape in the hold releases the cursor and goes back to aiming', () => {
  const { hold, names } = rig();
  hold.down(mouse(0));
  assert.equal(hold.key({ code: 'Escape' }, 'Escape'), true);
  assert.deepEqual(names().slice(-2), ['release', 'back']);
  assert.equal(hold.active(), false);
});

test('Escape while aiming is left to the tool', () => {
  const { hold } = rig();
  assert.equal(hold.key({ code: 'Escape' }, 'Escape'), false);
});

test('the right mouse looks around while held and holds the cursor again on release', () => {
  const { hold, names } = rig();
  hold.down(mouse(0));
  hold.down(mouse(2));
  assert.deepEqual(names().slice(-2), ['release', 'look']);
  hold.up(mouse(2));
  assert.equal(names().at(-1), 'hold');
  assert.equal(hold.active(), true);
});

test('leaving twice releases once', () => {
  const { hold, names } = rig();
  hold.down(mouse(0));
  hold.leave();
  hold.leave();
  assert.equal(names().filter((n) => n === 'release').length, 1);
});

test('a click on a handle drags it; a click on bare floor moves the hold there', () => {
  const a = rig({ handle: 'x' });
  a.hold.down(mouse(0));
  a.hold.down(mouse(0));
  a.hold.move(mouse(0, { clientX: 40 }));
  a.hold.up(mouse(0));
  assert.deepEqual(a.names().slice(-3), ['begin', 'drag', 'end']);
  const b = rig({ handle: null });
  b.hold.down(mouse(0));
  b.hold.down(mouse(0));
  assert.deepEqual(b.log.at(-1), ['lockAt', 'ray']);
});

test('Enter in the hold places', () => {
  const { hold, names } = rig();
  hold.down(mouse(0));
  assert.equal(hold.key({ code: 'Enter' }, null), true);
  assert.equal(names().at(-1), 'place');
});

test('a finger on a handle drags it; a finger elsewhere is left to the look', () => {
  const touch = (x) => ({ changedTouches: [{ identifier: 1, clientX: x, clientY: 10 }] });
  const a = rig({ handle: 'ring' });
  a.hold.enter();
  assert.equal(a.hold.touchStart(touch(10)), true);
  a.hold.touchMove(touch(30));
  a.hold.touchEnd(touch(30));
  assert.deepEqual(a.names().slice(-3), ['begin', 'drag', 'end']);
  const b = rig({ handle: null });
  b.hold.enter();
  assert.equal(b.hold.touchStart(touch(10)), false);
});
