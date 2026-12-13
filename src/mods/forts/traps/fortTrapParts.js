// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 5: each trap record the fort builder left (world/forts/fortTrapBuild.js, fort
// frame) made into Dungeon Systems parts in one fort's session. The records name the C# each comes from; the numbers
// are fortTrapLaw.js's. The pressure plates join `hidden`, the list the trap host rolls to notice and lets a player
// disarm (fortTraps.js); everything else is in plain sight.
import { trapHurt, KEG_FUSE_S } from './fortTrapLaw.js';
import { dsDamage } from '../../dungeonSystems/dsChecks.js';
import { goldStack } from '../../../items/inventory.js';
import { createRandomPotion } from '../../../items/loot.js';
import { rollGem } from '../../../items/gems.js';

const DEG = 180 / Math.PI;
const add = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (/** @type {number[]} */ a) => Math.hypot(a[0], a[1], a[2]);

/**
 * @typedef {{ rid: string, name: string, at: () => number[], half: number[], text: string, fire: () => void, used: () => boolean, disarm: () => void }} Hidden
 * @param {{ session: any, root: any, env: any, systems: any, level: () => number, hurt: (n: number) => void, say: (t: string) => void,
 *   seed?: (items: any[], at: number[], key: string) => void, broke: (i: number) => void, mapId: number }} c
 * @param {any[]} traps the fort's trap records @returns {{ hidden: Hidden[], gate: any, boards: any }} `boards`: the barricade over
 *   the way down, or null
 */
