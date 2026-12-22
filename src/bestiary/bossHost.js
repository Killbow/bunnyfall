// @ts-check
// The client's hidden bosses: at a boss's site it reads the waking for the local player and asks the relay to wake
// it (`bw`); the one the relay names owner stands the boss, runs its phases (its fight as `kitPhase`, its adds) and
// tells the relay of the kill (`bk`). Every client in the arena runs the arena's hazards on its own player from the
// relay's wake time, and sees the arena's edge; its show (bossShow.js) is cued here and its theme asked for. Wired by one line in bootWorld (scenes/world.js); the game is reached
// only through `deps`. Card: tools/codex/cards/bestiary-hidden-bosses.md.
import { registry } from './registry.js';
import { wakingHolds } from './waking.js';
import { inArena, atSite, phaseAt, hazardsDue } from './arena.js';
import { addKitDraw } from './kitDraws.js';
import { bossSiteNow } from './roams.js';
import { t } from '../ui/textManager.js';

export const BOSS_LOOK_MS = 10_000;    // a client at a site asks the relay for the boss's state this often while it knows none
export const BOSS_WAKE_MS = 5_000;     // and asks to wake it no more often than this
export const BOSS_TICK_MS = 500;       // the waking and the arena are read this often
export const BOSS_EDGE_POINTS = 32;
export const BOSS_EDGE_SIZE = 0.35;    // m, each mark of the edge
export const BOSS_ADDS_R = 3;          // m from the boss its adds stand
export const BOSS_HAZARD_SHARE = 0.05; // a hazard's share of the player's health, unless it names one
export const BOSS_FELL_MS = 10_000;    // a site put to sleep this soon after its kill's receipt shows the fall
const EDGE_ARCHIVE = 9947;             // the kit's orb (bestiary/kitShots.js KIT_SHOT_ARCHIVE)

export const BOSS_TEXT = Object.freeze({
  wakes: (name) => t('bestiary.boss.wakes', '{name} wakes.', { name }),
  awake: (name) => t('bestiary.boss.awake', '{name} is already awake. Fight beside them.', { name }),
  phase: (name) => t('bestiary.boss.phase', '{name} changes its fight.', { name }),
  enter: () => t('bestiary.boss.enter', 'You step into the arena.'),
  hazard: (kind) => (kind === 'water' ? t('bestiary.boss.water', 'The water surges round your feet.')
    : kind === 'rocks' ? t('bestiary.boss.rocks', 'Stones fall from above.')
      : t('bestiary.boss.dark', 'The light gutters out for a moment.')),
  falls: (name) => t('bestiary.boss.falls', '{name} falls.', { name }),
});

/** @typedef {{ mode: string, mapId?: number|null, blockOrigin?: (block: string|number) => number[]|null,
 *   toSite: (scene: number[]) => import('./arena.js').SitePos|null, toScene: (site: any) => number[]|null,
 *   centreWire?: (scene: number[]) => number[]|null }} BossPlace
 * @typedef {{ place: () => BossPlace|null, feet: () => number[]|null, wakingCtx: () => Omit<import('./waking.js').WakingCtx, 'atSite'>,
 *   send: (word: Record<string, unknown>) => boolean, me: () => string|null, spawn: (mobileType: number, at: number[]) => Promise<any>,
 *   hurt: (share: number) => void, say: (text: string) => void, found?: (slug: string) => void, renderer?: any,
 *   show?: { cue: (event: string, file: any, at: number[]|null) => void, theme: (name: string|null) => void },
 *   nameOf?: (file: any) => string, now?: () => number, files?: () => readonly any[], foeNumber?: (foe: any) => number|null }} BossDeps */

/** The switched-on hidden bosses. */
export const hiddenBosses = () => registry.all().filter((f) => registry.bossOn(f));

