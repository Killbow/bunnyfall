// @ts-check
import { egHallOf, egCircleOfHall, egSlotOfHall, egPhase, egTimes, egCountText, egObjectiveOf, EG_TEXT, EG_COUNT_START_MS, EG_LAST_WORD_MS, EG_BANDS, EG_DECREES, EG_TWIST_NAMES } from '../../net/eliteGates/egLaw.js';
import { EG_OPEN_ENDS } from '../../net/eliteGates/egLaw.js';
import { egBossOf, egLordCard } from '../../net/eliteGates/egLaw.js';
import { egStrataSecond, EG_RESPITE_STEP_MS } from '../../net/eliteGates/egBrain.js';
import { EG_SILENCE_MS } from '../../net/eliteGates/egBrain.js';
import { egPanoplyIn, egValkRedoubt } from '../../net/eliteGates/egPay.js';
import { EG_RELIQUARY_PANOPLY_X } from '../../systems/eliteGates/egSpoils.js';
import { egCountAt, egLivingCount, egMemberOf, egRunOfMember } from '../../net/eliteGates/egLink.js';
import { egCardText, egAccordsOf, EG_VESTIGES, EG_M_BY_ID } from '../../net/eliteGates/egVestige.js';
import { egCardAccords } from '../../net/eliteGates/egVestige.js';
import { egResonance, egRankOf, EG_ACCORDS, EG_CAPSTONES, EG_V_FAMILY_NAMES } from '../../net/eliteGates/egVestige.js';
import { EG_CANTRIPS } from '../../net/eliteGates/egRun.js';
import { egTwistShown } from '../../net/eliteGates/egRun.js';
import { FRAME_TONES } from '../enhancedFrame.js';
import { PIXEL_FONT_CSS } from '../pixelifyFive.js';
import { dressEgKit, egEl, egHead, egSection } from './egKit.js';
import { chartShare, chartNumber } from '../gateDamageChart.js';
import { EG_PRES_TEXT } from './egBeats.js';
import { t } from '../textManager.js';

