// @ts-check
// Dungeon Systems: the library (DungeonSystemsMod.cs, DungeonSession and its parts). A session is one place's set of
// saved mechanisms under a stable namespaced id ("forts:<fort>", "dungeonsystems:demo-v1"); every mechanism keeps a
// plain record, so the session's records are its save, its room memory and what goes to other players. Nodes come
// from dsScene.js; everything the game does (sound, words, damage, the player's numbers) comes in through `env`.
//
// env: {
//   scene, rng(): 0..1, level(): number, say(text, seconds?), message(text), play(sound, pos, volume?),
//   player(): { feet, eye, height, radius, grounded, groundKey, health, maxHealth, fatigue, strength, destruction,
//               lockpicking, lockpickChance(difficulty), mode: 'grab'|'steal'|'info'|'talk', jumping },
//   hurtPlayer(n), healPlayer(n), spendFatigue(n), tally(skill), gold(n),
//   foes(): [{ ref, feet, radius, height, alive }], damageFoe(ref, n, { fromPlayer, at }),
//   raycast(origin, dir, max): { dist, key } | null,
//   changed(sessionId, recordId): the record changed here (the host sends it to the room),
// }

import {
  validId, finite, MAX_SESSIONS, MAX_RECORDS, motionConfig, motionState, motionOpen, motionOpenPermanently, motionMoveTo,
  motionToggle, motionStop, motionStep, motionPeek, delayState, delayStart, delayCancel, delayStep, breakableState,
  breakableDamage, isBroken, triggerTry, isLocked, combinationConfig, combinationState, combinationTurn, chargeState,
  fountainDrink, hazardStep, EPS,
} from './dsLaw.js';
import { barricadeSpellChance, barricadePry, barricadeOpens, explosionHits, dsDamage } from './dsChecks.js';

const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

/** Words the player reads (English; the host passes them through t()). */
export const DS_WORDS = Object.freeze({
  planks: 'Planks are nailed across it.',
  pryHint: ' Break them, pull them off (Grab) or draw the nails (Steal).',
  spellBlast: 'The spell blasts the planks apart.',
  spellHold: 'The spell scorches the planks, but they hold.',
  tired: 'You are too tired to pull at the planks.',
  pulled: 'You wrench the planks free.',
  strain: 'You strain, but the planks hold.',
  wait: 'You cannot work these nails loose yet.',
  nails: 'You fail to draw the nails.',
  picked: 'You draw the nails and the planks fall away.',
  locked: 'It is locked.',
  secret: 'You found a secret place! ({0} of {1})',
  drink: 'You drink from the fountain and feel refreshed.',
  full: 'You are not thirsty.',
  dry: 'The fountain is dry.',
  manned: 'The ballista is manned.',
});

/**
 * The library's root: one per game. Holds every open session, the nodes players can use or strike, and the
 * projectiles in flight.
 * @param {any} env
 */
