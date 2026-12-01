import { upgradeArgents } from '../net/gearUpgradeLaw.js';
import { upgradeSelect } from './upgradeSelect.js';
import { ENCHANTMENT_TYPES } from '../formats/magicDef.js';
import { enchantmentName, enchantmentParamName } from '../magic/enchantmentCatalogue.js';
// @ts-check
import { rarityAttr, affixLine, reforgeableLines, RARITIES, tierLabel, imprintLine, powerLine, powerOf, legendaryById, curseLine, honeableLines, reforgeChoices, affixBand } from '../items/lootRarity.js';
import { cursedKnown, liftPrice, liftRefusal } from '../items/lootCurse.js';
import { SCRY_FAMILIES, SCRY_FAMILY_WORDS, SCRY_PRICE, familyPlaces, scryRefusal } from '../items/lootScry.js';
import { foundAmong, hasSocket, socketsOf, emptySockets, gemLine, affixLabel, ALL_GEM_IDS, GEM_NAMES, SOCKET_EMPTY } from '../items/lootRarity.js';
import { gemsHeld, setGemRefusal, unsetGemRefusal, extractGemRefusal, extractPrice } from '../items/reforge.js';
import { codexRows, codexSets, codexCount, codexGilded, imprintChoices, imprintRefusal, IMPRINT_PRICE } from '../items/lootCodex.js';
import { gildedById } from '../items/gilded.js';
import { setById } from '../items/sigilSets.js';
import { itemIsIdentified } from '../trade/tradeModes.js';
import { reforgePrice, reforgeRefusal, salvageShards, salvageRefusal, shardsHeld, shardsText, honePrice, honeRefusal } from '../items/reforge.js';
import { imbueTarget, imbuePrice, imbueRefusal, imbueBonusCount, imbueBonusChoices, imbueFlavours, imbueKeptBonuses } from '../items/reforge.js';
import { inventoryItemImage } from '../items/itemTemplates.js';
import { requestFittedIcon, fittedImg } from './textureCanvas.js';
import { SLOT_BOX, screenDpr } from './iconFit.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { brokerSkinCss, BROKER_SKIN_STYLE_ID, refusePress } from './brokerWindow.js';
import { techniqueDetail } from '../items/lootRarity.js';
import { REFORGE_CSS } from './enhancedPlusStyle.js';
import { isEnhancedPlus } from './uiSkin.js';
import { t } from './textManager.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export const REFORGE_TITLE = 'The Reforge';
export const REFORGE_SUB = 'Spend Welkynd Shards and gold to remake or improve one line · Salvage breaks a piece into shards';
export const REFORGE_PAGES = Object.freeze({ reforge: 'Reforge', imbue: 'Imbue', salvage: 'Salvage', imprint: 'Imprint', codex: 'Codex', scry: 'Scry', sockets: 'Sockets', lift: 'Lift Curse' });
export const REFORGE_PAGE_ICONS = Object.freeze({ reforge: 'anvil', imbue: 'flask', salvage: 'chisel', imprint: 'rune', codex: 'books', scry: 'eye', sockets: 'gem', lift: 'light' });
export const REFORGE_GUILD_PAGES = Object.freeze(['reforge', 'imbue', 'salvage', 'imprint', 'codex', 'scry', 'sockets']);
export const SOCKETS_NONE = 'Nothing in your pack has a socket. Weapons, Rares and Legendaries found as loot can have one.';
export const GEMS_NONE = 'You have no gems to set. Any grade of Ruby, Emerald, Sapphire, Diamond, Jade, Turquoise, Malachite or Amber will do.';
export const GEM_SET = (name, gem) => `Set: the ${GEM_NAMES[gem] ?? 'gem'} in ${name}.`;
export const UNSET_ASK = (gem) => `Unset the ${GEM_NAMES[gem] ?? 'gem'}? It shatters.`;
export const GEM_SHATTERED = (name, gem) => `The ${GEM_NAMES[gem] ?? 'gem'} in ${name} shatters. The socket is empty.`;
export const GEM_EXTRACTED = (name, gem, price) => `Extracted: the ${GEM_NAMES[gem] ?? 'gem'} from ${name}, for ${price} gold.`;
export const SOCKETS_NOTE = 'Setting a gem is free. Unsetting a gem destroys it, or the guild can extract it intact for gold, based on its grade.';
export const SCRIED = (name, family) => `Scried: ${name}, a haunt of ${String(SCRY_FAMILY_WORDS[family] ?? 'them').toLowerCase()}. It is on your map now.`;
export const SCRY_FOR_KIN = 'Scry for who carries it';
export const LIFT_TITLE = 'Lift a Curse';
export const LIFT_SUB = 'The temple lifts a curse for gold. Its drawback is removed and the bonus line stays';
export const LIFT_NONE = 'You have no known cursed items. A curse shows once the item is identified.';
export const LIFTED = (name) => `Curse lifted from ${name}. Its bonus line stays.`;
export const LIFT_REFUSALS = Object.freeze({
  off: 'Loot rarity is off', not: 'No curse on it', unknown: 'Not identified yet. Have the guild identify it first',
  worn: 'Take it off first', gold: 'Not enough gold', gone: 'No longer in your pack',
  damned: 'Damned: no temple can lift this curse',
});
export const CODEX_TITLE = 'The Codex';
export const CODEX_SUB = 'Every Gilded, Legendary and Aetheric piece you have found, and where the rest are said to be';
export const IMPRINTED = (name, rec, power) => `Imprinted: ${name} - ${power} (of ${rec}).`;
export const IMPRINT_NONE = 'Your codex has no Legendary of this kind yet. Find one to unlock its power here.';
export const IMPRINT_ONCE = 'A Rare can take only one power.';
// Math.trunc, not `| 0`, which wraps a total past 2^31 to nothing.
const goldSaid = (gold) => Math.max(0, Math.trunc(gold) || 0);
export const reforgePurseText = (shards, gold) => `${shardsText(shards)} · ${goldSaid(gold)} gold`;
export const reforgePriceText = (p) => (p ? `${shardsText(p.shards)} and ${p.gold} gold${p.argents ? ` + ${p.argents} Imperial Argents` : ''}` : '');
export const REFORGE_REFUSALS = Object.freeze({
  choice: 'Choose all upgrade bonuses first', off: 'Loot rarity is off', not: 'Nothing the Reforge can change', unknown: 'Not identified yet. Have the guild identify it first',
  worn: 'Take it off first', shards: 'Not enough Welkynd Shards', gold: 'Not enough gold',
  get line() { return t('reforge.refusal.line', 'No other bonus can replace this one'); },
  top: 'Already at its highest value',
  imprinted: 'It already has a power', unfound: 'Your codex has no such power for it',
  enchanted: 'The Item Maker has enchanted it: a Rare takes one power', spent: 'Reforged as often as it can be',
  none: 'Nothing left to find in this region', nowhere: 'No map to scry here', family: 'No such kin',
  set: 'Unset its gem first', nogem: 'None of that gem in your pack', empty: 'No gem in it',
  gone: 'No longer in your pack', aetheric: 'Only the Broker can dismantle Aetheric pieces', gilded: "Gilded pieces can't be salvaged", artifact: "Artifacts can't be salvaged",
  quest: "Quest items can't be salvaged", bound: "Bound items can't be salvaged", locked: 'Locked. Unlock it first',
  gems: 'Extract or unset its gem first',
  classic: "Classic magic items can't be salvaged. Only pieces with a rarity give shards",
  self: "You may not salvage an item you've created yourself",
  get cursed() { return t('reforge.refusal.cursed', 'Have the temple lift its curse first'); },
});
export const IMBUE_SUB = () => t('reforge.imbue.sub', 'Upgrade a plain item to Magic, or a Magic item to Rare, and choose its new bonuses. Imbuing does not increase what shops pay for it.');
export const IMBUE_NONE = () => t('reforge.imbue.none', 'Nothing in your pack can be imbued. You can imbue plain weapons, armor, jewelry, and clothing, as well as Magic items you have found.');
export const IMBUE_ASK = (name, tier) => t('reforge.imbue.ask', 'Imbue {name} to {tier}? Choose its new bonuses.', { name, tier });
export const IMBUED = (name, tier) => t('reforge.imbue.done', 'Imbued: {name}, now {tier}.', { name, tier });
const TIER_WORD = Object.freeze({ magic: 'Magic', rare: 'Rare' });
export function reforgeLabel(why, price, have, verb = t('reforge.label.reforge', 'Reforge')) {
  if (!why) return verb;
  if (why === 'shards') return t('reforge.label.needShards', 'Need {n} more shards', { n: price.shards - have.shards });
  if (why === 'gold') return t('reforge.label.needGold', 'Need {n} more gold', { n: price.gold - have.gold });
  if (why === 'unknown') return t('reforge.label.unknown', 'Not identified');
  if (why === 'worn') return t('reforge.label.worn', 'Worn');
  if (why === 'imprinted') return t('reforge.label.imprinted', 'Imprinted');
  if (why === 'enchanted') return t('reforge.label.enchanted', 'Enchanted');
  if (why === 'spent') return t('reforge.label.spent', 'Reforged out');
  if (why === 'none') return t('reforge.label.none', 'None hidden');
  if (why === 'nowhere') return t('reforge.label.nowhere', 'No map here');
  if (why === 'damned') return t('reforge.label.damned', 'Damned');
  return t('reforge.label.cannot', 'Cannot');
}
export const REFORGED = (name, line) => `Reforged: ${name} - ${line}.`;
export const HONED = (name, line) => `Honed: ${name} - ${line}.`;
export const REFORGE_NOTE = (price) => t('reforge.note', 'A reforge costs {price}. Choose a different kind of bonus.', { price: reforgePriceText(price) });
export const HONE_NOTE = 'Hone raises a bonus to its highest value. Larger increases cost more.';
export const SALVAGED = (name, n) => `Salvaged: ${name}, for ${shardsText(n)}.`;
export const BREAK_ASK = (name, n) => `Break ${name} for ${shardsText(n)}? It is gone for good.`;
export const EVERY_MAGIC = 'every-magic';
export const EVERY_MAGIC_LABEL = (n) => `Salvage every Magic (${n})`;
export const EVERY_MAGIC_ASK = (n, shards) => `Break all ${n} Magic pieces for ${shardsText(shards)}? They are gone for good.`;
export const SALVAGED_EVERY = (n, shards) => `Salvaged ${n} Magic piece${n === 1 ? '' : 's'}, for ${shardsText(shards)}.`;

