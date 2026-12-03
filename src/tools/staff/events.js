// @ts-check
// Staff events on the panel: the Events page, the event row (Home shows live ones too) and the start-event form.
// Moved here unchanged from staffPanel.js; the staff events work owns this file (see the staff-events-* codex cards).
import { h, call, why, toast, embedded } from './core.js';
import { ago, norm } from './fmt.js';
import { dialog, field, sel, confirmAct } from './ui.js';
import { ask } from './game.js';
import { go, here } from './nav.js';
import { STAFF_ENEMY_ROSTER, STAFF_ENEMY_FAMILIES, staffEnemyName } from '../../net/staffEvent/staffEnemyRoster.js';
import { staffBossWords } from '../staffEventWords.js';
import { DM_COLOURS } from '../../net/dmLaw.js';

async function fill(/** @type {HTMLElement} */ box, /** @type {() => Promise<any[]|string>} */ get, empty = 'Nothing here.') {
  box.replaceChildren(h('div', { class: 'dim' }, 'Loading...'));
  const r = await get();
  if (typeof r === 'string') box.replaceChildren(h('div', { class: 'bad' }, r));
  else box.replaceChildren(...(r.length ? r : [h('div', { class: 'dim' }, empty)]));
}

export const monsterName = (/** @type {number} */ v) => staffEnemyName(v);
const EVENT_KINDS_MAX = 12;
// The boss picker: one group per family, land kinds only (the law refuses a water boss).
function bossSelect() {
  const s = h('select', null, h('option', { value: '' }, 'Pick the boss'));
  for (const fam of STAFF_ENEMY_FAMILIES) {
    const kinds = STAFF_ENEMY_ROSTER.filter((m) => m.family === fam && m.boss);
    if (kinds.length) s.append(h('optgroup', { label: fam }, kinds.map((m) => h('option', { value: String(m.id) }, m.name))));
  }
  return s;
}
export function eventRow(/** @type {any} */ e) {
  const ev = e.ev ?? {};
  const live = e.live || e.state === 'live' || e.state === 'starting';
  return h('div', { class: 'li' },
    h('span', { class: `chip ${live ? 'on' : ''}` }, e.state ?? (live ? 'live' : 'ended')),
    h('span', { class: 'grow' }, h('b', null, ev.nm ?? '?'), ' ', h('span', { class: 'dim' }, `${e.kills ?? 0}/${ev.n ?? '?'} kills · ${staffBossWords({ boss: e.boss ?? 'none', bossAt: e.bossAt ?? null, runner: e.runner ?? null, swapped: !!e.swapped, ev })} · ${e.fighters ?? 0} fighting · ${ago(e.at)}`)),
    live ? h('button', { onclick: () => eventOp('boss', e.id, 'Boss called.') }, 'Bring the boss') : null,
    live ? h('button', { class: 'danger', onclick: async () => { if (await confirmAct(`End ${ev.nm}?`, 'The event stops for everyone in it, now.', { label: 'End it' })) eventOp('end', e.id, 'Event ended.'); } }, 'End') : h('button', { class: 'ghost', onclick: () => eventOp('clear', e.id, 'Cleared.') }, 'Clear'));
}
async function eventOp(/** @type {string} */ op, /** @type {string} */ id, /** @type {string} */ done) {
  const j = await call('/v1/staff/event', { op, id });
  if (j.error) toast(why(j), true); else { toast(done); go(here().key); }
}
export function eventsPage(/** @type {HTMLElement} */ root) {
  const box = h('div', { class: 'list' });
  root.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('h2', { style: 'margin:0' }, 'Events'), h('span', { style: 'flex:1' }),
    h('button', { class: 'primary', onclick: () => startEventDialog() }, 'Start an event'), h('button', { onclick: () => go('events') }, 'Refresh')), h('div', { class: 'section' }, box)));
  fill(box, async () => { const j = await call('/v1/staff/events'); return j.error ? why(j) : (j.events ?? []).map(eventRow); }, 'No events yet.');
}
export async function startEventDialog() {
  /** @type {any} */ const place = { rg: null, loc: -1, px: null, py: null, kind: null };
  const placeLine = h('div', { class: 'dim' }, 'No place picked.');
  const name = h('input', { type: 'text', maxLength: 48, placeholder: 'shown to players, e.g. Raid on Daggerfall' });
  const setPlace = (/** @type {any} */ p) => {
    Object.assign(place, p);
    placeLine.textContent = `${p.label ?? 'Picked'}: map ${p.px}, ${p.py}${p.loc >= 0 ? '' : ' (open ground)'}`; placeLine.className = 'ok';
    if (!name.value && p.nm) name.value = p.nm;
  };
  const region = h('select'), town = h('select');
  /** @type {any[]} */ let places = [];
  const placeBits = h('div');
  if (embedded) {
    const r = await ask({ dfoStaff: 'regions?' }, 'regions');
    region.replaceChildren(h('option', { value: '' }, 'Pick a region'), ...(r?.names ?? []).map((/** @type {string} */ n, /** @type {number} */ i) => h('option', { value: String(i) }, n)));
    region.onchange = async () => {
      if (region.value === '') return;
      const p = await ask({ dfoStaff: 'places?', region: Number(region.value) }, 'places');
      places = p?.list ?? [];
      town.replaceChildren(h('option', { value: '' }, 'Pick a place'), ...places.map((x, i) => h('option', { value: String(i) }, `${x.name} (${x.kind})`)));
    };
    town.onchange = () => { const x = places[Number(town.value)]; if (x) setPlace({ rg: Number(region.value), loc: x.loc, px: x.px, py: x.py, kind: x.kind, nm: x.name, label: x.name }); };
    placeBits.append(h('div', { class: 'row' }, h('button', { onclick: async () => {
      const here = await ask({ dfoStaff: 'here?' }, 'here');
      if (!here || here.region == null) { toast('The game did not say where you stand (go outdoors).', true); return; }
      setPlace({ rg: here.region, loc: here.loc ?? -1, px: here.px, py: here.py, kind: here.kind, nm: here.place ?? here.name, label: here.place ?? here.name ?? 'Where you stand' });
    } }, 'Where I stand'), h('span', { class: 'dim' }, 'or'), region, town));
  } else {
    const rg = h('input', { type: 'number', placeholder: 'region number' }), px = h('input', { type: 'number', placeholder: 'map x' }), py = h('input', { type: 'number', placeholder: 'map y' });
    const set = () => { if (rg.value && px.value && py.value) setPlace({ rg: Number(rg.value), loc: -1, px: Number(px.value), py: Number(py.value), label: 'By hand' }); };
    for (const x of [rg, px, py]) x.addEventListener('input', set);
    placeBits.append(h('div', { class: 'dim' }, 'Open this panel from the ST button in game to pick the place from the map or where you stand. Here it is set by hand (the game shows map x, y with /pos).'), h('div', { class: 'row' }, rg, px, py));
  }
  /** @type {number[]} */ const picked = [];
  const chips = h('div', { class: 'row' });
  const mq = h('input', { type: 'search', placeholder: 'Add monsters: skeleton, orc, vampire...' });
  const mlist = h('div', { class: 'picklist', hidden: true });
  const drawChips = () => chips.replaceChildren(...(picked.length ? picked.map((v) => h('span', { class: 'chip warn' }, monsterName(v), h('a', { href: '#', onclick: (/** @type {Event} */ e) => { e.preventDefault(); picked.splice(picked.indexOf(v), 1); drawChips(); } }, ' x'))) : [h('span', { class: 'dim' }, 'No monsters yet.')]));
  const pick = (/** @type {number[]} */ ids) => {
    let full = false;
    for (const v of ids) { if (picked.includes(v)) continue; if (picked.length >= EVENT_KINDS_MAX) { full = true; break; } picked.push(v); }
    if (full) toast(`An event takes at most ${EVENT_KINDS_MAX} kinds of monster.`, true);
    mq.value = ''; mlist.hidden = true; drawChips();
  };
  // Matches grouped by family; a family heading adds every match in it. A blank search with focus lists everything.
  const drawMatches = () => {
    const n = norm(mq.value).trim();
    const hits = STAFF_ENEMY_ROSTER.filter((m) => !n || norm(m.name).includes(n) || norm(m.family).includes(n));
    mlist.replaceChildren(...STAFF_ENEMY_FAMILIES.flatMap((fam) => {
      const inFam = hits.filter((m) => m.family === fam);
      if (!inFam.length) return [];
      return [h('div', { class: 'row', style: 'padding:6px 10px 2px;gap:8px' }, h('b', null, fam), h('a', { href: '#', onmousedown: (/** @type {Event} */ e) => { e.preventDefault(); pick(inFam.map((m) => m.id)); } }, `Add all ${inFam.length}`)),
        ...inFam.map((m) => h('div', { class: 'item', onmousedown: (/** @type {Event} */ e) => { e.preventDefault(); pick([m.id]); } }, m.name, m.land ? null : h('span', { class: 'chip', style: 'margin-left:6px' }, 'water')))];
    }));
    mlist.hidden = !hits.length;
  };
  mq.addEventListener('input', drawMatches);
  mq.addEventListener('focus', drawMatches);
  mq.addEventListener('blur', () => { mlist.hidden = true; });
  drawChips();
  const total = h('input', { type: 'number', value: '60', min: '1', max: '500' }), meter = h('input', { type: 'number', value: '40', min: '1', max: '500' });
  const boss = bossSelect();
  const size = h('input', { type: 'range', min: '150', max: '300', value: '200' }), sizeTxt = h('span', { class: 'dim' }, '200%');
  size.oninput = () => { sizeTxt.textContent = `${size.value}%`; };
  const health = h('input', { type: 'number', value: '10', min: '1', max: '100' });
  const mins = sel([[30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours'], [0, 'Until I end it']], 60);
  const endAtBoss = h('input', { type: 'checkbox', checked: true });
  const announce = h('input', { type: 'checkbox', checked: true });
  const txt = (/** @type {string} */ ph, max = 140) => h('input', { type: 'text', maxLength: max, placeholder: ph });
  const tx = txt('Start line, e.g. Sifrit stirs beneath Daggerfall!'), bl = txt('Line when the boss appears'), el = txt('Line when it ends');
  const lb = txt('Map label, e.g. The siege of Daggerfall', 40), bn = txt('Boss name, e.g. Sifrit the Forbidden One', 32);
  // DM-LINES: the event's lines show in the Dungeon Master's banner, in this colour.
  const dc = sel(Object.keys(DM_COLOURS).filter((k) => k !== 'nyx').map((k) => /** @type {[any, string]} */ ([k, k])), 'orange');
  const rk = h('input', { type: 'number', value: '3', min: '3', max: '500' });
  const gd = h('input', { type: 'number', value: '0', min: '0', max: '100000' }), sv = h('input', { type: 'number', value: '0', min: '0', max: '100' });
  const mb = h('input', { type: 'number', value: '0', min: '0', max: '5' }), wv = h('input', { type: 'number', value: '0', min: '0', max: '20' });
  const extras = h('details', null, h('summary', { class: 'dim' }, 'Announcements, map label, boss name and rewards (optional)'),
    h('div', { class: 'fields' }, field('Tell everyone online', h('label', null, announce, ' say it when it starts and ends')), field('Map label', lb), field('Line colour', dc, 'like /dm')),
    field('Start line', tx), h('div', { class: 'fields' }, field('Boss line', bl), field('End line', el)),
    field('Boss name', bn),
    h('div', { class: 'dim' }, 'Mid bosses are smaller bosses the meter calls on the way up (spread evenly before the big one). A wave is extra monsters that stand with the boss.'),
    h('div', { class: 'fields' }, field('Mid bosses (0-5)', mb), field('Wave with the boss (0-20)', wv)),
    h('div', { class: 'dim' }, 'Pay for the players who fought: every one with enough kills gets it when the event ends (Argents go to the account, gold to the character, on top of the usual loot).'),
    h('div', { class: 'fields' }, field('Kills needed (3+)', rk), field('Gold each', gd), field('Imperial Argents each (max 100)', sv)));
  dialog('Start an event', 'Monsters keep coming at the place until enough fall, then the boss shows up.', [
    field('Where', h('div', null, placeBits, placeLine)),
    field('Name', name),
    field('Monsters', h('div', null, chips, h('div', { style: 'height:6px' }), mq, mlist)),
    h('div', { class: 'fields' }, field('Monsters in all', total), field('Kills before the boss', meter), field('Boss', boss), field('Boss health (x its normal)', health)),
    h('div', { class: 'fields' }, field('Boss size', h('div', { class: 'row' }, size, sizeTxt)), field('Runs for', mins), field('Ends', h('label', null, endAtBoss, ' when the boss falls'))),
    extras,
  ], {
    label: 'Start', run: async () => {
      if (place.rg == null || place.px == null) return 'Pick where it happens.';
      if (!picked.length) return 'Add at least one monster.';
      if (boss.value === '') return 'Pick the boss.';
      if (!name.value.trim()) return 'Give it a name.';
      const n = Number(total.value), m = Math.min(Number(meter.value), n);
      const ev = { rg: place.rg, loc: place.loc ?? -1, px: place.px, py: place.py, nm: name.value.trim(), ct: place.loc >= 0 && place.kind === 'town' ? 1 : 0, mt: picked, n, m,
        b: Number(boss.value), bs: Number(size.value), bh: Number(health.value), mins: Number(mins.value), eb: endAtBoss.checked ? 1 : 0,
        an: announce.checked ? 1 : 0, tx: tx.value.trim(), bl: bl.value.trim(), el: el.value.trim(), lb: lb.value.trim(), bn: bn.value.trim(),
        rk: Number(rk.value) || 3, gd: Math.floor(Number(gd.value)) || 0, sv: Math.floor(Number(sv.value)) || 0,
        mb: Math.max(0, Math.min(5, Math.floor(Number(mb.value)) || 0)), wv: Math.max(0, Math.min(20, Math.floor(Number(wv.value)) || 0)), dc: dc.value };
      const j = await call('/v1/staff/event', { op: 'start', ev });
      if (j.error) return why(j);
      toast(`${ev.nm} has begun.`);
      if (here().key === 'events' || here().key === 'home') go(here().key);
    },
  });
}
