// The tabs of a character's page, each drawn for people: what they carry and wear, their skills, money, market,
// trades, history, notes, what staff did to them, and their saves.
import { h, put, call, why, toast, atob2, saveFile } from '../core.js';
import { gold, num, when, plural, pretty, actWords, isReadAct, detailWords } from '../fmt.js';
import { card, kv, chip, stamp, table, empty, load, moreButton } from '../ui.js';
import { who, cell, readable, rowsTable } from '../readable.js';
import { SKILL_LIST, SKILL_GROUPS, STAT_NAMES, SLOT_NAMES, SLOT_ORDER, PLACE_NAMES, groupName } from '../names.js';
import { itemCatalogue, takeItemDialog, noteDialog } from '../dialogs.js';
import { openChar } from '../nav.js';
import { allChars } from '../store.js';

/** @param {any} c @param {string} tab @param {any} [more] */
export const ask = (c, tab, more = {}) => call('/v1/staff/player', { target: c.account.id, tab, ...(c.id ? { char: c.id } : {}), ...more }, { keep: 30_000 });
const dataOf = (/** @type {any} */ j) => (j?.error ? j : j?.data ?? j);
const noSave = (/** @type {any} */ d) => (d.saved === false ? h('div', { class: 'note-box' }, 'No save on the server for this character yet: they have not saved online, or the save could not be read.') : null);

/** Material number as a name, from the item catalogue. @param {any} cat @param {any} r */
function materialOf(cat, r) {
  if (r.material == null || !cat || cat.error) return '';
  const list = cat.materials?.[r.group === 'Armor' ? 'Armor' : r.group === 'Weapons' ? 'Weapons' : ''] ?? null;
  return list?.find((/** @type {any} */ m) => m[0] === r.material)?.[1] ?? '';
}
/** @param {any} r */
const condition = (r) => (Array.isArray(r.cond) && r.cond[1] > 1 ? h('span', { class: `cond ${r.cond[0] / r.cond[1] < 0.25 ? 'bad' : ''}`, title: `${num(r.cond[0])} of ${num(r.cond[1])}` }, `${Math.round((r.cond[0] / r.cond[1]) * 100)}%`) : '');
/** @param {any} r */
const flags = (r) => [r.flags?.length ? chip(`flagged: ${r.flags.join(', ')}`, 'bad') : null, r.locked ? chip('marked copy', 'bad') : null, r.quest ? chip('quest', 'blue') : null,
  r.ench?.length ? chip(plural(r.ench.length, 'enchantment'), 'blue') : null, r.letter ? chip('letter of credit', 'warn') : null];

