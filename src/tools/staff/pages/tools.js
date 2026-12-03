// Tools (#tool/<name>): the rarer staff work, each on its own page. Economy, items and the census, the market and
// board reports, server status and limits, the staff team, the database, saves, the Discord bot, and every staff
// route as a raw form for anything without a page.
import { h, put, call, why, toast, state, isOwner, isAdmin, saveFile } from '../core.js';
import { pretty, num, gold, when, plural } from '../fmt.js';
import { card, chip, stamp, table, tabs, empty, load, sel, field, dialog, confirmAct, kv } from '../ui.js';
import { readable, who } from '../readable.js';
import { page, go } from '../nav.js';
import { charChooser } from '../pickers.js';
import { saves } from './charTabs.js';
import { staffDiscord } from '../../staffDiscord.js';
import { STAFF_TABS, buildActs } from '../../staffPanelActions.js';

/** @typedef {{ key: string, label: string, hint: string, admin?: boolean, owner?: boolean, draw: (root: HTMLElement) => void }} Tool */
/** @type {Tool[]} */
export const TOOLS = [];
/** @param {Tool} t */
const tool = (t) => { TOOLS.push(t); };

/** A tab that draws any answer readable. @param {string} path @param {any} [body] @param {string[]} [hide] */
const plain = (path, body = {}, hide = []) => (/** @type {HTMLElement} */ out) => load(out, () => call(path, body, { keep: 20_000 }), (j) => readable(j, { hide: ['asOf', 'sort', 'total', ...hide] }));

tool({ key: 'economy', label: 'Economy', admin: true, hint: 'Gold in and out, who got rich fast, guilds, the money stream', draw(root) {
  const box = h('div', { class: 'card' });
  root.append(box);
  const days = (/** @type {number} */ d) => (/** @type {HTMLElement} */ out) => load(out, () => call('/v1/staff/econ/economy', { days: d }, { keep: 60_000 }), (j) => h('div', null,
    kv([['Gold held by characters', gold(j.gold?.worth?.characters)], ['In purses', gold(j.gold?.worth?.purse)], ['In banks', gold(j.gold?.worth?.bank)], ['In items', gold(j.gold?.worth?.items)],
      ['Held by the market', gold(j.gold?.held?.market)], ['Argents (Marks) held', num(j.marks?.holders ?? 0) + ' holders']].filter((r) => r[1] !== '-')),
    readable(j, { hide: ['asOf', 'from', 'to', 'days'] })));
  tabs(box, [['week', 'Last 7 days', days(7)], ['month', 'Last 30 days', days(30)], ['gains', 'Got rich fast', plain('/v1/staff/gains', { days: 7 })],
    ['stream', 'Money stream', plain('/v1/staff/econ/stream')], ['harvests', 'Harvests', plain('/v1/staff/econ/harvests')], ['guilds', 'Guilds', plain('/v1/staff/econ/guilds')]]);
} });

