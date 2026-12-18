// @ts-check
// The World Map's layers, grouped as a traveller thinks of them, the four presets, and the small icons the key, the
// markers and the feed share.
import { t } from '../textManager.js';
import { ENGINE_RED_CSS } from '../engineFall/engineMapMark.js';
import { ED_CSS } from '../../net/eliteDungeonLaw.js';
import { CROMWARK_BORDER_CSS } from '../../world/wild/cromwark.js';
import { BOUNTY_RING_CSS } from '../bountyMapMark.js';
import { LODE_RING_CSS } from '../lodeMapMark.js';
import { POI_RING_CSS } from '../poi/poiMapMark.js';
import { VENDOR_MARK_CSS } from '../vendorMapMark.js';
import { WAGON_MARK_CSS } from '../wagonMapMark.js';
import { TRAVELLER_MARK_CSS } from '../partyMapMarks.js';
import { LANDMARK_MARK_CSS } from '../../world/landmarks/landmarkMarks.js';

const SITE_LAYERS = ['home', 'temple', 'graveyard'];

export const LAYER_GROUPS = Object.freeze([
  { g: 'around', items: ['roads', 'tracks', 'city', 'town', 'village', ...SITE_LAYERS, 'dungeon', 'names', 'landmark', 'poi', 'shop'] },
  { g: 'trade', items: ['net', 'rumours', 'danger', 'lode'] },
  { g: 'holds', items: ['companies', 'charters'] },
  { g: 'now', items: ['raid', 'engine', 'gate', 'elite', 'wild', 'march', 'zone', 'blight', 'bounty', 'fest'] },
  { g: 'people', items: ['party', 'quest', 'wagon', 'trav'] },
]);
export const ALL_LAYERS = Object.freeze(LAYER_GROUPS.flatMap((g) => g.items));
export const PRESETS = Object.freeze([
  { k: 'all', on: ALL_LAYERS },
  { k: 'plan', on: ['roads', 'tracks', 'city', 'town', 'village', ...SITE_LAYERS, 'dungeon', 'names', 'landmark', 'poi', 'shop', 'danger', 'raid', 'engine', 'gate', 'elite', 'wild', 'march', 'zone', 'blight', 'bounty', 'fest', 'party', 'quest', 'wagon', 'trav'] },
  { k: 'trade', on: ['roads', 'tracks', 'city', 'town', 'shop', 'net', 'rumours', 'danger', 'lode', 'companies', 'charters', 'raid', 'blight', 'wagon', 'trav'] },
  { k: 'now', on: ['roads', 'city', 'town', 'names', 'raid', 'engine', 'gate', 'elite', 'wild', 'march', 'zone', 'blight', 'bounty', 'fest', 'party', 'quest', 'wagon', 'trav'] },
]);
/** @param {Set<string>} on @returns {string} the preset these layers are, or '' */
export const presetOf = (on) => (PRESETS.find((p) => p.on.length === on.size && p.on.every((k) => on.has(k)))?.k ?? '');

export const groupLabel = (g) => ({
  around: t('worldMap.group.around', 'Getting around'), trade: t('worldMap.group.trade', 'Trade'),
  holds: t('worldMap.group.holds', 'Who holds what'), now: t('worldMap.group.now', 'Happening now'), people: t('worldMap.group.people', 'People'),
})[g] ?? g;
export const layerLabel = (k) => ({
  roads: t('worldMap.layer.roads', 'Roads'), tracks: t('worldMap.layer.tracks', 'Tracks'), city: t('worldMap.layer.city', 'Cities'),
  town: t('worldMap.layer.town', 'Towns'), village: t('worldMap.layer.village', 'Villages'), dungeon: t('worldMap.layer.dungeon', 'Big dungeons'),
  home: t('worldMap.layer.home', 'Homes'), temple: t('worldMap.layer.temple', 'Temples'), graveyard: t('worldMap.layer.graveyard', 'Graveyards'),
  names: t('worldMap.layer.names', 'Region names'), net: t('worldMap.layer.net', 'My trade links'), rumours: t('worldMap.layer.rumours', 'Rumours: who wants what'),
  danger: t('worldMap.layer.danger', 'Dangerous roads'), companies: t('worldMap.layer.companies', 'Company holdings'), charters: t('worldMap.layer.charters', 'City charters'),
  raid: t('worldMap.layer.raid', 'Raids'), engine: t('worldMap.layer.engine', 'Engine Falls'), gate: t('worldMap.layer.gate', 'Gates and omens'), zone: t('worldMap.layer.zone', 'Event zones'), blight: t('worldMap.layer.blight', 'Blight'), fest: t('worldMap.layer.fest', 'Festivals'),
  party: t('worldMap.layer.party', 'My party'), quest: t('worldMap.layer.quest', 'My quests'), wagon: t('worldMap.layer.wagon', 'My wagon'),
  elite: t('worldMap.layer.elite', 'Sifrit dungeons'), wild: t('worldMap.layer.wild', "Cromwark's reach"), march: t('worldMap.layer.march', 'Attacks on Cromwark'),
  bounty: t('worldMap.layer.bounty', 'Bounties and lairs'), lode: t('worldMap.layer.lode', 'Motherlodes and mines'), poi: t('worldMap.layer.poi', 'Points of interest'), landmark: t('worldMap.layer.landmark', 'Landmarks found'),
  shop: t('worldMap.layer.shop', 'Traders and lanterns'), trav: t('worldMap.layer.trav', 'Other players'),
})[k] ?? k;
export const presetLabel = (k) => ({
  all: [t('worldMap.preset.all', 'Everything'), t('worldMap.preset.allSub', 'All layers')],
  plan: [t('worldMap.preset.plan', 'Plan a trip'), t('worldMap.preset.planSub', 'Roads and trouble')],
  trade: [t('worldMap.preset.trade', 'Trade run'), t('worldMap.preset.tradeSub', 'Links, rumours, risk')],
  now: [t('worldMap.preset.now', 'What’s on'), t('worldMap.preset.nowSub', 'Events and people')],
})[k] ?? [k, ''];

