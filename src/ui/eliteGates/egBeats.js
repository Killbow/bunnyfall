// @ts-check
import { EG_TEXT, EG_TWIST_LINES, egHallOf } from '../../net/eliteGates/egLaw.js';
import { egInShape } from '../../net/eliteGates/egShape.js';
import { EG_BEAT_CYCLE_S, EG_BEAT_SOLID_S } from '../../net/eliteGates/egSpanLaw.js';
import { EG_OBJ } from '../../net/eliteGates/egLords.js';
import { EG_ROLE } from '../../net/eliteGates/egBodies.js';
import { egResonance, EG_CAPSTONES, EG_V_FAMILY_NAMES, EG_ACCORDS } from '../../net/eliteGates/egVestige.js';
import { egRunOfMember, egMemberOf } from '../../net/eliteGates/egLink.js';
import { t } from '../textManager.js';
import { EG_BOSS_KEYS, egBossName } from '../../net/eliteGates/egLords.js';
import { EG_FL } from '../../net/eliteGates/egBodies.js';

const pctOf = (share) => Math.max(share > 0 ? 1 : 0, Math.round(share * 100));

export const EG_PRES_TEXT = Object.freeze({
  castBack: '-10%',
  castBackCost: (share) => `-${pctOf(share)}%`,
  toll: (share) => `-${pctOf(share)}%`,
  tollLine: (share) => `The Spire takes its toll: ${pctOf(share)}% of your health.`,
  completes: (fam, cap, line) => `Completes ${fam}: ${cap}. ${line}`,
  accordDoes: (name, line) => `${name}: ${line}`,
  recapCapstones: 'Capstones',
  secondWind: (n) => (n > 0 ? t('eg.pres.secondWindHeal', 'Second Wind! {n} health returns.', { n }) : t('eg.pres.secondWind', 'Second Wind!')),
  rally: (pct) => `Rally! The company heals ${pct}%.`,
  lifeline: (pct) => `Lifeline! ${pct}% less from blows for 3 seconds.`,
  shieldHymn: "Shield-Hymn! Bastion's guard for 4 seconds.",
  spellweave: 'Spellweave! The spell costs nothing.',
  rallyingCry: 'Rallying Cry! Your Second Wind is ready again.',
  bladestorm: 'Bladestorm!',
  deadeye: 'Deadeye! The arrow runs through.',
  accordForms: (name, mates) => `${name}, with ${mates}.`,
  accordLapses: (name) => `${name} lapses.`,
  resonance: (fam, cap) => `${fam} resonates: ${cap}.`,
  heldChip: (name, secs) => (secs > 0 ? `${name} ${secs}s` : name),
  weaveChip: 'Spellweave - free',
  champDecree: (title, decree) => `${title}: ${decree}`,
  takesAccord: (name, vestige) => `Takes an Accord with ${name}'s ${vestige}.`,
  divides: 'The way divides.',
  lastWord: 'The last word. The breach closes.',
  held: 'Held',
  press5: 'The Covenant presses. Five minutes.',
  courtShort: 'The count will not hold through the next Court.',
  gain: (t, why) => (why ? `+${t} - ${why}` : `+${t}`),
  pressWhy: "the Covenant's Press",
  lastWhy: 'the last word',
  surplus: 'Surplus +1',
  decrees: (n) => (n === 1 ? t('eg.pres.decreeOne', '1 decree') : t('eg.pres.decreeMany', '{n} decrees', { n })),
  hallBand: (h, band) => `Hall ${h} - ${band}`,
  hallCourt: (h) => `Hall ${h}: the Court`,
  standing: (k, n) => `${k} of ${n}`,
  reliquaries: (n) => `Reliquaries ${n}`,
  wayDown: (m) => `The way down: ${m} m`,
  absent: (s) => `Absent: ${s}s`,
  recallSpent: 'Last life',
  rehearsal: 'A Rehearsal: Halls 1 to 5, the count and one life. Nothing is won here, and nothing is lost.',
  highRoad: 'High Road',
  lowRoad: 'Low Road',
  touch: Object.freeze({ prev: '\u2039 Watch', next: 'Watch \u203A', forsake: 'Forsake', home: 'Walk home', bridge: 'Spirebridge' }),
  pad: Object.freeze({ choose: 'Choose', take: 'Take', no: 'No', watch: 'Watch another', forsake: 'Forsake (hold)', close: 'Close', bridge: 'Spirebridge' }),
  bridgeReady: 'Spirebridge: B bridges the gap ahead.',
  bridgeStands: (n, s) => `${n}'s Spirebridge - ${s}s`,
  bridgeRaised: (n) => `${n} raises a Spirebridge over the gap ahead.`,
  bridgeMine: 'Your Spirebridge spans the gap ahead.',
  bridgeNone: 'No gap a Spirebridge can span lies ahead.',
  bridgeSpent: 'Your Spirebridge is spent until the next span.',
  bridgeNot: 'You hold no Spirebridge.',
  recapHead: 'The breach is over',
  recapDepth: (h, rd, band) => `Hall ${h} · Redoubt ${rd} · ${band}`,
  recapTime: (t) => `From the first wake: ${t}`,
  recapLeft: Object.freeze({ home: 'walked home', forsaken: 'forsook it', fallen: 'fell', standing: 'stood to the end', away: 'was not there' }),
  recapRecall: Object.freeze({ held: 'recall kept', spent: 'recall spent' }),
  recapReliquaries: (n) => `Reliquaries opened: ${n}`,
  recapAccords: 'Accords',
  recapClose: 'Press Enter to close.',
  recapShare: (s) => `${s} of the damage`,
  recapHealed: (n) => `${n} healed`,
  boardDescent: (bracket, rank) => `The Descent, ${bracket}: ${rank}`,
  boardDepths: (rank) => `The Depths: ${rank}`,
  boardBrackets: Object.freeze({ alone: 'Alone', few: 'the Few', company: 'the Company' }),
  chartLord: 'Lord',
  chartSub: (name, n, plural) => `${name} ${plural ? 'have' : 'has'} fallen - ${n === 1 ? t('eg.pres.oneAlone', 'one alone') : t('eg.pres.companyOf', 'a company of {n}', { n })}`,
});
export const EG_BAND_LINES = Object.freeze([
  "The academy's upper halls, still over the Deadlands.",
  "Halls fallen into the Ideal Masters' realm of the dead.",
  "Halls fallen into Nocturnal's dusk.",
  'The muster-ground of 3E 398. It has no floor.',
]);

