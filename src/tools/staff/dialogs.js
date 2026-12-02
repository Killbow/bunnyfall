// Every act on a player, as a dialog: gifts (item, gold, Dusk Tokens, Psijic Seals), fixes (bank, roll back, take an
// item, trade holds) and moderation (message, mute, freeze, ban, note, watch, rename, sign out, chat).
// After an act only that player's flags and kept answers change; nothing reloads the whole list.
import { h, call, why, toast, rid, forget } from './core.js';
import { pretty, gold, num, when, plural } from './fmt.js';
import { dialog, field, sel, kv, confirmAct } from './ui.js';
import { charChooser } from './pickers.js';
import { patchAccount, account } from './store.js';
import { go, here } from './nav.js';

/** Redraw the page after an act on this player. @param {any} c @param {Record<string, any>} [flags] */
export function acted(c, flags) {
  if (flags && c?.account?.id) patchAccount(c.account.id, flags);
  forget('/v1/staff/player', '/v1/staff/notes', '/v1/staff/watch', '/v1/staff/banned', '/v1/staff/freezes', '/v1/staff/audit', '/v1/staff/home', '/v1/staff/cases');
  const at = here();
  if (['char', 'home', 'chars', 'tool', 'reports'].includes(at.key)) go(at.key, at.arg);
}
const note = (/** @type {string} */ ph = 'why (goes in the audit log)') => h('input', { type: 'text', maxLength: 200, placeholder: ph });

/** @type {any} */ let catalogue = null;
/** @returns {Promise<any>} the item catalogue, read once */
export async function itemCatalogue() {
  if (catalogue) return catalogue;
  const j = await call('/v1/staff/item/catalogue', {}, { keep: 3600_000 });
  if (!j.error) catalogue = j;
  return j;
}

/** @param {any} c */
export async function giveItemDialog(c) {
  const who = charChooser(c);
  const cat = await itemCatalogue();
  if (cat.error) { toast(why(cat), true); return; }
  let item = /** @type {any} */ (null);
  const q = h('input', { type: 'search', placeholder: 'Search items: sword, potion, letter of credit...' });
  const list = h('div', { class: 'picklist' });
  const extra = h('div');
  const group = h('select'), material = h('select'), count = h('input', { type: 'number', value: '1', min: '1' }), goldIn = h('input', { type: 'number', placeholder: 'gold the letter is worth' });
  const enchRows = h('div'), reason = sel(cat.reasons.map((/** @type {string} */ r) => [r, pretty(r)]), 'event-prize'), why2 = note();
  const drawList = () => {
    const n = q.value.toLowerCase().trim();
    const hit = cat.items.filter((/** @type {any} */ t) => !n || t.name.toLowerCase().includes(n)).slice(0, 60);
    list.replaceChildren(...hit.map((/** @type {any} */ t) => h('div', { class: `item${item?.i === t.i ? ' on' : ''}`, onclick: () => { item = t; drawList(); drawExtra(); } }, t.name, ' ', h('span', { class: 'dim' }, t.groups.join(', ')))));
  };
  const addEnch = () => {
    const key = sel([['', 'pick an enchantment'], ...cat.enchants.map((/** @type {any} */ e) => [e.key, `${e.name}${e.side ? ' (side effect)' : ''}`])]);
    const param = h('select');
    key.onchange = () => { const e = cat.enchants.find((/** @type {any} */ x) => x.key === key.value); param.replaceChildren(...(e?.params ?? []).map((/** @type {any} */ p) => h('option', { value: JSON.stringify(p[0]) }, `${p[1] || 'default'} (${p[2]})`))); };
    const row = h('div', { class: 'row', style: 'margin-bottom:6px' }, key, param, h('button', { class: 'ghost', onclick: () => row.remove() }, 'remove'));
    enchRows.append(row);
  };
  const drawExtra = () => {
    extra.replaceChildren();
    if (!item) return;
    group.replaceChildren(...item.groups.map((/** @type {string} */ g) => h('option', { value: g }, g)));
    const matField = field('Material', material);
    const drawMats = () => { const m = cat.materials[group.value] ?? null; material.replaceChildren(...(m ?? []).map((/** @type {any} */ x) => h('option', { value: String(x[0]) }, x[1]))); matField.hidden = !m; };
    group.onchange = drawMats;
    extra.append(h('div', { class: 'fields' }, item.groups.length > 1 ? field('Kind', group) : null, matField, item.stacks ? field('How many', count) : null, item.i === cat.letter ? field('Worth (gold)', goldIn) : null));
    drawMats();
    extra.append(h('details', null, h('summary', { class: 'dim' }, 'Enchantments (optional)'), enchRows, h('button', { onclick: addEnch }, 'Add an enchantment')));
  };
  q.addEventListener('input', drawList);
  drawList();
  dialog('Give an item', c ? `To ${c.name}. It lands in their pack.` : 'It lands in their pack.', [who.el, field('Item', h('div', null, q, h('div', { style: 'height:6px' }), list)), extra, h('div', { class: 'fields' }, field('Reason', reason), field('Note', why2))], {
    label: 'Give', run: async () => {
      const x = who.get();
      if (!x?.id) return 'Pick who gets it.';
      if (!item) return 'Pick an item.';
      if (!why2.value.trim()) return 'Write a short note (it goes in the audit log).';
      /** @type {any} */ const body = { id: x.id, template: item.i, reason: reason.value, note: why2.value.trim() };
      if (item.groups.length > 1) body.group = group.value;
      if (cat.materials[group.value || item.groups[0]]) body.material = Number(material.value);
      if (item.stacks && Number(count.value) > 1) body.count = Number(count.value);
      if (item.i === cat.letter) body.gold = Number(goldIn.value);
      const ench = [...enchRows.querySelectorAll('.row')].map((r) => { const s = r.querySelectorAll('select'); return s[0].value ? { key: s[0].value, param: JSON.parse(s[1].value || 'null') } : null; }).filter(Boolean);
      if (ench.length) body.enchant = ench;
      const look = await call('/v1/staff/item/give', body);
      if (look.error) return why(look);
      if (look.findings?.length) return `The game would flag it: ${look.findings.map((/** @type {any} */ f) => f.rule ?? f.why ?? f.code ?? 'a rule').join(', ')}`;
      const j = await call('/v1/staff/item/give', { ...body, confirm: true, seq: look.seq });
      if (j.error) return why(j);
      toast(`Given: ${j.piece?.name ?? item.name} to ${x.name}${j.playing ? ' (they get it on their next save load)' : ''}.`);
      acted(x);
    },
  });
}

