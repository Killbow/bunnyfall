// @ts-check
// Dungeon Systems: the pieces that hold the player (DungeonLadder.cs, DungeonBallista.cs). Both take over the walking
// player's step through player/stepOverride.js while in use. Bunnyfall had no climbable ladder (classic ladders and
// mine ropes move the player in one jump, world/enterExit.js), so this one is new: walk into it or press Use on it,
// forward climbs (looking down flips it), Jump lets go, Use steps off.

import { LADDER, ladderInReach, ladderOnLanding, ladderClimb, ladderSnapAt, BALLISTA, ballistaAim, ballistaTurn, ballistaInArc, ballistaSweepYaw, ballistaDirection, dsDamage } from './dsChecks.js';

const DEG = 180 / Math.PI;
const flatLook = (yaw) => [Math.sin(yaw), 0, Math.cos(yaw)];

/**
 * Gives `systems` its ladder and ballista factories and returns the step owner for player/stepOverride.js.
 * @param {any} systems @param {any} env
 */
export function installPlayerParts(systems, env) {
  const ladders = [];
  const ballistas = [];
  let jumpWas = false;
  const now = () => env.now?.() ?? performance.now() / 1000;

  // ── ladders ────────────────────────────────────────────────────────────────────────────────────────────────────
  systems.extras.addLadder = (session, parent, localBottom, height, yaw, { id = null, width = 0.6, snappable = false, maySnap = null } = {}) => {
    if (!(height >= 0.6 && height <= 30) || !(width >= 0.3 && width <= 2)) throw new Error('A ladder needs 0.6-30 m height and 0.3-2 m width.');
    const root = session.node('Ladder', parent);
    root.at(...localBottom).turn(0, yaw, 0);
    const rec = id ? session.record(id) : {};
    const L = {
      id, root, height, width, broken: false, attached: false, feet: 0, snapAt: -1, attachedAt: 0, detachedAt: -10,
      pushStart: 0, lastPush: -10, face: null, parts: null, onSnapped: [],
    };
    function build() {
      L.parts?.destroy();
      L.face?.destroy();
      const parts = session.node('Ladder parts', root);
      for (const s of [-1, 1]) parts.box([s * width / 2, L.height / 2, 0], [0.07, L.height, 0.07], 'oak', { solid: false });
      for (let y = 0.3; y < L.height - 0.05; y += 0.3) parts.box([0, y, 0], [width, 0.05, 0.05], 'oak', { solid: false });
      // One thin solid face: you walk into it and press Use on it; it stands where a wall would anyway.
      const face = session.node('Ladder face', root).solidBox([0, L.height / 2, 0], [width, L.height, 0.08]);
      session.handlerOf(face).use = () => use();
      session.handlerOf(face).name = 'Ladder';
      L.parts = parts; L.face = face;
    }
    const local = (feet) => root.toLocal(feet);
    function use() {
      if (L.attached) { detach(false); return true; }
      if (now() - L.detachedAt < 0.3) return false;
      const p = env.player(), q = local(p.feet), pt = { x: q[0], y: q[1], z: q[2] };
      if (!L.broken && ladderOnLanding(pt, width, L.height)) { attach(L.height - 0.3); return true; }
      if (ladderInReach(pt, width, L.height)) { attach(Math.max(0, Math.min(L.height, pt.y))); return true; }
      return false;
    }
    function attach(start) {
      for (const o of ladders) if (o.attached) o.detach(false);
      L.attached = true; L.feet = start; L.attachedAt = now(); L.lastPush = -10;
      L.snapAt = ladderSnapAt(L.height, start, { snappable, broken: L.broken, maySnap: maySnap ? !!maySnap() : true, chance: systems.snapChance ?? LADDER.snapChance }, env.rng() * 100, env.rng());
      jumpWas = true;   // a held jump does not throw you straight off
    }
    function detach(pushOff, motor = env.motor?.()) {
      if (!L.attached) return;
      L.attached = false; L.detachedAt = now();
      if (motor && pushOff) place(motor, root.point([0, L.feet, LADDER.standOff + 0.8]));
      if (motor) { motor.velY = 0; motor.falling = false; motor.fallStart = motor.pos[1]; }
    }
    function place(motor, feet) {
      motor.pos[0] = feet[0]; motor.pos[1] = feet[1]; motor.pos[2] = feet[2];
      motor.velY = 0; motor._airVelX = 0; motor._airVelZ = 0; motor.jumping = false;
      motor.grounded = false; motor.groundKey = null;
      motor.falling = false; motor.fallStart = feet[1];   // a climb deals no falling damage
    }
    function snap(falling = true, motor = env.motor?.()) {
      if (L.broken) return;
      L.broken = true; L.snapAt = -1;
      if (falling) {
        const upper = session.node('Ladder upper half', null);
        const m = root.worldMatrix();
        upper.at(m[12], m[13], m[14]);
        for (const s of [-1, 1]) upper.box([s * width / 2, L.height * 0.75, 0], [0.07, L.height / 2, 0.07], 'oak', { solid: false });
        env.debris?.(upper, { sound: 'plank-break', land: 'plank-fall' });
      }
      L.height /= 2;
      build();
      if (id) { rec.ladder = { broken: true }; session.changed(id); }
      if (L.attached) detach(false, motor);   // the climber falls from here, taking falling damage as usual
      if (falling) for (const f of L.onSnapped) f();
    }
    function exitTop(motor) {
      const exit = root.point([0, L.height + 0.05, -LADDER.exitDistance]);
      const hit = env.raycast?.([exit[0], exit[1] + 0.3, exit[2]], [0, -1, 0], L.height);
      if (hit && Number.isFinite(hit.dist)) exit[1] = Math.min(exit[1], exit[1] + 0.3 - hit.dist + 0.05);
      place(motor, exit);
      detach(false, motor);
    }
    L.step = (motor, dt, input, yaw, pitch) => {
      const jump = !!input?.jump, jumpEdge = jump && !jumpWas;
      if (!L.attached) {
        // Walking into the ladder, facing it and pushing forward, for half a second puts you on it.
        const look = flatLook(yaw), fwd = root.dir([0, 0, 1]);
        const facing = look[0] * -fwd[0] + look[2] * -fwd[2] > 0.5;
        const q = local(motor.pos);
        const t = now();
        const pressing = (input?.forward ?? 0) > 0.3 && facing && ladderInReach({ x: q[0], y: q[1], z: q[2] }, width, L.height) && t - L.detachedAt > 0.5;
        if (pressing) { if (t - L.lastPush > 0.2) L.pushStart = t; L.lastPush = t; }
        if (pressing && t - L.pushStart >= LADDER.grabSeconds) attach(Math.max(0, Math.min(L.height, q[1])));
        return false;
      }
      if (env.player().health <= 0) { detach(false, motor); return false; }
      if (jumpEdge) { detach(true, motor); return true; }
      const r = ladderClimb(L.feet, L.height, Math.max(-1, Math.min(1, input?.forward ?? 0)), Math.sin(pitch) < -0.35, dt, L.snapAt, L.broken);
      L.feet = r.feet;
      if (r.exit === 'snap') { snap(true, motor); return true; }
      if (r.exit === 'top') { exitTop(motor); return true; }
      if (r.exit === 'bottom') { place(motor, root.point([0, 0, LADDER.standOff])); detach(false, motor); return true; }
      place(motor, root.point([0, L.feet, LADDER.standOff]));
      return true;
    };
    L.use = use; L.detach = detach; L.snap = snap;
    L.on = (k, f) => { if (k === 'snapped') L.onSnapped.push(f); return L; };
    build();
    if (id) {
      if (rec.ladder?.broken) snap(false);
      session.onRestore(id, () => { if (rec !== session.record(id)) Object.assign(rec, session.record(id)); if (session.record(id).ladder?.broken && !L.broken) snap(true); });
    }
    ladders.push(L);
    return L;
  };

  // ── ballistas ──────────────────────────────────────────────────────────────────────────────────────────────────
  systems.extras.addBallista = (session, id, parent, localPos, yaw, { manned = false, arc = 120, bolt: boltKind = 'bolt' } = {}) => {
    if (!(arc > 0 && arc <= 360)) throw new Error('A ballista arc must be above 0 and at most 360 degrees.');
    session.claim(id, 'ballista');
    const b = /** @type {any} */ ({ ...BALLISTA, arc });
    const root = session.node(`Ballista ${id}`, parent);
    root.at(...localPos).turn(0, yaw, 0);
    // Tripod, then the head (turns), then the cradle (tilts) with the stock, the bow, the strings and the bolt.
    const legLen = Math.hypot(1.05, 0.55), legTilt = Math.atan2(0.55, 1.05) * DEG;
    for (let i = 0; i < 3; i++) {
      const leg = session.node('leg', session.node('leg mount', root).turn(0, i * 120, 0)).at(0, 1.05, 0).turn(legTilt, 0, 0);
      leg.box([0, -legLen / 2, 0], [0.08, legLen, 0.08], 'oak', { solid: false });
    }
    const head = session.node('head', root).at(0, 1.05, 0);
    head.box([0, 0, 0], [0.3, 0.16, 0.3], 'wornIron', { solid: false });
    const cradle = session.node('cradle', head).at(0, 0.12, 0);
    const stock = session.node('stock', cradle);
    stock.box([0, 0, 0.15], [0.22, 0.18, 1.7], 'oak');
    stock.box([0, -0.05, -0.62], [0.36, 0.24, 0.24], 'oak', { solid: false });   // the winch drum
    const bow = session.node('bow', cradle).at(0, 0.02, 0.86);
    bow.box([0, 0, 0], [1.9, 0.09, 0.12], 'oak', { solid: false });
    bow.box([0, 0, 0], [0.3, 0.16, 0.16], 'wornIron', { solid: false });
    const string = session.node('string', cradle);
    const bolt = session.node('bolt', cradle);
    bolt.box([0, 0.13, 0.2], [0.05, 0.05, 1.1], 'oak', { solid: false }).box([0, 0.13, 0.78], [0.09, 0.09, 0.12], 'wornIron', { solid: false });
    // Two strands from the bow's tips back to the nut: drawn when loaded, slack against the bow when fired.
    const strands = [-1, 1].map((sd) => ({ sd, node: session.node('strand', string).box([0, 0, 0], [0.015, 0.015, 1], 'hemp', { solid: false }) }));
    const drawString = (loaded) => {
      const back = loaded ? -0.4 : 0.8;
      for (const { sd, node } of strands) {
        const tip = [0.92 * sd, 0.13, 0.86], dx = -tip[0], dz = back - tip[2], len = Math.max(0.05, Math.hypot(dx, dz));
        node.pieces.length = 0;
        node.box([0, 0, 0], [0.015, 0.015, len], 'hemp', { solid: false });
        node.at(tip[0] + dx / 2, 0.13, tip[2] + dz / 2).turn(0, Math.atan2(dx, dz) * DEG, 0);
      }
    };

    const rec = session.record(id);
    if (!rec.ballista?.initialized) rec.ballista = { initialized: true, unmanned: !manned, yaw: 0, pitch: 0 };
    const B = {
      id, root, stock, crew: null, crewHealth: 0, mounted: false, reload: 0, locked: 0, sweep: env.rng() * 10, creaked: false,
      dismountedAt: -10, mountedAt: 0, ev: { fired: [], crewLost: [] },
      get state() { return session.record(id).ballista; },
      get loaded() { return B.reload <= 0; },
      get crewAlive() { return !!B.crew && !!(env.foes?.() ?? []).find((f) => f.ref === B.crew && f.alive); },
      on(k, f) { B.ev[k].push(f); return B; },
    };
    const pose = () => { head.turn(0, B.state.yaw, 0); cradle.turn(-B.state.pitch, 0, 0); };
    const restore = () => {
      const s = session.record(id).ballista;
      if (!s || !Number.isFinite(s.yaw) || !Number.isFinite(s.pitch) || Math.abs(s.yaw) > arc / 2 + 0.01 || s.pitch < b.minPitch - 0.01 || s.pitch > b.maxPitch + 0.01) {
        session.record(id).ballista = { initialized: true, unmanned: !manned, yaw: 0, pitch: 0 };
      }
      if (B.mounted) dismount();
      B.reload = 0; B.locked = 0; pose(); drawString(true); bolt.setActive(true);
    };
    const playerNear = (range, at = root.point([0, 0, 0])) => {
      const p = env.player(); return Math.hypot(p.feet[0] - at[0], p.feet[2] - at[2]) <= range && Math.abs(p.feet[1] - at[1]) < 2.5;
    };
    const canMount = () => B.state.unmanned && !B.mounted && now() - B.dismountedAt > 0.4 && playerNear(b.seatDistance + 1.5);
    function mount() {
      for (const o of ballistas) if (o.mounted) o.dismount();
      B.mounted = true; B.mountedAt = now(); jumpWas = true;
      env.sheathe?.(true);
    }
    function dismount() {
      if (!B.mounted) return;
      B.mounted = false; B.dismountedAt = now();
      env.sheathe?.(false);
      session.changed(id);
    }
    function fire(fromPlayer) {
      if (!B.loaded) return null;
      const muzzle = cradle.point([0, 0.13, 1.0]);
      const d = ballistaDirection(B.state.yaw, B.state.pitch);
      const dir = root.dir([d.x, d.y, d.z]);
      const n = env.scene.node('ballista bolt');
      n.box([0, 0, 0], [0.05, 0.05, 1.1], 'oak', { solid: false }).box([0, 0, 0.55], [0.09, 0.09, 0.12], 'wornIron', { solid: false });
      const amount = dsDamage(fromPlayer ? 'playerBolt' : boltKind, env.level(), env.rng);
      const p = systems.launch({
        pos: muzzle, vel: dir.map((v) => v * b.boltSpeed), gravity: b.boltGravity, radius: 0.1, damage: amount, life: b.range / b.boltSpeed + 0.5,
        linger: 4, node: n, align: true, strikes: true, fromPlayer, source: fromPlayer ? 'player' : B.crew,
      });
      B.reload = b.reloadSeconds; B.locked = 0; B.creaked = false;
      bolt.setActive(false); drawString(false);
      env.play?.(3, muzzle, 1.0);
      for (const f of B.ev.fired) f(p);
      session.changed(id);
      return p;
    }
    function visible(target) {
      const q = root.toLocal(target);
      const a = ballistaAim({ x: q[0], y: q[1] - 1.17, z: q[2] }, b);
      if (!ballistaInArc(a.yaw, a.pitch, b)) return null;
      const from = cradle.point([0, 0.13, 1.0]);
      const d = [target[0] - from[0], target[1] - from[1], target[2] - from[2]], l = Math.hypot(d[0], d[1], d[2]);
      if (l > b.range) return null;
      const hit = env.raycast?.(from, [d[0] / l, d[1] / l, d[2] / l], l);
      return hit && Number.isFinite(hit.dist) && hit.dist < l - 0.5 ? null : a;
    }
    B.tick = (dt) => {
      if (B.mounted) { /* aimed in the step */ } else if (!B.state.unmanned && B.crew && !B.crewAlive) markUnmanned();
      else if (B.crewAlive) { checkWound(); if (B.crew) crewControl(dt); }
      else { ballistaTurn(B.state, 0, 0, b.turnSpeed * dt, b); pose(); }
      if (B.reload > 0) {
        B.reload -= dt;
        if (B.reload <= 0) { B.reload = 0; bolt.setActive(true); drawString(true); env.play?.('rope-creak', root.point([0, 1, 0]), 0.6); }
      }
    };
    function crewControl(dt) {
      if (env.foeHostile && !env.foeHostile(B.crew)) { B.locked = 0; ballistaTurn(B.state, 0, 0, b.turnSpeed * dt, b); pose(); return; }
      const p = env.player();
      const target = [p.feet[0], p.feet[1] + (p.height ?? 1.8) / 2, p.feet[2]];
      const a = p.health > 0 ? visible(target) : null;
      if (a) {
        const on = ballistaTurn(B.state, a.yaw, a.pitch, b.turnSpeed * dt, b);
        if (on && B.loaded) {
          if (!B.creaked) { env.play?.(452, root.point([0, 1, 0]), 0.8); B.creaked = true; }
          B.locked += dt;
          if (B.locked >= b.lockSeconds) fire(false);
        } else B.locked = 0;
      } else {
        B.locked = 0; B.creaked = false; B.sweep += dt;
        ballistaTurn(B.state, ballistaSweepYaw(B.sweep, b), 0, b.turnSpeed * 0.4 * dt, b);
      }
      pose();
      env.pinFoe?.(B.crew, root.point([0, 0, -1.4]));
    }
    function checkWound() {
      const f = (env.foes?.() ?? []).find((x) => x.ref === B.crew);
      const health = f?.health ?? B.crewHealth;
      const wounded = health < B.crewHealth; B.crewHealth = health;
      if (!wounded || !playerNear(b.disengageRange, f.feet)) return;
      B.crew = null; B.state.unmanned = true; B.locked = 0; B.creaked = false;
      session.changed(id);
    }
    function markUnmanned() {
      B.crew = null;
      if (!B.state.unmanned) { B.state.unmanned = true; session.changed(id); for (const f of B.ev.crewLost) f(); }
    }
    B.setCrew = (ref) => { if (!B.state.unmanned) { B.crew = ref; B.crewHealth = (env.foes?.() ?? []).find((x) => x.ref === ref)?.health ?? 0; } };
    B.markUnmanned = markUnmanned;
    B.fire = () => (B.mounted ? fire(true) : null);
    B.mount = mount; B.dismount = dismount;
    B.step = (motor, dt, input, yaw, pitch) => {
      if (!B.mounted) return false;
      const jump = !!input?.jump;
      if ((jump && !jumpWas) || env.player().health <= 0 || !root.activeInHierarchy()) { dismount(); return false; }
      // Aim follows the player's look, inside the arc; the player stands behind the stock.
      const restYaw = Math.atan2(root.dir([0, 0, 1])[0], root.dir([0, 0, 1])[2]) * DEG;
      const rel = ((yaw * DEG - restYaw) % 360 + 540) % 360 - 180;
      const s = B.state;
      ballistaTurn(s, rel, pitch * DEG, b.turnSpeed * 3 * dt, b);
      pose();
      const seat = head.point([0, -1.05, -1.25]);
      motor.pos[0] = seat[0]; motor.pos[2] = seat[2];
      motor.pos[1] = root.point([0, 0, 0])[1];
      motor.velY = 0; motor._airVelX = 0; motor._airVelZ = 0; motor.falling = false; motor.fallStart = motor.pos[1]; motor.grounded = true;
      return true;
    };
    session.addTrigger(stock, `${id}/use`, {
      action: () => (B.mounted ? dismount() : mount()),
      condition: () => B.mounted || canMount(),
      onRefused: () => { if (B.crewAlive || !B.state.unmanned) env.say?.(session.words('manned')); },
      name: 'Ballista',
    });
    session.onRestore(id, restore);
    restore();
    session.tickers.push((dt) => B.tick(dt));
    ballistas.push(B);
    return B;
  };

  // ── the step owner ─────────────────────────────────────────────────────────────────────────────────────────────
  const owner = (motor, dt, input, yaw, pitch) => {
    let took = false;
    for (const B of ballistas) if (!took && B.mounted) took = B.step(motor, dt, input, yaw, pitch);
    for (const L of ladders) {
      if (took) break;
      if (!L.root.activeInHierarchy()) { if (L.attached) L.detach(false, motor); continue; }
      took = L.step(motor, dt, input, yaw, pitch);
    }
    jumpWas = !!input?.jump;
    return took;
  };
  return {
    owner, ladders, ballistas,
    /** The mounted ballista, if any (the host sends attacks to it). */
    mounted: () => ballistas.find((x) => x.mounted) ?? null,
    climbing: () => ladders.find((x) => x.attached) ?? null,
    release() { for (const L of ladders) L.detach(false); for (const B of ballistas) B.dismount(); },
    forget() { ladders.length = 0; ballistas.length = 0; },
  };
}
