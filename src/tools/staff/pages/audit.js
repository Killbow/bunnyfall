// The audit log: everything staff did, in words. Filter by who did it, what, and to whom; looks (reads) hidden
// unless asked; older pages load on demand. Kept 30 days by the server.
import { h, put, call, saveFile } from '../core.js';
import { actWords, isReadAct, ACT_WORDS, detailWords, when } from '../fmt.js';
import { card, chip, stamp, table, load, sel, moreButton } from '../ui.js';
import { who } from '../readable.js';
import { page } from '../nav.js';
import { charChooser } from '../pickers.js';

page({
  key: 'audit', label: 'Audit log', nav: true, owner: true, hint: 'Everything staff did, filterable, last 30 days',
  draw(root, arg) {
    let reads = false;
    const out = h('div');
    const act = sel([['', 'Every act'], ...Object.keys(ACT_WORDS).filter((a) => !isReadAct(a)).sort().map((a) => /** @type {[string, string]} */ ([a, actWords(a)]))]);
    const target = charChooser(null);
    const readsBox = h('input', { type: 'checkbox' });
    /** @type {any[]} */ let rows = [];
    const body = () => ({ limit: 200, ...(act.value ? { act: act.value } : {}), ...(target.get() ? { target: target.get().account.id } : arg ? { target: arg } : {}) });
    const draw = (/** @type {any} */ j) => {
      rows = j.rows ?? [];
      const view = () => {
        const shown = rows.filter((r) => reads || !isReadAct(r.act));
        return h('div', null, table(shown, [
          { key: 'at', label: 'When', show: (r) => stamp(r.at), title: (r) => when(r.at) },
          { key: 'actorName', label: 'Staff', show: (r) => h('span', null, r.actorName ?? '?', r.role && r.role !== 'admin' ? h('span', { class: 'dim small' }, ` ${r.role}`) : null) },
          { key: 'act', label: 'Did', get: (r) => actWords(r.act) },
          { key: 'target', label: 'To', show: (r) => (r.target || typeof r.detail?.to === 'string' ? who(r.target ?? r.detail.to, r.detail?.name ?? '') : '') },
          { key: 'detail', label: 'Detail', get: (r) => detailWords(r.detail), title: (r) => (r.detail ? JSON.stringify(r.detail) : '') },
          { key: 'outcome', label: '', show: (r) => (r.outcome && r.outcome !== 'ok' ? chip(r.outcome, 'bad') : '') },
        ], { empty: 'Nothing matches.', max: 2000 }),
        rows.length && rows.length % 200 === 0 ? moreButton(async () => {
          const more = await call('/v1/staff/audit', { ...body(), before: rows[rows.length - 1].id });
          rows.push(...(more.rows ?? [])); put(out, view());
        }) : null);
      };
      return view();
    };
    const run = () => load(out, () => call('/v1/staff/audit', body(), { keep: 10_000 }), draw);
    readsBox.onchange = () => { reads = readsBox.checked; load(out, async () => ({ rows }), draw); };
    act.onchange = run;
    root.append(card('Audit log', [h('div', { class: 'row filters' }, act, h('div', { class: 'grow' }, target.el), h('label', { class: 'dim' }, readsBox, ' show looks too'),
      h('button', { onclick: run }, 'Apply'), h('button', { class: 'ghost', onclick: () => saveFile('staff-audit.json', JSON.stringify(rows, null, 1), 'application/json') }, 'Download')), out],
    { sub: 'Every staff act of the last 30 days. Looks (opening a player, reading a list) are hidden unless ticked.' }));
    run();
  },
});