/** Overview: the character and the account side by side. @param {any} c @param {any} j the overview answer @param {HTMLElement} side */
export function overview(c, j, side) {
  const d = dataOf(j);
  const a = d.account ?? {}, s = d.sanctions ?? {};
  const mine = (d.characters ?? []).find((/** @type {any} */ x) => x.id === c.id) ?? (d.characters ?? [])[0];
  const others = (d.characters ?? []).filter((/** @type {any} */ x) => x.id !== mine?.id);
  put(side,
    card('Account', [kv([
      ['Handle', a.handle ?? h('span', { class: 'dim' }, 'guest')], ['Guest name', a.guestName], ['Created', stamp(a.createdAt)], ['Registered', a.registeredAt ? stamp(a.registeredAt) : 'no'],
      ['Last played', a.online ? chip('online now', 'on') : stamp(a.playedAt)], ['Time played', a.playedS ? `${num(Math.round(a.playedS / 3600))} h` : '-'],
      ['Devices signed in', num(d.devices)], ['Strikes', num(s.strikes ?? 0)],
      ['Muted', s.mutedUntil ? h('span', { class: 'warn' }, `until ${when(s.mutedUntil)}`) : 'no'],
      ['Banned', s.bannedUntil ? h('span', { class: 'bad' }, `until ${when(s.bannedUntil)}${s.banReason ? ` (${s.banReason})` : ''}`) : 'no'],
      ['Frozen', s.frozenUntil ? h('span', { class: 'blue' }, `until ${when(s.frozenUntil)}`) : 'no'],
    ])]),
    others.length ? card('Their other characters', [h('div', { class: 'list' }, others.map((/** @type {any} */ x) => h('div', { class: 'li click', onclick: () => openChar(allChars().find((y) => y.id === x.id) ?? { ...x, account: c.account }) },
      h('span', { class: 'grow' }, h('b', null, x.name), ' ', h('span', { class: 'dim' }, `lvl ${x.level ?? '?'} ${x.className ?? ''}`)), x.dead ? chip('dead', 'bad') : x.playing ? chip('playing', 'on') : stamp(x.savedAt))))]) : null,
    (d.openCases ?? []).length ? card('Open reports', [h('div', { class: 'list' }, d.openCases.map((/** @type {any} */ k) => h('div', { class: 'li click', onclick: () => { location.hash = '#reports'; } },
      h('span', { class: 'grow' }, `${pretty(k.kind)} report · ${plural(k.reports, 'report')}`), stamp(k.openedAt))))]) : null,
  );
  if (!mine) return empty('This account has no character yet.');
  return h('div', null, kv([
    ['Level', num(mine.level)], ['Class', mine.className], ['Race', mine.race],
    ['State', h('span', null, mine.dead ? chip('dead', 'bad') : mine.playing ? chip('playing now', 'on') : 'not playing', ' ', mine.held ? chip(`trade hold: ${mine.held}`, 'warn') : null)],
    ['Guild', mine.guild ? `${mine.guild.name} [${mine.guild.tag}], ${mine.guild.rank}` : 'none'], ['Wealth', gold(mine.wealth)], ['Renown', `${num(mine.renownXp)} XP`],
    ['Law strikes', num(mine.lawStrikes)], ['Last saved', stamp(mine.savedAt)], ['Save number', num(mine.seq)],
  ]));
}

/** @param {any} c @param {HTMLElement} out */
export function inventory(c, out) {
  let where = '';
  const draw = async (/** @type {any} */ j) => {
    const d = dataOf(j);
    const cat = await itemCatalogue();
    const rows = d.items ?? [];
    const places = [...new Set(rows.map((/** @type {any} */ r) => r.where))];
    return h('div', null, noSave(d),
      kv([['Purse', gold(d.purse)], ['Bank', gold(d.banks)], ['Items', `${num(d.total ?? rows.length)}${d.next != null ? ' (first page)' : ''}`],
        (d.findings ?? []).length ? ['Findings', h('span', { class: 'bad' }, plural(d.findings.length, 'item finding'))] : undefined]),
      h('div', { class: 'row section' }, h('select', { onchange: (/** @type {any} */ e) => { where = e.target.value; load(out, () => ask(c, 'inventories', where ? { where } : {}), draw); } },
        h('option', { value: '' }, 'Everywhere'), Object.entries(PLACE_NAMES).map(([k, v]) => h('option', { value: k, selected: k === where }, v)))),
      table(rows, [
        { key: 'name', label: 'Item', show: (r) => h('span', null, h('b', null, r.name ?? '?'), r.count > 1 ? h('span', { class: 'dim' }, ` x${num(r.count)}`) : null, ' ', ...flags(r)) },
        { key: 'group', label: 'Kind', get: (r) => groupName(r.group) },
        { key: 'material', label: 'Material', get: (r) => materialOf(cat, r) },
        { key: 'cond', label: 'Condition', get: (r) => (Array.isArray(r.cond) && r.cond[1] ? r.cond[0] / r.cond[1] : null), show: condition },
        { key: 'worth', label: 'Worth', get: (r) => r.worth ?? r.value ?? null, show: (r) => gold(r.worth ?? r.value), cls: 'num' },
        { key: 'where', label: 'Where', get: (r) => PLACE_NAMES[r.where] ?? r.where },
        { key: 'act', label: '', sort: false, show: (r) => (r.li != null && c.id && !c.dead ? h('button', { class: 'ghost small', title: 'Take this item into evidence', onclick: () => takeItemDialog(c, r) }, 'Take') : '') },
      ], { sortBy: 'worth', desc: true, empty: 'Nothing here.' }),
      places.length > 1 ? h('div', { class: 'dim small' }, `Places: ${places.map((p) => PLACE_NAMES[p] ?? p).join(', ')}`) : null,
      d.next != null ? moreButton(async () => { const more = dataOf(await ask(c, 'inventories', { from: d.next, ...(where ? { where } : {}) })); rows.push(...(more.items ?? [])); load(out, async () => ({ ...d, items: rows, next: more.next }), draw); }) : null);
  };
  load(out, () => ask(c, 'inventories'), draw);
}