export function buildFortTraps(c, traps) {
  const { session: S, root, env } = c;
  /** @type {Hidden[]} */
  const hidden = [];
  let gate = null, boards = null;
  const node = (/** @type {string} */ name, /** @type {number[]} */ at, yaw = 0) => S.node(name, root).at(at[0], at[1], at[2]).turn(0, yaw, 0);
  const world = (/** @type {number[]} */ p) => root.point(p);
  const play = (/** @type {string|number} */ s, /** @type {number[]} */ at, v = 1) => env.play?.(s, at, v);
  const used = (/** @type {string} */ rid) => !!S.record(rid).used;
  const spend = (/** @type {string} */ rid) => { S.record(rid).used = true; S.changed(rid); };
  /** A pressure plate: a flagstone (solid, so a step on it names it) that fires once, noticed and disarmed by the host. */
  const plate = (/** @type {string} */ rid, /** @type {any} */ p, /** @type {string} */ name, /** @type {string} */ text, /** @type {() => void} */ fire) => {
    const n = node(`${name} plate`, p.c, p.yaw ?? 0).box([0, 0, 0], p.s, 'stoneAlt');
    const t = S.addTouchplate(n, rid, { once: true, playerOnly: true, action: fire });
    hidden.push({ rid, name, at: () => n.point([0, 0, 0]), half: [p.s[0] / 2 + 0.3, 0.6, p.s[2] / 2 + 0.3], text, fire: () => t.tryActivate(), used: () => used(rid), disarm: () => spend(rid) });
    return n;
  };
  /** Boards (or a floor patch) that give way a moment after the first step, groaning while they wait. */
  const collapse = (/** @type {string} */ rid, /** @type {any} */ r, /** @type {string} */ name) => {
    const n = node(name, r.at);
    for (const p of r.pieces) n.box(p.c, p.s, 'rottenWood');
    const f = S.addCollapsingFloor(rid, n, r.delay);
    let groaned = false;
    S.tickers.push(() => {
      if (groaned || !f.delay.state.running) return;
      groaned = true; c.say('The timbers groan under you.'); play('plank-hit', n.point([0, 0, 0]));
    });
    return f;
  };
  /** Planks nailed across a way: Grab pries them (Strength), Steal draws the nails (Lockpicking). */
  const planks = (/** @type {string} */ rid, /** @type {any} */ r, /** @type {string} */ tex = 'oak') => {
    const n = node('Nailed planks', r.at, r.yaw ?? 0), s = r.size, count = Math.max(2, Math.round((r.flat ? s[2] : s[1]) / 0.32));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      if (r.flat) n.box([0, 0, t * s[2]], [s[0], s[1], s[2] / count - 0.03], tex);
      else n.box([0, t * s[1], 0], [s[0], s[1] / count - 0.03, s[2]], tex);
    }
    S.handlerOf(n).name = 'Nailed planks';
    return S.addBarricade(n, rid, { hits: r.hits ?? 3, lockDifficulty: r.lock ?? 8, difficulty: r.difficulty ?? 0, description: r.text ?? 'Planks are nailed across the way.' });
  };

  for (const r of traps) {
    const rid = String(r.id);
    switch (r.kind) {
      // FortAmbush.cs: the rotten wall walk, the breach boards (FortAtmosphere.cs) and the keep's rotten floor.
      case 'rampart': collapse(rid, r, 'Rotten wall walk'); break;
      case 'breachBoards': collapse(rid, r, 'Breach boards'); break;
      case 'rottenFloor':
        if (r.armed) collapse(rid, r, 'Rotten floorboards');
        else { const n = node('Floorboards', r.at); for (const p of r.pieces) n.box(p.c, p.s, 'oak'); }
        break;
      // FortAmbush.cs MurderHoles: the plate in the gate passage; stones come down 0.55 s after the scrape.
      case 'murder': {
        const holes = r.holes.map((/** @type {number[]} */ h) => h);
        const delay = S.addDelay(`${rid}/drop`, 0.55, () => {
          const floor = world(r.floor);
          for (const h of holes) {
            const n = S.node('Murder stone', null).box([0, 0, 0], [0.3, 0.3, 0.3], 'stone', { solid: false });
            c.systems.launch({ pos: world(h), vel: [0, -2, 0], gravity: 12, radius: 0.15, life: 1.2, node: n });
          }
          c.systems.explode(add(floor, [0, 0.4, 0]), 2.3, trapHurt('murderHoles', c.level(), env.rng()));
          play('plank-break', floor); env.shake?.(2);
        });
        plate(rid, r.plate, 'Pressure plate', 'A flagstone sits a finger higher than the rest. Above it, slots in the passage roof.', () => {
          c.say('Something scrapes in the dark above you.'); play('grind', world(r.floor)); delay.startCountdown();
        });
        break;
      }
      // FortAmbush.cs Barricades, FortAtmosphere.cs posterns, FortEntrances.cs boards over the way down.
      case 'barricade': planks(rid, r); break;
      case 'postern': planks(rid, r, 'rottenWood'); break;
      case 'boards': boards = planks(rid, r); break;
      // FortAmbush.cs Caltrops: spikes on the floor; each step among them hurts.
      case 'caltrops': {
        const n = node('Caltrops', r.at);
        for (const s of r.spikes) n.box([s[0], 0.04, s[1]], [0.09, 0.08, 0.09], 'wornIron', { solid: false });
        let last = /** @type {number[]|null} */ (null), walked = 0;
        S.addHazard(0.1, () => {
          const p = env.player(), q = n.toLocal(p.feet), inside = p.grounded && Math.abs(q[0]) < r.half && Math.abs(q[2]) < r.half && Math.abs(q[1]) < 0.5;
          if (!inside) { last = null; return false; }
          const moved = last ? Math.hypot(p.feet[0] - last[0], p.feet[2] - last[2]) : 0;
          last = p.feet; walked += moved;
          if (walked < 0.7) return false;
          walked = 0; return true;
        }, () => { c.hurt(trapHurt('caltrop', c.level(), env.rng())); play('plank-hit', n.point([0, 0, 0]), 0.5); });
        break;
      }
      // FortAmbush.cs RollingBarrels: three barrels from the stair head, 0.55 s apart, one or two of them powder.
      case 'barrels': {
        if (r.sentinel) node('Barrel', r.sentinel).box([0, 0.45, 0], [0.6, 0.9, 0.6], 'staves');
        const rolling = /** @type {any[]} */ ([]);
        const from = add(r.top, [0, 0.45, 0]), to = add(r.foot, [0, 0.45, 0]), run = len(sub(to, from));
        const roll = (/** @type {boolean} */ keg) => {
          const n = S.node(keg ? 'Powder keg' : 'Barrel', root).box([0, 0, 0], [0.6, 0.9, 0.6], keg ? 'kegMark' : 'staves', { solid: false });
          rolling.push({ n, keg, d: 0, hit: false });
          play('barrel-roll', world(from));
        };
        S.tickers.push((/** @type {number} */ dt) => {
          for (const b of rolling) {
            if (b.done) continue;
            b.d += dt * 6;
            const t = Math.min(1, b.d / run), p = add(from, [(to[0] - from[0]) * t, (to[1] - from[1]) * t, (to[2] - from[2]) * t]);
            b.n.at(p[0], p[1], p[2]).turn(b.d * 120, Math.atan2(r.dir[0], r.dir[2]) * DEG, 0);
            const at = world(p), pl = env.player();
            const near = pl && Math.hypot(pl.feet[0] - at[0], pl.feet[2] - at[2]) < 0.8 && Math.abs(pl.feet[1] + 0.5 - at[1]) < 1.2;
            if (b.keg && (near || t >= 1)) { c.systems.explode(at, 2.8, trapHurt('barrelKeg', c.level(), env.rng())); play('barrel-roll', at); env.flash?.(at, 2); b.n.setActive(false); b.done = true; continue; }
            if (near && !b.hit) { b.hit = true; c.hurt(trapHurt('barrel', c.level(), env.rng())); }
            if (t >= 1) { b.done = true; env.debris?.(b.n); }
          }
        });
        const kegs = r.kegs ?? [false, false, false];
        const third = S.addDelay(`${rid}/3`, 1.1, () => roll(!!kegs[2]));
        const second = S.addDelay(`${rid}/2`, 0.55, () => { roll(!!kegs[1]); third.startCountdown(); });
        plate(rid, r.tread, 'Loose tread', 'One stair tread rocks under a touch. At the stair head, a barrel stands ready.', () => {
          c.say('A rumble from the stair head!'); roll(!!kegs[0]); second.startCountdown();
        });
        break;
      }
      // FortGimmicks.cs SecretCache: the loose stone sinks a section of the false wall and shows the chest.
      case 'cache': {
        const door = node('False wall section', r.door.c).box([0, 0, 0], r.door.s, 'stone');
        const stone = node('Loose stone', r.stone.c).box([0, 0, 0], r.stone.s, 'stoneAlt');
        const mover = S.addMover(`${rid}/door`, { start: 0, end: 1, speed: 0.6, apply: (/** @type {number} */ v) => door.at(r.door.c[0], r.door.c[1] - r.drop * v, r.door.c[2]) });
        S.addTrigger(stone, rid, {
          once: true, name: 'Loose stone',
          action: () => {
            mover.openPermanently(); play('grind', world(r.door.c));
            c.say('The stone sinks under your hand. A section of wall grinds down into the floor.');
            const rng = env.rng, items = [goldStack(120 + Math.floor(rng() * 161)), rollGem({ tier: 1 }, rng), createRandomPotion(rng)].filter(Boolean);
            c.seed?.(items, world(r.chest), `ftrap:${c.mapId}:cache`);
          },
        });
        break;
      }
      // FortGimmicks.cs DartTrap: a worn flagstone; three darts from the wall slot, a click first.
      case 'dart': {
        const fire = () => {
          const from = world(r.mount), aim = world(r.aim), d = sub(aim, from), l = len(d) || 1;
          c.systems.launch({ pos: from, vel: d.map((v) => (v / l) * 22), radius: 0.05, damage: dsDamage('dart', c.level(), env.rng), life: 1.5 });
          play('plank-hit', from, 0.4);
        };
        const d3 = S.addDelay(`${rid}/3`, 0.15, fire), d2 = S.addDelay(`${rid}/2`, 0.15, () => { fire(); d3.startCountdown(); });
        const d1 = S.addDelay(`${rid}/1`, 0.25, () => { fire(); d2.startCountdown(); });
        plate(rid, r.plate, 'Worn flagstone', 'A worn flagstone, and level with a man\'s chest a dark slot in the wall.', () => { play('grind', world(r.plate.c), 0.4); d1.startCountdown(); });
        break;
      }
      // FortGimmicks.cs HangingLogs: cut the rope (Activate, here) and the bundle crashes onto whoever stands beneath.
      case 'logs': {
        const bundle = node('Hanging logs', r.bundle);
        for (let i = 0; i < 5; i++) bundle.box([0, (i % 2) * 0.32 - 0.16, (i - 2) * 0.3], [3.6, 0.3, 0.3], 'oak', { solid: false });
        const rope = node('Gantry rope', r.rope.c).box([0, 0, 0], r.rope.s, 'hemp');
        let fall = -1;
        const drop = S.addDelay(`${rid}/drop`, 0.3, () => { fall = 0; });
        const lie = () => { bundle.at(r.bundle[0], r.floor[1] + 0.3, r.bundle[2]); rope.setActive(false); };
        S.tickers.push((/** @type {number} */ dt) => {
          if (fall < 0) return;
          fall += dt * 9;
          const y = r.bundle[1] - Math.min(fall, r.bundle[1] - r.floor[1] - 0.3);
          bundle.at(r.bundle[0], y, r.bundle[2]);
          if (y <= r.floor[1] + 0.3 + 1e-3) {
            fall = -1;
            const at = world(add(r.floor, [0, 0.5, 0]));
            c.systems.explode(at, 2.4, trapHurt('logs', c.level(), env.rng()), { fromPlayer: true });
            play('plank-break', at); env.shake?.(2);
          }
        });
        const t = S.addTrigger(rope, rid, { once: true, name: 'Gantry rope', action: () => { rope.setActive(false); c.say('You cut the rope.'); play('rope-creak', world(r.rope.c)); drop.startCountdown(); } });
        if (t.used) lie();
        S.onRestore(rid, () => { if (used(rid)) lie(); });
        break;
      }
      // FortGimmicks.cs PowderKegs: light the fuse (Activate, here); 2 s later the stack goes up.
      case 'kegs': {
        const stack = node('Powder kegs', r.floor);
        for (const k of r.kegs) stack.box(add(k, [0, 0.45, 0]), [0.62, 0.9, 0.62], 'kegMark');
        const boom = S.addDelay(`${rid}/fuse`, KEG_FUSE_S, () => {
          const at = world(add(r.floor, [0, 0.6, 0]));
          stack.setActive(false); env.debris?.(stack);
          env.flash?.(at, 3); play('barrel-roll', at);
          c.systems.explode(at, 3.4, trapHurt('kegs', c.level(), env.rng()), { fromPlayer: true });
          env.shake?.(3);
        });
        const t = S.addTrigger(stack, rid, { once: true, name: 'Powder kegs', action: () => { c.say('The fuse catches and hisses.'); play('rope-creak', world(r.floor), 0.5); boom.startCountdown(); } });
        if (t.used && !boom.state.running) stack.setActive(false);
        S.onRestore(rid, () => { if (used(rid) && !boom.state.running) stack.setActive(false); });
        break;
      }
      // FortAtmosphere.cs: a grapnel rope up the outside of the wall (a ladder that never snaps; its rope is drawn).
      case 'rope': {
        const L = S.addLadder(root, r.at, r.height, r.yaw, { id: rid, width: Math.max(0.3, r.width ?? 0.4) });
        L.parts?.setActive(false);
        break;
      }
      // FortLadders.cs: the fort's ladders; a snappable one may break under a climber and stays broken three days.
      case 'ladder': {
        const L = S.addLadder(root, r.at, r.height, r.yaw, { id: rid, width: Math.max(0.3, Math.min(2, r.width ?? 0.6)), snappable: !!r.snappable });
        const i = Number(rid.split('-')[1]);
        L.on('snapped', () => c.broke(i));
        break;
      }
      // FortLevel.cs Gate: the main portcullis on its winches; the outer winch is barred by planks in a hostile fort.
      case 'portcullis': gate = portcullis(c, r, node, play, planks); break;
      default: break;
    }
  }
  return { hidden, gate, boards };
}