export const EG_HUD_LOW_MS = 2 * 60_000;
export const EG_HUD_PULSE_MS = 30_000;
export const EG_HUD_GOLD_MS = 10 * 60_000;
export const EG_MARK_NAMES = Object.freeze(['The Scent', 'Soul-mark', 'Fire-touched', 'Frost-touched', 'Chained', 'Caged', 'Challenged', 'Hunted', 'Bound']);
export const EG_POTIONS_PER_HALL = 2;
export const EG_HUD_STYLE_ID = 'dagger-eg-hud-style';
export const EG_HUD_CSS = `
.eg-hud { position: fixed; right: 16px; top: 24%; width: min(320px, 72vw); box-sizing: border-box; pointer-events: none; z-index: 30;
  padding: 9px 12px 10px; border-width: 2px; border-style: solid; ${PIXEL_FONT_CSS} font-size: calc(14px * var(--hud-scale, 1)); line-height: 1.35;
  color: var(--ui-text); text-shadow: 2px 2px 0 rgba(0,0,0,0.85); --egk-dim: #b9ab93; }
.eg-hud-kicker { font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.14em; text-transform: uppercase; color: ${FRAME_TONES.brassHi}; }
.eg-hud-title { font-size: var(--ui-fs-md, 16px); line-height: 1.25; margin-top: 3px; color: #fff2cc; }
.eg-hud-count { font-size: 20px; font-variant-numeric: lining-nums tabular-nums; letter-spacing: 0.06em; margin-top: 4px; color: #ffffff; }
.eg-hud-count.gold { color: #e8c473; }
.eg-hud-count.held { color: #e8c473; }
.eg-hud-count.low { color: #ff6a4a; }
.eg-hud-count.pulse { color: #ff4a2a; animation: eg-pulse 1s steps(2, jump-none) infinite; }
@keyframes eg-pulse { 50% { opacity: 0.55; } }
@media (prefers-reduced-motion: reduce) { .eg-hud-count.pulse { animation: none; } }
.eg-hud-count:empty { display: none; }
.eg-hud-line { font-size: 15px; line-height: 1.35; margin-top: 6px; }
.eg-hud-sub, .eg-hud-run, .eg-hud-dec, .eg-hud-mark { font-size: 13px; line-height: 1.35; margin-top: 3px; color: var(--egk-dim); }
.eg-hud-mark { color: #ff8a6a; }
.eg-hud-sub:empty, .eg-hud-company:empty, .eg-hud-run:empty, .eg-hud-dec:empty, .eg-hud-mark:empty { display: none; }
.eg-hud-company { font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.04em; margin-top: 7px; color: var(--egk-dim); white-space: pre-line; }
.eg-panel { left: 50%; top: 14%; transform: translateX(-50%); width: min(640px, calc(100vw - 24px)); max-height: calc(100vh - 14% - 18px); }
.eg-panel .eg-k-line.eg-rel { color: var(--egk-blue); }
.eg-panel .eg-k-tile .eg-k-tline.eg-cap, .eg-panel .eg-k-tile .eg-k-tline.eg-accord { color: var(--egk-blue); }
.eg-panel .eg-k-acts.eg-votes .eg-k-btn { flex: 1 1 120px; }
@media (max-width: 640px) { .eg-hud { top: 16%; right: 8px; padding: 7px 10px 8px; } .eg-hud-title { font-size: 15px; } .eg-hud-count { font-size: 18px; } .eg-hud-line { font-size: var(--ui-fs-sm, 14px); } .eg-panel { top: 6%; max-height: calc(100vh - 6% - 12px); } }
`;
export const EG_PANEL_TEXT = Object.freeze({
  get offer() { return t('eg.panel.offer', 'Choose a Vestige'); },
  offerMany: (n) => t('eg.panel.offerMany', 'Choose {n} Vestiges', { n }),
  get word() { return t('eg.panel.word', 'The company decides'); },
  get keys() { return t('eg.panel.keys', 'Keys'); },
  surplus: (n) => t('eg.panel.surplus', 'Surplus {n}', { n }),
  surplusCard: (n) => t('eg.panel.surplusCard', 'Spend a Surplus: a fourth card ({n} left)', { n }),
  get surplusReroll() { return t('eg.panel.surplusReroll', 'Spend a Surplus: draw new cards'); },
  get majority() { return t('eg.panel.majority', 'The majority of those who answer decides.'); },
  get circles() { return t('eg.panel.circles', 'Circles'); },
  get company() { return t('eg.panel.company', 'Company'); },
  get vestiges() { return t('eg.panel.vestiges', 'Vestiges'); },
  get noteKeys() { return t('eg.panel.noteKeys', '1-6 to choose, Y for Ready, R for a respite'); },
  get noteRecap() { return t('eg.panel.noteRecap', 'Press Enter to close.'); },
});
const ms = (v) => egCountText(Math.max(0, v));
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const FAMILY = Object.freeze({ blows: 'blows', legion: 'legion', ground: 'ground', covenant: 'Covenant', lord: 'lord' });
export function egProgressText(spec, pg) {
  if (!pg) return '';
  if (Array.isArray(pg.rifts)) return `Rifts ${pg.rifts[1] - pg.rifts[0]} of ${pg.rifts[1]} closed`;
  if (pg.obj === 'wellspring') return pg.anchors > 0 ? `Anchors standing: ${pg.anchors}` : t('eg.progress.wellspringOpen', 'The Wellspring is open to blows');
  if (pg.obj === 'holdfast') return `Hold ${ms(75_000 - (pg.hold ?? 0))} · the relic ${pg.relic ?? 100}%`;
  if (pg.obj === 'winch') return `The winch ${Math.round(((pg.winch ?? 0) / 60_000) * 100)}%`;
  if (pg.obj === 'gauntlet') return t('eg.progress.gauntlet', 'Casters left: {n}. Hold a plate {s} s or slay its caster', { n: pg.left ?? 0, s: EG_SILENCE_MS / 1000 });
  if (pg.obj === 'engine') return `Hold the engine ${ms(45_000 - (pg.hold ?? 0))}`;
  if (pg.obj === 'orrery' && Array.isArray(pg.st)) return `Stones true: ${pg.lit ?? 0} of 6 · fray ${pg.f ?? 0}`;
  if (pg.obj === 'quiet') return `The door opens in ${ms(pg.quiet ?? 0)}`;
  return '';
}
export const egObjectiveText = (spec) => (spec?.variant === 'gauntlet' ? t('eg.objective.gauntlet', "Silence each caster: stand on its plate, or slay it.") : egObjectiveOf(spec));
function stageLines(E, spec, now) {
  const left = E.su > 0 ? E.su - now : 0;
  switch (E.sg) {
    case 'wait': return { line: EG_TEXT.sealed(ms(left)), sub: t('eg.stage.gatherSub', 'Gather your company.') };
    case 'arrive': return { line: t('eg.stage.arrivalPlate', 'Gather on the arrival plate.'), sub: left > 0 ? `The hall wakes in ${ms(left)}.` : '' };
    case 'trial': {
      const obj = egObjectiveText(spec), prog = egProgressText(spec, E.fight?.pg);
      const lordAsleep = spec?.kind === 'court' && !(E.fight?.bodies ?? []).some((b) => b.role === 0 && b.ph);
      return { line: obj, sub: prog || (spec?.kind === 'court' && lordAsleep && !(E.fight?.says ?? []).some((s) => s.w === 'wake') ? t('eg.stage.wakeLord', 'Step into the ring to wake its lord.') : egTwistShown(spec, E.dc) ? EG_TWIST_NAMES[spec.twist] : '') };
    }
    case 'closing': return { line: `${EG_TEXT.door} Step through the door.`, sub: left > 0 ? `${EG_TEXT.pulled.replace('.', '')} in ${ms(left)}.` : '' };
    case 'rest': return { line: `${EG_TEXT.redoubt(E.rd)} - ${EG_TEXT.rest}`, sub: left > 0 ? `${EG_TEXT.descend.replace('.', '')} in ${ms(left)}, or take the way home.` : '' };
    case 'end': return { line: EG_TEXT.ended, sub: '' };
    default: return { line: '', sub: '' };
  }
}
/** @param {number[]} rw */
export function egStakeText(rw) {
  const ws = (Array.isArray(rw) ? rw : []).filter((w) => Number.isSafeInteger(w) && w >= 1);
  if (!ws.length) return '';
  const valk = ws.filter((w) => egValkRedoubt(w)).length;
  const none = ws.reduce((p, w) => p * Math.max(0, 1 - EG_RELIQUARY_PANOPLY_X / egPanoplyIn(w)), 1);
  const k = Math.round(1 / Math.max(1e-9, 1 - none));
  return [`${ws.length} ${ws.length === 1 ? t('eg.stake.reliquary', 'Reliquary') : t('eg.stake.reliquaries', 'Reliquaries')}`, valk ? `${valk} Valkynaz` : '', k >= 2 ? `a Panoply piece about 1 in ${k}` : t('eg.stake.panoplyLikely', 'a Panoply piece likely')].filter(Boolean).join(' - ');
}
/** @param {any} E */
export function egNextCircleText(E) {
  if (!E?.b || E.sg !== 'rest' || !(E.h > 0)) return '';
  const dec = (E.nx ?? []).map(([id, rank]) => `${EG_DECREES[id]?.name ?? ''}${rank >= 2 ? ' II' : ''}`).filter(Boolean);
  const c = egCircleOfHall(E.h) + 1, key = egBossOf(E.seed, c), two = egStrataSecond(E.sr, key, c);
  const card = (k) => { const L = egLordCard(k); return `${L.name}${L.epithet ? `, ${L.epithet}` : ''}`; };
  return [dec.length ? `The next circle bears: ${dec.join(', ')}.` : '', `The next Court: ${card(key)}${two ? `, and ${card(two)}` : ''}.`].filter(Boolean).join(' ');
}
export function egCompanyRows(E) {
  return E.co.map((c) => {
    const [, name, n, alive, home, , wit, forsaken, , recall] = c;
    const state = forsaken ? ' (forsaken)' : home ? t('eg.company.home', ' · home') : wit ? t('eg.company.watching', ' · watching') : !alive ? t('eg.company.fallen', ' · fallen') : '';
    const crack = alive && !home && recall === 0 ? ' *' : '';
    return `${ROMAN[n] ?? n} ${name}${crack}${state}`;
  }).join('\n');
}