/** @param {any} c @param {'gold'|'nyx'} kind */
export function greedDialog(c, kind) {
  const who = charChooser(c);
  const amount = h('input', { type: 'number', min: '1', placeholder: kind === 'gold' ? 'up to 1,000,000' : 'up to 1,000' });
  const quick = h('div', { class: 'row' }, (kind === 'gold' ? [100, 1000, 10000, 100000] : [5, 25, 100]).map((n) => h('button', { class: 'ghost', onclick: () => { amount.value = String(n); } }, num(n))));
  dialog(kind === 'gold' ? 'Give gold' : 'Give Dusk Tokens', `${c ? `To ${c.account.name}. ` : ''}It waits for them and lands in game within a minute while they play.`, [who.el, field('Amount', h('div', null, amount, quick))], {
    label: 'Give', run: async () => {
      const x = who.get();
      if (!x) return 'Pick who gets it.';
      const n = Number(amount.value);
      if (!Number.isSafeInteger(n) || n < 1) return 'Write an amount.';
      const j = await call('/v1/staff/greed', { to: x.account.id, [kind]: n });
      if (j.error) return why(j);
      toast(`${num(n)} ${kind === 'gold' ? 'gold' : 'Dusk Tokens'} on the way to ${j.to ?? x.account.name}.`);
      acted(x);
    },
  });
}

/** @param {any} c */
export function sealsDialog(c) {
  const who = charChooser(c);
  const amount = h('input', { type: 'number', value: '1', placeholder: 'e.g. 1 or -1' });
  const why2 = note('reason (optional)');
  dialog('Give Psijic Seals', `${c ? `To ${c.account.name}. ` : ''}Changes the account's Psijic Seals at once. A minus number takes them away.`, [who.el, field('Amount (+/-)', amount), field('Note', why2)], {
    label: 'Apply', run: async () => {
      const x = who.get();
      if (!x) return 'Pick who gets it.';
      const delta = Number(amount.value);
      if (!Number.isSafeInteger(delta) || delta === 0) return 'Write a whole number that is not zero.';
      const j = await call('/v1/staff/seals/grant', { target: x.account.id, delta, note: why2.value.trim() || undefined, click: rid() });
      if (j.error) return why(j);
      toast(`${j.to ?? x.account.name} now holds ${num(Number(j.balance ?? 0))} Psijic Seals.`);
      acted(x);
    },
  });
}