/** The grille on a mover (0 shut, 1 raised) and a trigger on each winch. */
function portcullis(/** @type {any} */ c, /** @type {any} */ r, /** @type {Function} */ node, /** @type {Function} */ play, /** @type {Function} */ planks) {
  const S = c.session, rid = String(r.id);
  const grille = node('Portcullis', r.at, r.yaw);
  for (let i = 0; i < 9; i++) grille.box([-1.6 + i * 0.4, 1.4, 0], [0.12, 2.8, 0.16], 'wornIron');
  for (let i = 0; i < 4; i++) grille.box([0, 0.4 + i * 0.66, 0], [3.6, 0.12, 0.18], 'wornIron', { solid: false });
  const under = () => {
    const p = c.env.player(), q = grille.toLocal(p.feet);
    return Math.abs(q[0]) < 2 && Math.abs(q[2]) < 0.6 && q[1] > -0.5 && q[1] < 2.8;
  };
  const m = S.addMover(rid, {
    start: 0, end: 1, speed: 1 / 2.5, initiallyAtEnd: !!r.open, blocked: () => m.state.target < m.state.value && under(),
    apply: (/** @type {number} */ v) => grille.at(r.at[0], r.at[1] + r.lift * v, r.at[2]),
  });
  m.on('started', () => play('grind', grille.point([0, 1.4, 0])));
  const bar = r.planks ? planks(`${rid}/planks`, { ...r.planks, text: 'Planks are nailed over the winch\'s crank.' }) : null;
  r.winches.forEach((/** @type {any} */ w, /** @type {number} */ i) => {
    const n = node('Gate winch', w.at).solidBox([0, 0.6, 0], [0.9, 1.2, 0.9]);
    S.addTrigger(n, `${rid}/winch-${i}`, {
      name: 'Gate winch', action: () => m.toggle(),
      condition: () => !(w.outer && bar && !bar.isBroken), refusedMessage: 'Planks are nailed over the crank.',
    });
  });
  return m;
}
