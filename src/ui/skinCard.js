// @ts-check
import { MOD_SETTINGS, modSetting, setModSetting, storedModSetting } from '../mods/modSettings.js';
import { spriteFor, eotbSpriteUrl } from '../player/eotbSprite.js';
import { EOTB_FOOT_SET_COUNT } from '../player/classSkins.js';
import { layeredPreviewUrl, layeredGenderOf, LAYERED_OWN } from '../player/layeredArmor.js';
import { t } from './textManager.js';

const VENDOR = 'eye-of-the-beholder';
// The mod's own setting keys: the body reads them and the look sends them, so one choice serves every reader.
const FOOT = 'Graphics.OnFoot';
const HORSE = 'Graphics.OnHorse';
const LAYERED = 'Graphics.LayeredGear';

let lastBody = 0;
export function _resetSkinCardBody() { lastBody = 0; }
export const layeredBodyToWear = () => lastBody || LAYERED_OWN;

const FRONT = 0;

/** @returns {{foot: Array<{index:number, name:string, key:string|null, url:string|null}>, horse: Array<{index:number, name:string, key:string|null, url:string|null}>, layered: Array<{index:number, name:string, key:string|null, url:string|null}>}} */
export function skinSets() {
  const keys = MOD_SETTINGS[VENDOR]?.keys ?? {};
  const of = (key, table, look) => (keys[key]?.labels ?? []).map((name, index) => {
    const s = spriteFor(table, FRONT, 0, look(index));
    return { index, name, key: s?.key ?? null, url: s ? eotbSpriteUrl(s.key) : null };
  });
  const layered = (keys[LAYERED]?.labels ?? []).map((name, index) => {
    const g = layeredGenderOf(index);
    return { index, name, key: null, url: g ? layeredPreviewUrl(g) : null };
  });
  return { foot: of(FOOT, 'Idle', (i) => ({ onFoot: i })), horse: of(HORSE, 'IdleHorse', (i) => ({ onHorse: i })), layered };
}

export function wornSkin() {
  return {
    foot: modSetting(VENDOR, FOOT), horse: modSetting(VENDOR, HORSE), layered: modSetting(VENDOR, LAYERED) ?? 0,
    // The look sends only a chosen set, so the untouched default is not chosen.
    chosen: storedModSetting(VENDOR, FOOT) !== undefined,
    on: modSetting(VENDOR, 'Enabled') === true,
  };
}

export const FOOT_GROUPS = Object.freeze([
  Object.freeze({ label: 'Eye of the Beholder', from: 0, to: EOTB_FOOT_SET_COUNT }),
  Object.freeze({ label: 'Original classes', from: EOTB_FOOT_SET_COUNT, to: Infinity }),
]);

/**
 * @param {Document} doc
 * @param {{sets?: typeof skinSets, gender?: () => (string|null|undefined)}} [opts]
 */
