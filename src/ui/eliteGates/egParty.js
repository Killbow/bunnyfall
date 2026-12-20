// @ts-check
import { EG_ABSENT_TRIAL_MS } from '../../net/eliteGates/egLaw.js';
import { EG_PRES_TEXT } from './egBeats.js';
import { t } from '../textManager.js';

export const EG_NUMERALS = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']);
export const EG_ROW_SIGILS = Object.freeze({ 2: 'Fire-touched', 3: 'Frost-touched' });
export const EG_ROW_MARKS = Object.freeze({ witness: '◉', home: '∩', memento: '•', fall: '†', 2: '♨', 3: '❄' });
export const egFallsText = (n) => t('eg.row.falls', '{n, plural, one {# fall} other {# falls}}', { n });
export const EG_ROAD_NEAR_M = 6;

/**
 * @param {Map<string, number>} prev
 * @param {any} E
 * @param {string|null} me
 * @param {Set<string>} present
 * @param {number} now
 */
export function egAbsentStep(prev, E, me, present, now) {
  const out = new Map();
  for (const c of E?.co ?? []) {
    const [sub, , , alive, home, inn, wit, forsaken] = c;
    if (sub === me || alive !== 1 || home === 1 || inn !== 1 || wit === 1 || forsaken === 1 || present.has(sub)) continue;
    out.set(sub, prev.get(sub) ?? now);
  }
  return out;
}

export function egRoadOf(spec, x, y, z) {
  if (!spec?.fork) return null;
  let best = null, bd = EG_ROAD_NEAR_M;
  for (const s of [...(spec.steps ?? []), ...(spec.islands ?? [])]) {
    if (s.road !== 0 && s.road !== 1) continue;
    const d = Math.hypot(x - s.x, z - s.z) + Math.abs(y - (s.y ?? 0)) * 0.5;
    if (d < bd) { bd = d; best = s.road; }
  }
  return best;
}

/**
 * @param {any} E
 * @param {number} now
 * @param {{ absent?: Map<string, number>, roads?: Map<string, number|null> }} [o]
 */
export function egPartyRows(E, now, { absent = new Map(), roads = new Map() } = {}) {
  const rows = new Map();
  if (!E?.b) return rows;
  const split = new Set([...roads.values()].filter((r) => r === 0 || r === 1)).size > 1;
  const trial = E.sg === 'trial';
  for (const c of E.co ?? []) {
    const [sub, name, n, alive, home, , wit, forsaken, falls, recall] = c;
    const state = forsaken === 1 ? 'forsaken' : home === 1 ? 'home' : wit === 1 ? 'witness' : alive !== 1 ? 'fallen' : 'alive';
    const since0 = trial && state === 'alive' ? absent.get(sub) : undefined;
    const since = since0 != null ? Math.max(since0, E.hw > 0 ? E.hw : since0) : undefined;
    const left = since != null ? Math.max(0, EG_ABSENT_TRIAL_MS - Math.max(0, now - since)) : 0;
    const road = split ? roads.get(sub) ?? null : null;
    const sigils = [...new Set((E.fight?.mk ?? []).filter((m) => m[0] === sub && m[2] > now && EG_ROW_SIGILS[m[1]]).map((m) => m[1]))];
    const memento = (E.mm ?? []).some((q) => q[0] === sub), carries = (E.mm ?? []).some((q) => q[4] === sub);
    const row = {
      n, numeral: EG_NUMERALS[n] ?? String(n), state, recall: recall === 1, cracked: recall !== 1 && state === 'alive', memento, carries,
      absent: since != null ? { left, frac: Math.round((left / EG_ABSENT_TRIAL_MS) * 1000) / 1000 } : null,
      road: road === 0 ? EG_PRES_TEXT.highRoad : road === 1 ? EG_PRES_TEXT.lowRoad : '',
      sigils: sigils.map((k) => EG_ROW_SIGILS[k]), sigilKeys: sigils, label: '',
      falls: Number.isSafeInteger(falls) && falls > 0 ? falls : 0,
    };
    row.label = [`${row.numeral} ${name}`, state === 'alive' ? '' : state, row.falls ? egFallsText(row.falls) : '', row.cracked ? EG_PRES_TEXT.recallSpent : '', row.absent ? EG_PRES_TEXT.absent(Math.ceil(left / 1000)) : '', row.road, ...row.sigils].filter(Boolean).join(', ');
    rows.set(sub, row);
  }
  return rows;
}

/**
 * @param {Map<string, any>} rows
 * @param {{ tap?: Set<string>|null }} [o]
 */
export function egPartyDeco(rows, { tap = null } = {}) {
  const out = new Map();
  for (const [sub, r] of rows) {
    const cls = [r.state === 'witness' || r.state === 'fallen' ? 'eg-wit' : '', r.state === 'home' ? 'eg-home' : '', r.state === 'forsaken' ? 'eg-forsaken' : '', r.cracked ? 'eg-spent' : '', r.absent ? 'eg-absent' : '', tap?.has?.(sub) ? 'eg-tap' : ''].filter(Boolean).join(' ');
    const marks = [r.state === 'witness' ? EG_ROW_MARKS.witness : '', r.state === 'home' ? EG_ROW_MARKS.home : '', r.memento || r.carries ? EG_ROW_MARKS.memento : '', EG_ROW_MARKS.fall.repeat(r.falls ?? 0), ...r.sigilKeys.map((k) => EG_ROW_MARKS[k])].join('');
    out.set(sub, { num: r.numeral, cls, mark: marks, title: r.label, ring: r.absent ? r.absent.frac : null, where: r.road || null });
  }
  return out;
}

export const EG_PARTY_CSS = `
.dfparty-egn { flex: none; font-size: 11px; line-height: 1.2; color: #6f9dff; text-shadow: 2px 2px 0 rgba(0,0,0,0.85); font-variant-numeric: lining-nums tabular-nums; }
.dfparty-egn:empty, .dfparty-egm:empty { display: none; }
.dfparty-egm { flex: none; font-size: 11px; line-height: 1.2; color: #e8c473; }
.dfparty-card.eg-wit { opacity: .6; filter: grayscale(1); }
.dfparty-card.eg-home .dfparty-name { color: #e8c473; }
.dfparty-card.eg-forsaken { opacity: .5; }
.dfparty-card.eg-forsaken .dfparty-name { text-decoration: line-through; }
.dfparty-face { position: relative; }
.dfparty-egring { position: absolute; inset: -3px; border-radius: 50%; pointer-events: none; display: none;
  background: conic-gradient(#f0a030 calc(var(--eg-ring, 0) * 360deg), transparent 0); -webkit-mask: radial-gradient(closest-side, transparent 78%, #000 80%); mask: radial-gradient(closest-side, transparent 78%, #000 80%); }
.dfparty-card.eg-absent .dfparty-egring { display: block; }
.dfparty-card.eg-tap { pointer-events: auto; cursor: pointer; }
.dfparty-card.eg-spent .dfparty-face::after { content: '\\2726'; position: absolute; right: -3px; bottom: -4px; font-size: var(--ui-fs-xs, 12px); color: #c9a043; text-shadow: 1px 1px 0 #000;
  -webkit-mask: linear-gradient(115deg, #000 46%, transparent 47%, transparent 53%, #000 54%); mask: linear-gradient(115deg, #000 46%, transparent 47%, transparent 53%, #000 54%); }
`;
