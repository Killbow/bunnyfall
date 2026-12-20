// @ts-check
import { egHallOf, egCircleOfHall, egSlotOfHall, egCountText, EG_LAST_WORD_MS, EG_COUNT_START_MS, EG_REDOUBT_HOLD_MS, EG_BANDS, EG_DECREES, EG_DECREE_BY_KEY, EG_TWIST_LINES, EG_TEXT } from '../../net/eliteGates/egLaw.js';
import { egCountAt, egLivingCount, egMemberOf, egRunOfMember } from '../../net/eliteGates/egLink.js';
import { egGatherOf } from '../../net/eliteGates/egLink.js';
import { EG_ROLE, EG_FL } from '../../net/eliteGates/egBodies.js';
import { EG_BOSS_KEYS, egBossName, egTtkRef } from '../../net/eliteGates/egLords.js';
import { egMarkynazDecree } from '../../net/eliteGates/egLords.js';
import { EG_CHAMPIONS } from '../../net/eliteGates/egLaw.js';
import { egProgressText, EG_MARK_NAMES, EG_POTIONS_PER_HALL } from './egHud.js';
import { egNextCircleText } from './egHud.js';
import { egObjectiveText } from './egHud.js';
import { egTwistShown } from '../../net/eliteGates/egRun.js';
import { EG_PRES_TEXT, EG_BAND_LINES } from './egBeats.js';
import { EG_PARTY_CSS } from './egParty.js';
import { titleCardModel, TITLE_CARD_CSS, TITLE_CARD_STYLE_ID } from '../gateTitleCard.js';
import { BOSS_BAR_TEXT } from '../gateBossBar.js';
import { DEFAULT_TEXT_COLOR, DEFAULT_SHADOW_COLOR } from '../nativePanel.js';
import { PIXEL_FONT_CSS } from '../pixelifyFive.js';
import { injectEnhancedFonts } from '../enhancedStyle.js';
import { egSigilsOf, egEclipseAt, egEclipseChip, egEclipseOfBlows } from '../../world/eliteGates/egTelegraph.js';
import { t } from '../textManager.js';
import { egStakeText } from './egHud.js';
import { EG_TIDE_NAMES } from '../../net/eliteGates/egRun.js';
import { spireOrreryOf, spireRiddleLines } from '../../systems/eliteGates/spireOrrery.js';

export const EG_PHONE_SHORT_PX = 560;
export const EG_FORM_FACTORS = Object.freeze(['desktop', 'upright', 'sideways']);
export function egFormFactor({ w = 1280, h = 720 } = {}) {
  if (!(Math.min(w, h) <= EG_PHONE_SHORT_PX)) return 'desktop';
  return h >= w ? 'upright' : 'sideways';
}
export const EG_LAYOUTS = Object.freeze({
  desktop: Object.freeze({ dec: 'row', lordH: 30, relInChip: false, potion: true, standing: true }),
  upright: Object.freeze({ dec: 'fold', lordH: 30, relInChip: true, potion: false, standing: false }),
  sideways: Object.freeze({ dec: 'fold', lordH: 44, relInChip: false, potion: false, standing: false }),
});

export const EG_CHIP_GOLD_MS = 10 * 60_000;
export const EG_CHIP_RED_MS = 2 * 60_000;
export const EG_CHIP_PULSE_MS = 30_000;
export const EG_CHIP_GLYPHS = Object.freeze({ held: '❚❚', seal: '◈' });
export const EG_HOLD_WORDS = Object.freeze({ rest: 'Redoubt', respite: 'Respite', closing: 'Door', stair: 'Stair', hold: 'Held' });

export function egHoldWhy(E, now) {
  if (E.ca > 0 || !(E.wk > 0) || E.end) return '';
  const resp = (E.fight?.says ?? []).filter((s) => s.w === 'respite').at(-1);
  if (resp && now < resp.at + (Number(resp.t) || 0) * 1000) return 'respite';
  if (E.sg === 'rest') return 'rest';
  if (E.sg === 'closing') return 'closing';
  if (E.sg === 'arrive' || E.sg === 'wait') return 'stair';
  return 'hold';
}
/**
 * @param {any} E
 * @param {number} now
 */
export function egCountChip(E, now) {
  if (!E?.b || E.end) return null;
  const left = E.wk > 0 ? egCountAt(E, now) : EG_COUNT_START_MS;
  const lastWord = Math.max(0, E.op + EG_LAST_WORD_MS - now);
  const seal = lastWord < left;
  const shown = seal ? lastWord : left;
  const held = !(E.ca > 0);
  const why = held ? egHoldWhy(E, now) || 'stair' : '';
  const tone = shown > EG_CHIP_GOLD_MS ? 'gold' : shown >= EG_CHIP_RED_MS ? 'white' : 'red';
  const text = egCountText(shown);
  return { text, tone, pulse: !held && shown < EG_CHIP_PULSE_MS, held, why, seal, glyph: seal ? EG_CHIP_GLYPHS.seal : held ? EG_CHIP_GLYPHS.held : '',
    label: `${seal ? `${EG_PRES_TEXT.lastWhy}: ` : t('eg.spire.theCount', 'The count: ')}${text}${held ? ` - ${EG_PRES_TEXT.held}` : ''}` };
}
export function egGainText({ g = 0, cov = 0 } = {}, { press = false, leftAfter = 0, lastWordLeft = Infinity } = {}) {
  if (cov || !(g > 0)) return null;
  const t = egCountText(g);
  if (g >= EG_REDOUBT_HOLD_MS) return EG_PRES_TEXT.gain(t, '');
  if (press) return EG_PRES_TEXT.gain(t, EG_PRES_TEXT.pressWhy);
  if (leftAfter >= lastWordLeft - 1000) return EG_PRES_TEXT.gain(t, EG_PRES_TEXT.lastWhy);
  return EG_PRES_TEXT.gain(t, '');
}
export const egPressInForce = (E) => (E?.dc ?? []).some(([id]) => id === EG_DECREE_BY_KEY.press.id);
export const EG_GAIN_MS = 2600;
export const EG_HALL_REF_MS = (55 + 70 + 15) * 1000;
export const EG_COURT_APPROACH_MS = 26_000;
export function egCourtNeedMs(h) {
  const slot = egSlotOfHall(h);
  if (slot === 5) return 0;
  return (5 - slot) * EG_HALL_REF_MS + EG_COURT_APPROACH_MS + Math.round(egTtkRef(egCircleOfHall(h)) * 1000);
}
export const EG_CHIP_WARNINGS = Object.freeze({
  press5: Object.freeze({ at: 5 * 60_000, words: () => EG_PRES_TEXT.press5, toll: false }),
  toll1: Object.freeze({ at: 60_000, words: null, toll: true }),
  toll10: Object.freeze({ at: 10_000, words: null, toll: true }),
  court: Object.freeze({ at: 0, words: () => EG_PRES_TEXT.courtShort, toll: false }),
});
/**
 * @param {Set<string>} said
 * @param {any} E
 * @param {number} now
 */
