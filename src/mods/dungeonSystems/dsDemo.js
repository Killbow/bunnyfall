// @ts-check
// The Mechanist's Trial (DungeonDemoMod.cs, DungeonDemoLevel.cs, DungeonDemoWorkshop.cs): the mod's test place, built
// far from the dungeon's own blocks when the `Demo` setting is on. The chapel, the crypt, the hoist and the reliquary,
// then the Builder's Workshop, as the mod lays them out (same local coordinates, same record IDs). The Systems Yard is
// Bunnyfall's own wing for the pieces the mod's demo does not show: ladders, a barricade, a ballista, powder kegs,
// banners and flags, the props, paving, a turntable and a bell. Vanilla models the mod borrows are boxes here.

import { t } from '../../ui/textManager.js';
import { dsDamage } from './dsChecks.js';

export const DEMO_SESSION = 'dungeonsystems:demo-v1';
/** Where the trial stands, in the dungeon's frame: well away from any block. */
export const DEMO_ORIGIN = Object.freeze([-640, -60, 640]);

const TEX = { main: 'stone', alt: 'stoneAlt', wood: 'oak', mosaic: 'mosaic', floor: 'floor', metal: 'metal', rust: 'rust' };
const WX = 40;    // the workshop's centre line
const YX = -40;   // the yard's centre line

/**
 * @param {any} systems @param {any} env
 * @param {{ exit: () => void, warp: (feet: number[], yaw: number) => void }} host
 */