/** @param {any} c @param {HTMLElement} out */
export function equipment(c, out) {
  load(out, () => ask(c, 'equipment'), async (j) => {
    const d = dataOf(j);
    const cat = await itemCatalogue();
    const worn = [...(d.worn ?? [])].sort((a, b) => SLOT_ORDER.indexOf(Number(a.slot)) - SLOT_ORDER.indexOf(Number(b.slot)));
    if (!worn.length) return h('div', null, noSave(d), empty('Nothing worn.'));
    return h('div', null, noSave(d), h('div', { class: 'slots' }, worn.map((r) => h('div', { class: 'slot' },
      h('div', { class: 'dim small' }, SLOT_NAMES[r.slot] ?? `Slot ${r.slot}`), h('b', null, r.name ?? '?'),
      h('div', { class: 'dim small' }, [materialOf(cat, r), groupName(r.group)].filter(Boolean).join(' · ')),
      h('div', { class: 'row' }, condition(r), r.worth ? h('span', { class: 'dim small' }, gold(r.worth)) : null, ...flags(r))))));
  });
}

/** @param {any} c @param {HTMLElement} out */
export function skills(c, out) {
  load(out, () => ask(c, 'skills'), (j) => {
    const d = dataOf(j);
    const sv = d.save;
    if (!sv) return h('div', null, noSave(d), empty('No skills to show without a save.'));
    const bar = (/** @type {number} */ v, max = 100) => h('div', { class: 'meter' }, h('span', { style: `width:${Math.min(100, (v / max) * 100)}%` }), h('b', null, num(v)));
    return h('div', null,
      d.trustedLevel != null && d.trustedLevel !== sv.level ? h('div', { class: 'note-box' }, `The save says level ${sv.level}; the server last trusted level ${d.trustedLevel}.`) : null,
      h('h3', null, `Level ${num(sv.level)}`),
      h('div', { class: 'stats' }, Object.entries(sv.stats ?? {}).map(([k, v]) => h('div', { class: 'stat' }, h('span', { class: 'dim' }, STAT_NAMES[k] ?? pretty(k)), bar(Number(v) || 0)))),
      h('div', { class: 'skill-groups' }, SKILL_GROUPS.map(([g, ids]) => h('div', { class: 'skill-group' }, h('h3', null, g),
        /** @type {number[]} */ (ids).map((i) => h('div', { class: 'stat' }, h('span', { class: 'dim' }, SKILL_LIST[i]), bar(Number(sv.skills?.[i]) || 0)))))),
      (d.findings ?? []).length ? card('Findings on the character', [rowsTable(d.findings)]) : null);
  });
}

/** @param {any} c @param {HTMLElement} out */
export function trades(c, out) {
  load(out, () => ask(c, 'trades'), (j) => {
    const d = dataOf(j);
    const rows = d.trades ?? [];
    const side = (/** @type {any} */ r) => (r ? [r.gold ? gold(r.gold) : null, r.letters ? `${gold(r.letters)} in letters` : null, r.pieces ? plural(r.pieces, 'item') : null].filter(Boolean).join(', ') || 'nothing' : '-');
    return h('div', null, h('div', { class: 'dim small' }, `Trades are kept ${num(d.keptDays)} days.`),
      table(rows, [
        { key: 'at', label: 'When', show: (r) => stamp(r.at) },
        { key: 'with', label: 'With', get: (r) => r.with?.name ?? '', show: (r) => (r.with?.id ? who(r.with.id, `${r.with.name ?? '?'}${r.with.handle ? ` (${r.with.handle})` : ''}`) : '-') },
        { key: 'gave', label: 'They gave', get: (r) => side(r.gave) }, { key: 'got', label: 'They got', get: (r) => side(r.got) },
        { key: 'state', label: 'Result', show: (r) => (r.state === 'done' ? chip('done', 'on') : chip(r.held ? `refused: ${r.held === 'mine' ? 'their' : 'the other side\'s'} trade hold` : (r.why ?? r.state), r.held ? 'warn' : '')) },
      ], { empty: 'No trades kept.' }));
  });
}