export const EG_TEXT_FIRST = Object.freeze({
  count: 'The count runs. Take a Redoubt to hold it back.',
  door: 'The first across opens the door. The others have 45 seconds.',
  void: 'The void casts you back.',
  fork: 'High and fast, or low and safe.',
  fury: 'A slow lord turns to fury.',
  decrees: "Choose the circle's decrees.",
  recall: 'A Redoubt can call the fallen back once.',
  memento: "Carry a fallen friend's Memento to a niche.",
  home: 'Walk home to open your Reliquaries.',
});
export const EG_FIRST_KEYS = Object.freeze(Object.keys(EG_TEXT_FIRST));
export const EG_FIRST_REHEARSAL_BIT = EG_FIRST_KEYS.length;
export const EG_FIRST_KEY = 'eg.first';

export const EG_BEAT_SOUNDS = Object.freeze({
  rewind: Object.freeze({ rec: 66, vol: 0.85, pitch: 1.25 }),
  veil: Object.freeze({ by: 'veil' }),
  door: Object.freeze({ rec: 25, vol: 1, pitch: 0.8 }),
  chime: Object.freeze({ rec: 364, vol: 0.8, pitch: 1 }),
  softChime: Object.freeze({ rec: 364, vol: 0.45, pitch: 1.2 }),
  bell: Object.freeze({ rec: 107, vol: 0.8, pitch: 1.3 }),
  fanfare: Object.freeze({ rec: 32, vol: 0.9, pitch: 1 }),
  drum: Object.freeze({ rec: 374, vol: 1, pitch: 0.9 }),
  lowToll: Object.freeze({ rec: 107, vol: 0.9, pitch: 0.42 }),
  toll: Object.freeze({ rec: 107, vol: 1, pitch: 0.75 }),
  rare: Object.freeze({ rec: 364, vol: 1, pitch: 1 }),
  chord: Object.freeze({ rec: 365, vol: 0.9, pitch: 0.9 }),
  score: Object.freeze({ by: 'score' }),
  sweep: Object.freeze({ rec: 105, vol: 1, pitch: 0.7 }),
  pierce: Object.freeze({ rec: 3, vol: 0.9, pitch: 1.5 }),
});

export const EG_RUNE_CHIME = Object.freeze({ rec: 364, vol: 0.7, pitch: 0.9, step: 0.12 });
export const egRuneChime = (pt) => ({ rec: EG_RUNE_CHIME.rec, vol: EG_RUNE_CHIME.vol, pitch: Math.round(EG_RUNE_CHIME.pitch * (1 + EG_RUNE_CHIME.step * Math.max(0, pt - 1)) * 1000) / 1000 });

