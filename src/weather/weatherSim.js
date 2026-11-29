// Weather simulation ported from the classic weather manager: a six-zone array rolled once per game date from the
// climate table (weatherTable.js). Crossing a climate boundary does not re-roll; only a respawn into a different
// climate base type does. One module-level state, because there is one sky; hosts drive it from the exterior frame
// and from travel and respawn arrivals.

import { CLIMATE_INDICES } from '../travel/travel.js';
import { CLIMATES, CLIMATE_BASE_TYPES, getWorldClimateSettings } from '../formats/mapsFile.js';
import { seasonValue, dateFromClassicMinutes } from '../world/gameDate.js';
import { skyMinuteOfEvent } from './skyCalendar.js';
import { WEATHER_TYPES } from '../world/weather.js';
import { seededRng } from './wind.js';
import { isEnhanced } from '../ui/uiSkin.js';
import { getPref } from '../ui/uiPrefs.js';
import { groundWearsSnow, climateSeasonFromMinutes } from '../world/climateSwaps.js';
import { fieldAt, FIELD_RANGE_M, pixelOfField } from './weatherField.js';
import { systemsNear, wornAmong, skyCells, approachAt, insideClip, isWet } from './weatherMap.js';

export { WEATHER_TYPES };

import { WEATHER_ENUM, rollWeather } from './weatherTable.js';
import { airTemperature, snowShareOf, airGround } from './airTemperature.js';
import { pageParam, pageHas } from '../platform/pageQuery.js';
export { WEATHER_ENUM, WEATHER_TABLE, weatherTableFor, rollWeather } from './weatherTable.js';

// Online, every roll of the array draws from a generator seeded by the day, so every client rolls the same values.
let _sharedWeather = false;
export function setSharedWeather(on) { _sharedWeather = !!on; }
export const sharedWeatherOn = () => _sharedWeather;
const SHARED_WEATHER_SEED = 0x57454154;
const rollsFor = (nowMinutes, rolls, salt = 0) => (_sharedWeather ? seededRng((Math.floor(nowMinutes / 1440) * 31 + salt) ^ SHARED_WEATHER_SEED) : rolls);
const stampRoll = (nowMinutes) => {
  if (!_sharedWeather) return nowMinutes;
  const day = Math.floor(nowMinutes / 1440);
  _evolveHour = day * 24 - 1;
  return day * 1440;
};

let _climateWeathers = new Uint8Array(6);
let _current = WEATHER_ENUM.sunny;
let _raw = WEATHER_ENUM.sunny;
let _climateWeathersRolled = false;
// True only after a real roll or an import; a loaded save marks the array rolled without rolling it.
let _climateWeathersValid = false;
let _updateFromClimateArray = false;
let _lastClimateBase = CLIMATE_BASE_TYPES.None;
// A change the player was not present for (a load, a travel landing, a respawn roll, a stale drain) bumps this
// stamp, and hosts snap instead of building a front.
let _jumps = 0;
let _crossings = 0;
let _fieldCells = [];
let _fieldInside = null;
let _rolledAtMinutes = null;
// Per zone, when evolution last moved it; null means the day roll's stamp still applies.
let _zoneChangedAtMinutes = new Array(6).fill(null);
export const STALE_DRAIN_MINUTES = 30;

export const currentWeather = () => WEATHER_TYPES[_current];
export const currentWeatherEnum = () => _current;
export const currentWeatherRaw = () => WEATHER_TYPES[_raw];