/** @param {any} c @param {HTMLElement} out */
export function history(c, out) {
  load(out, () => ask(c, 'history'), (j) => {
    const d = dataOf(j);
    const sec = (/** @type {string} */ title, /** @type {any} */ s, /** @type {import('../ui.js').Col[]} */ cols, /** @type {string} */ none) => card(title, [table(s?.rows ?? [], cols, { empty: none })]);
    return h('div', null,
      sec('Staff acts against them', d.acts, [
        { key: 'at', label: 'When', show: (r) => stamp(r.at) }, { key: 'kind', label: 'What', get: (r) => pretty(r.kind) },
        { key: 'until', label: 'Until', show: (r) => (r.until ? (r.until > 4e9 ? 'forever' : stamp(r.until)) : '') }, { key: 'reason', label: 'Reason' },
        { key: 'actorName', label: 'By' }, { key: 'voidAt', label: '', show: (r) => (r.voidAt ? chip('lifted', 'on') : '') }], 'No mutes, bans or freezes.'),
      sec('Reports against them', d.against, [
        { key: 'openedAt', label: 'Opened', show: (r) => stamp(r.openedAt) }, { key: 'reports', label: 'Reports', cls: 'num' },
        { key: 'status', label: 'State', show: (r) => chip(r.status, r.status === 'open' ? 'warn' : '') }, { key: 'resolution', label: 'Outcome', get: (r) => (r.resolution ? pretty(r.resolution) : '') },
        { key: 'resolvedAt', label: 'Closed', show: (r) => (r.resolvedAt ? stamp(r.resolvedAt) : '') }], 'Nobody reported them.'),
      sec('Reports they filed', d.filed, [
        { key: 'at', label: 'When', show: (r) => stamp(r.at) }, { key: 'target', label: 'Against', show: (r) => who(r.target, r.targetHandle) },
        { key: 'reason', label: 'Reason', get: (r) => pretty(r.reason ?? '') }, { key: 'status', label: 'State' }], 'They reported nobody.'),
      sec('What the server noticed', d.findings, [
        { key: 'at', label: 'When', show: (r) => stamp(r.at) }, { key: 'char', label: 'Character', show: (r) => who(r.char) },
        { key: 'kind', label: 'Kind', get: (r) => pretty(r.kind) }, { key: 'detail', label: 'Detail', get: (r) => (r.detail ? JSON.stringify(r.detail) : ''), show: (r) => cell('detail', r.detail) }], 'Nothing noticed.'));
  });
}

/** Economy and Market: drawn readable, sections unwrapped. @param {any} c @param {string} tab @param {HTMLElement} out */
export function generic(c, tab, out) {
  load(out, () => ask(c, tab), (j) => readable(j, { hide: ['char', 'days', 'characters'] }));
}

/** @param {any} c @param {HTMLElement} out */
export function notes(c, out) {
  load(out, () => call('/v1/staff/notes', { target: c.account.id }, { keep: 30_000 }), (j) => {
    const list = j.notes ?? [];
    return h('div', null, h('div', { class: 'row' }, h('span', { class: 'dim grow' }, 'Only staff see these. Every staff member can read and add.'), h('button', { class: 'primary', onclick: () => noteDialog(c) }, 'Add a note')),
      list.length ? h('div', { class: 'list notes' }, list.map((/** @type {any} */ n) => h('div', { class: 'note' }, h('div', { class: 'pre' }, n.text ?? n.body ?? ''), h('div', { class: 'dim small' }, `${n.byName ?? 'staff'} · `, stamp(n.at)))))
        : empty('No notes yet.'));
  });
}

