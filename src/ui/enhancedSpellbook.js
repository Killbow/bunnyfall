import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { animateSpellPreview, illustratedUiOn } from './expanderArt.js';
import { repaintKeepingScroll } from './domRepaint.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { abilitiesEnabled } from '../combat/abilities/progress.js';
import { buildAbilityCodex, resetAbilityCodex, revealAbilityPick } from './abilityCodex.js';
import { hotbarSize } from './enhancedHotbar.js';
import { overlayAction, eventMeans } from './input.js';
import {
  spellEffects, spellPointCost, effectNotFoundText, enterSpellNameLabel,
  cannotDeleteVampText, cannotDeleteWereText, deleteSpellPrompt,
  VAMPIRE_SPELL_TAG, LYCANTHROPY_SPELL_TAG, editBookSpell,
} from './spellbookWindow.js';
import { effectByKey, classicEffectSettings } from '../magic/spellEffects.js';
import {
  canCapSpellScaling, adjustSpellMaxScalingLevel, setSpellMaxScalingLevel,
  MAX_SCALING_LEVEL_MIN, MAX_SCALING_LEVEL_MAX,
} from '../magic/spellMaker.js';
import { isCustomPriced } from '../magic/spellcost.js';

const capFloorTip = () => t('spellbook.capFloorTip',
  'A cap lowers this spell\'s strength. It costs less only when the capped spell would be cheaper as a fixed-strength spell.');
import { t } from './textManager.js';
import { shownSpellName } from '../items/loot.js';
import { spellQuickslot, setSpellQuickslot, clearSpellQuickslot } from '../items/quickslots.js';
import { TARGET_DESCRIPTIONS, ELEMENT_DESCRIPTIONS, SPELL_ICON_TOTAL } from './spellIcons.js';
import { spellIconPicture, spellIconUrl } from './enhancedArt.js';
const SPELL_DRAG_BOX = 38;
import { setHotbarDropMode, hotbarAcceptsDrops, beginHotbarDrag, takeHotbarDragClick, hotbarMode, toggleHotbarSpell,
  spellSigil, spellInitials,
  hotbarShownSlotOf, setHotbarPick } from './enhancedHotbar.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

let host = null;
let abilityPage = false;
let deps = {};
let onExit = () => {};
let picked = 0;
let notice = null;
let renaming = null;
let choosingIcon = false;
let deleting = null;

export function effectWords(effect) {
  if (!effect) return null;
  const key = `${effect.type},${effect.subType & 0xff}`;
  const template = effectByKey(key);
  if (!template) return { group: effectNotFoundText(), subgroup: key, parts: [] };
  const s = classicEffectSettings(effect);
  const parts = [];
  if (template.duration) {
    parts.push(t('spellbook.effect.duration', 'Duration: {base} + {plus} per {per} level(s)',
      { base: s.durationBase, plus: s.durationPlus, per: s.durationPerLevel }));
  }
  if (template.chance) {
    parts.push(t('spellbook.effect.chance', 'Chance: {base} + {plus} per {per} level(s)',
      { base: s.chanceBase, plus: s.chancePlus, per: s.chancePerLevel }));
  }
  if (template.magnitude) {
    parts.push(t('spellbook.effect.magnitude', 'Magnitude: {baseMin} to {baseMax}, plus {plusMin} to {plusMax} per {per} level(s)',
      { baseMin: s.magnitudeBaseMin, baseMax: s.magnitudeBaseMax, plusMin: s.magnitudePlusMin, plusMax: s.magnitudePlusMax, per: s.magnitudePerLevel }));
  }
  if (effect.ramp === true) parts.push(t('spellbook.effect.ramp', 'Ramps up'));
  return { group: template.group, subgroup: template.subgroup ?? '', parts };
}

export function spellFrame(spell) {
  return {
    target: TARGET_DESCRIPTIONS[spell?.rangeType ?? -1] ?? null,
    element: ELEMENT_DESCRIPTIONS[spell?.element ?? -1] ?? null,
  };
}

export function bookModel(spells, castCost) {
  return (spells ?? []).map((sp, i) => ({
    i,
    name: shownSpellName(sp) ?? '',
    cost: spellPointCost(sp, castCost),
    canCap: canCapSpellScaling(sp),
    maxScalingLevel: Number.isInteger(sp?.maxScalingLevel) && sp.maxScalingLevel >= 1 ? sp.maxScalingLevel : null,
    undeletable: sp?.tag === VAMPIRE_SPELL_TAG ? cannotDeleteVampText()
      : sp?.tag === LYCANTHROPY_SPELL_TAG ? cannotDeleteWereText() : null,
    effects: spellEffects(sp).map(effectWords).filter(Boolean),
    frame: spellFrame(sp),
    spell: sp,
  }));
}