function classicPicture(item, wearer, onReady) {
  const img = item ? inventoryItemImage(item, wearer ?? undefined) : null;
  return img?.archive ? requestFittedIcon(img.archive, img.record, { box: SLOT_BOX.broker, dpr: screenDpr(), dye: img.dye, dyeTarget: img.dyeTarget, onReady }) : null;
}

export const REFORGE_SKIN_STYLE_ID = 'reforge-skin-style';
function injectSkinStyle(doc = document) {
  if (isEnhancedPlus()) return;
  const has = (id) => !!doc.getElementById?.(id) || [...(doc.head?.children ?? [])].some((c) => c.id === id);
  /** @type {Array<[string, () => string]>} */
  const sheets = [[BROKER_SKIN_STYLE_ID, brokerSkinCss], [REFORGE_SKIN_STYLE_ID, () => REFORGE_CSS]];
  for (const [id, css] of sheets) {
    if (has(id)) continue;
    const st = doc.createElement('style');
    st.id = id;
    st.textContent = css();
    (doc.head ?? doc.body).append(st);
  }
}

/**
 * @param {HTMLElement} host
 * @param {{ embedded?: boolean, items: () => any[], payer: () => any, gold: () => number, argents?: (() => number | null) | null, reforge: (item: any, line: number, choice: any) => ({ ok: boolean, reason?: string|null, line?: any } | Promise<{ ok: boolean, reason?: string|null, line?: any } & { text?: string }>), salvage: (item: any) => { ok: boolean, reason?: string|null, shards?: number }, picture?: ((item: any) => any) | null, wearer?: any, nameOf?: (item: any) => string, onExit?: (() => void) | null, page?: 'reforge'|'imbue'|'salvage'|'imprint'|'codex'|'lift'|'scry'|'sockets', pages?: string[] | null, imprint?: ((item: any, recordId: string) => { ok: boolean, reason?: string|null }) | null, lift?: ((item: any) => { ok: boolean, reason?: string|null }) | null, hone?: ((item: any, line: number) => ({ ok: boolean, reason?: string|null } | Promise<{ ok: boolean, reason?: string|null } & { text?: string }>)) | null, scry?: ((family: string) => { ok: boolean, reason?: string|null, place?: any }) | null, scryWhere?: (() => any) | null, setGem?: ((item: any, gem: string, at?: number|null) => { ok: boolean, reason?: string|null }) | null, unsetGem?: ((item: any, at?: number|null) => { ok: boolean, reason?: string|null }) | null, extractGem?: ((item: any, at?: number|null) => { ok: boolean, reason?: string|null, price?: number }) | null, imbue?: ((item: any, choices: any[], flavour: any) => ({ ok: boolean, reason?: string|null } | Promise<{ ok: boolean, reason?: string|null } & { text?: string }>)) | null, selfName?: (player: any) => string | null }} deps
 * @returns {{ repaint: () => void, unmount: () => void }}
 */
