// @ts-check
import { retinue, revenantsWithYou, revenantsAway, callRevenant, callRefusal, sendRevenantAway, leaveRefusal, releaseRevenant, restUntil, REVENANT_RETINUE_MAX } from '../revenants/revenantCompanions.js';
import { companionsWithYou, companionRoster, COMPANION_SLOTS } from '../characters/companionSlots.js';
import { revenantPortrait, revenantRankNumeral } from '../revenants/revenant.js';
import { PERSONALITIES } from '../revenants/revenantPersonality.js';
import { loyaltyLabel } from '../revenants/revenantFeud.js';
import { ownMinutes, sharedClockOn } from '../world/worldTick.js';
import { requestFittedIcon, fittedImg } from './textureCanvas.js';
import { giftablePieces, giveSwornGear, takeSwornGear, sendOnErrand, recallFromErrand, errandRefusal, abroadWords } from '../revenants/revenantCompanions.js';
import { GEAR_SLOTS, GEAR_KEYS, GEAR, metalName, tierWord, armedKind, gearKeyOf, gearRefusal, gearLabel, gearPower, gearTier, gearItems, wornGear, brokenPiece } from '../revenants/revenantGear.js';
import { ERRAND, ERRAND_PLACES, VENTURES, VENTURE_KEYS, errandOdds, oddsWord, oddsKind, errandMinutes, ERRAND_REAL_HOURS_A_DAY } from '../revenants/revenantErrands.js';
import { rvnStarsOf } from '../revenants/revenantStars.js';
import { MINUTES_PER_DAY } from '../world/gameDate.js';
import { t } from './textManager.js';
import { artWords } from '../revenants/revenantArts.js';
import { itemLongName } from '../items/itemInfo.js';
import { itemValueOf } from '../items/itemTemplates.js';
import { rarityOf, RARITIES } from '../items/lootRarity.js';
import { minionRows, setMinionWaiting, releaseMinion } from '../systems/necromancy/necromancy.js';
import { servants as thrallServants, socials as thrallSocials, setDuty as setThrallDuty } from '../systems/vampire/thralls.js';
import { thrallRank, DUTIES as THRALL_DUTIES } from '../systems/vampire/thrallLaw.js';
import { archetypeName } from '../systems/vampire/bloodLaw.js';
import { palFriends, palTreats, palOut, setPalOut } from '../world/critters/pals.js';   // BUNNYFALL: critter friends
import { PAL_LEVEL_MAX, PAL_LEVEL_XP } from '../world/critters/palLaw.js';
import { CRITTER_TEXT } from '../world/critters/critterHost.js';
import { PAL_TEXT } from '../world/critters/palHost.js';
import { critterArtUrl } from '../world/critters/critterArt.js';

export const COMPANION_PAGE_SECTIONS = Object.freeze([(() => { const row = ['companions']; Object.defineProperty(row, 1, { enumerable: true, get: () => t('rvn.roster.rail', 'Companions') }); return Object.freeze(row); })()]);
export const COMPANION_PAGE_STYLE_ID = 'companion-roster-css';
const FACE_BOX = 48;
const SLOT_BOX = 40;
let _icon = (p, box, onReady) => requestFittedIcon(p.archive, p.record, { box, dpr: Number(globalThis.devicePixelRatio) || 1, cap: 8, onReady });
export function _setCompanionRosterIconForTests(fn) { _icon = fn ?? ((p, box, onReady) => requestFittedIcon(p.archive, p.record, { box, dpr: Number(globalThis.devicePixelRatio) || 1, cap: 8, onReady })); }

export const companionPageShown = () => retinue().length > 0 || companionsWithYou() > 0 || thrallServants().length > 0 || palFriends().length > 0 || palTreats().length > 0;

