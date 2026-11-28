import { EnhancedSkyRenderer, skyState, WEATHER_SKY, WIND_SECONDS_PER_MINUTE } from '../render/enhancedSky.js';
import { cloudsStateUnderMod, dynamicMoonState } from '../render/dynamicSkiesBridge.js';
import { MINUTES_PER_DAY, lunarPhaseFractionsFromMinutes } from '../world/gameDate.js';
import { DynamicSkiesRenderer } from '../render/dynamicSkiesRenderer.js';
import { DynamicSkies } from '../weather/dynamicSkiesRuntime.js';
import { dynamicSkiesAssets, loadDynamicSkiesTexture, DYNAMIC_SKIES_TEXTURES } from '../weather/dynamicSkiesAssets.js';
import { weatherSunlightScale } from '../world/weather.js';
import { CloudNoise } from '../render/cloudNoise.js';
import { VolumetricClouds, QUALITY as CLOUD_QUALITY } from '../render/volumetricClouds.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
if (!gl) throw new Error('webgl2 unavailable');
const dynamicOn = params.get('sky') === 'dynamic';
const sky = dynamicOn ? new DynamicSkiesRenderer(gl) : new EnhancedSkyRenderer(gl);
const dyn = dynamicOn ? new DynamicSkies(dynamicSkiesAssets(), { densitySetting: Number(params.get('density')) || 1 }) : null;
let texturesPending = 0;
if (dynamicOn) {
  for (const name of DYNAMIC_SKIES_TEXTURES) {
    if (name === 'PixelSnow') continue;
    texturesPending++;
    loadDynamicSkiesTexture(name).then((img) => sky.setTexture(name, img)).catch((e) => console.warn(e?.message ?? e)).finally(() => { texturesPending--; });
  }
}
if (dynamicOn) sky.bandDither = params.get('bands') !== 'raw';
const cloudsDoor = params.get('clouds');
let clouds = null;
if (cloudsDoor !== 'off') sky.cloudsExternal = true;
const $ = (id) => document.getElementById(id);
const controls = ['hour', 'weather', 'day', 'yaw', 'pitch', 'fog'];
for (const id of controls) if (params.has(id)) $(id).value = params.get(id);
const still = params.has('still');
$('clouds').value = cloudsDoor === 'off' || Object.hasOwn(CLOUD_QUALITY, cloudsDoor) ? cloudsDoor : 'default';
$('shadowmap').checked = params.has('shadowmap');
const reloadWith = (mutate) => { const p = new URLSearchParams(location.search); mutate(p); location.search = p.toString(); };
$('clouds').addEventListener('change', () => reloadWith((p) => { if ($('clouds').value === 'default') p.delete('clouds'); else p.set('clouds', $('clouds').value); }));
$('shadowmap').addEventListener('change', () => reloadWith((p) => { if ($('shadowmap').checked) p.set('shadowmap', ''); else p.delete('shadowmap'); }));
const noiseView = params.get('noise');
let cloudNoise = null;
if (params.has('nopanel')) document.getElementById('panel').style.display = 'none';
const t0 = performance.now();
let labLast = t0;
const labDrift = [0, 0];

function frame() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  const hour = Number($('hour').value), day = Number($('day').value);
  const minuteOfDay = Math.round((hour % 24) * 60);
  const phases = lunarPhaseFractionsFromMinutes(((405 * 360 + day) * MINUTES_PER_DAY) + minuteOfDay);
  const seconds = still ? 0 : (performance.now() - t0) / 1000;
  const nowReal = performance.now();
  const dtMin = still ? 0 : Math.min(1, (nowReal - labLast) / 1000) / WIND_SECONDS_PER_MINUTE;
  labLast = nowReal;
  const rowWind = (WEATHER_SKY[$('weather').value] ?? WEATHER_SKY.sunny).wind;
  labDrift[0] += rowWind[0] * dtMin * WIND_SECONDS_PER_MINUTE;
  labDrift[1] += rowWind[1] * dtMin * WIND_SECONDS_PER_MINUTE;
  if (noiseView) {
    cloudNoise ??= new CloudNoise(gl, [0, 0, w, h]);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const ch = { r: 0, g: 1, b: 2, a: 3, rgb: 4 }[params.get('ch') ?? 'r'] ?? 0;
    cloudNoise.drawSlice(noiseView, Number(params.get('z') ?? 0.25), ch, Number(params.get('tiles') ?? 1));
    window.__skyReady = true;
    requestAnimationFrame(frame);
    return;
  }
  if (dyn) {
    const labMinutes = ((405 * 360 + day) * MINUTES_PER_DAY) + minuteOfDay;
    sky.setState(dyn.tick({ minuteOfDay, classicMinutes: labMinutes, weather: $('weather').value, seconds, dt: still ? 0 : 1 / 60, weatherScale: weatherSunlightScale($('weather').value, false) }));
  } else {
    const labClock = ((405 * 360 + day) * MINUTES_PER_DAY) + minuteOfDay + (Number(params.get('t')) || 0);
    sky.setState(skyState({ minuteOfDay, weather: $('weather').value, classicMinutes: labClock, phases, seconds, drift: labDrift }));
  }
  sky.fogMix = Number($('fog').value);
  sky.fogColor = sky.clearColor;
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
  const yaw = Number($('yaw').value) * Math.PI / 180, pitch = Number($('pitch').value) * Math.PI / 180;
  sky.draw(yaw, pitch, 65 * Math.PI / 180, w / h);
  if (cloudsDoor !== 'off') {
    clouds ??= new VolumetricClouds(gl, Object.hasOwn(CLOUD_QUALITY, cloudsDoor) ? cloudsDoor : 'default', [0, 0, w, h]);
    const row = WEATHER_SKY[$('weather').value] ?? WEATHER_SKY.sunny;
    const cst = dynamicOn
      ? cloudsStateUnderMod(sky.state, dynamicMoonState(dyn, minuteOfDay, row.cover), { minuteOfDay, weather: $('weather').value, phases, seconds, drift: labDrift })
      : sky.state;
    clouds.testCellSpec ??= params.get('cloudcell');
    clouds.setState(cst, { cover: cst.cloudCover, soft: cst.cloudSoft }, $('weather').value, dtMin, labDrift, 0, [0, 0, 0]);
    clouds.update([0, 0, w, h]);
    if (params.has('shadowmap')) clouds.drawShadowView();
    else clouds.draw(yaw, pitch, 65 * Math.PI / 180, w / h);
  }
  for (const id of ['hour', 'day', 'yaw', 'pitch', 'fog']) $(id + 'V').textContent = $(id).value;
  window.__skyReady = texturesPending === 0 && (!clouds || clouds.sweeps > 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