export function egChipWarnings(said, E, now) {
  const due = [];
  if (!E?.b || E.end || !(E.wk > 0) || !(E.ca > 0)) return due;
  const left = egCountAt(E, now);
  for (const k of ['press5', 'toll1', 'toll10']) if (!said.has(k) && left <= EG_CHIP_WARNINGS[k].at && left > 0) { said.add(k); due.push(k); }
  if (!said.has('court') && E.sg === 'trial' && E.h > 0 && egSlotOfHall(E.h) !== 5 && left < egCourtNeedMs(E.h)) { said.add('court'); due.push('court'); }
  return due;
}

export const EG_CARD_MS = 4800;
export const EG_BAND_FIRST_HALLS = Object.freeze([1, 26, 51, 76]);
const theOf = (name) => String(name ?? '').replace(/^The /, 'the ');
/**
 * @param {any} E
 * @param {{ first?: boolean }} [o]
 */
export function egArrivalCard(E, { first = false } = {}) {
  if (!E?.b || !(E.h > 0)) return null;
  const spec = egHallOf(E.seed, E.h, E.geo ?? 0), band = EG_BANDS[spec.band];
  const court = spec.kind === 'court';
  const dec = (E.dc ?? []).map(([id, rank]) => `${EG_DECREES[id]?.name ?? ''}${rank >= 2 ? ' II' : ''}`).filter(Boolean);
  const bandCard = first || EG_BAND_FIRST_HALLS.includes(E.h);
  return {
    kicker: bandCard || court ? band?.name ?? '' : spec.name,
    main: court ? EG_PRES_TEXT.hallCourt(E.h) : EG_PRES_TEXT.hallBand(E.h, theOf(band?.name)),
    sub: court ? spec.name : egObjectiveText(spec),
    twist: egTwistShown(spec, E.dc) ? EG_TWIST_LINES[spec.twist] ?? '' : '',
    dec: dec.length ? dec.join(' - ') : '',
    band: bandCard ? EG_BAND_LINES[spec.band] ?? '' : '',
    lays: egMarkynazLine(E, spec),
  };
}
/**
 * @param {any} E
 * @param {any} spec
 */
export function egMarkynazLine(E, spec) {
  if (spec?.champ !== 'markynaz') return '';
  const D = Object.fromEntries((E?.dc ?? []).map(([id, rank]) => [EG_DECREES[id]?.key, rank]).filter(([k]) => k));
  const key = egMarkynazDecree(D, E.h), C = EG_CHAMPIONS.find((c) => c.key === 'markynaz');
  return key && C ? EG_PRES_TEXT.champDecree(C.title, EG_DECREE_BY_KEY[key]?.name ?? '') : '';
}
export const egArrivalLive = (card) => `${card.main}. ${card.sub}${card.lays ? ` ${card.lays}.` : ''}`;
export function egArrivalShown(card, at, now) {
  if (!card) return null;
  const m = titleCardModel({ kind: 'arrive', at, until: at + EG_CARD_MS, kicker: card.kicker, main: card.main, sub: card.sub }, now);
  return m ? { ...card, key: m.key, alpha: m.alpha, fresh: m.fresh } : null;
}

export const EG_DOOR_AHEAD_RAD = 0.6;
export function egDoorMarker(me, door, yaw) {
  const dx = door.x - me.x, dz = door.z - me.z;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const rel = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  const ahead = Math.abs(rel) <= EG_DOOR_AHEAD_RAD;
  const x = ahead ? 0.5 + 0.4 * (rel / EG_DOOR_AHEAD_RAD) : 0.5 + 0.46 * Math.sin(rel);
  const y = ahead ? 0.14 : 0.5 - 0.42 * Math.cos(rel);
  return { rel, ahead, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, dist: Math.round(Math.hypot(dx, dz)) };
}

export function egLordBar(E) { return egLordBars(E)[0] ?? null; }
export const EG_LORD_BARS_MAX = 2;
const egLordBarsOf = (E) => { const bars = egLordBars(E); return bars[0]?.court ? { lord: bars[0], lord2: bars[1] ?? null } : { lord: null, lord2: null }; };
export function egLordBars(E) {
  if (!E?.b || !(E.h > 0) || E.fight?.h !== E.h) return [];
  const spec = egHallOf(E.seed, E.h, E.geo ?? 0);
  return (E.fight.bodies ?? []).filter((b) => b.role === EG_ROLE.lord && b.ph > 0 && (b.fl & (EG_FL.mirror | EG_FL.friend)) === 0 && b.hp > 0).slice(0, EG_LORD_BARS_MAX)
    .map((L) => ({ name: egBossName(EG_BOSS_KEYS[L.k] ?? '', L.pt), court: spec.kind === 'court', frac: L.max > 0 ? Math.round(Math.max(0, Math.min(1, L.hp / L.max)) * 1000) / 1000 : 0, phase: ['', 'I', 'II', 'III'][L.ph] ?? '',
      ward: (L.fl & EG_FL.ward) !== 0 }));
}

export const egLordLine = (L) => `${L.name}${L.phase ? ` - ${L.phase}` : ''}${L.ward ? ` - ${BOSS_BAR_TEXT.warded}` : ''}`;
function wardOn(track, on) {
  const cls = on ? 'eg-lord-track ward' : 'eg-lord-track';
  if (track && track.className !== cls) track.className = cls;
}

export const egHereText = (k, n) => t('eg.gather.here', '{k} of {n} here.', { k, n });
function stageLine(E, now) {
  const left = E.su > 0 ? Math.max(0, E.su - now) : 0;
  switch (E.sg) {
    case 'arrive': { const G = egGatherOf(E), g = G.n > 1 ? ` ${egHereText(G.here, G.n)}` : ''; return left > 0 ? `${EG_TEXT.wakes.replace('.', '')} in ${egCountText(left)}.${g}` : `Gather on the arrival plate.${g}`; }
    case 'closing': return `${EG_TEXT.door} Step through the door.`;
    case 'rest': return left > 0 ? `${EG_TEXT.descend.replace('.', '')} in ${egCountText(left)}, or take the way home.` : EG_TEXT.descend;
    default: return '';
  }
}