let _fieldOverride = null;
let _fieldUrlDoor = null;
export function setWeatherFieldLaw(on) { _fieldOverride = on == null ? null : !!on; }
export function weatherFieldOn() {
  if (_fieldOverride !== null) return _fieldOverride;
  _fieldUrlDoor ??= new URLSearchParams(globalThis.location?.search ?? '').get('wxfield') !== 'off';
  return _fieldUrlDoor && isEnhanced() && !!getPref('enhancedEnvironments') && !!getPref('weatherEvents');
}
export const weatherCrossingStamp = () => _crossings;
export const currentFieldCells = () => _fieldCells;
export const currentFieldCell = () => _fieldInside;
export function sampleWeatherField(nowMinutes, climateIndex, at, climateAt, how = 'live') {
  if (!weatherFieldOn() || !at || !climateAt) return false;
  if (weatherMapOn()) return sampleWeatherMap(nowMinutes, climateIndex, at, climateAt, how);
  if (!_climateWeathersValid && !_climateWeathersRolled) return false;
  const f = fieldAt({ day: Math.floor(nowMinutes / 1440), minuteOfDay: nowMinutes % 1440, at, climateAt, wordOfClimate: (c) => WEATHER_TYPES[weatherForClimate(c)] });
  _fieldCells = f.cells; _fieldInside = f.inside;
  const changed = _set(WEATHER_ENUM[f.word], climateIndex, nowMinutes, at);
  if (changed && how === 'live') _crossings++;
  else if (changed && how === 'jump') _jumps++;
  return changed;
}

// Weather map seam: on its lane the player word is the map at the player. A change is a crossing only on a live
// frame close in time and place to the last sample. Across a clock jump or a teleport distance it is a jump.
let _mapOverride = null;
let _mapUrlDoor = null;
export function setWeatherMapLaw(on) { _mapOverride = on == null ? null : !!on; }
export function weatherMapOn() {
  if (_mapOverride !== null) return _mapOverride;
  _mapUrlDoor ??= new URLSearchParams(globalThis.location?.search ?? '').get('wxmap') !== 'off';
  return _mapUrlDoor && weatherFieldOn();
}
export const MAP_JUMP_M = 2000;
const MAP_REFIND_M = 250;
let _mapAt = null;
let _mapSampledAt = null;
let _mapNear = [], _mapNearAt = null, _mapNearMinute = null, _mapNearLookup = null;
let _mapIntensity = 0;
let _mapApproach = 0;
let _arrivals = 0;
export const weatherArrivalStamp = () => _arrivals;
export const currentMapSystems = () => (weatherMapOn() ? _mapNear : []);
export const currentWindApproach = () => (weatherMapOn() ? _mapApproach : 0);
export const currentCloudBase = () => (weatherMapOn() ? 'sunny' : null);
export const currentWeatherIntensity = () => (weatherMapOn() ? _mapIntensity : null);
function sampleWeatherMap(nowMinutes, climateIndex, at, climateAt, how) {
  const minute = Math.floor(nowMinutes);
  if (minute !== _mapNearMinute || climateAt !== _mapNearLookup || !_mapNearAt || Math.hypot(at[0] - _mapNearAt[0], at[1] - _mapNearAt[1]) > MAP_REFIND_M) {
    _mapNear = systemsNear(at[0], at[1], minute, climateAt, FIELD_RANGE_M + MAP_REFIND_M);
    _mapNearAt = [at[0], at[1]]; _mapNearMinute = minute; _mapNearLookup = climateAt;
  }
  const ground = mapGround(climateAt);
  const law = precipLawOn();
  const alt = Number.isFinite(at[2]) ? at[2] : null;
  const worn = law ? wornAmong(_mapNear, at[0], at[1], null, lawAir(nowMinutes, alt)) : wornAmong(_mapNear, at[0], at[1], (w, cx, cz) => ground(w, cx, cz, nowMinutes));
  _mapIntensity = worn.intensity;
  _fieldCells = skyCells(_mapNear, at[0], at[1], law ? null : (w, cx, cz) => ground(w, cx, cz, nowMinutes)).filter((c) => c.d - c.r <= FIELD_RANGE_M).sort((a, b) => b.imp - a.imp);
  if (law) {
    const mine = worn.system ? `${worn.system.id}:${worn.raw}` : null;
    for (const c of _fieldCells) {
      if (!isWet(c.raw)) continue;
      c.snow = c.id === mine && worn.share != null ? worn.share : wornAmong(_mapNear, c.near[0], c.near[1], null, lawAir(nowMinutes)).share ?? snowShareAt(c.near[0], c.near[1], nowMinutes, null, { intensity: c.fall, snow: c.raw === 'snow' ? c.fall : 0, cover: 1 });
      c.word = phaseRound(c.raw, c.snow);
    }
    _fieldInside = _fieldCells.find((c) => c.id === mine) ?? null;
  } else {
    _fieldInside = _fieldCells.find((c) => c.d < c.r && insideClip(c, at[0], at[1]) && c.word === worn.word) ?? null;
  }
  _mapApproach = approachAt(_mapNear, at[0], at[1]);
  const away = _mapSampledAt === null || minute < _mapSampledAt || minute - _mapSampledAt > STALE_DRAIN_MINUTES
    || !_mapAt || Math.hypot(at[0] - _mapAt[0], at[1] - _mapAt[1]) > MAP_JUMP_M;
  _mapAt = [at[0], at[1]]; _mapSampledAt = minute;
  const changed = _set(WEATHER_ENUM[worn.raw], climateIndex, nowMinutes, at, law ? worn : null);
  if (how === 'jump' || away) _arrivals++;
  if (changed && (how === 'jump' || away)) _jumps++;
  else if (changed) _crossings++;
  return changed;
}
export function mapGround(climateAt) {
  const ground = (word, x, z, minutes, altitude = null, fall = null) => {
    if (word !== 'rain' && word !== 'thunder' && word !== 'snow') return word;
    if (precipLawOn()) return phaseWord(word, x, z, minutes, altitude, fall);
    const px = pixelOfField(x, z);
    return WEATHER_TYPES[overGround(WEATHER_ENUM[word], climateAt(px.x, px.y), minutes)];
  };
  ground.lawAir = (minutes, altitude = null) => (precipLawOn() ? lawAir(minutes, altitude) : null);
  ground.strikes = (x, z, minutes) => precipLawOn() || ground('thunder', x, z, minutes) === 'thunder';
  return ground;
}