/**
 * @param {any} E
 * @param {string|null} me
 * @param {number} now
 * @param {{ inSpire?: boolean, witness?: boolean, potions?: number }} where
 */
export function egHudModel(E, me, now, { inSpire = false, witness = false, potions = EG_POTIONS_PER_HALL } = {}) {
  if (!E) return null;
  if (inSpire && E.b) {
    const spec = E.h > 0 ? egHallOf(E.seed, E.h, E.geo ?? 0) : null;
    const left = E.wk > 0 ? egCountAt(E, now) : EG_COUNT_START_MS;
    const lastWord = E.op + EG_LAST_WORD_MS - now;
    const { line, sub } = stageLines(E, spec, now);
    const co = E.wk > 0 ? E.co.filter((c) => c[5] === 1) : E.co;
    const n = co.length, standing = egLivingCount(E);
    const held = !(E.ca > 0);
    const seal = lastWord < left;
    const shown = seal ? lastWord : left;
    const countCls = E.sg === 'end' ? '' : held ? 'held' : shown < EG_HUD_PULSE_MS ? 'pulse' : shown < EG_HUD_LOW_MS ? 'low' : shown > EG_HUD_GOLD_MS ? 'gold' : '';
    const run = me ? egRunOfMember(E, me) : null;
    const cants = (run?.cant ?? []).map((c) => EG_CANTRIPS[c]?.name).filter(Boolean);
    const runLine = run ? [`Reliquaries ${run.rel}`, `lumen ${run.lumen}`, run.shards ? `shards ${run.shards}` : '', run.tonics ? `tonics ${run.tonics}` : '', `potions ${potions}/${EG_POTIONS_PER_HALL}`, cants.length ? `Cantrips: ${cants.join(', ')}` : ''].filter(Boolean).join(' - ') : '';
    const dec = (E.dc ?? []).map(([id, rank]) => `${EG_DECREES[id]?.name ?? ''}${rank >= 2 ? ' II' : ''}`).filter(Boolean);
    const marks = (E.fight?.mk ?? []).filter((m) => m[0] === me && m[2] > now).map((m) => `${EG_MARK_NAMES[m[1]] ?? ''} ${Math.ceil((m[2] - now) / 1000)}s`);
    const mine = me ? egMemberOf(E, me) : null;
    const memento = me ? (E.mm ?? []).find((q) => q[0] === me) : null;
    const witLine = witness || (mine && mine.wit) ? (mine && mine.recall ? (memento ? `Your Memento lies in Hall ${memento[1]}. You will be called back at Redoubt ${egCircleOfHall(E.h)}.` : `You will be called back at Redoubt ${egCircleOfHall(E.h)}.`) : `${EG_TEXT.fallen} Forsaking leaves for good.`) : '';
    return {
      kicker: `${E.rh ? `${EG_TEXT.name} · Rehearsal` : EG_TEXT.name}${spec ? ` - ${EG_BANDS[spec.band]?.name ?? ''}` : ''}`,
      title: spec ? `Circle ${egCircleOfHall(E.h)} · Hall ${egSlotOfHall(E.h)}: ${spec.name}` : t('eg.hud.battlespire', 'The Battlespire'),
      count: E.sg === 'end' ? '' : `${held ? t('eg.hud.held', 'Held') + ' ' : ''}${seal ? t('eg.hud.lastWord', 'Last word') + ' ' : ''}${ms(shown)}`, countCls,
      line: witLine || line, sub: witLine ? '' : E.sg === 'rest' && run?.rw?.length ? `${egStakeText(run.rw)}. ${sub}` : sub, company: n > 1 ? `${standing} of ${n} standing\n${egCompanyRows({ ...E, co })}` : '',
      run: runLine, dec: E.sg === 'rest' ? egNextCircleText(E) : dec.length ? `Decrees: ${dec.join(', ')}` : '', mark: marks.join(' - '),
    };
  }
  const c = E.call;
  if (!c || !me || !c.co.some((r) => r[0] === me)) return null;
  const phase = egPhase({ openedAt: c.op }, now), T = egTimes({ openedAt: c.op });
  if (phase === 'ended' || phase === 'deep' || phase === 'torn') return null;
  const mine = c.os === me;
  return {
    kicker: c.rh ? `${EG_TEXT.name} · Rehearsal` : EG_TEXT.name,
    title: mine ? t('eg.hud.breachOpening', 'Your breach is opening') : EG_TEXT.call(c.o || t('eg.hud.yourCompany', 'Your company')),
    count: '', countCls: '',
    line: phase === 'open' ? EG_TEXT.answer(ms(T.admitUntil - now)) : EG_TEXT.sealed(ms(T.openAt - now)),
    sub: phase === 'open' ? t('eg.hud.answerCall', 'Answer the call to step through.') : t('eg.hud.gatherAnswer', 'Gather your company. Answer the call once it opens.'),
    company: c.co.length > 1 ? `Company of ${c.co.length}` : '', run: '', dec: '', mark: '',
  };
}

