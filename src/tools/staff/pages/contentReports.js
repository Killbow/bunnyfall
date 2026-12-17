// RP10: reports on books, notes, POIs and adventures (server-account/src/contentReports.js): what was reported, how
// often, by whom it was made, and the moderator's Unpublish, Restore and Dismiss, each audited by the service.
import { h, call, why, toast } from '../core.js';
import { ago } from '../fmt.js';
import { chip, table, load, confirmAct } from '../ui.js';
import { who } from '../readable.js';
import { page } from '../nav.js';

const ACT_WORDS = Object.freeze({ unpublish: ['Unpublish', 'Players stop seeing it at once.'], restore: ['Restore', 'Players see it again, and its reports are cleared.'], dismiss: ['Dismiss', 'The reports are cleared; it stays as it is.'] });

page({
  key: 'content', label: 'Content reports', nav: true, hint: 'Reported player books, notes, POIs and adventures: unpublish, restore or dismiss',
  draw(root) {
    const box = h('div', { class: 'card' });
    root.append(box);
    const again = () => load(box, () => call('/v1/staff/content', {}, { fresh: true }), (j) => table(j.reports ?? [], [
      { key: 'kind', label: 'Kind', show: (r) => chip(r.kind) },
      { key: 'title', label: 'What', get: (r) => r.title ?? String(r.id) },
      { key: 'byName', label: 'Made by', show: (r) => (r.by ? who(r.by, r.byName || r.by) : '') },
      { key: 'reports', label: 'Reports', cls: 'num' },
      { key: 'shown', label: 'Shown', show: (r) => (r.gone ? chip('gone', 'warn') : r.shown === false ? chip('hidden', 'bad') : r.shown ? chip('shown') : '') },
      { key: 'last', label: 'Last report', show: (r) => ago(r.last) },
      { key: 'x', label: '', sort: false, show: (r) => h('div', { class: 'row' }, ...['unpublish', 'restore', 'dismiss'].map((act) => h('button', { class: `small${act === 'unpublish' ? '' : ' ghost'}`, onclick: async () => {
        if (!await confirmAct(`${ACT_WORDS[act][0]} this ${r.kind}?`, ACT_WORDS[act][1], { label: ACT_WORDS[act][0], danger: act === 'unpublish' })) return;
        const res = await call('/v1/staff/content/act', { kind: r.kind, id: r.id, act });
        if (res.error) { toast(why(res), true); return; }
        toast('Done.'); again();
      } }, ACT_WORDS[act][0]))) },
    ], { empty: 'No content reports.' }));
    again();
  },
});
