import { isTextEntryTarget } from './input.js';
import { titleBadge, glyphBadges, glyphSvgNode, paintTitle } from './playerBadge.js';
import { profileIconNode } from './profileIcons.js';
import { readIcon } from '../net/wire.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { EQUIP_SLOTS } from '../characters/paperdoll.js';
import { itemLongName } from '../items/itemInfo.js';
import { raceDisplayName } from '../talk/talkSession.js';
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { duelRecordText } from '../net/duelRecord.js';
import { renownText } from '../net/renown.js';
import { guildTagText } from '../net/guildLaw.js';
import { localizedStrings, t } from './textManager.js';
import { houseLine } from '../net/houseLaw.js';

export const PROFILE_STYLE_ID = 'dagger-profile-style';
// BUNNYFALL RP suite: the Story tab's body, given by src/rp/rpProfileHost.js - (peerId, doc) => a node, or null for no tab.
let storyTabOf = null;
export const setProfileStoryTab = (fn) => { storyTabOf = typeof fn === 'function' ? fn : null; };
// RP7: the portrait at the head of the window, given by the online world - (peerId, doc) => a node, or null for none.
let portraitOf = null;
export const setProfilePortrait = (fn) => { portraitOf = typeof fn === 'function' ? fn : null; };

const CARD_WORDS = localizedStrings({
  STR: 'STR', INT: 'INT', WIL: 'WIL', AGI: 'AGI', END: 'END', PER: 'PER', SPD: 'SPD', LUC: 'LUC',
  strength: 'Strength', intelligence: 'Intelligence', willpower: 'Willpower', agility: 'Agility', endurance: 'Endurance',
  personality: 'Personality', speed: 'Speed', luck: 'Luck', health: 'Health', fatigue: 'Fatigue', magicka: 'Magicka',
});
const cardWords = (keys) => Object.freeze(keys.reduce((a, k, i) => Object.defineProperty(a, i, { enumerable: true, get: () => CARD_WORDS[k] }), []));
export const ATTR_SHORT = cardWords(['STR', 'INT', 'WIL', 'AGI', 'END', 'PER', 'SPD', 'LUC']);
export const ATTR_LABELS = cardWords(['strength', 'intelligence', 'willpower', 'agility', 'endurance', 'personality', 'speed', 'luck']);
export const VITAL_LABELS = cardWords(['health', 'fatigue', 'magicka']);

export const GEAR_ROWS = Object.freeze([
  [EQUIP_SLOTS.Head, 'Head'],
  [EQUIP_SLOTS.Cloak1, 'Cloak'], [EQUIP_SLOTS.Cloak2, 'Cloak'],
  [EQUIP_SLOTS.RightArm, 'Right arm'], [EQUIP_SLOTS.LeftArm, 'Left arm'],
  [EQUIP_SLOTS.ChestArmor, 'Chest'], [EQUIP_SLOTS.ChestClothes, 'Clothes'],
  [EQUIP_SLOTS.Gloves, 'Hands'],
  [EQUIP_SLOTS.LegsArmor, 'Legs'], [EQUIP_SLOTS.LegsClothes, 'Legs'],
  [EQUIP_SLOTS.Feet, 'Feet'],
  [EQUIP_SLOTS.RightHand, 'Right hand'], [EQUIP_SLOTS.LeftHand, 'Left hand'],
  [EQUIP_SLOTS.Amulet0, 'Amulet'], [EQUIP_SLOTS.Amulet1, 'Amulet'],
  [EQUIP_SLOTS.Bracelet0, 'Bracelet'], [EQUIP_SLOTS.Bracelet1, 'Bracelet'],
  [EQUIP_SLOTS.Bracer0, 'Bracer'], [EQUIP_SLOTS.Bracer1, 'Bracer'],
  [EQUIP_SLOTS.Ring0, 'Ring'], [EQUIP_SLOTS.Ring1, 'Ring'],
  [EQUIP_SLOTS.Mark0, 'Mark'], [EQUIP_SLOTS.Mark1, 'Mark'],
  [EQUIP_SLOTS.Crystal0, 'Crystal'], [EQUIP_SLOTS.Crystal1, 'Crystal'],
]);

