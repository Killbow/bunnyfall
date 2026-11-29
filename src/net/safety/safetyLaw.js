// @ts-check
import { t, intlLocale } from '../../ui/textManager.js';
import { ID_RE, _b64url } from '../identityToken.js';
import { STAMP_RE, stampableLine } from './chatStamp.js';

// The client and the account service both read this law; the service decides, and this side only asks.
export const BLOCKS_MAX = 200;

export const REPORT_REASONS = Object.freeze(['harassment', 'hate', 'sexual', 'threat', 'spam', 'other']);
const REASON_LABELS = Object.freeze({
  harassment: () => t('net.safety.reasonHarassment', 'Harassment or bullying'),
  hate: () => t('net.safety.reasonHate', 'Hate or slurs'),
  sexual: () => t('net.safety.reasonSexual', 'Sexual remarks'),
  threat: () => t('net.safety.reasonThreat', 'Threats'),
  spam: () => t('net.safety.reasonSpam', 'Spam or scams'),
  other: () => t('net.safety.reasonOther', 'Something else'),
});
/** @param {string} r */
export const reportReasonLabel = (r) => (Object.hasOwn(REASON_LABELS, r) ? REASON_LABELS[/** @type {keyof typeof REASON_LABELS} */ (r)]() : r);
export const REPORT_LINES_MAX = 16;
export const REPORT_LINE_AGE_MS = 24 * 3600 * 1000;
// A stamp may lead the service clock by this much, since the relay and the service are two machines.
export const REPORT_LINE_AHEAD_MS = 60_000;
// The client picks lines an hour younger than the service accepts, so a report in transit is not refused.
export const REPORT_PICK_AGE_MS = REPORT_LINE_AGE_MS - 3600 * 1000;
export const REPORT_NOTE_MAX = 200;

/**
 * @param {any} body
 * @param {number} nowMs
 */
