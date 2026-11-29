// The one wind-mod runtime the exterior hosts build (worldWeather.js, exterior.js): model, effects, particles,
// sway, save record, and console command. Indoors the host still calls `frame`, with `outside: false`.

import { audio as defaultAudio } from '../audio/audio.js';
import { modSettingsGeneration } from '../mods/modSettings.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { registerCommand, gateConsoleCommand } from '../ui/consoleCommands.js';
import { createWindfall, windfallOn, windfallSettings, windfallStatusText, windfallWeather, WINDFALL_COMMAND, WINDFALL_VENDOR, DEBUG_MODE } from './windfall.js';
import { createWindfallEffects, windfallAudio } from './windfallEffects.js';
import { WindfallParticles, WINDFALL_PICTURES } from '../render/windfallParticles.js';
import { windfallUniforms, windfallAnchorAfterShift } from '../render/windfallSway.js';
import { dateFromClassicMinutes, seasonValue, SEASONS } from '../world/gameDate.js';
import { getNatureArchive, SEASON as CLIMATE_SEASON } from '../world/climateSwaps.js';
import { getWorldClimateSettings } from '../formats/mapsFile.js';

const MODE_OF = Object.freeze({ auto: DEBUG_MODE.auto, normal: DEBUG_MODE.normal, windy: DEBUG_MODE.windy, storm: DEBUG_MODE.storm });

const IN_BROWSER = typeof window !== 'undefined';
const PICTURE_URLS = IN_BROWSER ? import.meta.glob('../../vendor/windfall/Textures/*.png', { eager: true, query: '?url', import: 'default' }) : {};
async function defaultPicture(name) {
  const url = PICTURE_URLS[`../../vendor/windfall/Textures/${name}.png`];
  if (!url) return null;
  const r = await fetch(url);
  if (!r.ok) return null;
  const { decodePng } = await import('../render/textureReplacement.js');
  return decodePng(new Uint8Array(await r.arrayBuffer()));
}

