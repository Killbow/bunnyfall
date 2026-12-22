// @ts-check
// The boss host (bestiary/bossHost.js) put into the world: where the player stands, the hour, the weather and Masser,
// the relay's socket, the spawners, the player's hurt and the town's voice. One line in bootWorld (scenes/world.js)
// registers it as a world addon, online only. Its show (bestiary/bossShow.js) draws on the world's translucent pass.
// Card: tools/codex/cards/bestiary-hidden-bosses.md.
import { createBossHost } from './bossHost.js';
import { registry } from './registry.js';
import { kitEnemyName } from './kitNames.js';
import { bossRoomOk } from '../net/bestiary/bossRoom.js';
import { bossRelayGate } from '../net/wire.js';
import { validBossIn } from '../net/bestiary/bossWire.js';
import { worldMinutes } from '../world/worldTick.js';
import { dateFromClassicMinutes, lunarPhasesFromMinutes } from '../world/gameDate.js';
import { currentWeather } from '../weather/weatherSim.js';
import { hurtPlayer } from '../characters/playerEntity.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { createBossClaims } from './bossClaims.js';
import { accountBestiary } from '../net/accountClient.js';
import { appStorage } from '../platform/appStorage.js';
import { spoilsStore } from '../worldEvents/spoilsPool.js';
import { markBossFound } from './bossFound.js';
import { createKitStones } from './plaque.js';
import { bossSpoilItems } from './bossRewards.js';
import { setTarnishedWhere } from './hooks/tarnishedSword.js';
import { addItem } from '../items/inventory.js';
import { t } from '../ui/textManager.js';
import { createBossShow } from './bossShow.js';
import { bossThemeWant } from '../audio/bossTheme.js';
import { EngineHeartPass } from '../render/engineHeartPass.js';
import { createHuntLantern } from '../systems/shadowHunts/huntLantern.js';
import { addLightSourceListener } from '../items/lightSource.js';

/** The line for a claim's spoils put in the pack. @param {number} n */
export const BOSS_SPOILS_TEXT = (n) => t('bestiary.claim.spoils', '{n} spoils are added to your pack.', { n });
export const BOSS_USE_MS = 10 * 60 * 1000;   // a thing used at a site counts toward its waking this long

/** Things the player used, by key, for a waking's `uses` (a boss's placed things note them). @type {Map<string, number>} */
const _used = new Map();
/** Notes a use of a thing a waking may name. @param {string} key @param {number} [at] */
export const noteBossUse = (key, at = Date.now()) => { _used.set(key, at); };

/**
 * My boss word through the wire's own law, on the relay's bucket, only to a relay that knows it and only from the
 * boss's own room. TRUE MEANS THE WORD LEFT THE SOCKET. @param {any} s an OnlineSession @param {Record<string, unknown>} word
 */
export function sendBoss(s, word) {
  const w = validBossIn(word);
  const ws = s?.status === 'open' ? s._ws ?? null : null;
  if (!w || !ws || !s.kitBossOk || !s._welcomed?.has?.(ws) || !bossRoomOk(registry.bySlug(w.s), s.room)) return false;
  const gate = bossRelayGate(s._bossBucket ?? null, Date.now());
  if (!gate.pass) return false;
  try { ws.send(JSON.stringify(w)); } catch { return false; }
  s._bossBucket = gate.bucket;
  if (s.stats) s.stats.sent++;
  return true;
}

/**
 * @param {{ renderer: any, state: any, exteriorFoes: any, surfaceAt: (x: number, z: number) => number, townTalk: any,
 *   playerEntity: any, modes: () => any, online: () => any, feet: () => number[]|null, toWire: (q: number[]) => number[],
 *   getTexture?: (a: number) => Promise<any>, uploadRecord?: (a: number, r: number) => void, region?: () => number,
 *   inTown?: () => boolean, saved?: () => void }} w
 */
