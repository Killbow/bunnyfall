// @ts-check
import { EG_TEXT, EG_BANDS, EG_DECREES, egBandOfHall, egStartHall } from '../../net/eliteGates/egLaw.js';
import { egMayStart, egWagerOf, egWagerTakes, EG_WAGER_MAX } from '../../net/eliteGates/egStartLaw.js';
import { EG_BOARD_TEXT } from './egBoardWindow.js';
import { t } from '../textManager.js';

export const EG_START_TICK = '+';
export const EG_START_CROSS = 'x';
export const EG_WAGER_FAMILY_WORDS = Object.freeze({ blows: 'the blows', legion: 'the legion', ground: 'the ground', covenant: 'the Covenant', lord: 'the lord' });

export function egStartName(ew) {
  if (!(Number.isSafeInteger(ew) && ew > 0)) return EG_TEXT.startHall;
  const band = EG_BANDS[egBandOfHall(egStartHall(ew))].name;
  return EG_TEXT.startRedoubt(ew, band.replace(/^The /, 'the '));
}
export const egNamesText = (names) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** @param {{ keys: number, me: string, members: { sub: string, name: string }[], starts: Record<string, number[]|null>, rehearsal?: boolean, questDue?: boolean, wager?: number[], board?: boolean }} o */
export function egStartRows({ keys, me, members, starts, rehearsal = false, questDue = false, wager = [], board = false }) {
  const rows = [];
  const party = members?.length ? members : [{ sub: me, name: '' }];
  rows.push({ kind: 'info', label: keys > 0 ? EG_TEXT.stake(keys) : EG_TEXT.noKeys });
  if (questDue) rows.push({ kind: 'info', label: EG_TEXT.questDue });
  if (keys > 0) {
    const mine = Array.isArray(starts?.[me]) ? /** @type {number[]} */ (starts[me]) : [0];
    for (const ew of mine.includes(0) ? mine : [...mine, 0]) {
      const can = party.map((m) => Array.isArray(starts?.[m.sub]) && egMayStart(starts[m.sub], ew));
      const marks = party.length > 1 ? ` [${can.map((c) => (c ? EG_START_TICK : EG_START_CROSS)).join('')}]` : '';
      rows.push({ kind: 'start', label: `${egStartName(ew)}${marks}`, ew, missing: party.filter((_, i) => !can[i]).map((m) => m.name || t('egStart.companion', 'a companion')) });
    }
    rows.push({ kind: 'wager', label: EG_TEXT.wager(wager.map((id) => EG_DECREES[id]?.name).filter(Boolean).join(', ')) });
  }
  if (rehearsal) rows.push({ kind: 'rehearse', label: EG_TEXT.rehearsal });
  if (board) rows.push({ kind: 'board', label: EG_BOARD_TEXT.title });
  return rows;
}

export function egWagerRows(wager = []) {
  const held = new Set(wager);
  return [...EG_DECREES.map((d) => ({ kind: 'decree', id: d.id, label: `${held.has(d.id) ? '* ' : ''}${d.name} - ${EG_WAGER_FAMILY_WORDS[d.fam] ?? d.fam}` })), { kind: 'done', label: EG_TEXT.wagerDone }];
}

/**
 * @param {number[]} wager
 * @param {number} id
 */
export function egWagerToggle(wager, id) {
  if (wager.includes(id)) return { wager: wager.filter((x) => x !== id), why: null };
  if (egWagerTakes(wager, id)) return { wager: /** @type {number[]} */ (egWagerOf([...wager, id])), why: null };
  return { wager, why: wager.length >= EG_WAGER_MAX ? EG_TEXT.wagerFull : EG_TEXT.wagerFamily };
}

/**
 * @param {(win: any) => void} show
 * @param {(o: { rows: string[], onYes: () => void, onNo: () => void }) => any} makeBox
 */