tool({ key: 'items', label: 'Items', admin: true, hint: 'Item census, find any item, contested pieces, evidence taken', draw(root) {
  const box = h('div', { class: 'card' });
  root.append(box);
  tabs(box, [
    ['census', 'Census', (out) => {
      const kind = sel([['gold', 'Gold'], ['marks', 'Argents (Marks)']], 'gold');
      const res = h('div');
      const run = () => load(res, () => call('/v1/staff/census', { kind: kind.value }, { keep: 60_000 }), (j) => h('div', null,
        kv([['Total', j.kind === 'gold' ? gold(j.total) : num(j.total)], ['Holders', num(j.holdersCount)], ...Object.entries(j.where ?? {}).map(([k, v]) => /** @type {[string, any]} */ ([pretty(k), v == null ? 'not counted' : num(v)]))]),
        readable({ holders: j.holders, trend: j.trend })));
      kind.onchange = run;
      out.append(h('div', { class: 'row' }, field('Count', kind)), res);
      run();
    }],
    ['find', 'Find an item', (out) => {
      const q = h('input', { type: 'search', placeholder: 'item name or item ID' }), res = h('div');
      const run = () => load(res, () => call('/v1/staff/census/find', { q: q.value.trim() }), (j) => readable(j));
      q.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter') run(); });
      out.append(h('div', { class: 'row' }, q, h('button', { class: 'primary', onclick: run }, 'Find')), res);
    }],
    ['jumps', 'Sudden jumps', plain('/v1/staff/census/jumps', { kind: 'gold' })],
    ['contested', 'Contested pieces', plain('/v1/staff/contested')],
    ['evidence', 'Evidence taken', function evidence(out) {
      load(out, () => call('/v1/staff/evidence', {}, { fresh: true, keep: 10_000 }), (j) => table(j.evidence ?? [], [
        { key: 'at', label: 'Taken', show: (r) => stamp(r.at) }, { key: 'name', label: 'Item', get: (r) => r.item?.name ?? r.name ?? '?' },
        { key: 'player', label: 'From', show: (r) => who(r.char ?? r.player, r.charName ?? r.playerName ?? '') }, { key: 'reason', label: 'Reason', get: (r) => pretty(r.reason ?? '') },
        { key: 'note', label: 'Note' }, { key: 'byName', label: 'By' }, { key: 'until', label: 'Kept until', show: (r) => (r.until ? stamp(r.until) : '') },
        { key: 'x', label: '', sort: false, show: (r) => (r.returnedAt ? chip('put back', 'on') : h('button', { class: 'small', onclick: () => {
          const note = h('input', { type: 'text', placeholder: 'why' });
          dialog('Put it back', 'The item goes back to the character it was taken from.', [field('Note', note)], { label: 'Put back', run: async () => {
            if (!note.value.trim()) return 'Write a short note.';
            const x = await call('/v1/staff/evidence/return', { id: r.id, note: note.value.trim() });
            if (x.error) return why(x);
            toast('Put back.'); evidence(out); return undefined;
          } });
        } }, 'Put back')) }], { empty: 'Nothing taken.' }));
    }],
  ]);
} });

const PULL = [['duplicated', 'Duplicated'], ['duped-gold', 'Bought with duped gold'], ['bug-reward', 'Bug reward'], ['other', 'Other']];
tool({ key: 'market', label: 'Market and board', admin: true, hint: 'Reported market listings and board posts', draw(root) {
  const box = h('div', { class: 'card' });
  root.append(box);
  tabs(box, [
    ['listings', 'Reported listings', function listings(out) {
      load(out, () => call('/v1/staff/market/reported', {}, { fresh: true, keep: 10_000 }), (j) => table(j.listings ?? [], [
        { key: 'at', label: 'Listed', show: (r) => stamp(r.at) }, { key: 'seller', label: 'Seller', show: (r) => who(r.seller) },
        { key: 'what', label: 'What', get: (r) => r.material ?? r.item?.name ?? pretty(r.kind ?? r.type ?? '') }, { key: 'units', label: 'Units', cls: 'num' },
        { key: 'price', label: 'Price', show: (r) => (r.currency === 'marks' ? `${num(r.price)} Argents` : gold(r.price)) }, { key: 'reports', label: 'Reports', cls: 'num' },
        { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small', onclick: () => {
          const reason = sel(/** @type {any} */ (PULL), 'other'), note = h('input', { type: 'text', placeholder: 'why' }), gone = h('input', { type: 'checkbox' });
          dialog('Pull this listing', 'Pulled goes back to the seller. Removed is gone for good.', [h('div', { class: 'fields' }, field('Reason', reason), field('Note', note)), field('Remove for good', h('label', null, gone, ' do not give it back'))], {
            label: 'Pull', danger: true, run: async () => {
              const x = await call(gone.checked ? '/v1/staff/market/remove' : '/v1/staff/market/pull', { listing: r.id, reason: reason.value, note: note.value.trim() || undefined });
              if (x.error) return why(x);
              toast(gone.checked ? 'Removed.' : 'Pulled back to the seller.'); listings(out); return undefined;
            } });
        } }, 'Pull') }], { empty: 'No reported listings.' }));
    }],
    ['board', 'Reported board posts', function board(out) {
      load(out, () => call('/v1/staff/board/reported', {}, { fresh: true, keep: 10_000 }), (j) => ((j.notes ?? []).length ? h('div', { class: 'list' }, j.notes.map((/** @type {any} */ n) => h('div', { class: 'notice' },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, n.subject ?? ''), chip(plural(n.reports, 'report'), 'warn'), n.hidden === 1 ? chip('hidden', 'bad') : null,
          ...['remove', 'restore'].map((act) => h('button', { class: act === 'remove' ? 'small danger' : 'small', onclick: async () => {
            if (act === 'remove' && !await confirmAct('Remove this post', 'It is deleted from the board.', { label: 'Remove' })) return;
            const x = await call('/v1/staff/board/moderate', { act, id: n.id });
            if (x.error) toast(why(x), true); else { toast(act === 'remove' ? 'Removed.' : 'Restored.'); board(out); }
          } }, act === 'remove' ? 'Remove' : 'Keep it'))),
        h('div', { class: 'pre' }, n.body ?? ''), h('div', { class: 'dim small' }, 'by ', who(n.author, n.author_name), ' · ', stamp(n.at)))))
        : empty('No reported board posts.')));
    }],
  ]);
} });