export const MARK_COLOUR = Object.freeze({
  raid: '#e0284b', engine: ENGINE_RED_CSS, fest: '#17b3a9', gate: '#8b6bf0', zone: '#e0603a', blight: '#a85bd0', party: '#3fbf62', quest: '#e0a335',
  rumour: '#b8871c', danger: '#c0301f', trade: '#e3b440', company: '#e2876f',
  elite: ED_CSS, wild: CROMWARK_BORDER_CSS, march: '#d9b45a', bounty: BOUNTY_RING_CSS, lode: LODE_RING_CSS, poi: POI_RING_CSS, shop: VENDOR_MARK_CSS, trav: TRAVELLER_MARK_CSS,
  wagon: WAGON_MARK_CSS, landmark: LANDMARK_MARK_CSS,
});
export const LAYER_ICON = Object.freeze({
  roads: 'road', tracks: 'track', city: 'city', town: 'town', village: 'village', dungeon: 'dungeon', names: 'names',
  home: 'home', temple: 'temple', graveyard: 'graveyard',
  net: 'trade', rumours: 'rumour', danger: 'danger', companies: 'company', charters: 'charter',
  raid: 'raid', engine: 'engine', gate: 'gate', zone: 'zone', blight: 'blight', fest: 'fest', party: 'party', quest: 'quest',
  elite: 'elite', wild: 'wild', march: 'march', bounty: 'bounty', lode: 'lode', poi: 'poi', shop: 'shop', trav: 'trav', wagon: 'wagon', landmark: 'landmark',
});
export const LAYER_COLOUR = Object.freeze({
  roads: '#e8d29a', tracks: '#c99a5e', city: '#ff9a6a', town: '#ffb26a', village: '#e3c48a', dungeon: '#b7b3c9', names: '#e9e4d9',
  home: '#f6ce90', temple: '#aadde9', graveyard: '#dcc6ed',
  net: MARK_COLOUR.trade, rumours: MARK_COLOUR.trade, danger: '#e8412f', companies: MARK_COLOUR.company, charters: MARK_COLOUR.company,
  raid: MARK_COLOUR.raid, engine: MARK_COLOUR.engine, gate: MARK_COLOUR.gate, zone: MARK_COLOUR.zone, blight: MARK_COLOUR.blight, fest: MARK_COLOUR.fest, party: MARK_COLOUR.party, quest: MARK_COLOUR.quest,
  elite: MARK_COLOUR.elite, wild: MARK_COLOUR.wild, march: MARK_COLOUR.march, bounty: MARK_COLOUR.bounty, lode: MARK_COLOUR.lode, poi: MARK_COLOUR.poi, shop: MARK_COLOUR.shop, trav: MARK_COLOUR.trav, wagon: MARK_COLOUR.wagon, landmark: MARK_COLOUR.landmark,
});
const PATHS = Object.freeze({
  raid: '<path d="M3 3l10 10M13 3L3 13M2 10l4 4M14 10l-4 4"/>',
  fest: '<path d="M4 14V2M4 3h8l-2 3 2 3H4"/>',
  engine: '<circle cx="8" cy="8" r="3.5"/><circle cx="8" cy="8" r="1"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4"/>',
  gate: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2"/>',
  zone: '<path d="M8 1.5l1.8 4.4 4.7.3-3.6 3 1.2 4.6L8 11.3l-4.1 2.5 1.2-4.6-3.6-3 4.7-.3z"/>',
  blight: '<circle cx="8" cy="8" r="3"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3M3 3l2 2M11 11l2 2M13 3l-2 2M5 11l-2 2"/>',
  party: '<circle cx="8" cy="5" r="2.5"/><path d="M3 14c0-3 2.2-5 5-5s5 2 5 5"/>',
  quest: '<path d="M8 2l5 6-5 6-5-6z"/>',
  landmark: '<path d="M8 1.5l3.5 6.5L8 14.5 4.5 8z"/><path d="M8 4.5v7"/>',
  rumour: '<path d="M2.5 3h11v7H8l-3 3v-3H2.5z"/>',
  elite: '<path d="M8 1.5l4 6-4 7-4-7z"/><path d="M8 1.5v13M4 7.5h8"/>',
  wild: '<path d="M3 2c1 4 0 8-1 12M7 2c1 4 1 8 0 12M11 2c1 4 1 8 2 12"/>',
  march: '<path d="M1.5 12c4-1 7-4 10-8"/><path d="M8.5 3.5l3.5.5-.5 3.5"/>',
  bounty: '<circle cx="8" cy="8" r="5.5"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4"/>',
  lode: '<path d="M2 14l6-6M9 2.5c2 0 4 1.5 4.5 3.5L9 7 7 5z"/>',
  poi: '<path d="M8 15s5-5 5-8.5a5 5 0 0 0-10 0C3 10 8 15 8 15z"/><circle cx="8" cy="6.5" r="1.8"/>',
  shop: '<circle cx="8" cy="8" r="5.5"/><path d="M10 5.5H7a1.3 1.3 0 0 0 0 2.6h2a1.3 1.3 0 0 1 0 2.6H6M8 4v1.5M8 10.7v1.5"/>',
  wagon: '<path d="M2.5 9.5h11M3.5 9.5V6.5a4.5 3.5 0 0 1 9 0v3"/><circle cx="5" cy="12" r="1.7"/><circle cx="11" cy="12" r="1.7"/>',
  trav: '<circle cx="9" cy="3" r="1.6"/><path d="M8.5 5.5l-2 4 3 1.5v4M6.5 9.5L5 14M8.5 5.5l3 2.5 2-1"/>',
  danger: '<path d="M8 2l6.5 11.5h-13z"/><path d="M8 6.5v3M8 11.5v.2"/>',
  charter: '<circle cx="8" cy="6.5" r="4"/><path d="M6 10l-1 5 3-2 3 2-1-5"/>',
  company: '<path d="M3 2h10v6c0 3-2.5 5-5 6-2.5-1-5-3-5-6z"/>',
  trade: '<circle cx="4" cy="11.5" r="2"/><circle cx="12" cy="4.5" r="2"/><path d="M5.6 10.3l4.8-4.6"/>',
  road: '<path d="M2 13c5 0 5-10 12-10"/>',
  track: '<path d="M2 13c5 0 5-10 12-10" stroke-dasharray="2 2.4"/>',
  city: '<path d="M2 14V6l2-2 2 2v2h4V6l2-2 2 2v8z"/>',
  town: '<path d="M3 14V8l5-4 5 4v6z"/>',
  village: '<circle cx="8" cy="9" r="3.5"/>',
  home: '<path d="M2 8l6-5 6 5M4 7v7h8V7M7 14v-4h2v4"/>',
  temple: '<path d="M2 7l6-4 6 4H2zM4 8v5m4-5v5m4-5v5M2 14h12"/>',
  graveyard: '<path d="M4 14V6a4 4 0 0 1 8 0v8M2 14h12M6 7h4M8 5v5"/>',
  dungeon: '<path d="M2 14c0-6 3-10 6-10s6 4 6 10z"/><path d="M6 14v-3a2 2 0 0 1 4 0v3"/>',
  names: '<path d="M3 13l4-10 4 10M4.5 9.5h5"/>',
  you: '<path d="M8 1l2.2 4.6 5 .7-3.6 3.5.9 5L8 12.4 3.5 14.8l.9-5L.8 6.3l5-.7z"/>',
  enter: '<path d="M2 8h9M8 5l3 3-3 3M13 2v12"/>',
  search: '<circle cx="7" cy="7" r="5"/><path d="M11 11l4 4"/>',
  turnL: '<path d="M3 8a5 5 0 1 0 1.5-3.5M3 2v3h3"/>', turnR: '<path d="M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3"/>',
  plus: '<path d="M8 3v10M3 8h10"/>', minus: '<path d="M3 8h10"/>', me: '<circle cx="8" cy="8" r="3"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/>',
  overworld: '<path d="M1 13l4.5-7 3 4.5 2-3L15 13z"/><circle cx="11.5" cy="3.5" r="1.5"/>',
  chev: '<path d="M6 3l5 5-5 5"/>', layers: '<path d="M8 2l6 3-6 3-6-3z"/><path d="M2 8.5l6 3 6-3M2 11.5l6 3 6-3"/>',
  close: '<path d="M3 3l10 10M13 3L3 13"/>', parchment: '<path d="M3 2h8l2 2v10H3z"/><path d="M5 6h6M5 9h6M5 12h4"/>',
});
/** @param {string} k @param {string} [style] */
export const iconSvg = (k, style = '') => `<svg viewBox="0 0 16 16" style="${style}" aria-hidden="true">${PATHS[k] ?? ''}</svg>`;
