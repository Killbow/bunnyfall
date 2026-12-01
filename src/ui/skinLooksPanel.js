// @ts-check
// BUNNYFALL: the Looks window by the paperdoll: which paperdoll this character wears, by situation or by hand.
import { currentSkinLooks } from '../characters/skinLooks.js';
import { approvedSkins, refreshSkins } from '../characters/customSkins.js';
import { SKIN_SITUATIONS } from '../net/skinLaw.js';
import { accountRefusalText } from '../net/accountClient.js';
import { selfSiteUrl } from '../net/selfHost.js';
import { t } from './textManager.js';

const STYLE_ID = 'bf-skinlooks-style';
const CSS = `
.bf-looks { color: #e8e2d0; font: 14px/1.45 system-ui, sans-serif; }
.bf-looks h3 { margin: 14px 0 6px; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: #d9b45a; }
.bf-looks .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin: 6px 0; }
.bf-looks .dim { color: #9a9482; } .bf-looks .bad { color: #d4614f; } .bf-looks .ok { color: #6fae6a; }
.bf-looks .grid { display: flex; flex-wrap: wrap; gap: 8px; }
.bf-looks button, .bf-looks select { font: inherit; color: #e8e2d0; background: #0a0d11; border: 2px solid #5a5444; padding: 5px 10px; }
.bf-looks button { cursor: pointer; } .bf-looks button:hover { border-color: #d9b45a; } .bf-looks button.worn { border-color: #d9b45a; }
`;

/** @param {string} why @returns {string} */
export function reasonLabel(why) {
  switch (why) {
    case 'beast': return t('skins.looks.beast', 'Beast form');
    case 'swim': return t('skins.looks.swim', 'Swimming');
    case 'ride': return t('skins.looks.ride', 'Riding');
    case 'drawn': return t('skins.looks.drawn', 'Weapon drawn');
    case 'rest': return t('skins.looks.rest', 'Resting');
    case 'inside': return t('skins.looks.inside', 'Inside a building');
    case 'dungeon': return t('skins.looks.dungeon', 'In a dungeon');
    case 'town': return t('skins.looks.town', 'In town');
    case 'night': return t('skins.looks.night', 'At night');
    case 'hand': return t('skins.looks.hand', 'Picked by hand');
    case 'default': return t('skins.looks.default', "This character's default");
    case 'account': return t('skins.looks.account', "Your account's paperdoll");
    default: return t('skins.looks.usual', 'The usual paperdoll');
  }
}

/**
 * @param {{ looks?: ReturnType<typeof currentSkinLooks>, doc?: Document }} [deps]
 */
export function openSkinLooks({ looks = currentSkinLooks(), doc = document } = {}) {
  if (!doc.getElementById(STYLE_ID)) { const s = doc.createElement('style'); s.id = STYLE_ID; s.textContent = CSS; doc.head.append(s); }
  const el = (/** @type {string} */ tag, /** @type {string} */ text = '', /** @type {string} */ cls = '') => { const e = doc.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const win = el('div', '', 'bf-skinwin');
  const card = el('div');
  const body = el('div', '', 'bf-looks');
  const foot = el('div', '', 'foot');
  const up = /** @type {HTMLAnchorElement} */ (el('a', t('skins.looks.manage', 'Upload or manage skins')));
  up.href = selfSiteUrl('skins.html'); up.target = '_blank'; up.rel = 'noopener';
  const close = /** @type {HTMLButtonElement} */ (el('button', t('skins.menu.close', 'Close'))); close.type = 'button';
  const shut = () => win.remove();
  close.onclick = shut;
  win.addEventListener('click', (e) => { if (e.target === win) shut(); });
  foot.append(up, close);
  card.append(el('h2', t('skins.looks.title', 'Looks')), body, foot);
  win.append(card);
  doc.body.append(win);

  if (!looks) {
    body.append(el('div', t('skins.panel.signIn', 'Sign in to the game first, then come back.'), 'bad'));
    return win;
  }
  const live = looks;
  const msg = el('div', '', 'dim');

  /** @param {string|null} value @param {string} noneText */
  function select(value, noneText) {
    const sel = /** @type {HTMLSelectElement} */ (el('select'));
    const none = /** @type {HTMLOptionElement} */ (el('option', noneText)); none.value = '';
    sel.append(none);
    for (const k of approvedSkins()) { const o = /** @type {HTMLOptionElement} */ (el('option', k.name)); o.value = k.id; sel.append(o); }
    sel.value = value && approvedSkins().some((k) => k.id === value) ? value : '';
    return sel;
  }

  async function save(/** @type {string|null} */ def, /** @type {Record<string, string>} */ rules) {
    msg.className = 'dim'; msg.textContent = '';
    try {
      const r = await live.save(def, rules);
      if (!r?.ok) { msg.className = 'bad'; msg.textContent = accountRefusalText(/** @type {any} */ (r)?.error ?? 'server'); } else { msg.className = 'ok'; msg.textContent = t('skins.looks.saved', 'Saved.'); }
    } catch { msg.className = 'bad'; msg.textContent = accountRefusalText('network'); }
    draw();
  }

  function draw() {
    const st = live.state();
    const keep = msg.textContent;
    body.replaceChildren();
    const skinName = (/** @type {string|null} */ id) => approvedSkins().find((k) => k.id === id)?.name ?? reasonLabel('usual');
    const now = el('div', '', 'row');
    now.append(el('b', `${t('skins.looks.now', 'Now')}: ${skinName(st.id)}`), el('span', reasonLabel(st.why), 'dim'));
    body.append(now);
    if (st.why === 'hand') {
      const f = /** @type {HTMLButtonElement} */ (el('button', t('skins.looks.follow', 'Follow my rules again'))); f.type = 'button';
      f.onclick = () => { live.followRules(); draw(); };
      body.append(f);
    }
    body.append(el('h3', t('skins.looks.defaultHead', 'This character')));
    const drow = el('div', '', 'row');
    const dsel = select(st.defaultSkin, reasonLabel('usual'));
    dsel.onchange = () => save(dsel.value || null, { ...st.rules });
    drow.append(el('span', reasonLabel('default')), dsel);
    body.append(drow);
    body.append(el('h3', t('skins.looks.rulesHead', 'By situation')));
    for (const sit of SKIN_SITUATIONS) {
      const row = el('div', '', 'row');
      const sel = select(st.rules[sit] ?? null, t('skins.looks.none', 'None'));
      sel.onchange = () => {
        const rules = { ...st.rules };
        if (sel.value) rules[sit] = sel.value; else delete rules[sit];
        save(st.defaultSkin, rules);
      };
      row.append(el('span', reasonLabel(sit)), sel);
      body.append(row);
    }
    body.append(el('h3', t('skins.looks.handHead', 'Pick by hand')));
    const grid = el('div', '', 'grid');
    const mk = (/** @type {string|null} */ id, /** @type {string} */ name) => {
      const b = /** @type {HTMLButtonElement} */ (el('button', name, st.id === id ? 'worn' : '')); b.type = 'button';
      b.onclick = () => { live.pickByHand(id); draw(); };
      grid.append(b);
    };
    mk(null, reasonLabel('usual'));
    for (const k of approvedSkins()) mk(k.id, k.name);
    msg.textContent = keep;
    body.append(grid, msg);
    if (!approvedSkins().length) body.append(el('div', t('skins.panel.noApproved', 'You have no approved skins yet. Upload one on the skins page and wait for staff.'), 'dim'));
  }

  draw();
  void refreshSkins().then(() => { if (win.isConnected) draw(); }, () => {});
  return win;
}