export function egBridgeLine(E, now, ready = false) {
  const stand = (E?.fight?.bridges ?? []).filter((q) => q.h === E.h && now >= q.at && now < q.until).map((q) => EG_PRES_TEXT.bridgeStands(q.n || t('eg.bridge.companion', 'A companion'), Math.ceil((q.until - now) / 1000)));
  return [...stand, ready ? EG_PRES_TEXT.bridgeReady : ''].filter(Boolean).join(' ');
}

export const egPingLabel = (left = 0) => (left > 0 ? t('eg.touch.pingCool', 'Ping {s}s', { s: Math.ceil(left / 1000) }) : t('eg.touch.ping', 'Ping'));
export function egTouchButtons({ witness = false, rest = false, bridge = false, ping = 0 } = {}) {
  const T = EG_PRES_TEXT.touch;
  if (witness) return [{ id: 'prev', label: T.prev }, { id: 'next', label: T.next }, { id: 'ping', label: egPingLabel(ping) }, { id: 'forsake', label: T.forsake }];
  if (rest) return [{ id: 'home', label: T.home }];
  if (bridge) return [{ id: 'bridge', label: T.bridge }];
  return [];
}
export const EG_PAD_DIRS = Object.freeze({ JoystickAxis7Button0: 'up', JoystickAxis7Button1: 'down', JoystickAxis6Button1: 'left', JoystickAxis6Button0: 'right' });
const PAD_OF_DIR = Object.freeze(Object.fromEntries(Object.entries(EG_PAD_DIRS).map(([c, d]) => [d, c])));
export const egPadUp = ({ recap = false, panel = false, witness = false, bridge = false } = {}) => !!(recap || panel || witness || bridge);
export function egPadAct(dir, kind, { recap = false, panel = false, witness = false, bridge = false } = {}) {
  if (kind === 'release') return null;
  if (recap && kind === 'tap') return { k: 'close' };
  if (panel && kind === 'tap') return dir === 'left' ? { k: 'focus', d: -1 } : dir === 'right' ? { k: 'focus', d: 1 } : dir === 'up' ? { k: 'take' } : { k: 'no' };
  if (witness) {
    if (kind === 'tap' && (dir === 'left' || dir === 'right')) return { k: 'watch', d: dir === 'left' ? -1 : 1 };
    if (kind === 'tap' && dir === 'up') return { k: 'ping' };
    if (kind === 'hold' && dir === 'down') return { k: 'forsake' };
  }
  if (bridge && !panel && !witness && kind === 'tap' && dir === 'up') return { k: 'bridge' };
  return null;
}
export function egPadPrompts({ recap = false, panel = false, witness = false, bridge = false } = {}) {
  const P = EG_PRES_TEXT.pad;
  if (recap) return [[[PAD_OF_DIR.up], P.close]];
  if (panel) return [[[PAD_OF_DIR.left, PAD_OF_DIR.right], P.choose], [[PAD_OF_DIR.up], P.take], [[PAD_OF_DIR.down], P.no]];
  if (witness) return [[[PAD_OF_DIR.left, PAD_OF_DIR.right], P.watch], [[PAD_OF_DIR.up], egPingLabel()], [[PAD_OF_DIR.down], P.forsake]];
  if (bridge) return [[[PAD_OF_DIR.up], P.bridge]];
  return null;
}

export function egWatchLine(watch) {
  if (!watch?.name) return '';
  const who = `${watch.numeral ?? ''} ${watch.name}`.trim();
  return Number.isFinite(watch.pct) ? t('eg.witness.watching', 'Watching {who} · health {pct}%.', { who, pct: Math.round(watch.pct) }) : t('eg.witness.watchingName', 'Watching {who}.', { who });
}
export const egPingWait = (s) => t('eg.ping.wait', 'Your ping is ready in {s}s.', { s });
/**
 * @param {any} E
 * @param {any} run
 * @param {number} restP
 */
export function egRestLine(E, run, restP = 1) {
  const stake = egStakeText(run?.rw ?? []);
  let less = '';
  if (restP > 0 && restP < 1) {
    const D = EG_DECREE_BY_KEY.ashen, ash = (E?.dc ?? []).find(([id]) => id === D.id)?.[1] ?? 0;
    const why = [ash ? `${D.name}${ash >= 2 ? ' II' : ''}` : '', E?.td === 'hungering' ? EG_TIDE_NAMES.hungering : ''].filter(Boolean).join(', ');
    const pct = Math.round(restP * 100);
    less = why ? t('eg.rest.less', 'The rest heals {pct}%: {why}.', { pct, why }) : t('eg.rest.lessBare', 'The rest heals {pct}%.', { pct });
  }
  return [stake ? `${stake}.` : '', less].filter(Boolean).join(' ');
}

/**
 * @param {any} E
 * @param {string|null} me
 * @param {number} now
 * @param {{ ff?: string, witness?: boolean, potions?: number, gain?: { text: string, blue?: boolean }|null, first?: string, door?: any, live?: string, touch?: boolean, foldOpen?: boolean, held?: { k: string, text: string }[], bridge?: boolean, watch?: { numeral: string, name: string, pct: number|null }|null, ping?: number, restP?: number }} [o]
 */
