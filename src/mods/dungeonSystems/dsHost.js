// @ts-check
// Dungeon Systems' seam with a dungeon: the host's values in, the library's doors out, so scenes/dungeonContext.js
// gives one call and one line per door (the frame through actions.update, the targets, the press, the name, the
// blow, the missile, the ballista's trigger, the room's act and its memory, the save).
//
// Off unless the setting `dungeonsystems / Enabled` is on. Then the library is ready for other code (the forts) to
// open sessions on, through host.systems; with `Demo` on as well, the next dungeon entered becomes the Mechanist's
// Trial (dsDemo.js), built far from the dungeon's own blocks.

import { createDungeonSystems } from './dsSession.js';
import { createScene, invertRigid } from './dsScene.js';
import { createArt } from './dsArt.js';
import { installPlayerParts } from './dsPlayer.js';
import { installBuildParts } from './dsBuild.js';
import { buildDemo, DEMO_SESSION } from './dsDemo.js';
import { validDsActs } from '../../net/wire.js';
import { modSetting } from '../modSettings.js';
import { setStepOverride } from '../../player/stepOverride.js';
import { moverSteps, meetBody } from '../../player/moverBody.js';
import { liveStat } from '../../characters/statMods.js';
import { skillValue, tallySkill, SKILLS } from '../../characters/skills.js';
import { interiorLockpickingChance } from '../../world/actionSystem.js';
import { addGoldPieces } from '../../items/inventory.js';
import { t } from '../../ui/textManager.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';

export const VENDOR = 'dungeonsystems';
export const dsEnabled = () => !!modSetting(VENDOR, 'Enabled');
export const dsDemoOn = () => dsEnabled() && !!modSetting(VENDOR, 'Demo');

// The twelve clips the mod ships, recovered from its bundle (vendor/dungeonsystems/Sound).
const IN_BROWSER = typeof window !== 'undefined';
// @ts-ignore - import.meta.glob is Vite's, rewritten at build time
const CLIP_URLS = IN_BROWSER ? import.meta.glob('../../../vendor/dungeonsystems/Sound/*.ogg', { eager: true, query: '?url', import: 'default' }) : {};
export const DS_CLIPS = Object.freeze(['barrel-roll', 'bell-toll', 'caltrop-clink', 'chain-drop', 'earth-crumble', 'glass-shatter', 'plank-break', 'plank-fall', 'plank-hit', 'rope-creak', 'stakes-impale', 'stones-fall']);
export const dsClipKey = (name) => `dungeonsystems:${name}`;
// Named sounds the library plays that the mod took from Daggerfall's own set (DAGGER.SND records).
const CLASSIC = { gears: 25, grind: 24, arrow: 3, door: 25 };
let clipsLoading = null;
function loadClips(audio) {
  if (!audio?.registerSound || !IN_BROWSER) return null;
  clipsLoading ??= Promise.all(DS_CLIPS.map(async (n) => {
    const url = CLIP_URLS[`../../../vendor/dungeonsystems/Sound/${n}.ogg`];
    if (!url) return;
    try { const r = await fetch(url); if (r.ok) await audio.registerSound(dsClipKey(n), new Uint8Array(await r.arrayBuffer())); } catch { /* silent */ }
  }));
  return clipsLoading;
}