export const PHASE_INTENSITY = 0.6;
let _precipOverride = null;
export function setPrecipLaw(on) { _precipOverride = on == null ? null : !!on; }
export function precipLawOn() {
  if (_precipOverride !== null) return _precipOverride;
  return (pageHas('online') || pageParam('biomeprecip') !== 'off') && snowGroundLawOn() && weatherMapOn() && airGround() !== null;
}
export function snowShareAt(x, z, minutes, altitude = null, fall = null) {
  return snowShareOf(airTemperature(x, z, altitude, minutes, skyMinuteOfEvent(minutes), fall));
}
export const lawAir = (minutes, altitude = null) => (x, z, fall) => snowShareAt(x, z, minutes, altitude, fall);
export function phaseWord(word, x, z, minutes, altitude = null, fall = null) {
  if (word !== 'rain' && word !== 'thunder' && word !== 'snow') return word;
  return phaseRound(word, snowShareAt(x, z, minutes, altitude, fall ?? { intensity: PHASE_INTENSITY, snow: word === 'snow' ? PHASE_INTENSITY : 0, cover: 1 }));
}
export function phaseRound(raw, share) {
  return share >= 0.5 ? 'snow' : raw === 'snow' ? 'rain' : raw;
}
let _snowShare = 0;
let _systems = 0;
let _phaseFlip = false;
export const currentSnowShare = () => (precipLawOn() ? _snowShare : _current === WEATHER_ENUM.snow ? 1 : 0);
export const weatherSystemStamp = () => _systems;
export const weatherPhaseFlip = () => _phaseFlip;
export const systemWordOf = (word) => (precipLawOn() && word === WEATHER_TYPES[_current] ? WEATHER_TYPES[_raw] : word);

export function sampleWeatherIndoors(nowMinutes, climateIndex, at, climateAt) {
  if (!weatherMapOn() || !at || !climateAt) return false;
  return sampleWeatherMap(nowMinutes, climateIndex, at, climateAt, 'jump');
}