export const EG_BEATS = Object.freeze({
  castBack: Object.freeze({ sight: "a 0.4 s dither cut to the waystone, the Steps' rewind burst", sound: 'rewind', words: (n, t) => t ?? EG_PRES_TEXT.castBack, by: null, chat: false }),
  pull: Object.freeze({ sight: "the veil's flash", sound: 'veil', words: () => EG_TEXT.pulled, by: 'client', chat: true }),
  door: Object.freeze({ sight: 'the beam, the markers', sound: 'door', words: () => EG_TEXT.door, by: 'fight', chat: false }),
  cache: Object.freeze({ sight: "its icon on the door's plaque; taken: the loot banner", sound: 'chime', words: null, by: 'client', chat: true }),
  fork: Object.freeze({ sight: "two banners on the island: a Reliquary's glint high, a brazier and a stair low", sound: null, words: () => EG_PRES_TEXT.divides, by: null, chat: false }),
  niche: Object.freeze({ sight: 'a blue alcove, dimmed once used', sound: 'softChime', words: null, by: null, chat: false }),
  memento: Object.freeze({ sight: 'a gold mote; carried, it trails the carrier; set, the niche flares', sound: 'bell', words: (n, t) => `${n} carries ${t}'s Memento.`, by: 'fight', chat: true }),
  goldRun: Object.freeze({ sight: "the count's chip", sound: 'fanfare', words: () => t('eg.beat.goldRun', 'Gold run. +1:00'), by: 'fight', chat: false }),
  phase: Object.freeze({ sight: "the lord's phase card", sound: 'drum', words: (n, t) => t ?? '', by: 'fight', chat: false }),
  fall: Object.freeze({ sight: 'THE FALL (section 16.5)', sound: 'lowToll', words: (n) => EG_TEXT.falls(n), by: 'client', chat: true }),
  recall: Object.freeze({ sight: 'a flare at the beacon, a blue pillar', sound: 'chime', words: (n) => `${n} is called back.`, by: 'fight', chat: true }),
  redoubt: Object.freeze({ sight: 'its sequence (section 16.2)', sound: 'score', words: (n, t) => EG_TEXT.redoubt(t), by: null, chat: false }),
  key: Object.freeze({ sight: 'the Weir Key banner', sound: 'rare', words: null, by: null, chat: false }),
  orrery: Object.freeze({ sight: "the Orrery's light", sound: 'chord', words: () => t('eg.beat.orreryTrue', 'The Orrery turns true. A Vestige waits.'), by: 'fight', chat: false }),
  twist: Object.freeze({ sight: "the arrival card's second line", sound: null, words: (n, t) => EG_TWIST_LINES[t] ?? '', by: null, chat: true }),
  home: Object.freeze({ sight: "their row's arch", sound: null, words: (n) => `${n} walks home.`, by: 'fight', chat: true }),
  lastWord: Object.freeze({ sight: "the chip's seal", sound: 'toll', words: () => EG_PRES_TEXT.lastWord, by: 'client', chat: false }),
  secondWind: Object.freeze({ sight: "the health bar's rise", sound: 'chime', words: (n, t) => EG_PRES_TEXT.secondWind(t), by: null, chat: false }),
  rally: Object.freeze({ sight: "the health bar's rise", sound: 'chime', words: (n, t) => EG_PRES_TEXT.rally(pctOf(t)), by: null, chat: false }),
  lifeline: Object.freeze({ sight: "Lifeline's blue chip, its seconds", sound: 'softChime', words: (n, t) => EG_PRES_TEXT.lifeline(pctOf(t)), by: null, chat: false }),
  shieldHymn: Object.freeze({ sight: "Shield-Hymn's blue chip, its seconds", sound: 'softChime', words: () => EG_PRES_TEXT.shieldHymn, by: null, chat: false }),
  spellweave: Object.freeze({ sight: "Spellweave's blue chip while the next is free; the book's 0", sound: 'softChime', words: () => EG_PRES_TEXT.spellweave, by: null, chat: false }),
  rallyingCry: Object.freeze({ sight: "the door's beam", sound: 'chime', words: () => EG_PRES_TEXT.rallyingCry, by: null, chat: false }),
  bladestorm: Object.freeze({ sight: "the struck foes' flash", sound: 'sweep', words: () => EG_PRES_TEXT.bladestorm, by: null, chat: false }),
  deadeye: Object.freeze({ sight: "the pierced add's flash", sound: 'pierce', words: () => EG_PRES_TEXT.deadeye, by: null, chat: false }),
  accord: Object.freeze({ sight: "the Accord's blue chip while the pair stands", sound: 'softChime', words: (n, t) => EG_PRES_TEXT.accordForms(t ?? '', n), by: null, chat: false }),
  accordLapse: Object.freeze({ sight: 'its chip gone', sound: null, words: (n, t) => EG_PRES_TEXT.accordLapses(t ?? ''), by: null, chat: false }),
  resonance: Object.freeze({ sight: "the offer card's blue line before it; the recap's capstones", sound: 'chord', words: (n, t) => (EG_CAPSTONES[t] ? EG_PRES_TEXT.resonance(EG_V_FAMILY_NAMES[t], EG_CAPSTONES[t].name) : ''), by: null, chat: false }),
  wake: Object.freeze({ sight: 'gateTitleCard', sound: 'score', words: (n) => t('eg.beat.wake', '{n} wakes.', { n }), by: 'card', chat: true }),
});
export const EG_BEAT_KEYS = Object.freeze(Object.keys(EG_BEATS));
const SAY_BEAT = Object.freeze({ door: 'door', goldrun: 'goldRun', memento: 'memento', recalled: 'recall', home: 'home', orrerytrue: 'orrery', niche: 'niche', phase: 'phase', storm: 'bladestorm', deadeye: 'deadeye' });
const SAY_MINE = Object.freeze(new Set(['storm', 'deadeye']));

