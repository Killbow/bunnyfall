// @ts-check
// Dungeon Systems: the dressing and the one-off pieces (DungeonWindow.cs, DungeonFlag.cs, DungeonArt.Hanging,
// DungeonProps.cs, DungeonPaving.cs, the bell, DungeonDebris, the powder keg built on DungeonExplosion), added to every
// session as session.addWindow(...), session.addFlag(...) and so on. Debris and shards fly here, unsaved.

import { PROPS, paving, WINDOW, windowShards } from './dsMesh.js';
import { flagEdge, flagPhase, dsDamage } from './dsChecks.js';

const FLAG_FRAMES = 6, FLAG_SECTIONS = 12;

/** The cloth as one part, both sides, at wave time t (no animation when still). */
export function flagPart(width, height, t, still, tex) {
  const v = [], uv = [], tri = [];
  for (let i = 0; i <= FLAG_SECTIONS; i++) {
    const u = i / FLAG_SECTIONS, e = still ? { x: width * u, y: -height * u * 0.06, z: width * 0.05 * u * Math.sin(7.5 * u) } : flagEdge(u, t, width, height);
    v.push(e.x, e.y, e.z, e.x, e.y - height, e.z);
    uv.push(u, 1, u, 0);
  }
  const n = (FLAG_SECTIONS + 1) * 2;
  for (let k = 0; k < n * 3; k++) v.push(v[k]);
  for (let k = 0; k < n * 2; k++) uv.push(uv[k]);
  for (let i = 0; i < FLAG_SECTIONS; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    tri.push(a, c, b, b, c, d);                       // front
    tri.push(n + a, n + b, n + c, n + b, n + d, n + c);   // back
  }
  return { name: 'flag', tex, v, uv, t: tri };
}

