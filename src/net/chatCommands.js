// @ts-check
import { parseRollSpec, ROLL_DICE_MAX, ROLL_SIDES_MAX } from './dice.js';
import { RP_ROLL_HELP_LINES } from '../rp/rolls/rollHelp.js';   // BUNNYFALL RP-ROLLS
import { LIVE_EVENTS, CHAT_LANGS } from './wire.js';
import { HUB_FIND_MAX } from './hubShards.js';
import { rpText } from './chat.js';
import { t } from '../ui/textManager.js';
import { talkHelpLines } from './talk/talkWords.js';   // BUNNYFALL RP-TALK

export const CHANNEL_COMMANDS = Object.freeze([
  Object.freeze({ names: Object.freeze(['world', 'g']), tab: 'world', wrap: null, help: '/world or /g <text>: to everyone online' }),
  Object.freeze({ names: Object.freeze(['region', 'r']), tab: 'region', wrap: null, help: '/region or /r <text>: to everyone in your region' }),
  Object.freeze({ names: Object.freeze(['lc']), tab: 'lang', wrap: null, help: '/lc <text>: to your language channel' }),
  Object.freeze({ names: Object.freeze(['party', 'p']), tab: 'party', wrap: null, help: '/party or /p <text>: to your party' }),
  Object.freeze({ names: Object.freeze(['company', 'co', 'guild', 'gu']), tab: 'guild', wrap: null, help: '/company or /co <text>: to your company (/guild still works)' }),
  Object.freeze({ names: Object.freeze(['local', 'l', 'say', 's']), tab: 'local', wrap: null, help: '/local, /l, /say or /s <text>: to players nearby, in character' }),
  Object.freeze({ names: Object.freeze(['ooc']), tab: 'local', wrap: 'ooc', help: '/ooc <text>: to players nearby, out of character (( ))' }),
  Object.freeze({ names: Object.freeze(['trade', 'tr']), tab: 'trade', wrap: null, get help() { return t('net.chat.tradeHelp', '/trade or /tr <text>: post to the Trade channel to buy, sell, or swap'); } }),
  Object.freeze({ names: Object.freeze(['lfg']), tab: 'lfg', wrap: null, get help() { return t('net.chat.lfgHelp', '/lfg <text>: post to the LFG channel to find a group or more players'); } }),
]);
export const JOIN_CHANNELS = Object.freeze(['trade', 'lfg']);
export const badJoinText = (name) => t('net.chat.badJoin', 'Use /{cmd} trade or /{cmd} lfg.', { cmd: name });
export const EMOTES = Object.freeze({
  wave: ['waves.', 'waves at {t}.'],
  bow: ['bows.', 'bows to {t}.'],
  nod: ['nods.', 'nods at {t}.'],
  shrug: ['shrugs.', 'shrugs at {t}.'],
  laugh: ['laughs.', 'laughs at {t}.'],
  cheer: ['cheers!', 'cheers for {t}!'],
  salute: ['salutes.', 'salutes {t}.'],
  smile: ['smiles.', 'smiles at {t}.'],
  sigh: ['sighs.', 'sighs at {t}.'],
  cry: ['weeps.', 'weeps on {t}\'s shoulder.'],
  dance: ['dances.', 'dances with {t}.'],
  clap: ['claps.', 'applauds {t}.'],
  point: ['points.', 'points at {t}.'],
  thank: ['gives thanks.', 'thanks {t}.'],
  greet: ['greets everyone.', 'greets {t} warmly.'],
  kneel: ['kneels.', 'kneels before {t}.'],
  sit: ['sits down.', 'sits down beside {t}.'],
  pray: ['prays.', 'prays for {t}.'],
  flex: ['flexes.', 'flexes at {t}.'],
  facepalm: ['facepalms.', 'facepalms at {t}.'],
  hug: ['hugs themselves tight.', 'hugs {t}.'],
  embrace: ['opens their arms.', 'pulls {t} into a long embrace.'],
  pat: ['pats the air.', 'pats {t} on the shoulder.'],
  headpat: ['reaches out a hand.', 'pats {t} on the head.'],
  kiss: ['blows a kiss.', 'kisses {t} on the cheek.'],
  handkiss: ['bows over an unseen hand.', 'kisses {t}\'s hand.'],
  cuddle: ['curls up warm.', 'cuddles up to {t}.'],
  comfort: ['takes a slow breath.', 'comforts {t}.'],
  highfive: ['raises a hand.', 'gives {t} a high five.'],
  handshake: ['offers a hand.', 'shakes {t}\'s hand.'],
  fistbump: ['holds out a fist.', 'bumps fists with {t}.'],
  poke: ['pokes at the air.', 'pokes {t}.'],
  tickle: ['wiggles their fingers.', 'tickles {t}.'],
  nuzzle: ['nuzzles the air.', 'nuzzles {t}.'],
  hold: ['holds out a hand.', 'takes {t}\'s hand.'],
  bump: ['rolls their shoulders.', 'bumps shoulders with {t}.'],
  toast: ['raises a cup.', 'raises a cup to {t}.'],
  wink: ['winks.', 'winks at {t}.'],
});
export function emoteText(name, target = '') {
  const e = EMOTES[name];
  if (!e) return null;
  const t = String(target ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return t ? e[1].replace('{t}', () => t) : e[0];
}
// A list because an object orders an integer-like key before every other, and the picker would open on it.
export const SHORTCODE_LIST = Object.freeze([
  ['smile', '\u{1F604}'],
  ['grin', '\u{1F601}'],
  ['joy', '\u{1F602}'],
  ['wink', '\u{1F609}'],
  ['blush', '\u{1F60A}'],
  ['heart_eyes', '\u{1F60D}'],
  ['sweat_smile', '\u{1F605}'],
  ['thinking', '\u{1F914}'],
  ['cry', '\u{1F622}'],
  ['sob', '\u{1F62D}'],
  ['angry', '\u{1F620}'],
  ['rage', '\u{1F621}'],
  ['sleep', '\u{1F634}'],
  ['scream', '\u{1F631}'],
  ['eyes', '\u{1F440}'],
  ['skull', '\u{1F480}'],
  ['ghost', '\u{1F47B}'],
  ['heart', '\u2764\uFE0F'],
  ['thumbsup', '\u{1F44D}'],
  ['+1', '\u{1F44D}'],
  ['thumbsdown', '\u{1F44E}'],
  ['-1', '\u{1F44E}'],
  ['clap', '\u{1F44F}'],
  ['wave', '\u{1F44B}'],
  ['pray', '\u{1F64F}'],
  ['muscle', '\u{1F4AA}'],
  ['ok', '\u{1F44C}'],
  ['shrug', '\u{1F937}'],
  ['fire', '\u{1F525}'],
  ['sparkles', '\u2728'],
  ['star', '\u2B50'],
  ['sun', '\u2600\uFE0F'],
  ['moon', '\u{1F319}'],
  ['tada', '\u{1F389}'],
  ['100', '\u{1F4AF}'],
  ['crown', '\u{1F451}'],
  ['sword', '\u{1F5E1}\uFE0F'],
  ['crossed_swords', '\u2694\uFE0F'],
  ['shield', '\u{1F6E1}\uFE0F'],
  ['bow_and_arrow', '\u{1F3F9}'],
  ['moneybag', '\u{1F4B0}'],
  ['coin', '\u{1FA99}'],
  ['gem', '\u{1F48E}'],
  ['scroll', '\u{1F4DC}'],
  ['potion', '\u{1F9EA}'],
  ['key', '\u{1F511}'],
  ['dragon', '\u{1F409}'],
  ['wolf', '\u{1F43A}'],
  ['horse', '\u{1F40E}'],
  ['spider', '\u{1F577}\uFE0F'],
  ['rat', '\u{1F400}'],
  ['zombie', '\u{1F9DF}'],
  ['vampire', '\u{1F9DB}'],
  ['mage', '\u{1F9D9}'],
  ['elf', '\u{1F9DD}'],
  ['beer', '\u{1F37A}'],
  ['wine', '\u{1F377}'],
  ['bread', '\u{1F35E}'],
  ['castle', '\u{1F3F0}'],
  ['boat', '\u26F5'],
  ['map', '\u{1F5FA}\uFE0F'],
  ['compass', '\u{1F9ED}'],
].map((p) => Object.freeze(p)));
export const SHORTCODES = Object.freeze(Object.fromEntries(SHORTCODE_LIST));
export const expandShortcodes = (text) => String(text ?? '').replace(/:([a-z0-9_+-]{1,20}):/gi, (all, code) => SHORTCODES[code.toLowerCase()] ?? all);
export const HOST_COMMANDS = Object.freeze(['unstuck', 'red', 'dm', 'mute', 'unmute', 'ready', 'leader', 'travel', 'event', 'note', 'mentor', 'mail', 'mailbox', 'bug', 'season', 'seasons', 'breach', 'block', 'unblock', 'blocked', 'skin', 'hideskin', 'showskin', 'hiddenskins', 'report', 'conduct', 'rules', 'ban', 'unban', 'strikes', 'cases', 'case', 'dismiss', 'modhelp']);
export function mailboxCommandOf(text) {
  const m = /^\/(mail|mailbox|bug)$/i.exec(String(text ?? '').trim());
  return m ? (m[1].toLowerCase() === 'bug' ? 'report' : 'mailbox') : null;
}
export function pauseCommandOf(text) {
  return mailboxCommandOf(text) ?? (/^\/seasons?$/i.test(String(text ?? '').trim()) ? 'season' : null);
}
export const pauseCommandRefusal = (/** @type {string} */ at) => (at === 'season'
  ? t('net.chat.seasonRefused', 'The server clock is not available yet. Go online, or try again in a moment.')
  : t('net.chat.mailRefused', 'Connect and sign in to use the mailbox.'));
export function parseEventCommand(text) {
  const m = /^\/event(?:\s+(.*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const words = (m[1] ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 1 && words[0] === 'off') return { kind: '' };
  const [name, sw = 'on'] = words;
  if (words.length > 2 || !LIVE_EVENTS.includes(name) || (sw !== 'on' && sw !== 'off')) return { error: `Usage: /event <${LIVE_EVENTS.join('|')}> [on|off], or /event off.` };
  return { kind: sw === 'on' ? name : '' };
}
export const CHAT_GREETING_TEXT = 'Welcome! Type /help for chat commands.';
const lazyLines = (rows) => {
  const out = [];
  rows.forEach((r, i) => { if (typeof r === 'function') Object.defineProperty(out, i, { enumerable: true, get: r }); else out[i] = r; });
  return Object.freeze(out);
};
export const HELP_LINES = lazyLines([
  'Chat commands:',
  ...CHANNEL_COMMANDS.map((c) => () => c.help),
  '/lang de, /lang en ...: join a language channel (/lang off leaves it, /lang lists them)',
  '/roll or /dice [NdM+K]: roll dice on this tab, like /roll 2d6+3, /roll d20 or /roll 100',
  ...RP_ROLL_HELP_LINES,   // BUNNYFALL RP-ROLLS
  () => t('net.chat.joinHelp', '/join trade, /join lfg: add a channel tab (/leave trade or /leave lfg removes it)'),
  '/me <action>: an action on this tab, like /me looks around',
  () => t('net.chat.chalkHelp', '/chalk <words>: write in chalk on the wall or ground you look at, for all to see (/chalk alone says more)'),
  () => t('net.chat.rpHelp', '/rp <text>: a roleplay line on this tab, in green italics, like /rp draws her blade (/roleplay opens the Roleplay tab of the Escape menu)'),
  '/wave, /bow, /nod ... [name]: a gesture to players nearby (/emotes lists them all). The Emotes row on the player menu opens a wheel of gestures',
  ':smile: :sword: :heart: ...: shortcodes become emoji',
  '/ready: how party resting works online (resting at a fire rests the whole party)',
  '/leader: travel to your party leader',
  '/travel: get ready for the leader\'s journey (as leader, call it off)',
  () => t('net.chat.unstuckHelp', '/unstuck returns you to the entrance or nearest town. Your wagon comes with you and loses its trade goods. Use /unstuck cancel to stop a countdown.'),
  '/mentor: shows the party level that enemies and loot are built for',
  '/mail: your mailbox, with messages from the developers and items to claim',
  () => t('rp.help.lines', '/story: write your character’s story (/story <name> reads another’s); /status ic, ooc, looking, busy, afk or off: your RP status under your name'),
  () => t('net.chat.bugHelp', '/bug: tell the developers privately about an exploit, a bug, or a security hole'),
  () => t('net.chat.seasonHelp', '/season: this season, your standings, and the time left'),
  '/find or /who <name>: find who is online by that name',
  '/search <name>: show a player\'s lines on every tab and who is online by that name (/search on its own clears it)',
  () => t('net.chat.blockHelp', '/block <name>, /unblock <name>, /blocked: hide a player\'s messages, invites, and requests, or show them again'),
  '/skin <name>, /skin off, /skin auto, /skin: wear a skin, the usual paperdoll, follow your rules, or list your skins',
  '/hideskin <name>, /showskin <name>, /hiddenskins: stop drawing a player\'s custom paperdoll, or draw it again',
  () => t('net.chat.reportHelp', '/report <name> [harassment|hate|sexual|threat|spam][: note]: send their recent messages and your note to the moderators. You can also click a name in chat'),
  () => t('net.chat.rulesHelp', '/rules: the Code of Conduct every player agreed to'),
  '//text: a line that starts with a slash',
]);

export const breachHelpLine = () => t('chat.help.breach', '/breach answers your company’s call for the Elite Breach or opens its start window (/breach help lists its commands)');
export const helpLines = () => [...HELP_LINES.slice(0, -1), breachHelpLine(), ...WHISPER_HELP_LINES, ...talkHelpLines(), HELP_LINES[HELP_LINES.length - 1]];
export const WHISPER_HELP_LINES = Object.freeze(['/y, /yell or /shout <text>: Local, heard three times as far', '/low or /mutter <text>: Local, heard only close by', '/w, /whisper, /tell or /msg <name> <text>: a private line to one player ("quotes" around a full name)', '/reply or /re <text>: answer the last private line']);
/** @param {string} text */
export function breachCommandOf(text) {
  const m = /^\/breach(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  return m ? (m[1] ?? '').trim() : null;
}

export function parseChatLine(text, extra = []) {
  const raw = String(text ?? '');
  const t = raw.trim();
  if (!t.startsWith('/')) return { kind: 'say', text: raw };
  if (t.startsWith('//')) return { kind: 'say', text: t.slice(1) };
  const m = /^\/([A-Za-z?][\w-]*)(?:\s+([\s\S]*))?$/.exec(t);
  if (!m) return { kind: 'unknown', name: t.split(/\s/)[0].slice(1) };
  const name = m[1].toLowerCase();
  const rest = (m[2] ?? '').trim();
  if (name === 'help' || name === '?') return { kind: 'help' };
  if (HOST_COMMANDS.includes(name)) return { kind: 'host', name };
  if (name === 'lang') return { kind: 'lang', code: rest.toLowerCase() };
  if (name === 'roll' || name === 'dice') { const spec = parseRollSpec(rest); return spec ? { kind: 'roll', spec } : { kind: 'badroll', name }; }
  if (name === 'me') return rest ? { kind: 'me', text: rest } : { kind: 'empty', name };
  if (name === 'rp') return rest.replace(/\*/g, '').trim() ? { kind: 'rp', text: rpText(rest) } : { kind: 'empty', name };
  if (name === 'join' || name === 'leave') { const chan = rest.toLowerCase().replace(/^#/, ''); return { kind: name, chan: JOIN_CHANNELS.includes(chan) ? chan : '' }; }
  if (name === 'emotes') return { kind: 'emotes' };
  if (['y', 'yell', 'shout'].includes(name)) return rest ? { kind: 'channel', tab: 'local', text: rest, wrap: null, vol: 'shout' } : { kind: 'empty', name };
  if (['low', 'mutter'].includes(name)) return rest ? { kind: 'channel', tab: 'local', text: rest, wrap: null, vol: 'low' } : { kind: 'empty', name };
  if (name === 'find' || name === 'who') return rest ? { kind: 'find', q: rest } : { kind: 'empty', name };
  if (Object.hasOwn(EMOTES, name)) return { kind: 'emote', text: emoteText(name, rest), verb: name };
  const chan = CHANNEL_COMMANDS.find((c) => c.names.includes(name));
  if (chan) return rest ? { kind: 'channel', tab: chan.tab, text: rest, wrap: chan.wrap } : { kind: 'empty', name };
  for (const e of extra) {
    if (!e?.names?.includes?.(name)) continue;
    const r = e.parse?.(rest, name);
    if (r) return r;
  }
  return { kind: 'unknown', name };
}

export const FIND_COMMANDS = Object.freeze(['search']);
export function findCommandOf(text) {
  const m = /^\/([A-Za-z]+)(?:\s+([\s\S]*))?$/.exec(String(text ?? '').trim());
  if (!m || !FIND_COMMANDS.includes(m[1].toLowerCase())) return null;
  return { query: (m[2] ?? '').trim() };
}

export const unknownCommandText = (name) => `There is no /${name} command. /help lists them.`;
export const emptyCommandText = (name) => `/${name} needs something to say.`;
export const badRollText = (name) => `/${name} takes dice like 2d6+3, d20 or 100, with at most ${ROLL_DICE_MAX} dice of up to ${ROLL_SIDES_MAX} sides.`;
export const hostMisuseText = (name) => (name === 'red' ? emptyCommandText(name) : name === 'unstuck' ? '/unstuck takes only cancel after it.' : `/${name} takes nothing after it.`);

/** @param {{ q?: string, l?: { name?: string }[], busy?: boolean }} [f] */
export function foundText({ q, l, busy } = {}) {
  const names = (Array.isArray(l) ? l : []).map((p) => p?.name).filter((n) => typeof n === 'string' && n);
  if (busy) return 'Too many players are searching right now. Try again in a moment.';
  if (!names.length) return `No one online by "${q}".`;
  return `Online, by "${q}"${names.length >= HUB_FIND_MAX ? ` (the first ${HUB_FIND_MAX})` : ''}: ${names.join(', ')}.`;
}
export const FIND_OFFLINE_TEXT = 'Search needs the World channel to be connected.';
export const FIND_RELAY_TEXT = 'Search is not available on this server yet.';

export const LANG_LINES = Object.freeze(['Language channels (/lang <code> joins one, /lang off leaves it):',
  Object.entries(CHAT_LANGS).map(([code, name]) => `${code} ${name}`).join(' \u00b7 ')]);
export const unknownLangText = (code) => `There is no "${String(code).slice(0, 12)}" language channel. /lang lists them.`;
export const EMOTE_LINES = Object.freeze(['Gestures for players nearby. Add a name to aim one at someone:', Object.keys(EMOTES).map((n) => `/${n}`).join(' ')]);
