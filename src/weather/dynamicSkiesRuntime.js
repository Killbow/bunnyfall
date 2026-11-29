// One sky instance the controller ticks: presets, weather changes, day parts, moons, fog color, and lightning.
// Pure, with no GL or DOM, so node runs it against the vendored presets.

import {
  WEATHER_PRESET, parseSkyboxSetting, parseLightCurve, fogSettingsFromPresets, fogPresetKey,
  initMaterial, applySkyboxSettings, applyLunarPhases, moonDirection,
  DAY_PARTS, dayPartOfHour, weatherIndexOf, dayTimeOf,
  worldTimeSeconds, sunLightDirection, sunLightColor, fogColorNow, FOG_COLOR_INTERVAL_SECONDS,
  LightningFlash, windDirectionRoll, pixelSnowSettings, parseHtmlColor,
} from './dynamicSkies.js';
import { dateFromClassicMinutes } from '../world/gameDate.js';

export class DynamicSkies {
  /**
   * @param {object} assets
   * @param {object} settings
   * @param {() => number} rng
   */
  constructor(assets, settings = {}, rng = Math.random, { classicMinutes = null } = {}) {
    this.rng = rng;
    this.settings = settings;
    this.skyboxSettings = {};
    for (const [weather, name] of Object.entries(WEATHER_PRESET)) {
      const s = parseSkyboxSetting(assets.presets[name]);
      this.skyboxSettings[weather] = [s, s];
    }
    this.fogSettings = fogSettingsFromPresets(assets.fogPresets, settings.densitySetting ?? 1);
    this.lightCurve = parseLightCurve(assets.lightCurve);
    this.mat = initMaterial(windDirectionRoll(rng));
    this.currentDayPart = DAY_PARTS.None;
    this.dayTime = false;
    this.hour = 0;
    this.minutes = 0;
    this.currentWeather = 'sunny';
    this.forceWeatherUpdate = true;
    this.pendingWeather = false;
    this.pendingWeatherType = 'sunny';
    this.pendingSkyboxSettings = null;
    this.pendingWindDirection = 0;
    this._seenWeather = null;
    this.lightningFlash = new LightningFlash(rng);
    this.lightningSubscriptions = 0;
    this.lightningCoroutine = false;
    this.fogColor = null;
    this.lastFogUpdate = null;
    this.playerInside = false;
    this.pixelSnow = settings.ActivatePixelSnow ? pixelSnowSettings(settings) : null;
    this.phases = classicMinutes === null ? null : applyLunarPhases(this.mat, dateFromClassicMinutes(classicMinutes));
    this._seconds = null;
    this._insideSince = null;
    this.onWeatherChange('sunny');
    this.setFogDistance('sunny');
  }

  weatherIndex() { return weatherIndexOf(this.currentDayPart); }

  onWeatherChange(weather) {
    if (this.pendingWeather === true) return;
    if (weather !== this.currentWeather || this.forceWeatherUpdate === true) {
      this.forceWeatherUpdate = false;
      this.pendingWeatherType = weather;
      const index = this.weatherIndex();
      this.pendingWindDirection = windDirectionRoll(this.rng);
      this.pendingSkyboxSettings = (this.skyboxSettings[weather] ?? this.skyboxSettings.sunny)[index];
      this.pendingWeather = true;
      // Listener subscriptions are a count, as in the original: leaving a thunder interior subscribes again
      // without a coroutine, so the next weather change can subscribe a second time.
      if (this.pendingWeatherType === 'thunder') {
        if (!this.lightningCoroutine) {
          this.lightningCoroutine = true;
          this.lightningSubscriptions++;
        }
      } else if (this.lightningCoroutine) {
        this.lightningCoroutine = false;
        this.lightningSubscriptions = Math.max(0, this.lightningSubscriptions - 1);
      }
    }
  }

  applyPendingWeatherSettings() {
    if (this.pendingWeather === true) {
      applySkyboxSettings(this.mat, this.pendingSkyboxSettings);
      this.currentWeather = this.pendingWeatherType;
      this.setFogColor(this.dayTime);
      this.setFogDistance(this.pendingWeatherType);
      this.pendingWeather = false;
    }
  }

  setFogDistance(weather) {
    const setting = this.skyboxSettings[weather] ?? this.skyboxSettings.sunny;
    this.mat._FogDistance = setting[this.weatherIndex()].FogDistance;
  }

  fogSettingsFor(weather) {
    return this.fogSettings[fogPresetKey(weather)];
  }