export function egStartAsk(show, makeBox) {
  return (lines, onYes, onNo, onGone = () => {}) => {
    const box = makeBox({ rows: lines, onYes, onNo });
    const dispose = typeof box.dispose === 'function' ? box.dispose.bind(box) : () => {};
    box.dispose = () => { dispose(); if (!box.done) { box.done = true; onGone(); } };
    show(box);
  };
}

/** @param {{ ready: () => boolean, makeList: (labels: string[], onPick: (i: number) => void, onCancel: () => void) => any, slot: { top: () => any, mount: (w: any) => any, close: (w: any) => void } }} deps */
export function egStartListDoors({ ready, makeList, slot }) {
  return {
    openList(labels, onPick, onCancel) {
      if (!ready()) { Promise.resolve().then(onCancel); return null; }
      const top = slot.top();
      if (top?.done) slot.close(top);
      const win = makeList(labels, onPick, onCancel);
      const dispose = typeof win.dispose === 'function' ? win.dispose.bind(win) : () => {};
      win.dispose = () => { dispose(); if (!win.done) { win.done = true; onCancel(); } };
      if (slot.mount(win)) return win;
      Promise.resolve().then(onCancel);
      return null;
    },
    closeList(win) { if (win) slot.close(win); },
  };
}

/** @param {{ keys: number, me: string, members: { sub: string, name: string }[], starts: Record<string, number[]|null>, rehearsal?: boolean, questDue?: boolean, openList: (labels: string[], onPick: (i: number) => void, onCancel: () => void) => any, closeList: (handle: any) => void, ask: (lines: string[], onYes: () => void, onNo: () => void, onGone?: () => void) => void, say?: (text: string) => void, onChoose: (c: { ew: number, wg: number[], rh: boolean }) => void, onCancel?: () => void, board?: ((onClosed: () => void) => any) | null, panel?: { open: (o: any) => any } | null }} o */
export function openEgStartWindow(o) {
  if (o.panel) { const p = o.panel.open(o); if (p) return p; }
  let wager = [], handle = null, view = 'main', done = false, rows = [];
  const say = o.say ?? (() => {});
  const shut = () => { const h = handle; handle = null; if (h) o.closeList(h); };
  function choose(c) {
    if (done) return;
    done = true;
    shut();
    o.onChoose(c);
  }
  function showMain() {
    view = 'main';
    rows = egStartRows({ ...o, wager, board: typeof o.board === 'function' });
    handle = o.openList(rows.map((r) => r.label), pickMain, cancel);
  }
  function showWager() {
    view = 'wager';
    rows = egWagerRows(wager);
    handle = o.openList(rows.map((r) => r.label), pickWager, () => { shut(); if (!done) showMain(); });
  }
  function cancel() { if (done) return; done = true; shut(); o.onCancel?.(); }
  function pickMain(i) {
    const r = rows[i];
    if (done || !r) return;
    if (r.kind === 'rehearse') { choose({ ew: 0, wg: [], rh: true }); return; }
    if (r.kind === 'wager') { shut(); showWager(); return; }
    if (r.kind === 'board') { shut(); let back = false; const again = () => { if (!back && !done) { back = true; showMain(); } }; if (!o.board(again)) again(); return; }
    if (r.kind !== 'start') { shut(); showMain(); return; }
    if (!r.missing.length) { choose({ ew: r.ew, wg: [...wager], rh: false }); return; }
    shut();
    o.ask([EG_TEXT.without(egNamesText(r.missing))], () => choose({ ew: r.ew, wg: [...wager], rh: false }), () => { if (!done) showMain(); }, cancel);
  }
  function pickWager(i) {
    const r = rows[i];
    if (done || !r) return;
    shut();
    if (r.kind === 'done') { showMain(); return; }
    const t = egWagerToggle(wager, r.id);
    wager = t.wager;
    if (t.why) say(t.why);
    showWager();
  }
  showMain();
  return {
    close() { if (!done) { done = true; shut(); } },
    state: () => ({ view, wager: [...wager], done, rows: rows.map((r) => r.label) }),
  };
}
