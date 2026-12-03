// Moderation pages: Reports (open cases, from staffReports.js), Sanctions (who is banned, frozen, muted, held, with a
// one-click lift), and the Watch list with its activity feed (logins, big trades and sales, reports).
import { h, put, call, why, toast, rid } from '../core.js';
import { ago, when, pretty, gold, num } from '../fmt.js';
import { card, chip, stamp, table, tabs, empty, load, confirmAct, moreButton } from '../ui.js';
import { who } from '../readable.js';
import { allChars, loadChars, patchAccount } from '../store.js';
import { page, openAccount, go } from '../nav.js';
import { reportsView } from '../../staffReports.js';
import { charChooser } from '../pickers.js';
import { dialog } from '../ui.js';

/** Lift something with a question first. @param {string} title @param {string} path @param {any} body @param {string} done @param {() => void} again @param {Record<string, any>} [flags] */
async function lift(title, path, body, done, again, flags) {
  if (!await confirmAct(title, 'They are told at once if they are playing.', { label: 'Lift', danger: false })) return;
  const j = await call(path, body);
  if (j.error) { toast(why(j), true); return; }
  if (flags) patchAccount(body.target, flags);
  toast(done); again();
}

page({
  key: 'reports', label: 'Reports', nav: true, hint: 'Open chat reports: read what was said, dismiss, mute or ban',
  draw(root) {
    const box = h('div', { class: 'card' });
    root.append(box);
    reportsView(box, { h, call, toast, why, ago, when, rid, openAccount: (id) => openAccount(id), confirm: confirmAct });
  },
});