/** Every staff act on this account, from the audit log. @param {any} c @param {HTMLElement} out */
export function staffActs(c, out) {
  let reads = false;
  const draw = (/** @type {any} */ j) => {
    const rows = (j.rows ?? []).filter((/** @type {any} */ r) => reads || !isReadAct(r.act));
    return h('div', null, h('label', { class: 'dim' }, h('input', { type: 'checkbox', checked: reads, onchange: (/** @type {any} */ e) => { reads = e.target.checked; load(out, async () => j, draw); } }), ' show looks too'),
      table(rows, [
        { key: 'at', label: 'When', show: (r) => stamp(r.at) }, { key: 'actorName', label: 'Staff' }, { key: 'act', label: 'Did', get: (r) => actWords(r.act) },
        { key: 'detail', label: 'Detail', get: (r) => detailWords(r.detail), title: (r) => (r.detail ? JSON.stringify(r.detail) : '') },
        { key: 'outcome', label: '', show: (r) => (r.outcome && r.outcome !== 'ok' ? chip(r.outcome, 'bad') : '') }], { empty: 'No staff acts on them in the last 30 days.' }));
  };
  load(out, () => call('/v1/staff/audit', { target: c.account.id, limit: 200 }, { keep: 15_000 }), draw);
}

/** @param {any} body */
async function exportSave(body) {
  const j = await call('/v1/staff/data/export', body);
  if (j.error) { toast(why(j), true); return; }
  if (j.encoding === 'text') saveFile(j.name, j.data, 'application/json'); else saveFile(j.name, atob2(j.data));
  toast(j.warning ? `Saved ${j.name}, but ${j.warning}.` : `Saved ${j.name}.`, !!j.warning);
}
const kb = (/** @type {number} */ n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
/** @param {string} target account id @param {HTMLElement} out */
export function saves(target, out) {
  load(out, () => call('/v1/staff/data/saves', { target }, { keep: 30_000 }), (j) => h('div', null,
    card(`Online characters (${j.realm.length})`, [table(j.realm, [
      { key: 'name', label: 'Character', get: (r) => r.name ?? r.id }, { key: 'updatedAt', label: 'Saved', show: (r) => stamp(r.updatedAt) },
      { key: 'state', label: '', sort: false, show: (r) => [r.deadAt ? chip('dead', 'bad') : null, r.leased ? chip('in play', 'on') : null] },
      { key: 'dl', label: '', sort: false, show: (r) => (r.hasSave ? h('div', { class: 'row' }, h('button', { class: 'small', onclick: () => exportSave({ target, kind: 'realm', char: r.id }) }, 'Download'),
        h('button', { class: 'ghost small', title: 'The stored bytes, as kept', onclick: () => exportSave({ target, kind: 'realm', char: r.id, as: 'raw' }) }, 'Raw'),
        r.hasPrev ? h('button', { class: 'ghost small', onclick: () => exportSave({ target, kind: 'realm', char: r.id, which: 'prev' }) }, 'Previous') : null) : h('span', { class: 'dim' }, 'no save')) },
    ], { filter: false, empty: 'None.' })]),
    card(`Cloud saves (${j.cloud.length})`, [table(j.cloud, [
      { key: 'save', label: 'Save', get: (r) => `${r.characterName ?? r.characterId} / ${r.saveName}` }, { key: 'bytes', label: 'Size', show: (r) => kb(r.bytes), cls: 'num' },
      { key: 'updatedAt', label: 'Saved', show: (r) => stamp(r.updatedAt) },
      { key: 'dl', label: '', sort: false, show: (r) => h('div', { class: 'row' }, h('button', { class: 'small', onclick: () => exportSave({ target, kind: 'cloud', characterId: r.characterId, saveName: r.saveName, part: 'data' }) }, 'Download'),
        r.shotBytes ? h('button', { class: 'ghost small', onclick: () => exportSave({ target, kind: 'cloud', characterId: r.characterId, saveName: r.saveName, part: 'shot' }) }, 'Screenshot') : null) },
    ], { filter: false, empty: 'None.' })])));
}