export function createWindfallHost({ gl = null, enhanced = false, engine = defaultAudio, random = Math.random, picture = defaultPicture } = {}) {
  let gen = -1, settings = null, settingsOff = null;
  const model = createWindfall({ settings: windfallSettings() });
  const sound = windfallAudio(engine);
  const effects = createWindfallEffects({ sources: sound.sources, random });
  const particles = enhanced && gl ? new WindfallParticles(gl, { random }) : null;
  let anchor = [0, 0];
  const law = new Float32Array(8);
  const right = new Float32Array(3), up = new Float32Array(3);
  let last = null;
  let picturesAsked = false;
  let natureKey = -1, natureArchive = 0;
  let broken = false;

  function readSettings() {
    const g = modSettingsGeneration();
    if (g !== gen || !settings) {
      gen = g;
      settings = windfallSettings();
      settingsOff = { ...settings, enabled: false };
      effects.configure(settings.presentation);
    }
    return settings;
  }
  function loadPictures() {
    if (picturesAsked || !particles) return;
    picturesAsked = true;
    for (const [key, name] of Object.entries(WINDFALL_PICTURES)) {
      Promise.resolve().then(() => picture(name)).then((img) => { if (img) particles.setImage(key, img); }).catch(() => { });
    }
  }

  registerModSaveData(WINDFALL_VENDOR, { newSaveData: model.newSaveData, getSaveData: model.getSaveData, restoreSaveData: model.restoreSaveData });
  registerCommand(WINDFALL_COMMAND.name, WINDFALL_COMMAND.description, WINDFALL_COMMAND.usage, (args) => command(args ?? []));
  gateConsoleCommand(WINDFALL_COMMAND.name, () => enhanced && windfallOn());

  function command(args) {
    if (!enhanced) return 'Windfall runtime is unavailable.';
    if (!args || args.length !== 1) return `Usage: ${WINDFALL_COMMAND.usage}`;
    const a = String(args[0]).toLowerCase();
    if (a in MODE_OF) { model.setDebugMode(MODE_OF[a]); return `Wind test mode set to ${a}. DFU weather itself was not changed.`; }
    if (a === 'gust') {
      if (!last?.outside) return 'Go outside before triggering a wind gust.';
      const g = model.triggerGust();
      for (const e of model.takeEvents()) effects.playWindEvent(e.peak, e.windy, e.storm);
      return `Triggered a ${g.peak.toFixed(2)}-peak ${g.normal ? 'normal-day breeze' : 'gust'} for ${g.duration.toFixed(1)} seconds.`;
    }
    if (a === 'bright') return effects.triggerBrightWindTest();
    if (a === 'ruffle') return effects.triggerRuffleTest();
    if (a === 'leaves') {
      if (!last?.outside) return 'Go outside before testing wind leaves.';
      if (!particles) return 'Leaf renderer is unavailable; check Player.log for missing particle assets.';
      return effects.triggerLeafTest(last.center, last.wf.direction);
    }
    if (a === 'status') return windfallStatusText(model.status());
    return `Usage: ${WINDFALL_COMMAND.usage}`;
  }

  function tick(f) {
    const s = readSettings();
    const on = s.enabled && windfallOn();
    const dt = Math.max(0, Number(f.dt) || 0);
    const minutes = Math.floor(f.minutes ?? 0);
    const date = dateFromClassicMinutes(minutes);
    const season = seasonValue(date);
    const climate = f.climate ?? 0;
    const wf = model.tick({
      dt, outside: !!f.outside, weather: f.weather, date, minuteOfDay: date.hour * 60 + date.minute, absoluteDay: Math.floor(minutes / 1440),
      season, climate, mapPixel: f.mapPixel ?? { x: 0, y: 0 }, heading: f.heading ?? null, settings: on ? s : settingsOff,
    });
    const feet = f.feet ?? [0, 0, 0];
    const center = [feet[0], feet[1] + (f.height ?? 1.8) / 2, feet[2]];
    last = { wf, center, outside: !!f.outside };
    if (!wf.on) {
      effects.suppress(dt, true);
      particles?.step(effects.flows, dt);
      return null;
    }
    for (const e of wf.events) effects.playWindEvent(e.peak, e.windy, e.storm);
    const winter = season === SEASONS.Winter, nk = climate * 2 + (winter ? 1 : 0);
    if (nk !== natureKey) { natureKey = nk; natureArchive = getNatureArchive(getWorldClimateSettings(climate)?.natureArchive, winter ? CLIMATE_SEASON.Winter : CLIMATE_SEASON.Summer); }
    effects.update({
      outside: !!f.outside, weather: windfallWeather(f.weather), natureArchive, season, climate,
      windyDay: wf.windyDay, storm: wf.storm, gust: wf.currentGust, windDirection: wf.direction, dt, playerPos: center,
    });
    if (f.outside) {
      if (s.presentation.audioEnabled) sound.load();
      loadPictures();
    }
    particles?.step(effects.flows, dt);
    return f.outside ? windfallUniforms(wf, anchor, law) : null;
  }

  const host = {
    model, effects, particles,
    frame(f) {
      if (!enhanced || broken) return null;
      try { return tick(f); } catch (e) {
        broken = true;
        try { effects.suppress(1, true); sound.dispose(); } catch { }
        console.warn('[windfall] a wind frame threw - the wind stops here:', e?.stack ?? e);
        return null;
      }
    },
    draw(proj, view, light) {
      if (!particles || broken) return false;
      right[0] = view[0]; right[1] = view[4]; right[2] = view[8];
      up[0] = view[1]; up[1] = view[5]; up[2] = view[9];
      return particles.draw(effects.leafSeason, proj, view, right, up, light);
    },
    offsetOrigin(offset) {
      anchor = windfallAnchorAfterShift(anchor, offset);
      particles?.offsetOrigin(offset);
    },
    get anchor() { return anchor; },
    command,
    dispose() { particles?.dispose(); sound.dispose(); },
  };
  return host;
}