export function reportShape(body, nowMs) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'report-shape' };
  const { target, reason, lines } = body;
  if (typeof target !== 'string' || !ID_RE.test(target)) return { error: 'no-player' };
  if (!REPORT_REASONS.includes(reason)) return { error: 'report-reason' };
  const note = body.note ?? '';
  if (typeof note !== 'string' || note.length > REPORT_NOTE_MAX) return { error: 'report-shape' };
  if (!Array.isArray(lines) || !lines.length || lines.length > REPORT_LINES_MAX) return { error: 'report-shape' };
  /** @type {{tab: string, sub: string, name: string, at: number, text: string, sg: string}[]} */
  const out = [];
  const seen = new Set();
  let theirsOut = false;
  for (const l of lines) {
    if (!stampableLine(l) || typeof l.sg !== 'string' || !STAMP_RE.test(l.sg)) return { error: 'report-shape' };
    if (nowMs - l.at > REPORT_LINE_AGE_MS || l.at - nowMs > REPORT_LINE_AHEAD_MS) { if (l.sub === target) theirsOut = true; continue; }
    const k = `${l.at}|${l.sub}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ tab: l.tab, sub: l.sub, name: l.name, at: l.at, text: l.text, sg: l.sg });
  }
  if (theirsOut && !out.some((l) => l.sub === target)) return { error: 'report-stale' };
  if (!out.some((l) => l.sub === target)) return { error: 'report-no-line' };
  out.sort((a, b) => a.at - b.at);
  return { target, reason, note: note.trim(), lines: out };
}

export const LADDER_MIN = Object.freeze([30, 24 * 60, 7 * 24 * 60]);
export const LADDER_BAN_AT = LADDER_MIN.length;
export const STRIKE_WINDOW_S = 90 * 24 * 3600;
/** @param {number} strikes */
export const ladderMinutes = (strikes) => LADDER_MIN[Math.max(0, Math.min(LADDER_MIN.length - 1, Math.trunc(Number(strikes) || 0)))];
export const BAN_DAYS_MAX = 365;
export const BAN_DAYS_DEFAULT = 30;
export const BAN_FOREVER = 253402300799;
/**
 * @param {number} days
 * @param {number} nowS
 */
export const banUntil = (days, nowS) => (days === 0 ? BAN_FOREVER : nowS + days * 86400);
export const banRangeText = () => t('net.safety.banRange', 'A ban is 1 to {max} days, or perm.', { max: BAN_DAYS_MAX });
/**
 * @param {number} s
 */
export const untilText = (s) => (s >= BAN_FOREVER ? t('net.safety.forGood', 'for good') : t('net.safety.until', 'until {when}', { when: new Date(s * 1000).toLocaleString(intlLocale()) }));
/**
 * @param {number} until
 * @param {unknown} [reason]
 */
export const bannedText = (until, reason = null) => {
  const why = typeof reason === 'string' ? reason.trim() : '';
  return why ? t('net.safety.bannedWhy', 'This account is banned {until}. Reason: {reason}', { until: untilText(until), reason: why })
    : t('net.safety.bannedAccount', 'This account is banned {until}.', { until: untilText(until) });
};

export function orderKindOf(order) {
  const body = typeof order === 'string' ? order.split('.')[1] : null;
  const raw = body ? _b64url.decode(body) : null;
  if (!raw) return null;
  try { const o = JSON.parse(new TextDecoder().decode(raw))?.o; return o === 'mute' || o === 'ban' || o === 'staffcut' ? o : null; } catch { return null; }
}

export const SAFETY_COMMANDS = Object.freeze(['block', 'unblock', 'blocked', 'report', 'conduct', 'rules', 'ban', 'unban', 'strikes', 'cases', 'case', 'dismiss', 'modhelp']);
const USAGE = Object.freeze({
  block: () => t('net.safety.usageBlock', 'Usage: /block <name> hides their messages. /unblock <name> undoes it, and /blocked lists them.'),
  unblock: () => t('net.safety.usageUnblock', 'Usage: /unblock <name>.'),
  report: () => t('net.safety.usageReport', 'Usage: /report <name> [harassment|hate|sexual|threat|spam][: note] sends their recent lines and your note to the moderators.'),
  ban: () => t('net.safety.usageBan', 'Usage: /ban <name> [days|perm][: reason], or /unban <name>.'),
  unban: () => t('net.safety.usageUnban', 'Usage: /unban <name>.'),
  strikes: () => t('net.safety.usageStrikes', 'Usage: /strikes <name>.'),
  case: () => t('net.safety.usageCase', 'Usage: /case <name> shows the open case on that player.'),
  dismiss: () => t('net.safety.usageDismiss', 'Usage: /dismiss <name> closes their open case with no action.'),
});
export const modHelpLines = () => [
  t('net.safety.modHelpHead', 'Moderators\' commands:'),
  t('net.safety.modHelpMute', '/mute <name> [minutes], /unmute <name>: stop a player from chatting for a while, or let them chat again'),
  t('net.safety.modHelpBan', '/ban <name> [days|perm][: reason], /unban <name>: ban an account (they see the reason), or lift the ban'),
  t('net.safety.modHelpStrikes', '/strikes <name>: their strikes, the next penalty, any mute or ban, and their recent history'),
  t('net.safety.modHelpCases', '/cases: the open reports, most credible first'),
  t('net.safety.modHelpCase', '/case <name>: view a case, including its chat lines (theirs marked >), reasons, and notes'),
  t('net.safety.modHelpDismiss', '/dismiss <name>: close a case with no action and lift any automatic mute it caused'),
];
const COMMAND_RE = new RegExp(`^/(${SAFETY_COMMANDS.join('|')})(?:\\s+([\\s\\S]*))?$`, 'i');

/**
 * @param {string} text
 */
export function parseSafetyCommand(text) {
  const m = COMMAND_RE.exec(String(text ?? '').trim());
  if (!m) return null;
  const op = m[1].toLowerCase();
  const whole = (m[2] ?? '').trim();
  if (op === 'blocked' || op === 'conduct' || op === 'rules' || op === 'cases' || op === 'modhelp') return { op: op === 'rules' ? 'conduct' : op };
  const colon = op === 'report' || op === 'ban' ? whole.indexOf(':') : -1;
  const rest = colon >= 0 ? whole.slice(0, colon).trim() : whole;
  const words = colon >= 0 ? whole.slice(colon + 1).replace(/\s+/g, ' ').trim() : '';
  if (!rest) return { error: USAGE[/** @type {keyof typeof USAGE} */ (op)]() };
  if (op === 'report') {
    if (words.length > REPORT_NOTE_MAX) return { error: t('net.safety.noteLong', 'A note is at most {max} characters.', { max: REPORT_NOTE_MAX }) };
    const tail = /^(.*\S)\s+(\S+)$/.exec(rest);
    const said = tail?.[2].toLowerCase();
    const note = words ? { note: words } : {};
    return tail && said && REPORT_REASONS.includes(said) ? { op, name: tail[1], reason: said, ...note } : { op, name: rest, reason: 'other', ...note };
  }
  if (op === 'ban') {
    const tail = /^(.*\S)\s+(\d+|perm|forever)$/i.exec(rest);
    const counted = !!tail && /^\d+$/.test(tail[2]);
    const days = !tail ? BAN_DAYS_DEFAULT : counted ? Number(tail[2]) : 0;
    if (counted && (!Number.isSafeInteger(days) || days < 1 || days > BAN_DAYS_MAX)) return { error: banRangeText() };
    return { op, name: tail ? tail[1] : rest, days, ...(words ? { reason: words } : {}) };
  }
  return { op, name: rest };
}
