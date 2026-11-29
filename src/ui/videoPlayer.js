
import { getFloat } from '../platform/settings.js';
import { guiFilterOptions } from '../render/worldTextureFilter.js';
import { UP_Y } from '../world/mat4.js';
import { VidFile, VID_BLOCK_TYPES } from '../formats/vidFile.js';
import { NATIVE_W, NATIVE_H, drawImg, nativeMetrics } from './nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { audio } from '../audio/audio.js';
import { music } from '../audio/music.js';
import { muteAmbientForVideo, unmuteAmbientForVideo } from '../audio/ambientEffects.js';

const VIDEO_BLOCKS = [
  VID_BLOCK_TYPES.Video_StartFrame,
  VID_BLOCK_TYPES.Video_IncrementalFrame,
  VID_BLOCK_TYPES.Video_IncrementalRowOffsetFrame,
];
const AUDIO_BLOCKS = [
  VID_BLOCK_TYPES.Audio_StartFrame,
  VID_BLOCK_TYPES.Audio_IncrementalFrame,
];

export class VideoPlayer {
  /**
   * @param {object} deps
   * @param {object} deps.renderer
   * @param {function():number} [deps.now]
   * @param {function():AudioContext} [deps.audioContext]
   * @param {number} [deps.soundVolume]
   * @param {string} [deps.textureKey]
   */
  constructor({ renderer, now, audioContext, soundVolume = null, textureKey = 'vid:frame' } = {}) {
    this.renderer = renderer;
    // Resolved once: a context appearing mid-playback would move the clock origin under a running stream.
    const ctx = (audioContext ?? (() => audio.ctx))();
    // Only a running context can be the clock: a suspended one has currentTime pinned at 0 and stalls pacing.
    this._ctx = (ctx == null || (ctx.state ?? 'running') === 'running') ? ctx : null;
    this._now = now ?? (() => (this._ctx
      ? this._ctx.currentTime
      : (typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000)));
    this.soundVolume = soundVolume;
    this.textureKey = textureKey;

    this.vidFile = new VidFile();
    this.playing = false;
    this._tex = null;
    this._opened = false;
    this._nextEventTime = this._now();
    this._lastPlayedAudioFrame = false;
  }

  get frameTexture() { return this._tex; }
  get endOfFile() { return this.vidFile.endOfFile; }

  open(bytes) {
    try {
      if (!this.vidFile.open(bytes)) throw new Error('empty video file');
    } catch (e) {
      console.error(`Failed to open video file: ${e?.message ?? e}`);
      return false;
    }
    this._opened = true;
    return true;
  }

  play(bytes) {
    const ok = this.open(bytes);
    this.playing = true;
    return ok;
  }

  update() {
    this.next();
  }

  next() {
    if (!this._opened) return;
    if (this.vidFile.endOfFile || !this.playing) return;

    const time = this._now();
    // DFU parity: the gate uses the delay of the block already read.
    if (time + this.vidFile.frameDelay < this._nextEventTime) return;

    this.vidFile.readNextBlock();
    // One retry only, as in DFU, so a second null block ends the update with nothing played.
    if (this.vidFile.lastBlockType === VID_BLOCK_TYPES.Null) this.vidFile.readNextBlock();

    if (AUDIO_BLOCKS.includes(this.vidFile.lastBlockType)) {
      this._playAudioBlock();
      this._nextEventTime += this.vidFile.frameDelay;
      this._lastPlayedAudioFrame = true;
    }

    if (VIDEO_BLOCKS.includes(this.vidFile.lastBlockType)) {
      this._uploadFrame();

      // Video-only parts must not advance the clock after an audio block, or playback runs too fast.
      if (!this._lastPlayedAudioFrame) {
        this._nextEventTime += this.vidFile.frameDelay;
      }

      this._lastPlayedAudioFrame = false;
    }
  }

  _playAudioBlock() {
    const ctx = this._ctx;
    if (!ctx) return null;

    const src = this.vidFile.audioBuffer;
    const srcLength = src.length;
    // One empty sample at each end prevents clicks and pops.
    const dstLength = srcLength + 2;
    let pos = 1;

    const divisor = 1 / 128;
    const data = new Float32Array(dstLength);
    for (let i = 0; i < srcLength; i++) {
      data[pos++] = (src[i] - 128) * divisor;
    }

    const clip = ctx.createBuffer(1, dstLength, this.vidFile.sampleRate);
    clip.getChannelData(0).set(data);

    const source = ctx.createBufferSource();
    source.buffer = clip;
    const gain = ctx.createGain();
    gain.gain.value = this.soundVolume ?? getFloat('Controls', 'SoundVolume', 0, 1);
    source.connect(gain).connect(ctx.destination);
    source.start(this._nextEventTime);
    if (typeof window !== 'undefined') window.__vidClips = (window.__vidClips ?? 0) + 1;
    return source;
  }

