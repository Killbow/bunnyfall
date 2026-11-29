// @ts-check
import { NAME_MAX } from '../wire.js';

export const HERALD_FAMILIES = Object.freeze({
  gate: Object.freeze({ name: 'Dagon\'s Breach', colour: 0xe2554c, thread: 'gateThread' }),
  serpent: Object.freeze({ name: 'The Sea Serpent', colour: 0x3fd6c6, thread: 'serpentThread' }),
  abyss: Object.freeze({ name: 'The Abyss Dungeon', colour: 0xe8b24a, thread: 'sdThread' }),
  spire: Object.freeze({ name: 'The Battlespire', colour: 0xffd56a, thread: 'egThread' }),
  ketch: Object.freeze({ name: 'The Sky-Ketch', colour: 0x7cc4ff, thread: 'ktThread' }),
});
/** @typedef {keyof typeof HERALD_FAMILIES} HeraldFamily */
export const heraldCss = (family) => `#${(HERALD_FAMILIES[family]?.colour ?? 0).toString(16).padStart(6, '0')}`;

export const HERALD_CONTENT_MAX = 2000;
export const HERALD_TITLE_MAX = 256;
export const HERALD_TEXT_MAX = 4096;
export const HERALD_FIELDS_MAX = 25;
export const HERALD_FIELD_NAME_MAX = 256;
export const HERALD_FIELD_VALUE_MAX = 1024;
export const HERALD_FOOTER_MAX = 2048;
export const HERALD_EMBED_MAX = 6000;

const WEBHOOK_RE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api(?:\/v\d{1,2})?\/webhooks\/\d{1,20}\/[A-Za-z0-9_-]{1,128}$/;
const SNOWFLAKE_RE = /^\d{15,21}$/;

export const heraldWebhook = (raw) => { const s = String(raw ?? '').trim(); return WEBHOOK_RE.test(s) ? s : null; };
export const heraldRole = (raw) => { const s = String(raw ?? '').trim(); return SNOWFLAKE_RE.test(s) ? s : null; };
export const heraldThread = (raw) => { const s = String(raw ?? '').trim(); return SNOWFLAKE_RE.test(s) ? s : null; };
export const heraldPostUrl = (hook, thread = null) => (thread ? `${hook}?thread_id=${thread}` : hook);

// Never starts with a hyphen, because Discord draws a leading "- " as a list item.
export const heraldName = (n) => String(n ?? '').replace(/[^A-Za-z0-9 '-]/g, '').replace(/\s+/g, ' ').trim().replace(/^[-\s]+/, '').slice(0, NAME_MAX).trim();
export const heraldStamp = (ms, style) => `<t:${Math.floor(ms / 1000)}:${style}>`;
export const heraldWhen = (ms) => `${heraldStamp(ms, 't')} (${heraldStamp(ms, 'R')})`;
export const heraldList = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
export function heraldWho(names, n = 0) {
  const shown = (Array.isArray(names) ? names : []).map(heraldName).filter(Boolean);
  if (!shown.length) return '';
  const others = Number.isSafeInteger(n) ? Math.max(0, n - shown.length) : 0;
  return heraldList([...shown, ...(others ? [`${others} other${others === 1 ? '' : 's'}`] : [])]);
}

const clip = (s, max) => { const v = String(s ?? ''); return v.length > max ? `${v.slice(0, max - 1)}\u2026` : v; };

/**
 * @param {{ family: HeraldFamily, moment: string, title: string, text?: string,
 *           fields?: ReadonlyArray<readonly [string, string|null|undefined|false] | readonly [string, string|null|undefined|false, boolean]>,
 *           role?: string|null, ping?: string }} o
 */
export function heraldCard({ family, moment, title, text = '', fields = [], role = null, ping = '' }) {
  const fam = HERALD_FAMILIES[family] ?? HERALD_FAMILIES.gate;
  const r = heraldRole(role);
  /** @type {Array<{ name: string, value: string, inline: boolean }>} */
  const shown = [];
  for (const [name, value, inline = true] of fields) if (String(value ?? '').trim() && String(name ?? '').trim()) shown.push({ name: clip(name, HERALD_FIELD_NAME_MAX), value: clip(value, HERALD_FIELD_VALUE_MAX), inline });
  /** @type {any} */
  const embed = { author: { name: fam.name }, title: clip(title, HERALD_TITLE_MAX), color: fam.colour };
  if (text) embed.description = clip(text, HERALD_TEXT_MAX);
  if (shown.length) embed.fields = shown.slice(0, HERALD_FIELDS_MAX);
  embed.footer = { text: clip(moment, HERALD_FOOTER_MAX) };
  // Past Discord's embed limit the text is cut first, then the last fields go, since the facts are the card.
  const over = heraldEmbedSize({ embeds: [embed] }) - HERALD_EMBED_MAX;
  if (over > 0 && embed.description) embed.description = clip(embed.description, Math.max(1, embed.description.length - over));
  while (heraldEmbedSize({ embeds: [embed] }) > HERALD_EMBED_MAX && embed.fields?.length) { embed.fields.pop(); if (!embed.fields.length) delete embed.fields; }
  // allowed_mentions names the one role or nothing, so no post text can ping anyone else.
  /** @type {any} */
  const body = { embeds: [embed], allowed_mentions: r ? { roles: [r] } : { parse: [] } };
  if (r) body.content = clip(`<@&${r}> ${ping || embed.title}`, HERALD_CONTENT_MAX);
  return body;
}

export function heraldEmbedSize(body) {
  const e = body?.embeds?.[0] ?? {};
  const fields = Array.isArray(e.fields) ? e.fields : [];
  return [e.title, e.description, e.footer?.text, e.author?.name, ...fields.flatMap((f) => [f.name, f.value])].reduce((n, s) => n + String(s ?? '').length, 0);
}
