// One character's page (#char/<id>, or #char/acct:<account id> for an account without one): who they are, every act
// on them grouped, and tabs that load only when opened. Tab badges come from the server's own flags.
import { h, put, call, rid, embedded, isAdmin } from '../core.js';
import { ago, plural } from '../fmt.js';
import { card, chip, stateChips, tabs, skeleton, errorBox, empty } from '../ui.js';
import { loadChars, charById, account } from '../store.js';
import { page, go, here } from '../nav.js';
import { follow } from '../game.js';
import * as D from '../dialogs.js';
import * as T from './charTabs.js';
import { chatBox } from './inbox.js';

/** @param {string} label @param {any[]} buttons */
const group = (label, buttons) => h('div', { class: 'act-group' }, h('span', { class: 'act-label' }, label), h('div', { class: 'actions' }, buttons.filter(Boolean)));
/** @param {string} label @param {() => void} run @param {{ cls?: string, off?: boolean, key?: string, title?: string }} [o] */
const btn = (label, run, o = {}) => h('button', { class: o.cls ?? '', disabled: o.off, title: o.title ?? (o.key ? `Shortcut: ${o.key}` : null), onclick: run }, label);

/** @param {string} arg */
async function resolve(arg) {
  await loadChars();
  if (arg.startsWith('acct:')) {
    const id = arg.slice(5);
    const a = account(id);
    return a?.chars[0] ?? { id: null, name: a?.name ?? id, account: { id, name: a?.name ?? id }, level: null };
  }
  return charById(arg) ?? (await loadChars(true), charById(arg));
}

/** Shortcuts on this page, set while it is open. @type {Record<string, () => void>} */
export const charKeys = {};

page({
  key: 'char', label: 'Character',
  draw(root, arg) {
    put(root, skeleton(6));
    const at = here();
    resolve(arg).then((c) => {
      if (here().key !== at.key || here().arg !== at.arg) return;
      if (!c) { put(root, errorBox('No such character. They may have been deleted, or the list is old.', () => go('char', arg))); return; }
      draw(root, c);
    });
    return () => { for (const k of Object.keys(charKeys)) delete charKeys[k]; };
  },
});