export function egAskText(q, o) {
  if (q.startsWith('dec:')) { const fam = q.slice(4); return { title: `The next circle's ${FAMILY[fam] ?? fam} decree`, line: '', opts: o.map((id) => EG_DECREES[id]?.name ?? '?'), lines: o.map((id) => EG_DECREES[id]?.line ?? '') }; }
  if (q === 'bargain') return { title: t('eg.ask.bargainTitle', "Dagon's Bargain"), line: t('eg.ask.bargain', 'One more decree this circle. Each member who says yes gains a Reliquary.'), opts: ['No', 'Yes'] };
  if (q === 'respite') return { title: t('eg.ask.respiteTitle', 'Take a respite?'), line: t('eg.ask.respite', 'The rest lasts {min} more minutes, and the count holds.', { min: Math.round(EG_RESPITE_STEP_MS / 60_000) }), opts: ['No', 'Yes'] };
  if (q === 'ready') return { title: t('eg.ask.readyTitle', 'Ready to descend?'), line: '', opts: [t('eg.ask.notYet', 'Not yet'), 'Ready'] };
  return { title: q, line: '', opts: o.map(String) };
}
/**
 * @param {number} card
 * @param {number[][]} vs
 */
export function egCardCompletes(card, vs) {
  const V = card < 100 ? EG_VESTIGES[card] : null;
  if (!V || egRankOf(vs, V.key) > 0) return '';
  const had = (vs ?? []).filter(([id]) => EG_VESTIGES[id]?.fam === V.fam).length;
  if (had !== 2) return '';
  const C = EG_CAPSTONES[V.fam];
  return EG_PRES_TEXT.completes(EG_V_FAMILY_NAMES[V.fam], C.name, C.line);
}
export const egAccordDoes = (key) => { const A = EG_ACCORDS.find((x) => x.key === key); return A ? EG_PRES_TEXT.accordDoes(A.name, A.line) : ''; };
export function egPanelModel(E, me, now, voted = {}) {
  if (!E?.b || E.end) return null;
  if (!E.offer?.v?.length && !askingAt(E, now)) return null;
  return panelModelOf(E, me, now, voted);
}
function askingAt(E, now) {
  const as = E.as;
  if (as) for (let k = 0; k < as.length; k++) if (as[k][2] > now) return true;
  return false;
}
function panelModelOf(E, me, now, voted) {
  const run = me ? egRunOfMember(E, me) : null;
  const mates = (E.co ?? []).filter((c) => c[0] !== me).map((c) => [egMemberOf(E, c[0]), egRunOfMember(E, c[0]).vs]).filter(([m]) => m?.in && m.alive && !m.home).map(([m, vs]) => [m.name, vs]);
  const accord = (c) => { const told = new Set(); return egCardAccords(c, run?.vs ?? [], mates).map((a) => { const first = !told.has(a.key); told.add(a.key); return `${EG_PRES_TEXT.takesAccord(a.name, a.with)}${first ? ` ${egAccordDoes(a.key)}` : ''}`; }).join(' '); };
  const offer = E.offer?.v?.length ? { cards: E.offer.v.map((c, j) => ({ key: j + 1, card: c, ...egCardText(c, run?.vs ?? []), accord: accord(c), completes: egCardCompletes(c, run?.vs ?? []) })), n: E.offer.n, surplus: E.sp ?? 0 } : null;
  const asks = (E.as ?? []).filter((a) => a[2] > now).map(([q, o, until]) => ({ q, ...egAskText(q, o), left: until - now, mine: voted[q] ?? null, tally: E.tally?.[q] ?? [] }));
  if (!offer && !asks.length) return null;
  return { offer, asks };
}
export function egRecapModel(E, me, log, now, { whyText = '', board = '', why = E?.end ?? '' } = {}) {
  if (!E?.b) return null;
  const run = me ? egRunOfMember(E, me) : null;
  const t = E.wk ? Math.max(0, now - E.wk) : 0;
  const circles = [];
  for (const h of log ?? []) { const c = egCircleOfHall(h.h); (circles[c - 1] ??= []).push(h); }
  const band = E.h > 0 ? EG_BANDS[egHallOf(E.seed, E.h, E.geo ?? 0).band]?.name ?? '' : '';
  const others = (E.ms ?? []).filter((r) => r[0] !== me);
  const accords = [...new Set(others.flatMap((r) => egAccordsOf(run?.vs ?? [], r[6] ?? []).map((A) => A.name)))];
  const ds = new Map((E.ds ?? []).map((t) => [t[0], t])), dealt = [...ds.values()].reduce((a, t) => a + t[1], 0);
  return {
    b: E.b,
    title: `Hall ${E.h} · Redoubt ${E.rd} · ${band}`,
    time: ms(t), why: why ?? '',
    circles: circles.filter(Boolean).map((hs, j) => `Circle ${j + 1}: ${hs.map((h) => h.glyph).join(' ')}${hs.some((h) => h.fall) ? ' (a fall)' : ''}`),
    company: egCompanyRows(E),
    vestiges: (run?.vs ?? []).map(([id, r]) => `${EG_VESTIGES[id]?.name ?? ''} ${ROMAN[r]}`).concat(run && run.mast >= 100 ? [`${EG_M_BY_ID[run.mast]?.name ?? ''} (Mastery)`] : []),
    capstones: egResonance(run?.vs ?? []).map((f) => EG_CAPSTONES[f].name),
    reliquaries: run?.rel ?? 0,
    depth: { h: E.h, rd: E.rd, band }, whyText,
    strip: circles.map((hs, j) => (hs ? { c: j + 1, glyphs: hs.map((h) => h.glyph), lord: hs.find((h) => h.lordName)?.lordName ?? '', falls: hs.reduce((n, h) => n + (Number.isSafeInteger(h.falls) ? h.falls : h.fall ? 1 : 0), 0) } : null)).filter(Boolean),
    members: E.co.map((c) => {
      const [, name, n, alive, home, inn, wit, forsaken, falls, recall] = c;
      const t = ds.get(c[0]);
      return { numeral: ROMAN[n] ?? String(n), name, falls: falls ?? 0, recall: recall === 1 ? 'held' : 'spent', left: forsaken ? 'forsaken' : home ? 'home' : inn !== 1 ? 'away' : wit || !alive ? 'fallen' : 'standing',
        share: ds.size ? chartShare(t?.[1] ?? 0, dealt) : null, healed: ds.size ? t?.[2] ?? 0 : null };
    }),
    accords, opened: EG_OPEN_ENDS.includes(why) ? run?.rel ?? 0 : 0, board,
  };
}
export const EG_RECAPS_KEY = 'eg.recaps';
export const EG_RECAPS_KEPT = 5;
export const egRecapsKept = (store) => { try { const v = JSON.parse(store?.getItem?.(EG_RECAPS_KEY) ?? '[]'); return Array.isArray(v) ? v.slice(-EG_RECAPS_KEPT) : []; } catch { return []; } };
export function egRecapKeep(store, recap, at = Date.now()) {
  if (!recap) return egRecapsKept(store);
  const list = [...egRecapsKept(store), { ...recap, at }].slice(-EG_RECAPS_KEPT);
  try { store?.setItem?.(EG_RECAPS_KEY, JSON.stringify(list)); } catch { }
  return list;
}
export const egRecapMemberLine = (m, words) => `${m.numeral} ${m.name} - ${words.left[m.left] ?? m.left}, ${m.falls === 1 ? '1 fall' : `${m.falls} falls`}, ${words.recall[m.recall] ?? m.recall}`
  + (m.share != null && words.share ? ` - ${words.share(m.share)}${m.healed > 0 && words.healed ? `, ${words.healed(chartNumber(m.healed))}` : ''}` : '');