const WORDS = {
  planks: () => t('dungeonsystems.planks', 'Planks are nailed across it.'),
  pryHint: () => t('dungeonsystems.pryHint', ' Break them, pull them off (Grab) or pry out the nails (Steal).'),
  spellBlast: () => t('dungeonsystems.spellBlast', 'The spell blasts the planks apart.'),
  spellHold: () => t('dungeonsystems.spellHold', 'The spell scorches the planks, but they hold.'),
  tired: () => t('dungeonsystems.tired', 'You are too tired to pull at the planks.'),
  pulled: () => t('dungeonsystems.pulled', 'You wrench the planks free.'),
  strain: () => t('dungeonsystems.strain', 'You strain, but the planks hold.'),
  wait: () => t('dungeonsystems.wait', 'You cannot work these nails loose yet.'),
  nails: () => t('dungeonsystems.nails', 'You fail to pry out the nails.'),
  picked: () => t('dungeonsystems.picked', 'You pry out the nails and the planks fall away.'),
  locked: () => t('dungeonsystems.locked', 'It is locked.'),
  secret: () => t('dungeonsystems.secret', 'You found a secret place! ({0} of {1})'),
  drink: () => t('dungeonsystems.drink', 'You drink from the fountain and feel refreshed.'),
  full: () => t('dungeonsystems.full', 'You are not thirsty.'),
  dry: () => t('dungeonsystems.dry', 'The fountain is dry.'),
  manned: () => t('dungeonsystems.manned', 'The ballista is still crewed. Deal with its crew first.'),
};

/**
 * @param {{
 *   renderer: any, audio?: any, collider: () => any, dynamicDraws: any[], fx?: any, entity: any, level: () => number,
 *   hurt: (n: number) => void, heal: (n: number) => void, say: (line: string, seconds?: number) => void,
 *   message: (text: string) => void, foes: () => any[], damageFoe: (foe: any, n: number, at: number[]) => void,
 *   place: (feet: number[], yaw?: number) => void, send?: (ds: any) => boolean, sheathe?: (on: boolean) => void,
 *   shake?: (k: number) => void, made?: boolean, keyPrefix?: string,
 * }} h
 */