export function sealsAllDialog() {
  const amount = h('input', { type: 'number', value: '1', min: '1', max: '100' });
  const batch = h('input', { type: 'text', maxLength: 40, placeholder: 'e.g. winter-fest-2026' });
  const why2 = note('reason (optional)');
  dialog('Give everyone Psijic Seals', 'Every account with a handle gets them once per grant name. Sending the same name again only reaches accounts it missed.',
    [h('div', { class: 'fields' }, field('Seals each (1 to 100)', amount), field('Grant name', batch, '4 to 40 letters, digits, - or _')), field('Note', why2)], {
      label: 'Give everyone', danger: true, confirmWord: 'everyone', run: async () => {
        const delta = Number(amount.value);
        if (!Number.isSafeInteger(delta) || delta < 1 || delta > 100) return 'Give 1 to 100 each.';
        if (!/^[A-Za-z0-9_-]{4,40}$/.test(batch.value.trim())) return 'Name the grant: 4 to 40 letters, digits, - or _.';
        const j = await call('/v1/staff/seals/grant-all', { delta, batch: batch.value.trim(), note: why2.value.trim() || undefined, confirm: true });
        if (j.error) return why(j);
        toast(`Psijic Seals sent to ${num(j.granted ?? 0)} accounts.`);
      },
    });
}

/** @param {any} c */
export async function bankDialog(c) {
  const j = await call('/v1/staff/player', { target: c.account.id, tab: 'inventories', char: c.id });
  if (j.error) { toast(why(j), true); return; }
  const d = j.data ?? j;
  const goldIn = h('input', { type: 'number', min: '0', value: String(d.banks ?? 0) });
  const why2 = note();
  dialog('Set bank gold', `${c.name}'s bank holds ${gold(Number(d.banks ?? 0))} (purse ${gold(Number(d.purse ?? 0))}). Every branch is folded into one account set to this.`, [h('div', { class: 'fields' }, field('Bank gold', goldIn), field('Note', why2))], {
    label: 'Set', run: async () => {
      if (!why2.value.trim()) return 'Write a short note.';
      const r = await call('/v1/staff/fix/bank', { id: c.id, ticket: `bf-${rid().slice(0, 20)}`, was: d.banks ?? 0, gold: Number(goldIn.value), note: why2.value.trim() });
      if (r.error) return why(r);
      toast(`${c.name}'s bank is now ${gold(Number(goldIn.value))}.`);
      acted(c);
    },
  });
}

/** @param {any} c */
export async function rollbackDialog(c) {
  const look = await call('/v1/staff/rollback', { id: c.id });
  if (look.error) { toast(why(look), true); return; }
  const why2 = note();
  const nu = look.notUndone ?? {};
  const drakes = nu.drakes && typeof nu.drakes === 'object' ? Object.entries(nu.drakes).filter(([, v]) => typeof v === 'number' && v).map(([k, v]) => `${num(v)} ${pretty(k).toLowerCase()}`).join(', ') : nu.drakes;
  dialog('Roll back to the clean save', `${c.name} goes back to the last save the server judged clean. Everything they did since is lost.`, [
    kv([['Clean save from', when(look.cleanAt)], ['Save now / then', `${num(look.from)} / ${num(look.to)}`], ['Wealth now', gold(look.wealth?.now)], ['Wealth then', gold(look.wealth?.then)],
      ['Stays (not rolled back)', `${plural(nu.stores?.units ?? 0, 'unit')} in the Stores, ${gold(nu.marketPurse ?? 0)} at the market${drakes ? `, ${drakes}` : ''}`],
      look.playing ? ['Playing', 'yes: they are put back at their next load'] : undefined]),
    look.blocked ? h('div', { class: 'error-box' }, why({ error: look.blocked })) : null, field('Note', why2)], {
    label: 'Roll back', danger: true, confirmWord: c.name.split(' ')[0], run: async () => {
      if (look.blocked) return why({ error: look.blocked });
      if (!why2.value.trim()) return 'Write a short note.';
      const r = await call('/v1/staff/rollback', { id: c.id, confirm: true, note: why2.value.trim() });
      if (r.error) return why(r);
      toast(`${c.name} rolled back.`);
      acted(c);
    },
  });
}