export const GEAR_PARTS = Object.freeze([['hand', 'In hand'], ['armour', 'Armor'], ['clothing', 'Clothing'], ['jewellery', 'Jewelry']]);
const HAND_SLOTS = new Set([EQUIP_SLOTS.RightHand, EQUIP_SLOTS.LeftHand]);
export const gearPartOf = (slot, it) => (HAND_SLOTS.has(slot) || it?.group === 'Weapons' ? 'hand'
  : it?.group === 'Armor' ? 'armour' : it?.group === 'Jewellery' ? 'jewellery' : 'clothing');

export function gearRows(look) {
  const bySlot = new Map();
  for (const it of Array.isArray(look?.items) ? look.items : []) {
    if (it && Number.isInteger(it.equipSlot) && !bySlot.has(it.equipSlot)) bySlot.set(it.equipSlot, it);
  }
  const rows = [];
  for (const [slot, label] of GEAR_ROWS) {
    const it = bySlot.get(slot);
    if (it) rows.push({ slot: label, name: itemLongName(it), part: gearPartOf(slot, it) });
  }
  return rows;
}

export function gearGroups(rows) {
  const parts = new Map(GEAR_PARTS.map(([key, head]) => [key, { head, rows: [] }]));
  for (const r of Array.isArray(rows) ? rows : []) {
    const part = parts.get(r?.part) ?? parts.get('clothing');
    const last = part.rows[part.rows.length - 1];
    if (last && last.one === r.slot) { last.names.push(r.name); last.slot = `${r.slot}s`; continue; }
    part.rows.push({ one: r.slot, slot: r.slot, names: [r.name] });
  }
  return [...parts.values()].filter((p) => p.rows.length).map((p) => ({ head: p.head, rows: p.rows.map(({ slot, names }) => ({ slot, names })) }));
}

export const PROFILE_STATES = Object.freeze(['asking', 'answered', 'silent', 'unsupported']);
export function profileNote(state, who = t('profile.window.they', 'They')) {
  if (state === 'asking') return `Asking ${who} for their card...`;
  if (state === 'silent') return `${who} did not answer. This is what they are wearing.`;
  if (state === 'unsupported') return `Their card is not available yet. This is what ${who} is wearing.`;
  return null;
}

export const DUEL_RECORD_ASKING = 'Duels: asking...';
export function profileDuelLine(record) {
  if (record === 'asking') return DUEL_RECORD_ASKING;
  const t = duelRecordText(record);
  return t ? `Duels: ${t}` : null;
}
export function profileGateLine(record) {
  const n = record && typeof record === 'object' ? record.gates?.closed : null;
  return Number.isSafeInteger(n) && n > 0 ? `Breaches closed: ${n}` : null;
}
export function profileRaidLine(record) {
  const n = record && typeof record === 'object' ? record.raids?.defended : null;
  return Number.isSafeInteger(n) && n > 0 ? `Towns defended: ${n}` : null;
}
export function profileSerpentLine(record) {
  const n = record && typeof record === 'object' ? record.serpents?.slain : null;
  return Number.isSafeInteger(n) && n > 0 ? `Serpents slain: ${n}` : null;
}
export function profileSdLine(record) {
  const n = record && typeof record === 'object' ? record.sds?.broken : null;
  return Number.isSafeInteger(n) && n > 0 ? `Hours broken: ${n}` : null;
}
export function profileStarLine(record) {
  const n = record && typeof record === 'object' ? record.stars?.held : null;
  return Number.isSafeInteger(n) && n > 0 ? t('starfall.card.profile', 'Stars held: {n}', { n }) : null;
}
export function profileKetchLine(record) {
  const n = record && typeof record === 'object' ? record.ketch?.sailed : null;
  return Number.isSafeInteger(n) && n > 0 ? t('ketch.card.profile', 'Voyages sailed: {n}', { n }) : null;
}
export const profileRecordLines = (record) => ({ gates: profileGateLine(record), raids: profileRaidLine(record), serpents: profileSerpentLine(record), hours: profileSdLine(record), stars: profileStarLine(record), voyages: profileKetchLine(record) });
export function profileRenown(v, lv) {
  const text = renownText(lv);
  if (!v || !text || v.level === text) return v;
  return { ...v, level: text, levelTitle: `Renown ${lv}` };
}
export function profileView({ name = null, peer = null, look = null, card = null, state = 'asking', duel = null, record = null, wed = null } = {}) {
  const who = (typeof name === 'string' && name) ? name : t('profile.window.someone', 'Someone');
  const worn = card?.look ?? look ?? null;
  const race = typeof worn?.race === 'string' ? raceDisplayName(worn.race) : null;
  const klass = typeof worn?.class === 'string' ? worn.class : null;
  const lv = Number.isSafeInteger(peer?.lv) ? peer.lv : null;
  return {
    name: who,
    level: renownText(lv),
    levelTitle: renownText(lv) ? `Renown ${lv}` : null,
    guild: guildTagText(peer?.gt),
    house: houseLine(peer?.house),
    title: titleBadge(peer),
    icon: readIcon(peer),
    glyphs: glyphBadges(peer),
    line: [card ? `Level ${card.level}` : null, race, klass].filter(Boolean).join(' '),
    attrs: card ? STAT_KEYS_ORDER.map((key, i) => ({ key, short: ATTR_SHORT[i], label: ATTR_LABELS[i], value: card.attrs[i] })) : [],
    vitals: card ? VITAL_LABELS.map((label, i) => ({ label, value: card.vitals[i] })) : [],
    gear: gearRows(worn),
    note: profileNote(PROFILE_STATES.includes(state) ? state : 'silent', who),
    state,
    duel: duel && typeof duel.label === 'string' ? { label: duel.label, enabled: !!duel.enabled, why: duel.enabled ? null : (duel.why ?? null) } : null,
    wed: wed && typeof wed.label === 'string' ? { label: wed.label, enabled: !!wed.enabled, why: wed.enabled ? null : (wed.why ?? null) } : null,
    duels: profileDuelLine(record),
    gates: profileGateLine(record),
    raids: profileRaidLine(record),
    serpents: profileSerpentLine(record),
    hours: profileSdLine(record),
    stars: profileStarLine(record),
    voyages: profileKetchLine(record),
  };
}

