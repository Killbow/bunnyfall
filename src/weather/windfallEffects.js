// Port of the wind mod effects: three sounds (gust, windy-day passages, canopy ruffle) and three particle flows
// (gust leaves, ambient leaves, winter bough snow). Pure: the host hands it the frame and the sound sources.
// The original draws clips, pitches, gaps, and clocks from its engine generator, which cannot be matched here,
// so `random` is the host's and tests inject it.

import SOUNDS from '../../vendor/windfall/Sound/sounds.json' with { type: 'json' };
import { WEATHER_TYPES } from '../world/weather.js';
import { SEASONS } from '../world/gameDate.js';

const poolOf = (prefix) => Object.freeze(SOUNDS.filter((c) => prefix.test(c.name)).map((c) => Object.freeze({ name: c.name, length: c.length })));
export const WINDFALL_CLIPS = Object.freeze({
  gust: poolOf(/^wind_gust_/),
  ambient: Object.freeze(['wind_blowing_01_ultrasoft', 'wind_blowing_02_ultrasoft', 'wind_blowing_03_ultrasoft', 'whistling_wind_01_ultrasoft', 'whistling_wind_02_ultrasoft', 'whistling_wind_03_ultrasoft', 'open_wind_01_ultrasoft', 'open_wind_02_ultrasoft', 'open_wind_03_ultrasoft']
    .map((n) => Object.freeze({ name: n, length: SOUNDS.find((c) => c.name === n).length }))),
  ruffle: poolOf(/^leaf_ruffle_/),
});

export const WINDFALL_PARTICLE_SYSTEMS = Object.freeze({
  leaves: Object.freeze({ maxParticles: 800, lifetime: [4, 8], size: [0.16, 0.34], spin: [-4, 4], sheet: [8, 8] }),
  ambientLeaves: Object.freeze({ maxParticles: 300, lifetime: [5, 10], size: [0.14, 0.3], spin: [-4, 4], sheet: [8, 8] }),
  snow: Object.freeze({ maxParticles: 1800, lifetime: [3, 7], size: [0.05, 0.14], spin: [-2, 2], sheet: null }),
});
export const WINDFALL_EMITTER = Object.freeze({ box: Object.freeze([30, 10, 20]), noiseFrequency: 0.35, noiseScroll: 0.25 });

const WEATHER_SNOW = WEATHER_TYPES.indexOf('snow');
const SEASON_SPRING = SEASONS.Spring, SEASON_SUMMER = SEASONS.Summer, SEASON_WINTER = SEASONS.Winter;
export const WINTER_NATURE = Object.freeze(new Set([505, 507, 509, 511]));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * clamp01(t);
const moveTowards = (c, t, d) => (Math.abs(t - c) <= d ? t : c + Math.sign(t - c) * d);

export function leafAvailability(climate) {
  switch (climate - 223) {
    case 0: return 0.9;
    case 1: case 2: return 0;
    case 3: return 0.2;
    case 4: return 1;
    case 5: return 0.75;
    case 6: return 0.85;
    case 7: return 0.8;
    case 8: return 1;
    case 9: return 0.9;
    default: return 0;
  }
}
export const leafSeasonMultiplier = (season) => ({ 1: 0.6, 2: 0.75, 0: 1, 3: 0.35 })[season] ?? 0;
export function gustParticleResponse(gust) {
  const t = clamp01((gust - 0.3) / 0.7);
  return t * t * (3 - 2 * t);
}

const newFlow = () => ({ position: [0, 0, 0], rate: 0, velocity: [0, 0, 0], noiseStrength: 0.5, clear: false, emit: 0, emitAt: null });

