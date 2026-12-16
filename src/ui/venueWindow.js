// @ts-check
// A venue's window (RP11-RP15): its sign, its menu (the home trader's stock, ordered through the market), the people
// who serve there with tips, and, for the owner and staff, opening and the sign's words. Built from the kit; the
// game's side (what the buttons ask of the server) comes in `deps` from src/homes/venueHost.js.
import { openWindow, uiButton, uiPanel, uiRow as kitRow, uiNote, uiChip, uiInput, uiField, uiSelect, uiEmpty, uiLoading, h, toast } from './kit/kit.js';
import { t } from './textManager.js';
import { VENUE_KINDS, VENUE_NAME_MAX, VENUE_DESC_MAX, VENUE_ROLES } from '../net/venueLaw.js';
import { TIP_AMOUNTS } from '../net/tipLaw.js';

// The kit's row, typed for this file (kit.js is not type-checked, so its destructured options read as optional only).
const uiRow = (/** @type {{ label: any, note?: any, value?: any, onPress?: any, title?: any }} */ o) => /** @type {any} */ (kitRow)(o);

export const venueKindWord = (/** @type {string} */ k) => ({
  tavern: t('venue.kind.tavern', 'Tavern'), inn: t('venue.kind.inn', 'Inn'), shop: t('venue.kind.shop', 'Shop'),
  hall: t('venue.kind.hall', 'Hall'), chapel: t('venue.kind.chapel', 'Chapel'),
})[k] ?? k;
export const venueRoleWord = (/** @type {string} */ r) => ({
  owner: t('venue.role.owner', 'Owner'), bartender: t('venue.role.bartender', 'Bartender'), host: t('venue.role.host', 'Host'), steward: t('venue.role.steward', 'Steward'),
})[r] ?? r;
/** "Open for 2 more hours" or "Closed". */
export function venueOpenWords(/** @type {any} */ v, /** @type {number} */ nowS) {
  if (!v?.open || !(v.openUntil > nowS)) return t('venue.closed', 'Closed');
  const h = Math.max(1, Math.ceil((v.openUntil - nowS) / 3600));
  return t('venue.openFor', 'Open, about {h} hour(s) left', { h });
}

/**
 * @param {{ place: { mapId: number, buildingKey: number }, deps: any }} o
 * deps: get, menuRead, nameOf, buy, tip, myAccount, setSign, open, staff, drop, character, townOf, say, nowS
 */