export function mountReforgeWindow(host, deps) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectSkinStyle();
  const nameOf = deps.nameOf ?? ((it) => String(it?.name ?? ''));
  const exit = () => deps.onExit?.();
  const pages = (deps.pages ?? REFORGE_GUILD_PAGES).filter((id) => REFORGE_PAGES[id]);
  let page = pages.includes(deps.page ?? '') ? deps.page : pages[0] ?? 'reforge';
  const codexOnly = pages.length === 1 && pages[0] === 'codex';
  const liftOnly = pages.length === 1 && pages[0] === 'lift';
  const titleText = codexOnly ? CODEX_TITLE : liftOnly ? LIFT_TITLE : REFORGE_TITLE;
  let picked = null;
  let asking = null;
  let askingAt = null;
  let note = null;
  const shell = el('div', 'broker-shell reforge-shell' + (deps.embedded ? ' wk-item-work' : ''));
  shell.id = 'reforge';
  shell.setAttribute('role', deps.embedded ? 'region' : 'dialog');
  shell.setAttribute('aria-label', titleText);
  const win = el('div', 'broker-win');
  shell.append(win);
  const head = el('header', 'broker-head');
  const title = el('div', 'broker-title');
  const sub = el('p', 'broker-sub', codexOnly ? CODEX_SUB : liftOnly ? LIFT_SUB : REFORGE_SUB);
  const noteLine = el('p', 'broker-note');
  noteLine.setAttribute('aria-live', 'polite');
  title.append(el('h2', null, titleText), sub, noteLine);
  const purse = el('span', 'broker-purse');
  const close = el('button', 'act broker-close', t('reforge.close', 'Close'));
  close.setAttribute('type', 'button');
  close.onclick = (e) => { e.stopPropagation(); exit(); };
  head.append(title, purse); if (!deps.embedded) head.append(close);
  const tabs = el('nav', 'reforge-tabs');
  tabs.setAttribute('role', 'tablist');
  const tabOf = {};
  if (pages.length < 2) tabs.setAttribute('hidden', '');
  for (const id of pages) {
    const t = el('button', 'act reforge-tab', REFORGE_PAGES[id]);
    t.setAttribute('type', 'button');
    t.setAttribute('data-dficon', REFORGE_PAGE_ICONS[id] ?? 'anvil');
    t.setAttribute('role', 'tab');
    t.dataset.page = id;
    t.onclick = (e) => { e.stopPropagation(); page = /** @type {any} */ (id); picked = null; dropAsk(); render(); };
    tabOf[id] = t;
    tabs.append(t);
  }
  const body = el('div', 'broker-body');
  const list = el('ul', 'broker-offers');
  list.setAttribute('role', 'list');
  body.append(list);
  win.append(head, tabs, body);
  let card = null;
  let alive = true;
  const pressable = (row, pick) => {
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.onclick = pick;
    row.onkeydown = (e) => { if (e.target === row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault?.(); pick(); } };
  };
  const frameOf = (item, picture) => {
    const r = rarityAttr(item);
    const frame = el('span', 'broker-frame');
    if (r) frame.dataset.rarity = r;
    const tile = el('span', 'tile');
    const pic = picture?.(item) ?? null;
    if (pic && typeof pic === 'object') tile.append(fittedImg(pic));
    else if (pic) { const img = el('img'); img.setAttribute('src', pic); img.setAttribute('alt', ''); tile.append(img); } else tile.textContent = nameOf(item).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    frame.append(tile);
    return frame;
  };
  const say = (ok, text) => { note = { ok, text }; };
  // Redraws only the note unless an ask was dropped, since a full render takes focus off the press.
  const refused = (reason) => { const ask = asking; asking = null; say(false, reason); if (ask) render(); else drawNote(); };
  const dropAsk = () => { if (asking) note = null; asking = null; };
  const drawNote = () => {
    noteLine.textContent = note ? note.text : '';
    noteLine.className = `broker-note${note?.ok ? ' ok' : ''}`;
    if (!note) noteLine.setAttribute('hidden', ''); else noteLine.removeAttribute?.('hidden');
  };
  const onlinePrice = (price, service, tier) =>
    price && deps.argents ? { ...price, argents: upgradeArgents(service, tier) } : price;
  let paying = false;
  async function purchase(action) {
    if (paying) return null;
    paying = true;
    body.inert = true;
    try { return await action(); }
    finally { paying = false; body.inert = false; }
  }
  const render = () => {
    if (!alive) return;
    const items = deps.items() ?? [];
    const payer = deps.payer();
    const selfName = deps.selfName ? deps.selfName(payer) : (payer?.name ?? null);
    const have = { shards: shardsHeld(items), gold: deps.gold() };
    const picture = deps.picture !== undefined ? deps.picture : (it) => classicPicture(it, deps.wearer, () => render());
    const argents = deps.argents?.();
    purse.textContent = reforgePurseText(have.shards, have.gold)
      + (deps.argents ? ` · ${argents ?? '—'} Imperial Argents` : '');
    drawNote();
    for (const [id, t] of Object.entries(tabOf)) { t.setAttribute('aria-selected', id === page ? 'true' : 'false'); t.classList.toggle('on', id === page); }
    for (const c of [...list.children]) c.remove();
    card?.remove();
    card = null;
    if (page === 'codex') { renderCodex(); return; }
    if (page === 'imprint') { renderImprint(items, payer, have, picture); return; }
    if (page === 'lift') { renderLift(items, payer, have, picture); return; }
    if (page === 'scry') { renderScry(payer, have); return; }
    if (page === 'sockets') { renderSockets(items, payer, have, picture); return; }
    if (page === 'imbue') { renderImbue(items, payer, have, picture); return; }
    const rows = page === 'reforge'
      ? items.filter((it) => reforgePrice(it) && reforgeableLines(it).length)
      : [...items.filter((it) => salvageShards(it, selfName) > 0 && !['aetheric', 'gilded', 'artifact', 'quest', 'off'].includes(salvageRefusal(it, selfName) ?? '')),
        ...items.filter((it) => salvageRefusal(it, selfName) === 'classic')];
    if (!rows.includes(picked)) picked = page === 'reforge' ? rows[0] ?? null : null;
    if (page === 'salvage') everyMagic(rows, selfName);
    if (!rows.length) {
      const empty = el('li', 'broker-insignia-head reforge-empty', page === 'reforge' ? t('reforge.empty.reforge', 'Nothing in your pack can be reforged. The Reforge takes Magic and Rare pieces and Exalted Legendaries.') : t('reforge.empty.salvage', 'Nothing in your pack can be salvaged. Salvage takes Magic pieces or better.'));
      empty.setAttribute('role', 'presentation');
      list.append(empty);
    }
    for (const it of rows) {
      const r = rarityAttr(it);
      const row = el('li', `broker-offer${it === picked ? ' on' : ''}`);
      row.setAttribute('aria-pressed', it === picked ? 'true' : 'false');
      if (r) row.dataset.rarity = r;
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', nameOf(it)), el('span', 'broker-set', tierLabel(it) || RARITIES[r ?? 'common']?.label || ''));
      if (page === 'reforge') {
        text.append(el('span', 'broker-price', reforgePriceText(onlinePrice(reforgePrice(it), 'reforge', it.exalted ? 'exalted' : it.rarity))));
        row.classList.add('reforge-item-row');
        row.append(frameOf(it, picture), text);
        pressable(row, () => { picked = it; render(); });
      } else {
        const n = salvageShards(it, selfName);
        const why = salvageRefusal(it, selfName);
        const btn = el('button', 'act broker-buy', why ? (why === 'worn' ? t('reforge.label.worn', 'Worn') : why === 'locked' ? t('reforge.salvage.locked', 'Locked') : why === 'gems' ? t('reforge.salvage.gemSet', 'Gem set') : why === 'classic' ? t('reforge.salvage.classic', 'Classic magic') : t('reforge.label.cannot', 'Cannot')) : asking === it ? t('reforge.salvage.breakIt', 'Break it') : t('reforge.salvage.salvage', 'Salvage'));
        btn.setAttribute('type', 'button');
        btn.setAttribute('aria-label', why ? `${nameOf(it)}: ${REFORGE_REFUSALS[why] ?? ''}` : asking === it ? BREAK_ASK(nameOf(it), n) : `Salvage ${nameOf(it)} for ${shardsText(n)}`);
        btn.onclick = (e) => {
          e.stopPropagation();
          if (asking !== it) { asking = it; say(false, BREAK_ASK(nameOf(it), n)); render(); return; }
          asking = null;
          const done = deps.salvage(it);
          if (done?.ok) say(true, SALVAGED(nameOf(it), done.shards ?? n)); else say(false, REFORGE_REFUSALS[done?.reason ?? ''] ?? t('reforge.salvage.refused', 'It can\'t be salvaged.'));
          render();
        };
        if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
        row.append(frameOf(it, picture), text, el('span', 'broker-price', n > 0 ? shardsText(n) : t('reforge.salvage.noShards', 'No shards')), btn);
        if (asking === it) {
          const keep = el('button', 'act broker-buy reforge-keep', t('reforge.keep', 'Keep'));
          keep.setAttribute('type', 'button');
          keep.onclick = (e) => { e.stopPropagation(); asking = null; note = null; render(); };
          row.append(keep);
        }
      }
      list.append(row);
    }
    if (page !== 'reforge' || !picked) return;
    const it = picked;
    card = el('div', 'card broker-card reforge-card');
    const r = rarityAttr(it);
    if (r) card.dataset.rarity = r;
    card.append(el('h3', null, nameOf(it)));
    const may = reforgeableLines(it);
    const tier = it.exalted ? 'exalted' : it.rarity;
    const price = onlinePrice(reforgePrice(it), 'reforge', tier);
    const hone = honeableLines(it);
    const ul = el('ul', 'rarity');
    ul.append(el('li', null, tierLabel(it)));
    if (!itemIsIdentified(it)) {
      ul.append(el('li', null, t('reforge.card.unidentified', 'Unidentified')));
      card.append(ul, el('p', 'boundline', REFORGE_REFUSALS.unknown));
      body.append(card);
      return;
    }
    (it.affixes ?? []).forEach((_, i) => {
      const li = el('li', 'reforge-line', affixLine(it, i));
      li.dataset.line = String(i);
      const told = techniqueDetail(it.affixes[i]);
      if (told) li.append(el('span', 'reforge-detail', told));
      if (may.includes(i)) {
        const choices = reforgeChoices(it, i);
        const select = upgradeSelect(t('reforge.upgrade.replace', 'Replacement bonus'), choices, affixLabel);
        const why = reforgeRefusal(it, i, payer);
        const btn = el('button', 'act broker-buy reforge-press', reforgeLabel(why, price, have));
        btn.setAttribute('type', 'button');
        btn.setAttribute('aria-label', why ? `${affixLine(it, i)}: ${REFORGE_REFUSALS[why] ?? ''}` : `Reforge ${affixLine(it, i)} for ${reforgePriceText(price)}`);
        btn.onclick = async (e) => {
          e.stopPropagation();
          const done = await purchase(() => deps.reforge(it, i, choices[Number(select.value)]));
          if (!done) return;
          if (done?.ok) say(true, REFORGED(nameOf(it), affixLine(it, i))); else say(false, done.text ?? REFORGE_REFUSALS[done?.reason ?? ''] ?? t('reforge.refused', 'The Reforge will not take that.'));
          render();
        };
        if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
        btn.disabled = !why;
        select.onchange = () => { if (!why) btn.disabled = select.value === ''; };
        li.append(select, btn);
      }
      const hp = onlinePrice(honePrice(it, i), 'hone', tier);
      if (hp && hone.includes(i)) {
        const why = honeRefusal(it, i, payer);
        const hb = el('button', 'act broker-buy hone-press', reforgeLabel(why, hp, have, `Hone to ${affixBand(it, i)[1]} · ${reforgePriceText(hp)}`));
        hb.setAttribute('type', 'button');
        hb.setAttribute('aria-label', why ? `${affixLine(it, i)}: ${REFORGE_REFUSALS[why] ?? ''}` : `Hone ${affixLine(it, i)} for ${reforgePriceText(hp)}`);
        hb.onclick = async (e) => {
          e.stopPropagation();
          const done = await purchase(() => deps.hone?.(it, i) ?? { ok: false, reason: 'not' });
          if (!done) return;
          if (done.ok) say(true, HONED(nameOf(it), affixLine(it, i))); else say(false, done.text ?? REFORGE_REFUSALS[done.reason ?? ''] ?? t('reforge.refused', 'The Reforge will not take that.'));
          render();
        };
        if (why) refusePress(hb, REFORGE_REFUSALS[why] ?? '', refused);
        li.append(hb);
      }
      ul.append(li);
    });
    card.append(ul);
    if (price && may.length) card.append(el('p', 'boundline reforge-note', REFORGE_NOTE(price)));
    if (hone.length) card.append(el('p', 'boundline hone-note', HONE_NOTE));
    body.append(card);
  };
  function everyMagic(rows, selfName = null) {
    const magics = rows.filter((it) => it.rarity === 'magic' && !salvageRefusal(it, selfName));
    // drawNote already ran for this render, so a lapsed ask redraws the note itself.
    if (magics.length < 2) { if (asking === EVERY_MAGIC) { dropAsk(); drawNote(); } return; }
    const shards = magics.reduce((n, it) => n + salvageShards(it, selfName), 0);
    const head = el('li', 'broker-insignia-head salvage-every');
    head.setAttribute('role', 'presentation');
    const btn = el('button', 'act broker-buy every-magic', asking === EVERY_MAGIC ? t('reforge.salvage.breakAll', 'Break them all') : EVERY_MAGIC_LABEL(magics.length));
    btn.setAttribute('type', 'button');
    btn.setAttribute('aria-label', asking === EVERY_MAGIC ? EVERY_MAGIC_ASK(magics.length, shards) : `${EVERY_MAGIC_LABEL(magics.length)} for ${shardsText(shards)}`);
    btn.onclick = (e) => {
      e.stopPropagation();
      if (asking !== EVERY_MAGIC) { asking = EVERY_MAGIC; say(false, EVERY_MAGIC_ASK(magics.length, shards)); render(); return; }
      asking = null;
      let n = 0, got = 0;
      for (const it of magics) { const done = deps.salvage(it); if (done?.ok) { n++; got += done.shards ?? salvageShards(it); } }
      say(n > 0, n ? SALVAGED_EVERY(n, got) : t('reforge.salvage.none', 'Nothing to salvage.'));
      render();
    };
    head.append(btn);
    if (asking === EVERY_MAGIC) {
      const keep = el('button', 'act broker-buy reforge-keep', t('reforge.keep', 'Keep'));
      keep.setAttribute('type', 'button');
      keep.onclick = (e) => { e.stopPropagation(); asking = null; note = null; render(); };
      head.append(keep);
    }
    list.append(head);
  }
  let pickedRec = null;
  const head2 = (text) => { const h = el('li', 'broker-insignia-head codex-head', text); h.setAttribute('role', 'presentation'); return h; };
  function renderCodex() {
    const n = codexCount();
    purse.textContent = `${n.gilded} of ${n.gildeds} Gilded · ${n.legendary} of ${n.legendaries} Legendaries · ${n.aetheric} of ${n.aetherics} Aetheric`;
    const gold = codexGilded();
    list.append(head2(`Gilded - ${n.gilded} of ${n.gildeds} found`));
    for (const g of gold) {
      const row = el('li', `broker-offer codex-gilded${g.found ? ' found' : ''}${pickedRec === g.id ? ' on' : ''}`);
      row.dataset.record = g.id;
      if (g.found) row.dataset.rarity = 'gilded';
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', g.found ? g.name : t('reforge.codex.unfound', 'Unfound')), el('span', 'broker-set', g.found ? `${g.group} · found on day ${g.day}` : `${g.group} · ${g.hint}`));
      row.append(text);
      pressable(row, () => { pickedRec = g.id; render(); });
      list.append(row);
    }
    list.append(head2(`Legendaries - ${n.legendary} of ${n.legendaries} found`));
    const rows = codexRows();
    for (const r of rows) {
      const row = el('li', `broker-offer codex-row${r.found ? ' found' : ''}${pickedRec === r.id ? ' on' : ''}`);
      row.dataset.record = r.id;
      if (r.found) row.dataset.rarity = 'legendary';
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', r.found ? r.name : t('reforge.codex.unfound', 'Unfound')), el('span', 'broker-set', r.found ? `${r.group} · found on day ${r.day}` : `${r.group} · ${r.hint}`));
      row.append(text);
      pressable(row, () => { pickedRec = r.id; render(); });
      list.append(row);
    }
    for (const s of codexSets()) {
      const got = s.pieces.filter((p) => p.found).length;
      list.append(head2(`${setById(s.set)?.name ?? s.set} - ${got} of ${s.pieces.length}`));
      const row = el('li', 'broker-offer codex-set');
      row.dataset.set = s.set;
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-set', s.pieces.map((p) => (p.found ? p.name : '?')).join(' · ')));
      row.append(text);
      list.append(row);
    }
    const r = rows.find((x) => x.id === pickedRec) ?? gold.find((x) => x.id === pickedRec);
    if (!r) return;
    card = el('div', 'card broker-card codex-card');
    if (r.found) card.dataset.rarity = r.kind;
    card.append(el('h3', null, r.found ? r.name : t('reforge.codex.unfound', 'Unfound')));
    const ul = el('ul', 'rarity');
    ul.append(el('li', null, `${RARITIES[r.kind]?.label ?? t('reforge.codex.legendary', 'Legendary')} · ${r.group}`));
    if (r.found) {
      const rec = r.kind === 'gilded' ? gildedById(r.id) : legendaryById(r.id);
      for (const a of rec?.affixes ?? []) { const line = affixLine({ rarity: r.kind, affixes: [a] }, 0); if (line) ul.append(el('li', null, line)); }
      if (r.power) ul.append(el('li', null, powerLine(r.power)));
      if (r.lore) ul.append(el('li', null, r.lore));
      ul.append(el('li', null, `First found on day ${r.day}`));
    } else ul.append(el('li', null, t('reforge.codex.notFound', 'Not yet found')));
    card.append(ul, el('p', 'boundline', r.hint));
    const kin = !r.found && r.kind === 'legendary' ? foundAmong(r.id) : null;
    if (kin && pages.includes('scry') && SCRY_FAMILIES.includes(kin)) {
      const go = el('button', 'act broker-buy scry-kin', SCRY_FOR_KIN);
      go.setAttribute('type', 'button');
      go.onclick = (e) => { e.stopPropagation(); page = 'scry'; scryKin = kin; note = null; render(); };
      card.append(go);
    }
    body.append(card);
  }
  function renderImprint(items, payer, have, picture) {
    const rows = items.filter((it) => it?.rarity === 'rare');
    if (!rows.includes(picked)) picked = rows[0] ?? null;
    if (!rows.length) list.append(head2(t('reforge.imprint.none', 'Nothing in your pack can be imprinted. A Rare piece can take a Legendary\'s power.')));
    for (const it of rows) {
      const row = el('li', `broker-offer${it === picked ? ' on' : ''}`);
      row.dataset.rarity = 'rare';
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', nameOf(it)), el('span', 'broker-set', imprintLine(it) ? t('reforge.label.imprinted', 'Imprinted') : tierLabel(it)));
      row.append(frameOf(it, picture), text, el('span', 'broker-price', reforgePriceText(IMPRINT_PRICE)));
      pressable(row, () => { picked = it; render(); });
      list.append(row);
    }
    if (!picked) return;
    const it = picked;
    card = el('div', 'card broker-card imprint-card');
    card.dataset.rarity = 'rare';
    card.append(el('h3', null, nameOf(it)));
    const now = imprintLine(it);
    if (now) { card.append(el('p', null, now), el('p', 'boundline', IMPRINT_ONCE)); body.append(card); return; }
    const choices = imprintChoices(it);
    const ul = el('ul', 'rarity');
    ul.append(el('li', null, tierLabel(it)));
    if (!choices.length) ul.append(el('li', null, IMPRINT_NONE));
    for (const rec of choices) {
      const p = powerOf(rec.id);
      const li = el('li', 'imprint-choice', `${p?.name ?? ''} (of ${rec.name})${p?.brief ? ` - ${p.brief}` : ''}`);
      li.dataset.record = rec.id;
      const why = imprintRefusal(it, rec.id, payer);
      const btn = el('button', 'act broker-buy imprint-press', reforgeLabel(why, IMPRINT_PRICE, have, 'Imprint'));
      btn.setAttribute('type', 'button');
      btn.setAttribute('aria-label', why ? `${p?.name ?? rec.name}: ${REFORGE_REFUSALS[why] ?? ''}` : `Imprint ${p?.name ?? rec.name} on ${nameOf(it)} for ${reforgePriceText(IMPRINT_PRICE)}`);
      btn.onclick = (e) => {
        e.stopPropagation();
        const done = deps.imprint?.(it, rec.id) ?? { ok: false, reason: 'not' };
        if (done.ok) say(true, IMPRINTED(nameOf(it), rec.name, p?.name ?? '')); else say(false, REFORGE_REFUSALS[done.reason ?? ''] ?? t('reforge.refused', 'The Reforge will not take that.'));
        render();
      };
      if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
      li.append(btn);
      ul.append(li);
    }
    card.append(ul, el('p', 'boundline', `An imprint costs ${reforgePriceText(IMPRINT_PRICE)}. ${IMPRINT_ONCE}`));
    body.append(card);
  }
  function renderSockets(items, payer, have, picture) {
    const rows = items.filter((it) => hasSocket(it));
    if (!rows.includes(picked)) picked = rows[0] ?? null;
    if (!rows.length) list.append(head2(SOCKETS_NONE));
    for (const it of rows) {
      const r = rarityAttr(it);
      const row = el('li', `broker-offer socket-row${it === picked ? ' on' : ''}`);
      if (r) row.dataset.rarity = r;
      const text = el('div', 'broker-offer-body');
      const sockets = socketsOf(it);
      const said = sockets.map((v) => (v === SOCKET_EMPTY ? 'empty' : GEM_NAMES[v])).join(', ');
      text.append(el('span', 'broker-name', nameOf(it)), el('span', 'broker-set', `${tierLabel(it)} · ${sockets.length === 1 && sockets[0] === SOCKET_EMPTY ? t('reforge.sockets.emptySocket', 'an empty socket') : said}`));
      row.append(frameOf(it, picture), text);
      pressable(row, () => { picked = it; dropAsk(); render(); });
      list.append(row);
    }
    if (!picked) return;
    const it = picked;
    card = el('div', 'card broker-card socket-card');
    const r = rarityAttr(it);
    if (r) card.dataset.rarity = r;
    card.append(el('h3', null, nameOf(it)));
    const ul = el('ul', 'rarity');
    ul.append(el('li', null, tierLabel(it)));
    const fail = (done) => say(false, REFORGE_REFUSALS[done.reason ?? ''] ?? t('reforge.refused', 'The Reforge will not take that.'));
    socketsOf(it).forEach((gem, at) => {
      if (gem === SOCKET_EMPTY) return;
      const li = el('li', 'socket-gem', `${GEM_NAMES[gem]}: ${affixLabel(/** @type {any} */ (gemLine(it, gem)))}`);
      li.dataset.socket = String(at);
      const price = extractPrice(it, at) ?? 0;
      const xwhy = extractGemRefusal(it, payer, at);
      const x = el('button', 'act broker-buy extract-press', reforgeLabel(xwhy, { shards: 0, gold: price }, have, `Extract · ${price} gold`));
      x.setAttribute('type', 'button');
      x.setAttribute('aria-label', xwhy ? `${GEM_NAMES[gem]}: ${REFORGE_REFUSALS[xwhy] ?? ''}` : `Extract the ${GEM_NAMES[gem]} whole for ${price} gold`);
      x.onclick = (e) => {
        e.stopPropagation();
        asking = null;
        const done = deps.extractGem?.(it, at) ?? { ok: false, reason: 'not' };
        if (done.ok) say(true, GEM_EXTRACTED(nameOf(it), gem, done.price ?? price)); else fail(done);
        render();
      };
      if (xwhy) refusePress(x, REFORGE_REFUSALS[xwhy] ?? '', refused);
      const why = unsetGemRefusal(it, at);
      const ask = asking === it && askingAt === at;
      const btn = el('button', 'act broker-buy unset-press', why ? reforgeLabel(why, null, have) : ask ? t('reforge.sockets.shatter', 'Shatter it') : t('reforge.sockets.unset', 'Unset'));
      btn.setAttribute('type', 'button');
      btn.setAttribute('aria-label', why ? `${GEM_NAMES[gem]}: ${REFORGE_REFUSALS[why] ?? ''}` : UNSET_ASK(gem));
      btn.onclick = (e) => {
        e.stopPropagation();
        if (!ask) { asking = it; askingAt = at; say(false, UNSET_ASK(gem)); render(); return; }
        asking = null;
        const done = deps.unsetGem?.(it, at) ?? { ok: false, reason: 'not' };
        if (done.ok) say(true, GEM_SHATTERED(nameOf(it), gem)); else fail(done);
        render();
      };
      if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
      li.append(x, btn);
      ul.append(li);
    });
    const empty = emptySockets(it);
    if (empty) {
      ul.append(el('li', null, empty === 1 ? t('reforge.sockets.oneEmpty', 'Socket: empty') : `Sockets: ${empty} empty`));
      const held = gemsHeld(items);
      const kinds = ALL_GEM_IDS.filter((g) => held[g] > 0);
      if (!kinds.length) ul.append(el('li', null, GEMS_NONE));
      for (const g of kinds) {
        const li = el('li', 'socket-choice', `${GEM_NAMES[g]} (${held[g]}) - ${affixLabel(/** @type {any} */ (gemLine(it, g)))}`);
        li.dataset.gem = g;
        const why = setGemRefusal(it, g, payer);
        const btn = el('button', 'act broker-buy set-press', reforgeLabel(why, null, have, 'Set'));
        btn.setAttribute('type', 'button');
        btn.setAttribute('aria-label', why ? `${GEM_NAMES[g]}: ${REFORGE_REFUSALS[why] ?? ''}` : `Set the ${GEM_NAMES[g]} in ${nameOf(it)}`);
        btn.onclick = (e) => {
          e.stopPropagation();
          asking = null;
          const done = deps.setGem?.(it, g) ?? { ok: false, reason: 'not' };
          if (done.ok) say(true, GEM_SET(nameOf(it), g)); else fail(done);
          render();
        };
        if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
        li.append(btn);
        ul.append(li);
      }
    }
    card.append(ul, el('p', 'boundline', SOCKETS_NOTE));
    body.append(card);
  }
  let scryKin = null;
  function renderScry(payer, have) {
    purse.textContent = reforgePurseText(have.shards, have.gold);
    const where = deps.scryWhere?.() ?? null;
    for (const f of SCRY_FAMILIES) {
      const row = el('li', `broker-offer scry-row${scryKin === f ? ' on' : ''}`);
      row.dataset.family = f;
      const text = el('div', 'broker-offer-body');
      const places = familyPlaces(f);
      text.append(el('span', 'broker-name', SCRY_FAMILY_WORDS[f]), el('span', 'broker-set', places.charAt(0).toUpperCase() + places.slice(1)));
      const why = scryRefusal(payer, f, where);
      const btn = el('button', 'act broker-buy scry-press', reforgeLabel(why, SCRY_PRICE, have, 'Scry'));
      btn.setAttribute('type', 'button');
      btn.setAttribute('aria-label', why ? `${SCRY_FAMILY_WORDS[f]}: ${REFORGE_REFUSALS[why] ?? ''}` : `Scry a haunt of ${SCRY_FAMILY_WORDS[f].toLowerCase()} for ${reforgePriceText(SCRY_PRICE)}`);
      btn.onclick = (e) => {
        e.stopPropagation();
        const done = deps.scry?.(f) ?? { ok: false, reason: 'nowhere' };
        if (done.ok && done.place) say(true, SCRIED(done.place.name, f)); else say(false, REFORGE_REFUSALS[done.reason ?? ''] ?? t('reforge.scry.nothing', 'The scryers see nothing.'));
        scryKin = f;
        render();
      };
      if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
      row.append(text, el('span', 'broker-price', reforgePriceText(SCRY_PRICE)), btn);
      pressable(row, () => { scryKin = f; render(); });
      list.append(row);
    }
  }
  const gateLabel = (why, price, have, verb) => (why === 'cursed' ? t('reforge.imbue.cursed', 'Cursed') : why === 'set' ? t('reforge.imbue.gemSet', 'Gem set') : why === 'locked' ? t('reforge.imbue.locked', 'Locked') : reforgeLabel(why, price, have, verb));
  let imbueChoices = [];
  let imbueFlavour = null;
  function renderImbue(items, payer, have, picture) {
    list.append(head2(IMBUE_SUB()));
    const rows = items.filter((it) => imbueTarget(it));
    if (!rows.length) list.append(head2(IMBUE_NONE()));
    for (const it of rows) {
      const r = rarityAttr(it);
      const to = /** @type {'magic'|'rare'} */ (imbueTarget(it));
      const price = onlinePrice(imbuePrice(it), 'imbue', to);
      const why = imbueRefusal(it, payer);
      const row = el('li', 'broker-offer imbue-row');
      if (r) row.dataset.rarity = r;
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', nameOf(it)), el('span', 'broker-set', `${tierLabel(it) || t('reforge.imbue.common', 'Common')} to ${TIER_WORD[to]}`));
      const btn = el('button', 'act broker-buy imbue-press', why ? gateLabel(why, price, have, 'Imbue') : asking === it ? t('reforge.imbue.confirm', 'Imbue it') : t('reforge.imbue.imbue', 'Imbue'));
      btn.setAttribute('type', 'button');
      btn.setAttribute('aria-label', why ? `${nameOf(it)}: ${REFORGE_REFUSALS[why] ?? ''}` : `Imbue ${nameOf(it)} to ${TIER_WORD[to]} for ${reforgePriceText(price)}`);
      const count = imbueBonusCount(it);
      const flavours = imbueFlavours(it);
      if (!why && asking === it) {
        const kept = imbueKeptBonuses(it);
        if (kept.length) text.append(el('span', 'broker-set', `Keeps ${kept.map(affixLabel).join(' · ')}`));
        imbueChoices.forEach((bonus, index) => {
          const undo = el('button', 'act', `Change ${affixLabel(bonus)}`);
          undo.type = 'button';
          undo.onclick = () => { imbueChoices = imbueChoices.slice(0, index); render(); };
          text.append(undo);
        });
        if (imbueChoices.length < count) {
          const options = imbueBonusChoices(it, imbueChoices);
          const select = upgradeSelect(t('reforge.upgrade.add', 'Add a bonus'), options, affixLabel);
          select.onchange = () => {
            if (select.value === '') return;
            imbueChoices.push(options[Number(select.value)]);
            render();
          };
          text.append(select);
        }
        if (flavours.length) {
          const select = upgradeSelect(t('reforge.upgrade.builtIn', 'Built-in enchantment'), flavours, (f) => {
            const type = Object.keys(ENCHANTMENT_TYPES).find((key) => ENCHANTMENT_TYPES[key] === f.type) ?? '';
            return [enchantmentName(type), enchantmentParamName(type, f.param)].filter(Boolean).join(' · ');
          });
          if (imbueFlavour) select.value = String(flavours.indexOf(imbueFlavour));
          select.onchange = () => {
            imbueFlavour = select.value === '' ? null : flavours[Number(select.value)];
            render();
          };
          text.append(select);
        }
        btn.disabled = imbueChoices.length !== count || (flavours.length > 0 && !imbueFlavour);
      }
      btn.onclick = async (e) => {
        e.stopPropagation();
        if (asking !== it) { asking = it; imbueChoices = []; imbueFlavour = null; say(false, IMBUE_ASK(nameOf(it), TIER_WORD[to])); render(); return; }
        const done = await purchase(() => deps.imbue?.(it, imbueChoices, imbueFlavour) ?? { ok: false, reason: 'not' });
        if (!done) return;
        if (done.ok) { asking = null; say(true, IMBUED(nameOf(it), TIER_WORD[to])); } else say(false, done.text ?? REFORGE_REFUSALS[done.reason ?? ''] ?? t('reforge.imbue.refused', 'The guild will not imbue that.'));
        render();
      };
      if (why) refusePress(btn, REFORGE_REFUSALS[why] ?? '', refused);
      row.append(frameOf(it, picture), text, el('span', 'broker-price', reforgePriceText(price)), btn);
      if (asking === it) {
        const keep = el('button', 'act broker-buy reforge-keep', t('reforge.keep', 'Keep'));
        keep.setAttribute('type', 'button');
        keep.onclick = (e) => { e.stopPropagation(); asking = null; note = null; render(); };
        row.append(keep);
      }
      list.append(row);
    }
  }
  function renderLift(items, payer, have, picture) {
    purse.textContent = `${goldSaid(have.gold)} gold`;
    const rows = cursedKnown(items);
    if (!rows.length) list.append(head2(LIFT_NONE));
    for (const it of rows) {
      const r = rarityAttr(it);
      const price = /** @type {number} */ (liftPrice(it));
      const why = liftRefusal(it, payer);
      const row = el('li', 'broker-offer lift-row');
      if (r) row.dataset.rarity = r;
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', nameOf(it)), el('span', 'broker-set', `${tierLabel(it)} · ${curseLine(it)}`));
      const btn = el('button', 'act broker-buy lift-press', reforgeLabel(why, { shards: 0, gold: price }, have, 'Lift'));
      btn.setAttribute('type', 'button');
      btn.setAttribute('aria-label', why ? `${nameOf(it)}: ${LIFT_REFUSALS[why] ?? ''}` : `Lift the curse on ${nameOf(it)} for ${price} gold`);
      btn.onclick = (e) => {
        e.stopPropagation();
        const done = deps.lift?.(it) ?? { ok: false, reason: 'not' };
        if (done.ok) say(true, LIFTED(nameOf(it))); else say(false, LIFT_REFUSALS[done.reason ?? ''] ?? t('reforge.lift.refused', 'The priest will not lift that.'));
        render();
      };
      if (why) refusePress(btn, LIFT_REFUSALS[why] ?? '', refused);
      row.append(frameOf(it, picture), text, el('span', 'broker-price', why === 'damned' ? '-' : `${price} gold`), btn);
      list.append(row);
    }
  }
  render();
  host.append(shell);
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); exit(); }
  };
  if (!deps.embedded) globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = deps.embedded ? () => {} : closeOnOutsideTap(shell, '.broker-win', exit);
  return {
    repaint: () => render(),
    unmount() {
      if (!alive) return;
      alive = false;
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      offOutside();
      shell.remove();
    },
  };
}