export function buildDemo(systems, env, host) {
  const S = systems.open(DEMO_SESSION);
  const root = S.node("The Mechanist's Trial").at(...DEMO_ORIGIN);
  const shell = S.node('shell', root);           // every still, solid block: one mesh, one collision bucket
  const trim = S.node('trim', root);             // still and not solid (inlays, grates)
  const P = (x, y, z) => root.point([x, y, z]);
  const block = (_name, x, y, z, w, h, d, tex = 'main') => { shell.box([x, y, z], [w, h, d], TEX[tex] ?? tex); };
  const W = (name, x, y, z, w, h, d, tex = 'main') => block(name, WX + x, y, z, w, h, d, tex);
  const Y = (name, x, y, z, w, h, d, tex = 'main') => block(name, YX + x, y, z, w, h, d, tex);
  /** A box node of its own (a target, a mover's leaf). */
  const part = (name, c, size, tex = 'main', parent = root, opts = {}) => S.node(name, parent).at(...c).box([0, 0, 0], size, TEX[tex] ?? tex, opts);
  const say = (text, secs = 4) => env.say(text, secs);
  const reward = (gold, text) => { env.gold(gold); say(text, 7); };
  const warp = (x, y, z, yaw = 0) => host.warp(P(x, y, z), yaw);
  const plaque = (title, text, at, yaw = 0) => S.addPlaque(root, title, text, at, yaw);
  const handle = (name, at, parent = root, yaw = 0) => {
    const holder = S.node(name, parent).at(...at).turn(0, yaw, 0);
    holder.box([0, 0, 0], [0.5, 0.7, 0.12], 'metal', { solid: false });
    return S.node(`${name} knob`, holder).at(0, 0, -0.18).box([0, 0, 0], [0.25, 0.48, 0.25], 'rust');
  };
  const portal = (name, at, size) => part(name, at, size, 'portal');
  const doorwayOccupied = (z) => S.bodyInBox({ min: P(-2.3, -0.1, z - 0.7), max: P(2.3, 3.5, z + 0.7) });
  const light = (x, y, z, color, range = 8) => S.addLight(root, [x, y, z], color, range * 1.4);
  const WARM = [1, 0.8, 0.55], BLUE = [0.45, 0.65, 1], EMBER = [1, 0.55, 0.2];
  const lamps = [];
  const lamp = (at, pick) => { const n = part('lamp', at, [0.18, 0.18, 0.18], 'lampAmber', root, { solid: false }); lamps.push({ n, pick, now: 'lampAmber' }); return n; };

  // ── the chapel ─────────────────────────────────────────────────────────────────────────────────────────────────
  block('Chapel paving', 0, -0.25, 9, 12, 0.5, 18, 'floor');
  trim.box([0, 0.008, 10], [2.8, 0.01, 15], 'mosaic');
  block('West wall', -6.25, 4, 9, 0.5, 8, 18.5);
  block('South wall', 0, 4, -0.25, 12.5, 8, 0.5);
  block('East wall south', 6.25, 4, 4.4, 0.5, 8, 8.8);
  block('East wall north', 6.25, 4, 14.6, 0.5, 8, 6.8);
  block('Window lintel', 6.25, 5.4, 10, 0.5, 5.2, 2.4);
  block('Chapel ceiling', 0, 8.2, 9, 12.5, 0.4, 18.5, 'alt');
  for (const z of [4, 9, 14]) {
    block('Roof tie beam', 0, 6.8, z, 12, 0.45, 0.5, 'wood');
    for (const x of [-5.6, 5.6]) block('Stone pier', x, 3, z, 0.7, 6, 0.8, 'alt');
    light(0, 3.5, z, WARM, 10);
  }
  for (const z of [6, 9, 12]) for (const x of [-3.3, 3.3]) {
    block('Oak pew seat', x, 0.45, z, 2.7, 0.22, 0.65, 'wood');
    block('Oak pew back', x, 0.85, z - 0.35, 2.7, 0.9, 0.16, 'wood');
    for (const dx of [-1, 1]) block('Pew foot', x + dx, 0.2, z, 0.18, 0.4, 0.5, 'wood');
  }
  // The altar (vanilla model 51110 in the mod).
  block('Altar', 0, 0.6, 15.8, 2.6, 1.2, 1.1, 'alt'); block('Altar top', 0, 1.3, 15.8, 2.8, 0.2, 1.3, 'main');
  const exitDoor = (z, rid) => { const d = portal('Return to the outside world', [0, 1.4, z], [2.4, 2.8, 0.2]); S.addTrigger(d, rid, { action: host.exit, name: t('dsdemo.exit', 'Return to the dungeon') }); light(0, 2, z < 5 ? z + 1 : z - 1, [0.25, 0.6, 1], 5); };
  exitDoor(0.3, 'entry-return');
  plaque(t('dsdemo.chapel.t', 'THE CLOCKWORK CHAPEL'), t('dsdemo.chapel', "The last keeper's note:\n\nThe bell opens the crypt. Pull its brass handle, or hit it with a blade or an arrow. Let the bell finish its count.") + '\n\n' + t('dsdemo.chapel.2', 'Below, the ash vents guard the hoist. Keep to the sides until you can close them. Ride the hoist to the reliquary, and give its door time to rise.') + '\n\n' + t('dsdemo.chapel.3', 'Blue doors return you to the place you entered. Nothing here requires a spell or a key.'), [-5.85, 1.6, 2.7], 270);

  // The vestry window (DungeonWindow) and the keeper's offering behind it.
  const vestry = S.addWindow('vestry-window', root, 1);
  vestry.root.at(6.25, 0, 10).turn(0, 90, 0);
  block('Vestry floor', 8.5, -0.25, 10, 5, 0.5, 6, 'floor');
  block('Vestry east wall', 11.25, 2, 10, 0.5, 4, 6.5);
  for (const z of [6.75, 13.25]) block('Vestry side wall', 8.75, 2, z, 5.5, 4, 0.5);
  block('Vestry ceiling', 8.75, 4.2, 10, 5.5, 0.4, 6.5, 'wood');
  block('Coffer', 9.5, 0.5, 10, 1.2, 1, 1.5, 'wood');
  light(9, 2.7, 10, BLUE, 6);
  const offering = part("Keeper's hidden offering", [9.5, 1.08, 10], [1.6, 0.16, 1.3], 'metal');
  S.addTrigger(offering, 'vestry-offering', { once: true, action: () => reward(40, t('dsdemo.offering', 'The keeper left forty gold pieces for a curious visitor.')) });
  plaque(t('dsdemo.window.t', "THE KEEPER'S WINDOW"), t('dsdemo.window', "The keeper's offering lies beyond the glass. Strike the pane, then step or jump through the frame. The frame itself is solid."), [5.85, 3.45, 10], 90);

  // The paired crypt gate shares one saved scalar; the bell opens it for good after three beats.
  for (const x of [-4, 4]) block('Crypt gate side wall', x, 4, 18.25, 4, 8, 0.5);
  block('Crypt gate lintel', 0, 5.75, 18.25, 4, 4.5, 0.5);
  const left = part('Bell gate left', [-1, 1.75, 18], [2, 3.5, 0.3], 'wood');
  const right = part('Bell gate right', [1, 1.75, 18], [2, 3.5, 0.3], 'wood');
  const chapelGate = S.addMover('dungeon_systems_demo-gate', { start: 0, end: 2.05, speed: 0.8, apply: (v) => { left.at(-1 - v, 1.75, 18); right.at(1 + v, 1.75, 18); }, blocked: () => doorwayOccupied(18) });
  const bell = S.addBell(root, [-2.7, 3.6, 17.5], 0.6);
  const bellDelay = S.addDelay('bell-delay', 3, () => chapelGate.openPermanently());
  const bellLever = S.addAttackTrigger(handle('Bell handle', [-2.7, 1.5, 17.8]), 'bell-lever', {
    once: true, name: t('dsdemo.bellHandle', 'Bell handle'),
    action: () => { bellDelay.startCountdown(); bell.ring(); say(t('dsdemo.bellCount', 'The bell mechanism counts three beats...')); },
  });
  lamp([-2.7, 2.1, 17.7], () => (bellLever.used ? 'lampGreen' : 'lampAmber'));
  plaque(t('dsdemo.bell.t', 'RING THE BELL'), t('dsdemo.bell', 'Use or strike the brass handle. After three seconds, both crypt doors slide into their wall pockets. This gate stays open.'), [-3.8, 2.9, 17.8]);

  // ── the crypt ──────────────────────────────────────────────────────────────────────────────────────────────────
  block('Crypt stair threshold', 0, -0.15, 18.125, 4, 0.3, 0.25, 'floor');
  for (let i = 0; i < 20; i++) block('Crypt stair', 0, -0.2 * (i + 1) - 0.15, 18.5 + i * 0.5, 4, 0.3, 0.5, 'floor');
  for (const x of [-2.25, 2.25]) block('Stair passage wall', x, 1, 23.5, 0.5, 10, 10.5);
  for (let i = 0; i < 5; i++) block('Stepped passage vault', 0, 4.2 - i * 0.8, 19.25 + i * 2, 4, 0.4, 2, 'alt');
  light(0, 1.8, 23, [1, 0.6, 0.25], 8);
  block('Crypt floor', 0, -4.25, 33, 12, 0.5, 10, 'floor');
  for (const x of [-6.25, 6.25]) block('Crypt side wall', x, -0.8, 33, 0.5, 6.4, 10.5, 'alt');
  for (const x of [-4, 4]) {
    block('Crypt entrance wall', x, -0.8, 28, 4, 6.4, 0.5, 'alt');
    block('Crypt hoist wall', x, -0.8, 38.25, 4, 6.4, 0.5, 'alt');
    for (const z of [31, 36]) { block('Sarcophagus', x, -3.45, z, 1.5, 1.1, 2.2, 'alt'); block('Sarcophagus lid', x, -2.85, z, 1.7, 0.15, 2.3, 'main'); }
    light(x, -1.2, 33, EMBER, 7);
  }
  block('Crypt ceiling', 0, 2.6, 33, 12.5, 0.4, 10.5, 'alt');
  const ventsSealed = S.addTrigger(null, 'vents-sealed', { once: true, action: () => say(t('dsdemo.ventsQuiet', 'The ash vents fall silent.'), 3) });
  const grates = [0, 1, 2].map((i) => part('Hot ash grate', [0, -3.99, 33 + i], [3, 0.02, 0.8], 'ash', root, { solid: false }));
  const ventGlow = [0, 1, 2].map((i) => light(0, -3.3, 33 + i, [1, 0.25, 0.07], 3));
  const inVents = () => {
    if (ventsSealed.used) return false;
    const p = root.toLocal(env.player().feet);
    return Math.abs(p[0]) < 1.5 && p[2] > 32.5 && p[2] < 35.5 && p[1] > -4.1 && p[1] < -1;
  };
  S.addHazard(1, inVents, () => env.hurtPlayer(dsDamage('vent', env.level(), env.rng)));
  plaque(t('dsdemo.vents.t', 'ASH BELOW - KEEP TO THE SIDES'), t('dsdemo.vents', 'The orange grates burn anyone standing on them, once a second. The lower brass hoist control seals the vents for good. A safe path runs along either side.'), [-5.85, -2.3, 33], 270);

  // ── the hoist ──────────────────────────────────────────────────────────────────────────────────────────────────
  for (const x of [-2.25, 2.25]) block('Hoist shaft wall', x, 0.5, 40, 0.5, 10, 4, 'alt');
  block('Hoist pit floor', 0, -4.65, 40, 4, 0.3, 4, 'floor');
  block('Hoist lower north stop', 0, -2.3, 42.25, 4, 4.1, 0.5, 'alt');
  block('Hoist upper south guard', 0, 1.5, 37.8, 4, 3, 0.3, 'wood');
  block('Hoist shaft ceiling', 0, 5.7, 40, 4.5, 0.4, 4.5, 'wood');
  const lift = S.node('Oak hoist', root);
  S.node('Hoist deck', lift).box([0, -4.2, 40], [3.8, 0.4, 3.8], 'oak').box([-1.7, -3.6, 40], [0.15, 0.8, 3.6], 'oak').box([1.7, -3.6, 40], [0.15, 0.8, 3.6], 'oak');
  const hoist = S.addPlatform('crypt-hoist', lift, [0, 4, 0], 1);
  S.addAttackTrigger(handle('Hoist travelling control', [-1.45, -2.6, 40.4], lift), 'hoist-button', { action: () => hoist.toggle(), name: t('dsdemo.hoistControl', 'Hoist control') });
  S.addAttackTrigger(handle('Lower hoist control', [-1.5, -2.6, 37.7]), 'lower-call', { action: () => { ventsSealed.tryActivate(); hoist.moveTo(0, 1); }, name: t('dsdemo.hoistCall', 'Hoist call') });
  S.addAttackTrigger(handle('Upper hoist control', [-1.5, 1.4, 42.3]), 'upper-call', { action: () => hoist.moveTo(4, 1), name: t('dsdemo.hoistCall', 'Hoist call') });
  plaque(t('dsdemo.hoist.t', 'HOIST - CONTROL ON BOARD'), t('dsdemo.hoist', 'Use the lower brass control to seal the vents and call the hoist down. Step onto its oak deck. Use or strike the travelling control to ride up. Use it again to descend. Both landings have call controls.'), [-4, -2.3, 37.8]);

  // ── the reliquary ──────────────────────────────────────────────────────────────────────────────────────────────
  for (const z of [47, 57]) {
    block('Reliquary paving', 0, -0.25, z, 12, 0.5, 10, 'floor');
    block('Reliquary ceiling', 0, 5.2, z, 12.5, 0.4, 10, 'wood');
    for (const x of [-6.25, 6.25]) block('Reliquary wall', x, 2.5, z, 0.5, 5, 10.5);
    light(-3, 3, z, [1, 0.7, 0.4], 9); light(3, 3, z, BLUE, 9);
  }
  for (const x of [-4, 4]) { block('Upper landing south wall', x, 2.5, 42, 4, 5, 0.5); block('Reliquary gate wall', x, 2.5, 52, 4, 5, 0.5); }
  block('Reliquary door pocket', 0, 4.3, 52, 4, 1.4, 0.5);
  block('Reliquary north wall', 0, 2.5, 62.25, 12.5, 5, 0.5);
  const gate = part('Timed reliquary door', [0, 1.75, 52], [4, 3.5, 0.3], 'metal');
  const vaultGate = S.addMover('reliquary-door', { start: 0, end: 3.6, speed: 1.8, hold: 8, autoReturn: true, apply: (v) => gate.at(0, 1.75 + v, 52), blocked: () => doorwayOccupied(52) });
  const cooldown = S.addDelay('reliquary-cooldown', 2, () => {});
  const release = () => { vaultGate.open(); cooldown.startCountdown(); env.play('gears', P(0, 2, 52)); say(t('dsdemo.reliquaryOpen', 'The reliquary opens for eight seconds. Its doorway is safe to stand in.'), 5); };
  S.addAttackTrigger(handle('Reliquary outer handle', [-2.7, 1.5, 51.6]), 'reliquary-outer', { action: release, condition: () => !cooldown.state.running, name: t('dsdemo.reliquaryHandle', 'Reliquary handle') });
  S.addAttackTrigger(handle('Reliquary inner handle', [-2.7, 1.5, 52.5], root, 180), 'reliquary-inner', { action: release, condition: () => !cooldown.state.running, name: t('dsdemo.reliquaryHandle', 'Reliquary handle') });
  lamp([-2.7, 2.1, 51.6], () => (cooldown.state.running ? 'lampRed' : 'lampGreen'));
  plaque(t('dsdemo.seal.t', 'THE EIGHT-SECOND SEAL'), t('dsdemo.seal', 'Use or strike the brass handle. The door rises, waits eight seconds, then closes. After each opening the handle rests for two seconds, so repeated strikes do not restart it at once. The inside handle opens it too, and the door will not close on anyone standing in the doorway.'), [-5.85, 1.6, 47], 270);
  for (const x of [-4, 4]) { block('Guardian plinth', x, 0.25, 58, 1.6, 0.5, 1.6, 'alt'); block('Guardian', x, 1.9, 58, 0.9, 2.8, 0.7, 'alt'); block('Guardian head', x, 3.5, 58, 0.55, 0.5, 0.55, 'main'); }
  block('Reliquary altar', 0, 0.65, 58, 2.8, 1.3, 1.1, 'alt'); block('Reliquary altar top', 0, 1.4, 58, 3, 0.2, 1.3, 'main');
  const chest = part('Reliquary reward', [0, 1.75, 58], [1.1, 0.5, 0.7], 'crate');
  S.addTrigger(chest, 'reliquary-reward', { once: true, action: () => reward(150, t('dsdemo.reliquaryReward', "The reliquary yields 150 gold pieces. The keeper's work is complete. The blue door beyond returns you home.")) });
  S.addProp(root, 'treasurePile', [3.2, 0, 60.5], 200, { seed: 7, solid: false });
  exitDoor(61.9, 'vault-return');
  plaque(t('dsdemo.legacy.t', "THE KEEPER'S LEGACY"), t('dsdemo.legacy', "You followed the old machinery: the counted bell, the paired gate, the ash vents, the hoist and the timed seal. Claim the altar's offering. The blue door behind it takes you home.\n\nThe keeper's window holds one more secret."), [0, 3.5, 61.8]);

  // ── the Builder's Workshop ─────────────────────────────────────────────────────────────────────────────────────
  const workshopDoor = part("Builder's Workshop door", [-3.8, 1.3, 0.3], [1.6, 2.6, 0.2], 'oak');
  S.addTrigger(workshopDoor, 'workshop-door', { action: () => warp(WX, 0, 3, 0), name: t('dsdemo.workshopDoor', "The Builder's Workshop") });
  plaque(t('dsdemo.workshop.t', "THE BUILDER'S WORKSHOP"), t('dsdemo.workshop', "The wooden door leads to the Builder's Workshop and its newer machines. Inside are glass, teeth doors, rune locks, wardens, darts, a rotten bridge, a trembling hall and a fountain."), [-3.8, 3.3, 0.25], 180);
  const sideWall = (x, ...gaps) => {
    let from = -0.25;
    for (const [g0, g1] of gaps) {
      W('Workshop side wall', x, 0.25, (from + g0) / 2, 0.5, 9.5, g0 - from);
      W('Workshop side lintel', x, 3.9, (g0 + g1) / 2, 0.5, 2.2, g1 - g0);
      W('Workshop side footing', x, -2.25, (g0 + g1) / 2, 0.5, 4.5, g1 - g0);
      from = g1;
    }
    W('Workshop side wall', x, 0.25, (from + 72.25) / 2, 0.5, 9.5, 72.25 - from);
  };
  sideWall(-6.25, [23, 25]); sideWall(6.25, [25.5, 28.5]);
  W('Workshop south wall', 0, 2.5, -0.25, 12.5, 5, 0.5); W('Workshop north wall', 0, 2.5, 72.25, 12.5, 5, 0.5);
  W('Workshop floor south', 0, -0.25, 22, 12, 0.5, 44, 'floor'); W('Workshop floor north', 0, -0.25, 63, 12, 0.5, 18, 'floor');
  W('Workshop pit floor', 0, -4.25, 49, 12, 0.5, 10, 'floor');
  for (const z of [43.75, 54.25]) W('Workshop pit end wall', 0, -2.5, z, 12, 4, 0.5);
  W('Workshop ceiling', 0, 5.2, 36, 12.5, 0.4, 72.5, 'wood');
  for (let z = 4; z < 72; z += 8) light(WX, 3.8, z, WARM, 11);
  const back = part('Back to the chapel', [WX, 1.4, 0.3], [2.4, 2.8, 0.2], 'oak');
  S.addTrigger(back, 'workshop-back', { action: () => warp(-3.8, 0, 2, 0), name: t('dsdemo.toChapel', 'Back to the chapel') });
  plaque(t('dsdemo.back.t', 'BACK TO THE CHAPEL'), t('dsdemo.back', 'Use the door behind you to return to the chapel. Every machine here remembers its state when you save.'), [WX - 5.85, 1.6, 3], 270);

  // 1. Breakable glass.
  W('Glass wall west', -3.6, 2.5, 8, 4.8, 5, 0.5); W('Glass wall east', 3.6, 2.5, 8, 4.8, 5, 0.5); W('Glass lintel', 0, 3.9, 8, 2.4, 2.2, 0.5);
  S.addWindow('workshop-window', root, 1).root.at(WX, 0, 8);
  plaque(t('dsdemo.glass.t', 'STRIKE THE GLASS'), t('dsdemo.glass', 'A pane of glass seals the workshop. Strike it with a weapon, an arrow or a spell to shatter it, then step through the frame.'), [WX - 3.6, 2.2, 7.65]);

  // 2. A pressure plate frees a locked lever; the lever opens the teeth door.
  W('Teeth wall west', -3.875, 2.5, 18, 4.25, 5, 0.5); W('Teeth wall east', 3.875, 2.5, 18, 4.25, 5, 0.5); W('Teeth lintel', 0, 4.5, 18, 3.5, 1, 0.5);
  const upper = S.node('upper jaw', root).at(WX, 3, 18).box([0, 0.2, 0], [3.5, 1.6, 0.3], 'metal');
  const lower = S.node('lower jaw', root).at(WX, 1, 18).box([0, -0.2, 0], [3.5, 1.6, 0.3], 'metal');
  for (let i = 0; i < 4; i++) { upper.box([-1.3 + 0.86 * i, -0.85, 0], [0.4, 0.5, 0.3], 'rust'); lower.box([-0.87 + 0.86 * i, 0.85, 0], [0.4, 0.5, 0.3], 'rust'); }
  const teeth = S.addSplitDoor('workshop-teeth', [upper, lower], [[0, 2.2, 0], [0, -2.2, 0]], 1.5, 5);
  const teethLever = S.addLockedTrigger(handle('Teeth door lever', [WX - 3, 1.5, 17.7]), 'workshop-teeth-lever', {
    action: () => { teeth.open(); env.play('gears', P(WX, 2, 18)); }, name: t('dsdemo.teethLever', 'Teeth door lever'),
    refusedMessage: t('dsdemo.teethLocked', 'The lever will not move. Something in this room must free it.'),
  });
  S.addTouchplate(part('Pressure plate', [WX, 0.05, 13], [2, 0.1, 2], 'metal'), 'workshop-unlock-plate', { once: true, action: () => { teethLever.unlock(); env.play('chain-drop', P(WX, 1, 13)); say(t('dsdemo.plateClick', 'Something clicks inside the wall. The lever is free.')); } });
  plaque(t('dsdemo.teeth.t', 'THE TEETH DOOR'), t('dsdemo.teeth', 'A locked lever opens these jaws. Step onto the iron pressure plate to free it, then use or strike the lever. The jaws stay open five seconds and will not close on anyone standing in them.'), [WX - 3.6, 3.2, 17.7]);

  // 3. The rune lock (east wall) and the three wardens (west).
  const colours = ['red', 'green', 'blue', 'yellow'];
  const dials = [0, 1, 2].map((i) => part(`Rune dial ${i + 1}`, [WX + 5.8, 1.5, 20.5 + 1.2 * i], [0.25, 0.6, 0.6], 'metal'));
  const north = part('Vault door north', [WX + 6.25, 1.4, 27.75], [0.3, 2.8, 1.5], 'oak');
  const south = part('Vault door south', [WX + 6.25, 1.4, 26.25], [0.3, 2.8, 1.5], 'oak');
  const vaultDoor = S.addSplitDoor('workshop-vault', [north, south], [[0, 0, 1.45], [0, 0, -1.45]], 1, 0, false);
  W('Vault floor', 7.75, -0.25, 27, 3, 0.5, 3, 'floor'); W('Vault back', 9.5, 2.5, 27, 0.5, 5, 4);
  for (const z of [25.25, 28.75]) W('Vault side', 7.75, 2.5, z, 3, 5, 0.5);
  W('Vault cap', 7.75, 5.2, 27, 3.5, 0.4, 4);
  light(WX + 8, 2.5, 27, [1, 0.8, 0.3], 4);
  S.addSecret(part('Vault mosaic', [WX + 8, 0.03, 27], [2, 0.06, 2], 'mosaic'), 'workshop-secret-vault', t('dungeonsystems.secret', 'You found a secret place! ({0} of {1})'));
  S.addTrigger(part('Vault purse', [WX + 8.6, 0.3, 27], [0.5, 0.5, 0.5], 'burlap'), 'workshop-vault-gold', { once: true, action: () => reward(30, t('dsdemo.purse', 'Thirty gold pieces lie in the rune vault.')) });
  S.addCombination('workshop-rune-lock', dials, 4, [3, 0, 2],
    () => { vaultDoor.openPermanently(); env.play('gears', P(WX + 6, 1.5, 27)); say(t('dsdemo.runeOpen', 'The rune lock turns. The vault doors slide apart.')); },
    (dial, position) => dials[dial].setTex(colours[position]));
  plaque(t('dsdemo.rune.t', 'THE RUNE LOCK'), t('dsdemo.rune', 'Use each dial to change its colour: red, green, blue, gold. The builder scratched the order beside it: GOLD - RED - BLUE, from the near dial to the far one.'), [WX + 5.85, 3.2, 21.7], 90);

  const wardens = [0, 1, 2].map((i) => {
    W('Warden plinth', -3.5, 0.15, 21 + 3 * i, 1.2, 0.3, 1.2, 'alt');
    const w = S.node(`Warden ${i + 1}`, root).at(WX - 3.5, 1.3, 21 + 3 * i).box([0, 0, 0], [0.7, 2, 0.7], 'stoneAlt');
    w.box([0, 0.6, 0.42], [0.6, 0.16, 0.49], 'metal', { solid: false });
    return w;
  });
  const slab = part('Niche slab', [WX - 6.25, 1.4, 24], [0.6, 2.8, 2], 'main');
  const niche = S.addMover('workshop-niche', { start: 0, end: 3, speed: 1, apply: (v) => slab.at(WX - 6.25, 1.4 - v, 24) });
  W('Niche floor', -7.5, -0.25, 24, 2.5, 0.5, 2, 'floor'); W('Niche back', -8.75, 2, 24, 0.5, 4, 2.5);
  for (const z of [22.75, 25.25]) W('Niche side', -7.5, 2, z, 2.5, 4, 0.5);
  W('Niche cap', -7.5, 4.2, 24, 2.5, 0.4, 3);
  light(WX - 7.6, 2.5, 24, BLUE, 4);
  S.addSecret(part('Niche mosaic', [WX - 7.6, 0.03, 24], [1.6, 0.06, 1.6], 'mosaic'), 'workshop-secret-niche', t('dungeonsystems.secret', 'You found a secret place! ({0} of {1})'));
  S.addStatuePuzzle('workshop-wardens', wardens, 4, [3, 3, 3], () => { niche.openPermanently(); say(t('dsdemo.wardensOpen', 'All three wardens face the wall. A stone slab sinks away.')); }, [0, 1, 2]);
  plaque(t('dsdemo.wardens.t', 'THE THREE WARDENS'), t('dsdemo.wardens', 'Use a warden to turn it a quarter. When all three wardens face the west wall, the wall opens.'), [WX - 5.85, 3.2, 20], 270);

  // 4. The dart gallery.
  W('Gallery wall west', -3.75, 2.5, 30, 4.5, 5, 0.5); W('Gallery wall east', 3.75, 2.5, 30, 4.5, 5, 0.5);
  const darts = [0, 1].map((i) => {
    const z = 34 + 4 * i;
    W('Dart nozzle', 5.85, 1.4, z, 0.3, 0.3, 0.3, 'rust');
    return S.addTurret(S.node('Dart turret', root).at(WX + 5.5, 1.4, z).turn(0, 270, 0), { damage: 'dart', speed: 18, range: 20 });
  });
  S.addTouchplate(part('Tripwire strip', [WX, 0.03, 36], [12, 0.06, 1.2], 'rust'), 'workshop-tripwire', { action: () => { for (const d of darts) d.fireAtPlayer(); env.play('arrow', P(WX + 5.5, 1.4, 36)); } });
  plaque(t('dsdemo.darts.t', 'DART GALLERY'), t('dsdemo.darts', 'The rusty strip across the floor beyond is a tripwire. Each time you step on it, darts fly from the east wall. Jump over it, or take the hits and heal at the fountain at the far end.'), [WX - 3.75, 2.4, 29.7]);

  // 5. The rotten bridge.
  const bridge = S.node('Rotten bridge', root).at(WX, 0, 49);
  for (let i = 0; i < 4; i++) bridge.box([0, -0.15, -3.75 + 2.5 * i], [2.5, 0.3, 2.4], 'rottenWood');
  S.addCollapsingFloor('workshop-bridge', bridge, 1.2).on('collapse', () => { env.play('earth-crumble', P(WX, 0, 49)); say(t('dsdemo.bridgeGoes', 'The bridge gives way!'), 3); });
  for (let i = 0; i < 10; i++) { const start = 45 + 0.85 * i, top = -4 + 0.4 * (i + 1); W('Pit stair', 4.75, (top - 4) / 2, (start + 54) / 2, 2.5, top + 4, 54 - start, 'floor'); }
  light(WX - 2, -2, 49, BLUE, 8);
  S.addSecret(part('Pit mosaic', [WX - 3.5, -3.97, 46], [2, 0.06, 2], 'mosaic'), 'workshop-secret-pit', t('dungeonsystems.secret', 'You found a secret place! ({0} of {1})'));
  plaque(t('dsdemo.bridge.t', 'THE ROTTEN BRIDGE'), t('dsdemo.bridge', 'Once you step on the planks, they hold for only a moment. Cross quickly. If you fall, the stair on the east side climbs out, and the bottom of the pit hides something.'), [WX - 5.85, 2, 42.5], 270);

  // 6. The trembling hall and the fountain.
  const quake = S.addQuake(S.node('Workshop quake', root).at(WX, 4.4, 64), { area: [10, 0.6, 12], damage: 'debris', rate: 5 });
  S.addTouchplate(part('Cracked threshold', [WX, 0.03, 57], [12, 0.06, 1.5], 'alt'), 'workshop-quake-plate', {
    action: () => { if (quake.active) return; quake.begin(5, 2.5); env.play('stones-fall', P(WX, 3, 62)); say(t('dsdemo.quake', 'The hall shakes! Stones fall from the ceiling.')); },
  });
  const basin = part('Fountain basin', [WX - 4, 0.5, 68], [1.6, 1, 1.6], 'alt');
  const water = part('Fountain water', [WX - 4, 1.02, 68], [1.3, 0.04, 1.3], 'water', root, { solid: false });
  const fountain = S.addFountain(basin, 'workshop-fountain', 5, 15, { drink: t('dungeonsystems.drink', 'You drink from the fountain and feel refreshed.'), full: t('dungeonsystems.full', 'You are not thirsty.'), dry: t('dungeonsystems.dry', 'The fountain is dry.') });
  fountain.on('dried', () => water.setActive(false));
  water.setActive(fountain.remaining > 0);
  light(WX - 4, 2, 68, [0.4, 0.6, 1], 5);
  plaque(t('dsdemo.hall.t', 'TREMBLING HALL'), t('dsdemo.hall', 'Step over the cracked threshold and the hall shakes, dropping stones that hurt. The fountain in the corner heals fifteen health per drink, five drinks in all.'), [WX - 5.85, 2.4, 60], 270);
  const end = portal('Workshop return', [WX + 2, 1.4, 71.9], [2.4, 2.8, 0.2]);
  S.addTrigger(end, 'workshop-return', { action: () => warp(-3.8, 0, 2, 0), name: t('dsdemo.toChapel', 'Back to the chapel') });
  plaque(t('dsdemo.end.t', 'END OF THE WORKSHOP'), t('dsdemo.end', 'The blue door returns you to the chapel. The workshop hides three secrets.'), [WX + 2, 3.4, 71.85]);

  buildYard(S, env, { root, Y, part, plaque, handle, warp, say, P, light });

  // Indicator lamps and the vents' glow follow their machines.
  let grateNow = 'ash';
  S.tickers.push(() => {
    for (const l of lamps) { const want = l.pick(); if (want !== l.now) { l.n.setTex(want); l.now = want; } }
    const g = ventsSealed.used ? 'ashCold' : 'ash';
    if (g !== grateNow) { for (const n of grates) n.setTex(g); for (const l of ventGlow) l.set([0.3, 0.3, 0.3], 0.1); grateNow = g; }
  });

  return {
    session: S, root,
    /** Feet and yaw (degrees) the trial starts at: in the chapel, facing the altar. */
    spawn: { feet: P(0, 0.05, 3), yaw: 0 },
  };
}

