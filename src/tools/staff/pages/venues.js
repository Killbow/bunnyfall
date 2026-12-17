// Venues: every player venue that stands, and what owners, Captains and staff did at them (server-account/src/venues.js,
// table venue_audit). Read only: staff change nothing here (decision D-13 asks only that hosting be audited).
import { h, call } from '../core.js';
import { card, chip, empty, load, stamp } from '../ui.js';
import { page } from '../nav.js';

const ACT_WORDS = Object.freeze({ set: 'put up the sign', drop: 'took the sign down', open: 'opened', close: 'closed', staff: 'named staff', unstaff: 'let staff go' });

page({
  key: 'venues', label: 'Venues', nav: true, hint: 'Player venues and the record of who opened them and named their staff',
  draw(root) {
    const list = h('div');
    const draw = (/** @type {any} */ place = null) => load(list, () => call('/v1/staff/venues', place ?? {}), (j) => h('div', {},
      (j.venues ?? []).length ? h('div', { class: 'list' }, j.venues.map((/** @type {any} */ v) => h('div', { class: 'notice' },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, v.name), chip(v.kind), v.hall ? chip('hall') : null,
          v.openUntil ? chip('open') : null,
          h('button', { class: 'small ghost', onclick: () => draw({ mapId: v.mapId, buildingKey: v.buildingKey }) }, 'Its record')),
        h('div', { class: 'dim small' }, `${v.owner}${v.by ? ` · sign by ${v.by}` : ''} · map ${v.mapId}, building ${v.buildingKey}`))))
        : empty('No venue stands.'),
      h('h3', {}, place ? `Record for map ${place.mapId}, building ${place.buildingKey}` : 'Newest acts at every venue'),
      (j.acts ?? []).length ? h('div', { class: 'list' }, j.acts.map((/** @type {any} */ a) => h('div', { class: 'notice' },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, `${a.by ?? a.actor} ${ACT_WORDS[/** @type {keyof typeof ACT_WORDS} */ (a.act)] ?? a.act}`), a.detail ? chip(a.detail) : null),
        h('div', { class: 'dim small' }, `map ${a.mapId}, building ${a.buildingKey} · `, stamp(a.at)))))
        : empty('Nothing recorded yet.')));
    root.append(card('Player venues', [list], { sub: 'Homes and Company halls their owners run as taverns, inns, shops, halls or chapels. Hosts\' narration carries their name to everyone in the room; this record keeps who put up each sign, opened it and named its staff.' }));
    draw();
  },
});