const REMOVE_REASONS = [['duplicated', 'Duplicated'], ['duped-gold', 'Bought with duped gold'], ['bug-reward', 'Bug reward'], ['other', 'Other']];
/** Take one item out of a character's save into evidence. @param {any} c @param {any} row an inventory row with `li` and `i` */
export async function takeItemDialog(c, row) {
  const look = await call('/v1/staff/item/take', { id: c.id, at: [row.li, row.i], ...(row.key ? { key: row.key } : {}) });
  if (look.error) { toast(why(look), true); return; }
  const reason = sel(/** @type {any} */ (REMOVE_REASONS), 'other'), why2 = note();
  dialog(`Take ${look.piece?.name ?? row.name}`, `Out of ${c.name}'s save, kept as evidence (it can be put back). ${look.playing ? 'They are playing: the game takes it at their next save.' : ''}`, [
    kv([['Worth', gold(look.worth)], ['Contested', look.contested ? 'yes: other copies or claims exist' : 'no'], look.trail?.holder ? ['Ledger says', `${look.trail.holder.state} since ${when(look.trail.holder.since)}`] : undefined]),
    h('div', { class: 'fields' }, field('Reason', reason), field('Note', why2))], {
    label: 'Take it', danger: true, run: async () => {
      if (!why2.value.trim()) return 'Write a short note.';
      const j = await call('/v1/staff/item/take', { id: c.id, at: look.at, key: look.key ?? undefined, confirm: true, seq: look.seq, reason: reason.value, note: why2.value.trim() });
      if (j.error) return why(j);
      toast(`Took ${look.piece?.name ?? 'it'} from ${c.name}.`);
      acted(c);
    },
  });
}

/** @param {any} c @param {boolean} on */
export function holdDialog(c, on) {
  const why2 = note();
  const all = h('input', { type: 'checkbox' });
  dialog(on ? 'Put a trade hold' : 'Lift the trade hold', on ? `${c.name} cannot trade, sell or use the market until it is lifted.` : `${c.name} can trade again. Their allowance refills and law strikes clear.`,
    [on ? field('Whole account', h('label', null, all, ' every character of ', c.account.name)) : null, field('Note', why2)], {
      label: on ? 'Hold' : 'Lift', danger: on, run: async () => {
        if (!why2.value.trim()) return 'Write a short note.';
        const j = on && all.checked ? await call('/v1/staff/trade-hold', { target: c.account.id, note: why2.value.trim() })
          : await call(on ? '/v1/staff/trade-hold' : '/v1/staff/trade-unhold', { id: c.id, note: why2.value.trim(), ...(on ? {} : { confirm: true }) });
        if (j.error) return why(j);
        toast(on ? 'Trade hold on.' : 'Trade hold lifted.');
        acted(c);
      },
    });
}

// Moderation