  setFogColor(_day) {
    const setting = this.skyboxSettings[this.currentWeather];
    if (!setting) return;
    const s = setting[this.weatherIndex()];
    this.mat._FogDayColor = parseHtmlColorOr(s.FogDayColor, this.mat._FogDayColor);
    const c = fogColorNow(s, this.mat._AtmosphereLerpDuration, this._sunDir?.[1] ?? 0);
    if (c) this.fogColor = c;
    if (this.fogColor) this.mat._FogColor = [this.fogColor[0], this.fogColor[1], this.fogColor[2], 1];
  }

  weatherJump(weather) {
    if (weather === undefined) { this._seenWeather = null; return; }
    this.forceWeatherUpdate = true;
    this.pendingWeather = false;
    this.onWeatherChange(weather);
    this.forceWeatherUpdate = false;
    this.pendingWeather = true;
  }

  get lightningListening() { return this.lightningSubscriptions > 0; }

  onAmbientEffect(playerPos, storm = true) {
    if (this.playerInside) return;
    if (!this.lightningSubscriptions || !storm) return;
    let hit = false;
    for (let i = 0; i < this.lightningSubscriptions; i++) hit = this.lightningFlash.startFlash(playerPos) || hit;
    return hit;
  }

  setInside(inside) {
    this.playerInside = !!inside;
    if (inside && this.pendingWeatherType === 'thunder') {
      this.lightningSubscriptions = Math.max(0, this.lightningSubscriptions - 1);
      this.lightningCoroutine = false;
      this.lightningFlash.stopAll();
    } else if (!inside && this.pendingWeatherType === 'thunder') {
      this.lightningSubscriptions++;
    }
    // Under other weathers the teardown does not run; the real seconds spent inside are charged to the flash
    // on the first frame back outside.
    if (inside) this._insideSince = this._seconds;
  }

  /**
   * @param {object} f
   * @returns
   */
  tick(f) {
    const dt = f.dt ?? 0;
    if (this._insideSince !== null) {
      if (f.seconds !== undefined && f.seconds > this._insideSince) {
        this.lightningFlash.tick(0);
        this.lightningFlash.tick(f.seconds - this._insideSince);
      }
      this._insideSince = null;
    }
    this._seconds = f.seconds ?? this._seconds;
    // The first weather word, and the first after a jump, counts as a load: it is forced onto the sky because
    // onWeatherChange ignores events while an apply is pending.
    if (this._seenWeather === null) {
      this._seenWeather = f.weather;
      this.weatherJump(f.weather);
    } else if (f.weather !== this._seenWeather) {
      this._seenWeather = f.weather;
      this.onWeatherChange(f.weather);
    }
    const minuteOfDay = f.minuteOfDay;
    this._sunDir = sunLightDirection(minuteOfDay);
    if (this.lastFogUpdate === null || f.seconds - this.lastFogUpdate >= FOG_COLOR_INTERVAL_SECONDS) {
      this.setFogColor(this.dayTime);
      this.lastFogUpdate = f.seconds;
    }
    this.hour = Math.floor(((minuteOfDay % 1440) + 1440) % 1440 / 60);
    this.minutes = Math.floor(((minuteOfDay % 1440) + 1440) % 1440 % 60);
    this.forceWeatherUpdate = true;
    const part = dayPartOfHour(this.hour);
    if (part !== DAY_PARTS.None && part !== this.currentDayPart) {
      this.dayTime = dayTimeOf(part);
      this.currentDayPart = part;
      this.onWeatherChange(this.currentWeather);
    }
    const date = dateFromClassicMinutes(f.classicMinutes ?? 0);
    this.phases = applyLunarPhases(this.mat, date);
    this.mat._WorldTime = worldTimeSeconds(minuteOfDay);
    this.applyPendingWeatherSettings();
    this.lightningLight = this.lightningFlash.tick(dt, f.playerPos ?? null);
    const lightColor = sunLightColor(minuteOfDay, this.lightCurve, f.weatherScale ?? 1);
    return {
      mat: this.mat,
      sunDir: this._sunDir,
      lightColor,
      clearColor: this.fogColor ?? [0, 0, 0],
      fogColor: this.fogColor,
      weather: this.currentWeather,
      phases: this.phases,
    };
  }

  moonDirection(which = 'Moon') {
    return moonDirection(this.mat, which);
  }
}

function parseHtmlColorOr(hex, fallback) {
  return parseHtmlColor(hex) ?? fallback;
}