/**
 * @param {string} k
 * @param {{ n?: string, t?: any }} [w]
 */
export function egBeatPlan(k, { n = '', t = null } = {}) {
  const B = EG_BEATS[k];
  if (!B) return { sound: null, screen: null, chat: null };
  const S = B.sound ? EG_BEAT_SOUNDS[B.sound] : null;
  const words = B.words ? B.words(n || 'A companion', t) : '';
  const own = B.by === null && !!words;
  return { sound: S && S.rec != null ? S : null, screen: own ? words : null, chat: words && B.chat && B.by !== 'client' ? words : null };
}

export function egWokeName(E) {
  if (E?.fight?.h !== E?.h) return '';
  const L = (E.fight.bodies ?? []).find((b) => b.role === EG_ROLE.lord && (b.fl & (EG_FL.mirror | EG_FL.friend)) === 0);
  return L ? egBossName(EG_BOSS_KEYS[L.k] ?? '', L.pt) : '';
}
export const egBeatMemo = () => ({ primed: false, seen: new Set(), h: 0, woke: 0, rd: 0, end: null, mm: 0 });
export const EG_BEAT_SEEN_MAX = 512;
const keyOf = (prefix, at, extra = '') => `${prefix}@${at}:${extra}`;
/**
 * @param {any} memo
 * @param {any} E
 * @param {string|null} me
 * @returns {{ beats: { k: string, n?: string, t?: any }[], firsts: string[], runes: number[] }}
 */