/** @param {HTMLElement} root @param {any} c */
function draw(root, c) {
  const acct = c.account;
  const mine = account(acct.id)?.chars ?? [];
  const side = h('div', { class: 'side' }, skeleton(5));
  const main = h('div');
  const badges = /** @type {Record<string, any>} */ ({});
  const head = h('div', { class: 'card char-head' },
    h('div', { class: 'row' },
      h('h1', null, c.name ?? acct.name),
      h('span', { class: 'dim' }, c.id ? `level ${c.level ?? '?'} ${c.race ?? ''} ${c.className ?? ''}` : 'no character yet'), ...stateChips(c),
      h('span', { class: 'grow' }),
      mine.length > 1 ? h('select', { class: 'switch', title: 'Their other characters', onchange: (/** @type {any} */ e) => go('char', e.target.value) },
        mine.map((x) => h('option', { value: x.id, selected: x.id === c.id }, `${x.name}${x.dead ? ' (dead)' : ''}`))) : null),
    h('div', { class: 'dim' }, `Player ${acct.name}${acct.online ? ' · online' : ''}${c.savedAt ? ` · last saved ${ago(c.savedAt)}` : ''}`),
    h('div', { class: 'act-groups' },
      group('Give', [btn('Item', () => D.giveItemDialog(c), { cls: 'primary', off: !c.id, key: 'i' }), btn('Gold', () => D.greedDialog(c, 'gold'), { key: 'g' }),
        btn('Dusk Tokens', () => D.greedDialog(c, 'nyx')), btn('Psijic Seals', () => D.sealsDialog(c))]),
      group('Talk', [embedded ? btn('Follow in game', () => follow(c), { key: 'f' }) : null, btn('Chat', () => tabsApi.show('chat'), { key: 'c' }),
        btn('Message on screen', () => D.messageDialog(c), { key: 'm' }), btn('Add a note', () => D.noteDialog(c), { key: 'n' }),
        btn('Watch', () => D.watch(c, true)), btn('Unwatch', () => D.watch(c, false), { cls: 'ghost' })]),
      group('Moderate', [
        c.muted ? btn('Unmute', () => D.quick(c, '/v1/staff/mute', { minutes: 0, click: rid() }, 'Unmuted.', { muted: false })) : btn('Mute', () => D.muteDialog(c)),
        c.frozen ? btn('Unfreeze', () => D.quick(c, '/v1/staff/unfreeze', {}, 'Unfrozen.', { frozen: false })) : btn('Freeze', () => D.freezeDialog(c)),
        c.banned ? btn('Unban', () => D.quick(c, '/v1/staff/unban', {}, 'Unbanned.', { banned: false })) : btn('Ban', () => D.banDialog(c), { cls: 'danger' }),
        btn('Rename', () => D.renameDialog(c), { cls: 'ghost' }), btn('Sign out everywhere', () => D.signOutAll(c), { cls: 'ghost' })]),
      isAdmin() ? group('Fix', [btn('Bank gold', () => D.bankDialog(c), { off: !c.id }),
        c.held ? btn('Lift trade hold', () => D.holdDialog(c, false), { off: !c.id }) : btn('Trade hold', () => D.holdDialog(c, true), { off: !c.id }),
        btn('Roll back', () => D.rollbackDialog(c), { cls: 'danger', off: !c.id || c.dead })]) : null));
  root.replaceChildren(head, h('div', { class: 'split wide' }, main, side));

  Object.assign(charKeys, { i: () => c.id && D.giveItemDialog(c), g: () => D.greedDialog(c, 'gold'), m: () => D.messageDialog(c), n: () => D.noteDialog(c), c: () => tabsApi.show('chat'), f: () => embedded && follow(c) });

  // The first read gives the server's flags for every tab; Overview reads its own answer.
  const flagsRead = call('/v1/staff/player', { target: acct.id, ...(c.id ? { char: c.id } : {}) }, { keep: 30_000 });
  /** @type {[string, string, (out: HTMLElement) => any][]} */
  const list = [
    ['overview', 'Overview', (out) => { put(out, skeleton(6)); T.ask(c, 'overview').then((j) => { if (j.error) put(out, errorBox(j, () => tabsApi.show('overview'))); else put(out, T.overview(c, j, side)); }); }],
    ['inventories', 'Inventory', (out) => T.inventory(c, out)],
    ['equipment', 'Worn', (out) => T.equipment(c, out)],
    ['skills', 'Skills', (out) => T.skills(c, out)],
    ['chat', 'Chat', (out) => chatBox(out, acct.id, acct.name)],
    ['notes', 'Notes', (out) => T.notes(c, out)],
    ['history', 'History', (out) => T.history(c, out)],
    ['staff', 'Staff acts', (out) => T.staffActs(c, out)],
    ['trades', 'Trades', (out) => T.trades(c, out)],
    ['market', 'Market', (out) => T.generic(c, 'market', out)],
    ['economy', 'Economy', (out) => T.generic(c, 'economy', out)],
    ['saves', 'Saves', (out) => T.saves(acct.id, out)],
  ];
  const tabCard = h('div', { class: 'card' });
  main.append(tabCard);
  const tabsApi = tabs(tabCard, c.id ? list : list.filter(([k]) => ['overview', 'chat', 'notes', 'history', 'staff', 'saves'].includes(k)), { badges });
  if (!c.id) put(side, card('', [empty('This account has no character yet.')]));
  flagsRead.then((j) => {
    if (j.error || !j.badges) return;
    for (const [k, b] of Object.entries(j.badges)) if (b.count) badges[k] = chip(String(b.count), b.level === 'high' ? 'bad' : 'warn', b.why.join('; '));
    const bar = tabCard.querySelector('.tabs');
    if (bar) for (const b of bar.querySelectorAll('button')) {
      const key = list.find(([, label]) => label === b.firstChild?.textContent)?.[0];
      if (key && badges[key] && b.childElementCount === 0) b.append(' ', badges[key].cloneNode(true));
    }
    const holds = j.card?.holds ?? [];
    if (holds.length) head.append(h('div', { class: 'note-box' }, `Trade hold on ${plural(holds.length, 'character')}: ${holds.map((x) => `${x.name} (${x.held})`).join(', ')}`));
  });
}
