// @ts-check
// The play side of the traversal toys: what Use does for each one, the step owner that runs their motion and throws,
// the ropes drawn every frame, and what this player's pose tells peers (gadgetWire.js) and how peers' toys are shown.
// Installed once from scenes/shared.js. Card: tools/codex/cards/gadgets.md.
import { registerItemUseHandler } from '../../items/itemTemplates.js';
import { removeOne } from '../../items/inventory.js';
import { setStepOverride } from '../../player/stepOverride.js';
import { registerFootSpeedMod } from '../../player/motor.js';
import { playerDoor } from '../../player/playerDoor.js';
import { setDeathListener } from '../../characters/playerEntity.js';
import { setTargetLure } from '../../characters/enemyTargets.js';
import * as grapple from '../../combat/grapple/grapple.js';
import { t } from '../../ui/textManager.js';
import { GADGET, SHRINK, BLINK } from './gadgetIds.js';
import { installGadgetLoot } from './gadgetItems.js';
import { W, EVENT, decoyLures, drawRopes, gadgetFx, gadgetFlat, gadgetSay, worldStep } from './gadgetWorld.js';
import { gadgetMotionStep, gadgetMode, shrunk, windSprings, toggleRide, drinkShrink, resetGadgetMotion } from './gadgetMotion.js';
import { launchThrow, launchRocket, throwsStep, fireZipline, gustAt } from './gadgetThrow.js';
import { GZ_MODES, GZ_SHRUNK } from './gadgetWire.js';

const R = { /** @type {any} */ m: null, yaw: 0, pitch: 0, ropeAt: 0, homingAt: -Infinity };

const pack = () => /** @type {any[]} */ (playerDoor()?.player?.()?.items ?? []);
const has = (/** @type {number} */ templateIndex) => pack().some((it) => it?.templateIndex === templateIndex && it?.group === 'UselessItems2');
const hookBusy = () => {
  const g = /** @type {any} */ (grapple);
  try { return typeof g.grappleBusy === 'function' ? !!g.grappleBusy() : !!(g.grappleView?.().hook); } catch { return false; }
};
const lookDir = () => [Math.sin(R.yaw) * Math.cos(R.pitch), Math.sin(R.pitch), Math.cos(R.yaw) * Math.cos(R.pitch)];

function step(/** @type {any} */ m, /** @type {number} */ dt, /** @type {any} */ input, /** @type {number} */ yaw, /** @type {number} */ pitch) {
  R.m = m; R.yaw = yaw; R.pitch = pitch;
  if (!m?.collider) return false;
  worldStep(m.collider, dt);
  throwsStep(m, dt);
  if ((R.ropeAt += dt) >= 0.05) { R.ropeAt = 0; drawRopes(0.075); }
  return gadgetMotionStep(m, dt, input, yaw, pitch, { has, hookBusy });
}

/** @param {string} text */
// A use that acts closes the pack and says its line on the HUD; a refusal stays in the pack window.
const said = (text, close = true) => {
  if (!close) return { kind: 'text', text };
  if (text) gadgetSay(text);
  return { kind: 'text', text: '', popToHUD: true };
};
const spend = (/** @type {any[]} */ collection, /** @type {number} */ templateIndex) => removeOne(collection, templateIndex, { group: 'UselessItems2' });
const ready = () => !!R.m?.collider;
const notNow = () => said(t('gadget.notNow', 'You cannot use that right now.'), false);

/** @param {number} templateIndex @param {(item: any, collection: any[]) => any} fn */
const use = (templateIndex, fn) => registerItemUseHandler(templateIndex, (item, collection) => (ready() ? fn(item, collection) : notNow()));

function registerUses() {
  for (const g of [GADGET.GliderCloak, GADGET.SilkwingGlider]) {
    use(g, () => said(t('gadget.glider.how', 'Keep the cloak in your pack and press Jump while falling to open it.'), false));
  }
  for (const [g, thunder] of [[GADGET.SpringBoots, false], [GADGET.ThunderBoots, true]]) {
    use(/** @type {number} */ (g), () => said(windSprings(!!thunder) ?? t('gadget.springs.wound', 'The springs are wound. Your next jump will launch you.')));
  }
  use(GADGET.ZiplineKit, (_item, collection) => {
    const no = fireZipline(R.m, lookDir());
    if (no) return said(no, false);
    spend(collection, GADGET.ZiplineKit);
    return said(t('gadget.zip.fired', 'The line holds. Jump onto it to ride.'));
  });
  use(GADGET.SlopeBoard, () => said(toggleRide(R.m, 'board')));
  use(GADGET.RollingBarrel, () => said(toggleRide(R.m, 'barrel')));
  for (const [g, kind] of [[GADGET.BlinkStone, 'blink'], [GADGET.GustBomb, 'gust'], [GADGET.DecoyDoll, 'decoy']]) {
    use(/** @type {number} */ (g), (_item, collection) => {
      if (kind === 'blink' && R.m.arena) return said(t('gadget.blink.arena', 'The arena\'s wards will not let the stone take you.'), false);
      launchThrow(/** @type {any} */ (kind), R.m.eye, lookDir());
      spend(collection, /** @type {number} */ (g));
      return said('');
    });
  }
  use(GADGET.HomingBlinkStone, () => {
    if (R.m.arena) return said(t('gadget.blink.arena', 'The arena\'s wards will not let the stone take you.'), false);
    const wait = Math.ceil(R.homingAt + BLINK.homingRechargeS - W.clock);
    if (wait > 0) return said(t('gadget.blink.homing', 'The stone is still finding its way back ({n} s).', { n: wait }), false);
    R.homingAt = W.clock;
    launchThrow('blink', R.m.eye, lookDir());
    return said('');
  });
  use(GADGET.ShrinkPotion, (_item, collection) => {
    spend(collection, GADGET.ShrinkPotion);
    drinkShrink();
    gadgetFx('blink', R.m.pos);
    return said(t('gadget.shrink.drink', 'The world grows huge around you.'));
  });
  use(GADGET.Fireworks, (_item, collection) => {
    spend(collection, GADGET.Fireworks);
    launchRocket(R.m.pos);
    return said('');
  });
}