export const PROFILE_CSS = `
${PIXELIFY_FIVE_FACE}
.dfprofile { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 7; display: none;
  width: min(560px, calc(100vw - 28px)); pointer-events: none; ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfprofile[data-state="open"] { display: block; }
.dfprofile-card { pointer-events: auto; background: rgba(14, 16, 19, .94); border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px;
  backdrop-filter: blur(4px); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box;
  max-height: calc(100vh - 28px); overflow-y: auto; container-type: inline-size; }
.dfprofile-card:focus { outline: none; }
.dfprofile-head { text-align: center; padding-bottom: 8px; border-bottom: 1px solid var(--iron, var(--ui-line)); }
.dfprofile-icon { display: block; margin: 0 auto 6px; width: 56px; height: 56px; }   /* WITCH1 */
.dfprofile-title { font-size: var(--ui-fs-xs, 12px); letter-spacing: .08em; text-transform: uppercase; line-height: 1.4;
  width: fit-content; max-width: 100%; margin-inline: auto; }   /* SHADOW-FANG (AUDIT A1): the word's own width - a gradient title's stops span the word, not the card */
/* PROFILE-UI: where the Renown, the name and the tag will not stand on one line, the line breaks BETWEEN them - the tag
   under the name, never the name in two */
.dfprofile-name { display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 2px 6px; font-size: var(--ui-fs-lg, 19px); line-height: 1.3; overflow-wrap: anywhere; }
.dfprofile-glyph { width: 16px; height: 16px; flex: none; }
/* PROFILE-UI: the glyphs' own row under the name - centred, wrapping, never beside the name to squeeze it */
.dfprofile-glyphs { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 6px; margin: 6px auto 0; max-width: 100%; }
/* PROFILE-UI: the record's plaques - one row that wraps, each its own words */
.dfprofile-facts { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 8px; }
.dfprofile-fact { font-size: var(--ui-fs-xs, 12px); line-height: 1.35; padding: 3px 8px; color: var(--bone, var(--ui-text));
  background: rgba(255, 255, 255, .03); border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; }
.dfprofile-renown { flex: none; font-size: 13px; line-height: 1.3; padding: 1px 5px; border-radius: 2px; min-width: 1.4em;
  text-align: center; font-variant-numeric: lining-nums tabular-nums; color: #f2c46b;
  background: rgba(242, 196, 107, .1); border: 1px solid rgba(242, 196, 107, .8); }
.dfprofile-renown:empty { display: none; }
/* LEGACY7: the house under the name - the name layer's own parchment */
.dfprofile-house { font-size: var(--ui-fs-xs, 12px); letter-spacing: .03em; color: #d8c79a; font-style: italic; margin-top: 2px; }
/* GUILD1c: the guild's tag right of the name, before the glyphs - the name layer's own steel */
.dfprofile-guild { flex: none; font-size: 13px; letter-spacing: .04em; color: #a9c4dd; }
.dfprofile-line { font-size: 13px; color: var(--dim, var(--ui-text-dim)); line-height: 1.4; }
.dfprofile-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 14px; }
.dfprofile-h { font-size: 11px; color: var(--dim, var(--ui-text-dim)); letter-spacing: .08em; text-transform: uppercase; margin-bottom: 4px; }
.dfprofile-attrs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 12px; }
.dfprofile-stat, .dfprofile-vital { display: flex; justify-content: space-between; gap: 6px; font-size: var(--ui-fs-sm, 14px); line-height: 1.5; }
.dfprofile-k { color: var(--dim, var(--ui-text-dim)); }
.dfprofile-v { color: var(--bone, var(--ui-text)); }
.dfprofile-vitals { margin-top: 8px; }
.dfprofile-row { display: flex; gap: 8px; font-size: 13px; line-height: 1.5; }
/* PROFILE-UI: what they wear in its parts - a part's name over its rows; a pair's names one under the other */
.dfprofile-sub { font-size: 11px; letter-spacing: .06em; color: var(--brass, var(--ui-accent)); margin: 8px 0 2px; }
.dfprofile-h + .dfprofile-sub { margin-top: 0; }
.dfprofile-items { display: flex; flex-direction: column; min-width: 0; }
.dfprofile-slot { flex: none; width: 6.5em; color: var(--dim, var(--ui-text-dim)); }
.dfprofile-item { min-width: 0; overflow-wrap: anywhere; }
.dfprofile-none { font-size: 13px; color: var(--dim, var(--ui-text-dim)); }
.dfprofile-note { font-size: var(--ui-fs-xs, 12px); font-style: italic; color: #c8c2b4; text-align: center; }
.dfprofile-close { align-self: center; min-width: 120px; min-height: 44px; background: var(--iron, var(--ui-line)); color: var(--bone, var(--ui-text));
  border: 0; border-radius: 3px; font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 6px 12px; cursor: pointer; text-align: center; }
.dfprofile-close:hover { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); }
.dfprofile-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.dfprofile-duel { min-width: 120px; min-height: 44px; background: #3a2226; color: var(--bone, var(--ui-text)); border: 1px solid #7a3b3b;
  border-radius: 3px; font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 6px 12px; cursor: pointer; text-align: center; }
.dfprofile-duel:hover:not([disabled]) { background: #b8483f; color: var(--ink, #0e1013); }
.dfprofile-duel[disabled] { opacity: .55; cursor: default; }
.dfprofile-wed { min-width: 120px; min-height: 44px; background: #2e2a1e; color: var(--bone, var(--ui-text)); border: 1px solid #8a7440;
  border-radius: 3px; font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 6px 12px; cursor: pointer; text-align: center; }
.dfprofile-wed:hover:not([disabled]) { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); }
.dfprofile-wed[disabled] { opacity: .55; cursor: default; }
.dfprofile-why { font-size: var(--ui-fs-xs, 12px); color: var(--dim, var(--ui-text-dim)); text-align: center; }
.dfprofile-portrait { display: block; margin: 0 auto 6px; max-height: 160px; max-width: 120px; image-rendering: pixelated; }
.dfprofile-tabs { display: flex; justify-content: center; gap: 4px; }
.dfprofile-tab { background: none; border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; color: var(--dim, var(--ui-text-dim)); font: inherit; font-size: var(--ui-fs-xs, 12px);
  letter-spacing: .08em; text-transform: uppercase; padding: 5px 14px; cursor: pointer; min-height: 32px; }
.dfprofile-tab:hover { color: var(--bone, var(--ui-text)); }
.dfprofile-tab.on { color: var(--bone, var(--ui-text)); background: color-mix(in srgb, var(--ui-accent) 18%, transparent); border-color: var(--brass, var(--ui-accent)); }
/* a phone's width: the sheet above what they wear, not beside it - and the name a size down, so the widest a name can
   be (NAME_MAX of the face's widest letter) stands on one line with its glyphs; breaking inside it is the last resort */
@container (max-width: 400px) { .dfprofile-body { grid-template-columns: minmax(0, 1fr); } .dfprofile-name { font-size: var(--ui-fs-md, 16px); } }
`;