/** @param {BossDeps} deps */
export function createBossHost(deps) {
  const now = deps.now ?? (() => Date.now());
  const files = deps.files ?? hiddenBosses;
  const nameOf = deps.nameOf ?? ((f) => f.name);
  // The number the room's hits name the boss by: a dungeon's loose stand's (`_ownSeq`, given at its first frame out),
  // else an outdoor foe's (`seq`).
  const foeNumber = deps.foeNumber ?? ((f) => (Number.isInteger(f?._ownSeq) ? f._ownSeq : Number.isInteger(f?.seq) ? f.seq : null));
  /** @type {Map<string, { state: 'unknown'|'asleep'|'awake', owner: string|null, wokeAt: number, lookAt: number, wakeAt: number,
   *   foe: any, standing: boolean, told: boolean, inside: boolean, hz: number, fellAt: number, site: any }>} */
  const sites = new Map();
  let nextTick = 0;
  const cue = (event, file, at) => deps.show?.cue(event, file, at ?? null);
  /** A site's centre in this scene, or null. */
  const centreOf = (file) => { const p = deps.place(); return p ? sceneAt(file, p) : null; };
  const siteOf = (slug) => {
    let s = sites.get(slug);
    if (!s) sites.set(slug, s = { state: 'unknown', owner: null, wokeAt: 0, lookAt: -Infinity, wakeAt: -Infinity, foe: null, standing: false, told: false, inside: false, hz: 0, fellAt: -Infinity, site: null });
    return s;
  };
  // A roaming boss's site moves each day (roams.js); a fight keeps the site it woke at until the boss sleeps.
  const siteFor = (file) => { const s = sites.get(file.slug); return (s?.state === 'awake' && s.site) || bossSiteNow(file, now()); };

  /** Where a site stands in this scene, or null when it is not here. */
  function sceneAt(file, place) {
    const site = siteFor(file);
    if (site.dungeon) {
      if (place.mode !== 'dungeon' || place.mapId !== site.dungeon.mapId) return null;
      const o = place.blockOrigin?.(site.dungeon.block);
      return o ? [o[0] + site.dungeon.at[0], o[1] + site.dungeon.at[1], o[2] + site.dungeon.at[2]] : null;
    }
    return place.mode === 'exterior' ? place.toScene(site) : null;
  }

  /** Where the player stands in a site's own frame: from its block's origin in a dungeon, the world's units outdoors. */
  function posAt(file, place, feet) {
    const site = siteFor(file);
    if (!site.dungeon) return place.toSite(feet);
    const o = place.blockOrigin?.(site.dungeon.block);
    return o ? { mapId: place.mapId ?? null, at: [feet[0] - o[0], feet[1] - o[1], feet[2] - o[2]] } : null;
  }

  /** The word to the relay: a dungeon wake carries the arena's centre in the room's own frame. */
  function wakeWord(file, place, scene, w) {
    const word = { t: 'bw', s: file.slug, w };
    if (file.boss.site.dungeon && scene) { const c = place.centreWire?.(scene) ?? scene; Object.assign(word, { c: c.map((v) => Math.round(v * 100) / 100) }); }
    return word;
  }

  async function stand(file, s, scene) {
    if (s.standing || s.foe) return;
    s.standing = true;
    try {
      const f = await deps.spawn(file.id, scene);
      // A boss's spoils come from its claim (bestiary/bossRewards.js), so its corpse is empty and a kill inside the week takes nothing.
      if (f?.entity) { f.entity.kitPhase = 0; f.entity.kitBoss = file.slug; f.entity.items = []; }
      // Its health is its file's: a class base (a Knight, an Assassin) would otherwise roll it from the player's level.
      if (f?.entity) { const [lo, hi] = file.body.health; f.entity.maxHealth = f.entity.health = lo + Math.floor(Math.random() * (hi - lo + 1)); }
      s.foe = f ?? null;
      s.told = false;
    } finally { s.standing = false; }
  }

  function ownerStep(file, s) {
    const f = s.foe;
    if (!f) return;
    const feet = f.ai?.feet ?? f.feet ?? null;
    if (f.dead || !(f.entity?.health > 0)) {
      deps.send({ t: 'bk', s: file.slug });
      cue('falls', file, feet);
      s.fellAt = now();
      deps.say(BOSS_TEXT.falls(nameOf(file)));
      s.foe = null; s.state = 'asleep'; s.owner = null; s.site = null;
      return;
    }
    if (!s.told) { const i = foeNumber(f); if (i != null && deps.send({ t: 'bw', s: file.slug, w: 2, i })) s.told = true; }   // the relay tallies hits on this number
    const e = f.entity, n = phaseAt(file.boss, e.maxHealth > 0 ? e.health / e.maxHealth : 1);
    const from = e.kitPhase ?? 0;
    if (n > from) {
      e.kitPhase = n;
      deps.say(BOSS_TEXT.phase(nameOf(file)));
      cue('phase', file, feet);
      // A hit that crosses several thresholds stands the adds of every phase it entered.
      const adds = file.boss.phases.slice(from, n).flatMap((p) => p?.adds ?? []);
      for (const add of adds) {
        const other = registry.bySlug(add.slug);
        if (!other || !registry.on(other) || !feet) continue;
        for (let i = 0; i < add.n; i++) {
          const a = (i / add.n) * Math.PI * 2;
          const at = [feet[0] + Math.sin(a) * BOSS_ADDS_R, feet[1], feet[2] + Math.cos(a) * BOSS_ADDS_R];
          cue('adds', file, at);
          void deps.spawn(other.id, at);
        }
      }
    }
  }

  function hazards(file, s, t1, feet) {
    const t0 = s.hz;
    s.hz = t1;
    for (const h of hazardsDue(file.boss.arena, t0, t1)) {
      deps.say(BOSS_TEXT.hazard(h.kind));
      if (h.kind === 'water') cue('water', file, feet);
      if (h.kind !== 'dark') deps.hurt(h.share ?? BOSS_HAZARD_SHARE);
    }
  }

  /** One read of every site here. @param {number} [dtS] */
  function tick(dtS = 0) {
    void dtS;
    const t = now();
    if (t < nextTick) return;
    nextTick = t + BOSS_TICK_MS;
    const place = deps.place(), feet = deps.feet();
    if (!place || !feet) return;
    const me = deps.me();
    let theme = null;
    for (const file of files()) {
      const scene = sceneAt(file, place);
      if (!scene) continue;
      const s = siteOf(file.slug), b = file.boss, pos = posAt(file, place, feet), site = siteFor(file);
      const inside = inArena(site, b.arena, pos), here = atSite(site, b.arena, pos);
      if (inside && !s.inside) { deps.found?.(file.slug); if (s.state === 'awake') deps.say(BOSS_TEXT.enter()); }
      s.inside = inside;
      if (s.state === 'unknown' && here && t - s.lookAt >= BOSS_LOOK_MS) { s.lookAt = t; deps.send(wakeWord(file, place, scene, 0)); }
      if (s.state === 'asleep' && here && t - s.wakeAt >= BOSS_WAKE_MS && wakingHolds(b.waking, { ...deps.wakingCtx(), atSite: true })) {
        s.wakeAt = t;
        deps.send(wakeWord(file, place, scene, 1));
      }
      if (s.state !== 'awake') continue;
      if (here || inside) theme ??= b.show?.theme ?? null;
      if (me && s.owner === me) { if (!s.foe) void stand(file, s, scene); else ownerStep(file, s); }
      if (inside) hazards(file, s, (t - s.wokeAt) / 1000, feet);
    }
    deps.show?.theme(theme);
  }

  /** A relay word: a wake's answer, a site's state, or a receipt. @param {any} m @returns {string|null} a receipt to claim */
  function heard(m) {
    const file = typeof m?.s === 'string' ? registry.bySlug(m.s) : null;
    if (!file?.boss) return null;
    const s = siteOf(file.slug), t = now();
    if (m.t === 'bk') { if (s.state === 'awake') s.fellAt = t; return typeof m.rc === 'string' ? m.rc : null; }
    if (m.ok === true || m.why === 'awake') {
      const was = s.state;
      if (was !== 'awake') s.site = bossSiteNow(file, t);
      s.state = 'awake'; s.owner = typeof m.owner === 'string' ? m.owner : null;
      s.wokeAt = t - (Number.isFinite(m.ag) ? Math.max(0, m.ag) : 0);
      s.hz = (t - s.wokeAt) / 1000;
      if (was !== 'awake') { deps.say(m.ok === true ? BOSS_TEXT.wakes(nameOf(file)) : BOSS_TEXT.awake(nameOf(file))); cue('wake', file, centreOf(file)); }
      if (m.ok === true) deps.found?.(file.slug);   // the one who woke it has found it
    } else if (m.st === 'asleep' || m.why === 'asleep') {
      // a fighter who did not own the boss sees it fall at the site when its kill put the site to sleep
      if (s.state === 'awake' && t - s.fellAt <= BOSS_FELL_MS) cue('falls', file, centreOf(file));
      s.state = 'asleep'; s.owner = null; s.foe = null; s.site = null;
    } else if (m.why === 'off' || m.why === 'far') {
      s.state = s.state === 'unknown' ? 'asleep' : s.state;
    }
    return null;
  }

  // The arena's edge: a ring of marks while the boss is awake and the player is at its site.
  const edge = [];
  const drawEdge = () => {
    const r = deps.renderer, place = deps.place();
    if (!r?.createBillboardBatch || !place) return [];
    const out = [];
    for (const file of files()) {
      const s = sites.get(file.slug);
      if (s?.state !== 'awake') continue;
      const c = sceneAt(file, place);
      if (!c) continue;
      const R = file.boss.arena.r;
      for (let i = 0; i < BOSS_EDGE_POINTS; i++) {
        const b = edge[out.length] ?? (edge[out.length] = Object.assign(r.createBillboardBatch(EDGE_ARCHIVE, '0#0', { w: BOSS_EDGE_SIZE, h: BOSS_EDGE_SIZE }, [[0, 0, 0]]), { noShadow: true }));
        const a = (i / BOSS_EDGE_POINTS) * Math.PI * 2;
        b.origin = [c[0] + Math.sin(a) * R, c[1] + 0.1, c[2] + Math.cos(a) * R];
        out.push(b);
      }
    }
    return out;
  };
  const undraw = addKitDraw(drawEdge);

  return {
    tick,
    heard,
    /** Tests and the probe: a site's state. @param {string} slug */
    siteState: (slug) => ({ ...siteOf(slug) }),
    /** The world's frames, outdoors and in (scenes/worldAddons.js). */
    exteriorSim() { tick(); },
    indoorFrame() { tick(); },
    dispose() {
      undraw();
      deps.show?.theme(null);
      for (const b of edge) deps.renderer?.destroyBatch?.(b);
      edge.length = 0;
    },
  };
}