/** @param {any} c */
export function messageDialog(c) {
  const text = h('textarea', { maxLength: 200, placeholder: 'Shown in the middle of their screen until they press OK.' });
  const left = h('small', { class: 'dim' }, '200 left');
  text.addEventListener('input', () => { left.textContent = `${200 - text.value.length} left`; });
  dialog('Message on screen', `To ${c.account.name}`, [text, left], { label: 'Send', run: async () => {
    if (!text.value.trim()) return 'Write the message.';
    const j = await call('/v1/staff/message', { target: c.account.id, text: text.value.trim() });
    if (j.error) return why(j);
    toast('Message sent.');
  } });
}
export const MUTES = [[10, '10 minutes'], [60, '1 hour'], [360, '6 hours'], [1440, '1 day'], [10080, '1 week']];
export const BANS = [[1, '1 day'], [3, '3 days'], [7, '1 week'], [30, '30 days'], [365, '1 year'], [0, 'Forever']];
/** @param {any} c */
export function muteDialog(c) {
  const m = sel(/** @type {any} */ (MUTES), 60);
  dialog('Mute', `${c.account.name} cannot chat for:`, [field('How long', m)], { label: 'Mute', run: async () => {
    const j = await call('/v1/staff/mute', { target: c.account.id, minutes: Number(m.value), click: rid() });
    if (j.error) return why(j);
    toast('Muted.', false, { label: 'Undo', run: () => quick(c, '/v1/staff/mute', { minutes: 0, click: rid() }, 'Unmuted.', { muted: false }) });
    acted(c, { muted: true });
  } });
}
/** @param {any} c */
export function freezeDialog(c) {
  const m = sel(/** @type {any} */ (MUTES.slice(0, 4)), 60), reason = h('input', { type: 'text', maxLength: 120, placeholder: 'they see this' });
  dialog('Freeze', `${c.account.name} cannot move or act until it ends. A chat with them opens on the Inbox page.`, [h('div', { class: 'fields' }, field('How long', m), field('Reason', reason))], { label: 'Freeze', run: async () => {
    if (!reason.value.trim()) return 'Write a reason: they see it.';
    const j = await call('/v1/staff/freeze', { target: c.account.id, minutes: Number(m.value), reason: reason.value.trim() });
    if (j.error) return why(j);
    toast(j.live === false ? 'Frozen (saved; the game gets it when they next connect).' : 'Frozen.', false, { label: 'Undo', run: () => quick(c, '/v1/staff/unfreeze', {}, 'Unfrozen.', { frozen: false }) });
    acted(c, { frozen: true });
  } });
}
/** @param {any} c */
export function banDialog(c) {
  const d = sel(/** @type {any} */ (BANS), 7), reason = h('input', { type: 'text', maxLength: 120, placeholder: 'they see this' });
  const others = (account(c.account.id)?.chars ?? []).length;
  dialog('Ban', `${c.account.name} cannot play until it ends: every character on the account${others > 1 ? ` (${others})` : ''}.`, [h('div', { class: 'fields' }, field('How long', d), field('Reason', reason))], {
    label: 'Ban', danger: true, confirmWord: c.account.name, run: async () => {
      const j = await call('/v1/staff/ban', { target: c.account.id, days: Number(d.value), reason: reason.value.trim() || undefined, click: rid() });
      if (j.error) return why(j);
      toast('Banned.', false, { label: 'Undo', run: () => quick(c, '/v1/staff/unban', {}, 'Unbanned.', { banned: false }) });
      acted(c, { banned: true });
    },
  });
}
/** @param {any} c */
export function noteDialog(c) {
  const text = h('textarea', { maxLength: 500, placeholder: 'Only staff see notes.' });
  dialog('Add a note', `On ${c.account.name}`, [text], { label: 'Save', run: async () => {
    if (!text.value.trim()) return 'Write the note.';
    const j = await call('/v1/staff/notes/add', { target: c.account.id, text: text.value.trim() });
    if (j.error) return why(j);
    toast('Note saved.');
    acted(c);
  } });
}
/** @param {any} c */
export function renameDialog(c) {
  const which = sel([['account', `The account (${c.account.name})`], ...(c.id ? [['char', `The character (${c.name})`]] : [])], 'account');
  const to = h('input', { type: 'text', maxLength: 40, placeholder: 'new name' });
  dialog('Rename', 'The old name stays in the audit log and the moderation record.', [field('Rename', which), field('New name', to)], { label: 'Rename', run: async () => {
    if (!to.value.trim()) return 'Write the new name.';
    const j = await call('/v1/staff/player/rename', { target: c.account.id, to: to.value.trim(), ...(which.value === 'char' ? { char: c.id } : {}) });
    if (j.error) return why(j);
    toast(`Renamed to ${j.to}.`);
    acted(c);
  } });
}
/** @param {any} c */
export async function signOutAll(c) {
  if (!await confirmAct('Sign out everywhere', `${c.account.name} is signed out of every device and has to sign in again.`, { label: 'Sign out' })) return;
  quick(c, '/v1/staff/player/signout', {}, 'Signed out everywhere.');
}
/** @param {any} c @param {boolean} on */
export function watch(c, on) {
  quick(c, on ? '/v1/staff/watch/add' : '/v1/staff/watch/remove', {}, on ? 'On your watch list.' : 'Off your watch list.');
}

/**
 * A one-click act with a toast.
 * @param {any} c @param {string} path @param {any} body @param {string} done @param {Record<string, any>} [flags]
 */
export async function quick(c, path, body, done, flags) {
  const j = await call(path, { target: c.account.id, ...body });
  if (j.error) { toast(why(j), true); return j; }
  toast(done);
  acted(c, flags);
  return j;
}