let _snowGroundOverride = null;
let _snowGroundUrlDoor = null;
export function setSnowGroundLaw(on) { _snowGroundOverride = on == null ? null : !!on; }
export function snowGroundLawOn() {
  if (_snowGroundOverride !== null) return _snowGroundOverride;
  _snowGroundUrlDoor ??= new URLSearchParams(globalThis.location?.search ?? '').get('snowground') !== 'off';
  return _snowGroundUrlDoor && isEnhanced() && !!getPref('enhancedEnvironments');
}
export function overGround(word, climateIndex, nowMinutes) {
  if (!snowGroundLawOn() || (word !== WEATHER_ENUM.rain && word !== WEATHER_ENUM.thunder && word !== WEATHER_ENUM.snow)) return word;
  if (nowMinutes == null || !Number.isFinite(nowMinutes)) return word;
  const snowy = groundWearsSnow(getWorldClimateSettings(climateIndex), climateSeasonFromMinutes(skyMinuteOfEvent(nowMinutes)));
  if (word === WEATHER_ENUM.snow) return snowy ? word : WEATHER_ENUM.rain;
  return snowy ? WEATHER_ENUM.snow : word;
}
function _set(next, climateIndex, nowMinutes, at = null, worn = null) {
  const prevRaw = _raw, prev = _current;
  _raw = next;
  let word, changed;
  if (at && precipLawOn() && nowMinutes != null && Number.isFinite(nowMinutes)) {
    const raw = WEATHER_TYPES[next];
    if (isWet(raw)) {
      _snowShare = worn?.share ?? snowShareAt(at[0], at[1], nowMinutes, Number.isFinite(at[2]) ? at[2] : null, worn?.fall ?? null);
      word = WEATHER_ENUM[phaseRound(raw, _snowShare)];
    } else {
      word = next;
    }
    changed = next !== prevRaw;
  } else {
    word = overGround(next, climateIndex, nowMinutes);
    _snowShare = word === WEATHER_ENUM.snow ? 1 : 0;
    changed = word !== prev;
  }
  if (word !== prev) _phaseFlip = !changed;
  _current = word;
  if (changed) _systems++;
  return changed;
}

export function setWeather(type) {
  const w = typeof type === 'string' ? WEATHER_ENUM[type] : type;
  if (w == null) return false;
  _current = w;
  _raw = w;
  _snowShare = w === WEATHER_ENUM.snow ? 1 : 0;
  _systems++; _phaseFlip = false;
  return true;
}

export const ZONE_CLIMATES = Object.freeze([CLIMATES.Desert, CLIMATES.Mountain, CLIMATES.Rainforest, CLIMATES.Swamp, CLIMATES.Subtropical, CLIMATES.Woodlands]);

export function setClimateWeathers(season, rolls = Math.random) {
  // Zones roll in the classic slot order: Desert, Mountain, Rainforest, Swamp, Subtropical, Woodlands.
  for (let zone = 0; zone < 6; zone++) _climateWeathers[zone] = rollWeather(ZONE_CLIMATES[zone], season, rolls);
  _climateWeathersValid = true;
  _zoneChangedAtMinutes.fill(null);
}

const zoneOf = (climateIndex) => CLIMATE_INDICES[climateIndex - CLIMATES.Ocean];

export function weatherForClimate(climateIndex) {
  const zone = zoneOf(climateIndex);
  // An unknown climate answers the current weather unchanged, where the classic code would throw.
  return zone == null ? _current : _climateWeathers[zone];
}

// Applies the destination climate slot on every arrival, with no fresh roll. The classic game stops doing this for
// the rest of the session once any save has loaded; this port does not.
export function applyClimateWeather(climateIndex, nowMinutes = null, at = null, climateAt = null) {
  if (at && climateAt && nowMinutes != null && weatherMapOn()) return sampleWeatherMap(nowMinutes, climateIndex, at, climateAt, 'jump');
  let changed = applyFromArray(climateIndex, nowMinutes);
  if (changed) _jumps++;
  if (at && climateAt && sampleWeatherField(nowMinutes, climateIndex, at, climateAt, changed ? 'drain' : 'jump')) changed = true;
  return changed;
}