/** Server status as tiles. @param {any} j */
function statusTiles(j) {
  const LV = /** @type {Record<string, string>} */ ({ red: 'bad', amber: 'warn', grey: '' });
  const SRC = /** @type {Record<string, string>} */ ({ ok: '', 'not-configured': 'not set up on this server', missing: 'did not answer' });
  return h('div', null, h('div', { class: 'dim' }, 'As of ', stamp(j.at)), h('div', { class: 'grid' }, (j.tiles ?? []).map((/** @type {any} */ t) => h('div', { class: `watch tile-${t.level}` },
    h('div', { class: 'row' }, h('b', null, t.label), t.level !== 'grey' ? chip(t.level, LV[t.level]) : null),
    t.why?.length ? h('div', { class: 'bad small' }, t.why.join('; ')) : null,
    t.values ? kv(Object.entries(t.values).map(([k, v]) => [pretty(k), v == null ? h('span', { class: 'dim' }, SRC[t.sources?.[k] ?? t.sources?.analytics ?? ''] || 'not measured') : num(v)])) : null,
    t.checks ? h('div', { class: 'list' }, t.checks.map((/** @type {any} */ c) => h('div', { class: 'li' }, chip(c.ok == null ? 'unknown' : c.ok ? 'ok' : 'failing', c.ok == null ? '' : c.ok ? 'on' : 'bad'), h('span', { class: 'grow' }, pretty(c.id)), h('span', { class: 'dim small' }, c.version ?? c.why ?? '')))) : null))));
}
tool({ key: 'server', label: 'Server', admin: true, hint: 'Status, limits, network bursts, monster owners', draw(root) {
  const box = h('div', { class: 'card' });
  root.append(box);
  tabs(box, [
    ['status', 'Status', (out) => load(out, () => call('/v1/staff/status', {}, { keep: 10_000 }), statusTiles)],
    ['limits', 'Limits', function limits(out) {
      load(out, () => call('/v1/staff/limits', {}, { fresh: true, keep: 5000 }), (j) => table(Object.entries(j.metrics ?? {}).map(([metric, what]) => ({ metric, what, ...(j.limits?.[metric] ?? {}) })), [
        { key: 'what', label: 'Measure' }, { key: 'amber', label: 'Amber at', cls: 'num' }, { key: 'red', label: 'Red at', cls: 'num' },
        { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small ghost', onclick: () => {
          const amber = h('input', { type: 'number', min: '0', value: r.amber ?? '' }), red = h('input', { type: 'number', min: '0', value: r.red ?? '' });
          dialog(`Limit: ${r.what}`, 'The status tile turns amber or red past these. Leave both empty to clear.', [h('div', { class: 'fields' }, field('Amber at', amber), field('Red at', red))], { label: 'Save', run: async () => {
            const n = (/** @type {string} */ v) => (v === '' ? null : Number(v));
            const x = await call('/v1/staff/limit/set', { metric: r.metric, amber: n(amber.value), red: n(red.value) });
            if (x.error) return why(x);
            toast('Limit saved.'); limits(out); return undefined;
          } });
        } }, 'Set') }], { filter: false }));
    }],
    ['net', 'Packet bursts', plain('/v1/staff/net')],
    ['monsters', 'Monster owners', plain('/v1/staff/monsters')],
  ]);
} });