export function createBossWiring(w) {
  const carries = (/** @type {string} */ k) => (w.playerEntity.items ?? []).some((it) => it?.bestiaryKey === k);
  const outdoors = () => (w.modes()?.mode ?? 'exterior') === 'exterior';
  const dungeon = () => (w.modes()?.mode === 'dungeon' ? w.modes()?.dungeonCtx ?? null : null);
  const show = createBossShow({ gl: () => w.renderer?.gl ?? null, makePass: (gl) => new EngineHeartPass(gl), themeWant: bossThemeWant,
    markForeign: () => w.renderer?.markForeignPass?.() });
  const host = createBossHost({
    place: () => {
      const m = w.modes(), mode = m?.mode ?? 'exterior';
      if (mode === 'exterior') {
        return {
          mode,
          toSite: (p) => { const c = w.state.worldCoords(p); return { at: [c.x, c.z] }; },
          toScene: (site) => {
            const [x, z] = w.state.localFromWorld(site.wild.at[0], site.wild.at[1]), y = w.surfaceAt(x, z);
            return Number.isFinite(y) ? [x, y, z] : null;
          },
        };
      }
      const id = mode === 'dungeon' ? m?.roomIdentity?.() : null, d = dungeon();
      if (id?.kind !== 'dungeon' || !d?.blockOrigin) return null;
      return { mode, mapId: id.mapId ?? null, blockOrigin: d.blockOrigin, toSite: () => null, toScene: () => null, centreWire: (q) => w.toWire(q) };
    },
    feet: w.feet,
    wakingCtx: () => {
      const mins = worldMinutes();
      return {
        hour: dateFromClassicMinutes(mins).hour,
        weather: currentWeather() ?? null,
        moon: lunarPhasesFromMinutes(mins).masser,
        carries,
        uses: (k) => Date.now() - (_used.get(k) ?? -Infinity) <= BOSS_USE_MS,
        questStep: () => false,   // no quest names a boss's step yet: the first that does wires it here
      };
    },
    send: (word) => sendBoss(w.online(), word),
    me: () => w.online()?.id ?? null,
    spawn: (type, at) => (dungeon() ? dungeon().spawnLooseFoe(type, at) : w.exteriorFoes.spawnFoe(type, at, { loose: true })),
    hurt: (share) => {
      const e = w.playerEntity, dmg = Math.max(1, Math.round((e.maxHealth ?? 0) * share));
      if (hurtPlayer(e, dmg)) flashPlayerDamage(dmg);
    },
    say: (text) => w.townTalk.say(text),
    renderer: w.renderer,
    nameOf: (f) => kitEnemyName(f) ?? f.name,
    found: (slug) => { markBossFound(slug); },
    show,
  });
  const storage = appStorage(), account = accountBestiary({ fetch: (u, i) => globalThis.fetch(u, i), storage });
  /** A claim's spoils, minted and put in the pack (bestiary/bossRewards.js). @param {any} d */
  const onSpoils = (d) => {
    const e = w.playerEntity, items = bossSpoilItems(d, { level: e.level ?? 1, gender: e.gender ?? 0 });
    if (!items.length) return;
    for (const it of items) addItem(e.items ??= [], it);
    w.saved?.();
    w.townTalk.say(BOSS_SPOILS_TEXT(items.length));
  };
  const claims = createBossClaims({ claim: account.bossClaim, me: account.me, store: spoilsStore(storage), say: (text) => w.townTalk.say(text),
    nameOf: (slug) => kitEnemyName(slug) ?? slug, onSpoils });
  // The tarnished sword's drop reads where the player is (bestiary/hooks/tarnishedSword.js).
  setTarnishedWhere(() => ({ wild: outdoors() && !(w.inTown?.() ?? false), region: w.region?.() ?? -1, carries }));
  const stones = w.getTexture && w.uploadRecord ? createKitStones({
    renderer: w.renderer, getTexture: w.getTexture, uploadRecord: w.uploadRecord, outdoors,
    toScene: (at) => { const [x, z] = w.state.localFromWorld(at[0], at[1]), y = w.surfaceAt(x, z); return Number.isFinite(y) ? [x, y, z] : null; },
    eye: () => w.renderer?._camPos ?? w.feet(), say: (text) => w.townTalk.say(text), plaques: account.bossPlaques,
    nameOf: (slug) => kitEnemyName(slug) ?? slug, markFound: markBossFound,
  }) : null;
  // The shadow hunts' Hooded Lantern: the lure, the flame's lean and the tracks (systems/shadowHunts/huntLantern.js).
  const toGround = (at) => { const [x, z] = w.state.localFromWorld(at[0], at[1]), y = w.surfaceAt(x, z); return Number.isFinite(y) ? [x, y, z] : null; };
  const lantern = createHuntLantern({ player: w.playerEntity, outdoors, say: (text) => w.townTalk.say(text), use: (k) => noteBossUse(k),
    here: () => { const f = w.feet(); if (!f || !outdoors()) return null; const c = w.state.worldCoords(f); return [c.x, c.z]; },
    hour: () => dateFromClassicMinutes(worldMinutes()).hour, toScene: toGround, renderer: w.renderer, addListener: addLightSourceListener });
  const heard = (m) => { const rc = host.heard(m); if (rc) claims.add(rc); };
  /** The session can be replaced (a rejoin): hook the live one each frame. */
  const hook = () => { const s = w.online(); if (s && s.onBoss !== heard) s.onBoss = heard; };
  return {
    exteriorSim() { hook(); lantern.tick(); host.tick(); claims.tick(); },
    indoorFrame() { hook(); host.tick(); claims.tick(); },
    translucentDraw(proj, view, eye) { show.translucentDraw(proj, view, eye); },
    dispose() { const s = w.online(); if (s?.onBoss === heard) s.onBoss = null; lantern.dispose(); host.dispose(); show.dispose(); stones?.dispose(); setTarnishedWhere(null); },
  };
}
