// @ts-check
import { revenantsFor, revenantOn, revenantHeld, revenantPortrait, revenantRankNumeral, REVENANT_MAX, REVENANT_MAX_RANK, REVENANT_MIN_RENOWN, takenName } from '../revenants/revenant.js';
import { ownMinutes } from '../world/worldTick.js';
import { requestFittedIcon, fittedImg } from './textureCanvas.js';
import { PERSONALITIES } from '../revenants/revenantPersonality.js';
import { WEAK_NAMES, WEAK_HINTS, weaknessKind, willMatters, LAST_STAND_RANK, lastStandHealth, signatureStamp, bandMembers, bandName, WRATH_MAX, loyaltyLabel } from '../revenants/revenantFeud.js';
import { tacticsSwitchOn } from '../ai/tactics.js';
import { artWords } from '../revenants/revenantArts.js';
import { ambitionOf, ambitionWords, woundWords, craftWords, revenantCraft, CRAFT, DREAD, sanitizeWounds, trailWarm, trailHours, daysToHeal, healWords } from '../revenants/revenantUnquiet.js';
import { t } from './textManager.js';

export const REVENANT_PAGE_SECTIONS = Object.freeze([['revenants', 'Revenants']]);
export const REVENANT_PAGE_STYLE_ID = 'revenant-page-css';
const FACE_BOX = 56;
let _icon = (p, onReady) => requestFittedIcon(p.archive, p.record, { box: FACE_BOX, dpr: Number(globalThis.devicePixelRatio) || 1, cap: 8, onReady });
export function _setRevenantPageIconForTests(fn) { _icon = fn ?? ((p, onReady) => requestFittedIcon(p.archive, p.record, { box: FACE_BOX, dpr: Number(globalThis.devicePixelRatio) || 1, cap: 8, onReady })); }

export const revenantPageShown = (player = null) => revenantOn() || revenantsFor(player).length > 0;

export const REVENANT_PAGE_CSS = `
.px-sys .rvn-list { display: flex; flex-direction: column; gap: 8px; margin: 6px 0 10px; }
.px-sys .rvn-row { display: grid; grid-template-columns: ${FACE_BOX + 8}px 1fr; gap: 10px; padding: 7px 10px 8px 7px;
  border-width: 2px; border-style: solid; box-sizing: border-box; text-align: left; }
.px-sys .rvn-face { position: relative; box-sizing: border-box; width: ${FACE_BOX + 8}px; height: ${FACE_BOX + 8}px; border-width: 2px;
  border-style: solid; display: flex; align-items: flex-end; justify-content: center; overflow: hidden; }
.px-sys .rvn-face img.fit { image-rendering: pixelated; }
.px-sys .rvn-face .rvn-glyph { margin: auto; font-size: var(--ui-fs-xl, 24px); color: #8b8578; }
.px-sys .rvn-rank { position: absolute; right: 2px; bottom: 2px; z-index: 1; min-width: 18px; padding: 0 3px; box-sizing: border-box;
  border-width: 1px; border-style: solid; font-size: 10px; line-height: 1.3; text-align: center; color: var(--ui-accent-hi); }
.px-sys .rvn-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.px-sys .rvn-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.px-sys .rvn-name { font-size: 15px; color: var(--ui-accent-hi); overflow-wrap: anywhere; }
.px-sys .rvn-when { flex: none; font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #d0604f; }
.px-sys .rvn-when.is-waiting { color: #b8b0a0; }
.px-sys .rvn-when.is-out { color: #e0a54a; }
.px-sys .rvn-sub { font-size: 11px; color: #8b8578; }
.px-sys .rvn-mood { display: inline-block; margin-right: 6px; padding: 0 5px; border-width: 1px; border-style: solid; font-size: 9px; line-height: 1.5; letter-spacing: 0.12em; text-transform: uppercase; color: #e9c46a; vertical-align: 1px; }
.px-sys .rvn-blurb { font-size: 11px; font-style: italic; color: #b8b0a0; }
.px-sys .rvn-deeds { font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); }
.px-sys .rvn-come { font-size: var(--ui-fs-xs, 12px); color: #b8b0a0; }
.px-sys .rvn-scars { font-size: 11px; color: #c9a27a; }
.px-sys .rvn-learned { font-size: 11px; color: #e0a54a; display: flex; flex-wrap: wrap; gap: 4px; align-items: baseline; }
.px-sys .rvn-chip { padding: 0 5px; border: 1px solid #8a6a3a; font-size: 10px; letter-spacing: 0.06em; color: #f0c27a; cursor: help; }
.px-sys .rvn-effects { font-size: 11px; color: #b8b0a0; }
.px-sys .rvn-pips { display: inline-flex; gap: 3px; margin-top: 2px; }
.px-sys .rvn-pip { width: 8px; height: 8px; border: 1px solid #8c3a32; background: transparent; }
.px-sys .rvn-pip.is-on { background: #c0503a; }
.px-sys .rvn-weak { font-size: 11px; color: #9fc2d8; }
.px-sys .rvn-will { font-size: 11px; font-style: italic; color: #d0604f; }
.px-sys .rvn-history { margin: 3px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 10px; color: #8b8578; }
.px-sys .rvn-history li::before { content: '\\25C6 '; color: var(--ui-accent); }
.px-sys .rvn-row.is-fallen .rvn-face img { filter: grayscale(1) brightness(0.6); }
.px-sys .rvn-row.is-fallen .rvn-face::before { content: ''; position: absolute; left: -10%; right: -10%; top: 50%; z-index: 1;
  border-top: 3px solid #8c3a32; transform: rotate(-38deg); }
.px-sys .rvn-row.is-fallen .rvn-name { color: #b8b0a0; text-decoration: line-through; text-decoration-color: #8c3a32; }
:root[data-plus-theme="stone"] .px-sys .rvn-sub, :root[data-plus-theme="stone"] .px-sys .rvn-history { color: #e2d9c4; }
:root[data-plus-theme="stone"] .px-sys .rvn-come, :root[data-plus-theme="stone"] .px-sys .rvn-scars, :root[data-plus-theme="stone"] .px-sys .rvn-learned { color: #efe8d8; }
`;