export function egRankText(n) {
  const k = Math.max(1, Math.floor(Number(n) || 1)), t = k % 100;
  return `${k}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] ?? 'th'}`;
}
export function egBoardLine(board) {
  if (!board || !Number.isSafeInteger(board.rank) || board.rank < 1) return '';
  if (board.k === 'descent' && EG_PRES_TEXT.boardBrackets[board.br]) return EG_PRES_TEXT.boardDescent(EG_PRES_TEXT.boardBrackets[board.br], egRankText(board.rank));
  if (board.k === 'depths') return EG_PRES_TEXT.boardDepths(egRankText(board.rank));
  return '';
}
export function egRecapBoardKeep(store, b, line) {
  const list = egRecapsKept(store);
  let i = list.length - 1;
  while (i >= 0 && list[i]?.b !== b) i--;
  if (i < 0 || !line || list[i].board === line) return list;
  list[i] = { ...list[i], board: line };
  try { store?.setItem?.(EG_RECAPS_KEY, JSON.stringify(list)); } catch { }
  return list;
}
export function egChartFell(E) {
  const C = E?.chart;
  if (!C?.dm?.length) return null;
  const nameOf = (sub) => (E.co ?? []).find((c) => c[0] === sub)?.[1] ?? '?';
  const healed = C.dm.some((t) => t[7] > 0);
  return { at: C.at, n: C.dm.length, dm: C.dm.map(([sub, l, d, x, h, b, f, hl]) => ({ n: nameOf(sub), l, d, x, h, b, f, ...(healed ? { hl } : {}) })) };
}

