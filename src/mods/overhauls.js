// The overhauls: three panels (texture, sound, interface theme), each one choice out of a set.
// An option is a whole look over Features rows, so the panel and the Features home read and write the same rows.

import { FEATURES, resolveControl } from './features.js';
import { getPref, setPref } from '../ui/uiPrefs.js';
import { modSetting, setModSetting } from './modSettings.js';
import { onlineForcedPref, onlineForcedModSetting } from '../platform/onlineLane.js';
import { UI_PACKS } from '../ui/uiPack.js';
import { THEMES } from '../ui/theme/themes.js';
import { activeThemeId, setTheme } from '../ui/theme/themeManager.js';
import { veBase, veAddons, veWorn, classicTexturesWorn, wearVanillaEnhanced, wearClassicTextures, classicBlocked, customTextureNote } from './vanillaEnhanced.js';

const row = (id) => {
  const f = FEATURES.find((x) => x.id === id);
  if (!f) throw new Error(`overhauls: no Features row '${id}'`);
  return f;
};

export function rowEnds(f) {
  const c = resolveControl(f);
  if (c.store === 'prefs' && c.tiers) {
    const def = c.default ?? c.initial;
    return {
      classic: c.tiers[0][0], enhanced: c.tiers.some(([v]) => String(v) === String(def)) ? def : c.tiers[c.tiers.length - 1][0],
      read: () => String(c.read ? c.read() : getPref(c.key)),
      write: (v) => (c.write ?? ((x) => setPref(c.key, x)))(v),
      forced: onlineForcedPref(c.key) !== undefined,
    };
  }
  if (c.store === 'prefs') {
    return { classic: false, enhanced: true, read: () => String(!!getPref(c.key)), write: (v) => setPref(c.key, !!v), forced: onlineForcedPref(c.key) !== undefined };
  }
  if (c.store === 'mods') {
    return {
      classic: false, enhanced: true,
      read: () => String(modSetting(c.vendor, c.key) === true || modSetting(c.vendor, c.key) === 'True'),
      write: (v) => setModSetting(c.vendor, c.key, !!v),
      forced: onlineForcedModSetting(c.vendor, c.key) !== undefined,
    };
  }
  throw new Error(`overhauls: '${f.id}' lives in the ${c.store} store, which a look does not set`);
}

function preset(id, name, end, rows, { by, blurb }) {
  return Object.freeze({
    id, name, by, blurb, rows: Object.freeze([...rows]),
    isOn: () => rows.every((r) => { const e = rowEnds(row(r)); return e.read() === String(e[end]); }),
    apply: () => { for (const r of rows) { const e = rowEnds(row(r)); e.write(e[end]); } return { reload: false }; },
  });
}

export const SOUND_ROWS = Object.freeze(['enhanced-sounds', 'mod-immersive-footsteps']);

// An interface theme as a row of the Interface Theme panel. The themes themselves are ui/theme/themes.js; wearing
// one is the theme manager's, and it takes effect at once.
const themeOption = (th, { by = th.by, vendor = null } = {}) => Object.freeze({
  id: th.id, name: th.name, by, blurb: th.blurb, vendor, theme: th,
  isOn: () => activeThemeId() === th.id,
  apply: () => { setTheme(th.id); return { reload: false }; },
});

const textureOption = (id, name, { by, blurb, isOn, wear, addons = null, vendor = null, blocked = null }) => Object.freeze({
  id, name, blurb, isOn, addons, vendor, blocked,
  get by() { return typeof by === 'function' ? by() : by; },
  apply: () => { wear(); return { reload: false }; },
});

const G = UI_PACKS.grimoire;
export const OVERHAUL_PANELS = Object.freeze([
  Object.freeze({
    id: 'texture', title: 'Texture Overhaul',
    effect: 'Takes effect when the world next loads.',
    online: null,
    get custom() { return customTextureNote(); },
    options: Object.freeze([
      textureOption('classic', 'Classic', {
        by: 'The original game',
        blurb: 'The original game\u2019s own textures, for the classic look.',
        isOn: classicTexturesWorn, wear: wearClassicTextures, blocked: classicBlocked,
      }),
      textureOption('vanilla-enhanced', 'Vanilla Enhanced', {
        by: () => { const b = veBase(); return b?.version ? `carademono, version ${b.version}` : 'carademono'; },
        blurb: 'The original game\u2019s own textures, remastered and sharper: the ground, trees, rocks, city walls and dungeons.',
        isOn: veWorn, wear: wearVanillaEnhanced, addons: veAddons, vendor: 'vanilla-enhanced',
      }),
    ]),
  }),
  Object.freeze({
    id: 'sound', title: 'Sound Overhaul',
    effect: 'Takes effect at once.',
    online: null,
    options: Object.freeze([
      preset('classic', 'Classic', 'classic', SOUND_ROWS, { by: 'The original game', blurb: 'The original game\u2019s own sounds, for a retro feel.' }),
      preset('enhanced', 'Enhanced', 'enhanced', SOUND_ROWS, { by: 'Embertales and Immersive Footsteps', blurb: 'New and improved sounds and ambience.' }),
    ]),
  }),
  Object.freeze({
    id: 'ui', title: 'Interface Theme',
    effect: 'Takes effect at once. Every window, the staff panel included, wears the theme you pick.',
    online: null,
    options: Object.freeze([
      themeOption(THEMES.classic),
      themeOption(THEMES.enhanced),
      themeOption(THEMES.grimoire, { by: `After ${G.author}’s GrimoireUI ${G.version}`, vendor: G.vendor }),
      themeOption(THEMES['bunnyfall-grimoire'], { by: `Embertales, in ${G.author}’s GrimoireUI ${G.version}`, vendor: G.vendor }),
    ]),
  }),
]);

export function currentOption(panel) { return panel.options.find((o) => o.isOn()) ?? null; }
export const forcedRows = (option) => (option.rows ?? []).filter((r) => rowEnds(row(r)).forced);
