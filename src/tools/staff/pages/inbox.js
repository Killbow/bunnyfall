// Inbox: talking with players. A freeze opens a chat by itself; staff can open one with anyone ("Talk"). The player
// answers from the game. Also the on-screen messages staff sent. The server side is server-account/src/staffFreeze.js.
import { h, put, call, why, toast } from '../core.js';
import { card, chip, stamp, table, empty, load } from '../ui.js';
import { who } from '../readable.js';
import { page, openAccount } from '../nav.js';

/**
 * A chat with one player: the lines, a box to write, and open/close.
 * @param {HTMLElement} out @param {string} target account id @param {string} name
 */
export function chatBox(out, target, name) {
  const draw = (/** @type {any} */ j) => {
    const lines = [...(j.lines ?? [])].reverse();
    const text = h('textarea', { maxLength: 300, rows: 2, placeholder: j.open ? `Write to ${name}... (Ctrl+Enter sends)` : 'Open the chat first.' , disabled: !j.open });
    const send = async () => {
      if (!text.value.trim()) return;
      const r = await call('/v1/staff/chat-send', { target, text: text.value.trim() });
      if (r.error) { toast(why(r), true); return; }
      if (r.live === false) toast('Sent. They are not in the game right now; they see it when they come back.');
      load(out, () => call('/v1/staff/chat', { target }), draw);
    };
    text.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
    const log = h('div', { class: 'chat-log' }, lines.length ? lines.map((/** @type {any} */ l) => h('div', { class: `line ${l.staff ? 'staff' : 'player'}` },
      h('div', { class: 'dim small' }, l.staff ? (l.by ?? 'staff') : name, ' · ', stamp(l.at)), h('div', { class: 'pre' }, l.text))) : empty('No lines yet.'));
    setTimeout(() => { log.scrollTop = log.scrollHeight; });
    return h('div', null,
      h('div', { class: 'row' },
        j.open ? chip(j.why === 'freeze' ? 'freeze chat' : 'open', 'on') : chip('closed'), j.playerIn ? chip('they can see it', 'on') : null,
        j.frozen ? chip(`frozen until ${new Date(j.frozen.until * 1000).toLocaleTimeString()}`, 'blue') : null, h('span', { class: 'grow' }),
        !j.open ? h('button', { class: 'primary', onclick: async () => { const r = await call('/v1/staff/talk', { target }); if (r.error) toast(why(r), true); else load(out, () => call('/v1/staff/chat', { target }), draw); } }, 'Open a chat')
          : j.why !== 'freeze' ? h('button', { class: 'ghost', onclick: async () => { const r = await call('/v1/staff/chat-close', { target }); if (r.error) toast(why(r), true); else load(out, () => call('/v1/staff/chat', { target }), draw); } }, 'Close the chat') : null,
        h('button', { class: 'ghost', onclick: () => load(out, () => call('/v1/staff/chat', { target }), draw) }, 'Refresh')),
      log, h('div', { class: 'row chat-send' }, text, h('button', { class: 'primary', disabled: !j.open, onclick: send }, 'Send')));
  };
  load(out, () => call('/v1/staff/chat', { target }), draw);
}

page({
  key: 'inbox', label: 'Inbox', nav: true, admin: true, hint: 'Chats with players (freezes and Talk) and on-screen messages sent',
  draw(root, arg) {
    const list = h('div'), chat = h('div'), sent = h('div');
    const pick = (/** @type {string} */ id, /** @type {string} */ name) => { put(chat, card(`Chat with ${name}`, [h('div', { class: 'chat' })], { actions: [h('button', { class: 'ghost', onclick: () => openAccount(id) }, 'Open player')] })); chatBox(/** @type {any} */ (chat.querySelector('.chat')), id, name); };
    root.append(h('div', { class: 'split' }, h('div', null, card('Open chats', [list], { sub: 'Waiting for staff first. A freeze opens a chat; Talk on a player opens one too.' }), card('On-screen messages sent', [sent])), chat));
    load(list, () => call('/v1/staff/chats', {}), (j) => ((j.chats ?? []).length ? h('div', { class: 'list' }, j.chats.map((/** @type {any} */ t) => h('div', { class: 'li click', onclick: () => pick(t.target, t.name) },
      h('span', { class: 'grow' }, h('b', null, t.name), ' ', t.waiting ? chip('waiting for you', 'warn') : null, t.frozen ? chip('frozen', 'blue') : null), stamp(t.lastAt))))
      : empty('No open chats.')));
    load(sent, () => call('/v1/staff/messages', {}), (j) => table(j.messages ?? [], [
      { key: 'at', label: 'When', show: (r) => stamp(r.at) }, { key: 'target', label: 'To', show: (r) => who(r.target, r.name) },
      { key: 'staff', label: 'From', get: (r) => r.staff?.name ?? '' }, { key: 'text', label: 'Message' },
      { key: 'state', label: '', get: (r) => r.label ?? r.state, show: (r) => chip(r.label ?? r.state ?? '', r.okAt ? 'on' : '') }], { empty: 'No messages sent.' }));
    if (arg) pick(arg, arg);
    else put(chat, card('', [empty('Pick a chat on the left.')]));
  },
});