let root = null, parts = null, panel = null, panelKey = /** @type {any} */ (null);
const SHOWN = () => ({ vis: '', kicker: null, title: null, count: null, countCls: null, line: null, sub: null, company: null, run: null, dec: null, mark: null });
let shown = SHOWN();
const KEYS = ['kicker', 'title', 'count', 'line', 'sub', 'run', 'dec', 'mark', 'company'];

function ensureStyle(doc) {
  dressEgKit(doc);
  if (doc.getElementById && !doc.getElementById(EG_HUD_STYLE_ID)) {
    const st = doc.createElement('style');
    st.id = EG_HUD_STYLE_ID;
    st.textContent = EG_HUD_CSS;
    (doc.head ?? doc.body)?.append(st);
  }
}
function build(doc) {
  ensureStyle(doc);
  const part = (cls) => { const n = doc.createElement('div'); n.className = cls; return n; };
  root = part('eg-hud');
  root.setAttribute?.('aria-live', 'polite');
  parts = Object.fromEntries(KEYS.map((k) => [k, part(`eg-hud-${k}`)]));
  root.append(...KEYS.map((k) => parts[k]));
  (doc.body ?? doc.documentElement)?.append(root);
}

export function drawEgHud(model, { hidden = false, doc = globalThis.document } = {}) {
  const want = !hidden && !!model;
  if (!root) {
    if (!want || !doc?.createElement) return;
    build(doc);
  }
  const vis = want ? 'on' : 'off';
  if (vis !== shown.vis) { shown.vis = vis; root.style.display = want ? '' : 'none'; }
  if (!want || !model) return;
  for (const k of KEYS) { const v = model[k] ?? ''; if (v !== shown[k]) { shown[k] = v; parts[k].textContent = v; } }
  if (model.countCls !== shown.countCls) { shown.countCls = model.countCls; parts.count.className = `eg-hud-count${model.countCls ? ` ${model.countCls}` : ''}`; }
}
/**
 * @param {any} model
 * @param {{ hidden?: boolean, doc?: any, onPick?: (card: number) => void, onVote?: (q: string, y: number) => void, onSurplus?: (use: number) => void, onClose?: () => void, recap?: any, focus?: number, relShown?: number|null, words?: any, touch?: boolean }} [o]
 */