export function egSpireHudModel(E, me, now, { ff = 'desktop', witness = false, potions = EG_POTIONS_PER_HALL, gain = null, first = '', door = null, live = '', touch = false, foldOpen = false, held = [], bridge = false, watch = null, ping = 0, restP = 1 } = {}) {
  if (!E?.b || !(E.h > 0) || E.end) return null;
  const L = EG_LAYOUTS[ff] ?? EG_LAYOUTS.desktop;
  const spec = egHallOf(E.seed, E.h, E.geo ?? 0);
  const run = me ? egRunOfMember(E, me) : null, mine = me ? egMemberOf(E, me) : null;
  const dec = (E.dc ?? []).map(([id, rank]) => `${EG_DECREES[id]?.name ?? ''}${rank >= 2 ? ' II' : ''}`).filter(Boolean);
  const watching = witness || !!mine?.wit;
  const memento = me ? (E.mm ?? []).find((q) => q[0] === me) : null;
  const witLine = watching ? [egWatchLine(watch), ping > 0 ? egPingWait(Math.ceil(ping / 1000)) : '', mine?.recall ? (memento ? `Your Memento lies in Hall ${memento[1]}. You will be called back at Redoubt ${egCircleOfHall(E.h)}.` : `You will be called back at Redoubt ${egCircleOfHall(E.h)}.`) : `${EG_TEXT.fallen} Forsaking leaves for good.`].filter(Boolean).join(' ') : '';
  const marks = me ? egSigilsOf(E.fight?.mk ?? [], me, now) : [];
  const n = E.co.length;
  return {
    ff, chip: egCountChip(E, now), rel: run ? EG_PRES_TEXT.reliquaries(run.rel) : '', relInChip: L.relInChip,
    standing: L.standing && n > 1 ? EG_PRES_TEXT.standing(egLivingCount(E), n) : '',
    potion: L.potion ? `${potions}/${EG_POTIONS_PER_HALL}` : '',
    recall: mine && mine.alive && !mine.home && !mine.recall ? EG_PRES_TEXT.recallSpent : '',
    dec, decFold: L.dec === 'fold' && dec.length > 0 ? EG_PRES_TEXT.decrees(dec.length) : '', foldOpen,
    objective: E.sg === 'trial' && !watching ? egObjectiveText(spec) : '', progress: E.sg === 'trial' && !watching ? egProgressText(spec, E.fight?.pg) : '',
    riddles: E.sg === 'trial' && !watching ? spireRiddleLines(spireOrreryOf(E.seed, spec)).join('\n') : '',
    stage: watching ? witLine : [stageLine(E, now), E.sg === 'rest' ? egRestLine(E, run, restP) : '', egNextCircleText(E), egBridgeLine(E, now, bridge && !watching)].filter(Boolean).join(' '),
    marks, marksSaid: marks.map((m) => `${EG_MARK_NAMES[m.k] ?? ''} ${m.secs}s`).join(' - '),
    eclipse: E.sg === 'trial' || E.sg === 'closing' ? egEclipseChip(egEclipseAt(spec, now / 1000) ?? egEclipseOfBlows(E.fight?.blows, now)) : '',
    ...egLordBarsOf(E), lordH: L.lordH,
    gain, first, door, live, touch: touch ? egTouchButtons({ witness: watching, rest: E.sg === 'rest', bridge: bridge && !watching, ping }) : [],
    held: watching ? [] : held,
  };
}

export const EG_SPIRE_STYLE_ID = 'dagger-eg-spire-style';
const rgbCss = (c) => `rgb(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)})`;
export const EG_CLASSIC_TEXT_CSS = rgbCss(DEFAULT_TEXT_COLOR);
export const EG_CLASSIC_SHADOW_CSS = rgbCss(DEFAULT_SHADOW_COLOR);
export const EG_SPIRE_CSS = `
.eg-spire { position: fixed; inset: 0; pointer-events: none; z-index: 30; --s: var(--hud-scale, 1); --eg-danger: #ff5a3a; }
.eg-spire.enhanced { ${PIXEL_FONT_CSS} color: var(--ui-text); text-shadow: 2px 2px 0 rgba(0,0,0,0.85); }
.eg-spire.classic { font: 600 15px 'Cormorant', Georgia, serif; color: ${EG_CLASSIC_TEXT_CSS}; text-shadow: 1px 1px 0 ${EG_CLASSIC_SHADOW_CSS}; }
.eg-col { position: absolute; top: 18px; left: calc(50% + min(260px, 30vw) * var(--s) + 14px); transform: scale(var(--s)); transform-origin: top left;
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px; max-width: 300px; }
.eg-chips { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.eg-chip { padding: 2px 7px; font-size: 13px; line-height: 20px; font-variant-numeric: lining-nums tabular-nums; white-space: nowrap; }
.eg-spire.enhanced .eg-chip { border-width: 2px; border-style: solid; }   /* EG-PLUS: the kit's chip paints it (ui/enhanced/enhancedFrame.js FRAME_ROLES) */
.eg-spire.classic .eg-chip { background: rgba(0,0,0,0.55); border: 1px solid ${EG_CLASSIC_SHADOW_CSS}; }
.eg-chip:empty { display: none; }
.eg-count { font-size: 18px; letter-spacing: 0.04em; }
.eg-count .eg-glyph:empty, .eg-count .eg-why:empty { display: none; }
.eg-count .eg-glyph { margin-right: 5px; font-size: 13px; }
.eg-count .eg-why { margin-left: 6px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.85; }
.eg-count.gold .eg-time { color: #e8c473; }
.eg-count.white .eg-time { color: #f4efe4; }
.eg-count.red .eg-time { color: var(--eg-danger); }
.eg-count.pulse .eg-time { animation: eg-chip-pulse 1s steps(2, jump-none) infinite; }
@keyframes eg-chip-pulse { 50% { opacity: 0.45; } }
.eg-gain { font-size: 15px; color: #e8c473; min-height: 0; }
.eg-gain.blue { color: #6f9dff; }
.eg-gain:empty { display: none; }
.eg-gain.fly { animation: eg-gain-in 600ms cubic-bezier(.2,.7,.3,1); }
@keyframes eg-gain-in { from { opacity: 0; transform: translateY(-10px); } }
.eg-dec, .eg-obj, .eg-stage, .eg-marks, .eg-first { font-size: 13px; line-height: 1.3; }
.eg-dec:empty, .eg-obj:empty, .eg-stage:empty, .eg-marks:empty, .eg-first:empty, .eg-prog:empty { display: none; }
.eg-card-lays:empty { display: none; }
.eg-obj { font-size: 15px; }
.eg-prog { display: block; font-size: var(--ui-fs-xs, 12px); opacity: 0.85; }
.eg-riddles { font-size: var(--ui-fs-xs, 12px); line-height: 1.3; white-space: pre-line; color: #e8c473; }
.eg-riddles:empty { display: none; }
.eg-marks { color: var(--eg-danger); display: flex; gap: 5px; align-items: center; }
.eg-sig { display: inline-flex; align-items: center; gap: 2px; }
.eg-sig svg { width: 18px; height: 18px; filter: drop-shadow(0 0 1px #000) drop-shadow(0 0 3px rgba(0,0,0,0.8)); }
.eg-sig b { font-size: 11px; font-weight: 700; font-variant-numeric: lining-nums tabular-nums; }
.eg-eclipse { color: var(--eg-danger); }
.eg-heldrow { display: contents; }
.eg-chip.eg-held { color: #6f9dff; }
.eg-spire.enhanced .eg-chip.eg-held, .eg-spire.classic .eg-chip.eg-held { border-color: #6f9dff; }
.eg-sigils { position: fixed; inset: 0; pointer-events: none; z-index: 29; color: var(--eg-danger, #ff3d47); text-shadow: 1px 1px 0 #000; }
.eg-sigrow { position: absolute; transform: translate(-50%, -100%); display: flex; gap: 3px; white-space: nowrap; }
.eg-sigrow .eg-sig svg { width: 22px; height: 22px; }
.eg-sigrow .eg-sig-given { color: #6f9dff; }
.eg-sigrow .eg-sig-stone { color: #e8c473; }
.eg-sigrow .eg-sig-stone b { font-size: var(--ui-fs-sm, 14px); }
.eg-first { color: #b9d0ff; font-style: italic; }
.eg-fold { pointer-events: auto; font: inherit; color: inherit; padding: 2px 8px; cursor: pointer; }
.eg-spire.classic .eg-fold { background: rgba(12,14,18,0.78); border: 1px solid var(--ui-edge-lo); }
.eg-spire.enhanced .eg-fold { border-width: 2px; border-style: solid; }   /* EG-PLUS: the kit's button */
.eg-fold:empty { display: none; }
.eg-lord { position: absolute; left: 50%; top: calc(18px + 28px * var(--s) + 12px); transform: translateX(-50%) scale(var(--s)); transform-origin: top center; width: 460px; max-width: 88vw; display: none; }
.eg-lord.on { display: block; }
.eg-lord-name { text-align: center; font-size: 15px; letter-spacing: 0.08em; }
.eg-lord-track { position: relative; height: calc(var(--eg-lord-h, 30px) - 20px); margin-top: 3px; background: rgba(8,6,6,0.8); border: 1px solid #5a2a20; box-sizing: border-box; }
.eg-lord-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: linear-gradient(180deg, #d9463c, #7d1b15); }
/* FB1018D WARD-BAR (section 25.2): a warded lord's cage over its bar, red-bronze and hatched, its health dimmed under it */
.eg-lord-track.ward { border-color: #c4643a; }
.eg-lord-track.ward .eg-lord-fill { filter: saturate(0.45) brightness(0.7); }
.eg-lord-track.ward::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(135deg, rgba(196,100,58,0.8) 0 2px, transparent 2px 7px); }
.eg-lord-two { display: none; margin-top: 6px; }
.eg-lord.two .eg-lord-two { display: block; }
.eg-door { position: absolute; transform: translate(-50%, -50%); display: none; text-align: center; font-size: var(--ui-fs-xs, 12px); color: #e8c473; }
.eg-door.on { display: block; }
.eg-door-arrow { display: block; font-size: 22px; line-height: 22px; }
.eg-touch { position: absolute; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 10px; }
.eg-touch:empty { display: none; }
.eg-touch button { pointer-events: auto; min-width: 88px; min-height: 44px; font: inherit; color: inherit; border: 2px solid var(--ui-edge-lo); }
.eg-spire.classic .eg-touch button { background: rgba(12,14,18,0.82); }   /* EG-PLUS: on Enhanced Plus the kit's button paints it */
.eg-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.eg-spire.upright .eg-col { left: 50%; top: calc(10px + 28px * var(--s) + 8px); transform: translateX(-50%) scale(var(--s)); transform-origin: top center; align-items: center; max-width: 92vw; }
.eg-spire.upright .eg-count { font-size: 18px; }
.eg-spire.sideways .eg-col { top: 10px; }
.eg-spire.sideways .eg-lord { width: 380px; }
.eg-spire.still .eg-count.pulse .eg-time, .eg-spire.still .eg-gain.fly { animation: none; }
${EG_PARTY_CSS}`;

