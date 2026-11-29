// @ts-check
import { sanitizeName } from './wire.js';
import { t } from '../ui/textManager.js';

// The account service decides who may mute and signs the order, and the relay checks it.
// The service imports MUTE_MAX_MIN.
export const MUTE_MAX_MIN = 7 * 24 * 60;
export const MUTE_DEFAULT_MIN = 30;
export const muteRangeText = () => t('net.mod.muteRange', 'A mute is 1 to {max} minutes (one week).', { max: MUTE_MAX_MIN });

export const MUTE_USAGE = 'Usage: /mute <name> [minutes], or /unmute <name>.';
export const muteUsageText = () => t('net.mod.usage', MUTE_USAGE);

/** @param {string} text */
export function parseModCommand(text) {
  const m = /^\/(mute|unmute)(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const op = m[1].toLowerCase();
  const rest = (m[2] ?? '').trim();
  if (op === 'unmute') return rest ? { op, name: rest } : { error: muteUsageText() };
  const tail = /^(.*\S)\s+(\d+)$/.exec(rest);
  const name = tail ? tail[1] : rest;
  if (!name) return { error: muteUsageText() };
  const minutes = tail ? Number(tail[2]) : MUTE_DEFAULT_MIN;
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > MUTE_MAX_MIN) {
    return { error: muteRangeText() };
  }
  return { op, name, minutes };
}

// A name matching two accounts is a refusal, never a guess.
/**
 * @param {{ peers?: Map<string, any> } | null | undefined} session
 * @param {string} name
 * @returns {{ sub: string, name: string } | { error: string }}
 */
export function resolveTarget(session, name) {
  const want = sanitizeName(name).toLowerCase();
  const found = new Map();
  let unaccounted = false;
  for (const p of session?.peers?.values?.() ?? []) {
    if (sanitizeName(p?.name ?? '').toLowerCase() !== want) continue;
    if (typeof p.sub === 'string' && p.sub) found.set(p.sub, p.name);
    else unaccounted = true;
  }
  if (found.size === 1) { const [[sub, shown]] = [...found]; return { sub, name: shown }; }
  if (found.size > 1) return { error: t('net.mod.ambiguous', '{count} players are called {name}. Nobody was muted.', { count: found.size, name }) };
  if (unaccounted) return { error: t('net.mod.unaccounted', '{name} cannot be muted from here yet. Try again in a moment.', { name }) };
  return { error: t('net.mod.nobody', 'Nobody called {name} is online.', { name }) };
}

/**
 * @param {{ op: 'mute'|'unmute', name: string, minutes?: number }} cmd
 * @param {{ session: any, links: Iterable<any>, mute: (sub: string, minutes: number) => Promise<any>, refusal: (e: string) => string }} io
 */
export async function runModCommand(cmd, { session, links, mute, refusal }) {
  const who = resolveTarget(session, cmd.name);
  if ('error' in who) return who.error;
  return muteNamed(who, cmd.op === 'unmute' ? 0 : (cmd.minutes ?? MUTE_DEFAULT_MIN), { links, mute, refusal });
}

/**
 * @param {{ sub: string, name: string }} who
 * @param {number} minutes
 * @param {{ links: Iterable<any>, mute: (sub: string, minutes: number) => Promise<any>, refusal: (e: string) => string }} io
 */
export async function muteNamed(who, minutes, { links, mute, refusal }) {
  const r = await mute(who.sub, minutes);
  if (!r?.ok) return refusal(r?.error ?? 'server');
  const order = r.data?.order;
  let carried = 0;
  if (typeof order === 'string' && order) for (const link of links) if (link?.sendMuteOrder?.(order)) carried++;
  const shown = r.data?.name ?? who.name;
  if (!minutes) return t('net.mod.unmuted', '{name} can chat again.', { name: shown });
  return carried ? t('net.mod.muted', '{name} is muted for {minutes, plural, one {# minute} other {# minutes}}.', { name: shown, minutes })
    : t('net.mod.mutedLater', '{name} is muted for {minutes, plural, one {# minute} other {# minutes}}. It takes effect when they next connect.', { name: shown, minutes });
}

/**
 * @param {number} until
 * @param {number} nowS
 */
export function mutedText(until, nowS) {
  if (!until || until <= nowS) return t('net.mod.chatAgain', 'You can chat again.');
  const left = Math.ceil((until - nowS) / 60);
  return t('net.mod.mutedFor', 'You are muted for {left, plural, one {# more minute} other {# more minutes}}.', { left });
}

export function mutedNotices({ windowMs = 2000 } = {}) {
  let last = null;
  return (until, nowMs) => {
    if (last && last.until === until && nowMs - last.at < windowMs) return false;
    last = { until, at: nowMs };
    return true;
  };
}