export function drawEgPanel(model, { hidden = false, doc = globalThis.document, onPick = () => {}, onVote = () => {}, onSurplus = () => {}, onClose = () => {}, recap = null, focus = -1, relShown = null, words = null, touch = false } = {}) {
  const want = !hidden && (!!model || !!recap);
  if (!want) { if (panel) { panel.remove?.(); panel = null; panelKey = null; } return; }
  if (!doc?.createElement) return;
  const same = panel && panelSame(panelKey, model, recap, focus, touch);
  const leftOf = (q) => model?.asks?.find((a) => a.q === q)?.left ?? 0;
  if (same) {
    for (const el of panel.querySelectorAll?.('[data-left]') ?? []) el.textContent = `${Math.ceil(leftOf(el.getAttribute('data-left')) / 1000)}s`;
    if (recap && relShown != null && words) for (const el of panel.querySelectorAll?.('[data-rel]') ?? []) el.textContent = words.recapReliquaries(relShown);
    return;
  }
  ensureStyle(doc);
  panel?.remove?.();
  panel = egEl(doc, 'div', 'eg-panel eg-win');
  panelKey = { model, recap, title: recap?.title ?? '', why: recap?.why ?? '', board: recap?.board ?? '', focus, touch };
  const offer = model?.offer ?? null;
  const head = recap ? (words?.recapHead ?? EG_PRES_TEXT.recapHead) : offer ? (offer.n > 1 ? EG_PANEL_TEXT.offerMany(offer.n) : EG_PANEL_TEXT.offer) : EG_PANEL_TEXT.word;
  panel.setAttribute?.('aria-label', head);
  const headChips = [];
  if (offer && !touch) headChips.push(egEl(doc, 'span', 'eg-k-chip', `${EG_PANEL_TEXT.keys} 1-${offer.cards.length}`));
  if (offer?.surplus > 0) headChips.push(egEl(doc, 'span', 'eg-k-chip blue', EG_PANEL_TEXT.surplus(offer.surplus)));
  panel.append(egHead(doc, head, { chips: headChips }));
  const body = egEl(doc, 'div', 'eg-k-body');
  const line = (text, cls = '') => egEl(doc, 'div', `eg-k-line${cls ? ` ${cls}` : ''}`, text);
  const row = (text) => { const r = egEl(doc, 'div', 'eg-k-row'); r.append(egEl(doc, 'span', 'eg-k-who', text)); return r; };
  if (recap && words) {
    const top = egSection(doc, '');
    const opened = line(words.recapReliquaries(relShown ?? recap.opened), 'eg-rel'); opened.setAttribute('data-rel', '1');
    top.append(line(words.recapDepth(recap.depth.h, recap.depth.rd, recap.depth.band), 'gold'), line(`${words.recapTime(recap.time)} - ${recap.whyText || recap.why}`, 'dim'), opened);
    if (recap.board) top.append(line(recap.board, 'gold'));
    body.append(top);
    if (recap.strip.length) {
      const sec = egSection(doc, EG_PANEL_TEXT.circles);
      for (const c of recap.strip) sec.append(row(`Circle ${c.c}: ${c.glyphs.join(' ')}${c.lord ? ` - ${c.lord}` : ''}${c.falls ? ` (${c.falls === 1 ? 'a fall' : `${c.falls} falls`})` : ''}`));
      body.append(sec);
    }
    const crew = egSection(doc, EG_PANEL_TEXT.company);
    for (const m of recap.members) crew.append(row(egRecapMemberLine(m, { left: words.recapLeft, recall: words.recapRecall, share: words.recapShare, healed: words.recapHealed })));
    body.append(crew);
    const held = [recap.vestiges.length ? `${EG_PANEL_TEXT.vestiges}: ${recap.vestiges.join(', ')}` : '', recap.capstones?.length ? `${words.recapCapstones}: ${recap.capstones.join(', ')}` : '',
      recap.accords.length ? `${words.recapAccords}: ${recap.accords.join(', ')}` : ''].filter(Boolean);
    if (held.length) { const sec = egSection(doc, EG_PANEL_TEXT.vestiges); for (const h of held) sec.append(line(h, 'blue')); body.append(sec); }
  } else if (recap) {
    const top = egSection(doc, '');
    for (const text of [recap.title, `Time: ${recap.time} - ${recap.why}`, `Reliquaries opened: ${recap.opened ?? 0}`, ...recap.circles, recap.company, recap.vestiges.length ? `Vestiges: ${recap.vestiges.join(', ')}` : '']) {
      if (text) { const p = line(text); p.style.whiteSpace = 'pre-line'; top.append(p); }
    }
    body.append(top);
  }
  if (offer) {
    const sec = egSection(doc, '');
    const tiles = egEl(doc, 'div', 'eg-k-tiles');
    for (const c of offer.cards) {
      const b = egEl(doc, 'button', `eg-k-tile${c.key - 1 === focus ? ' eg-focus' : ''}`);
      const name = egEl(doc, 'span', 'eg-k-tname');
      name.append(egEl(doc, 'span', 'eg-k-key', String(c.key)), egEl(doc, 'span', '', c.name));
      b.append(name, egEl(doc, 'span', 'eg-k-tline', c.line));
      if (c.completes) b.append(egEl(doc, 'span', 'eg-k-tline eg-cap', c.completes));
      if (c.accord) b.append(egEl(doc, 'span', 'eg-k-tline eg-accord', c.accord));
      b.addEventListener?.('click', () => onPick(c.card));
      tiles.append(b);
    }
    sec.append(tiles);
    if (offer.surplus > 0) {
      const acts = egEl(doc, 'div', 'eg-k-acts');
      for (const [use, label] of /** @type {[number, string][]} */ ([[0, EG_PANEL_TEXT.surplusCard(offer.surplus)], [1, EG_PANEL_TEXT.surplusReroll]])) {
        const b = egEl(doc, 'button', `eg-k-btn${focus === offer.cards.length + use ? ' eg-focus' : ''}`, label);
        b.addEventListener?.('click', () => onSurplus(use));
        acts.append(b);
      }
      sec.append(acts);
    }
    body.append(sec);
  }
  let at = offer ? offer.cards.length + (offer.surplus > 0 ? 2 : 0) : 0;
  for (const a of model?.asks ?? []) {
    const left = egEl(doc, 'span', 'eg-k-chip gold', `${Math.ceil(a.left / 1000)}s`); left.setAttribute('data-left', a.q);
    const sec = egSection(doc, a.title, [left]);
    if (a.line) sec.append(line(a.line, 'dim'));
    const base = at;
    const pick = (y, b) => { if (a.mine === y) { b.className += ' on'; b.setAttribute('aria-pressed', 'true'); } if (base + y === focus) b.className += ' eg-focus'; b.addEventListener?.('click', () => onVote(a.q, y)); return b; };
    if (a.lines) {
      const tiles = egEl(doc, 'div', 'eg-k-tiles');
      a.opts.forEach((label, y) => { const b = egEl(doc, 'button', 'eg-k-tile'); b.append(egEl(doc, 'span', 'eg-k-tname', label), egEl(doc, 'span', 'eg-k-tline', a.lines[y] ?? '')); tiles.append(pick(y, b)); });
      sec.append(tiles);
    } else {
      const acts = egEl(doc, 'div', 'eg-k-acts eg-votes');
      a.opts.forEach((label, y) => acts.append(pick(y, egEl(doc, 'button', 'eg-k-btn', label))));
      sec.append(acts);
    }
    at += a.opts.length;
    body.append(sec);
  }
  if (model?.asks?.length) body.append(line(EG_PANEL_TEXT.majority, 'dim'));
  panel.append(body);
  if (recap) { const dock = egEl(doc, 'div', 'eg-k-dock'); const b = egEl(doc, 'button', 'eg-k-btn eg-close', t('eg.recap.close', 'Close')); b.setAttribute('data-kind', 'primary'); b.addEventListener?.('click', () => onClose()); dock.append(b); panel.append(dock); }
  const noteText = recap ? (touch ? '' : EG_PANEL_TEXT.noteRecap) : touch ? t('eg.panel.noteTouch', 'Tap a card or a choice.') : EG_PANEL_TEXT.noteKeys;
  if (noteText) panel.append(egEl(doc, 'div', 'eg-k-foot', noteText));
  (doc.body ?? doc.documentElement)?.append(panel);
}