tool({ key: 'team', label: 'Staff team', hint: 'Who is staff, moderators, invites, your keys', draw(root) {
  const box = h('div', { class: 'card' });
  root.append(box);
  const handleAct = (/** @type {string} */ title, /** @type {string} */ path, /** @type {string} */ sub, /** @type {() => void} */ again, danger = false) => {
    const handle = h('input', { type: 'text', placeholder: 'their handle' });
    dialog(title, sub, [field('Handle', handle)], { label: title, danger, run: async () => {
      const x = await call(path, { handle: handle.value.trim() });
      if (x.error) return why(x);
      if (x.invite) dialog('Invite made', `Give ${x.handle} this code. It works until ${when(x.expiresAt)}.`, [h('pre', null, x.invite), h('button', { onclick: () => navigator.clipboard?.writeText(x.invite) }, 'Copy')]);
      else toast('Done.');
      again(); return undefined;
    } });
  };
  /** @type {[string, string, (out: HTMLElement) => void][]} */
  const list = [];
  if (isOwner()) list.push(['team', 'Team', function team(out) {
    load(out, () => call('/v1/staff/team', {}, { fresh: true, keep: 5000 }), (j) => h('div', null,
      h('div', { class: 'row' }, h('button', { class: 'primary small', onclick: () => handleAct('Invite to staff', '/v1/staff/invite', 'They get a one-time code to set up their staff sign-in. A cut member is restored this way.', () => team(out)) }, 'Invite')),
      table(j.team ?? [], [
        { key: 'handle', label: 'Handle', show: (r) => who(r.id, r.handle) }, { key: 'role', label: 'Role', show: (r) => [chip(r.role ?? 'none', r.role === 'admin' ? 'warn' : ''), r.owner ? chip('owner', 'on') : null] },
        { key: 'sessions', label: 'Signed in now', cls: 'num' }, { key: 'keys', label: 'Keys', cls: 'num' }, { key: 'inviteUntil', label: 'Invite open until', show: (r) => (r.inviteUntil ? stamp(r.inviteUntil) : '') },
        { key: 'suspended', label: '', show: (r) => (r.suspended ? chip('cut', 'bad') : '') },
        { key: 'x', label: '', sort: false, show: (r) => (r.owner || r.handle === state.me?.handle ? '' : h('button', { class: 'small danger', onclick: async () => {
          if (!await confirmAct(`Cut ${r.handle} from staff`, 'Their staff keys and sessions end at once, and they are signed out of the game.', { label: 'Cut', confirmWord: r.handle })) return;
          const x = await call('/v1/staff/cut', { handle: r.handle });
          if (x.error) toast(why(x), true); else { toast(`${r.handle} cut from staff.`); team(out); }
        } }, 'Cut')) }], { filter: false })));
  }]);
  if (isAdmin()) list.push(['mods', 'Moderators', function mods(out) {
    load(out, () => call('/v1/staff/mods', {}, { fresh: true, keep: 5000 }), (j) => h('div', null,
      h('div', { class: 'row' }, h('button', { class: 'primary small', onclick: () => handleAct('Make a moderator', '/v1/staff/mod/add', 'Moderators read and act on chat reports.', () => mods(out)) }, 'Make a moderator')),
      table(j.mods ?? [], [{ key: 'handle', label: 'Handle', show: (r) => who(r.id, r.handle) },
        { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small danger', onclick: async () => {
          if (!await confirmAct(`Remove ${r.handle} as moderator`, 'Their staff keys and sessions end.', { label: 'Remove' })) return;
          const x = await call('/v1/staff/mod/remove', { handle: r.handle });
          if (x.error) toast(why(x), true); else { toast('Removed.'); mods(out); }
        } }, 'Remove') }], { filter: false, empty: 'No moderators made here.' }),
      (j.config ?? []).length ? h('div', { class: 'dim small' }, `Also staff from accounts.toml: ${j.config.join(', ')}`) : null));
  }]);
  list.push(['keys', 'My keys', function keys(out) {
    load(out, () => call('/v1/staff/keys', {}, { fresh: true, keep: 5000 }), (j) => h('div', null,
      h('div', { class: 'dim' }, `Signed in as ${state.me?.handle} (${state.me?.owner ? 'owner' : state.me?.role}). This session idles out after ${Math.round((state.me?.idleS ?? 1800) / 60)} minutes.`),
      table(j.keys ?? [], [{ key: 'label', label: 'Key' }, { key: 'createdAt', label: 'Made', show: (r) => stamp(r.createdAt) }, { key: 'lastUsed', label: 'Last used', show: (r) => stamp(r.lastUsed) },
        { key: 'current', label: '', show: (r) => (r.current ? chip('this one', 'on') : '') },
        { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small ghost', onclick: async () => {
          if (!await confirmAct('Forget this key', 'It never signs in again, and its sessions end.', { label: 'Forget' })) return;
          const x = await call('/v1/staff/key/forget', { id: r.id });
          if (x.error) toast(why(x), true); else { toast('Key forgotten.'); keys(out); }
        } }, 'Forget') }], { filter: false, empty: 'No keys: you sign in with your account password.' }),
      h('button', { class: 'danger', onclick: async () => {
        if (!await confirmAct('Sign out every staff session', 'Every device where you are signed in to the staff panel is signed out, this one too.', { label: 'Sign out all' })) return;
        await call('/v1/staff/logout', { all: true }); state.onSignedOut();
      } }, 'Sign out every staff session')));
  }]);
  tabs(box, list);
} });