export function openVenueWindow({ place, deps }) {
  const body = h('div', { class: 'venue-body' }, uiLoading());
  const win = openWindow({ title: t('venue.title', 'Venue'), body, size: 'md' });
  const said = (/** @type {any} */ r, /** @type {string} */ ok) => { toast(r?.ok ? ok : r?.text ?? deps.refusal(r?.error)); return !!r?.ok; };

  async function draw() {
    const r = await deps.get(place);
    body.replaceChildren();
    if (!r?.ok) { body.append(uiEmpty(deps.refusal(r?.error ?? 'offline'))); return; }
    const { venue: v, staff, traders, mine, owns, hall } = r.data;
    win.setTitle(v.name);
    const me = deps.myAccount();
    const mayOpen = mine.includes('open'), own = owns === true;
    body.append(uiPanel({},
      h('p', {}, uiChip(venueKindWord(v.kind)), ' ', uiChip(venueOpenWords(v, deps.nowS()), v.open ? 'good' : null)),
      uiNote(t('venue.keptBy', 'Kept by {owner} in {town}.', { owner: v.owner, town: deps.townOf(v.mapId) })),
      v.desc ? h('p', {}, v.desc) : null));
    // The menu: the home trader's stock, bought through the market as at the trader.
    const menu = uiPanel({ heading: t('venue.menu', 'Menu') });
    body.append(menu);
    if (!traders.length) menu.append(uiNote(t('venue.menu.none', 'Nothing is served here yet: the owner stocks a trader in the house to fill the menu.')));
    for (const trader of traders) {
      const stock = await deps.menuRead(trader);
      const rows = stock?.ok ? stock.data?.rows ?? [] : [];
      if (!rows.length) { menu.append(uiNote(t('venue.menu.empty', 'The trader has nothing on offer just now.'))); continue; }
      for (const row of rows) {
        const order = uiButton({ label: t('venue.order', 'Order'), onPress: () => deps.buy(trader, row).then((/** @type {any} */ b) => { toast(b?.text ?? ''); return b?.ok; }) });
        menu.append(uiRow({ label: deps.nameOf(row.item), note: deps.gold(row.price), value: row.mine ? null : order }));
      }
    }
    // The people who serve here, with a tip for each (never oneself).
    // A hall's tips go to the staff its Captain named; the Company's name is no person to tip.
    const people = [...(hall ? [] : [{ id: v.ownerId, name: v.owner, role: 'owner' }]), ...staff];
    const serve = uiPanel({ heading: t('venue.serving', 'Serving here') });
    body.append(serve);
    for (const p of people) {
      const tips = p.id === me ? null : h('span', {}, ...TIP_AMOUNTS.map((g) => uiButton({ label: t('venue.tip', 'Tip {g}', { g }), onPress: () => deps.tip({ to: p.id, gold: g, venue: place })
        .then((/** @type {any} */ x) => said(x, t('venue.tipped', 'You tip {name} {g} gold.', { name: p.name, g }))) })));
      serve.append(uiRow({ label: p.name, note: venueRoleWord(p.role), value: tips }));
    }
    if (mayOpen) body.append(openPanel(v));
    if (own) body.append(ownerPanel(v, staff));
  }

  function openPanel(/** @type {any} */ v) {
    const p = uiPanel({ heading: t('venue.doors', 'Opening') });
    const btn = (/** @type {number} */ hours, /** @type {string} */ label) => uiButton({ label, kind: hours && !v.open ? 'primary' : null,
      onPress: () => deps.open(place, hours).then((/** @type {any} */ r) => { if (said(r, hours ? t('venue.opened', 'The venue is open.') : t('venue.closedNow', 'The venue is closed.'))) void draw(); }) });
    p.append(h('div', { class: 'acts' }, btn(2, t('venue.open2', 'Open 2 hours')), btn(6, t('venue.open6', 'Open 6 hours')), btn(0, t('venue.closeDoors', 'Close the doors'))));
    if (v.entry !== 'public') p.append(uiNote(t('venue.needsPublic', 'Open the home to the public first, at its door.')));
    return p;
  }

  function ownerPanel(/** @type {any} */ v, /** @type {any[]} */ staff) {
    const p = uiPanel({ heading: t('venue.sign', 'The sign') });
    const name = uiInput({ value: v.name, maxLength: VENUE_NAME_MAX, label: t('venue.name', 'Name') });
    const desc = uiInput({ value: v.desc, maxLength: VENUE_DESC_MAX, multiline: true, label: t('venue.desc', 'Description') });
    const kind = uiSelect({ options: VENUE_KINDS.map((k) => ({ value: k, label: venueKindWord(k) })), value: v.kind, label: t('venue.kind', 'Kind') });
    p.append(uiField(t('venue.name', 'Name'), name), uiField(t('venue.kind', 'Kind'), kind), uiField(t('venue.desc', 'Description'), desc),
      uiButton({ label: t('venue.save', 'Save the sign'), onPress: () => deps.setSign({ ...place, kind: kind.value, name: name.value, desc: desc.value })
        .then((/** @type {any} */ r) => { if (said(r, t('venue.saved', 'The sign is changed.'))) void draw(); }) }));
    const who = uiInput({ maxLength: 41, label: t('venue.staff.who', 'Player or character name') });
    const role = uiSelect({ options: Object.keys(VENUE_ROLES).map((r) => ({ value: r, label: venueRoleWord(r) })), value: 'bartender', label: t('venue.staff.role', 'Role') });
    p.append(h('h3', {}, t('venue.staff', 'Staff')), uiField(t('venue.staff.who', 'Player or character name'), who), uiField(t('venue.staff.role', 'Role'), role),
      uiButton({ label: t('venue.staff.add', 'Name them'), onPress: () => deps.staff(place, who.value, role.value)
        .then((/** @type {any} */ r) => { if (said(r, t('venue.staff.added', '{name} works here now.', { name: r?.data?.name ?? who.value }))) void draw(); }) }));
    for (const s of staff) {
      p.append(uiRow({ label: s.name, note: venueRoleWord(s.role), value: uiButton({ label: t('venue.staff.remove', 'Let go'),
        onPress: () => deps.staff(place, s.name, null).then((/** @type {any} */ r) => { if (said(r, t('venue.staff.removed', '{name} no longer works here.', { name: s.name }))) void draw(); }) }) }));
    }
    p.append(uiNote(t('venue.hostNote', 'You and your hosts and stewards may use /narrate, /npc, /scene, /music and /handout inside this house. Each act carries your name.')),
      uiButton({ label: t('venue.drop', 'Take the sign down'), kind: 'danger', onPress: () => deps.drop(place).then((/** @type {any} */ r) => { if (said(r, t('venue.dropped', 'The sign is down.'))) win.close(); }) }));
    return p;
  }

  void draw().catch(() => { body.replaceChildren(uiEmpty(deps.refusal('offline'))); });
  return win;
}

/** Venues open now, in the region or everywhere; a row sets a waypoint to the house. */
export function openVenueDirectory({ deps }) {
  const body = h('div', { class: 'venue-body' }, uiLoading());
  const win = openWindow({ title: t('venue.directory', 'Open venues'), body, size: 'md' });
  void Promise.resolve(deps.list()).then((/** @type {any} */ r) => {
    body.replaceChildren();
    const rows = r?.ok ? r.data?.venues ?? [] : null;
    if (!rows) { body.append(uiEmpty(deps.refusal(r?.error ?? 'offline'))); return; }
    if (!rows.length) { body.append(uiEmpty(t('venue.directory.none', 'No venue is open just now.'), t('venue.directory.hint', 'An owner opens one from their home\'s door.'))); return; }
    body.append(uiNote(t('venue.directory.pick', 'Choose a venue to set a waypoint to its door.')));
    for (const v of rows) {
      body.append(uiRow({ label: v.name, note: `${venueKindWord(v.kind)} · ${deps.townOf(v.mapId)} · ${venueOpenWords(v, deps.nowS())}`,
        title: v.desc || null, onPress: () => { if (deps.waypoint(v)) toast(t('venue.waypoint', 'Waypoint set to {name}.', { name: v.name })); } }));
    }
  }).catch(() => body.replaceChildren(uiEmpty(deps.refusal('offline'))));
  return win;
}