// ── the Systems Yard (Bunnyfall's wing) ──────────────────────────────────────────────────────────────────────────

function buildYard(S, env, { root, Y, part, plaque, handle, warp, say, P, light }) {
  for (let z = 3; z < 44; z += 7) light(YX, 5.5, z, [1, 0.8, 0.55], 16);
  const door = part('Systems Yard door', [3.8, 1.3, 0.3], [1.6, 2.6, 0.2], 'oak');
  S.addTrigger(door, 'yard-door', { action: () => warp(YX, 0, 3, 0), name: t('dsdemo.yardDoor', 'The Systems Yard') });
  plaque(t('dsdemo.yard.t', 'THE SYSTEMS YARD'), t('dsdemo.yard', 'The other wooden door leads to the Systems Yard: banners, a barricade, ladders, a ballista, powder kegs, a turntable and a bell.'), [3.8, 3.3, 0.25], 180);

  // Shell: a hall 14 m wide, 44 m long, 9 m high, with a gallery on the east side at 4 m.
  Y('Yard west wall', -7.25, 4.5, 22, 0.5, 9, 44.5); Y('Yard east wall', 7.25, 4.5, 22, 0.5, 9, 44.5);
  Y('Yard south wall', 0, 4.5, -0.25, 15, 9, 0.5); Y('Yard north wall', 0, 4.5, 44.25, 15, 9, 0.5);
  Y('Yard ceiling', 0, 9.2, 22, 15, 0.4, 44.5, 'wood');
  // The floor is paving (DungeonPaving) with the turntable's pit cut out.
  S.addPaving(root, [{ x0: YX - 7, z0: 0, x1: YX + 7, z1: 44 }], [{ x0: YX - 4, z0: 25, x1: YX + 4, z1: 31 }], 0, 0.5, { tex: 'floor', tile: [2, 2] });
  Y('Turntable pit floor', 0, -1.25, 28, 8, 0.5, 6, 'floor');
  const back = part('Yard back to the chapel', [YX, 1.4, 0.3], [2.4, 2.8, 0.2], 'oak');
  S.addTrigger(back, 'yard-back', { action: () => warp(3.8, 0, 2, 0), name: t('dsdemo.toChapel', 'Back to the chapel') });

  // Banners on the walls, flags on poles.
  S.addHanging(root, 'region_daggerfall_banner', [YX - 6.95, 7.5, 6], 270, 1.6);
  S.addHanging(root, 'fighters_guild_banner', [YX + 6.95, 7.5, 6], 90, 1.6);
  S.addHanging(root, 'mages_banner', [YX - 6.95, 7.5, 14], 270, 1.6);
  for (const [x, art] of /** @type {Array<[number, string]>} */ ([[-4.5, 'region_daggerfall_flag'], [4.5, 'wayrest_flag']])) {
    Y('Flag pole', x, 2.5, 4, 0.12, 5, 0.12, 'wood');
    S.addFlag(root, art, [YX + x, 4.9, 4], 1.6);
  }
  S.addProp(root, 'weaponRack', [YX - 6.2, 0, 9], 90);
  S.addProp(root, 'supplyPile', [YX + 5.6, 0, 9.5], 270);
  plaque(t('dsdemo.colours.t', 'BANNERS AND FLAGS'), t('dsdemo.colours', "The banners and flags are the mod's own art. The flags wave unless the Animate banners setting is off."), [YX - 3.6, 2.2, 0.25], 180);

  // A barricade: nailed planks across a doorway.
  Y('Barricade wall west', -4.25, 4.5, 11, 6, 9, 0.5); Y('Barricade wall east', 4.25, 4.5, 11, 6, 9, 0.5); Y('Barricade lintel', 0, 6, 11, 2.5, 6, 0.5);
  const planks = S.node('Planks', root).at(YX, 0, 11);
  for (const [y, tilt] of [[0.5, 4], [1.1, -6], [1.75, 3], [2.4, -4]]) {
    const p = S.node('plank', planks).at(0, y, -0.1).turn(0, 0, tilt);
    p.box([0, 0, 0], [2.7, 0.28, 0.08], 'oak');
  }
  planks.solidBox([0, 1.5, -0.1], [2.5, 3, 0.12]);
  S.addBarricade(planks, 'yard-barricade', { hits: 3, lockDifficulty: 8, description: t('dungeonsystems.planks', 'Planks are nailed across it.') });
  plaque(t('dsdemo.barricade.t', 'THE BARRICADE'), t('dsdemo.barricade', 'Nailed planks bar the doorway. Break them with three blows or a Destruction spell. Pull them off with Strength (Use in Grab mode), or draw the nails with Lockpicking (Use in Steal mode).'), [YX - 4.25, 2.6, 10.7]);

  // Two ladders up to the gallery: a sturdy one, and an old one that may snap.
  Y('Gallery floor', 5, 3.8, 24, 4, 0.4, 26, 'wood');
  S.addLadder(root, [YX + 2.9, 0, 15], 4.3, 270, { id: 'yard-ladder' });
  const old = S.addLadder(root, [YX + 2.9, 0, 19], 4.3, 270, { id: 'yard-old-ladder', snappable: true });
  old.on('snapped', () => say(t('dsdemo.snapped', 'The old ladder snaps!'), 3));
  plaque(t('dsdemo.ladders.t', 'LADDERS'), t('dsdemo.ladders', 'Walk into a ladder or use it to climb. Move forward to climb up, look down and move forward to climb down, and Jump to let go. The left ladder is old and may snap under you.'), [YX + 6.95, 2.4, 13], 90);

  // The ballista on the gallery, facing down the hall at the straw targets.
  S.addBallista('yard-ballista', root, [YX + 5, 4, 33], 0, { manned: false, arc: 120 });
  for (const [x, z] of [[-3, 40], [0, 42], [3, 39]]) {
    const target = S.node('Straw target', root).at(YX + x, 0, z);
    target.box([0, 0.9, 0], [1.2, 1.8, 0.3], 'burlap').box([0, 0.9, -0.16], [0.4, 0.4, 0.02], 'red', { solid: false });
    S.addBreakable(target, `yard-target-${x}`, 2).on('broken', () => { env.debris(target, { sound: 'plank-break', land: 'plank-fall' }); });
  }
  plaque(t('dsdemo.ballista.t', 'THE BALLISTA'), t('dsdemo.ballista', 'Climb to the gallery and use the ballista to man it. Look to aim, attack to fire a bolt, Use or Jump to step away. It reloads in three seconds. A crewed ballista fires at you instead.'), [YX + 6.95, 6, 30], 90);

  // Powder kegs by the targets: strike one and stand clear.
  S.addPowderKeg('yard-keg-1', root, [YX - 4.5, 0, 36.5], { radius: 4 });
  S.addPowderKeg('yard-keg-2', root, [YX - 5.5, 0, 38.5], { radius: 4 });
  plaque(t('dsdemo.kegs.t', 'POWDER KEGS'), t('dsdemo.kegs', 'The kegs marked in red burst when struck, by a blade, an arrow or a ballista bolt. The blast hurts everyone nearby, less the farther away they are, and walls give cover.'), [YX - 6.95, 2.4, 34], 270);

  // The turntable: a plank bridge over the pit that a lever turns a quarter.
  const table = S.node('Turntable', root).at(YX, 0, 28);
  table.box([0, -0.15, 0], [7.6, 0.3, 1.6], 'oak').box([0, -0.6, 0], [0.8, 0.6, 0.8], 'metal').box([0, 0.6, 0.55], [0.25, 1.2, 0.25], 'oak');
  const turn = S.addRotatingPlatform('yard-turntable', table, 90, 30);
  const turnIt = () => { turn.toggle(); env.play('grind', P(YX, 0, 28)); };
  S.addAttackTrigger(handle('Turntable lever', [YX - 5, 1.5, 24.7]), 'yard-turntable-lever', { action: turnIt, name: t('dsdemo.turnLever', 'Turntable lever') });
  S.addAttackTrigger(handle('Turntable post lever', [0, 1.0, 0.38], table), 'yard-turntable-post', { action: turnIt, name: t('dsdemo.turnLever', 'Turntable lever') });
  plaque(t('dsdemo.turntable.t', 'THE TURNTABLE'), t('dsdemo.turntable', 'Two levers, one by the pit and one on the post, give the bridge a quarter turn, along with whoever stands on it. The pit is shallow.'), [YX - 4.6, 3, 24.7]);

  // A throne and a bell at the far end.
  S.addProp(root, 'throne', [YX, 0, 42], 0, { seed: 1 });
  S.addProp(root, 'orcTotem', [YX - 6, 0, 43], 0);
  const bell = S.addBell(root, [YX + 4, 5, 43.2], 1.5);
  S.addAttackTrigger(handle('Bell rope handle', [YX + 4, 1.6, 43.7]), 'yard-bell', { action: () => bell.ring(), name: t('dsdemo.bellRope', 'Bell rope') });
  const end = S.node('Yard return', root).at(YX - 2.5, 1.4, 43.9).box([0, 0, 0], [2, 2.8, 0.2], 'portal');
  S.addTrigger(end, 'yard-return', { action: () => warp(3.8, 0, 2, 0), name: t('dsdemo.toChapel', 'Back to the chapel') });
}