/** @param {any} systems @param {any} env */
export function installBuildParts(systems, env) {
  const flyers = [];
  const flags = [];
  const lamps = [];
  let clock = 0;

  /** Turns a node into falling, tumbling pieces that land and fade (DungeonDebris.Fall). The node itself is hidden. */
  function debris(node, { sound = null, land = null, spread = 1 } = {}) {
    const holder = env.scene.node(`${node.name} debris`, null);
    for (const p of node.pieces) holder.mesh(p.part, { solid: false });
    const m = node.worldMatrix();
    holder.setMatrix(m);
    node.setActive(false);
    const at = [m[12], m[13], m[14]];
    if (sound) env.play?.(sound, at);
    flyers.push({
      node: holder, m: new Float32Array(m), vel: [(env.rng() - 0.5) * spread, 0.5 + env.rng(), (env.rng() - 0.5) * spread],
      spin: [(env.rng() - 0.5) * 4, (env.rng() - 0.5) * 4], life: 2.5, landed: false, land,
    });
    return holder;
  }
  function stepFlyers(dt) {
    for (const f of flyers) {
      f.life -= dt;
      if (f.landed) continue;
      f.vel[1] -= 9.8 * dt;
      const d = [f.vel[0] * dt, f.vel[1] * dt, f.vel[2] * dt];
      const hit = f.vel[1] < 0 ? env.raycast?.([f.m[12], f.m[13] + 0.1, f.m[14]], [0, -1, 0], 0.1 - d[1]) : null;
      if (hit && Number.isFinite(hit.dist)) { f.landed = true; if (f.land) env.play?.(f.land, [f.m[12], f.m[13], f.m[14]], 0.7); continue; }
      // Tumble: rotate the basis a little about x and z, then move.
      const a = f.spin[0] * dt, b = f.spin[1] * dt, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      for (let c = 0; c < 3; c++) {
        const x = f.m[c * 4], y = f.m[c * 4 + 1], z = f.m[c * 4 + 2];
        const y1 = y * ca - z * sa, z1 = y * sa + z * ca;
        f.m[c * 4] = x * cb - y1 * sb; f.m[c * 4 + 1] = x * sb + y1 * cb; f.m[c * 4 + 2] = z1;
      }
      f.m[12] += d[0]; f.m[13] += d[1]; f.m[14] += d[2];
      f.node.setMatrix(f.m);
    }
    for (let i = flyers.length - 1; i >= 0; i--) if (flyers[i].life <= 0) { flyers[i].node.destroy(); flyers.splice(i, 1); }
  }

  const X = systems.extras;

  /** A framed pane (2.4 x 2.8 m, bottom centre at the origin, facing -z) whose glass breaks after `durability` blows. */
  X.addWindow = (session, id, parent, durability = 1) => {
    const root = session.node('Window', parent);
    const frame = session.node('frame', root);
    frame.box([-1.14, 1.4, 0], [0.12, 2.8, 0.18], 'oak').box([1.14, 1.4, 0], [0.12, 2.8, 0.18], 'oak')
      .box([0, 0.06, 0], [2.4, 0.12, 0.18], 'oak').box([0, 2.74, 0], [2.4, 0.12, 0.18], 'oak');
    const pane = session.node('glass pane', root).box([0, 1.4, 0], [WINDOW.paneW, WINDOW.paneH, 0.04], 'glass');
    const b = session.addBreakable(pane, id, durability);
    b.on('broken', () => {
      env.play?.('glass-shatter', pane.point([0, 1.4, 0]));
      for (const s of windowShards(env.rng)) {
        const n = env.scene.node('shard', null);
        const tri = s.tri;
        n.mesh({ name: 'shard', tex: 'glass', v: [tri[0][0], tri[0][1], 0, tri[1][0], tri[1][1], 0, tri[2][0], tri[2][1], 0], uv: [0, 0, 1, 0, 0, 1], t: [0, 1, 2, 0, 2, 1] });
        const m = root.worldMatrix();
        const at = root.point([s.centre[0], s.centre[1], 0]);
        const holder = new Float32Array(m); holder[12] = at[0]; holder[13] = at[1]; holder[14] = at[2];
        n.setMatrix(holder);
        const out = root.dir([s.centre[0] * 0.8, 1.5, (env.rng() - 0.5) * 5]);
        flyers.push({ node: n, m: holder, vel: out.map((v) => v + (env.rng() - 0.5) * 1.6), spin: [(env.rng() - 0.5) * 9, (env.rng() - 0.5) * 9], life: 2.2, landed: false, land: null });
      }
    });
    return { root, frame, pane, breakable: b, get broken() { return b.isBroken; } };
  };

  /** A cloth flag or banner from the mod's art (pole edge at localTop, free edge along +x). Waves unless still. */
  X.addFlag = (session, parent, art, localTop, width, { still = false } = {}) => {
    const root = session.node(`Flag ${art}`, parent).at(...localTop);
    const tex = `banner:${art}`;
    const frames = [];
    const build = (height) => {
      for (const f of frames) f.destroy();
      frames.length = 0;
      const count = still || !systems.animateBanners ? 1 : FLAG_FRAMES;
      for (let i = 0; i < count; i++) {
        const n = session.node('flag frame', root).mesh(flagPart(width, height, (i / count) * Math.PI * 2, still || count === 1, tex));
        n.shown = i === 0;
        frames.push(n);
      }
    };
    build(width * 2);
    env.art?.bannerSize?.(art).then((size) => { if (size && frames.length) build(width * size[1] / size[0]); });
    const flag = { root, art, phase: flagPhase(localTop[0], localTop[2]), frames, shown: 0 };
    flags.push(flag);
    return flag;
  };
  /** A banner hanging flat against a wall (DungeonArt.Hanging): top centre at localTop, facing along `facing`. */
  X.addHanging = (session, parent, art, localTop, yaw, width) => {
    const root = session.node(`Hanging ${art}`, parent).at(...localTop).turn(0, yaw, 0);
    const tex = `banner:${art}`;
    const face = (h) => ({ name: 'hanging', tex, v: [-width / 2, 0, 0, width / 2, 0, 0, width / 2, -h, 0, -width / 2, -h, 0], uv: [0, 1, 1, 1, 1, 0, 0, 0], t: [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2] });
    const cloth = session.node('cloth', root).mesh(face(width * 2));
    session.node('rod', root).box([0, 0.03, 0], [width + 0.12, 0.05, 0.05], 'oak', { solid: false });
    env.art?.bannerSize?.(art).then((size) => { if (size) { cloth.pieces.length = 0; cloth.mesh(face(width * size[1] / size[0])); } });
    return root;
  };

  /** A low-poly prop (orcTotem, weaponRack, supplyPile, treasurePile, throne, bell) standing at `at`, turned by yaw. */
  X.addProp = (session, parent, kind, at, yaw = 0, { seed = 1, solid = true, scale = 1 } = {}) => {
    const make = PROPS[kind];
    if (!make) throw new Error(`No Dungeon Systems prop "${kind}".`);
    const p = kind === 'treasurePile' ? make(seed) : kind === 'throne' ? make(!!seed) : make();
    const root = session.node(kind, parent).at(...at).turn(0, yaw, 0);
    for (const part of p.parts) root.mesh(scale === 1 ? part : { ...part, v: part.v.map((x) => x * scale) }, { solid: false });
    if (solid && p.solid) root.solidBox(p.solid.c.map((x) => x * scale), p.solid.size.map((x) => x * scale));
    return root;
  };

  /** Flat paving from rectangles with cut-outs (DungeonPaving.Build): solid, textured `tex`. */
  X.addPaving = (session, parent, pieces, cutouts, top, thickness, { tex = 'floor', tile = [2, 2] } = {}) => {
    const part = paving(pieces, cutouts ?? [], top, thickness, tile);
    return session.node('Paving', parent).mesh({ ...part, tex }, { solid: true });
  };

  /** A wall plaque whose title is lettered on its face; Use shows `text`. */
  X.addPlaque = (session, parent, title, text, at, yaw = 0) => {
    const root = session.node(`Plaque ${title}`, parent).at(...at).turn(0, yaw, 0);
    root.box([0, 0, 0], [3.2, 0.75, 0.12], 'oak');
    // The lettered face, a hair in front of the board, its picture 0..1 across.
    const w = 3.1, h = 0.68, z = -0.065;
    root.mesh({ name: 'lettering', tex: `plaque:${title}`, v: [-w / 2, -h / 2, z, -w / 2, h / 2, z, w / 2, h / 2, z, w / 2, -h / 2, z], uv: [0, 0, 0, 1, 1, 1, 1, 0], t: [0, 1, 2, 0, 2, 3] });
    session.addTrigger(root, `plaque:${title}`, { action: () => env.message?.(text), name: title });
    return root;
  };

  /** A bell on a rope; ringing swings it and tolls. Returns { node, ring() }. */
  X.addBell = (session, parent, localHang, ropeLength = 1) => {
    const pivot = session.node('Bell', parent).at(...localHang);
    const p = PROPS.bell(ropeLength);
    for (const part of p.parts) pivot.mesh(part, { solid: false });
    let swing = 0, t = 0;
    session.tickers.push((dt) => {
      if (swing <= 0.01) return;
      t += dt; swing *= Math.exp(-dt * 0.9);
      pivot.turn(Math.sin(t * 4) * swing * 25, 0, 0);
    });
    return { node: pivot, ring() { swing = 1; t = 0; env.play?.('bell-toll', pivot.point([0, -ropeLength, 0])); } };
  };

  /** A powder keg: a breakable barrel that bursts with falloff damage (DungeonExplosion) when broken. */
  X.addPowderKeg = (session, id, parent, at, { radius = 4, damage = null } = {}) => {
    const keg = session.node('Powder keg', parent).at(...at);
    keg.mesh({ ...PROPS.supplyPile().parts.find((x) => x.name === 'barrel'), tex: 'kegMark' }, { solid: false });
    keg.solidBox([-0.2, 0.36, -0.62], [0.58, 0.72, 0.58]);
    const b = session.addBreakable(keg, id, 1);
    b.on('broken', (restoring) => {
      if (restoring === true) return;
      const c = keg.point([-0.2, 0.4, -0.62]);
      env.flash?.(c, 3);
      env.play?.('barrel-roll', c, 1);
      systems.explode(c, radius, damage ?? dsDamage('explosion', env.level(), env.rng), { fromPlayer: true });
      env.shake?.(3);
    });
    return { node: keg, breakable: b };
  };

  X.debris = (_session, node, opts) => debris(node, opts);

  /** A point light (the mod's Unity Light) at a node-local point: colour [r, g, b] 0..1, range in metres. */
  X.addLight = (session, parent, at, color = [1, 0.8, 0.55], range = 8) => {
    const node = session.node('light', parent).at(...at);
    const lamp = { node, color, range };
    lamps.push(lamp);
    return { node, set: (c, r = lamp.range) => { lamp.color = c; lamp.range = r; } };
  };

  return {
    debris,
    tick(dt) {
      clock += dt;
      stepFlyers(dt);
      // Flags step through their baked frames, each from its own phase.
      for (const f of flags) {
        if (f.frames.length < 2) continue;
        const k = Math.floor(((clock * 1.6 + f.phase) / (Math.PI * 2)) * f.frames.length) % f.frames.length;
        if (k === f.shown) continue;
        f.frames[f.shown].shown = false; f.frames[f.shown].moved();
        f.frames[k].shown = true; f.frames[k].moved();
        f.shown = k;
      }
    },
    /** The lights nearest `feet` (at most `max`, within 40 m), for the host's light pass. */
    lights(feet, max = 6) {
      if (!feet || !lamps.length) return [];
      const near = [];
      for (const l of lamps) {
        if (!l.node.activeInHierarchy()) continue;
        const p = l.node.point([0, 0, 0]), d = Math.hypot(p[0] - feet[0], p[1] - feet[1], p[2] - feet[2]);
        if (d < 40) near.push([d, { x: p[0], y: p[1], z: p[2], range: l.range, color: l.color }]);
      }
      return near.sort((a, b) => a[0] - b[0]).slice(0, max).map((x) => x[1]);
    },
    dispose() { for (const f of flyers) f.node.destroy(); flyers.length = 0; flags.length = 0; lamps.length = 0; },
  };
}