export function skinCard(doc, { sets: offer = skinSets, gender = () => null } = {}) {
  const el = (t, cls, txt) => {
    const n = doc.createElement(t);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const root = el('div', 'card skincard');
  let open = null;

  const art = (s) => {
    const img = el('img', 'skinart');
    img.src = s.url;
    img.alt = '';
    img.setAttribute('draggable', 'false');
    return img;
  };

  function grid(label, sets, key, worn) {
    const g = el('div', 'skingrid');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', label);
    for (const s of sets) {
      const on = s.index === worn;
      const b = el('button', `skintile${on ? ' worn' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = on ? `Wearing ${s.name}` : `Wear ${s.name}`;
      if (s.url) b.append(art(s));
      b.append(el('span', 'skinname', s.name));
      b.onclick = () => { setModSetting(VENDOR, key, s.index); open = null; paint(); };
      g.append(b);
    }
    return g;
  }

  function panel(label, key, sets, worn, groups, noun = `${label.toLowerCase()} skin`) {
    const isOpen = open === key;
    const p = el('div', `skinpanel${isOpen ? ' open' : ''}`);
    const head = el('button', 'skinhead');
    head.type = 'button';
    head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    const wearing = sets.find((s) => s.index === worn) ?? null;
    head.title = isOpen ? `Close ${noun}s` : `Choose ${noun}`;
    if (wearing?.url) head.append(art(wearing));
    const words = el('span', 'skinheadtext');
    words.append(el('span', 'fieldlabel', label));
    words.append(el('span', 'skinname', wearing?.name ?? ''));
    head.append(words);
    head.append(el('span', 'skinchev', isOpen ? '\u25b4' : '\u25be'));
    head.onclick = () => { open = isOpen ? null : key; paint(); };
    p.append(head);
    if (isOpen) {
      const body = el('div', 'skinbody');
      for (const g of groups) {
        const mine = sets.filter((s) => s.index >= g.from && s.index < g.to);
        if (!mine.length) continue;
        if (g.label) body.append(el('span', 'skingroup', g.label));
        body.append(grid(g.label || label, mine, key, worn));
      }
      p.append(body);
    }
    root.append(p);
  }

  function lookToggle(layeredOn) {
    const row = el('div', 'skinmode');
    const word = t('skin.look', 'Look');
    row.append(el('span', 'fieldlabel', word));
    const set = el('div', 'skinmodeset');
    set.setAttribute('role', 'radiogroup');
    set.setAttribute('aria-label', word);
    for (const [on, name] of [[false, t('skin.mode.skins', 'Skins')], [true, t('skin.mode.layered', 'Layered Gearing (WIP)')]]) {
      const chosen = on === layeredOn;
      const b = el('button', `skinmodebtn${chosen ? ' on' : ''}`, name);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', chosen ? 'true' : 'false');
      b.onclick = () => {
        if (chosen) return;
        setModSetting(VENDOR, LAYERED, on ? layeredBodyToWear() : 0);
        open = null;
        paint();
      };
      set.append(b);
    }
    row.append(set);
    root.append(row);
  }

  function paint() {
    root.textContent = '';
    root.append(el('h3', null, t('skin.heading', 'Skin')));
    const w = wornSkin();
    const sets = offer();
    if (!w.on) {
      root.append(el('p', 'meta', t('skin.eotbOff', 'Your third-person look comes from Eye of the Beholder, which is off. Turn it on to choose a skin.')));
      const acts = el('div', 'acts');
      const b = el('button', 'act primary', t('skin.turnOn', 'Turn it on'));
      b.type = 'button';
      b.onclick = () => { setModSetting(VENDOR, 'Enabled', true); paint(); };
      acts.append(b);
      root.append(acts);
      return;
    }
    root.append(el('p', 'meta', t('skin.lookAbout', 'How you look in third person, and to other players who don\u2019t see you in a Morrowind body.')));
    const layeredOn = w.layered > 0;
    const own = w.layered === LAYERED_OWN;
    if (w.layered === 1 || w.layered === 2) lastBody = w.layered;
    lookToggle(layeredOn);
    if (layeredOn) {
      root.append(el('p', 'meta', t('skin.layered.about', 'On foot, you appear in the helmet, chest, and leg armor you wear. On a horse, you appear in your mounted skin.')));
      const bodyWord = t('skin.layered.body', 'Body');
      root.append(el('span', 'skingroup', bodyWord));
      const worn = own ? (layeredGenderOf(LAYERED_OWN, gender()) === 'female' ? 1 : 2) : w.layered;
      root.append(grid(bodyWord, (sets.layered ?? []).filter((s) => s.index === 1 || s.index === 2), LAYERED, worn));
      if (own) root.append(el('p', 'meta skinhint', t('skin.layered.own', 'Uses your character\'s own body until you choose one.')));
    } else {
      if (!w.chosen) root.append(el('p', 'meta skinhint', t('skin.untilChoose', 'Until you choose one, other players see you as your class.')));
      panel(t('skin.onFoot', 'On foot'), FOOT, sets.foot, w.foot, FOOT_GROUPS);
    }
    panel('Mounted', HORSE, sets.horse, w.horse, [{ label: '', from: 0, to: Infinity }]);
  }

  paint();
  return { root, paint };
}