function pxDivider(word) {
  const d = el('div', 'px-divider');
  d.append(el('span', 'px-gem'), el('span', 'px-divword', word), el('span', 'px-gem'));
  return d;
}

function render() {
  if (host) repaintKeepingScroll(host, paint);
}

let spellQuery = '';
function paint() {
  if (!host) return;
  host.innerHTML = '';
  const shell = el('div', 'px-home px-over sb-shell');
  if (illustratedUiOn()) shell.classList.add('sb-art-layout');
  const win = el('div', 'px-win px-win-pause-wide');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));

  const head = el('header', 'sb-top');
  if (illustratedUiOn()) {
    head.classList.add('sb-illustrated');
    head.style.setProperty('--service-art', `url("${grimoireDeskUrl()}")`);
  }
  const who = el('div', 'sb-who');
  who.append(el('h2', null, t('spellbook.title', 'Spellbook')));
  const magicka = deps.entity?.magicka;
  if (Number.isFinite(magicka)) {
    const balance = el('p', 'sb-magicka', `${magicka} magicka`);
    if (illustratedUiOn()) {
      const icon = el('img', 'sb-mana-icon');
      icon.alt = '';
      icon.src = dialFileUrl('dfo-expander/mana.svg');
      balance.prepend(icon);
    }
    who.append(balance);
  }
  const capacity = deps.entity?.maxMagicka;
  if (illustratedUiOn() && capacity > 0 && Number.isFinite(magicka)) {
    const gauge = el('meter', 'sb-magicka-gauge');
    gauge.max = capacity;
    gauge.value = magicka;
    gauge.setAttribute('aria-label', t('spellbook.magickaGauge', 'Magicka'));
    who.append(gauge);
  }
  head.append(el('span', 'sb-spacer'), who);
  const close = el('button', 'act', t('spellbook.close', 'Close'));
  close.onclick = () => onExit();
  head.append(close);
  win.append(head);

  const body = el('div', 'px-body');
  if (abilitiesEnabled() && deps.entity) {
    const tabs = el('nav', 'px-tabs sb-page-tabs');
    tabs.setAttribute('aria-label', t('spellbook.pages', 'Spellbook pages'));
    for (const [label, active] of [['Spells', false], ['Abilities', true]]) {
      const button = el('button', 'act' + (active === abilityPage ? ' on' : ''), label);
      button.setAttribute('aria-pressed', String(active === abilityPage));
      button.onclick = () => {
        if (active && !abilityPage) revealAbilityPick();
        abilityPage = active; notice = null; render();
      };
      tabs.append(button);
    }
    win.append(tabs);
    if (abilityPage) {
      body.append(buildAbilityCodex(deps.entity, hotbarSize()));
      win.append(body);
      shell.append(win);
      host.append(shell);
      closeOnOutsideTap(shell, '.px-win', () => onExit());
      return;
    }
  }
  const rows = bookModel(deps.spells?.() ?? [], deps.castCost);
  if (!rows.length) {
    body.append(el('p', 'px-note', t('spellbook.noSpells', 'No spells yet.')));
    win.append(body);
    shell.append(win);
    host.append(shell);
    closeOnOutsideTap(shell, '.px-win', () => onExit());
    return;
  }
  if (picked >= rows.length) picked = rows.length - 1;
  const illustrated = illustratedUiOn();
  const wrap = el('div', illustrated ? 'sb-catalogue' : 'px-journal');
  const rail = el('div', illustrated ? 'sb-catalogue-list' : 'px-qrail');
  if (illustrated) rail.setAttribute('data-scroll-key', 'spell catalogue');
  const search = illustrated ? el('input', 'sb-spell-search') : null;
  let selectedRow;
  let expanded;
  if (search) {
    search.type = 'search';
    search.value = spellQuery;
    search.placeholder = t('spellbook.find', 'Find a spell or effect');
    search.setAttribute('aria-label', search.placeholder);
  }
  for (const r of rows) {
    if (hotbarAcceptsDrops()) spellIconPicture(r.spell?.icon, { box: SPELL_DRAG_BOX });
    const b = el('button', `${illustrated ? 'sb-catalogue-row' : 'px-qrow'} sb-row${r.i === picked ? ' on' : ''}`);
    if (illustrated && r.i === picked) b.setAttribute('aria-current', 'true');
    if (r.i === picked) selectedRow = b;
    const icon = el('span', 'sb-row-icon', spellInitials(r.name));
    icon.setAttribute('aria-hidden', 'true');
    if (!r.spell?.noIcon && Number.isInteger(r.spell?.icon)) {
      const paintIcon = () => {
        const url = spellIconUrl(r.spell.icon);
        if (!url) return;
        const img = el('img');
        img.alt = '';
        img.src = url;
        icon.replaceChildren(img);
      };
      if (spellIconUrl(r.spell.icon, paintIcon)) paintIcon();
    }
    b.append(icon, el('span', 'sb-row-name', r.name));
    b.append(el('span', 'sb-cost', String(r.cost)));
    b._hotbarSpell = r.spell;
    b.onpointerdown = (e) => {
      if (!hotbarAcceptsDrops() || deleting !== null) return;
      beginHotbarDrag(e, { kind: 'spell', spell: r.spell }, { sigil: r.spell?.noIcon ? spellInitials(r.name) : spellSigil(r.name), element: r.spell?.element ?? null,
        icon: r.spell?.noIcon ? null : spellIconPicture(r.spell?.icon, { box: SPELL_DRAG_BOX }) });
    };
    b.onclick = () => {
      if (takeHotbarDragClick()) return;
      picked = r.i; notice = null; deleting = null; choosingIcon = false; render();
    };
    rail.append(b);
    if (search) {
      b.dataset.spellSearch = [r.name, r.frame.target, r.frame.element,
        ...r.effects.flatMap(effect => [effect.group, effect.subgroup])].filter(Boolean).join(' ').toLowerCase();
      b.hidden = !b.dataset.spellSearch.includes(spellQuery.trim().toLowerCase());
    }
  }
  if (search) search.oninput = () => {
    spellQuery = search.value;
    const query = search.value.trim().toLowerCase();
    for (const row of rail.children) row.hidden = !row.dataset.spellSearch.includes(query);
  };
  wrap.append(rail);

  const sel = rows[picked];
  const detail = el('div', illustrated ? 'sb-inline-effects' : 'px-qdetail');
  const parameters = illustrated ? el('div', 'sb-inline-parameters') : detail;
  detail.setAttribute('data-scroll-key', `spell ${sel.spell?.index}`);
  const name = el('div', 'px-qname');
  name.append(el('span', 'px-qwing'), el('h3', null, sel.name), el('span', 'px-qwing px-flip'));
  if (!illustrated) detail.append(name);
  if (illustrated) {
    const illustration = el('div', 'sb-spell-illustration');
    illustration.style.setProperty('--service-art', `url("${grimoireDeskUrl()}")`);
    const sigil = el('img', 'sb-preview-sigil sb-preview-emblem');
    sigil.alt = '';
    sigil.src = dialFileUrl('dfo-expander/power.svg');
    illustration.append(sigil);
    const preview = el('canvas', 'sb-animated-preview');
    preview.hidden = true;
    preview.setAttribute('aria-hidden', 'true');
    illustration.append(preview);
    animateSpellPreview(preview, sel.spell).catch(() => {});
    const previewPanel = el('div', 'sb-preview-panel');
    previewPanel.append(illustration);
    expanded = el('section', 'sb-spell-side');
    expanded.setAttribute('data-scroll-key', `spell side ${sel.spell?.index}`);
    expanded.append(detail, parameters);
    const stage = el('div', 'sb-spell-stage');
    stage.append(previewPanel, el('h3', 'sb-stage-name', sel.name));
    expanded._stage = stage;
  }
  const meta = el('div', 'px-qmeta');
  const short = Number.isFinite(magicka) && sel.cost > magicka;
  meta.append(el('span', `px-qtimer${short ? ' urgent' : ''}`,
    short ? `${sel.cost} spell points. Not enough magicka` : `${sel.cost} spell points`));
  if (illustrated) parameters.append(el('h3', 'sb-inline-heading', t('spellbook.details', 'Spell details')));
  parameters.append(meta);
  if (sel.frame.target || sel.frame.element) {
    const frame = el('div', 'sb-frame');
    if (sel.frame.target) frame.append(el('span', 'sb-chip', sel.frame.target));
    if (sel.frame.element) frame.append(el('span', 'sb-chip', sel.frame.element));
    parameters.append(frame);
  }
  if (sel.canCap) {
    const capRow = el('div', 'sb-frame sb-scalecap');
    capRow.append(el('span', 'sb-renamelabel', t('spellbook.maxScalingLevel', 'Max scaling level')));
    if (isCustomPriced(sel.spell)) capRow.title = capFloorTip();
    const curCap = sel.maxScalingLevel ?? Math.max(
      MAX_SCALING_LEVEL_MIN,
      Math.min(MAX_SCALING_LEVEL_MAX, Math.trunc(Number(deps.entity?.level) || MAX_SCALING_LEVEL_MAX)),
    );
    const down = el('button', 'act sb-capbtn', '-');
    down.type = 'button';
    down.setAttribute('data-focus', 'scale-down');
    down.setAttribute('aria-label', t('spellbook.lowerCapTip', 'Lower max scaling level'));
    down.onclick = () => {
      adjustSpellMaxScalingLevel(sel.spell, -1, deps.entity?.level);
      notice = null;
      render();
    };
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'sb-capslider';
    slider.min = String(MAX_SCALING_LEVEL_MIN);
    slider.max = String(MAX_SCALING_LEVEL_MAX);
    slider.value = String(curCap);
    slider.setAttribute('data-focus', 'scale-slider');
    slider.setAttribute('aria-label', t('spellbook.maxScalingLevel', 'Max scaling level'));
    const up = el('button', 'act sb-capbtn', '+');
    up.type = 'button';
    up.setAttribute('data-focus', 'scale-up');
    up.setAttribute('aria-label', t('spellbook.raiseCapTip', 'Raise max scaling level'));
    up.onclick = () => {
      adjustSpellMaxScalingLevel(sel.spell, 1, deps.entity?.level);
      notice = null;
      render();
    };
    const capLabel = sel.maxScalingLevel != null
      ? t('spellbook.capLevel', 'Cap Lv {level}', { level: sel.maxScalingLevel })
      : t('spellbook.uncapped', 'Uncapped');
    const preview = el('span', 'sb-chip sb-capval', `${capLabel} (${sel.cost} SP)`);
    slider.oninput = () => {
      setSpellMaxScalingLevel(sel.spell, Number(slider.value));
      const nextCost = spellPointCost(sel.spell, deps.castCost);
      preview.textContent = `${t('spellbook.capLevel', 'Cap Lv {level}', { level: sel.spell.maxScalingLevel })} (${nextCost} SP)`;
      const rowCost = selectedRow?.querySelector('.sb-cost');
      if (rowCost) rowCost.textContent = String(nextCost);
      const timer = meta.querySelector('.px-qtimer');
      if (timer) {
        const nowShort = Number.isFinite(magicka) && nextCost > magicka;
        timer.className = `px-qtimer${nowShort ? ' urgent' : ''}`;
        timer.textContent = nowShort ? `${nextCost} spell points. Not enough magicka` : `${nextCost} spell points`;
      }
    };
    slider.onchange = () => { notice = null; render(); };
    const reset = el('button', `act sb-capreset${sel.maxScalingLevel == null ? ' on' : ''}`, t('spellbook.autoCap', 'Reset (Auto)'));
    reset.type = 'button';
    reset.setAttribute('data-focus', 'scale-reset');
    reset.disabled = sel.maxScalingLevel == null;
    reset.title = t('spellbook.uncapTitle', 'Reset to uncapped');
    reset.onclick = () => {
      setSpellMaxScalingLevel(sel.spell, null);
      notice = null;
      render();
    };
    capRow.append(down, slider, up, preview, reset);
    parameters.append(capRow);
  }
  detail.append(illustrated ? el('h3', 'sb-inline-heading', t('spellbook.effects', 'Effects')) : pxDivider(t('spellbook.effects', 'Effects')));
  if (!sel.effects.length) {
    detail.append(el('p', 'px-note', t('spellbook.noEffects', 'No effects.')));
  } else {
    const list = el('div', 'sb-effects');
    for (const e of sel.effects) {
      const row = el('div', 'sb-effect');
      const line = el('div', 'sb-effline');
      line.append(el('span', 'px-c', '\u25c6'), el('span', 'sb-group', e.group));
      if (e.subgroup) line.append(el('span', 'sb-sub', e.subgroup));
      row.append(line);
      if (e.parts.length) {
        const nums = el('div', 'sb-nums');
        for (const part of e.parts) nums.append(el('span', 'sb-num', part));
        row.append(nums);
      }
      list.append(row);
    }
    detail.append(list);
  }
  const acts = el('div', 'sb-acts');
  const ready = el('button', 'act primary', t('spellbook.ready', 'Ready'));
  ready.onclick = () => {
    deps.onReady?.(sel.spell, { noSpellPointCost: sel.spell?.tag === LYCANTHROPY_SPELL_TAG });
    onExit();
  };
  acts.append(ready);
  if (hotbarMode()) {
    const at = hotbarShownSlotOf(sel.spell, { spell: true });
    const hb = el('button', `act sb-slot${at >= 0 ? ' on' : ''}`, at >= 0 ? `Off hotbar ${at + 1}` : t('spellbook.addHotbar', 'Add to hotbar'));
    hb.onclick = () => { notice = toggleHotbarSpell(sel.spell); render(); };
    acts.append(hb);
  } else {
    const inSlot = Number.isFinite(sel.spell?.index) && spellQuickslot()?.index === sel.spell.index;
    const slot = el('button', `act sb-slot${inSlot ? ' on' : ''}`, inSlot ? t('spellbook.unslot', 'Unslot') : t('spellbook.quickslot', 'Quickslot'));
    slot.onclick = () => {
      if (inSlot) clearSpellQuickslot(); else setSpellQuickslot(sel.spell);
      notice = inSlot ? t('spellbook.unslotted', 'Taken out of the quickslot.') : t('spellbook.slotted', 'In the quickslot. Press its key to ready it, or hold the key to cycle through your spells.');
      render();
    };
    acts.append(slot);
  }
  const rename = el('button', 'act', t('spellbook.rename', 'Rename'));
  rename.onclick = () => { renaming = renaming === null ? sel.name : null; notice = null; render(); };
  acts.append(rename);
  const iconBtn = el('button', `act sb-iconbtn${choosingIcon ? ' on' : ''}`, t('spellbook.iconButton', 'Icon'));
  iconBtn.onclick = () => { choosingIcon = !choosingIcon; renaming = null; notice = null; render(); };
  acts.append(iconBtn);
  const noIcon = !!sel.spell?.noIcon;
  const noBtn = el('button', `act sb-iconbtn${noIcon ? ' on' : ''}`, noIcon ? t('spellbook.useIcon', 'Use icon') : t('spellbook.noIcon', 'No icon'));
  noBtn.title = noIcon ? t('spellbook.showIcon', 'Show the spell\u2019s icon again') : `Show ${spellInitials(sel.name)} instead of an icon`;
  noBtn.onclick = () => { editBookSpell(deps.spells?.(), sel.i, { noIcon: !noIcon }); choosingIcon = false; notice = noIcon ? t('spellbook.iconRestored', 'Icon restored.') : `Now shown as ${spellInitials(sel.name)}.`; render(); };
  acts.append(noBtn);
  const del = el('button', 'act', t('spellbook.delete', 'Delete'));
  del.onclick = () => {
    if (sel.undeletable) { notice = sel.undeletable; render(); return; }
    deleting = sel.i;
    choosingIcon = false;
    notice = null;
    render();
  };
  acts.append(del);
  parameters.append(acts);
  if (choosingIcon) {
    const grid = el('div', 'sb-icons');
    grid.setAttribute('role', 'listbox');
    grid.setAttribute('aria-label', t('spellbook.chooseIcon', 'Choose an icon'));
    for (let n = 0; n < SPELL_ICON_TOTAL; n++) {
      const c = el('button', `sb-icon${!sel.spell?.noIcon && n === (sel.spell?.icon ?? 0) ? ' on' : ''}`);
      c.type = 'button';
      c.title = `Icon ${n + 1}`;
      c.setAttribute('aria-label', `Icon ${n + 1}`);
      const url = spellIconUrl(n);
      if (url) { const img = el('img'); img.src = url; img.alt = ''; c.append(img); }
      else c.append(el('span', 'sb-iconnum', String(n + 1)));
      c.onclick = () => {
        choosingIcon = false;
        notice = editBookSpell(deps.spells?.(), sel.i, { icon: n, noIcon: false }) ? t('spellbook.iconChanged', 'Icon changed.') : null;
        render();
      };
      grid.append(c);
    }
    parameters.append(grid);
    if (Array.from({ length: SPELL_ICON_TOTAL }, (_, n) => spellIconUrl(n)).some((u) => !u)) {
      setTimeout(() => { if (host && choosingIcon) render(); }, 400);
    }
  }
  if (renaming !== null) {
    const form = el('form', 'sb-rename');
    const input = el('input');
    input.type = 'text';
    input.value = renaming;
    input.maxLength = 30;
    input.setAttribute('aria-label', enterSpellNameLabel().trim());
    input.oninput = () => { renaming = input.value; };
    const ok = el('button', 'act primary', t('spellbook.save', 'Save'));
    ok.type = 'submit';
    form.onsubmit = (e) => {
      e.preventDefault();
      const typed = renaming.trim();
      const name = typed === sel.name ? (sel.spell?.name ?? typed) : typed;
      if (name) editBookSpell(deps.spells?.(), sel.i, { name });
      renaming = null;
      render();
    };
    form.append(el('span', 'sb-renamelabel', enterSpellNameLabel().trim()), input, ok);
    parameters.append(form);
  }
  if (notice) parameters.append(el('p', 'sheet-notice', notice));
  if (expanded) {
    const column = el('div', 'sb-spell-column');
    column.append(search, rail);
    wrap.replaceChildren(column, expanded._stage, expanded);
  } else wrap.append(detail);
  body.append(wrap);
  win.append(body);
  if (deleting !== null) {
    for (const b of win.querySelectorAll('button, input')) b.disabled = true;
    win.append(deleteScrim());
  }
  shell.append(win);
  host.append(shell);
  closeOnOutsideTap(shell, '.px-win', () => onExit());
}