export function createDungeonSystems(env) {
  const sessions = new Map();
  /** node id -> { use?(mode), attack?(kind), spell?(), name?, reach? } */
  const handlers = new Map();
  const projectiles = [];
  const players = { ladder: null, ballista: null };
  const words = (k) => (env.words?.(k, DS_WORDS[k]) ?? DS_WORDS[k]);

  function handlerOf(node) {
    let h = handlers.get(node.id);
    if (!h) { h = {}; handlers.set(node.id, h); }
    return h;
  }

  /** Opens (or re-opens) a session; `saved` is its records as saved or remembered. */
  function open(id, saved = null) {
    if (!validId(id, 200)) throw new Error('A dungeon session needs a stable namespaced ID.');
    if (sessions.has(id)) sessions.get(id).close();
    if (sessions.size >= MAX_SESSIONS) throw new Error('Dungeon Systems session limit reached.');
    const s = makeSession(id, saved && typeof saved === 'object' ? clone(saved) : {});
    sessions.set(id, s);
    return s;
  }

  // ── a session ──────────────────────────────────────────────────────────────────────────────────────────────────
  function makeSession(id, records) {
    const scene = env.scene;
    const restorers = new Map();   // record id -> [fn(remote)]
    const tickers = [];             // fn(dt, body)
    const owned = [];               // nodes the session made, destroyed on close
    const ids = new Set();
    const secrets = [];
    let secretFound = null;

    const record = (rid) => {
      if (!validId(rid)) throw new Error('A mechanism needs a stable ID.');
      if (!records[rid]) {
        if (Object.keys(records).length >= MAX_RECORDS) throw new Error('Dungeon mechanism limit reached.');
        records[rid] = {};
      }
      return records[rid];
    };
    const claim = (rid, kind) => { const k = `${kind}:${rid}`; if (ids.has(k)) throw new Error(`Duplicate ${kind} ID: ${rid}`); ids.add(k); };
    const changed = (rid) => env.changed?.(id, rid);
    const onRestore = (rid, fn) => { (restorers.get(rid) ?? restorers.set(rid, []).get(rid)).push(fn); };
    const say = (t, secs) => { if (t) env.say?.(t, secs); };
    const node = (name, parent = null) => { const n = scene.node(name, parent); if (!parent) owned.push(n); return n; };

    // --- movers ----------------------------------------------------------------------------------------------------
    /** A saved scalar channel: apply(v) shows it; blocked() says a body is in the way. */
    function addMover(rid, { start = 0, end, speed, hold = 0, autoReturn = false, apply, blocked = null, initiallyAtEnd = false, reverseOnBlockedOutbound = false }) {
      claim(rid, 'mover');
      if (typeof apply !== 'function') throw new Error('A mover needs an apply callback.');
      const cfg = motionConfig({ start, end, speed, hold, autoReturn, initiallyAtEnd, reverseOnBlockedOutbound });
      const rec = record(rid);
      rec.motion = motionState(cfg, rec.motion);
      const ev = { started: [], stopped: [] };
      const fire = (k) => { for (const f of ev[k]) f(); };
      const m = {
        id: rid, cfg,
        get state() { return records[rid].motion; },
        on(k, f) { ev[k].push(f); return m; },
        open() { motionOpen(cfg, m.state); changed(rid); fire('started'); },
        openPermanently() { motionOpenPermanently(cfg, m.state); changed(rid); fire('started'); },
        toggle() { motionToggle(cfg, m.state); changed(rid); fire('started'); },
        moveTo(target, sp) { motionMoveTo(cfg, m.state, target, sp); changed(rid); fire('started'); },
        stop() { motionStop(cfg, m.state); changed(rid); },
        advance(dt) {
          const s = m.state, moving = s.moving, target = s.target;
          if (motionStep(cfg, s, dt, !!(blocked && blocked()))) apply(s.value);
          if ((!moving && s.moving) || (cfg.reverseOnBlockedOutbound && moving && target !== s.target)) fire('started');
          if (moving && !s.moving) fire('stopped');
        },
      };
      apply(rec.motion.value);
      onRestore(rid, () => { records[rid].motion = motionState(cfg, records[rid].motion); apply(records[rid].motion.value); });
      tickers.push((dt) => m.advance(dt));
      return m;
    }

    // --- triggers --------------------------------------------------------------------------------------------------
    /** Use (Activate) on a node runs `action`; once, locks and a condition as the mod's DungeonTrigger. */
    function addTrigger(target, rid, { once = false, action, condition = null, lockedByDefault = false, refusedMessage = '', name = '', onRefused = null, attack = false } = /** @type {any} */ ({})) {
      claim(rid, 'trigger');
      if (typeof action !== 'function') throw new Error('A trigger needs an action.');
      record(rid);
      const t = {
        id: rid, enabled: true, byAttack: false, refusedMessage,
        get used() { return !!records[rid].used; },
        get locked() { return isLocked(records[rid], lockedByDefault); },
        lock() { records[rid].lock = { locked: true }; changed(rid); },
        unlock() { records[rid].lock = { locked: false }; changed(rid); },
        tryActivate() {
          const r = triggerTry(records[rid], { once, lockedByDefault, enabled: t.enabled, condition: condition ? !!condition() : true });
          if (r === null) return false;
          if (r === 'refused') { onRefused?.(); say(t.refusedMessage); return false; }
          action(); records[rid].used = true; changed(rid); return true;
        },
      };
      if (target) {
        const h = handlerOf(target);
        h.use = () => t.tryActivate();
        if (name) h.name = name;
        if (attack) h.attack = () => { t.byAttack = true; try { t.tryActivate(); } finally { t.byAttack = false; } };
      }
      return t;
    }
    /** Use, a weapon blow, an arrow or a bolt all run it (DungeonAttackRelay). */
    const addAttackTrigger = (target, rid, opts) => addTrigger(target, rid, { ...opts, attack: true });
    /** Refused until unlocked; the lock is saved. */
    const addLockedTrigger = (target, rid, opts) => addTrigger(target, rid, { refusedMessage: words('locked'), ...opts, lockedByDefault: true });

    // --- delays ----------------------------------------------------------------------------------------------------
    function addDelay(rid, seconds, action) {
      claim(rid, 'delay');
      if (!finite(seconds) || seconds <= 0 || typeof action !== 'function') throw new Error('A delay needs positive finite seconds and an action.');
      const rec = record(rid);
      rec.delay = delayState(seconds, rec.delay);
      const d = {
        id: rid,
        get state() { return records[rid].delay; },
        startCountdown() { if (!d.state.running) { delayStart(seconds, d.state); changed(rid); } },
        cancel() { delayCancel(d.state); changed(rid); },
      };
      onRestore(rid, () => { records[rid].delay = delayState(seconds, records[rid].delay); });
      tickers.push((dt) => { if (delayStep(d.state, dt)) action(); });
      return d;
    }

    // --- breakables ------------------------------------------------------------------------------------------------
    /** A node that gives way after `durability` blows; its record keeps the hits left. */
    function addBreakable(intact, rid, durability) {
      claim(rid, 'breakable');
      const rec = record(rid);
      rec.breakable = breakableState(durability, rec.breakable);
      const ev = { broken: [], hit: [] };
      const b = {
        id: rid, node: intact,
        get state() { return records[rid].breakable; },
        get isBroken() { return isBroken(b.state); },
        on(k, f) { ev[k].push(f); return b; },
        damage(n = 1) {
          const r = breakableDamage(b.state, n);
          if (!r) return false;
          changed(rid);
          if (r === 'broken') { intact.setActive(false); for (const f of ev.broken) f(false); } else for (const f of ev.hit) f();
          return true;
        },
        spell: null,
      };
      intact.setActive(!b.isBroken);
      onRestore(rid, (remote) => {
        const was = intact.active;
        records[rid].breakable = breakableState(durability, records[rid].breakable);
        intact.setActive(!b.isBroken);
        if (remote && was && b.isBroken) for (const f of ev.broken) f(true);
      });
      const h = handlerOf(intact);
      h.attack = (kind) => { if (kind === 'spell' && b.spell) b.spell(); else b.damage(); };
      return b;
    }

    /** Nailed planks: blows, a Destruction spell, a Strength pull (Grab) or the nails drawn (Steal). */
    function addBarricade(plank, rid, { hits = 3, lockDifficulty = 8, description = words('planks'), difficulty = 0 } = {}) {
      const b = addBreakable(plank, rid, hits);
      b.on('broken', () => { env.debris?.(plank); env.play?.('plank-break', plank.point([0, 1, 0])); });
      b.on('hit', () => env.play?.('plank-hit', plank.point([0, 1, 0])));
      b.spell = () => {
        if (b.isBroken) return;
        const p = env.player();
        if (env.rng() * 100 < barricadeSpellChance(p.destruction, difficulty)) { b.damage(b.state.remaining); say(words('spellBlast')); } else say(words('spellHold'));
      };
      let failedSkill = -1;
      addTrigger(plank, `${rid}-pry`, {
        action: () => {
          if (b.isBroken) return;
          const p = env.player();
          const r = barricadePry(p.mode, p, env.rng() * 100, { difficulty, lockDifficulty, lastFailedSkill: failedSkill });
          if (r.fatigue) env.spendFatigue?.(r.fatigue);
          if (r.tally) env.tally?.('lockpicking');
          if (r.failedSkill !== undefined) failedSkill = r.failedSkill;
          if (barricadeOpens(r.result)) b.damage(b.state.remaining);
          say(r.result === 'describe' ? description + words('pryHint') : words(r.result));
        },
      });
      return b;
    }

    // --- platforms -------------------------------------------------------------------------------------------------
    /** A node that travels `displacement` (world metres) at `speed`, carrying whoever stands on it. */
    function addPlatform(rid, group, displacement, speed) {
      const dist = len(displacement);
      if (!(dist >= 0.001) || !(speed > 0)) throw new Error('A platform needs finite nonzero travel and positive finite speed.');
      return platform(rid, group, { end: dist, speed, displacement });
    }
    /** A node that yaws `degrees` about its own origin (sign sets the way), carrying whoever stands on it. */
    function addRotatingPlatform(rid, group, degrees, speed) {
      if (!finite(degrees) || Math.abs(degrees) < 0.01 || Math.abs(degrees) > 360 || !(speed > 0)) throw new Error('A rotating platform needs a turn of 0.01-360 degrees and positive speed.');
      return platform(rid, group, { end: Math.abs(degrees), speed, yaw: degrees });
    }
    function platform(rid, group, { end, speed, displacement = null, yaw = 0 }) {
      claim(rid, 'platform');
      const cfg = motionConfig({ start: 0, end, speed });
      const rec = record(rid);
      rec.motion = motionState(cfg, rec.motion);
      const origin = [...group.pos], turn0 = [...group.euler];
      const local = displacement && group.parent ? group.parent.toLocal(displacement).map((v, i) => v - group.parent.toLocal([0, 0, 0])[i]) : displacement;
      const pose = (v) => {
        if (yaw) group.turn(turn0[0], turn0[1] + Math.sign(yaw) * v, turn0[2]);
        else group.at(origin[0] + local[0] * v / end, origin[1] + local[1] * v / end, origin[2] + local[2] * v / end);
      };
      const p = {
        id: rid, node: group, cfg,
        get state() { return records[rid].motion; },
        toggle() { motionToggle(cfg, p.state); changed(rid); },
        moveTo(target, sp = speed) { motionMoveTo(cfg, p.state, target, sp); changed(rid); },
        stop() { motionStop(cfg, p.state); changed(rid); },
        open() { motionOpen(cfg, p.state); changed(rid); },
      };
      pose(rec.motion.value);
      onRestore(rid, () => { records[rid].motion = motionState(cfg, records[rid].motion); pose(records[rid].motion.value); });
      tickers.push((dt) => {
        const s = p.state;
        if (!s.moving || dt <= 0) return;
        const v0 = s.value, v1 = motionPeek(cfg, s, dt);
        const m0 = group.worldMatrix();
        pose(v1);
        const m1 = group.worldMatrix();
        const ok = env.carry ? env.carry(group, m0, m1, (t) => { pose(v0 + (v1 - v0) * t); return group.worldMatrix(); }) : 1;
        if (ok >= 1) { motionStep(cfg, s, dt); pose(s.value); return; }
        // Held by a pinned body: stand at the last clear pose, try again next frame.
        pose(v0 + (v1 - v0) * Math.max(0, ok));
        s.value = v0 + (v1 - v0) * Math.max(0, ok);
      });
      return p;
    }

    // --- split doors -----------------------------------------------------------------------------------------------
    /** Leaves that share one saved 0..1 motion; offsets are parent-local. Closing reverses while someone is in the doorway. */
    function addSplitDoor(rid, leaves, openOffsets, metresPerSecond, hold, autoReturn = true) {
      if (!leaves?.length || leaves.length > 16 || leaves.length !== openOffsets?.length) throw new Error('A split door needs 1-16 leaves with one open offset each.');
      const closed = leaves.map((l) => [...l.pos]);
      const longest = Math.max(...openOffsets.map(len));
      if (!(longest > 0) || !(metresPerSecond > 0)) throw new Error('A split door needs a nonzero offset and positive speed.');
      let doorway = null;
      let mover = null;
      const occupied = () => {
        if (!mover || mover.state.value <= 0) return false;
        doorway ??= leaves.reduce((acc, l) => { const b = l.aabb(); return acc ? { min: acc.min.map((v, i) => Math.min(v, b.min[i])), max: acc.max.map((v, i) => Math.max(v, b.max[i])) } : b; }, null);
        return bodyInBox(doorway);
      };
      mover = addMover(rid, {
        start: 0, end: 1, speed: metresPerSecond / longest, hold, autoReturn, blocked: occupied,
        apply: (v) => leaves.forEach((l, i) => l.at(closed[i][0] + openOffsets[i][0] * v, closed[i][1] + openOffsets[i][1] * v, closed[i][2] + openOffsets[i][2] * v)),
      });
      return mover;
    }
    /** Is the player or a living foe inside a world box (shrunk a little)? */
    function bodyInBox(b, shrink = 0.02) {
      const inside = (feet, r, h) => feet[0] + r > b.min[0] + shrink && feet[0] - r < b.max[0] - shrink && feet[2] + r > b.min[2] + shrink && feet[2] - r < b.max[2] - shrink &&
        feet[1] + h > b.min[1] + shrink && feet[1] < b.max[1] - shrink;
      const p = env.player();
      if (p && inside(p.feet, p.radius ?? 0.35, p.height ?? 1.8)) return true;
      for (const f of env.foes?.() ?? []) if (f.alive && inside(f.feet, f.radius ?? 0.4, f.height ?? 1.8)) return true;
      return false;
    }

    // --- combinations and statues ----------------------------------------------------------------------------------
    /** Each Use advances one dial; matching all solves once and freezes them. turned(dial, position, restoring). */
    function addCombination(rid, dials, positions, solution, solved, turned = null, start = null) {
      claim(rid, 'combination');
      const cfg = combinationConfig({ dials: dials?.length ?? 0, positions, solution, start });
      const rec = record(rid);
      rec.combination = combinationState(cfg, rec.combination);
      const c = {
        id: rid, cfg,
        get state() { return records[rid].combination; },
        get isSolved() { return c.state.solved; },
        dials: [],
        turn(dial) {
          const r = combinationTurn(cfg, c.state, dial);
          if (!r) return false;
          changed(rid);
          turned?.(dial, c.state.positions[dial], false);
          if (r === 'solved') solved();
          return true;
        },
      };
      const show = (restoring) => c.state.positions.forEach((p, i) => turned?.(i, p, restoring));
      show(true);
      onRestore(rid, (remote) => {
        const before = c.state.solved;
        records[rid].combination = combinationState(cfg, records[rid].combination);
        show(!remote);
        if (remote && !before && c.state.solved) solved({ remote: true });
      });
      dials.forEach((d, i) => c.dials.push(addTrigger(d, `${rid}/dial${i}`, { action: () => c.turn(i), condition: () => !c.isSolved })));
      return c;
    }
    /** Statues that turn 360/facings degrees per Use, smoothly; solved when all face their targets. */
    function addStatuePuzzle(rid, statues, facings, solution, solved, start = null) {
      const turners = statues.map((s) => ({ node: s, base: [...s.euler], shown: 0, target: 0 }));
      tickers.push((dt) => {
        for (const t of turners) {
          if (t.shown === t.target) continue;
          t.shown = Math.min(t.target, t.shown + 180 * dt);
          t.node.turn(t.base[0], t.base[1] + t.shown, t.base[2]);
        }
      });
      return addCombination(rid, statues, facings, solution, solved, (dial, position, restoring) => {
        const t = turners[dial], deg = position * 360 / facings;
        if (restoring) { t.shown = t.target = deg; t.node.turn(t.base[0], t.base[1] + deg, t.base[2]); return; }
        t.target += (((deg - t.target) % 360) + 360) % 360;
        env.play?.('grind', statues[dial].point([0, 1, 0]));
      }, start);
    }

    // --- plates, secrets, collapsing floors ------------------------------------------------------------------------
    /** Standing on the plate fires the trigger, once per step on; enemies set it off too unless playerOnly. */
    function addTouchplate(plate, rid, { once = false, action, condition = null, playerOnly = false } = /** @type {any} */ ({})) {
      const t = addTrigger(null, rid, { once, action, condition });
      let standing = false, primed = false;
      const plateState = { lastActor: null };
      tickers.push(() => {
        const now = plate.activeInHierarchy() && standingOn(plate, playerOnly, plateState);
        if (now && !standing && primed) t.tryActivate();
        standing = now; primed = true;   // the first look only observes, so a load onto a plate does not fire
      });
      t.plate = plate;
      t.lastActor = () => plateState.lastActor;
      return t;
    }
    function standingOn(plate, playerOnly, st) {
      const p = env.player();
      st.lastActor = null;
      if (p && p.grounded && p.groundKey === plate.key) { st.lastActor = 'player'; return true; }
      if (playerOnly || !systems.enemiesTrigger) return false;
      const b = plate.aabb();
      for (const f of env.foes?.() ?? []) {
        if (!f.alive) continue;
        if (f.feet[0] > b.min[0] && f.feet[0] < b.max[0] && f.feet[2] > b.min[2] && f.feet[2] < b.max[2] && Math.abs(f.feet[1] - b.max[1]) < 0.35) { st.lastActor = f.ref; return true; }
      }
      return false;
    }
    /** A one-use plate counted by secretsFound/secretsTotal. */
    function addSecret(floor, rid, message = words('secret')) {
      const t = addTouchplate(floor, rid, {
        once: true, playerOnly: true,
        action: () => {
          const found = secrets.filter((x) => x.used).length + 1;
          say(message.replace('{0}', String(found)).replace('{1}', String(secrets.length)));
          secretFound?.(found, secrets.length);
        },
      });
      secrets.push(t);
      return t;
    }
    /** Stepping on it arms a saved delay; at the end the floor falls away (saved). */
    function addCollapsingFloor(rid, floor, seconds) {
      claim(rid, 'collapse');
      const rest = [...floor.pos];
      const ev = [];
      const c = { id: rid, node: floor, on(_k, f) { ev.push(f); return c; }, get collapsed() { return fallen.used; } };
      const fallen = addTrigger(null, rid, { once: true, action: () => fall(false) });
      const fall = (remote) => { floor.at(...rest); floor.setActive(false); env.debris?.(floor); for (const f of ev) f(remote); };
      const delay = addDelay(`${rid}/delay`, seconds, () => fallen.tryActivate());
      addTouchplate(floor, `${rid}/plate`, { once: true, action: () => delay.startCountdown() });
      floor.setActive(!fallen.used);
      onRestore(rid, (remote) => { const was = floor.active; floor.setActive(!fallen.used); if (remote && was && fallen.used) { floor.setActive(true); fall(true); } });
      tickers.push(() => {
        if (!floor.active) return;
        const k = delay.state.running ? 0.03 : 0;
        floor.at(rest[0] + (env.rng() - 0.5) * 2 * k, rest[1] + (env.rng() - 0.5) * 2 * k, rest[2] + (env.rng() - 0.5) * 2 * k);
      });
      c.delay = delay; c.fallen = fallen;
      return c;
    }

    // --- fountains, hazards, flows ---------------------------------------------------------------------------------
    function addFountain(basin, rid, charges, healPerUse, { drink = words('drink'), full = words('full'), dry = words('dry') } = {}) {
      claim(rid, 'fountain');
      const rec = record(rid);
      rec.charges = chargeState(charges, rec.charges);
      const ev = [];
      const f = {
        id: rid,
        get remaining() { return records[rid].charges.remaining; },
        on(_k, fn) { ev.push(fn); return f; },
      };
      onRestore(rid, () => { records[rid].charges = chargeState(charges, records[rid].charges); if (f.remaining === 0) for (const fn of ev) fn(true); });
      f.trigger = addTrigger(basin, rid, {
        action: () => {
          const p = env.player();
          const r = fountainDrink(records[rid].charges, healPerUse, p.health, p.maxHealth);
          if (r.result !== 'drink') { say(r.result === 'dry' ? dry : full); return; }
          env.healPlayer?.(r.heal); changed(rid); say(drink);
          if (r.dried) for (const fn of ev) fn(false);
        },
      });
      return f;
    }
    /** Damage every `interval` seconds while exposed() (DungeonHazard). */
    function addHazard(interval, exposed, damage) {
      if (!(interval > 0) || typeof exposed !== 'function' || typeof damage !== 'function') throw new Error('A hazard needs a positive interval, an exposure check and a damage callback.');
      const h = {};
      tickers.push((dt) => { for (let n = hazardStep(h, interval, !!exposed(), dt); n > 0; n--) damage(); });
      return h;
    }
    /** Moves the player by velocity while exposed() (DungeonFlow). */
    function addFlow(velocity, exposed, move) {
      tickers.push((dt) => { if (exposed()) move([velocity[0] * dt, velocity[1] * dt, velocity[2] * dt]); });
    }

    // --- secrets bookkeeping, ticking, sync ------------------------------------------------------------------------
    function tick(dt, body) { for (const f of tickers) f(dt, body); }
    /** Another player's records (or a restored save): each replaces ours and its mechanism shows it. */
    function applyRecords(recs, remote = true) {
      let n = 0;
      for (const [rid, rec] of Object.entries(recs ?? {})) {
        if (!validId(rid) || !rec || typeof rec !== 'object') continue;
        const before = records[rid];
        records[rid] = clone(rec);
        try { for (const f of restorers.get(rid) ?? []) f(remote); n++; } catch { records[rid] = before; for (const f of restorers.get(rid) ?? []) { try { f(false); } catch { /* keep ours */ } } }
      }
      return n;
    }
    function close() {
      for (const n of owned) n.destroy();
      owned.length = 0;
      sessions.delete(id);
    }

    const self = {
      id, record, records: () => records, snapshot: () => clone(records),
      node, addMover, addTrigger, addAttackTrigger, addLockedTrigger, addDelay, addBreakable, addBarricade,
      addPlatform, addRotatingPlatform, addSplitDoor, addCombination, addStatuePuzzle, addTouchplate, addSecret,
      addCollapsingFloor, addFountain, addHazard, addFlow, bodyInBox,
      addTurret: (n, opts) => addTurret(n, opts), addQuake: (n, opts) => addQuake(n, opts, tickers),
      explode: (pos, radius, damage, opts) => explode(pos, radius, damage, opts),
      get secretsFound() { return secrets.filter((x) => x.used).length; },
      get secretsTotal() { return secrets.length; },
      onSecretFound(f) { secretFound = f; },
      tick, applyRecords, close, onRestore, changed, tickers, claim, handlerOf, words,
    };
    // Parts added by dsPlayer.js and dsBuild.js (addLadder, addBallista, addWindow, addFlag, ...): f(session, ...args).
    for (const [k, f] of Object.entries(systems.extras)) /** @type {any} */ (self)[k] = (...a) => f(self, ...a);
    return self;
  }

  // ── shared pieces ──────────────────────────────────────────────────────────────────────────────────────────────

  /** Physical damage with distance falloff and wall occlusion (DungeonExplosion.Detonate). Returns the hits. */
  function explode(pos, radius, damage, { source = null, includeSource = false, fromPlayer = false } = {}) {
    const p = env.player();
    const bodies = [];
    if (p && p.health > 0) bodies.push({ id: 'player', x: p.feet[0], y: p.feet[1], z: p.feet[2], r: p.radius ?? 0.35, h: p.height ?? 1.8, alive: true, source: source === 'player' });
    const foes = env.foes?.() ?? [];
    foes.forEach((f, i) => bodies.push({ id: i, x: f.feet[0], y: f.feet[1], z: f.feet[2], r: f.radius ?? 0.4, h: f.height ?? 1.8, alive: f.alive, source: source === f.ref }));
    const blocked = (a, b) => {
      const d = sub([b.x, b.y, b.z], [a.x, a.y, a.z]), l = len(d);
      if (l < 1e-3) return false;
      const hit = env.raycast?.([a.x, a.y, a.z], [d[0] / l, d[1] / l, d[2] / l], l);
      return !!hit && Number.isFinite(hit.dist) && hit.dist < l - 0.05;
    };
    const hits = explosionHits({ x: pos[0], y: pos[1], z: pos[2] }, radius, damage, bodies, blocked, { includeSource });
    for (const h of hits) {
      if (h.id === 'player') env.hurtPlayer?.(h.amount);
      else env.damageFoe?.(foes[h.id].ref, h.amount, { fromPlayer, at: pos });
    }
    return hits;
  }

  /** A swept projectile (dart, bolt, debris). Not saved. */
  function launch({ pos, vel, gravity = 0, radius = 0.08, damage = 0, life = 3, linger = 0, source = null, node = null, strikes = false, align = false, fromPlayer = false, onHit = null }) {
    const p = { pos: [...pos], vel: [...vel], gravity, radius, damage, life, linger, source, node, strikes, align, fromPlayer, onHit, landed: false, dead: false };
    projectiles.push(p);
    if (node) place(p);
    return p;
  }
  function place(p) {
    if (!p.node) return;
    p.node.at(...p.pos);
    if (p.align) {
      const h = Math.hypot(p.vel[0], p.vel[2]);
      p.node.turn(-Math.atan2(p.vel[1], h) * 180 / Math.PI, Math.atan2(p.vel[0], p.vel[2]) * 180 / Math.PI, 0);
    }
  }
  function stepProjectiles(dt) {
    for (const p of projectiles) {
      if (p.dead) continue;
      if (p.landed) { p.linger -= dt; if (p.linger <= 0) p.dead = true; continue; }
      p.life -= dt;
      if (p.life <= 0) { p.dead = true; continue; }
      p.vel[1] -= p.gravity * dt;
      const d = [p.vel[0] * dt, p.vel[1] * dt, p.vel[2] * dt], l = len(d);
      if (l <= 0) continue;
      const dir = [d[0] / l, d[1] / l, d[2] / l];
      // Bodies first: the player and the foes along the sweep.
      const body = sweepBodies(p, dir, l);
      const wall = env.raycast?.(p.pos, dir, l + p.radius);
      const wallD = wall && Number.isFinite(wall.dist) ? Math.max(0, wall.dist - p.radius) : Infinity;
      if (body && body.d <= wallD) {
        if (body.who === 'player') { if (p.damage > 0) env.hurtPlayer?.(p.damage); }
        else if (p.damage > 0) env.damageFoe?.(body.who, p.damage, { fromPlayer: p.fromPlayer, at: p.pos });
        p.onHit?.(body.who);
        p.dead = true; continue;
      }
      if (wallD <= l) {
        p.pos = [p.pos[0] + dir[0] * wallD, p.pos[1] + dir[1] * wallD, p.pos[2] + dir[2] * wallD];
        place(p);
        if (p.strikes && wall?.key) systems.strikeKey(wall.key, 'bolt');
        p.onWall?.(p.pos);
        if (p.linger > 0) p.landed = true; else p.dead = true;
        continue;
      }
      p.pos = [p.pos[0] + d[0], p.pos[1] + d[1], p.pos[2] + d[2]];
      place(p);
    }
    for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].dead) { projectiles[i].node?.destroy(); projectiles.splice(i, 1); }
  }
  function sweepBodies(p, dir, l) {
    let best = null;
    const test = (feet, r, h, who) => {
      // Closest approach of the sweep segment to the body's vertical axis.
      const cx = feet[0] - p.pos[0], cz = feet[2] - p.pos[2];
      const flat = Math.hypot(dir[0], dir[2]);
      const t = flat > 1e-6 ? Math.max(0, Math.min(l, (cx * dir[0] + cz * dir[2]) / (flat * flat))) : 0;
      const x = p.pos[0] + dir[0] * t, y = p.pos[1] + dir[1] * t, z = p.pos[2] + dir[2] * t;
      if (Math.hypot(feet[0] - x, feet[2] - z) > r + p.radius || y < feet[1] - p.radius || y > feet[1] + h + p.radius) return;
      if (!best || t < best.d) best = { d: t, who };
    };
    const pl = env.player();
    if (pl && p.source !== 'player' && pl.health > 0) test(pl.feet, pl.radius ?? 0.35, pl.height ?? 1.8, 'player');
    for (const f of env.foes?.() ?? []) if (f.alive && f.ref !== p.source) test(f.feet, f.radius ?? 0.4, f.height ?? 1.8, f.ref);
    return best;
  }

  /** A wall shooter (Duke's): fire() along its forward, fireAt(point), fireAtPlayer(). */
  function addTurret(mount, { damage = 'dart', speed = 18, range = 20 } = {}) {
    const shot = (dir) => {
      const l = len(dir); if (l < 1e-3) return null;
      const from = mount.point([0, 0, 0]);
      const n = env.scene.node('dart');
      n.box([0, 0, 0], [0.04, 0.04, 0.3], 'rust', { solid: false });
      const amount = typeof damage === 'number' ? damage : dsDamage(damage, env.level(), env.rng);
      return launch({ pos: from, vel: dir.map((v) => v / l * speed), radius: 0.08, damage: amount, life: range / speed, node: n, align: true, source: mount });
    };
    return {
      fire: () => shot(mount.dir([0, 0, 1])),
      fireAt: (pt) => shot(sub(pt, mount.point([0, 0, 0]))),
      fireAtPlayer: () => { const p = env.player(); return shot(sub([p.feet[0], p.feet[1] + (p.height ?? 1.8) / 2, p.feet[2]], mount.point([0, 0, 0]))); },
    };
  }

  /** Earthquake: shake while active plus stones falling from the top of a box centred on the node. */
  function addQuake(centre, { area = [10, 0.6, 10], damage = 'debris', rate = 5 } = {}, tickers) {
    let remaining = 0, spawn = 0, degrees = 0, shook = 0;
    const q = {
      get active() { return remaining > 0; },
      begin(seconds, shakeDegrees = 2) { remaining = Math.max(remaining, seconds); degrees = Math.min(10, Math.max(0, shakeDegrees)); },
      stop() { remaining = 0; spawn = 0; },
      get shake() { return remaining > 0 ? degrees : 0; },
    };
    tickers.push((dt) => {
      if (!q.active) return;
      remaining = Math.max(0, remaining - dt);
      spawn += rate * dt;
      for (; spawn >= 1; spawn--) {
        const s = 0.15 + env.rng() * 0.2;
        const at = centre.point([(env.rng() - 0.5) * area[0], area[1] / 2, (env.rng() - 0.5) * area[2]]);
        const n = env.scene.node('debris');
        n.box([0, 0, 0], [s, s, s], 'stoneAlt', { solid: false });
        n.turn(env.rng() * 360, env.rng() * 360, 0);
        const amount = typeof damage === 'number' ? damage : dsDamage(damage, env.level(), env.rng);
        launch({ pos: at, vel: [0, 0, 0], gravity: 9.8, radius: 0.12, damage: amount, life: 6, linger: 3, node: n });
      }
      if (!q.active) spawn = 0;
      shook -= dt;
      if (q.active && shook <= 0) { env.shake?.(q.shake); shook = 0.6; }
    });
    return q;
  }

  // ── the host's doors ───────────────────────────────────────────────────────────────────────────────────────────
  const systems = {
    enemiesTrigger: true,
    open,
    sessions: () => [...sessions.values()],
    session: (id) => sessions.get(id) ?? null,
    explode, launch, players, handlers,
    /** Advances every session and the projectiles. body: the walking player's motor, or null. */
    tick(dt, body) {
      if (!(dt > 0)) return;
      for (const s of sessions.values()) s.tick(dt, body);
      stepProjectiles(dt);
    },
    /** A press on a node's key: true when something answered. */
    use(key, mode) {
      const n = env.scene.byKey(key); const h = n && handlers.get(n.id);
      if (!h?.use) return false;
      h.use(mode);
      return true;
    },
    /** A blow, an arrow, a bolt or a spell on a node's key. */
    strikeKey(key, kind = 'melee') {
      const n = env.scene.byKey(key); const h = n && handlers.get(n.id);
      if (!h?.attack || !n.activeInHierarchy()) return false;
      h.attack(kind);
      return true;
    },
    nameOf(key) { const n = env.scene.byKey(key); return (n && handlers.get(n.id)?.name) || null; },
    /** Use targets: every live node with a use handler (seen from `distance`, pressed within `reach`). */
    targets(distance, reach) {
      const out = [];
      for (const [nid, h] of handlers) {
        if (!h.use) continue;
        const n = env.scene.get(nid);
        if (!n || !n.activeInHierarchy() || !n.solid) continue;
        out.push({ key: n.key, aabb: n.aabb(), distance, reach: h.reach ?? reach, meshCollider: true });
      }
      return out;
    },
    /** Every session's records, keyed by session id (the save and the room's memory). */
    memory() { const o = {}; for (const s of sessions.values()) o[s.id] = s.snapshot(); return o; },
    /** Applies saved or remembered records to the sessions open now; the rest wait for their session. */
    restore(memory, remote = false) {
      let n = 0;
      for (const [sid, recs] of Object.entries(memory ?? {})) { const s = sessions.get(sid); if (s) n += s.applyRecords(recs, remote); }
      return n;
    },
    dispose() { for (const s of [...sessions.values()]) s.close(); for (const p of projectiles) p.node?.destroy(); projectiles.length = 0; handlers.clear(); },
    /** Session parts from dsPlayer.js and dsBuild.js, each f(session, ...args). */
    extras: /** @type {Record<string, Function>} */ ({}),
  };
  return systems;
}

export { EPS };
