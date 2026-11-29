// @ts-check
// Colors and devices keep their order: a ribbon claim stores [field, border] as indexes into HERALDRY_COLOURS.
export const HERALDRY_COLOURS = Object.freeze([
  Object.freeze({ key: 'azure', name: 'Azure', hex: '#3b6fd8' }),
  Object.freeze({ key: 'crimson', name: 'Crimson', hex: '#b3262e' }),
  Object.freeze({ key: 'gold', name: 'Gold', hex: '#d4a017' }),
  Object.freeze({ key: 'argent', name: 'Argent', hex: '#e6e6e6' }),
  Object.freeze({ key: 'sable', name: 'Sable', hex: '#1d1d1d' }),
  Object.freeze({ key: 'vert', name: 'Vert', hex: '#2f8f4e' }),
  Object.freeze({ key: 'purpure', name: 'Purpure', hex: '#7a3fa0' }),
  Object.freeze({ key: 'tenne', name: 'Tenné', hex: '#c46a1b' }),
  Object.freeze({ key: 'sanguine', name: 'Sanguine', hex: '#7d1f1f' }),
  Object.freeze({ key: 'celeste', name: 'Celeste', hex: '#7fb3e6' }),
  Object.freeze({ key: 'murrey', name: 'Murrey', hex: '#8c2f5a' }),
  Object.freeze({ key: 'ochre', name: 'Ochre', hex: '#b88a2e' }),
  Object.freeze({ key: 'teal', name: 'Teal', hex: '#1f7f7f' }),
  Object.freeze({ key: 'rose', name: 'Rose', hex: '#d98aa0' }),
  Object.freeze({ key: 'ash', name: 'Ash', hex: '#8a8a8a' }),
  Object.freeze({ key: 'umber', name: 'Umber', hex: '#5a3e22' }),
]);
export const HERALDRY_UNHELD = 'ash';
export const HERALDRY_DEVICES = Object.freeze([
  'wolf', 'bear', 'boar', 'stag', 'lion', 'eagle', 'raven', 'dragon', 'serpent', 'fish', 'tower', 'gate',
  'crown', 'sword', 'axe', 'hammer', 'bow', 'shield', 'sun', 'moon', 'star', 'eye', 'rose', 'tree',
  'skull', 'key', 'anchor', 'ship', 'horse', 'spider', 'hand', 'flame', 'scales', 'book', 'chalice', 'dagger',
  'owl', 'bat', 'swords', 'anvil',
]);
export const HERALDRY_DIVISIONS = Object.freeze(['plain', 'pale', 'fess', 'bend', 'bend-sinister', 'quarterly', 'chevron', 'saltire']);
export const HERALDRY_DIVISION_NAMES = Object.freeze({
  plain: 'Plain', pale: 'Per pale', fess: 'Per fess', bend: 'Per bend', 'bend-sinister': 'Per bend sinister',
  quarterly: 'Quarterly', chevron: 'Per chevron', saltire: 'Per saltire',
});
export const HERALDRY_CHANGE_DRAKES = 500;

/** @type {Map<string, {key: string, name: string, hex: string}>} */
const COLOUR = new Map(HERALDRY_COLOURS.map((c) => [c.key, c]));
/** @type {Set<string>} */
const DEVICE = new Set(HERALDRY_DEVICES);
/** @type {Set<string>} */
const DIVISION = new Set(HERALDRY_DIVISIONS);

export const heraldryColourOf = (key) => (typeof key === 'string' ? COLOUR.get(key) ?? null : null);

export function heraldryOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { field, border, device, division = 'plain', field2 = null, charge = null } = /** @type {any} */ (raw);
  if (!heraldryColourOf(field) || !heraldryColourOf(border) || typeof device !== 'string' || !DEVICE.has(device)) return null;
  if (field === HERALDRY_UNHELD || field === border) return null;
  if (typeof division !== 'string' || !DIVISION.has(division)) return null;
  const parted = division !== 'plain';
  if (parted ? !heraldryColourOf(field2) || field2 === HERALDRY_UNHELD || field2 === field : field2 != null) return null;
  if (parted && field2 === border) return null;
  if (charge != null && (!heraldryColourOf(charge) || charge === field)) return null;
  const ink = charge ?? border;
  if (ink === field || (parted && ink === field2)) return null;
  const out = /** @type {any} */ ({ field, border, device });
  if (parted) { out.division = division; out.field2 = field2; }
  if (charge != null && charge !== border) out.charge = charge;
  return Object.freeze(out);
}
export const heraldryInk = (h) => h?.charge ?? h?.border ?? null;

export const heraldrySame = (a, b) => {
  const x = heraldryOf(a), y = heraldryOf(b);
  return !!x && !!y
    ? x.field === y.field && x.border === y.border && x.device === y.device
      && (x.division ?? 'plain') === (y.division ?? 'plain') && (x.field2 ?? null) === (y.field2 ?? null) && (x.charge ?? null) === (y.charge ?? null)
    : !x && !y;
};

const DEVICE_NAMES = Object.freeze({ swords: 'Pair of Swords', scales: 'Pair of Scales' });
export const heraldryDeviceName = (device) => (typeof device === 'string' && DEVICE.has(device) ? DEVICE_NAMES[device] ?? device[0].toUpperCase() + device.slice(1) : '');

export function heraldryText(raw) {
  const h = heraldryOf(raw);
  if (!h) return '';
  const device = heraldryDeviceName(h.device);
  const name = (k) => heraldryColourOf(k)?.name;
  const charged = `${/^[AEIOU]/.test(device) ? 'an' : 'a'} ${device}${h.charge ? ` ${name(h.charge)}` : ''}`;
  if (h.division) return `${HERALDRY_DIVISION_NAMES[h.division]} ${name(h.field)} and ${name(h.field2)}, bordered ${name(h.border)}, ${charged}`;
  return `${name(h.field)} bordered ${name(h.border)}, ${charged}`;
}
export function heraldryKey(raw) {
  const h = heraldryOf(raw);
  if (!h) return '';
  const base = `${h.field}|${h.border}|${h.device}`;
  return h.division || h.charge ? `${base}|${h.division ?? 'plain'}|${h.field2 ?? ''}|${h.charge ?? ''}` : base;
}

export const RIBBON_PLAIN = Object.freeze({ field: 'argent', border: 'ash' });
export function ribbonClaimOf(raw) {
  const h = heraldryOf(raw) ?? RIBBON_PLAIN;
  return [HERALDRY_COLOURS.findIndex((c) => c.key === h.field), HERALDRY_COLOURS.findIndex((c) => c.key === h.border)];
}
export function ribbonClaimOk(rb) {
  if (!Array.isArray(rb) || rb.length !== 2) return false;
  const [f, b] = rb;
  return Number.isInteger(f) && Number.isInteger(b) && f !== b && f >= 0 && b >= 0 && f < HERALDRY_COLOURS.length && b < HERALDRY_COLOURS.length;
}
export const ribbonColours = (rb) => (ribbonClaimOk(rb) ? { field: HERALDRY_COLOURS[rb[0]].hex, border: HERALDRY_COLOURS[rb[1]].hex } : null);
const rgbaOf = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255, 1];
export const ribbonRgba = (rb) => { const c = ribbonColours(rb); return c ? { field: rgbaOf(c.field), border: rgbaOf(c.border) } : null; };
