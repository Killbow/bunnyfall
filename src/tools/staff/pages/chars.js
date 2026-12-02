// Players: everyone who plays, as characters. Who is on now first; filter by state; one click opens them.
import { h, put, embedded } from '../core.js';
import { num } from '../fmt.js';
import { card, table, stamp, stateChips, sel, skeleton } from '../ui.js';
import { allChars, loadChars, onChars, charsReady } from '../store.js';
import { page, openChar, here } from '../nav.js';
import { follow } from '../game.js';
import * as D from '../dialogs.js';

const FILTERS = [['all', 'Everyone'], ['online', 'Playing now'], ['flagged', 'Banned, muted or frozen'], ['held', 'Trade holds'], ['dead', 'Dead']];
/** @param {any} c @param {string} f */
const keep = (c, f) => (f === 'online' ? c.playing || c.account?.online : f === 'flagged' ? c.banned || c.muted || c.frozen : f === 'held' ? !!c.held : f === 'dead' ? c.dead : !c.dead);

/** Quick buttons on a playing character's row. @param {any} c */
export const rowActs = (c) => h('div', { class: 'row-acts' },
  embedded ? h('button', { class: 'small', onclick: () => follow(c) }, 'Follow') : null,
  h('button', { class: 'small ghost', onclick: () => D.messageDialog(c) }, 'Message'),
  h('button', { class: 'small ghost', onclick: () => D.giveItemDialog(c) }, 'Give'));

page({
  key: 'chars', label: 'Players', nav: true, hint: 'Every character, who is on now, banned, muted, frozen',
  draw(root, arg) {
    let f = arg || 'online';
    const filter = sel(/** @type {any} */ (FILTERS), f);
    const box = h('div', null, skeleton(8));
    const count = h('span', { class: 'dim' });
    const draw = () => {
      if (!charsReady()) return;
      const list = allChars().filter((c) => keep(c, f));
      const players = new Set(list.map((c) => c.account.id)).size;
      count.textContent = `${num(list.length)} characters · ${num(players)} players`;
      put(box, table(list, [
        { key: 'name', label: 'Name', show: (c) => h('b', null, c.name) },
        { key: 'level', label: 'Level', cls: 'num' }, { key: 'className', label: 'Class' }, { key: 'race', label: 'Race' },
        { key: 'player', label: 'Player', get: (c) => c.account?.name ?? '' },
        { key: 'state', label: 'State', get: (c) => stateChips(c).map((x) => x.textContent).join(' '), show: (c) => stateChips(c) },
        { key: 'savedAt', label: 'Last saved', show: (c) => stamp(c.savedAt) },
        { key: 'acts', label: '', sort: false, show: (c) => (c.playing ? rowActs(c) : '') },
      ], { onRow: openChar, sortBy: 'savedAt', desc: true, empty: f === 'online' ? 'Nobody is playing right now.' : 'Nobody here.', max: 1000 }));
    };
    filter.onchange = () => { f = filter.value; window.history.replaceState(null, '', `#chars/${f}`); draw(); };
    root.append(card('Players', [box], { actions: [filter, count, h('button', { class: 'ghost', onclick: () => loadChars(true).then(draw) }, 'Refresh')] }));
    // A list that was empty fills itself once the characters arrive; a drawn one waits for Refresh, so a typed filter stays.
    loadChars().then(draw);
    return onChars(() => { if (here().key === 'chars' && !box.querySelector('table')) draw(); });
  },
});