export const COMPANION_PAGE_CSS = `
.px-sys .cmp-slots { display: flex; gap: 8px; margin: 6px 0 4px; }
.px-sys .cmp-slot { position: relative; box-sizing: border-box; width: ${SLOT_BOX + 8}px; height: ${SLOT_BOX + 8}px; border-width: 2px; border-style: solid;
  display: flex; align-items: center; justify-content: center; overflow: hidden; }
.px-sys .cmp-slot.is-open { border-style: dashed; opacity: 0.7; }
.px-sys .cmp-slot img.fit { image-rendering: pixelated; }
.px-sys .cmp-slot .cmp-glyph { font-size: 18px; color: #8b8578; }
.px-sys .cmp-slot .cmp-initial { font-size: 18px; color: #c9b98f; }
.px-sys .cmp-slotline { font-size: 11px; color: #b8b0a0; margin: 0 0 8px; }
.px-sys .cmp-list { display: flex; flex-direction: column; gap: 8px; margin: 6px 0 10px; }
.px-sys .cmp-row { display: grid; grid-template-columns: ${FACE_BOX + 8}px 1fr; gap: 10px; padding: 7px 10px 8px 7px; border-width: 2px; border-style: solid; box-sizing: border-box; text-align: left; }
.px-sys .cmp-face { position: relative; box-sizing: border-box; width: ${FACE_BOX + 8}px; height: ${FACE_BOX + 8}px; border-width: 2px; border-style: solid;
  display: flex; align-items: flex-end; justify-content: center; overflow: hidden; }
.px-sys .cmp-face img.fit { image-rendering: pixelated; }
.px-sys .cmp-face .cmp-glyph { margin: auto; font-size: 22px; color: #8b8578; }
.px-sys .cmp-rank { position: absolute; right: 2px; bottom: 2px; z-index: 1; min-width: 18px; padding: 0 3px; box-sizing: border-box; border-width: 1px; border-style: solid; font-size: 10px; line-height: 1.3; text-align: center; color: var(--ui-accent-hi); }
.px-sys .cmp-text { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.px-sys .cmp-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.px-sys .cmp-name { font-size: 15px; color: var(--ui-accent-hi); overflow-wrap: anywhere; }
.px-sys .cmp-state { flex: none; font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #8fc7a0; }
.px-sys .cmp-state.is-away { color: #b8b0a0; }
.px-sys .cmp-state.is-resting { color: #e0a54a; }
.px-sys .cmp-sub { font-size: 11px; color: #8b8578; }
.px-sys .cmp-hp { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 8px; max-width: 260px; }
.px-sys .cmp-hpn { font-size: 11px; color: #b8b0a0; font-variant-numeric: lining-nums tabular-nums; }
.px-sys .cmp-loyw { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; }
.px-sys .cmp-loyw.is-devoted { color: #8fc7a0; }
.px-sys .cmp-loyw.is-wavering { color: #e0a54a; }
.px-sys .cmp-loyw.is-restless { color: #ff8a78; }
.px-sys .cmp-mood { display: inline-block; margin-right: 6px; padding: 0 5px; border-width: 1px; border-style: solid; font-size: 9px; line-height: 1.5; letter-spacing: 0.12em; text-transform: uppercase; color: #e9c46a; vertical-align: 1px; }
.px-sys .cmp-why { font-size: 11px; color: #e0a54a; }
.px-sys .cmp-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.px-sys .cmp-acts .act { min-width: 0; padding-left: 10px; padding-right: 10px; }
.px-sys .cmp-acts .act.warn { color: #ff8a78; }
.px-sys .cmp-confirm { font-size: var(--ui-fs-xs, 12px); color: var(--ui-text); margin-top: 4px; }
.px-sys .cmp-foot { font-size: 11px; color: #8b8578; margin: 4px 0 0; }
.px-sys .cmp-state.is-errand { color: #9fc2e8; }
.px-sys .cmp-art { font-size: 11px; color: #c9b98f; }
.px-sys .cmp-stars { font-size: 11px; color: #b8b0a0; }
.px-sys .cmp-stars.is-left { color: #e9c46a; }
.px-sys .cmp-sheet { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; padding: 8px 10px; border-width: 2px; border-style: solid; box-sizing: border-box; }
.px-sys .cmp-sheethead { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: #e9c46a; }
.px-sys .cmp-gear { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 6px; }
.px-sys .cmp-gslot { display: flex; flex-direction: column; gap: 3px; padding: 5px 6px; border-width: 2px; border-style: solid; box-sizing: border-box; min-width: 0; }
.px-sys .cmp-gslot.is-open { border-style: dashed; }
.px-sys .cmp-glabel { font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; color: #8b8578; }
.px-sys .cmp-gname { font-size: var(--ui-fs-xs, 12px); overflow-wrap: anywhere; }
.px-sys .cmp-gname.is-none { color: #8b8578; font-style: italic; }
.px-sys .cmp-gname.is-broken { text-decoration: line-through; }
.px-sys .cmp-gcond { font-size: 10px; color: #8b8578; }
.px-sys .cmp-gcond.is-off { color: #ff8a78; }
.px-sys .cmp-picks, .px-sys .cmp-dests { display: flex; flex-direction: column; gap: 4px; }
.px-sys .cmp-pick, .px-sys .cmp-dest { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px 8px; }
.px-sys .cmp-pickname, .px-sys .cmp-destname { font-size: var(--ui-fs-xs, 12px); overflow-wrap: anywhere; }
.px-sys .cmp-vents { display: flex; flex-wrap: wrap; gap: 6px; }
.px-sys .cmp-vent { padding: 2px 10px; border-width: 2px; border-style: solid; font-size: var(--ui-fs-xs, 12px); }
.px-sys .cmp-odds { display: inline-block; margin-left: 6px; padding: 0 5px; border-width: 1px; border-style: solid; font-size: 9px; line-height: 1.5; letter-spacing: 0.08em; text-transform: uppercase; }
.px-sys .cmp-odds.is-good { color: #8fc7a0; }
.px-sys .cmp-odds.is-fair { color: #e9c46a; }
.px-sys .cmp-odds.is-grim { color: #ff8a78; }
.px-sys .cmp-pal { height: ${FACE_BOX}px; background-repeat: no-repeat; background-size: 1200% 100%; background-position: 72.7273% 0; image-rendering: pixelated; }
:root[data-plus-theme="stone"] .px-sys .cmp-sub, :root[data-plus-theme="stone"] .px-sys .cmp-foot, :root[data-plus-theme="stone"] .px-sys .cmp-slotline, :root[data-plus-theme="stone"] .px-sys .cmp-glabel, :root[data-plus-theme="stone"] .px-sys .cmp-gname.is-none, :root[data-plus-theme="stone"] .px-sys .cmp-gcond { color: #e2d9c4; }
:root[data-plus-theme="stone"] .px-sys .cmp-gcond.is-off { color: #ff9b84; }
:root[data-plus-theme="stone"] .px-sys .cmp-stars { color: #e2d9c4; }
:root[data-plus-theme="stone"] .px-sys .cmp-stars.is-left { color: var(--ui-accent-hi); }
`;
function ensureStyle(doc) {
  if (!doc?.getElementById || doc.getElementById(COMPANION_PAGE_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = COMPANION_PAGE_STYLE_ID;
  st.textContent = COMPANION_PAGE_CSS;
  (doc.head ?? doc.body)?.append(st);
}

function picture(el, cls, r, box, rerender) {
  const f = el('div', cls);
  f.setAttribute('aria-hidden', 'true');
  const p = revenantPortrait(r);
  let shown = false;
  if (p) {
    try {
      const pic = _icon(p, box, () => { if (f.isConnected !== false) rerender?.(); });
      if (pic?.src) { f.append(fittedImg(pic)); shown = true; }
    } catch { shown = false; }
  }
  if (!shown) f.append(el('span', 'cmp-glyph', '✦'));
  return f;
}
export function restWords(until, now) {
  const h = Math.ceil(Math.max(0, until - now) / 60);
  return h <= 1 ? t('rvn.roster.restSoon', 'Recovering. Back within the hour') : t('rvn.roster.restHours', 'Recovering - {h} hours', { h });
}

export function loyaltyRow(el, r, meter) {
  const v = r?.companion?.loyalty;
  if (!Number.isFinite(v)) return [];
  const word = loyaltyLabel(v);
  const lb = el('div', 'cmp-hp cmp-loy');
  lb.title = `Loyalty ${v} of 100`;
  lb.append(...(typeof meter === 'function' ? [meter(v, 100, '')] : []), el('span', `cmp-loyw is-${word.toLowerCase()}`, word));
  return [lb];
}

let _confirm = null;
let _notice = null;
let _sheet = null;
let _venture = 'plunder';
let _recall = null;
let _allPieces = null;
export const GIFT_ROWS = 12;
const keyed = (n, k) => { n.setAttribute?.('data-focus', k); return n; };
const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
const ODDS_CLASS = Object.freeze({ good: 'cmp-odds is-good', fair: 'cmp-odds is-fair', grim: 'cmp-odds is-grim' });
const tone = (it) => RARITIES[rarityOf(it)]?.colour ?? null;
function gearSheet(el, r, rerender, kindName) {
  const box = el('div', 'cmp-sheet');
  box.setAttribute?.('aria-label', t('rvn.roster.kit', 'Its kit'));
  box.append(el('span', 'cmp-sheethead', t('rvn.roster.kit', 'Its kit')));
  const armed = armedKind(r.mobileType), rank = Math.max(1, Math.min(5, r.rank | 0));
  const kind = kindName?.(r.mobileType) ?? t('rvn.gear.itsKind', 'Its kind');
  box.append(el('span', 'cmp-sub', armed
    ? t('rvn.roster.kitCaps', 'At Rank {rank}, it can equip up to {metal} and {tier} gear. Empty slots use its default gear.', { rank: ROMAN[rank], metal: metalName(GEAR.METAL_CAP[rank]), tier: tierWord(GEAR.RARITY_CAP[rank]) })
    : t('rvn.roster.kitCharm', '{kind} can\'t use weapons or armor, but it can wear a charm.', { kind })));
  const grid = el('div', 'cmp-gear');
  const worn = new Set(wornGear(r).map(([, it]) => it));
  for (const s of GEAR_SLOTS) {
    if (!armed && s.key !== 'charm') continue;
    const it = r.companion?.gear?.[s.key] ?? null;
    const cell = el('div', `cmp-gslot${it ? '' : ' is-open'}`);
    cell.append(el('span', 'cmp-glabel', s.label));
    if (it) {
      const broken = brokenPiece(it);
      const nm = el('span', `cmp-gname${broken ? ' is-broken' : ''}`, itemLongName(it));
      const c = tone(it); if (c && nm.style) nm.style.color = c;
      const cur = Number(it.currentCondition), max = Number(it.maxCondition);
      const state = broken ? t('rvn.roster.broken', 'Broken: not worn until repaired')
        : !worn.has(it) ? t('rvn.roster.heldOff', 'Not worn: it needs an unbroken one-handed weapon')
          : max > 0 && Number.isFinite(cur) ? t('rvn.roster.condition', 'Condition {pct}%', { pct: Math.max(0, Math.min(100, Math.round(cur / max * 100))) }) : null;
      const back = keyed(el('button', 'act', t('rvn.roster.takeBack', 'Take back')), `cmp-${r.id}-take-${s.key}`);
      back.title = s.key === 'weapon' && r.companion.gear.shield ? t('rvn.roster.takeBackShield', 'Its shield comes back with it') : t('rvn.roster.takeBackTip', 'Back to your pack');
      back.onclick = () => { takeSwornGear(r.id, s.key); _notice = null; rerender(); };
      cell.append(nm);
      if (state) cell.append(el('span', `cmp-gcond${worn.has(it) ? '' : ' is-off'}`, state));
      cell.append(back);
    } else cell.append(el('span', 'cmp-gname is-none', s.key === 'charm' ? t('rvn.roster.none', 'None') : t('rvn.roster.itsOwn', 'Its own')));
    grid.append(cell);
  }
  box.append(grid);
  box.append(el('span', 'cmp-sub', t('rvn.roster.kitOdds', 'On a mission, its gear adds {pct}% to its odds (up to {max}%).', { pct: Math.round(gearPower(r) * ERRAND.ODDS.PER * 100), max: Math.round(GEAR.POWER_MAX * ERRAND.ODDS.PER * 100) })));
  const order = (it) => GEAR_KEYS.indexOf(gearKeyOf(it));
  const all = giftablePieces().filter((it) => (armed || gearKeyOf(it) === 'charm') && !it.questItem && (it.timeForItemToDisappear ?? 0) === 0 && gearTier(it) <= 3)
    .map((it) => ({ it, why: gearRefusal(r, it, { kindName: kind }) }))
    .sort((a, b) => Number(!!a.why) - Number(!!b.why) || order(a.it) - order(b.it) || itemValueOf(b.it) - itemValueOf(a.it));
  if (!all.length) { box.append(el('span', 'cmp-sub', t('rvn.roster.nothingToGive', 'Nothing in your pack that it could wear.'))); return box; }
  const pieces = _allPieces === r.id ? all : all.slice(0, GIFT_ROWS);
  box.append(el('span', 'cmp-sheethead', t('rvn.roster.fromPack', 'From your pack')));
  const list = el('div', 'cmp-picks');
  pieces.forEach(({ it, why }, i) => {
    const line = el('div', 'cmp-pick');
    const nm = el('span', 'cmp-pickname', t('rvn.roster.pick', '{item} · {slot}', { item: itemLongName(it), slot: gearLabel(gearKeyOf(it)) }));
    const c = tone(it); if (c && nm.style) nm.style.color = c;
    const give = keyed(el('button', `act${why ? '' : ' primary'}`, t('rvn.roster.give', 'Give')), `cmp-${r.id}-give-${i}`);
    give.title = why ?? t('rvn.roster.giveTip', 'Equip this item on your companion. You can take it back at any time.');
    give.onclick = () => { const no = giveSwornGear(r.id, it, { kindName: kind }); _notice = no ? { id: r.id, text: no } : null; rerender(); };
    line.append(nm, give);
    list.append(line);
  });
  box.append(list);
  if (all.length > pieces.length) {
    const more = keyed(el('button', 'act', t('rvn.roster.morePieces', 'Show {n} more', { n: all.length - pieces.length })), `cmp-${r.id}-more`);
    more.onclick = () => { _allPieces = r.id; rerender(); };
    box.append(more);
  }
  return box;
}
export function starsLine(r) {
  const s = rvnStarsOf(r), left = Math.max(0, s.points - s.set);
  if (!s.points) return t('rvn.roster.starsNone', 'Level {level} · no stars to set yet', { level: s.level });
  return left ? t('rvn.roster.starsLeft', 'Level {level} · {n, plural, one {a star} other {# stars}} to set', { level: s.level, n: left })
    : t('rvn.roster.starsSet', 'Level {level} · {set} of {points} stars set', { level: s.level, set: s.set, points: s.points });
}
function errandSheet(el, r, rerender, now) {
  const box = el('div', 'cmp-sheet');
  box.setAttribute?.('aria-label', t('rvn.roster.abroadHead', 'Send abroad'));
  box.append(el('span', 'cmp-sheethead', t('rvn.roster.abroadHead', 'Send abroad')));
  const why = errandRefusal(r, now);
  if (why) box.append(el('span', 'cmp-why', why));
  const vents = el('div', 'cmp-vents');
  for (const k of VENTURE_KEYS) {
    const b = keyed(el('button', `cmp-vent${_venture === k ? ' on' : ''}`, VENTURES[k].label), `cmp-${r.id}-vent-${k}`);
    b.title = VENTURES[k].blurb;
    b.setAttribute?.('aria-pressed', _venture === k ? 'true' : 'false');
    b.onclick = () => { _venture = k; rerender(); };
    vents.append(b);
  }
  box.append(vents, el('span', 'cmp-sub', t('rvn.roster.ventureLine', '{label}: {blurb}.', { label: VENTURES[_venture].label, blurb: VENTURES[_venture].blurb })));
  const list = el('div', 'cmp-dests');
  for (const p of ERRAND_PLACES) {
    const odds = errandOdds(r, p);
    const line = el('div', 'cmp-dest');
    const mins = errandMinutes(r, p);
    const name = el('span', 'cmp-destname', mins % MINUTES_PER_DAY === 0
      ? t('rvn.roster.dest', '{place} · {days, plural, one {a day} other {# days}}, danger {danger}', { place: p.name, days: mins / MINUTES_PER_DAY, danger: ROMAN[p.danger] })
      : t('rvn.roster.destHours', '{place} · {hours} hours, danger {danger}', { place: p.name, hours: Math.round(mins / 60), danger: ROMAN[p.danger] }));
    name.append(el('span', ODDS_CLASS[oddsKind(odds)], t('rvn.roster.odds', '{word} {pct}%', { word: oddsWord(odds), pct: Math.round(odds * 100) })));
    const go = keyed(el('button', `act${why ? '' : ' primary'}`, t('rvn.roster.send', 'Send')), `cmp-${r.id}-send-${p.key}`);
    go.title = why ?? t('rvn.roster.sendTip', 'Send to {place} on a {venture} mission', { place: p.name, venture: VENTURES[_venture].label });
    go.onclick = () => { const no = sendOnErrand(r.id, p.key, _venture); _notice = no && no !== why ? { id: r.id, text: no } : null; if (!no) _sheet = null; rerender(); };
    line.append(name, go);
    list.append(line);
  }
  box.append(list);
  box.append(el('span', 'cmp-foot', t('rvn.roster.abroadLaw', 'Danger runs from I to V, and rank and gear improve the odds. Hauls go to your purse, pack, and Materials Bag. A companion that comes back hurt brings only {pct}% of the haul and needs rest. Up to {n} can be abroad at once.', { pct: Math.round(ERRAND.HARD_SHARE * 100), n: ERRAND.MAX })));
  if (sharedClockOn()) box.append(el('span', 'cmp-foot', t('rvn.roster.abroadLived', 'Online missions run in real time and continue while you are away ({h, plural, one {# real hour} other {# real hours}} per day abroad). Resting, waiting, or traveling does not speed them up.', { h: ERRAND_REAL_HOURS_A_DAY })));
  return box;
}

function row(el, r, { now, rerender, meter, here, kindName, stars }) {
  const state = r.companion?.state ?? 'with';
  const item = el('div', `cmp-row is-${state}`);
  const f = picture(el, 'cmp-face', r, FACE_BOX, rerender);
  f.append(el('span', 'cmp-rank', revenantRankNumeral(r.rank)));
  const text = el('div', 'cmp-text');
  const head = el('div', 'cmp-head');
  head.append(el('span', 'cmp-name', r.name));
  head.append(el('span', `cmp-state${state === 'with' ? '' : ` is-${state}`}`, state === 'with' ? t('rvn.roster.atSide', 'At your side') : state === 'resting' ? t('rvn.roster.recovering', 'Recovering') : state === 'errand' ? t('rvn.errand.abroad', 'Abroad') : state === 'station' ? t('rvn.station.at', 'At a farm') : t('rvn.roster.away', 'Away')));
  text.append(head);
  const P = PERSONALITIES[r.personality];
  const sub = el('span', 'cmp-sub', [`Rank ${revenantRankNumeral(r.rank)}`, kindName?.(r.mobileType) ?? null].filter(Boolean).join(' · '));
  if (P) sub.insertBefore(el('span', 'cmp-mood', P.label), sub.firstChild ?? null);
  text.append(sub);
  if (state === 'with') {
    const body = here?.(r.id);
    const hm = body?.maxHealth ?? r.companion?.maxHealth ?? null, h = body?.health ?? r.companion?.health ?? hm;
    if (hm > 0 && typeof meter === 'function') {
      const hp = el('div', 'cmp-hp');
      hp.append(meter(Math.max(0, Math.round(h)), Math.round(hm), 'verdigris'), el('span', 'cmp-hpn', `${Math.max(0, Math.round(h))} / ${Math.round(hm)}`));
      text.append(hp);
    }
  } else if (state === 'resting') text.append(el('span', 'cmp-sub', restWords(restUntil(r, now), now)));
  else if (state === 'errand') text.append(el('span', 'cmp-sub', abroadWords(r, now) ?? t('rvn.errand.abroad', 'Abroad')));
  text.append(...loyaltyRow(el, r, meter));
  const art = artWords(r, { sworn: true });
  if (art) text.append(el('span', 'cmp-art', art));
  text.append(el('span', `cmp-stars${state !== 'errand' && rvnStarsOf(r).points > rvnStarsOf(r).set ? ' is-left' : ''}`, starsLine(r)));
  if (_notice?.id === r.id) text.append(el('span', 'cmp-why', _notice.text));
  const acts = el('div', 'cmp-acts');
  if (_confirm === r.id) {
    const n = (r.companion?.items?.length ?? 0) + gearItems(r.companion?.gear).length;
    text.append(el('span', 'cmp-confirm', `Release ${r.name}? It is freed from its oath and leaves you for good${n ? `, giving back what it carries (${n === 1 ? 'one item' : `${n} items`})` : ''}.`));
    const yes = el('button', 'act warn', t('rvn.roster.release', 'Release'));
    yes.onclick = () => { _confirm = null; _notice = null; releaseRevenant(r.id); rerender(); };
    const no = el('button', 'act', t('rvn.roster.keep', 'Keep'));
    no.onclick = () => { _confirm = null; rerender(); };
    acts.append(yes, no);
  } else if (state === 'errand' && _recall === r.id) {
    text.append(el('span', 'cmp-confirm', t('rvn.roster.recallAsk', 'Recall {name}? It returns now with nothing and must rest.', { name: r.name })));
    const yes = keyed(el('button', 'act warn', t('rvn.roster.recall', 'Recall')), `cmp-${r.id}-recall-yes`);
    yes.onclick = () => { _recall = null; _notice = null; recallFromErrand(r.id); rerender(); };
    const no = keyed(el('button', 'act', t('rvn.roster.recallKeep', 'Continue mission')), `cmp-${r.id}-recall-no`);
    no.onclick = () => { _recall = null; rerender(); };
    acts.append(yes, no);
  } else if (state === 'errand') {
    const back = keyed(el('button', 'act', t('rvn.roster.recall', 'Recall')), `cmp-${r.id}-recall`);
    back.onclick = () => { _notice = null; _recall = r.id; rerender(); };
    acts.append(back);
  } else {
    if (state === 'with') {
      const away = el('button', 'act', t('rvn.roster.sendAway', 'Send away'));
      away.title = t('rvn.roster.sendAwayTip', 'It steps out through a portal and waits until you call it');
      away.onclick = () => { const no = leaveRefusal(r); _notice = no ? { id: r.id, text: no } : null; if (!no) sendRevenantAway(r.id); rerender(); };
      acts.append(away);
    } else {
      const why = callRefusal(r, now);
      const call = el('button', `act${why ? '' : ' primary'}`, t('rvn.roster.call', 'Call'));
      call.title = why ?? t('rvn.roster.callTip', 'It steps through a portal to your side');
      call.onclick = () => { const no = callRevenant(r.id, now); _notice = no ? { id: r.id, text: no } : null; rerender(); };
      acts.append(call);
    }
    for (const [kind, label, tip] of [['gear', t('rvn.roster.gear', 'Gear'), t('rvn.roster.gearTip', 'Give it a weapon, armor, or a charm from your pack')], ['errand', t('rvn.roster.mission', 'Mission'), t('rvn.roster.missionTip', 'Send it abroad and it comes back with a haul')]]) {
      const open = _sheet?.id === r.id && _sheet.kind === kind;
      const b = keyed(el('button', `act${open ? ' on' : ''}`, label), `cmp-${r.id}-sheet-${kind}`);
      b.setAttribute?.('aria-expanded', open ? 'true' : 'false');
      b.title = tip;
      b.onclick = () => { _sheet = _sheet?.id === r.id && _sheet.kind === kind ? null : { id: r.id, kind }; _notice = null; rerender(); };
      acts.append(b);
    }
    if (typeof stars === 'function') {
      const b = keyed(el('button', `act${rvnStarsOf(r).points > rvnStarsOf(r).set ? ' primary' : ''}`, t('rvn.roster.stars', 'Stars')), `cmp-${r.id}-stars`);
      b.title = t('rvn.roster.starsTip', 'Spend its star points on health, damage, its art, and missions');
      b.onclick = () => { _notice = null; stars(r.id); };
      acts.append(b);
    }
    const rel = el('button', 'act', t('necro.roster.releaseButton', 'Release'));
    rel.onclick = () => { _confirm = r.id; _notice = null; rerender(); };
    acts.append(rel);
  }
  text.append(acts);
  if (_sheet?.id === r.id && state !== 'errand' && _confirm !== r.id) text.append(_sheet.kind === 'gear' ? gearSheet(el, r, rerender, kindName) : errandSheet(el, r, rerender, now));
  item.append(f, text);
  return item;
}

function minionRow(el, m, { rerender, meter }) {
  const key = `nx:${m.id}`;
  const item = el('div', 'cmp-row');
  const f = el('div', 'cmp-face');
  f.setAttribute('aria-hidden', 'true');
  f.append(el('span', 'cmp-glyph', '✦'));
  const text = el('div', 'cmp-text');
  const head = el('div', 'cmp-head');
  head.append(el('span', 'cmp-name', m.name), el('span', `cmp-state${m.waiting ? ' is-away' : ''}`, m.waiting ? t('necro.roster.waiting', 'Waiting') : t('necro.roster.with', 'At your side')));
  text.append(head);
  const hm = m.maxHealth ?? 0, h = Math.max(0, Math.round(m.health ?? hm));
  if (hm > 0 && typeof meter === 'function') {
    const hp = el('div', 'cmp-hp');
    hp.append(meter(h, Math.round(hm), 'verdigris'), el('span', 'cmp-hpn', `${h} / ${Math.round(hm)}`));
    text.append(hp);
  }
  const acts = el('div', 'cmp-acts');
  if (_confirm === key) {
    text.append(el('span', 'cmp-confirm', t('necro.roster.releaseAsk', 'Release your {name}? It will crumble to dust and free its minion slot.', { name: m.name.toLowerCase() })));
    const yes = keyed(el('button', 'act warn', t('necro.roster.release', 'Release')), `cmp-${key}-release-yes`);
    yes.onclick = () => { _confirm = null; releaseMinion(m.id); rerender(); };
    const no = keyed(el('button', 'act', t('necro.roster.keep', 'Keep')), `cmp-${key}-release-no`);
    no.onclick = () => { _confirm = null; rerender(); };
    acts.append(yes, no);
  } else {
    const b = keyed(el('button', `act${m.waiting ? ' primary' : ''}`, m.waiting ? t('necro.roster.call', 'Call') : t('necro.roster.wait', 'Wait')), `cmp-${key}-wait`);
    b.title = m.waiting ? t('necro.roster.callTip', 'Call this minion back to your side.') : t('necro.roster.waitTip', 'Have this minion wait here. If you leave the area, it stays behind until you call it.');
    b.onclick = () => { setMinionWaiting(m.id, !m.waiting); rerender(); };
    const rel = keyed(el('button', 'act', t('necro.roster.release', 'Release')), `cmp-${key}-release`);
    rel.onclick = () => { _confirm = key; _notice = null; rerender(); };
    acts.append(b, rel);
  }
  text.append(acts);
  item.append(f, text);
  return item;
}

function thrallRow(el, sv, { rerender, meter }) {
  const item = el('div', 'cmp-row');
  const f = el('div', 'cmp-face');
  f.setAttribute('aria-hidden', 'true');
  f.append(el('span', 'cmp-glyph', '\u2020'));
  const text = el('div', 'cmp-text');
  const head = el('div', 'cmp-head');
  const following = sv.duty === THRALL_DUTIES.Follow;
  const state = following ? t('thrall.roster.with', 'At your side') : sv.duty === THRALL_DUTIES.Errand ? t('thrall.roster.errand', 'On an errand') : sv.duty === THRALL_DUTIES.Guard ? t('thrall.roster.guard', 'Guarding your Haven') : t('thrall.roster.home', 'In your Haven');
  head.append(el('span', 'cmp-name', sv.name), el('span', `cmp-state${following ? '' : ' is-away'}`, state));
  text.append(head, el('span', 'cmp-line', t('thrall.roster.line', '{type} thrall, rank {rank}. Loyalty {l}.', { type: archetypeName(sv.type), rank: thrallRank(sv.quality), l: sv.loyalty })));
  const hm = sv.maxHealth ?? 0, h = Math.max(0, Math.round(sv.health ?? hm));
  if (following && hm > 0 && typeof meter === 'function') {
    const hp = el('div', 'cmp-hp');
    hp.append(meter(h, Math.round(hm), 'verdigris'), el('span', 'cmp-hpn', `${h} / ${Math.round(hm)}`));
    text.append(hp);
  }
  const acts = el('div', 'cmp-acts');
  if (sv.duty !== THRALL_DUTIES.Errand) {
    const b = keyed(el('button', `act${following ? '' : ' primary'}`, following ? t('thrall.roster.sendHome', 'Send home') : t('thrall.roster.follow', 'Follow me')), `cmp-th:${sv.id}-duty`);
    b.onclick = () => { const lines = setThrallDuty(sv.id, following ? THRALL_DUTIES.Idle : THRALL_DUTIES.Follow); _notice = lines.length ? { id: `th:${sv.id}`, text: lines[0] } : null; rerender(); };
    acts.append(b);
  }
  if (_notice?.id === `th:${sv.id}`) text.append(el('span', 'cmp-why', _notice.text));
  text.append(acts);
  item.append(f, text);
  return item;
}

// The idle frame's width over its height, per critter strip (public/art/bunnyfall-critters/<kind>.png, 12 frames).
const PAL_ASPECT = Object.freeze({ mosscap: 56 / 111, puddle: 54 / 110, wooly: 60 / 109, fledge: 68 / 114, tritail: 50 / 54, dumpling: 40 / 47, puddling: 38 / 39 });
function palRow(el, p, { rerender, meter }) {
  const item = el('div', 'cmp-row');
  const f = el('div', 'cmp-face');
  f.setAttribute('aria-hidden', 'true');
  const pic = el('div', 'cmp-pal');
  pic.style.width = `${Math.round(FACE_BOX * (PAL_ASPECT[p.kind] ?? 0.5))}px`;
  pic.style.backgroundImage = `url("${critterArtUrl(p.kind)}")`;
  f.append(pic);
  const text = el('div', 'cmp-text');
  const head = el('div', 'cmp-head');
  const out = palOut() === p.kind;
  head.append(el('span', 'cmp-name', CRITTER_TEXT.name(p.kind)), el('span', `cmp-state${out ? '' : ' is-away'}`, out ? t('pal.roster.with', 'At your side') : t('pal.roster.home', 'At home')));
  text.append(head, el('span', 'cmp-sub', `${PAL_TEXT.level(p.level)}. ${PAL_TEXT.helps(p.kind, p.level)}`));
  if (p.level < PAL_LEVEL_MAX && typeof meter === 'function') {
    const from = PAL_LEVEL_XP[p.level - 1], to = PAL_LEVEL_XP[p.level];
    const hp = el('div', 'cmp-hp');
    hp.append(meter(p.xp - from, to - from, 'verdigris'), el('span', 'cmp-hpn', `${p.xp - from} / ${to - from}`));
    text.append(hp);
  }
  const acts = el('div', 'cmp-acts');
  const b = keyed(el('button', `act${out ? '' : ' primary'}`, out ? t('pal.roster.sendHome', 'Send home') : t('pal.roster.call', 'Bring along')), `cmp-pal:${p.kind}`);
  b.onclick = () => { setPalOut(out ? null : p.kind); rerender(); };
  acts.append(b);
  text.append(acts);
  item.append(f, text);
  return item;
}

export function drawCompanionsPage(detail, rerender, { el, divider, meter = null, here = null, kindName = null, stars = null } = /** @type {any} */ ({})) {
  ensureStyle(typeof document === 'undefined' ? null : document);
  const now = Math.floor(ownMinutes());
  const withYou = revenantsWithYou();
  const away = revenantsAway();
  const crew = companionRoster('revenant');
  const used = companionsWithYou();
  detail.append(divider(`Companions (${used} of ${COMPANION_SLOTS} at your side)`));
  const strip = el('div', 'cmp-slots');
  strip.setAttribute('aria-label', `${used} of ${COMPANION_SLOTS} companion slots taken`);
  /** @type {Array<{ r?: any, c?: any }>} */
  const filled = [...withYou.map((r) => ({ r })), ...crew.map((c) => ({ c }))];
  for (let i = 0; i < COMPANION_SLOTS; i++) {
    const s = filled[i];
    if (s?.r) { const w = picture(el, 'cmp-slot', s.r, SLOT_BOX, rerender); w.title = s.r.name; strip.append(w); }
    else if (s?.c) { const w = el('div', 'cmp-slot'); w.append(el('span', 'cmp-initial', s.c.name.charAt(0).toUpperCase())); w.title = `${s.c.name}${s.c.role ? ` (${s.c.role})` : ''}`; strip.append(w); }
    else { const w = el('div', 'cmp-slot is-open'); w.append(el('span', 'cmp-glyph', '+')); w.title = t('rvn.roster.openSlot', 'An open slot'); strip.append(w); }
  }
  detail.append(strip);
  const hands = crew.filter((c) => c.kind !== 'minions');
  detail.append(el('p', 'cmp-slotline', hands.length
    ? t('rvn.roster.crewSlots', 'Your crew ashore take {n, plural, one {a slot} other {# slots}} too: {names}.', { n: hands.length, names: hands.map((c) => c.name).join(', ') })
    : used >= COMPANION_SLOTS ? t('rvn.roster.slotsFull', 'Every slot is taken. Send a revenant away or release a minion to free a slot.') : t('rvn.roster.callToFill', 'Call a sworn companion to fill an open slot.')));
  if (withYou.length) {
    detail.append(divider(t('rvn.roster.atSide', 'At your side')));
    const list = el('div', 'cmp-list');
    for (const r of withYou) list.append(row(el, r, { now, rerender, meter, here, kindName, stars }));
    detail.append(list);
  }
  if (away.length) {
    detail.append(divider(t('rvn.roster.away', 'Away')));
    const list = el('div', 'cmp-list');
    for (const r of away) list.append(row(el, r, { now, rerender, meter, here, kindName, stars }));
    detail.append(list);
  }
  const raised = minionRows();
  if (raised.length) {
    detail.append(divider(t('necro.roster.minions', 'Minions')));
    const list = el('div', 'cmp-list');
    for (const m of raised) list.append(minionRow(el, m, { rerender, meter }));
    detail.append(list);
  }
  const bound = thrallServants(), held = thrallSocials();
  if (bound.length || held.length) {
    detail.append(divider(t('thrall.roster.title', 'Thralls')));
    const list = el('div', 'cmp-list');
    for (const sv of bound) list.append(thrallRow(el, sv, { rerender, meter }));
    detail.append(list);
    if (held.length) detail.append(el('p', 'cmp-slotline', t('thrall.roster.socials', 'Enthralled in town: {names}.', { names: held.map((x) => `${x.name} (${x.townName || '?'})`).join(', ') })));
    detail.append(el('p', 'cmp-foot', t('thrall.roster.haven', 'Prisoners, errands and kit are kept at your Haven: the door of a home you own.')));
  }
  const pals = palFriends(), treats = palTreats();
  if (pals.length || treats.length) {
    detail.append(divider(t('pal.roster.title', 'Critter friends')));
    const list = el('div', 'cmp-list');
    for (const p of pals) list.append(palRow(el, p, { rerender, meter }));
    detail.append(list);
    if (treats.length) detail.append(el('p', 'cmp-slotline', t('pal.roster.treats', 'Treats in your pack: {list}. Offer one to a wild critter of her kind.', { list: treats.map((x) => `${CRITTER_TEXT.treat(x.kind)}${x.n > 1 ? ` x${x.n}` : ''}`).join(', ') })));
    detail.append(el('p', 'cmp-foot', t('pal.roster.foot', 'One friend walks with you at a time and takes no companion slot. Feed her from your pack, or bring her a basket of her crop at your Company\'s farm, to level her up.')));
  }
  if (!withYou.length && !away.length) {
    detail.append(el('p', 'px-note', t('rvn.roster.noneSworn', 'No revenant is sworn to you. Defeat one of your revenants and it will yield. Spare it, and it is yours.')));
  }
  const n = retinue().length;
  if (n) detail.append(el('p', 'cmp-foot', t('rvn.roster.swornCount', 'Sworn to you: {n} of {max}.{full, select, yes { Release one to make room for another.} other {}}', { n, max: REVENANT_RETINUE_MAX, full: n >= REVENANT_RETINUE_MAX ? 'yes' : 'no' })));
}
export function resetCompanionRoster() { _confirm = null; _notice = null; _sheet = null; _venture = 'plunder'; _recall = null; _allPieces = null; }
export const _resetCompanionRosterForTests = resetCompanionRoster;