function ensureStyle(doc) {
  if (!doc?.getElementById || doc.getElementById(REVENANT_PAGE_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = REVENANT_PAGE_STYLE_ID;
  st.textContent = REVENANT_PAGE_CSS;
  (doc.head ?? doc.body)?.append(st);
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function agoWords(minute, now) {
  const days = Math.floor(Math.max(0, now - minute) / 1440);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}
export function comeWords(r, now, held = revenantHeld()) {
  if (r.dread && !held) return { tag: t('rvn.unq.page.dreadTag', 'The Dread'), cls: 'is-out', line: t('rvn.unq.page.dreadCome', 'It waits for you in {lair} and will not come to you again. Go to it.', { lair: r.lair?.name ?? '' }) };
  if (r.out) return { tag: 'Abroad', cls: 'is-out', line: t('rvn.unq.page.abroadLine', 'Out in the world, looking for you.') };
  if (held) return { tag: 'Held', cls: 'is-waiting', line: `It will not come for you before Renown ${REVENANT_MIN_RENOWN}.` };
  if (trailWarm(r, now)) return { tag: t('rvn.unq.page.woundedTag', 'Weakened'), cls: '', line: t('rvn.unq.page.woundedCome', 'Recovering in {lair}, fully healed in {hours, plural, one {# hour} other {# hours}}. Find it there.', { lair: r.lair?.name ?? '', hours: trailHours(r, now) }) };
  const left = r.dueAt - now;
  if (left <= 0) return { tag: 'Hunting', cls: '', line: t('rvn.unq.page.huntingLine', 'Hunting you. It may appear on any road.') };
  const days = Math.round(left / 1440);
  return { tag: 'Biding', cls: 'is-waiting', line: days >= 1 ? `It will come for you in about ${plural(days, 'day')}.` : t('rvn.unq.page.comeToday', 'It will come for you within the day.') };
}
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
export function deedWords(r) {
  const parts = [];
  if (r.kills) parts.push(`killed you ${times(r.kills)}`);
  if (r.escapes) parts.push(`escaped you ${times(r.escapes)}`);
  if (r.returns) parts.push(`came back ${times(r.returns)}`);
  const s = parts.join(', ');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) + '.' : '';
}
const DEED_WORDS = Object.freeze({
  slew: 'killed you', fled: 'escaped', returned: 'came back', fell: 'fell', yielded: 'yielded', executed: 'executed', spared: 'spared', released: 'released',
  felled: 'felled your companion', routed: 'routed you', festered: 'grew bolder', deserted: 'deserted you', betrayed: 'betrayed you', laststand: 'made its last stand',
  ascended: 'became the Dread',
});
export const historyWords = (d) => (d?.deed === 'felled' && typeof d.ally === 'string' && d.ally ? `felled ${d.ally}` : d?.deed === 'fled' && d.unbroken === true ? t('rvn.unq.page.escapedUnbroken', 'escaped unbroken') : DEED_WORDS[d?.deed] ?? String(d?.deed ?? ''));
const SCAR_WORDS = Object.freeze({
  blade: 'blades', blunt: 'blunt weapons', axe: 'axes', h2h: 'fists', arrow: 'arrows', fire: 'fire', frost: 'frost', shock: 'shock',
  poison: 'poison', magic: 'magic', other: 'strange blows', silver: 'silver', mixed: 'many ways', staggered: 'staggered', dodged: 'outmanoeuvred',
  back: 'struck from behind', night: 'fought by night',
});
export const ADAPT_NAMES = Object.freeze({
  mailed: 'Mailed', braced: 'Braced', hewnHard: 'Hewn-hard', unflinching: 'Unflinching', arrowWise: 'Arrow-wise',
  fireproof: 'Fireproof', rimebound: 'Rimebound', grounded: 'Grounded', venomBlooded: 'Venom-blooded', spellScarred: 'Spell-scarred',
  silverScarred: 'Silver-scarred', steadfast: 'Steadfast', patient: 'Patient', watchful: 'Watchful', relentless: 'Relentless', nightStalker: 'Night-stalker',
});
export const ADAPT_EFFECTS = Object.freeze({
  mailed: 'your blades bite less', braced: 'your blunt blows bite less and it stands firmer', hewnHard: 'your axes bite less',
  unflinching: 'your fists bite less', arrowWise: 'your arrows bite less and it closes fast', fireproof: 'it shrugs off fire',
  rimebound: 'it shrugs off frost', grounded: 'it shrugs off shock', venomBlooded: 'it shrugs off poison', spellScarred: 'it shrugs off magic',
  silverScarred: 'silver no longer doubles on it', steadfast: 'it stands firmer and its blows often can’t be broken',
  patient: 'it tracks you, feints and times its swings', watchful: 'it is never caught unaware', relentless: 'it is faster, and never gives up the hunt',
  nightStalker: 'it comes only by night, and strikes harder in the dark',
});
export function learnedWords(r) {
  const names = (r?.learned ?? []).map((a) => ADAPT_NAMES[a]).filter(Boolean);
  return names.length ? `Learned: ${names.join(', ')}.` : '';
}
export const learnedChips = (r) => (r?.learned ?? []).filter((a) => ADAPT_NAMES[a]).map((a) => ({ id: a, name: ADAPT_NAMES[a], effect: ADAPT_EFFECTS[a] ?? '', title: `${ADAPT_NAMES[a]} - ${ADAPT_EFFECTS[a] ?? ''}` }));
export function tookWords(r) {
  const names = (r?.took ?? []).map((it) => takenName(it)).filter(Boolean);
  if (!names.length) return '';
  return `Took: your ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}. Take ${names.length > 1 ? 'them' : 'it'} back from it.`;
}
export function festerPips(r) {
  const w = Math.max(0, Math.min(WRATH_MAX, r?.wrath | 0));
  return { filled: w, of: WRATH_MAX, words: w ? `Festering: ${w} of ${WRATH_MAX}. It grows stronger the longer you leave it.` : '' };
}
export const swornLoyaltyWords = (r) => (Number.isFinite(r?.companion?.loyalty) ? `Loyalty: ${r.companion.loyalty} - ${loyaltyLabel(r.companion.loyalty)}.` : '');
export function weaknessWords(r) {
  const k = r?.weakKnown | 0;
  if (k >= 2 && WEAK_NAMES[r.weak]) return `Weakness: ${WEAK_NAMES[r.weak]}.`;
  if (k === 1) return `Weakness: ${WEAK_HINTS[weaknessKind(r.weak)] ?? t('rvn.unq.page.somethingWeak', 'Something')}.`;
  return t('rvn.unq.page.weakUnknown', 'Weakness: unknown.');
}
export const willWords = (r) => (willMatters(r?.rank) ? t('rvn.unq.page.willMustBreak', 'Its will must be broken. Strike its weakness, stagger it, or evade its blow at the last moment.') : '');
export const lastStandWords = (r) => ((r?.rank | 0) >= LAST_STAND_RANK ? `Last stand: once a fight it rises again, at ${Math.round(lastStandHealth(r.rank) * 100)}% of its health.` : '');
const SIG_SHAPES = Object.freeze({
  slam: 'an overhead slam', sweep: 'a sweeping arc', lunge: 'a lunge', charge: 'a charge', leap: 'a leap', ring: 'a ring about it',
});
const PYRE_WORDS = Object.freeze(['fire', 'frost', 'poison', 'shock', 'magic']);
export function signatureWords(r, enhanced = tacticsSwitchOn()) {
  const sig = signatureStamp(r);
  if (!sig?.name) return '';
  const what = sig.kind === 'pyre' ? `a blast of ${PYRE_WORDS[sig.element] ?? 'magic'} at your feet` : SIG_SHAPES[sig.kind];
  return `Signature: ${sig.name}${what ? ` - ${what}` : ''}${sig.iron ? ', unstoppable' : ''}${enhanced ? '' : ' (with Enhanced AI)'}.`;
}
const COUNT_WORDS = Object.freeze(['', 'a', 'two', 'three']);
export function pluralKind(name, n) {
  if (n === 1) return `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name}`;
  const many = /fish$/i.test(name) ? name : /f$/i.test(name) ? `${name.slice(0, -1)}ves` : /[^aeiou]y$/i.test(name) ? `${name.slice(0, -1)}ies` : /(s|sh|ch|x)$/i.test(name) ? `${name}es` : `${name}s`;
  return `${COUNT_WORDS[n] ?? n} ${many}`;
}
export function bandWords(r, kindName = (t) => String(t)) {
  const name = bandName(r);
  const members = name ? bandMembers(r, 1) : [];
  if (!members.length) return '';
  const counts = new Map();
  for (const m of members) counts.set(m.mobileType, (counts.get(m.mobileType) ?? 0) + 1);
  const parts = [...counts].map(([t, n]) => pluralKind(kindName(t), n));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `Band: rides with ${list}. ${name}.`;
}
export function lairWords(r, held = revenantHeld()) {
  if (!r?.lair?.name) return t('rvn.unq.page.lairNone', 'Lair: none. It roams.');
  if (held) return r.lairKnown ? `Lair: ${r.lair.name}.` : t('rvn.unq.page.lairUnknown', 'Lair: unknown.');
  return r.lairKnown ? `Lair: ${r.lair.name}, marked on your map.` : t('rvn.unq.page.lairUnknownNear', 'Lair: unknown. Nearby towns may have heard of it.');
}
export function woundLine(r, now = null, held = revenantHeld()) {
  const ws = sanitizeWounds(r?.wounds).map((w) => woundWords(w)).filter(Boolean);
  if (!ws.length) return '';
  const line = t('rvn.unq.page.wounds', 'Wounds you left: {list}.', { list: ws.map((w) => `${w.name} (${w.effect})`).join(', ') });
  const heals = Number.isFinite(now) && !r?.dread && !r?.out && !held;
  const days = heals ? daysToHeal(r?.woundDay, Math.floor(now / 1440), r?.wounds) : 0;
  return days ? `${line} ${healWords(days)}` : line;
}
export function craftLine(r) {
  if (r?.dread) return t('rvn.unq.page.dreadWill', 'At home it has nowhere to run: it never flees, and kneels at the end.');
  const c = craftWords(revenantCraft(r?.mobileType, r?.rank));
  return c ? t('rvn.unq.page.craft', 'Its flight: {name} ({effect}).', { name: c.name, effect: c.effect })
    : t('rvn.unq.page.craftYoung', 'Its flight: it runs. At rank {rank}, it gains its own way to escape.', { rank: revenantRankNumeral(CRAFT.RANK) });
}
export function ambitionLine(r) {
  if (r?.dread) return '';
  const a = ambitionWords(ambitionOf(r?.personality));
  return a ? t('rvn.unq.page.ambition', 'Its ambition: {name} ({effect}).', { name: a.name, effect: a.effect }) : '';
}
export const bloodLine = (r) => ((r?.blood | 0) >= 1 && (r?.rank | 0) < REVENANT_MAX_RANK ? t('rvn.unq.page.blood', 'If it kills you once more, or fells one more companion, it grows bolder.') : '');
export const tearLine = (r) => ((r?.tears | 0) >= 1 && (r?.rank | 0) < REVENANT_MAX_RANK ? t('rvn.unq.page.tears', 'If you land the killing blow once more before its will is broken, it grows bolder.') : '');
export const dreadStandLine = (r) => (r?.dread ? t('rvn.unq.page.dreadStand', 'Last stands: twice in a fight it rises again, at {first}% and at {second}% of its health.', { first: Math.round(lastStandHealth(r.rank) * 100), second: Math.round(DREAD.SECOND_STAND * 100) }) : '');
export function scarWords(r) {
  const seen = new Set();
  const out = [];
  for (const s of [...(r?.scars ?? [])].reverse()) {
    const w = SCAR_WORDS[s?.k];
    if (w && !seen.has(w)) { seen.add(w); out.push(w); }
  }
  return out.length ? `Scarred by ${out.join(', ')}.` : '';
}
const FATE_WORDS = Object.freeze({ executed: 'Executed', released: 'Released' });

function face(el, r) {
  const f = el('div', 'rvn-face');
  f.setAttribute('aria-hidden', 'true');
  const p = revenantPortrait(r);
  const put = (pic) => {
    if (!pic?.src) return false;
    f.querySelector?.('.rvn-glyph')?.remove();
    f.insertBefore(fittedImg(pic), f.firstChild ?? null);
    return true;
  };
  let shown = false;
  if (p) {
    const ask = (onReady) => _icon(p, onReady);
    // The picture can land after the page is gone, so the late paint checks the node is still attached.
    try { shown = put(ask(() => { if (f.isConnected !== false) { try { put(ask(null)); } catch { } } })); } catch { shown = false; }
  }
  if (!shown) f.append(el('span', 'rvn-glyph', '☠'));
  if (r.rank > 0) f.append(el('span', 'rvn-rank', revenantRankNumeral(r.rank)));
  return f;
}

function row(el, r, now, kindName) {
  const fallen = !!r.defeated;
  const item = el('div', `rvn-row${fallen ? ' is-fallen' : ''}`);
  const text = el('div', 'rvn-text');
  const head = el('div', 'rvn-head');
  head.append(el('span', 'rvn-name', r.name));
  const come = fallen || r.sworn ? null : comeWords(r, now);
  if (come) head.append(el('span', `rvn-when ${come.cls}`.trim(), come.tag));
  else if (r.sworn) head.append(el('span', 'rvn-when is-waiting', t('rvn.unq.page.sworn', 'Sworn')));
  const trait = typeof r.trait === 'string' && r.trait ? r.trait.charAt(0).toUpperCase() + r.trait.slice(1) : null;
  const sub = el('span', 'rvn-sub', [`Rank ${revenantRankNumeral(r.rank)}`, kindName(r.mobileType), trait, r.elite ? t('rvn.unq.page.elite', 'Elite') : null].filter(Boolean).join(' · '));
  const P = PERSONALITIES[r.personality];
  if (P) sub.insertBefore(el('span', 'rvn-mood', P.label), sub.firstChild ?? null);
  text.append(head, sub);
  if (P) text.append(el('span', 'rvn-blurb', P.blurb));
  if (r.sworn) {
    const st = r.companion?.state ?? 'with';
    text.append(el('span', 'rvn-come', st === 'with' ? t('rvn.unq.page.swornWith', 'Sworn to you, at your side.') : st === 'resting' ? t('rvn.unq.page.swornResting', 'Sworn to you, recovering from a fall.') : st === 'station' ? t('rvn.unq.page.swornStation', 'Sworn to you, stationed at a farm.') : t('rvn.unq.page.swornAway', 'Sworn to you, away until you call it.')));
    const loy = swornLoyaltyWords(r);
    if (loy) text.append(el('span', 'rvn-will', loy));
    item.append(face(el, r), text);
    return item;
  }
  const deeds = deedWords(r);
  if (deeds) text.append(el('span', 'rvn-deeds', deeds));
  text.append(el('span', 'rvn-come', fallen ? `${FATE_WORDS[r.fate] ?? t('rvn.unq.page.fell', 'Fell')} ${agoWords(r.defeatedAt ?? now, now)}.` : come.line));
  const scars = fallen ? '' : scarWords(r);
  if (scars) text.append(el('span', 'rvn-scars', scars));
  const chips = fallen ? [] : learnedChips(r);
  if (chips.length) {
    const box = el('span', 'rvn-learned');
    box.append(el('span', 'rvn-learned-head', t('rvn.unq.page.learned', 'Learned:')));
    for (const c of chips) { const chip = el('span', 'rvn-chip', c.name); chip.title = c.title; box.append(chip); }
    text.append(box);
    text.append(el('span', 'rvn-effects', chips.map((c) => `${c.name} - ${c.effect}.`).join(' ')));
  }
  if (!fallen) text.append(el('span', 'rvn-weak', weaknessWords(r)));
  const will = fallen || r.dread ? '' : willWords(r);
  if (will) text.append(el('span', 'rvn-will', will));
  const stand = fallen ? '' : r.dread ? dreadStandLine(r) : lastStandWords(r);
  if (stand) text.append(el('span', 'rvn-will', stand));
  for (const line of fallen ? [] : [craftLine(r), woundLine(r, now), ambitionLine(r), bloodLine(r), tearLine(r)]) if (line) text.append(el('span', 'rvn-will', line));
  const sig = fallen ? '' : signatureWords(r);
  if (sig) text.append(el('span', 'rvn-will', sig));
  const art = fallen ? '' : artWords(r);
  if (art) text.append(el('span', 'rvn-will', art));
  const band = fallen ? '' : bandWords(r, kindName);
  if (band) text.append(el('span', 'rvn-will', band));
  if (!fallen) text.append(el('span', 'rvn-will', lairWords(r)));
  const took = fallen ? '' : tookWords(r);
  if (took) text.append(el('span', 'rvn-will', took));
  const fester = fallen ? null : festerPips(r);
  if (fester?.filled) {
    const pips = el('span', 'rvn-pips');
    pips.setAttribute('aria-label', fester.words);
    for (let i = 0; i < fester.of; i++) pips.append(el('span', `rvn-pip${i < fester.filled ? ' is-on' : ''}`, ''));
    text.append(pips, el('span', 'rvn-will', fester.words));
  }
  const hist = (r.history ?? []).slice(-5);
  if (hist.length) {
    const ul = el('ul', 'rvn-history');
    for (const d of hist) ul.append(el('li', '', `${historyWords(d)}, ${agoWords(d.at, now)}`));
    text.append(ul);
  }
  item.append(face(el, r), text);
  return item;
}

export function drawRevenantsPage(detail, rerender, { el, divider, player = null, kindName = (t) => String(t) } = /** @type {any} */ ({})) {
  ensureStyle(typeof document === 'undefined' ? null : document);
  const now = Math.floor(ownMinutes());
  const all = revenantsFor(player);
  const living = all.filter((r) => !r.defeated && !r.sworn).sort((a, b) => b.rank - a.rank || a.dueAt - b.dueAt);
  const sworn = all.filter((r) => r.sworn && !r.defeated).sort((a, b) => b.rank - a.rank);
  const fallen = all.filter((r) => r.defeated).sort((a, b) => (b.defeatedAt ?? 0) - (a.defeatedAt ?? 0));
  // The cap counts the revenants that hunt; the Dread waits at home and is left out.
  detail.append(divider(`Revenants (${living.filter((r) => !r.dread).length} of ${REVENANT_MAX})`));
  if (!living.length) {
    const lead = all.length ? t('rvn.unq.page.noneNow', 'No revenant is hunting you right now.') : t('rvn.unq.page.noneYet', 'No enemy has become a revenant yet.');
    const how = revenantHeld()
      ? t('rvn.unq.page.howHeld', 'Starting at Renown {renown}, an elite or champion marked Unquiet that escapes or kills you will remember you and come back for you.', { renown: REVENANT_MIN_RENOWN })
      : t('rvn.unq.page.how', 'An elite or champion marked Unquiet that escapes you, or kills you, will remember you and come back for you.');
    detail.append(el('p', 'px-note', revenantOn()
      ? `${lead} ${how}`
      : t('rvn.unq.page.needLoot', 'Revenants need Loot rarity, which is off.')));
  } else {
    const list = el('div', 'rvn-list');
    for (const r of living) list.append(row(el, r, now, kindName));
    detail.append(list);
  }
  if (sworn.length) {
    detail.append(divider(t('rvn.unq.page.swornHead', 'Sworn to you')));
    const list = el('div', 'rvn-list');
    for (const r of sworn) list.append(row(el, r, now, kindName));
    detail.append(list);
  }
  if (fallen.length) {
    detail.append(divider('Fallen'));
    const list = el('div', 'rvn-list');
    for (const r of fallen) list.append(row(el, r, now, kindName));
    detail.append(list);
  }
}
