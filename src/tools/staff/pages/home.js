// Home: what staff open the panel for. Paperdolls waiting, who is playing, live events, then everything the server
// thinks needs a look (/v1/staff/home watches: reports, watch list, gains past the allowance, contested pieces...).
// It refreshes itself every 30 s while the tab is in view and no dialog is open.
import { h, put, call, isAdmin } from '../core.js';
import { num } from '../fmt.js';
import { card, chip, levelChip, skeleton, empty, errorBox } from '../ui.js';
import { allChars, loadChars } from '../store.js';
import { page, go, openChar, openAccount, here } from '../nav.js';
import { charLine } from '../pickers.js';
import { rowActs } from './chars.js';
import { eventRow, startEventDialog } from '../events.js';
import * as D from '../dialogs.js';

/** Where each server watch leads. */
const WATCH_PAGE = /** @type {Record<string, string>} */ ({ reports: 'reports', watchlist: 'watch', economy: 'tool/market', gains: 'tool/economy', contested: 'tool/items', bursts: 'tool/server', monsters: 'tool/server', freeze: 'inbox', status: 'tool/server' });

/** @param {string} label @param {HTMLElement} n @param {string} to @param {string} sub */
const tile = (label, n, to, sub) => h('button', { class: 'tile', onclick: () => go(...(/** @type {[string, string?]} */ (to.split('/')))) }, h('span', { class: 'tile-n' }, n), h('span', { class: 'tile-l' }, label), h('span', { class: 'dim small' }, sub));

page({
  key: 'home', label: 'Home', nav: true, hint: 'Paperdolls, players online, events and what needs a look',
  draw(root) {
    const nSkins = h('span', null, '-'), nOn = h('span', null, '-'), nEv = h('span', null, '-'), nAtt = h('span', null, '-');
    const online = h('div', null, skeleton(4)), events = h('div', null, skeleton(2)), skins = h('div', null, skeleton(2)), attention = h('div', null, skeleton(4));
    root.append(
      h('div', { class: 'tiles' }, tile('Paperdolls waiting', nSkins, 'skins', 'review uploads'), tile('Playing now', nOn, 'chars/online', 'see who is on'),
        tile('Events live', nEv, 'events', 'start or watch one'), tile('Need a look', nAtt, 'reports', 'reports and flags')),
      h('div', { class: 'grid home-grid' },
        card('Playing now', [online], { actions: [h('button', { class: 'ghost small', onclick: () => go('chars', 'online') }, 'All players')] }),
        h('div', null,
          card('Events', [events], { actions: [h('button', { class: 'primary small', onclick: () => startEventDialog() }, 'Start an event')] }),
          card('Paperdolls waiting', [skins], { actions: [h('button', { class: 'ghost small', onclick: () => go('skins') }, 'Review')] }))),
      card('Needs a look', [attention], { sub: 'What the server flagged, most urgent first.' }),
      card('Quick actions', [h('div', { class: 'actions' },
        h('button', { onclick: () => D.giveItemDialog(null) }, 'Give an item'), h('button', { onclick: () => D.greedDialog(null, 'gold') }, 'Give gold'),
        h('button', { onclick: () => D.greedDialog(null, 'nyx') }, 'Give Dusk Tokens'), h('button', { onclick: () => D.sealsDialog(null) }, 'Give Psijic Seals'),
        isAdmin() ? h('button', { onclick: () => D.sealsAllDialog() }, 'Psijic Seals for everyone') : null,
        h('button', { onclick: () => go('notices') }, 'Post a notice'), h('button', { onclick: () => go('inbox') }, 'Player chats'))]),
    );

    const fill = async (/** @type {boolean} */ fresh) => {
      const [, ev, sk, home] = await Promise.all([
        loadChars(fresh),
        call('/v1/staff/events', {}, { keep: 20_000, fresh }),
        call('/v1/staff/skins/queue', { status: 'pending' }, { keep: 30_000, fresh }),
        call('/v1/staff/home', { n: 5 }, { keep: 20_000, fresh }),
      ]);
      if (here().key !== 'home') return;
      const on = allChars().filter((c) => c.playing).sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
      nOn.textContent = num(on.length);
      put(online, on.length ? h('div', { class: 'list' }, on.map((c) => h('div', { class: 'li click', onclick: (/** @type {any} */ e) => { if (!e.target.closest('button')) openChar(c); } }, h('span', { class: 'grow' }, charLine(c)), rowActs(c))))
        : empty('Nobody is playing right now.'));

      if (ev.error) put(events, errorBox(ev));
      else {
        const live = (ev.events ?? []).filter((/** @type {any} */ e) => e.live || e.state === 'live' || e.state === 'starting');
        nEv.textContent = num(live.length);
        const recent = (ev.events ?? []).filter((/** @type {any} */ e) => !live.includes(e)).slice(0, 3);
        put(events, live.length ? h('div', { class: 'list' }, live.map(eventRow)) : empty('No event running.'),
          recent.length ? h('details', null, h('summary', { class: 'dim' }, 'Recent'), h('div', { class: 'list' }, recent.map(eventRow))) : null);
      }

      if (sk.error) put(skins, errorBox(sk));
      else {
        const list = sk.skins ?? [];
        nSkins.textContent = list.length >= 20 ? '20+' : num(list.length);
        put(skins, list.length ? h('div', { class: 'thumbs' }, list.slice(0, 6).map((/** @type {any} */ s) => h('button', { class: 'thumb', title: `${s.name} by ${s.owner}`, onclick: () => go('skins') },
          s.front ? h('img', { src: `data:image/png;base64,${s.front}`, alt: s.name }) : h('span', null, s.name), h('span', { class: 'small' }, s.owner))))
          : empty('Nothing waiting.'));
      }

      if (home.error) { put(attention, errorBox(home)); nAtt.textContent = '-'; return; }
      const watches = (home.watches ?? []).filter((/** @type {any} */ w) => w.total > 0);
      nAtt.textContent = num(watches.reduce((s, /** @type {any} */ w) => s + w.total, 0));
      put(attention, watches.length ? h('div', { class: 'grid' }, watches.map((/** @type {any} */ w) => h('div', { class: 'watch' },
        h('div', { class: 'row' }, h('b', null, w.label), w.high ? chip(`${w.high} urgent`, 'bad') : null, h('span', { class: 'grow' }),
          h('a', { href: `#${WATCH_PAGE[w.id] ?? 'reports'}` }, w.total > w.items.length ? `all ${num(w.total)}` : 'open')),
        h('div', { class: 'list' }, w.items.map((/** @type {any} */ x) => h('div', { class: `li${x.sub ? ' click' : ''}`, onclick: x.sub ? () => openAccount(x.sub) : null },
          levelChip(x.level), h('span', { class: 'grow' }, x.name ? h('b', null, x.name) : null, ' ', h('span', { class: 'dim' }, x.why ?? '')))))))) : empty('Nothing needs a look. All quiet.'));
    };
    fill(false);
    const t = window.setInterval(() => { if (!document.hidden && !document.querySelector('.veil') && here().key === 'home') fill(true); }, 30_000);
    return () => clearInterval(t);
  },
});