export function injectProfileStyle(doc = document) {
  if (!doc?.getElementById || doc.getElementById(PROFILE_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = PROFILE_STYLE_ID;
  s.textContent = PROFILE_CSS;
  (doc.head ?? doc.body)?.append(s);
}

export function createProfileWindow({ canOpen = () => true, onOpen = null, onClose = null, above = () => false, onDuel = null, onWed = null, doc = document, win = globalThis } = {}) {
  injectProfileStyle(doc);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', 'dfprofile');
  root.dataset.state = 'closed';
  const card = el('div', 'dfprofile-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'dfprofile-name-node');
  card.setAttribute('tabindex', '-1');
  root.append(card);
  doc.body?.append(root);

  let alive = true;
  let open = false;
  let shownPeer = null;
  let tab = 'story', lastView = null;   // RP7: the story leads when there is one

  const paint = (v, peerId = shownPeer) => {
    lastView = v;
    card.replaceChildren();
    const head = el('div', 'dfprofile-head');
    const portrait = portraitOf ? portraitOf(peerId, doc) : null;
    if (portrait) head.append(portrait);
    const icon = v.icon ? profileIconNode(doc, v.icon, 'dfprofile-icon', 56) : null;
    if (icon) head.append(icon);
    if (v.title) head.append(paintTitle(el('div', 'dfprofile-title', v.title.text), v.title));
    const nm = el('div', 'dfprofile-name');
    nm.id = 'dfprofile-name-node';
    if (v.level) { const lv = el('span', 'dfprofile-renown', v.level); if (v.levelTitle) lv.title = v.levelTitle; nm.append(lv); }
    nm.append(el('span', 'dfprofile-nametext', v.name));
    if (v.guild) nm.append(el('span', 'dfprofile-guild', v.guild));
    head.append(nm);
    if (v.glyphs.length) {
      const glyphs = el('div', 'dfprofile-glyphs');
      for (const g of v.glyphs) { const svg = glyphSvgNode(doc, g, 'dfprofile-glyph'); if (!svg) break; glyphs.append(svg); }
      head.append(glyphs);
    }
    if (v.house) head.append(el('div', 'dfprofile-house', v.house));
    if (v.line) head.append(el('div', 'dfprofile-line', v.line));
    const facts = [['dfprofile-duels', v.duels], ['dfprofile-gates', v.gates], ['dfprofile-raids', v.raids], ['dfprofile-serpents', v.serpents], ['dfprofile-hours', v.hours], ['dfprofile-stars', v.stars], ['dfprofile-voyages', v.voyages]].filter(([, t]) => t);
    if (facts.length) {
      const record = el('div', 'dfprofile-facts');
      for (const [cls, t] of facts) record.append(el('div', `dfprofile-fact ${cls}`, t));
      head.append(record);
    }
    card.append(head);
    // The Story tab (RP suite): a view marked storyOnly shows the story alone, under the same head.
    const story = storyTabOf ? storyTabOf(peerId, doc) : null;
    const showCard = !(story && (v.storyOnly || tab === 'story'));
    if (story && !v.storyOnly) {
      const tabs = el('div', 'dfprofile-tabs');
      for (const [id, label] of [['story', t('profile.window.tabStory', 'Story')], ['card', t('profile.window.tabCard', 'Card')]]) {
        const b = el('button', `dfprofile-tab${(id === 'story') === !showCard ? ' on' : ''}`, label);
        b.type = 'button';
        b.addEventListener('click', () => { tab = id; paint(v, peerId); });
        tabs.append(b);
      }
      card.append(tabs);
    }
    if (showCard && v.note) card.append(el('div', 'dfprofile-note', v.note));
    const body = el('div', 'dfprofile-body');
    const sheet = el('div', 'dfprofile-sheet');
    sheet.append(el('div', 'dfprofile-h', t('profile.window.attributes', 'Attributes')));
    if (v.attrs.length) {
      const grid = el('div', 'dfprofile-attrs');
      for (const a of v.attrs) {
        const r = el('div', 'dfprofile-stat');
        r.title = a.label;
        r.append(el('span', 'dfprofile-k', a.short), el('span', 'dfprofile-v', String(a.value)));
        grid.append(r);
      }
      sheet.append(grid);
      const vit = el('div', 'dfprofile-vitals');
      for (const x of v.vitals) { const r = el('div', 'dfprofile-vital'); r.append(el('span', 'dfprofile-k', x.label), el('span', 'dfprofile-v', String(x.value))); vit.append(r); }
      sheet.append(vit);
    } else sheet.append(el('div', 'dfprofile-none', v.state === 'asking' ? '...' : t('profile.window.notShown', 'Not shown.')));
    const gear = el('div', 'dfprofile-gear');
    gear.append(el('div', 'dfprofile-h', t('profile.window.worn', 'Worn')));
    if (v.gear.length) {
      for (const part of gearGroups(v.gear)) {
        gear.append(el('div', 'dfprofile-sub', part.head));
        for (const g of part.rows) {
          const r = el('div', 'dfprofile-row');
          const names = el('span', 'dfprofile-items');
          for (const n of g.names) names.append(el('span', 'dfprofile-item', n));
          r.append(el('span', 'dfprofile-slot', g.slot), names);
          gear.append(r);
        }
      }
    } else gear.append(el('div', 'dfprofile-none', t('profile.window.nothingWorn', 'Nothing worn that shows.')));
    body.append(sheet, gear);
    card.append(showCard ? body : story);
    const close = el('button', 'dfprofile-close', t('profile.window.close', 'Close'));
    close.type = 'button';
    close.addEventListener('click', () => { hide(); });
    const duelOn = !!(v.duel && onDuel), wedOn = !!(v.wed && onWed);
    if (duelOn || wedOn) {
      const actions = el('div', 'dfprofile-actions');
      if (duelOn) {
        const duel = el('button', 'dfprofile-duel', v.duel.label);
        duel.type = 'button';
        if (!v.duel.enabled) duel.disabled = true;
        duel.addEventListener('click', () => { if (v.duel.enabled && shownPeer) onDuel(shownPeer); });
        actions.append(duel);
      }
      if (wedOn) {
        const wed = el('button', 'dfprofile-wed', v.wed.label);
        wed.type = 'button';
        if (!v.wed.enabled) wed.disabled = true;
        wed.addEventListener('click', () => { if (v.wed.enabled && shownPeer) onWed(shownPeer); });
        actions.append(wed);
      }
      actions.append(close);
      card.append(actions);
      if (duelOn && v.duel.why) card.append(el('div', 'dfprofile-why', v.duel.why));
      if (wedOn && v.wed.why) card.append(el('div', 'dfprofile-why', v.wed.why));
    } else card.append(close);
  };

  const hide = () => {
    if (!alive || !open) return false;
    open = false;
    shownPeer = null;
    root.dataset.state = 'closed';
    // The host takes the pointer back here, inside the gesture that closed the card.
    onClose?.();
    return true;
  };

  const show = (peerId, view, { tab: at = null } = {}) => {
    if (!alive || !peerId || !view || !canOpen()) return false;
    if (at === 'card' || at === 'story') tab = at; else if (peerId !== shownPeer) tab = 'story';
    paint(view, peerId);
    shownPeer = peerId;
    const was = open;
    open = true;
    root.dataset.state = 'open';
    card.focus?.();
    // The pointer is freed on the first open only, so a second peer's card asks for nothing twice.
    if (!was) onOpen?.();
    return true;
  };

  const update = (peerId, view) => {
    if (!alive || !open || !peerId || peerId !== shownPeer || !view) return false;
    paint(view);
    return true;
  };

  const onKey = (e) => {
    if (!open) return;
    if (isTextEntryTarget(e.target)) return;
    if (e.code !== 'Escape') return;
    // A surface over the card owns Escape, so the key is neither prevented nor stopped.
    if (above()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hide();
  };
  win.addEventListener('keydown', onKey, true);
  // Presses stop at the card so they never swing or look; releases are not in the list and are never stopped.
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) card.addEventListener(t, swallow);

  return {
    root,
    show, update, hide,
    repaint: () => { if (alive && open && lastView) paint(lastView, shownPeer); },
    isOpen: () => open,
    peerId: () => shownPeer,
    render({ covered = false } = {}) {
      if (!alive) return;
      if (covered && open) hide();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      open = false;
      win.removeEventListener('keydown', onKey, true);
      root.remove?.();
    },
  };
}