function applyFromArray(climateIndex, nowMinutes) {
  return _set(weatherForClimate(climateIndex), climateIndex, nowMinutes);
}

let _heard = null;
let _heardGain = 1;
let _heardAtJump = -1;
let _heardFall = null;
export function setHeardWeather(word, rainGain = 1, fall = null) {
  _heard = word ?? null; _heardGain = Number.isFinite(rainGain) ? Math.max(0, Math.min(1, rainGain)) : 1; _heardAtJump = _jumps;
  _heardFall = fall && fall.snow != null && Number.isFinite(fall.intensity) ? { level: Math.max(0, Math.min(1, fall.intensity)), snow: Math.max(0, Math.min(1, fall.snow)) } : null;
}
export const heardWeather = () => (_heard != null && _heardAtJump === _jumps ? _heard : currentWeather());
export const heardRainGain = () => (_heard != null && _heardAtJump === _jumps ? _heardGain : 1);
export const fallingWeather = (shown = currentWeather()) => (_heard != null && _heardAtJump === _jumps ? { word: _heard, level: _heardFall?.level ?? _heardGain, snow: _heardFall?.snow ?? null } : { word: shown, level: 1, snow: null });

export const weatherJumpStamp = () => _jumps;

export function rollClimateWeathersForDay(nowMinutes, rolls = Math.random) {
  setClimateWeathers(seasonValue(dateFromClassicMinutes(skyMinuteOfEvent(nowMinutes))), rollsFor(nowMinutes, rolls));
  _climateWeathersRolled = true;
  _updateFromClimateArray = true;
  _rolledAtMinutes = stampRoll(nowMinutes);
}

export function tickWeather(nowMinutes, climateIndex, rolls = Math.random) {
  if (!_climateWeathersRolled) {
    setClimateWeathers(seasonValue(dateFromClassicMinutes(skyMinuteOfEvent(nowMinutes))), rollsFor(nowMinutes, rolls));
    _climateWeathersRolled = true;
    _updateFromClimateArray = true;
    _rolledAtMinutes = stampRoll(nowMinutes);
  }
  if (!_updateFromClimateArray) return false;
  if (weatherMapOn()) return false;
  _updateFromClimateArray = false;
  const changed = applyFromArray(climateIndex, nowMinutes);
  // A live drain (the day turned under the player) is a front. A stale one, rolled while the player was inside,
  // is a jump.
  const zone = zoneOf(climateIndex);
  const rolledAt = (zone != null ? _zoneChangedAtMinutes[zone] : null) ?? _rolledAtMinutes;
  if (changed && rolledAt != null && nowMinutes - rolledAt > STALE_DRAIN_MINUTES) _jumps++;
  return changed;
}

// A respawn into a different climate base type rolls directly for the destination climate and season.
export function weatherRespawn(nowMinutes, climateIndex, rolls = Math.random, at = null, climateAt = null) {
  const base = getWorldClimateSettings(climateIndex).climateType;
  if (at && climateAt && weatherMapOn()) { _lastClimateBase = base; return sampleWeatherMap(nowMinutes, climateIndex, at, climateAt, 'jump'); }
  if (base === _lastClimateBase) return false;
  _lastClimateBase = base;
  if (at && climateAt && weatherFieldOn()) return sampleWeatherField(nowMinutes, climateIndex, at, climateAt, 'jump');
  const next = rollWeather(climateIndex, seasonValue(dateFromClassicMinutes(skyMinuteOfEvent(nowMinutes))), rollsFor(nowMinutes, rolls, 1 + climateIndex));
  if (!_set(next, climateIndex, nowMinutes)) return false;
  _jumps++;
  return true;
}