export function createDungeonSystemsHost(h) {
  if (!dsEnabled()) return null;
  loadClips(h.audio);
  const art = createArt(h.renderer, { hd: Number(modSetting(VENDOR, 'Resolution')) === 1 });
  const scene = createScene({ renderer: h.renderer, collider: h.collider, dynamicDraws: h.dynamicDraws, record: art.record, archive: art.archive, prefix: h.keyPrefix });
  let body = null;            // the walking player's motor, from actions.update
  let clock = 0;
  let lastMode = 'grab';     // the activation mode of the press being answered (Grab, Steal, Info, Talk)
  const dirty = new Map();    // session id -> Set(record id)
  const pending = {};         // records for sessions not open yet (a save, a room's memory)
  const ray = (o, d, max, filter = null) => { const r = h.collider()?.raycastHit?.(o, d, max, filter); return r && Number.isFinite(r.dist) ? r : null; };
  const playerView = () => {
    const e = h.entity, feet = body ? [body.pos[0], body.pos[1], body.pos[2]] : [0, -1e6, 0];
    return {
      feet, eye: [feet[0], feet[1] + 1.6, feet[2]], height: body?.height ?? 1.8, radius: 0.35,
      grounded: !!body?.grounded, groundKey: body?.groundKey ?? null, health: e.health, maxHealth: e.maxHealth, fatigue: e.fatigue,
      strength: liveStat(e, 'strength'), destruction: skillValue(e, SKILLS.Destruction), lockpicking: skillValue(e, SKILLS.Lockpicking),
      lockpickChance: (d) => interiorLockpickingChance(e.level ?? 1, d, skillValue(e, SKILLS.Lockpicking)),
      mode: lastMode,
    };
  };
  const foeView = () => (h.foes() ?? []).filter((f) => f?.ai?.feet).map((f) => ({ ref: f, feet: f.ai.feet, radius: f.ai.radius ?? 0.4, height: f.ai.height ?? 1.8, alive: !f.dead, health: f.entity?.health ?? 0 }));
  const play = (sound, pos, volume = 1) => {
    try {
      const key = typeof sound === 'number' ? sound : CLASSIC[sound] ?? dsClipKey(sound);
      h.audio?.play3d?.(key, pos, volume, { maxDistance: 40 });
    } catch { /* no sound */ }
  };

  const env = {
    scene, art, rng: Math.random, level: h.level, now: () => clock,
    words: (k, english) => WORDS[k]?.() ?? english,
    say: (text, secs) => h.say(text, secs), message: (text) => h.message(text), play,
    player: playerView, motor: () => body,
    hurtPlayer: (n) => h.hurt(n), healPlayer: (n) => h.heal(n),
    spendFatigue: (n) => { h.entity.fatigue = Math.max(0, (h.entity.fatigue ?? 0) - n); },
    tally: () => tallySkill(h.entity, SKILLS.Lockpicking, 1),
    gold: (n) => addGoldPieces(h.entity, n),
    foes: foeView,
    damageFoe: (ref, n, { at }) => h.damageFoe(ref, n, at),
    raycast: (o, d, max) => ray(o, d, max),
    shake: (k) => h.shake?.(k), sheathe: (on) => h.sheathe?.(on),
    flash: (pos, scale) => { try { h.fx?.showImpactFlash?.(379, pos, scale); } catch { /* no flash */ } },
    changed: (sid, rid) => { (dirty.get(sid) ?? dirty.set(sid, new Set()).get(sid)).add(rid); },
    debris: (node, opts) => build.debris(node, opts),
    // A platform's step: carry the body on (or pressed by) whichever solid piece it touches; returns the share of the
    // step that went clear (1 = all of it), as actionSystem._standMover does for the dungeon's own movers.
    carry: (group, m0, m1, poseAt) => {
      const c = h.collider();
      if (!body || !c) return 1;
      const solids = [];
      const walk = (n) => { if (n.solid && n.activeInHierarchy() && !n.solidOff) solids.push(n); for (const k of n.children) walk(k); };
      walk(group);
      if (!solids.length) return 1;
      const inv1 = invertRigid(m1);
      const pick = solids.find((n) => n.key === body.groundKey) ?? solids.find((n) => {
        const rel = scene.mul4(inv1, n.worldMatrix());
        return moverSteps(c, n.key, scene.mul4(m0, rel), n.worldMatrix(), body) > 0;
      });
      if (!pick) return 1;
      const rel = scene.mul4(inv1, pick.worldMatrix());
      const at = (gm) => scene.mul4(gm, rel);
      const w0 = at(m0), w1 = at(m1);
      const place = (m) => scene.placeBucket(pick, m);
      const steps = moverSteps(c, pick.key, w0, w1, body);
      let prev = w0, tPrev = 0;
      for (let k = 1; k <= steps; k++) {
        const tk = k / steps, mk = k === steps ? w1 : at(poseAt(tk));
        if (!meetBody(c, pick.key, prev, mk, body, place)) { place(prev); return tPrev; }
        prev = mk; tPrev = tk;
      }
      place(w1);
      return 1;
    },
  };
  const systems = createDungeonSystems(env);
  systems.snapChance = Number(modSetting(VENDOR, 'SnapChance') ?? 10);
  systems.animateBanners = modSetting(VENDOR, 'AnimateBanners') !== false;
  const players = installPlayerParts(systems, env);
  const build = installBuildParts(systems, env);
  const releaseStep = setStepOverride(players.owner);

  // Sessions opened later pick up what a save or the room remembered for them.
  const open = systems.open;
  systems.open = (id, saved = null) => {
    const s = open(id, saved ?? pending[id] ?? null);
    delete pending[id];
    return s;
  };

  // The demo replaces the walk in: the first frame moves the player from the dungeon's entrance into the chapel, and
  // that entrance is kept in the demo's records (so a save made inside still knows the way back).
  let demo = null, entered = false;
  if (dsDemoOn() && !h.made) {
    demo = buildDemo(systems, env, {
      exit: () => {
        players.release();
        const back = demo?.session.records().entry?.pos;
        if (Array.isArray(back)) h.place(back, null);
      },
      warp: (feet, yaw) => { players.release(); h.place(feet, yaw); },
    });
  }
  function enterDemo() {
    entered = true;
    const at = demo.root.point([0, 0, 0]);
    if (Math.hypot(body.pos[0] - at[0], body.pos[2] - at[2]) < 150) return;   // loaded inside the trial
    const rec = demo.session.record('entry');
    rec.pos = [body.pos[0], body.pos[1] + 0.05, body.pos[2]];
    env.changed(demo.session.id, 'entry');
    h.place(demo.spawn.feet, demo.spawn.yaw);
    h.say(t('dsdemo.welcome', "The Mechanist's Trial. Read the plaques; use or strike the brass levers. The blue doors return you to where you came in."), 8);
  }

  function flush() {
    if (!dirty.size) return;
    const out = {};
    for (const [sid, ids] of dirty) {
      const s = systems.session(sid);
      if (!s) continue;
      const recs = s.records();
      out[sid] = Object.fromEntries([...ids].filter((rid) => recs[rid]).map((rid) => [rid, recs[rid]]));
    }
    dirty.clear();
    if (Object.keys(out).length) h.send?.(out);
  }

  return {
    systems, scene, demo, env, players,
    /** The walking player's motor, as the last frame gave it (the probes read it). */
    body: () => body,
    /** Wraps the host's ActionSystem.update so the platforms move in the same step as the dungeon's movers. */
    wrapUpdate(update) {
      return (dt, player) => {
        body = player ?? null;
        if (demo && !entered && body) enterDemo();
        const r = update(dt, player);
        if (dt > 0) { clock += dt; systems.tick(dt, body); build.tick(dt); }
        scene.commit();
        flush();
        return r;
      };
    },
    /** The spawn the demo wants, once (the host places the player there on entry). */
    spawn: () => demo?.spawn ?? null,
    /** The mechanisms' lights near the player (the host adds them beside the campfires'). */
    lights: () => build.lights(body?.pos, 6),
    targets: () => systems.targets(RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE),
    use: (key, mode) => { lastMode = mode ?? 'grab'; return systems.use(key, mode); },
    hoverName: (key) => systems.nameOf(key),
    /** A swing that met no foe: the first ds piece along the look within reach takes the blow. */
    strike(eye, dir, reach = 2.5) {
      const hit = ray(eye, dir, reach);
      return !!hit?.key && scene.byKey(hit.key) != null && systems.strikeKey(hit.key, 'melee');
    },
    /** A player's arrow or spell that struck a wall at `dist` along `dir` from `pos`. */
    missileHit(pos, dir, dist, kind) {
      const hit = ray(pos, dir, dist + 0.3);
      return !!hit?.key && scene.byKey(hit.key) != null && systems.strikeKey(hit.key, kind);
    },
    /** True when the press was the mounted ballista's (it fires, nothing swings). */
    attackPress(held) {
      const b = players.mounted();
      if (!b) return false;
      if (held) b.fire();
      return true;
    },
    /** Another player's records (an act's `ds`). */
    applyRemote(ds) {
      const ok = validDsActs(ds);
      if (!ok) return 0;
      let n = 0;
      for (const [sid, recs] of Object.entries(ok)) {
        const s = systems.session(sid);
        if (s) n += s.applyRecords(recs, true); else pending[sid] = { ...(pending[sid] ?? {}), ...recs };
      }
      return n;
    },
    /** Every session's records (the save and the room's memory). */
    memory: () => ({ ...pending, ...systems.memory() }),
    restore(mem, remote = false) {
      const ok = validDsActs(mem, { whole: true });
      if (!ok) return 0;
      let n = 0;
      for (const [sid, recs] of Object.entries(ok)) {
        const s = systems.session(sid);
        if (s) n += s.applyRecords(recs, remote); else pending[sid] = recs;
      }
      return n;
    },
    reset() { players.release(); },
    dispose() {
      releaseStep();
      players.release(); players.forget();
      build.dispose();
      systems.dispose();
      scene.dispose();
    },
  };
}

export { DEMO_SESSION };
