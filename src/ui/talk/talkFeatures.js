// @ts-check
// BUNNYFALL RP-TALK: bubbles and typing dots under
// Interface, talking voices under Sound. Each player picks their own.
import { t, localizedText } from '../textManager.js';

const tier = (/** @type {any} */ value, /** @type {() => string} */ label) => Object.freeze(Object.defineProperty([value], 1, { enumerable: true, get: label }));
const pct = (/** @type {number} */ v) => () => `${Math.round(v * 100)}%`;

export const TALK_FEATURES = Object.freeze([
  Object.freeze({
    id: 'rp-talk-bubbles',
    group: 'interface',
    get title() { return t('features.talkBubbles.title', 'Speech bubbles'); },
    get note() { return t('features.talkBubbles.note', 'Shows what players nearby say on Local in a bubble over their heads, typed out as they speak, with *actions* in italics.'); },
    get effect() { return t('features.effect.atOnce', 'Takes effect at once.'); },
    kinds: Object.freeze(['enhanced']),
    control: Object.freeze({ store: 'prefs', key: 'talkBubbles', initial: true, online: 'player' }),
  }),
  Object.freeze({
    id: 'rp-talk-dots',
    group: 'interface',
    get title() { return t('features.talkBubbles.dots', 'Typing dots'); },
    get note() { return t('features.talkBubbles.dotsNote', 'Shows dots over nearby players while they type in Local chat.'); },
    get effect() { return t('features.effect.atOnce', 'Takes effect at once.'); },
    kinds: Object.freeze(['enhanced']),
    control: Object.freeze({ store: 'prefs', key: 'talkDots', initial: true, online: 'player' }),
  }),
  Object.freeze({
    id: 'rp-talk-voices',
    group: 'sound',
    get title() { return t('features.talkVoices.title', 'Talking voices'); },
    get note() { return t('features.talkVoices.note', 'Players babble in their own voice as their words appear. Choose yours with /voice. Follows the Sound volume.'); },
    get effect() { return t('features.effect.atOnce', 'Takes effect at once.'); },
    kinds: Object.freeze(['enhanced']),
    control: Object.freeze({
      store: 'prefs', key: 'talkVoiceVolume', initial: 0.6, online: 'player',
      tiers: Object.freeze([tier(0, () => localizedText('off', 'Off')), tier(0.3, pct(0.3)), tier(0.6, pct(0.6)), tier(1, pct(1))]),
      also: Object.freeze([
        Object.freeze({ store: 'prefs', key: 'talkHearOthers', initial: true, online: 'player' }),
        Object.freeze({ store: 'prefs', key: 'talkHearMine', initial: true, online: 'player' }),
      ]),
      parts: Object.freeze([
        Object.freeze({ key: 'talkHearOthers', get label() { return t('features.talkVoices.others', 'Others’ voices'); } }),
        Object.freeze({ key: 'talkHearMine', get label() { return t('features.talkVoices.mine', 'My own voice'); } }),
      ]),
    }),
  }),
]);