export function createWindfallEffects({ sources = null, clips = WINDFALL_CLIPS, random = Math.random } = {}) {
  const src = sources ?? { gust: null, ambient: null, ruffle: null };
  const range = (lo, hi) => lo + (hi - lo) * random();
  const rangeInt = (lo, hi) => (hi > lo ? lo + Math.min(hi - lo - 1, Math.floor(random() * (hi - lo))) : lo);
  const nextNonRepeating = (count, previous) => { const n = rangeInt(0, count - 1); return n < previous ? n : n + 1; };
  let lastGust = -1, lastAmbient = -1, lastRuffle = -1;
  let presentationTime = 0, nextAmbientTime = 0, nextRuffleTime = 0, wasGusting = false, suppressed = false;
  let cfg = { audioEnabled: false, audioVolume: 0, regularWindVolume: 1, gustVolume: 1, ruffleVolume: 1, leavesEnabled: false, leafAmount: 0, ambientLeafAmount: 0, snowFlurriesEnabled: false, snowFlurryAmount: 0 };
  let leafSeason = 'springSummer';
  const flows = { leaves: newFlow(), ambientLeaves: newFlow(), snow: newFlow() };

  const fadeSource = (s, dt) => {
    if (!s) return;
    s.volume = moveTowards(s.volume, 0, Math.max(0, dt) * 0.8);
    if (s.volume <= 0 && s.isPlaying) s.stop();
  };
  function fadeAudio(dt) {
    fadeSource(src.gust, dt); fadeSource(src.ambient, dt); fadeSource(src.ruffle, dt);
    nextAmbientTime = 0; nextRuffleTime = 0; wasGusting = false;
  }
  function stopAudio() {
    src.gust?.stop(); src.ambient?.stop(); src.ruffle?.stop();
    nextAmbientTime = 0; nextRuffleTime = 0; wasGusting = false;
  }
  function playAmbientWind(level, gap) {
    const s = src.ambient, pool = clips.ambient;
    if (!s || !pool.length || s.isPlaying) return;
    const i = (lastAmbient = pool.length !== 1 ? nextNonRepeating(pool.length, lastAmbient) : 0);
    s.pitch = range(1.02, 1.08);
    s.volume = cfg.audioVolume * cfg.regularWindVolume * level;
    s.playOneShot(pool[i].name);
    nextAmbientTime = presentationTime + pool[i].length / s.pitch + Math.max(0, gap);
  }
  function updateAmbientWindAudio(windyDay, storm) {
    if (!cfg.audioEnabled || !(windyDay || storm) || !src.ambient || !clips.ambient.length) { nextAmbientTime = 0; return; }
    if (!src.ambient.isPlaying && (nextAmbientTime <= 0 || presentationTime >= nextAmbientTime)) {
      const level = storm ? 0.28 : 0.2;
      const gap = storm ? range(0, 0.75) : range(0.75, 2.5);
      playAmbientWind(level, gap);
    }
  }
  const scheduleNextRuffle = (windyDay, storm) => { nextRuffleTime = presentationTime + (storm ? range(10, 24) : windyDay ? range(16, 35) : range(35, 75)); };
  function playRuffle(density, withGust, gust) {
    const s = src.ruffle, pool = clips.ruffle;
    if (s.isPlaying) return;
    const i = (lastRuffle = pool.length !== 1 ? nextNonRepeating(pool.length, lastRuffle) : 0);
    s.pitch = range(0.94, 1.07);
    const level = withGust ? lerp(0.16, 0.26, clamp01(gust)) : range(0.09, 0.15);
    s.volume = cfg.audioVolume * cfg.ruffleVolume * level * clamp01(density);
    s.playOneShot(pool[i].name);
  }
  function updateRuffleAudio(eligible, density, windyDay, storm, gust) {
    const gusting = gust > 0.03;
    if (!eligible || !src.ruffle || !clips.ruffle.length) { nextRuffleTime = 0; wasGusting = gusting; return; }
    if (nextRuffleTime <= 0) scheduleNextRuffle(windyDay, storm);
    if (gusting && !wasGusting) { playRuffle(density, true, gust); scheduleNextRuffle(windyDay, storm); }
    else if (presentationTime >= nextRuffleTime) {
      if (!src.ruffle.isPlaying) playRuffle(density, false, gust);
      scheduleNextRuffle(windyDay, storm);
    }
    wasGusting = gusting;
  }
  const flowTo = (f, x, y, z, wind, rate, horizontal, vertical, gust) => {
    f.position[0] = x; f.position[1] = y; f.position[2] = z;
    f.rate = Math.max(0, rate);
    f.velocity[0] = wind[0] * horizontal; f.velocity[1] = vertical; f.velocity[2] = wind[1] * horizontal;
    f.noiseStrength = 0.5 + gust * 1.8;
  };
  const stopFlow = (f, clear) => { f.rate = 0; if (clear) f.clear = true; };
  function stopParticles(clear) {
    const c = clear && !suppressed;
    stopFlow(flows.leaves, c); stopFlow(flows.ambientLeaves, c); stopFlow(flows.snow, c);
    suppressed = true;
  }

  return {
    flows,
    get leafSeason() { return leafSeason; },
    configure(p) {
      cfg = { ...p };
      if (!cfg.audioEnabled) { stopAudio(); return; }
      if (cfg.regularWindVolume <= 0) src.ambient?.stop();
      if (cfg.gustVolume <= 0) src.gust?.stop();
      if (cfg.ruffleVolume <= 0) src.ruffle?.stop();
    },
    update(f) {
      const dt = f.dt ?? 0;
      if (f.hasPlayer === false) { this.suppress(dt, true); return flows; }
      if (!f.outside) { fadeAudio(dt); stopParticles(true); return flows; }
      suppressed = false;
      presentationTime += Math.max(0, dt);
      updateAmbientWindAudio(f.windyDay, f.storm);
      const [wx, wz] = f.windDirection, p = f.playerPos;
      // A change of leaf sheet clears both leaf systems, so no green leaf blows on into the fall.
      const sheet = f.season === SEASON_SPRING || f.season === SEASON_SUMMER ? 'springSummer' : 'fall';
      if (sheet !== leafSeason) { leafSeason = sheet; flows.leaves.clear = true; flows.ambientLeaves.clear = true; }
      const canopy = leafAvailability(f.climate), seasonal = leafSeasonMultiplier(f.season);
      const winterSet = WINTER_NATURE.has(f.natureArchive);
      const leavesOn = cfg.leavesEnabled && f.weather !== WEATHER_SNOW && !winterSet;
      const ruffleOn = cfg.audioEnabled && f.weather !== WEATHER_SNOW && !winterSet && canopy > 0 && seasonal > 0;
      updateRuffleAudio(ruffleOn, canopy * seasonal, f.windyDay, f.storm, f.gust);
      const response = gustParticleResponse(f.gust);
      flowTo(flows.leaves, p[0] - wx * 13, p[1] + 7, p[2] - wz * 13, f.windDirection,
        leavesOn ? response * canopy * seasonal * (f.storm ? 48 : 32) * cfg.leafAmount : 0, 5.5 + f.gust * 7, -0.35, f.gust);
      const ambientBase = f.storm ? 2.6 : f.windyDay ? 1.3 : 0.25;
      flowTo(flows.ambientLeaves, p[0] - wx * 4, p[1] + 8, p[2] - wz * 4, f.windDirection,
        leavesOn ? ambientBase * canopy * seasonal * cfg.ambientLeafAmount : 0, (f.storm ? 3 : f.windyDay ? 1.6 : 0.55) + f.gust * 1.5, -0.65, 0.15 + f.gust * 0.35);
      const snowOn = cfg.snowFlurriesEnabled && f.season === SEASON_WINTER && winterSet && canopy > 0;
      const steady = f.storm ? 1.4 : f.windyDay ? 0.8 : 0.25;
      const upwind = lerp(4, 13, response);
      flowTo(flows.snow, p[0] - wx * upwind, p[1] + 7, p[2] - wz * upwind, f.windDirection,
        snowOn ? (steady + response * (f.storm ? 220 : 160)) * canopy * cfg.snowFlurryAmount : 0, (f.storm ? 2.8 : f.windyDay ? 1.5 : 0.45) + f.gust * 8.5, -0.8, 0.15 + f.gust * 0.85);
      return flows;
    },
    playWindEvent(peak, windyDay, storm) {
      if (!cfg.audioEnabled || peak <= 0) return;
      if (!windyDay && !storm) { playAmbientWind(0.14, 0); return; }
      const s = src.gust, pool = clips.gust;
      if (!s || !pool.length) return;
      const i = (lastGust = pool.length !== 1 ? nextNonRepeating(pool.length, lastGust) : 0);
      s.pitch = range(0.96, 1.06);
      s.volume = cfg.audioVolume * cfg.gustVolume * lerp(0.18, storm ? 0.44 : 0.4, clamp01(peak));
      s.playOneShot(pool[i].name);
    },
    suppress(dt, clearParticles) {
      fadeAudio(dt);
      if (clearParticles) stopParticles(true);
    },
    triggerBrightWindTest() {
      if (!cfg.audioEnabled) return 'Wind audio is disabled in mod settings.';
      if (!clips.ambient.length || !src.ambient) return 'The intermittent wind clip pool is unavailable; check Player.log.';
      if (src.ambient.isPlaying) src.ambient.stop();
      playAmbientWind(0.2, 0);
      return `Played a long intermittent-wind test clip at mod volume ${cfg.audioVolume.toFixed(2)}.`;
    },
    triggerRuffleTest() {
      if (!cfg.audioEnabled) return 'Wind audio is disabled in mod settings.';
      if (!src.ruffle || !clips.ruffle.length) return 'The leaf-ruffle clip pool is unavailable; check Player.log.';
      if (src.ruffle.isPlaying) src.ruffle.stop();
      playRuffle(1, true, 1);
      return `Played a leaf-ruffle test clip at mod volume ${cfg.audioVolume.toFixed(2)}.`;
    },
    triggerLeafTest(playerPos, dir) {
      suppressed = false;
      const l = flows.leaves;
      flowTo(l, playerPos[0] - dir[0] * 8, playerPos[1] + 4, playerPos[2] - dir[1] * 8, dir, 0, 8, -0.25, 1);
      l.emitAt = [l.position[0], l.position[1], l.position[2]];
      l.emit += 60;
      return "Emitted 60 test leaves with shader 'Windfall/Particles'.";
    },
    _peek: () => ({ presentationTime, nextAmbientTime, nextRuffleTime, wasGusting, suppressed, lastGust, lastAmbient, lastRuffle }),
  };
}