function confirmDelete(yes) {
  if (yes && deleting !== null) {
    const list = deps.spells?.() ?? [];
    list.splice(deleting, 1);
    picked = Math.max(0, Math.min(picked, list.length - 1));
  }
  deleting = null;
  render();
}

function deleteScrim() {
  const scrim = el('div', 'sb-ask');
  const ask = el('div', 'card');
  ask.append(el('p', 'px-note', deleteSpellPrompt()));
  const a = el('div', 'sb-acts');
  const yes = el('button', 'act primary', t('spellbook.yes', 'Yes'));
  yes.onclick = () => confirmDelete(true);
  const no = el('button', 'act', t('spellbook.no', 'No'));
  no.onclick = () => confirmDelete(false);
  a.append(yes, no);
  ask.append(a);
  scrim.append(ask);
  return scrim;
}

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  const rows = deps.spells?.() ?? [];
  if (deleting !== null) {
    const yes = e.code === 'KeyY' || e.key === 'y' || e.key === 'Y';
    const no = e.code === 'KeyN' || e.key === 'n' || e.key === 'N' || overlayAction(e) === 'back';
    if (!yes && !no) return;
    e.preventDefault();
    e.stopPropagation();
    confirmDelete(yes);
    return;
  }
  if (!abilityPage && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    if (!rows.length) return;
    e.preventDefault(); e.stopPropagation();
    picked = (picked + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
    notice = null; choosingIcon = false;
    render();
    return;
  }
  if (choosingIcon && overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); choosingIcon = false; render(); return; }
  if (overlayAction(e) !== 'back' && !eventMeans(e, 'CastSpell')) return;
  e.preventDefault();
  e.stopPropagation();
  if (!e.repeat) onExit();
}

export function mountEnhancedSpellbook(hostEl, d = {}) {
  spellQuery = '';
  resetAbilityCodex();
  injectEnhancedStyle();
  injectEnhancedFonts();
  host = hostEl;
  deps = d;
  onExit = d.onExit ?? (() => {});
  abilityPage = false;
  picked = 0;
  notice = null;
  renaming = null;
  deleting = null;
  choosingIcon = false;
  render();
  window.addEventListener('keydown', onKey, true);
  setHotbarDropMode('book', true, d.entity ?? null);
  setHotbarPick('book', {
    selected: () => { const sp = host && !abilityPage && deleting === null ? bookModel(deps.spells?.() ?? [], deps.castCost)[picked]?.spell : null; return sp ? { kind: 'spell', spell: sp } : null; },
    changed: () => { if (host) render(); },
  });
  return {
    render,
    destroy() {
      window.removeEventListener('keydown', onKey, true);
      setHotbarDropMode('book', false);
      host = null; deps = {}; picked = 0; notice = null; renaming = null; deleting = null; choosingIcon = false;
    },
  };
}
import { pageHas } from '../platform/pageQuery.js';
import { dialFileUrl, grimoireDeskUrl } from './grimoireArt.js';