export const snapshotWeather = () => currentWeather();
export function restoreWeather(weather) {
  if (weather != null) setWeather(weather);
  // The loaded sky persists until the next date change rolls the array.
  _climateWeathersRolled = true;
  _updateFromClimateArray = false;
  _jumps++;
  _mapAt = null;
  _evolveHour = null;
  _climateWeathersValid = false;
}

export function importClimateWeathers(converted) {
  if (!converted || converted.length !== 6) return false;
  _climateWeathers = Uint8Array.from(converted);
  _climateWeathersRolled = true;
  _climateWeathersValid = true;
  _zoneChangedAtMinutes.fill(null);
  _updateFromClimateArray = true;
  return true;
}

// Enhanced lane: at each game hour boundary every zone re-rolls with EVOLVE_CHANCE_PER_HOUR from a generator
// seeded by the hour and zone, never the classic sequence, so every client evolves alike. A changed slot raises the
// drain flag.
export const EVOLVE_CHANCE_PER_HOUR = 0.12;
const EVOLVE_SEED = 0x5EED;
let _evolveOverride = null;
let _evolveUrlDoor = null;
let _evolveHour = null;

export function setWeatherEvolution(on) { _evolveOverride = on == null ? null : !!on; }
export function weatherEvolutionOn() {
  if (_evolveOverride !== null) return _evolveOverride;
  _evolveUrlDoor ??= new URLSearchParams(globalThis.location?.search ?? '').get('evolve') !== 'off';
  return _evolveUrlDoor && isEnhanced() && !!getPref('enhancedEnvironments');
}

export function evolveClimateWeathers(nowMinutes) {
  const hour = Math.floor(nowMinutes / 60);
  if (weatherMapOn()) { _evolveHour = hour; return false; }
  if (!weatherEvolutionOn() || !_climateWeathersValid || _evolveHour === null || hour < _evolveHour) { _evolveHour = hour; return false; }
  if (hour === _evolveHour) return false;
  const season = seasonValue(dateFromClassicMinutes(skyMinuteOfEvent(nowMinutes)));
  let changedAny = false;
  for (let h = Math.max(_evolveHour + 1, hour - 23); h <= hour; h++) {
    for (let zone = 0; zone < 6; zone++) {
      const r = seededRng((h * 6 + zone) ^ EVOLVE_SEED);
      if (r() >= EVOLVE_CHANCE_PER_HOUR) continue;
      const next = rollWeather(ZONE_CLIMATES[zone], season, r);
      if (next !== _climateWeathers[zone]) {
        _climateWeathers[zone] = next;
        _zoneChangedAtMinutes[zone] = h * 60;
        changedAny = true;
      }
    }
  }
  _evolveHour = hour;
  if (!changedAny) return false;
  _updateFromClimateArray = true;
  return true;
}

export function resetWeatherSim() {
  _sharedWeather = false;
  _climateWeathers = new Uint8Array(6);
  _current = WEATHER_ENUM.sunny;
  _raw = WEATHER_ENUM.sunny;
  _snowGroundOverride = null; _snowGroundUrlDoor = null;
  _precipOverride = null; _snowShare = 0; _systems = 0; _phaseFlip = false;
  _climateWeathersRolled = false;
  _updateFromClimateArray = false;
  _lastClimateBase = CLIMATE_BASE_TYPES.None;
  _jumps = 0;
  _heard = null; _heardGain = 1; _heardAtJump = -1; _heardFall = null;
  _crossings = 0; _fieldCells = []; _fieldInside = null; _fieldOverride = null; _fieldUrlDoor = null;
  _mapOverride = null; _mapUrlDoor = null; _mapAt = null; _mapSampledAt = null;
  _mapNear = []; _mapNearAt = null; _mapNearMinute = null; _mapNearLookup = null; _mapIntensity = 0; _mapApproach = 0; _arrivals = 0;
  _rolledAtMinutes = null;
  _zoneChangedAtMinutes = new Array(6).fill(null);
  _climateWeathersValid = false;
  _evolveOverride = null;
  _evolveUrlDoor = null;
  _evolveHour = null;
}