  _uploadFrame() {
    const fb = this.vidFile.frameBuffer;
    this.renderer.releaseTexture?.('vid', this.textureKey);
    this._tex = this.renderer.uploadTexture('vid', this.textureKey, {
      width: this.vidFile.frameWidth,
      height: this.vidFile.frameHeight,
      colors: new Uint32Array(fb.buffer, fb.byteOffset, fb.length / 4),
    }, guiFilterOptions('GUI', 'VideoFilterMode'));   // DFU's DaggerfallVideo samples a frame with GUI/VideoFilterMode
    return this._tex;
  }

  draw(m) {
    if (!this._opened || this.vidFile.endOfFile || !this._tex) return false;
    drawImg(this.renderer, { tex: this._tex, w: NATIVE_W, h: NATIVE_H }, m, 0, 0);
    return true;
  }

  shouldClose(anyKeyDown = false, endOnAnyKey = true, backButtonDown = false) {
    // The back button sits outside the endOnAnyKey gate, so Escape skips videos that no other key can.
    return (endOnAnyKey && anyKeyDown) || backButtonDown || (this.endOfFile && this.playing);
  }

  dispose() {
    this.playing = false;
    if (this._tex) {
      this.renderer.releaseTexture?.('vid', this.textureKey);
      this._tex = null;
    }
  }
}

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const LIGHT = UP_Y;

function defaultListen(onAnyKey) {
  if (typeof window === 'undefined') return () => {};
  const events = ['pointerdown', 'keydown', 'touchstart'];
  const handler = (ev) => onAnyKey(ev?.key === 'Escape');
  for (const ev of events) window.addEventListener(ev, handler, { passive: true });
  return () => { for (const ev of events) window.removeEventListener(ev, handler); };
}

const VIDEO_CLASS = 'vid-playing';
const VIDEO_HIDES = ['.hud', '.dfchat', '.qtrack', '.dfparty', '.notice-stack', '.wb-boss-bar', '.rvncard-stack', '.lootbanner-stack'];
function coverOverlays(on) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  try {
    if (on && !document.getElementById('vid-playing-style')) {
      const style = document.createElement('style');
      style.id = 'vid-playing-style';
      style.textContent = `${VIDEO_HIDES.map((s) => `html.${VIDEO_CLASS} ${s}`).join(',')} { visibility: hidden !important; }`;
      document.head?.append(style);
    }
    document.documentElement.classList.toggle(VIDEO_CLASS, on);
  } catch { }
}

export function playVideo(canvas, renderer, bytes, {
  endOnAnyKey = true, soundVolume = null, audioContext, now,
  raf = (fn) => requestAnimationFrame(fn),
  listen = defaultListen,
} = {}) {
  return new Promise((resolve) => {
    const player = new VideoPlayer({ renderer, soundVolume, audioContext, now });
    if (!player.play(bytes)) { resolve(false); return; }
    // After the open check: that early return skips finish(), so a mute raised earlier would never lift.
    coverOverlays(true);
    music.setMuted(true);
    muteAmbientForVideo();

    let anyKey = false;
    let backDown = false;
    let settled = false;
    const detach = listen((back = false) => { anyKey = true; if (back) backDown = true; });
    const finish = (played) => {
      if (settled) return;
      settled = true;
      coverOverlays(false);
      music.setMuted(false);
      unmuteAmbientForVideo();
      detach();
      try { player.dispose(); } catch { }
      resolve(played);
    };
    const frame = () => {
      try {
        player.update();
        renderer.beginFrame(IDENTITY, IDENTITY, LIGHT);
        drawMenuBackdrop(renderer, canvas);
        player.draw(nativeMetrics(canvas));
      } catch (e) {
        // A reader throw must settle here, or the frame loop dies and main.js awaits forever.
        console.warn('[video] playback stopped:', e?.message ?? e);
        finish(false);
        return;
      }
      if (player.shouldClose(anyKey, endOnAnyKey, backDown)) {
        finish(true);
        return;
      }
      raf(frame);
    };
    raf(frame);
  });
}