tool({ key: 'saves', label: 'Saves', admin: true, hint: 'Download a player\'s save', draw(root) {
  const out = h('div'); const pick = charChooser(null);
  root.append(card('Saves', [pick.el, h('button', { class: 'primary', onclick: () => { const x = pick.get(); if (x) saves(x.account.id, out); else toast('Pick someone first.', true); } }, 'Show their saves'), out]));
} });

tool({ key: 'db', label: 'Database', owner: true, hint: 'Read the database: one SELECT at a time (owner)', draw(root) {
  const tables = h('div', { class: 'row wrap' }), sql = h('textarea', { spellcheck: false, rows: 4, placeholder: 'SELECT * FROM players LIMIT 20' }), out = h('div'), msg = h('span', { class: 'dim' });
  /** @type {any[]} */ let rows = [];
  const csvCell = (/** @type {any} */ v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const run = async () => {
    msg.textContent = 'Running...';
    const j = await call('/v1/staff/data/query', { sql: sql.value });
    if (j.error) { msg.textContent = why(j); return; }
    rows = j.rows; msg.textContent = plural(j.rows.length, 'row');
    put(out, table(j.rows, j.columns.map((/** @type {string} */ c) => ({ key: c, label: c, show: (/** @type {any} */ r) => { const v = r[c]; return v == null ? h('span', { class: 'dim' }, 'null') : typeof v === 'object' ? JSON.stringify(v) : String(v); } })), { max: 500 }));
  };
  sql.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });
  const tq = h('input', { type: 'search', placeholder: 'filter tables' });
  /** @type {any[]} */ let all = [];
  const drawTables = () => put(tables, all.filter((t) => !tq.value || t.name.includes(tq.value.toLowerCase())).slice(0, 80).map((t) => h('button', { class: 'ghost small', onclick: () => { sql.value = `SELECT * FROM ${t.name} LIMIT 50`; run(); } }, `${t.name} (${num(t.rows)})`)));
  tq.addEventListener('input', drawTables);
  root.append(card('Database', [h('div', { class: 'row' }, tq), tables, sql,
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: run }, 'Run (Ctrl+Enter)'),
      h('button', { onclick: () => saveFile('query.json', JSON.stringify(rows, null, 1), 'application/json') }, 'Download JSON'),
      h('button', { onclick: () => { const cols = rows[0] ? Object.keys(rows[0]) : []; saveFile('query.csv', [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n'), 'text/csv'); } }, 'Download CSV'), msg),
    out], { sub: 'Read only, one SELECT, 500 rows at most. Secrets show as [hidden].' }));
  call('/v1/staff/data/tables', {}, { keep: 300_000 }).then((j) => { if (j.error) put(tables, h('span', { class: 'bad' }, why(j))); else { all = j.tables; drawTables(); } });
} });

tool({ key: 'discord', label: 'Discord bot', owner: true, hint: 'The bot token and server (owner)', draw(root) {
  const c = h('div', { class: 'card' }); root.append(c);
  staffDiscord(c, { h, session: () => state.session });
} });

tool({ key: 'all', label: 'All staff routes', admin: true, hint: 'Every staff action as a raw form, for anything without its own page', draw(root) {
  const c = h('div', { class: 'card' }); root.append(c);
  let cur = /** @type {any} */ (null);
  const box = charChooser(null);
  c.append(h('div', { class: 'note-box' }, 'Raw forms: the answers show as they come. Every act here has a proper button somewhere else; use this only when it does not.'),
    box.el, h('button', { onclick: () => { cur = box.get(); toast(cur ? `Forms act on ${cur.name}.` : 'Pick someone first.', !cur); } }, 'Use them'));
  for (const t of ['players', 'items', 'reports']) {
    const sec = h('div', { class: 'section' });
    buildActs(sec, STAFF_TABS[t], {
      send: async (act, body, out) => { out.replaceChildren(h('div', { class: 'dim' }, 'Working...')); const j = await call(act.p, body); if (j.error) out.replaceChildren(h('div', { class: 'bad' }, why(j))); else out.replaceChildren(readable(j)); return j; },
      who: async () => cur?.account?.id ?? null, char: () => cur?.id ?? '',
      confirm: (/** @type {string} */ text) => confirmAct('Are you sure?', text, { label: 'Do it' }),
    });
    c.append(sec);
  }
} });

page({
  key: 'tool', label: 'Tools', nav: true, hint: 'Economy, items, market, server, staff team, database, saves',
  draw(root, arg) {
    const allowed = TOOLS.filter((t) => (!t.owner || isOwner()) && (!t.admin || isAdmin()));
    const t = allowed.find((x) => x.key === arg);
    if (t) { root.append(h('div', { class: 'crumbs' }, h('a', { href: '#tool' }, 'Tools'), ' / ', h('b', null, t.label))); t.draw(root); return; }
    root.append(h('div', { class: 'grid tools' }, allowed.map((x) => h('button', { class: 'tool-card', onclick: () => go('tool', x.key) }, h('b', null, x.label), h('span', { class: 'dim' }, x.hint)))));
  },
});