function panelSame(k, model, recap, focus, touch = false) {
  if (!k || k.focus !== focus || k.touch !== touch || !k.recap !== !recap) return false;
  if (recap && (k.title !== recap.title || k.why !== recap.why || k.board !== (recap.board ?? ''))) return false;
  const a = k.model, b = model;
  if (a === b) return true;
  if (!a || !b) return false;
  const oa = a.offer, ob = b.offer;
  if (!oa !== !ob) return false;
  if (oa) {
    if (oa.n !== ob.n || oa.surplus !== ob.surplus || oa.cards.length !== ob.cards.length) return false;
    for (let i = 0; i < oa.cards.length; i++) {
      const x = oa.cards[i], y = ob.cards[i];
      if (x.key !== y.key || x.card !== y.card || x.name !== y.name || x.line !== y.line || x.completes !== y.completes || x.accord !== y.accord) return false;
    }
  }
  const qa = a.asks ?? NO_ASKS, qb = b.asks ?? NO_ASKS;
  if (qa.length !== qb.length) return false;
  for (let i = 0; i < qa.length; i++) {
    const x = qa[i], y = qb[i];
    if (x.q !== y.q || x.title !== y.title || x.mine !== y.mine || x.opts.length !== y.opts.length) return false;
    for (let j = 0; j < x.opts.length; j++) if (x.opts[j] !== y.opts[j]) return false;
  }
  return true;
}
const NO_ASKS = Object.freeze([]);

export function destroyEgHud() {
  root?.remove?.(); panel?.remove?.();
  root = null; parts = null; panel = null; panelKey = null;
  shown = SHOWN();
}