export function egBeatWatch(memo, E, me) {
  const beats = [], firsts = [], runes = [];
  if (!E?.b) { memo.primed = false; memo.seen.clear(); memo.h = 0; memo.woke = 0; memo.rd = 0; memo.end = null; memo.mm = 0; return { beats, firsts, runes }; }
  const held = [];
  const fresh = (key) => { held.push(key); if (memo.seen.has(key)) return false; memo.seen.add(key); return memo.primed; };
  for (const s of E.fight?.says ?? []) {
    if (!fresh(keyOf(`say:${s.w}`, s.at, s.n ?? ''))) continue;
    if (SAY_MINE.has(s.w) && !(me && s.s?.includes(me))) continue;
    if (SAY_BEAT[s.w]) beats.push({ k: SAY_BEAT[s.w], n: s.n, t: s.t });
    if (s.w === 'wake') { const n = egWokeName(E); if (n) beats.push({ k: 'wake', n }); }
    if (s.w === 'fury') firsts.push('fury');
  }
  if (me) for (const f of egResonance(egRunOfMember(E, me).vs)) if (fresh(keyOf('res', E.b, f))) beats.push({ k: 'resonance', t: f });
  for (const f of E.falls ?? []) if (fresh(keyOf('fall', f.at, f.s))) { beats.push({ k: 'fall', n: f.n, t: f.fin }); if (!f.fin) firsts.push('recall'); }
  for (const g of E.got ?? []) if (fresh(keyOf('got', g.at, g.w))) beats.push({ k: 'cache', t: g.w });
  const rdAt = E.redoubt?.at ?? 0;
  if (rdAt && rdAt !== memo.rd) { const was = memo.rd; memo.rd = rdAt; if (memo.primed && was !== rdAt) beats.push({ k: 'redoubt', t: E.redoubt.w }); }
  if (E.h > 0 && E.sg === 'trial' && memo.woke !== E.h) {
    const was = memo.woke; memo.woke = E.h;
    if (memo.primed && was !== E.h) {
      const spec = egHallOf(E.seed, E.h, E.geo ?? 0);
      if (spec.twist) beats.push({ k: 'twist', t: spec.twist });
      if (spec.fork) { beats.push({ k: 'fork' }); firsts.push('fork'); }
    }
  }
  if (memo.primed) {
    if (E.wk > 0 && E.sg === 'trial') firsts.push('count');
    if (E.sg === 'closing' && E.h > 0) { const kind = egHallOf(E.seed, E.h, E.geo ?? 0).kind; if (kind === 'span' || kind === 'deepway' || kind === 'brink') firsts.push('door'); }
    if ((E.as ?? []).some((a) => String(a[0]).startsWith('dec:'))) firsts.push('decrees');
    if ((E.mm ?? []).length > 0) firsts.push('memento');
    if (E.sg === 'rest') firsts.push('home');
  }
  if (E.fight?.h === E.h) for (const b of E.fight.bodies ?? []) if (b.role === EG_ROLE.obj && b.k === EG_OBJ.rune && b.st === 1 && fresh(keyOf('rune', b.i, E.h))) runes.push(b.pt);
  if (E.end && E.end !== memo.end) { memo.end = E.end; if (memo.primed && E.end === 'last') beats.push({ k: 'lastWord' }); }
  memo.h = E.h;
  memo.primed = true;
  if (memo.seen.size > EG_BEAT_SEEN_MAX) memo.seen = new Set(held);
  return { beats, firsts, runes };
}

/**
 * @param {any} fight
 * @param {any} E
 * @param {string|null} me
 * @param {boolean} [weave]
 */
export function egHolderNow(fight, E, me, weave = false) {
  if (!fight || !E?.b || !me) return { ll: [], hymn: null, accords: [], weave: false };
  const nameOf = (sub) => egMemberOf(E, sub)?.name ?? '';
  const accords = [];
  for (const A of EG_ACCORDS) {
    const subs = [...new Set([...(fight.accordMates?.(A.key, 'a') ?? []), ...(fight.accordMates?.(A.key, 'b') ?? [])])];
    if (subs.length) accords.push({ key: A.key, name: A.name, mates: subs.map(nameOf).filter(Boolean) });
  }
  const hy = fight.hymn?.() ?? null;
  return { ll: fight.shield?.().ll ?? [], hymn: hy && hy[2].some((s) => s !== me) ? hy : null, accords, weave: !!weave };
}
export const egHolderMemo = () => ({ primed: false, h: -1, llU: -Infinity, hyF: -Infinity, up: new Set(), said: new Set() });
/**
 * @param {any} memo
 * @param {{ ll: number[][], hymn: any[]|null, accords: any[], weave: boolean }} H
 * @param {number} now
 * @param {number} h
 */
export function egHolderWatch(memo, H, now, h) {
  const chips = [], beats = [];
  const secs = (until) => Math.max(1, Math.ceil((until - now) / 1000));
  const ll = (H.ll ?? []).filter((w) => w[0] <= now && now < w[1]).at(-1);
  if (ll) chips.push({ k: 'lifeline', text: EG_PRES_TEXT.heldChip('Lifeline', secs(ll[1])) });
  const hy = H.hymn && H.hymn[0] <= now && now < H.hymn[1] ? H.hymn : null;
  if (hy) chips.push({ k: 'shieldHymn', text: EG_PRES_TEXT.heldChip('Shield-Hymn', secs(hy[1])) });
  if (H.weave) chips.push({ k: 'spellweave', text: EG_PRES_TEXT.weaveChip });
  for (const A of H.accords ?? []) chips.push({ k: `accord:${A.key}`, text: A.name });
  if (memo.h !== h) { memo.h = h; memo.said.clear(); memo.primed = false; }
  const newest = (H.ll ?? []).at(-1);
  if (newest && newest[1] > memo.llU) { if (memo.primed && newest[1] > now) beats.push({ k: 'lifeline', t: newest[2] }); memo.llU = newest[1]; }
  if (H.hymn && H.hymn[0] !== memo.hyF) { if (memo.primed && H.hymn[1] > now) beats.push({ k: 'shieldHymn' }); memo.hyF = H.hymn[0]; }
  const up = new Set((H.accords ?? []).map((A) => A.key));
  for (const A of H.accords ?? []) if (!memo.up.has(A.key) && memo.primed && !memo.said.has(`${A.key}+`)) { memo.said.add(`${A.key}+`); beats.push({ k: 'accord', n: A.mates.join(' and '), t: A.name }); }
  for (const key of memo.up) if (!up.has(key) && memo.primed && !memo.said.has(`${key}-`)) { memo.said.add(`${key}-`); beats.push({ k: 'accordLapse', t: EG_ACCORDS.find((A) => A.key === key)?.name ?? '' }); }
  memo.up = up;
  memo.primed = true;
  return { chips, beats };
}

