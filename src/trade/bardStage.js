// @ts-check
import { createBardSynth } from './tavern/bardSynth.js';
import { t } from '../ui/textManager.js';
import { music } from '../audio/music.js';

export const BARD_HOUSE_VOLUME = 0.5;

/** @param {{ send?: (tune: any) => boolean, say?: (line: string) => void }} deps */
export function createBardStage({ send = () => false, say = () => {} } = {}) {
  const synth = createBardSynth();
  const hush = (/** @type {boolean} */ on) => { try { music.setMuted(on, 'bard'); } catch { } };
  return {
    play(/** @type {any} */ tune) { if (synth.play(tune, BARD_HOUSE_VOLUME, 0.15, () => hush(false))) hush(true); return !!send(tune); },
    heard(/** @type {{ id: string, name: string, tune: any }} */ m) {
      if (synth.playing) return;
      if (synth.play(m.tune, BARD_HOUSE_VOLUME, 0.15, () => { hush(false); synth.applause(0.6); })) hush(true);
      say(t('bguild.bards.hears', '{name} plays "{title}".', { name: m.name || '?', title: m.tune.title }));
    },
    stop() { synth.stop(); hush(false); },
    applause(/** @type {number} */ warmth) { synth.applause(warmth); },
    get playing() { return synth.playing; },
    get elapsedMs() { return synth.elapsedMs; },
  };
}
