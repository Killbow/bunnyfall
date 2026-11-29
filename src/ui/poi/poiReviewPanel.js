// @ts-check
import { t } from '../textManager.js';
import { POI_LIMITS, poiDocProblems } from '../../poi/poiLaw.js';
import { poiDiff } from '../../poi/poiDiff.js';
import { comparableRevs, compareRevisions, defaultPair } from '../../poi/poiRevCompare.js';
import { diffText, problemText, problemWhere, uncheckedRows } from '../../poi/poiText.js';
import { poiQueue, poiReview, poiHistory, poiRollback } from '../../poi/poiService.js';
import { agoText } from '../saveTile.js';
import { poiPayProblems } from '../../poi/poiTradeLaw.js';
import { isTextEntryTarget } from '../input.js';

/** @param {string} state */
export const revStateText = (state) => (state === 'draft' ? t('poi.editor.state.draft', 'draft')
  : state === 'submitted' ? t('poi.editor.state.submitted', 'sent for approval')
    : state === 'approved' ? t('poi.review.approved', 'approved')
      : state === 'rejected' ? t('poi.editor.state.rejected', 'sent back')
        : state === 'withdrawn' ? t('poi.review.withdrawn', 'withdrawn by builder')
          : String(state));

/** @param {{ doc?: Document, host: any, me: { handle: string | null, builder: boolean, approver: boolean }, act: (fn: (io: any) => Promise<any>) => Promise<any>, say: (text: string, kind?: string) => void, refusal: (r: any) => string, edit: any, facts: { check: (d: any, own: any[]) => { list: any[], checking: boolean, unchecked: boolean, unloaded: { path: string, passes: boolean }[] }, retry: () => void }, goTo: (place: any) => void, feed?: { refresh?: () => any } | null, now?: () => number, }} deps */
export function createPoiReview({ doc = document, host, me, act, say, refusal, edit, facts, goTo, feed = null, now = () => Date.now() / 1000 }) {
  const el = (tag, cls = '', text = null) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, onClick, cls = 'dfpoi-btn') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation?.(); onClick(); }); return b; };
  const swallow = (e) => e.stopPropagation?.();
  const box = () => { const d = el('div', 'dfpoi-dialog dfpoi-shelf'); for (const ty of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'touchstart']) d.addEventListener(ty, swallow); return d; };

  /** @type {any} */
  let dialog = null;
  let queue = null;
  let looking = null;
  let showing = 'after';
  let history = null;
  let puttingBack = null;
  let rolling = false;
  let more = false;
  const notes = new Map();
  const deciding = new Set();

  function close() {
    dialog?.remove?.(); dialog = null;
    if (looking) { edit.showAs(looking.id, undefined); looking = null; showing = 'after'; }
    history = null; puttingBack = null;
  }

  async function openQueue() {
    close();
    dialog = box();
    dialog.dataset.kind = 'queue';
    host.append(dialog);
    drawQueue();
    await refreshQueue();
  }
  async function refreshQueue() {
    const r = await act((i) => poiQueue(i));
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    queue = r.data.queue ?? [];
    more = !!r.data.more;
    drawQueue();
  }
  const lawOf = (d) => facts.check(d, poiPayProblems(d, poiDocProblems(d)));
  function drawQueue() {
    if (!dialog || dialog.dataset.kind !== 'queue') return;
    const rows = [el('div', 'dfpoi-h', t('poi.review.title', 'Approvals')), el('div', 'dfpoi-sub', t('poi.review.hint', 'Inspect each submission in the world, then approve it or send it back with a note.'))];
    const top = el('div', 'dfpoi-row');
    top.append(btn(t('poi.editor.refresh', 'Refresh'), () => refreshQueue()), btn(t('poi.review.close', 'Close'), () => close()));
    rows.push(top);
    if (!queue) rows.push(el('div', 'dfpoi-sub', t('poi.library.loading', 'Loading...')));
    else if (!queue.length) rows.push(el('div', 'dfpoi-ok', t('poi.review.none', 'No submissions are waiting for approval.')));
    else for (const item of queue) rows.push(queueRow(item));
    if (queue?.length && more) rows.push(el('div', 'dfpoi-sub', t('poi.review.more', 'More submissions are waiting. Review these to see the rest.')));
    dialog.replaceChildren(...rows);
  }
  function queueRow(item) {
    const r = el('div', 'dfpoi-review');
    const name = item.doc?.name ?? item.liveDoc?.name ?? item.id;
    const kind = item.kind === 'retire' ? t('poi.review.kindRetire', 'remove from the world') : item.liveDoc ? t('poi.review.kindChange', 'a change') : t('poi.review.kindNew', 'new');
    r.append(el('div', 'dfpoi-shelf-name', name), el('div', 'dfpoi-shelf-meta', t('poi.review.sent', '{kind} · by {author} · sent {ago}', { kind, author: item.author, ago: agoText(item.submittedAt, now()) })));
    if (item.stale) r.append(el('div', 'dfpoi-warn', t('poi.review.stale', 'Based on an older live revision. Approving it will overwrite changes made since then.')));
    const changes = poiDiff(item.liveDoc, item.kind === 'retire' ? null : item.doc);
    const list = el('div', 'dfpoi-sub');
    for (const c of changes) list.append(el('div', '', diffText(c)));
    if (!changes.length) list.append(el('div', '', t('poi.review.noChange', 'No differences from the live revision.')));
    r.append(el('div', 'dfpoi-h', t('poi.review.changes', 'Changes')), list);
    if (item.doc) {
      const { list: ps, checking, unchecked, unloaded } = lawOf(item.doc);
      r.append(el('div', 'dfpoi-h', t('poi.review.law', 'Checks')));
      if (unchecked) r.append(...uncheckedRows(item.doc, unloaded, el, btn, () => facts.retry()));
      else if (!ps.length) r.append(el('div', checking ? 'dfpoi-sub' : 'dfpoi-ok', checking ? t('poi.editor.checking', 'Checking models and pictures...') : t('poi.review.lawOk', 'No problems found.')));
      for (const p of ps.slice(0, 12)) { const where = problemWhere(p.path, item.doc); r.append(el('div', 'dfpoi-problem', where ? `${where}: ${problemText(p)}` : problemText(p))); }
    }
    const acts = el('div', 'dfpoi-row');
    const mine = looking?.id === item.id && looking.rev === item.rev;
    acts.append(btn(t('poi.review.look', 'View in world'), () => look(item)));
    if (mine) {
      const toggle = btn(showing === 'after' ? t('poi.review.showBefore', 'Show live version') : t('poi.review.showAfter', 'Show submission'), () => flip());
      acts.append(toggle, el('span', 'dfpoi-chip', showing === 'after' ? t('poi.review.showingAfter', 'showing: submission') : t('poi.review.showingBefore', 'showing: live version')));
    }
    const note = el('textarea');
    note.maxLength = POI_LIMITS.note; note.placeholder = t('poi.review.notePlaceholder', 'Note for the builder (required when sending back)');
    note.value = notes.get(`${item.id}:${item.rev}`) ?? '';
    note.addEventListener('input', () => notes.set(`${item.id}:${item.rev}`, note.value));
    const decide = el('div', 'dfpoi-row');
    const approve = btn(t('poi.review.approve', 'Approve'), () => decideOn(item, 'approve', note.value)), reject = btn(t('poi.review.reject', 'Send back'), () => decideOn(item, 'reject', note.value));
    approve.disabled = reject.disabled = deciding.has(`${item.id}:${item.rev}`);
    decide.append(approve, reject);
    r.append(acts, note, decide);
    return r;
  }
  function look(item) {
    const id = item.id;
    if (item.kind !== 'retire' && edit.has(id) && edit.dirty(id)) { say(t('poi.review.openDirty', 'You have this POI open with changes: save or close it first.'), 'bad'); return; }
    if (looking && looking.id !== id) edit.showAs(looking.id, undefined);
    if (item.kind !== 'retire') {
      if (edit.has(id)) edit.close(id);
      edit.open(id, { doc: structuredClone(item.doc), base: item.liveRev ?? null, rev: item.rev, state: 'submitted' });
      edit.select({ id, part: null });
    }
    looking = { id, rev: item.rev, before: item.liveDoc, after: item.kind === 'retire' ? null : item.doc };
    showing = 'after';
    edit.showAs(id, looking.after ? undefined : null);
    goTo((looking.after ?? looking.before).place);
    drawQueue();
  }
  function flip() {
    if (!looking) return;
    showing = showing === 'after' ? 'before' : 'after';
    const d = showing === 'after' ? looking.after : looking.before;
    edit.showAs(looking.id, d ? (showing === 'after' ? undefined : d) : null);
    drawQueue();
  }
  function endLook(item) {
    if (looking?.id !== item.id) return;
    edit.showAs(item.id, undefined);
    if (edit.has(item.id) && !edit.dirty(item.id) && edit.entryOf(item.id)?.state === 'submitted') edit.close(item.id);
    looking = null; showing = 'after';
  }
  async function decideOn(item, verdict, note) {
    const key = `${item.id}:${item.rev}`;
    // A second press while a word is out sends nothing, so two verdicts never race.
    if (deciding.has(key)) return;
    const word = note.trim();
    if (verdict === 'reject' && !word) { say(t('poi.review.needWord', 'Add a note for the builder explaining why you are sending it back.'), 'bad'); return; }
    deciding.add(key);
    drawQueue();
    let r;
    // The document's hash rides with the verdict, so a submission changed since it was listed is refused.
    try { r = await act((i) => poiReview(i, item.id, item.rev, verdict, word || null, item.docSha ?? null)); } finally { deciding.delete(key); }
    if (!r) { drawQueue(); return; }
    if (!r.ok) {
      say(refusal(r), 'bad');
      if (r.error === 'poi-changed' || r.error === 'poi-state') { endLook(item); await refreshQueue(); } else drawQueue();
      return;
    }
    const name = item.doc?.name ?? item.liveDoc?.name ?? item.id;
    say(verdict === 'approve' ? t('poi.review.approvedName', 'Approved: {name}. It is now live in the world.', { name }) : t('poi.review.rejectedName', 'Sent back: {name}.', { name }));
    notes.delete(key);
    endLook(item);
    feed?.refresh?.();
    await refreshQueue();
  }

  async function openHistory(id) {
    close();
    dialog = box();
    dialog.dataset.kind = 'history';
    host.append(dialog);
    history = { id, h: null, pair: null };
    drawHistory();
    await loadHistory(id);
  }
  async function loadHistory(id) {
    const r = await act((i) => poiHistory(i, id));
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    if (history?.id === id) { history.h = r.data; history.pair = keptPair(r.data, history.pair); drawHistory(); }
  }
  function drawHistory() {
    if (!dialog || dialog.dataset.kind !== 'history' || !history) return;
    const h = history.h;
    const named = h?.revs?.slice().reverse().find((x) => x.doc)?.doc?.name ?? history.id;
    const rows = [el('div', 'dfpoi-h', t('poi.review.historyTitle', 'History: {name}', { name: named })), btn(t('poi.review.close', 'Close'), () => close())];
    if (!h) rows.push(el('div', 'dfpoi-sub', t('poi.library.loading', 'Loading...')));
    else { rows.push(...compareRows(h)); for (const rev of [...h.revs].reverse()) rows.push(historyRow(h, rev)); }
    dialog.replaceChildren(...rows);
  }
  function keptPair(h, pair) {
    const revs = new Set(comparableRevs(h).map((x) => x.rev));
    return pair && revs.has(pair.from) && revs.has(pair.to) ? pair : defaultPair(h);
  }
  function compareRows(h) {
    const pair = history?.pair;
    if (!pair) return [];
    const options = comparableRevs(h).map((x) => [x.rev, x.kind === 'retire' || x.kind === 'rollback' ? t('poi.review.rev', 'Revision {rev}: {what}', { rev: x.rev, what: x.kind === 'retire' ? t('poi.review.kindRetire', 'remove from the world') : t('poi.review.kindRollback', 'restore revision {rev}', { rev: x.base }) })
      : t('poi.review.compareRev', 'Revision {rev} ({state})', { rev: x.rev, state: revStateText(x.state) })]);
    const pick = (side) => {
      const s = el('select');
      s.dataset.side = side;
      for (const [rev, text] of options) { const o = el('option', '', text); o.value = String(rev); if (rev === pair[side]) o.selected = true; s.append(o); }
      s.value = String(pair[side]);
      s.addEventListener('change', () => { if (history) { history.pair = { ...history.pair, [side]: Number(s.value) }; drawHistory(); } });
      for (const ty of ['keydown', 'keyup']) s.addEventListener(ty, swallow);
      return s;
    };
    const head = el('div', 'dfpoi-row');
    head.append(el('span', '', t('poi.review.compareFrom', 'From')), pick('from'), el('span', '', t('poi.review.compareTo', 'to')), pick('to'));
    const changes = compareRevisions(h, pair.from, pair.to) ?? [];
    const list = el('div', 'dfpoi-sub dfpoi-compare');
    if (pair.from === pair.to) list.append(el('div', '', t('poi.review.compareSame', 'Pick two different revisions.')));
    else if (!changes.length) list.append(el('div', '', t('poi.review.compareNone', 'No differences between these revisions.')));
    for (const c of changes) list.append(el('div', '', diffText(c)));
    return [el('div', 'dfpoi-h', t('poi.review.compare', 'Compare two revisions')), head, list];
  }
  function historyRow(h, rev) {
    const r = el('div', 'dfpoi-review');
    const live = rev.rev === h.liveRev;
    const what = rev.kind === 'retire' ? t('poi.review.kindRetire', 'remove from the world')
      : rev.kind === 'rollback' ? t('poi.review.kindRollback', 'restore revision {rev}', { rev: rev.base })
        : rev.doc?.name ?? '';
    r.append(el('div', 'dfpoi-shelf-name', t('poi.review.rev', 'Revision {rev}: {what}', { rev: rev.rev, what })));
    r.append(el('div', 'dfpoi-shelf-meta', t('poi.review.revMeta', '{state} · by {author} · {ago}', { state: revStateText(rev.state), author: rev.author, ago: agoText(rev.at, now()) })));
    if (live) r.append(el('div', 'dfpoi-ok', t('poi.review.live', 'In the world now.')));
    if (rev.reviewer) r.append(el('div', 'dfpoi-sub', rev.note ? t('poi.review.word', '{reviewer}: {note}', { reviewer: rev.reviewer, note: rev.note }) : t('poi.review.decidedBy', 'Reviewed by {reviewer}.', { reviewer: rev.reviewer })));
    const acts = el('div', 'dfpoi-row');
    if (rev.doc) acts.append(btn(t('poi.review.openRev', 'Open revision'), () => openRevision(h, rev)));
    if (me.approver && rev.state === 'approved' && !live && rev.kind === 'doc' && rev.doc) {
      const b = btn(puttingBack === rev.rev ? t('poi.review.putBackSure', 'Restore this revision?') : t('poi.review.putBack', 'Restore revision'), () => putBack(h, rev));
      b.disabled = rolling;
      acts.append(b);
    }
    r.append(acts);
    return r;
  }
  function openRevision(h, rev) {
    if (edit.has(h.id) && edit.dirty(h.id)) { say(t('poi.review.openDirty', 'You have this POI open with changes: save or close it first.'), 'bad'); return; }
    if (edit.has(h.id)) edit.close(h.id);
    const live = h.revs.find((x) => x.rev === h.liveRev)?.doc ?? null;
    edit.open(h.id, { doc: structuredClone(rev.doc), saved: live, base: h.liveRev ?? null, rev: null, state: h.liveRev ? 'live' : 'draft' });
    edit.select({ id: h.id, part: null });
    close();
    goTo(rev.doc.place);
    say(t('poi.review.opened', 'Opened revision {rev}. Save it as a draft to send it again.', { rev: rev.rev }));
  }
  async function putBack(h, rev) {
    if (puttingBack !== rev.rev) { puttingBack = rev.rev; drawHistory(); return; }
    puttingBack = null;
    rolling = true;
    drawHistory();
    let r;
    try { r = await act((i) => poiRollback(i, h.id, rev.rev)); } finally { rolling = false; }
    if (!r) { drawHistory(); return; }
    if (!r.ok) { say(refusal(r), 'bad'); drawHistory(); return; }
    say(t('poi.review.putBackDone', 'Revision {rev} is live in the world again.', { rev: rev.rev }));
    feed?.refresh?.();
    await loadHistory(h.id);
  }

  function learned() {
    if (dialog?.dataset.kind !== 'queue') return;
    const a = doc.activeElement;
    // A word being typed keeps its field, and the queue is drawn again at the next act.
    if (isTextEntryTarget(a) && dialog.contains?.(a)) return;
    drawQueue();
  }

  return {
    openQueue: () => openQueue(),
    learned,
    openHistory: (id) => openHistory(id),
    close,
    dialog: () => dialog,
    queue: () => queue,
    looking: () => looking,
  };
}