/** What this player's pose says of the toys. @param {(p: number[]) => number[] | null} toWire */
export function gadgetPose(toWire) {
  const gz = /** @type {any} */ ({});
  const mode = gadgetMode();
  const s = (mode ? GZ_MODES[mode] : 0) | (shrunk() ? GZ_SHRUNK : 0);
  if (s) gz.s = s;
  const e = W.event;
  const ew = e.n && e.at ? toWire(e.at) : null;
  if (ew) gz.e = [e.n, e.kind, ew[0], ew[1], ew[2], e.c];
  const z = W.zips[W.zips.length - 1];
  const za = z ? toWire(z.a) : null, zb = z ? toWire(z.b) : null;
  if (za && zb) gz.z = [...za, ...zb];
  const d = W.decoy ? toWire(W.decoy.at) : null;
  if (d) gz.d = d;
  return Object.keys(gz).length ? { gz } : {};
}

/** Shows peers' toys: their ropes (rideable here), decoys, rockets, gusts, blinks, barrels and size. @param {{ toScene: (p: {x: number, y: number, z: number}) => number[] | null }} o */
export function createGadgetPeers({ toScene }) {
  const seen = new Map();
  let tick = 0;
  const scene = (/** @type {number[]} */ a, i = 0) => toScene({ x: a[i], y: a[i + 1], z: a[i + 2] });
  const drop = (/** @type {string} */ id) => {
    const p = seen.get(id);
    p?.barrel?.retire?.(); W.peerDecoys.get(id)?.flat?.retire?.();
    W.peerZips.delete(id); W.peerDecoys.delete(id); seen.delete(id);
  };
  return {
    update(/** @type {string} */ id, /** @type {any} */ pose, /** @type {number[] | null} */ feet) {
      const gz = pose?.gz ?? null;
      let p = seen.get(id);
      const first = !p;
      if (!p) { p = { n: gz?.e?.[0] ?? 0, s: 0, barrel: null, wake: 0 }; seen.set(id, p); }
      p.tick = tick;
      p.s = gz?.s ?? 0;
      const e = gz?.e;
      if (!first && e && e[0] !== p.n) {
        p.n = e[0];
        const at = scene(e, 2);
        if (at && e[1] === EVENT.rocket) launchRocket(at, e[5], false);
        else if (at && e[1] === EVENT.blink) gadgetFx('blink', at);
        else if (at && e[1] === EVENT.gust) gustAt(null, at, false);
      } else if (e) p.n = e[0];
      const za = gz?.z ? scene(gz.z, 0) : null, zb = gz?.z ? scene(gz.z, 3) : null;
      if (za && zb) {
        // Kept as one object, so a rider on it is not thrown off when the next pose lands.
        const z = W.peerZips.get(id) ?? { a: za, b: zb };
        z.a = za; z.b = zb; W.peerZips.set(id, z);
      } else W.peerZips.delete(id);
      const dAt = gz?.d ? scene(gz.d, 0) : null;
      if (dAt) {
        const d = W.peerDecoys.get(id) ?? { at: dAt, flat: gadgetFlat(211, 20, dAt, 1), hurt: new Map() };
        d.at = dAt; W.peerDecoys.set(id, d);
        const k = W.clock * 7;
        d.flat?.move?.([dAt[0], dAt[1] + Math.abs(Math.sin(k)) * 0.3, dAt[2]]);
      } else if (W.peerDecoys.has(id)) { W.peerDecoys.get(id)?.flat?.retire?.(); W.peerDecoys.delete(id); }
      const mode = p.s & 7;
      if (mode === GZ_MODES.barrel && feet) {
        p.barrel ??= gadgetFlat(205, 0, feet, 1.4);
        p.barrel?.move?.(feet);
      } else if (p.barrel) { p.barrel.retire?.(); p.barrel = null; }
      if (feet && (mode === GZ_MODES.glide || mode === GZ_MODES.board) && (p.wake = (p.wake + 1) % 6) === 0) gadgetFx(mode === GZ_MODES.glide ? 'glide' : 'dust', mode === GZ_MODES.glide ? [feet[0], feet[1] + 1.2, feet[2]] : feet);
    },
    /** A peer's drawn size: small while shrunk, gone into its barrel. @param {string} id */
    scaleOf(id) {
      const s = seen.get(id)?.s ?? 0;
      return (s & 7) === GZ_MODES.barrel ? 0.05 : s & GZ_SHRUNK ? SHRINK.scale : 1;
    },
    forget(/** @type {string} */ id) { drop(id); },
    frame() {
      for (const [id, p] of seen) if (p.tick < tick) drop(id);
      tick++;
    },
  };
}

let _installed = false;
export function installGadgets() {
  if (_installed) return;
  _installed = true;
  installGadgetLoot();
  registerUses();
  setStepOverride(step);
  setTargetLure(decoyLures);
  registerFootSpeedMod('shrink-potion', () => (shrunk() ? SHRINK.pace : 1));
  setDeathListener('gadgets', () => resetGadgetMotion(R.m));
}
/** The motor the toys last stepped, for probes. */
export const _gadgetMotorForTests = () => R.m;