/**
 * @param {number} bits
 * @param {string[]} wanted
 */
export function egFirstDue(bits, wanted) {
  let b = bits | 0;
  const due = [];
  for (const k of EG_FIRST_KEYS) {
    const i = EG_FIRST_KEYS.indexOf(k);
    if (wanted.includes(k) && !(b & (1 << i))) { b |= 1 << i; due.push(EG_TEXT_FIRST[k]); }
  }
  return { due, bits: b };
}
export function egRehearsalDue(bits) {
  const bit = 1 << EG_FIRST_REHEARSAL_BIT;
  return (bits | 0) & bit ? { line: null, bits: bits | 0 } : { line: EG_PRES_TEXT.rehearsal, bits: (bits | 0) | bit };
}
export const egFirstOver = (device, account, shown = 0) => ((Number.isSafeInteger(account) && account >= 0 ? account : 0) | (device | 0) | (shown | 0));
export const egFirstKey = (sub) => (typeof sub === 'string' && sub ? `${EG_FIRST_KEY}:${sub}` : EG_FIRST_KEY);
export const egFirstRead = (store, key = EG_FIRST_KEY) => { try { const v = Number.parseInt(store?.getItem?.(key) ?? '0', 10); return Number.isSafeInteger(v) && v >= 0 ? v : 0; } catch { return 0; } };
export const egFirstWrite = (store, bits, key = EG_FIRST_KEY) => { try { store?.setItem?.(key, String(bits | 0)); } catch { } };

export const EG_BEAT_WARN_S = 0.4;
export const EG_HAPTICS = Object.freeze({
  beat: Object.freeze({ ms: 15, weak: 0.35, strong: 0 }),
  peril: Object.freeze({ ms: 30, weak: 0.6, strong: 0.8 }),
});
export function egBeatUnder(spec, x, y, z, tS) {
  for (const s of spec?.steps ?? []) {
    if (s.kind !== 'beat' || Math.abs(x - s.x) > s.w / 2 + 0.2 || Math.abs(z - s.z) > s.d / 2 + 0.2 || Math.abs(y - s.y) > 1.2) continue;
    const u = tS - s.beat, n = Math.floor(u / EG_BEAT_CYCLE_S), into = u - n * EG_BEAT_CYCLE_S;
    if (into >= EG_BEAT_SOLID_S - EG_BEAT_WARN_S && into < EG_BEAT_SOLID_S) return n * 1000 + s.i;
  }
  return -1;
}
export function egPerilsNew(blows, x, z, seen, now = -Infinity) {
  const out = [];
  for (const bl of blows ?? []) {
    if (seen.has(bl.i) || bl.cut || !Array.isArray(bl.s) || bl.at <= now) continue;
    if (bl.s.some((s) => egInShape(s, x, z))) { seen.add(bl.i); out.push(bl.i); }
  }
  return out;
}
export function egBuzz(kind, { on = true, nav = globalThis.navigator } = {}) {
  const H = EG_HAPTICS[kind];
  if (!H || !on || !nav) return false;
  let asked = false;
  try { if (nav.vibrate) { nav.vibrate(H.ms); asked = true; } } catch { }
  try {
    for (const p of nav.getGamepads?.() ?? []) {
      const a = p?.vibrationActuator;
      if (a?.playEffect) { a.playEffect('dual-rumble', { duration: H.ms, weakMagnitude: H.weak, strongMagnitude: H.strong }).catch?.(() => {}); asked = true; }
    }
  } catch { }
  return asked;
}