page({
  key: 'sanctions', label: 'Sanctions', nav: true, admin: true, hint: 'Banned, frozen, muted players and trade holds, with lift buttons',
  draw(root) {
    const box = h('div', { class: 'card' });
    root.append(box);
    tabs(box, [
      ['banned', 'Banned', function banned(out) {
        load(out, () => call('/v1/staff/banned', {}, { fresh: true, keep: 10_000 }), (j) => table(j.banned ?? [], [
          { key: 'name', label: 'Player', show: (r) => who(r.id, r.name) }, { key: 'banReason', label: 'Reason' },
          { key: 'bannedUntil', label: 'Until', show: (r) => (r.banForever ? chip('forever', 'bad') : h('span', { title: when(r.bannedUntil) }, ago(r.bannedUntil))) },
          { key: 'bannedBy', label: 'By', get: (r) => r.bannedBy ?? '' }, { key: 'bannedAt', label: 'Since', show: (r) => (r.bannedAt ? stamp(r.bannedAt) : '') },
          { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small', onclick: () => lift(`Unban ${r.name}`, '/v1/staff/unban', { target: r.id }, 'Unbanned.', () => banned(out), { banned: false }) }, 'Unban') },
        ], { empty: 'Nobody is banned.' }));
      }],
      ['frozen', 'Frozen', function frozen(out) {
        load(out, () => call('/v1/staff/freezes', {}, { fresh: true, keep: 10_000 }), (j) => table(j.freezes ?? [], [
          { key: 'name', label: 'Player', show: (r) => who(r.target, r.name) }, { key: 'reason', label: 'Reason' },
          { key: 'until', label: 'Until', show: (r) => (r.frozen ? h('span', { title: when(r.until) }, ago(r.until)) : chip('ended')) },
          { key: 'by', label: 'By' }, { key: 'live', label: '', show: (r) => [r.live ? null : chip('not in the game yet', 'warn'), r.chat?.waiting ? chip('chat waiting', 'warn') : null] },
          { key: 'x', label: '', sort: false, show: (r) => h('div', { class: 'row' }, h('button', { class: 'small ghost', onclick: () => go('inbox', r.target) }, 'Chat'),
            r.frozen ? h('button', { class: 'small', onclick: () => lift(`Unfreeze ${r.name}`, '/v1/staff/unfreeze', { target: r.target }, 'Unfrozen.', () => frozen(out), { frozen: false }) }, 'Unfreeze') : null) },
        ], { empty: 'Nobody is frozen.' }));
      }],
      ['muted', 'Muted', function muted(out) {
        load(out, () => loadChars(true).then(() => ({ ok: true })), () => {
          const seen = new Set(), rows = [];
          for (const c of allChars()) if (c.muted && !seen.has(c.account.id)) { seen.add(c.account.id); rows.push(c); }
          return table(rows, [{ key: 'name', label: 'Player', get: (c) => c.account.name, show: (c) => who(c.account.id, c.account.name) },
            { key: 'x', label: '', sort: false, show: (c) => h('button', { class: 'small', onclick: () => lift(`Unmute ${c.account.name}`, '/v1/staff/mute', { target: c.account.id, minutes: 0, click: rid() }, 'Unmuted.', () => muted(out), { muted: false }) }, 'Unmute') }],
          { empty: 'Nobody is muted.' });
        });
      }],
      ['holds', 'Trade holds', (out) => load(out, () => call('/v1/staff/trade-holds', {}, { keep: 10_000 }), (j) => table(j.characters ?? [], [
        { key: 'name', label: 'Character', show: (r) => who(r.id, r.name) }, { key: 'account', label: 'Player', get: (r) => r.account?.name ?? '' },
        { key: 'held', label: 'Held by', get: (r) => pretty(r.held ?? '') }, { key: 'why', label: 'Why', get: (r) => (r.why ?? []).join('; ') },
        { key: 'wealth', label: 'Wealth', show: (r) => gold(r.wealth), cls: 'num' }, { key: 'since', label: 'Since', show: (r) => (r.since ? stamp(r.since) : '') },
        { key: 'level', label: '', show: (r) => chip(r.level, r.level === 'high' ? 'bad' : r.level === 'medium' ? 'warn' : '') }], { empty: 'No trade holds.', onRow: (r) => go('char', r.id) }))],
    ]);
  },
});

page({
  key: 'watch', label: 'Watch list', nav: true, hint: 'Players you watch and what they did: logins, big trades and sales, reports',
  draw(root) {
    const list = h('div'), feed = h('div');
    const add = () => {
      const pick = charChooser(null);
      dialog('Watch a player', 'You see their logins, big trades and sales, and reports against them here. Watched players get a tag over their head in game.', [pick.el], { label: 'Watch', run: async () => {
        const c = pick.get();
        if (!c) return 'Pick someone.';
        const j = await call('/v1/staff/watch/add', { target: c.account.id });
        if (j.error) return why(j);
        toast(`Watching ${c.account.name}.`); drawList();
        return undefined;
      } });
    };
    const drawList = () => load(list, () => call('/v1/staff/watch', {}, { fresh: true, keep: 10_000 }), (j) => table(j.watch ?? [], [
      { key: 'name', label: 'Player', show: (r) => who(r.sub, r.name) }, { key: 'at', label: 'Watched since', show: (r) => stamp(r.at) },
      { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small ghost', onclick: async () => { const x = await call('/v1/staff/watch/remove', { target: r.sub }); if (x.error) toast(why(x), true); else { toast('Stopped watching.'); drawList(); } } }, 'Stop') },
    ], { empty: 'Nobody on your watch list.' }));
    const KIND = /** @type {Record<string, string>} */ ({ report: 'was reported', case: 'got a case opened', flag: 'was flagged', trade: 'traded', sale: 'market sale' });
    const drawFeed = () => load(feed, () => call('/v1/staff/watch/events', {}, { fresh: true, keep: 10_000 }), (j) => {
      const rows = j.events ?? [];
      const draw = () => h('div', null,
        (j.online ?? []).length ? h('div', { class: 'row' }, h('b', null, 'Signed in lately: '), j.online.map((/** @type {any} */ o) => h('span', null, who(o.sub, o.name), ' ', h('span', { class: 'dim small' }, ago(o.at))))) : null,
        table(rows, [
          { key: 'at', label: 'When', show: (r) => stamp(r.at) }, { key: 'name', label: 'Player', show: (r) => who(r.sub, r.name) },
          { key: 'kind', label: 'What', get: (r) => KIND[r.kind] ?? pretty(r.kind) },
          { key: 'detail', label: 'Detail', get: (r) => [r.reason ? pretty(r.reason) : null, r.flag ? pretty(r.flag) : null, r.side ? (r.side === 'seller' ? 'sold' : 'bought') : null,
            r.units ? `${num(r.units)} ${r.what ?? ''}`.trim() : null, r.gold ? gold(r.gold) : null, r.items ? `${num(r.items)} items` : null,
            r.total ? (r.currency === 'marks' ? `${num(r.total)} Argents` : gold(r.total)) : null].filter(Boolean).join(' · ') },
          { key: 'with', label: 'With', show: (r) => (r.with ? who(r.with, r.withName) : '') },
        ], { empty: 'Nothing in the last day.' }),
        j.next != null ? moreButton(async () => { const m = await call('/v1/staff/watch/events', { from: j.next, until: j.cursor }); rows.push(...(m.events ?? [])); j.next = m.next; put(feed, draw()); }) : null);
      return draw();
    });
    root.append(h('div', { class: 'split' }, card('Watching', [list], { actions: [h('button', { class: 'primary small', onclick: add }, 'Watch someone')] }),
      card('What they did (last day)', [feed], { actions: [h('button', { class: 'ghost small', onclick: drawFeed }, 'Refresh')] })));
    drawList(); drawFeed();
  },
});