let root = null, P = null;
let card = null, cardP = null;
const SHOWN = () => ({ cls: '', vals: {}, chipCls: '', lordW: '', lordW2: '', lordH: '', doorL: '', doorT: '', doorR: '', touchKey: null, decKey: null, gainKey: null, danger: '', scale: '', heldKey: '' });
let shown = SHOWN(), cardShown = { key: '', alpha: -1, vis: '', cls: '' };

function ensureStyle(doc) {
  if (doc.getElementById && !doc.getElementById(EG_SPIRE_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = EG_SPIRE_STYLE_ID;
    st.textContent = EG_SPIRE_CSS + EG_FALL_CSS;
    (doc.head ?? doc.body)?.append(st);
    if (doc.head) injectEnhancedFonts(doc);
  }
}
function build(doc) {
  ensureStyle(doc);
  const el = (tag, cls) => { const n = doc.createElement(tag); n.className = cls; return n; };
  root = el('div', 'eg-spire');
  root.setAttribute?.('aria-hidden', 'false');
  const col = el('div', 'eg-col'), chips = el('div', 'eg-chips');
  const count = el('div', 'eg-chip eg-count'), glyph = el('span', 'eg-glyph'), time = el('span', 'eg-time'), why = el('span', 'eg-why');
  count.append(glyph, time, why);
  const rel = el('div', 'eg-chip eg-rel'), standing = el('div', 'eg-chip eg-standing'), potion = el('div', 'eg-chip eg-potion'), recall = el('div', 'eg-chip eg-recall');
  const eclipse = el('div', 'eg-chip eg-eclipse');
  const held = el('span', 'eg-heldrow');
  chips.append(count, rel, standing, potion, recall, eclipse, held);
  const gain = el('div', 'eg-gain'), dec = el('div', 'eg-dec'), fold = el('button', 'eg-fold');
  const obj = el('div', 'eg-obj'), objLine = el('span', 'eg-objline'), prog = el('span', 'eg-prog');
  obj.append(objLine, prog);
  const riddles = el('div', 'eg-riddles');
  const stage = el('div', 'eg-stage'), marks = el('div', 'eg-marks'), first = el('div', 'eg-first');
  col.append(chips, gain, dec, fold, obj, riddles, stage, marks, first);
  const lord = el('div', 'eg-lord'), lordName = el('div', 'eg-lord-name'), track = el('div', 'eg-lord-track'), fill = el('div', 'eg-lord-fill');
  track.append(fill);
  const two = el('div', 'eg-lord-two'), lordName2 = el('div', 'eg-lord-name'), track2 = el('div', 'eg-lord-track'), fill2 = el('div', 'eg-lord-fill');
  track2.append(fill2); two.append(lordName2, track2); lord.append(lordName, track, two);
  const door = el('div', 'eg-door'), arrow = el('span', 'eg-door-arrow'), doorText = el('span', 'eg-door-text');
  arrow.textContent = '▲';
  door.append(arrow, doorText);
  const touch = el('div', 'eg-touch'), live = el('div', 'eg-live');
  live.setAttribute?.('aria-live', 'polite');
  root.append(col, lord, door, touch, live);
  (doc.body ?? doc.documentElement)?.append(root);
  P = { col, chips, count, glyph, time, why, rel, standing, potion, recall, eclipse, held, gain, dec, fold, obj, objLine, prog, riddles, stage, marks, first, lord, lordName, track, fill, lordName2, track2, fill2, door, arrow, doorText, touch, live };
}

/**
 * @param {any} model
 * @param {{ hidden?: boolean, doc?: any, skin?: string, still?: boolean, danger?: string, scale?: string|number, onTouch?: (id: string) => void, onFold?: () => void }} [o]
 */
export function drawEgSpireHud(model, { hidden = false, doc = globalThis.document, skin = 'enhanced', still = false, danger = '', scale = '', onTouch = () => {}, onFold = () => {} } = {}) {
  const want = !hidden && !!model;
  if (!root) { if (!want || !doc?.createElement) return; build(doc); }
  if (!want) { if (root.style.display !== 'none') root.style.display = 'none'; return; }
  if (root.style.display === 'none') root.style.display = '';
  const cls = `eg-spire ${model.ff} ${skin === 'classic' ? 'classic' : 'enhanced'}${still ? ' still' : ''}`;
  if (cls !== shown.cls) { shown.cls = cls; root.className = cls; }
  if (danger && danger !== shown.danger) { shown.danger = danger; root.style.setProperty?.('--eg-danger', danger); }
  const sc = String(scale || '');
  if (sc && sc !== shown.scale) { shown.scale = sc; root.style.setProperty?.('--hud-scale', sc); }
  const put = (k, node, v) => { const s = v ?? ''; if (shown.vals[k] !== s) { shown.vals[k] = s; node.textContent = s; } };
  const c = model.chip;
  put('glyph', P.glyph, c?.glyph); put('time', P.time, c ? (model.relInChip && model.rel ? `${c.text} - ${model.rel.replace('Reliquaries ', 'R')}` : c.text) : '');
  put('why', P.why, c?.held ? EG_HOLD_WORDS[c.why] ?? EG_PRES_TEXT.held : '');
  const chipCls = `eg-chip eg-count${c ? ` ${c.tone}` : ''}${c?.pulse ? ' pulse' : ''}${c?.held ? ' held' : ''}${c?.seal ? ' seal' : ''}`;
  if (chipCls !== shown.chipCls) { shown.chipCls = chipCls; P.count.className = chipCls; P.count.setAttribute?.('aria-label', c?.label ?? ''); }
  put('rel', P.rel, model.relInChip ? '' : model.rel); put('standing', P.standing, model.standing); put('potion', P.potion, model.potion); put('recall', P.recall, model.recall);
  put('eclipse', P.eclipse, model.eclipse);
  const hk = (model.held ?? []).map((c) => `${c.k}=${c.text}`).join('|');
  if (hk !== shown.heldKey) {
    shown.heldKey = hk;
    P.held.replaceChildren?.();
    for (const c of model.held ?? []) { const n = doc.createElement('div'); n.className = `eg-chip eg-held eg-held-${c.k.replace(/[^a-zA-Z0-9-]/g, '-')}`; n.textContent = c.text; P.held.append(n); }
  }
  const gk = model.gain ? `${model.gain.text}@${model.gain.at ?? 0}` : '';
  if (gk !== shown.gainKey) { shown.gainKey = gk; P.gain.textContent = model.gain?.text ?? ''; P.gain.className = `eg-gain${model.gain?.blue ? ' blue' : ''}${model.gain ? ' fly' : ''}`; }
  put('dec', P.dec, model.decFold && !model.foldOpen ? '' : model.dec.join(' - '));
  if (model.decFold !== shown.decKey) { shown.decKey = model.decFold; P.fold.textContent = model.decFold; if (!P.fold.egWired) { P.fold.egWired = true; P.fold.addEventListener?.('click', () => onFold()); } }
  put('obj', P.objLine, model.objective); put('prog', P.prog, model.progress); put('riddles', P.riddles, model.riddles);
  put('stage', P.stage, model.stage); put('first', P.first, model.first); put('live', P.live, model.live);
  const mh = (model.marks ?? []).map(egSigilHtml).join('');
  if (shown.vals.marks !== mh) { shown.vals.marks = mh; P.marks.innerHTML = mh; P.marks.setAttribute?.('aria-label', model.marksSaid ?? ''); }
  const L = model.lord, L2 = model.lord2 ?? null;
  const lordCls = `eg-lord${L ? ' on' : ''}${L && L2 ? ' two' : ''}`;
  if (P.lord.className !== lordCls) P.lord.className = lordCls;
  put('lord', P.lordName, L ? egLordLine(L) : '');
  wardOn(P.track, !!L?.ward); wardOn(P.track2, !!L2?.ward);
  const lw = L ? `${(L.frac * 100).toFixed(1)}%` : '0%';
  if (lw !== shown.lordW) { shown.lordW = lw; P.fill.style.width = lw; }
  const lh = `${Number(model.lordH) || EG_LAYOUTS.desktop.lordH}px`;
  if (lh !== shown.lordH) { shown.lordH = lh; P.lord.style.setProperty?.('--eg-lord-h', lh); }
  put('lord2', P.lordName2, L2 ? egLordLine(L2) : '');
  const lw2 = L2 ? `${(L2.frac * 100).toFixed(1)}%` : '0%';
  if (lw2 !== shown.lordW2) { shown.lordW2 = lw2; P.fill2.style.width = lw2; }
  const D = model.door;
  const doorCls = `eg-door${D ? ' on' : ''}`;
  if (P.door.className !== doorCls) P.door.className = doorCls;
  if (D) {
    const l = `${(D.x * 100).toFixed(1)}%`, t = `${(D.y * 100).toFixed(1)}%`, r = `rotate(${Math.round((D.rel * 180) / Math.PI)}deg)`;
    if (l !== shown.doorL) { shown.doorL = l; P.door.style.left = l; }
    if (t !== shown.doorT) { shown.doorT = t; P.door.style.top = t; }
    if (r !== shown.doorR) { shown.doorR = r; P.arrow.style.transform = r; }
    put('door', P.doorText, EG_PRES_TEXT.wayDown(D.dist));
  }
  const tk = model.touch.map((b) => `${b.id}=${b.label}`).join(',');
  if (tk !== shown.touchKey) {
    shown.touchKey = tk;
    P.touch.replaceChildren?.();
    for (const b of model.touch) { const n = doc.createElement('button'); n.className = `eg-touch-${b.id}`; n.textContent = b.label; n.addEventListener?.('click', () => onTouch(b.id)); P.touch.append(n); }
  }
}

export const EG_SIGIL_PATHS = Object.freeze({
  tooth: 'M3 3h7v4h4v4h4v4h3v6h-7v-4h-4v-4H6V9H3z',
  gem: 'M7 3h10l4 6-9 12L3 9z',
  flame: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-5 3-6.5 0 2.5 1 4 2.5 4.5C10.5 9 11 5 12 2z',
  flake: 'M11 2h2v20h-2zM2 11h20v2H2zM4.9 6.3l1.4-1.4 12.8 12.8-1.4 1.4zM17.7 4.9l1.4 1.4L6.3 19.1l-1.4-1.4z',
  chain: 'M2 12a5 5 0 0 1 5-5h4v3H7a2 2 0 0 0 0 4h4v3H7a5 5 0 0 1-5-5zM13 7h4a5 5 0 0 1 0 10h-4v-3h4a2 2 0 0 0 0-4h-4zM8 11h8v2H8z',
  cage: 'M4 3h16v2H4zM4 19h16v2H4zM5 5h2v14H5zM9 5h2v14H9zM13 5h2v14h-2zM17 5h2v14h-2z',
  ring: 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20zM12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12z',
  eye: 'M1 12C4 6 8 4 12 4s8 2 11 8c-3 6-7 8-11 8S4 18 1 12zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
  knot: 'M5 4l15 15-2 2L3 6zM19 4l2 2L6 21l-2-2z',
});
export function egSigilHtml(s) {
  if (s?.sigil === 'given' || s?.sigil === 'stone') return `<span class="eg-sig eg-sig-${s.sigil}"><b>${String(s.text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)}</b></span>`;
  const d = EG_SIGIL_PATHS[s?.sigil];
  if (!d) return '';
  return `<span class="eg-sig eg-sig-${s.sigil}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="currentColor" fill-rule="evenodd" stroke="${s.rim ? rgbCss(s.rim) : '#140606'}" stroke-width="${s.rim ? 1.8 : 1.2}"/></svg>${s.sigil === 'gem' ? `<b>${s.secs | 0}</b>` : ''}</span>`;
}
let sigRoot = null, sigDoc = null;
const sigRows = new Map();
/**
 * @param {Array<{ key: string, x: number, y: number, marks: any[] }>|null} list
 * @param {{ hidden?: boolean, doc?: any, danger?: ReadonlyArray<number>|null }} [o]
 */
export function drawEgSigils(list, { hidden = false, doc = globalThis.document, danger = null } = {}) {
  const want = !hidden && !!list?.length;
  if (!sigRoot) {
    if (!want || !doc?.createElement) return;
    ensureStyle(doc);
    sigDoc = doc;
    sigRoot = doc.createElement('div');
    sigRoot.className = 'eg-sigils';
    (doc.body ?? doc.documentElement)?.append(sigRoot);
  }
  if (!want || !list) { if (sigRoot.style.display !== 'none') sigRoot.style.display = 'none'; return; }
  if (sigRoot.style.display === 'none') sigRoot.style.display = '';
  const c = danger ? rgbCss(danger) : '';
  if (c && sigRoot.egDanger !== c) { sigRoot.egDanger = c; sigRoot.style.setProperty?.('--eg-danger', c); }
  const seen = new Set();
  for (const it of list) {
    seen.add(it.key);
    let row = sigRows.get(it.key);
    if (!row) { row = sigDoc.createElement('div'); row.className = 'eg-sigrow'; row.egHtml = ''; sigRoot.append(row); sigRows.set(it.key, row); }
    const html = it.marks.map(egSigilHtml).join('');
    if (row.egHtml !== html) { row.egHtml = html; row.innerHTML = html; }
    const l = `${(it.x * 100).toFixed(2)}%`, t = `${(it.y * 100).toFixed(2)}%`;
    if (row.style.left !== l) row.style.left = l;
    if (row.style.top !== t) row.style.top = t;
  }
  for (const [k, row] of sigRows) if (!seen.has(k)) { row.remove?.(); sigRows.delete(k); }
}

export function drawEgArrivalCard(m, { hidden = false, doc = globalThis.document, still = false } = {}) {
  const want = !hidden && !!m;
  if (!card) {
    if (!want || !doc?.createElement) return;
    if (doc.getElementById && !doc.getElementById(TITLE_CARD_STYLE_ID)) { const st = doc.createElement('style'); st.id = TITLE_CARD_STYLE_ID; st.textContent = TITLE_CARD_CSS; (doc.head ?? doc.body)?.append(st); }
    ensureStyle(doc);
    const el = (cls) => { const n = doc.createElement('div'); n.className = cls; return n; };
    card = el('wb-title-card eg-card');
    card.setAttribute?.('aria-hidden', 'true');
    cardP = { kicker: el('wb-title-kicker'), main: el('wb-title-main'), rule: el('wb-title-rule'), sub: el('wb-title-sub'), twist: el('wb-title-sub eg-card-twist'), dec: el('wb-title-sub eg-card-dec'), band: el('wb-title-sub eg-card-band'), lays: el('wb-title-sub eg-card-lays') };
    card.append(cardP.kicker, cardP.main, cardP.rule, cardP.sub, cardP.lays, cardP.twist, cardP.dec, cardP.band);
    (doc.body ?? doc.documentElement)?.append(card);
  }
  const vis = want ? 'on' : 'off';
  if (vis !== cardShown.vis) { cardShown.vis = vis; card.style.display = want ? '' : 'none'; }
  if (!want || !m) return;
  if (m.key !== cardShown.key) {
    cardShown.key = m.key;
    for (const k of ['kicker', 'main', 'sub', 'lays', 'twist', 'dec', 'band']) cardP[k].textContent = m[k] ?? '';
  }
  const cls = `wb-title-card eg-card on${m.fresh && !still ? ' in' : ''}${still ? ' still' : ''}`;
  if (cls !== cardShown.cls) { cardShown.cls = cls; card.className = cls; }
  if (m.alpha !== cardShown.alpha) { cardShown.alpha = m.alpha; card.style.opacity = String(m.alpha); }
}

export const EG_FALL_SINK_MS = 1200;
export const EG_FALL_CARD_MS = 2500;
export const EG_FALL_DITHER_MS = 600;
export const EG_FALL_MS = EG_FALL_SINK_MS + EG_FALL_CARD_MS + EG_FALL_DITHER_MS;
export const EG_FALL_SINK_M = 1.2;
export const EG_FALL_SAT = 0.2;
export const EG_FALL_DITHER_STEPS = 4;
const BAYER2 = Object.freeze([[0, 0], [1, 1], [1, 0], [0, 1]]);
export const EG_FALL_TEXT = Object.freeze({ main: 'Fallen', first: 'The next Redoubt can call you back.', final: EG_TEXT.fallen, lost: (n) => `Reliquaries lost: ${n}` });
/**
 * @param {{ at: number, final?: boolean, lost?: number, down?: boolean }|null} fall
 * @param {number} now
 * @param {{ still?: boolean }} [o]
 */
export function egFallModel(fall, now, { still = false } = {}) {
  if (!fall || !Number.isFinite(fall.at)) return null;
  const u = now - fall.at;
  if (!(u >= 0) || u >= EG_FALL_MS) return null;
  const S = EG_FALL_SINK_MS, C = S + EG_FALL_CARD_MS, k = Math.min(1, u / S);
  const phase = u < S ? 'sink' : u < C ? 'card' : 'dither';
  let sat = still ? EG_FALL_SAT : 1 - (1 - EG_FALL_SAT) * k, eye = 'fall', veil = 0;
  if (phase === 'dither') {
    const d = (u - C) / EG_FALL_DITHER_MS;
    if (still || d >= 0.5) { eye = 'witness'; sat = 1; }
    if (!still) veil = Math.round((d < 0.5 ? d * 2 : (1 - d) * 2) * EG_FALL_DITHER_STEPS) / EG_FALL_DITHER_STEPS;
  }
  const m = titleCardModel({ kind: 'fall', at: fall.at + S, until: fall.at + C + EG_FALL_DITHER_MS / 2, main: fall.down ? t('eg.fall.down', 'Down') : EG_FALL_TEXT.main, sub: fall.down ? t('eg.fall.raise', 'A party member can raise you. Enter: give up.') : fall.final ? EG_FALL_TEXT.final : EG_FALL_TEXT.first }, now);
  return {
    phase, sink: still ? 0 : Math.round(EG_FALL_SINK_M * (1 - (1 - k) ** 3) * 1000) / 1000, sat: Math.round(sat * 1000) / 1000, eye, veil,
    card: m ? { key: m.key, main: m.main, sub: m.sub, lost: (fall.lost ?? 0) > 0 ? EG_FALL_TEXT.lost(fall.lost) : '', alpha: m.alpha, fresh: m.fresh && !still, still: !!still } : null,
  };
}
export const egDitherCells = (level) => BAYER2.slice(0, Math.max(0, Math.min(4, Math.round(level * EG_FALL_DITHER_STEPS))));
export function egDitherCss(level) {
  const cells = egDitherCells(level);
  if (!cells.length) return 'none';
  if (cells.length >= 4) return '#000';
  const rects = cells.map(([x, y]) => `<rect x='${x}' y='${y}' width='1' height='1'/>`).join('');
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='2' height='2' shape-rendering='crispEdges'>${rects}</svg>`)}") 0 0 / 8px 8px repeat`;
}
export const EG_FALL_CSS = `
.eg-fall { position: fixed; inset: 0; pointer-events: none; z-index: 29; }
.eg-fall-drain, .eg-fall-veil { position: absolute; inset: 0; }
.eg-fall-veil { image-rendering: pixelated; }
.eg-fall-lost { font-size: 18px; letter-spacing: 0.06em; min-height: 22px; color: #ff5a3a; }
.eg-fall-lost:empty { display: none; }`;
let fall = null, fallP = null, fallCard = null;
const FALL_SHOWN = () => ({ vis: '', sat: -1, veil: -1, main: null, sub: null, lost: null, alpha: -1, cls: '', cardVis: '', danger: '' });
let fallShown = FALL_SHOWN();
/**
 * @param {any} m
 * @param {{ hidden?: boolean, doc?: any, danger?: string }} [o]
 */
export function drawEgFall(m, { hidden = false, doc = globalThis.document, danger = '' } = {}) {
  if (!fall) {
    if (!m || !doc?.createElement) return;
    if (doc.getElementById && !doc.getElementById(TITLE_CARD_STYLE_ID)) { const st = doc.createElement('style'); st.id = TITLE_CARD_STYLE_ID; st.textContent = TITLE_CARD_CSS; (doc.head ?? doc.body)?.append(st); }
    ensureStyle(doc);
    const el = (cls) => { const n = doc.createElement('div'); n.className = cls; return n; };
    fall = el('eg-fall');
    fall.setAttribute?.('aria-hidden', 'true');
    fallP = { drain: el('eg-fall-drain'), veil: el('eg-fall-veil') };
    fall.append(fallP.drain, fallP.veil);
    fallCard = el('wb-title-card eg-fall-card');
    fallCard.setAttribute?.('aria-hidden', 'true');
    Object.assign(fallP, { kicker: el('wb-title-kicker'), main: el('wb-title-main'), rule: el('wb-title-rule'), sub: el('wb-title-sub'), lost: el('eg-fall-lost') });
    fallCard.append(fallP.kicker, fallP.main, fallP.rule, fallP.sub, fallP.lost);
    (doc.body ?? doc.documentElement)?.append(fall, fallCard);
  }
  const vis = m ? 'on' : 'off';
  if (vis !== fallShown.vis) { fallShown.vis = vis; fall.style.display = m ? '' : 'none'; }
  const C = m && !hidden ? m.card : null, cardVis = C ? 'on' : 'off';
  if (cardVis !== fallShown.cardVis) { fallShown.cardVis = cardVis; fallCard.style.display = C ? '' : 'none'; }
  if (!m) return;
  if (m.sat !== fallShown.sat) { fallShown.sat = m.sat; const f = m.sat < 1 ? `saturate(${m.sat})` : ''; fallP.drain.style.backdropFilter = f; fallP.drain.style.webkitBackdropFilter = f; }
  if (m.veil !== fallShown.veil) { fallShown.veil = m.veil; fallP.veil.style.background = egDitherCss(m.veil); }
  if (danger && danger !== fallShown.danger) { fallShown.danger = danger; fallP.lost.style.color = danger; }
  if (!C) return;
  for (const k of ['main', 'sub', 'lost']) if (C[k] !== fallShown[k]) { fallShown[k] = C[k]; fallP[k].textContent = C[k]; }
  const cls = `wb-title-card eg-fall-card on${C.fresh ? ' in' : ''}${C.still ? ' still' : ''}`;
  if (cls !== fallShown.cls) { fallShown.cls = cls; fallCard.className = cls; }
  if (C.alpha !== fallShown.alpha) { fallShown.alpha = C.alpha; fallCard.style.opacity = String(C.alpha); }
}

export function destroyEgSpireHud() {
  root?.remove?.(); card?.remove?.(); fall?.remove?.(); fallCard?.remove?.();
  root = null; P = null; card = null; cardP = null; fall = null; fallP = null; fallCard = null;
  shown = SHOWN(); cardShown = { key: '', alpha: -1, vis: '', cls: '' }; fallShown = FALL_SHOWN();
}