// The clips are Ogg files under vendor/windfall/Sound, fetched and registered once.
const IN_BROWSER = typeof window !== 'undefined';
const CLIP_URLS = IN_BROWSER ? import.meta.glob('../../vendor/windfall/Sound/*.ogg', { eager: true, query: '?url', import: 'default' }) : {};
export const windfallClipKey = (name) => `windfall:${name}`;
async function fetchClip(name) {
  const url = CLIP_URLS[`../../vendor/windfall/Sound/${name}.ogg`];
  if (!url) return null;
  const r = await fetch(url);
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}

export function windfallAudio(engine, { fetch = fetchClip } = {}) {
  const wrap = (s) => ({
    get volume() { return s.volume; }, set volume(v) { s.volume = v; },
    get pitch() { return s.pitch; }, set pitch(p) { s.pitch = p; },
    get isPlaying() { return s.isPlaying; },
    playOneShot: (name) => s.playOneShot(windfallClipKey(name)),
    stop: () => s.stop(),
    dispose: () => s.dispose?.(),
  });
  const sources = { gust: wrap(engine.source()), ambient: wrap(engine.source()), ruffle: wrap(engine.source()) };
  let loading = null;
  return {
    sources,
    load() {
      loading ??= Promise.all(SOUNDS.map(async (c) => {
        try { const bytes = await fetch(c.name); if (bytes) await engine.registerSound(windfallClipKey(c.name), bytes); } catch { }
      }));
      return loading;
    },
    get loading() { return loading; },
    dispose() { for (const s of Object.values(sources)) s.dispose(); },
  };
}
