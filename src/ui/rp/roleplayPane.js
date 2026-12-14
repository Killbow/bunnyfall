// @ts-check
// BUNNYFALL RP tab: the Escape menu's Roleplay tab (ui/enhancedMenu.js PAUSE_TABS). One place for every social and
// roleplay feature, so nobody needs to remember the commands: each button sends the same chat line the command would
// (rp/rpChat.js), so the tab and the chat box can never disagree. /roleplay opens it in either skin.
import { t } from '../textManager.js';
import { EMOTES } from '../../net/chatCommands.js';
import { TALK_LANGS, TALK_SPEAK_MIN } from '../../net/talk/talkLaw.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { skillValue } from '../../characters/skills.js';
import { RP_ATTRS, RP_SKILLS } from '../../rp/rolls/rollLaw.js';
import { contentOn } from '../../mods/contentOff.js';
import { rpChatReady, rpRun, rpOpenChat, rpDrawer } from '../../rp/rpChat.js';
import { REACH_KINDS, REACH_PREF, reachChoice, withReachChoice } from '../../net/reachLaw.js';
import { getPref, setPref } from '../uiPrefs.js';

export const RP_PANE_SECTIONS = Object.freeze([
  ['me', 'My character'], ['gestures', 'Gestures'], ['dice', 'Dice and fate'], ['writing', 'Writing'],
  ['scenes', 'Scenes'], ['social', 'Friends and chat'], ['storyteller', 'Storyteller'],
]);
const SECTION_TEXT = Object.freeze({
  me: () => t('rp.pane.sec.me', 'My character'),
  gestures: () => t('rp.pane.sec.gestures', 'Gestures'),
  dice: () => t('rp.pane.sec.dice', 'Dice and fate'),
  writing: () => t('rp.pane.sec.writing', 'Writing'),
  scenes: () => t('rp.pane.sec.scenes', 'Scenes'),
  social: () => t('rp.pane.sec.social', 'Friends and chat'),
  storyteller: () => t('rp.pane.sec.storyteller', 'Storyteller'),
});
/** Which sections show: a section whose feature is switched off in contentOff.js is left out. */
const sectionShown = (/** @type {string} */ id) => ({
  gestures: true, social: true,
  me: contentOn('rpProfile') || contentOn('rpTalk') || contentOn('writtenWorld'),
  dice: true,
  writing: contentOn('writtenWorld'),
  scenes: contentOn('storyteller'),
  storyteller: contentOn('storyteller'),
})[id] ?? false;

// Build only: the fields wear the kit's input role and the buttons are the menu's own, so the theme paints them.
// COMPACT (2026-12-03, the owner: "a lot of dead space in the roleplay tab"): the cards stand two abreast where there
// is room, a field shares its row with its buttons, and the buttons are small and in plain case so a label is one line.
const CSS = `
.px-rp .rp-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 8px; align-items: start; }
.px-rp .card { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 0 0 8px; padding: 10px 12px; }
.px-rp .rp-cards .card { margin: 0; }
.px-rp .card > h3 { flex: 1 1 100%; margin: 0; font-size: var(--ui-fs-md); }
.px-rp .card > .meta { flex: 1 1 100%; margin: 0; font-size: var(--ui-fs-sm); line-height: 1.4; color: var(--ui-text); }
.px-rp .rp-acts { flex: 0 1 auto; display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
.px-rp .rp-grid { flex: 1 1 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 4px; margin: 0; }
.px-rp .rp-acts .act, .px-rp .rp-grid .act { width: auto; min-width: 0; min-height: 32px; padding: 4px 10px; font-size: var(--ui-fs-sm); line-height: 1.2;
  letter-spacing: 0.02em; text-indent: 0; text-transform: none; white-space: nowrap; }
.px-rp .rp-field { flex: 1 1 220px; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; }
.px-rp .rp-field:has(textarea) { flex-basis: 100%; }
.px-rp .rp-field label { color: var(--ui-text-dim); font-size: var(--ui-fs-sm); }
.px-rp .ui-input { min-height: 32px; }
.px-rp .ui-input.rp-wide, .px-rp textarea.ui-input { flex: 1 1 160px; min-width: 0; }
.px-rp textarea.ui-input { width: 100%; min-height: 60px; resize: vertical; }
.px-rp .ui-input.rp-num { width: 72px; flex: none; }
.px-rp select.ui-input { width: auto; flex: 0 1 auto; }
`;
let styled = false;
function style(doc) {
  if (styled || !doc?.head) return;
  const s = doc.createElement('style');
  s.dataset.rpPane = '';
  s.textContent = CSS;
  doc.head.append(s);
  styled = true;
}

let section = 'me';
/** Reopens the tab on a section (used by `/roleplay <section>`). */
export const setRoleplaySection = (/** @type {string} */ id) => { if (RP_PANE_SECTIONS.some(([s]) => s === id)) section = id; };

/**
 * Draws the tab into the pause window's body.
 * @param {HTMLElement} body
 * @param {() => void} render
 * @param {{ el: (tag: string, cls?: string|null, text?: string|null) => HTMLElement, divider: (w: string) => HTMLElement,
 *   door: (fn: () => unknown) => unknown }} kit
 */
export function drawRoleplayPane(body, render, kit) {
  const { el } = kit;
  style(body.ownerDocument);
  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  const shown = RP_PANE_SECTIONS.filter(([id]) => sectionShown(id));
  if (!shown.some(([id]) => id === section)) section = shown[0]?.[0] ?? 'gestures';
  for (const [id] of shown) {
    const b = el('button', `px-qrow${id === section ? ' on' : ''}`);
    b.append(el('span', 'px-c', '◆'), body.ownerDocument.createTextNode(SECTION_TEXT[id]()));
    b.onclick = () => { section = id; render(); };
    rail.append(b);
  }
  wrap.append(rail);
  const detail = el('div', 'px-qdetail px-sys px-rp');
  const online = rpChatReady();
  if (!online) {
    const c = el('div', 'card');
    c.append(el('h3', null, t('rp.pane.offlineHead', 'Go online')), el('p', 'meta', t('rp.pane.offline', 'Roleplay is played with others: connect to the server and these buttons wake up.')));
    detail.append(c);
  }
  const ui = makeUi(kit, online);
  const cards = el('div', 'rp-cards');
  detail.append(cards);
  ({ me: drawMe, gestures: drawGestures, dice: drawDice, writing: drawWriting, scenes: drawScenes, social: drawSocial, storyteller: drawStoryteller })[section](cards, ui);
  wrap.append(detail);
  body.append(wrap);
  // A new section starts at its top; the menu keeps the old scroll across a redraw otherwise.
  if (drawn !== section) { drawn = section; const top = () => { detail.scrollTop = 0; }; top(); globalThis.requestAnimationFrame?.(top); }
}
let drawn = '';

/** The small builders every section uses. */
function makeUi(kit, online) {
  const { el } = kit;
  // A command whose answer is a window of its own: the menu steps aside for it.
  const open = (/** @type {string} */ line) => () => kit.door(() => rpRun(line));
  // A command whose answer is a line in the chat: the menu steps aside and the chat box opens to show it.
  const say = (/** @type {string} */ line) => () => kit.door(() => { const ok = rpRun(line); if (ok) rpOpenChat(); return ok; });
  const card = (/** @type {HTMLElement} */ host, /** @type {string} */ head, /** @type {string|null} */ words = null) => {
    const c = el('div', 'card');
    c.append(el('h3', null, head));
    if (words) c.append(el('p', 'meta', words));
    host.append(c);
    return c;
  };
  // A fourth entry, when given, greys the button out and says why on hover.
  const acts = (/** @type {Array<[string, () => unknown, boolean?, string?]>} */ list, cls = 'rp-acts') => {
    const w = el('div', cls);
    for (const [label, fn, primary, off] of list) {
      const b = /** @type {HTMLButtonElement} */ (el('button', primary ? 'act primary' : 'act', label));
      b.type = 'button';
      b.disabled = !online || !!off;
      if (off) b.title = off;
      b.onclick = () => { fn(); };
      w.append(b);
    }
    return w;
  };
  const input = (/** @type {string} */ ph, cls = 'rp-wide', max = 200) => {
    const i = /** @type {HTMLInputElement} */ (el('input', `ui-input ${cls}`));
    i.type = 'text'; i.placeholder = ph; i.maxLength = max; i.disabled = !online;
    i.addEventListener('keydown', (e) => e.stopPropagation());
    return i;
  };
  const select = (/** @type {Array<[string, string]>} */ options) => {
    const s = /** @type {HTMLSelectElement} */ (el('select', 'ui-input ui-select'));
    for (const [value, label] of options) { const o = /** @type {HTMLOptionElement} */ (el('option', null, label)); o.value = value; s.append(o); }
    s.disabled = !online;
    return s;
  };
  const field = (/** @type {string|null} */ label, /** @type {HTMLElement[]} */ parts) => {
    const f = el('div', 'rp-field');
    if (label) f.append(el('label', null, label));
    f.append(...parts);
    return f;
  };
  // The chat drawer (Online, Friends, Party, Letters) is the chat box's own: the menu steps aside for it like a window.
  const drawer = (/** @type {string} */ tab) => () => kit.door(() => rpDrawer(tab));
  const words = (/** @type {HTMLInputElement|HTMLTextAreaElement} */ i) => String(i.value ?? '').replace(/\s+/g, ' ').trim();
  return { el, open, say, drawer, card, acts, input, select, field, words };
}

const pretty = (/** @type {string} */ s) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

function drawMe(host, ui) {
  if (contentOn('rpProfile')) {
    const c = ui.card(host, t('rp.pane.storyHead', 'Your story'), t('rp.pane.story', 'Who your character is: background, looks, personality, hooks for a scene, and out-of-character notes. Others read it on the Story tab of your profile.'));
    c.append(ui.acts([[t('rp.pane.storyWrite', 'Write my story'), ui.open('/story'), true]]));
    const read = ui.input(t('rp.pane.storyWho', 'Character name'));
    c.append(ui.field(t('rp.pane.storyRead', 'Read another\'s'), [read]), ui.acts([[t('rp.pane.storyReadGo', 'Read their story'), () => { const n = ui.words(read); if (n) ui.open(`/story ${n}`)(); }]]));
    const s = ui.card(host, t('rp.pane.statusHead', 'RP status'), t('rp.pane.status', 'Shown under your name to players nearby. Looking for RP also marks you in the Online list.'));
    s.append(ui.acts([
      [t('rp.pane.st.ic', 'In character'), ui.say('/status ic')],
      [t('rp.pane.st.ooc', 'Out of character'), ui.say('/status ooc')],
      [t('rp.pane.st.looking', 'Looking for RP'), ui.say('/status looking')],
      [t('rp.pane.st.busy', 'Busy'), ui.say('/status busy')],
      [t('rp.pane.st.afk', 'Away'), ui.say('/status afk')],
      [t('rp.pane.st.off', 'No status'), ui.say('/status off')],
    ]));
  }
  if (contentOn('rpTalk')) {
    const v = ui.card(host, t('rp.pane.voiceHead', 'Voice and language'), t('rp.pane.voice', 'Your babble when you talk on Local, and the tongue you speak. Languages come from Daggerfall\'s language skills: you need 10 in one to speak it, and each listener understands as much as their own skill.'));
    v.append(ui.acts([[t('rp.pane.voicePick', 'Choose my voice'), ui.open('/voice'), true]]));
    // A tongue the character's skill cannot speak yet is greyed out, with the skill it has and the skill it needs.
    const skill = (/** @type {number} */ id) => skillValue(playerEntity, id) | 0;
    v.append(ui.acts([[t('rp.pane.common', 'Common'), ui.say('/speak common')], ...TALK_LANGS.map((l) => /** @type {[string, () => unknown, boolean, string]} */ ([pretty(l.id), ui.say(`/speak ${l.id}`), false,
      skill(l.skill) >= TALK_SPEAK_MIN ? '' : t('rp.pane.langLow', 'Your skill is {skill}; speaking needs {min}.', { skill: skill(l.skill), min: TALK_SPEAK_MIN })]))]));
  }
  if (contentOn('writtenWorld')) {
    const r = ui.card(host, t('rp.pane.rumourHead', 'Rumours about you'), t('rp.pane.rumour', 'Townsfolk gossip about what players do: books bound, festivals, raids, duels, weddings. Choose whether they may name you.'));
    r.append(ui.acts([[t('rp.pane.rumourOn', 'Let them talk'), ui.say('/rumours on')], [t('rp.pane.rumourOff', 'Keep me out of it'), ui.say('/rumours off')]]));
  }
}

function drawGestures(host, ui) {
  const c = ui.card(host, t('rp.pane.gestHead', 'Gestures'), t('rp.pane.gest', 'A gesture to players nearby. Write a name to aim it at someone.'));
  const who = ui.input(t('rp.pane.gestWho', 'Aim at (optional)'));
  c.append(ui.field(null, [who]));
  c.append(ui.acts(Object.keys(EMOTES).map((name) => /** @type {[string, () => unknown]} */ ([pretty(name), () => { const n = ui.words(who); ui.say(n ? `/${name} ${n}` : `/${name}`)(); }])), 'rp-grid'));
  const a = ui.card(host, t('rp.pane.actHead', 'Actions and words'), t('rp.pane.act', 'Say something in character, or describe what you do.'));
  const line = ui.input(t('rp.pane.actLine', 'What you say or do'), 'rp-wide', 400);
  a.append(ui.field(null, [line]), ui.acts([
    [t('rp.pane.actSay', 'Say'), () => { const w = ui.words(line); if (w) ui.say(`/say ${w}`)(); }, true],
    [t('rp.pane.actDo', 'Do (action)'), () => { const w = ui.words(line); if (w) ui.say(`/me ${w}`)(); }],
    [t('rp.pane.actLow', 'Say quietly'), () => { const w = ui.words(line); if (w) ui.say(`/low ${w}`)(); }],
    [t('rp.pane.actShout', 'Shout'), () => { const w = ui.words(line); if (w) ui.say(`/shout ${w}`)(); }],
    [t('rp.pane.actOoc', 'Out of character'), () => { const w = ui.words(line); if (w) ui.say(`/ooc ${w}`)(); }],
  ]));
}

function drawDice(host, ui) {
  if (contentOn('rpRolls')) {
    const c = ui.card(host, t('rp.pane.checkHead', 'Check'), t('rp.pane.check', 'Roll a d100 against your character\'s real skill or attribute. The server rolls, and everyone nearby sees how it went.'));
    const stat = ui.select([...RP_ATTRS.map((a) => /** @type {[string, string]} */ ([a, pretty(a)])), ...RP_SKILLS.map((s) => /** @type {[string, string]} */ ([s, pretty(s)]))]);
    const mod = ui.input('+0', 'rp-num', 5);
    c.append(ui.field(t('rp.pane.checkWhat', 'Roll'), [stat, mod]), ui.acts([[t('rp.pane.checkGo', 'Roll the check'), () => { const m = ui.words(mod).replace(/^\+?0$/, ''); ui.say(`/check ${stat.value}${m ? ` ${m}` : ''}`)(); }, true]]));
    const k = ui.card(host, t('rp.pane.contestHead', 'Contest'), t('rp.pane.contest', 'Ask someone nearby for an opposed roll: a chase, an arm wrestle, a lie against a sharp eye. They accept or decline.'));
    const who = ui.input(t('rp.pane.contestWho', 'Their name'));
    const st = ui.select(RP_SKILLS.map((s) => /** @type {[string, string]} */ ([s, pretty(s)])));
    k.append(ui.field(null, [who, st]), ui.acts([[t('rp.pane.contestGo', 'Ask for the contest'), () => { const n = ui.words(who); if (n) ui.say(`/contest ${n} ${st.value}`)(); }]]));
  }
  const d = ui.card(host, t('rp.pane.diceHead', 'Dice'), t('rp.pane.dice', 'Plain dice, like 2d6+3 or d20, shown on the chat tab.'));
  const spec = ui.input('d20', 'rp-num', 12);
  d.append(ui.field(null, [spec]), ui.acts([[t('rp.pane.diceGo', 'Roll'), () => ui.say(`/roll ${ui.words(spec) || 'd20'}`)()]]));
  if (contentOn('fortunes')) {
    const f = ui.card(host, t('rp.pane.fortuneHead', 'Fortune'), t('rp.pane.fortune', 'Any temple priest or tavern keeper reads three cards for you once a day. Here you can look at today\'s cards again or tell those nearby.'));
    f.append(ui.acts([[t('rp.pane.fortuneSee', 'Today\'s cards'), ui.open('/fortune')], [t('rp.pane.fortuneShare', 'Share them'), ui.say('/fortune share')]]));
  }
}

function drawWriting(host, ui) {
  const n = ui.card(host, t('rp.pane.noteHead', 'Leave a note'), t('rp.pane.note', 'A parchment on the ground where you stand. Anyone passing can read it for two weeks; you can take it back.'));
  const text = /** @type {HTMLTextAreaElement} */ (ui.el('textarea', 'ui-input'));
  text.maxLength = 400; text.placeholder = t('rp.pane.notePh', 'What the note says');
  text.addEventListener('keydown', (e) => e.stopPropagation());
  n.append(ui.field(null, [text]), ui.acts([
    [t('rp.pane.noteSigned', 'Leave it signed'), () => { const w = ui.words(text); if (w) ui.say(`/note ${w}`)(); }, true],
    [t('rp.pane.noteAnon', 'Leave it unsigned'), () => { const w = ui.words(text); if (w) ui.say(`/anonnote ${w}`)(); }],
    [t('rp.pane.noteMine', 'My notes'), ui.say('/notes')],
  ]));
  ui.card(host, t('rp.pane.bookHead', 'Books'), t('rp.pane.book', 'Buy a Blank journal at a general store or bookseller and use it to write a book of your own, then bind it. Bound books can be given, sold or set out as decor.'))
    .append(ui.acts([[t('rp.pane.bookList', 'Players\' books'), ui.say('/books')]]));
}

function drawScenes(host, ui) {
  const b = ui.card(host, t('rp.pane.beaconHead', 'Open a scene'), t('rp.pane.beacon', 'Put a red pennant on everyone\'s map so others can find your scene. It stands four hours, or until you close it.'));
  const what = ui.input(t('rp.pane.beaconPh', 'A wake at the Rusty Anchor, all welcome'), 'rp-wide', 120);
  b.append(ui.field(null, [what]), ui.acts([
    [t('rp.pane.beaconOpen', 'Open the scene'), () => { const w = ui.words(what); if (w) ui.say(`/beacon ${w}`)(); }, true],
    [t('rp.pane.beaconClose', 'Close my scene'), ui.say('/beacon close')],
    [t('rp.pane.beaconList', 'Open scenes'), ui.say('/beacon list')],
  ]));
}

function drawSocial(host, ui) {
  const c = ui.card(host, t('rp.pane.socialHead', 'People'), t('rp.pane.social', 'Who is online, your friends, your party and your letters.'));
  c.append(ui.acts([
    [t('rp.pane.online', 'Online'), ui.drawer('online')],
    [t('rp.pane.friends', 'Friends'), ui.drawer('friends')],
    [t('rp.pane.party', 'Party'), ui.drawer('party')],
    [t('rp.pane.letters', 'Letters'), ui.drawer('letters')],
    [t('rp.pane.mail', 'Mailbox'), ui.open('/mail')],
  ]));
  const f = ui.card(host, t('rp.pane.findHead', 'Find someone'));
  const who = ui.input(t('rp.pane.findWho', 'Name'));
  f.append(ui.field(null, [who]), ui.acts([[t('rp.pane.findGo', 'Find'), () => { const n = ui.words(who); if (n) ui.say(`/find ${n}`)(); }]]));
  drawReach(host, ui);
  ui.card(host, t('rp.pane.safeHead', 'Safety'), t('rp.pane.safe', 'Block someone with /block <name> or report them with /report <name>. The Code of Conduct is one button away.'))
    .append(ui.acts([[t('rp.pane.blocked', 'Who I block'), ui.say('/blocked')], [t('rp.pane.rules', 'Code of Conduct'), ui.say('/rules')], [t('rp.pane.help', 'Every command'), ui.say('/help')]]));
}

const REACH_TEXT = Object.freeze({
  trade: () => t('rp.reach.trade', 'Trades'), duel: () => t('rp.reach.duel', 'Duels'), wed: () => t('rp.reach.wed', 'Marriage proposals'),
  party: () => t('rp.reach.party', 'Party invites'), friend: () => t('rp.reach.friend', 'Friend requests'),
  contest: () => t('rp.reach.contest', 'Dice contests'), touch: () => t('rp.reach.touch', 'Touch gestures (hug, kiss...)'),
  page: () => t('rp.reach.page', 'Journal pages'),
});
// RP2: who may ask the player for what (net/reachLaw.js). Kept on this device; works offline too.
function drawReach(host, ui) {
  const c = ui.card(host, t('rp.reach.head', 'Who may ask me'), t('rp.reach.words', 'Choose who can send you each kind of request. While your RP status is Busy or AFK, requests wait unseen and the chat lists them when you are back. Senders are not told.'));
  const options = /** @type {Array<[string, string]>} */ ([['all', t('rp.reach.all', 'Everyone')], ['friends', t('rp.reach.friends', 'Friends only')], ['none', t('rp.reach.none', 'Nobody')]]);
  for (const kind of REACH_KINDS) {
    const s = ui.select(options);
    s.disabled = false;
    s.value = reachChoice(getPref(REACH_PREF), kind);
    s.onchange = () => { setPref(REACH_PREF, withReachChoice(getPref(REACH_PREF), kind, s.value)); };
    c.append(ui.field(REACH_TEXT[kind](), [s]));
  }
}

function drawStoryteller(host, ui) {
  const intro = ui.card(host, t('rp.pane.tellerHead', 'Storyteller'), t('rp.pane.tellerWho', 'These tools are for developers, Dungeon Masters, and players a staff member has lent them to for an evening. For anyone else the server says no.'));
  intro.append(ui.acts([[t('rp.pane.tellerHelp', 'What I can do'), ui.say('/storyteller')]]));
  const npc = ui.card(host, t('rp.pane.npcHead', 'Speak as an NPC'));
  const name = ui.input(t('rp.pane.npcName', 'NPC name (empty: the townsperson you face)'), 'rp-wide', 40);
  const line = ui.input(t('rp.pane.npcLine', 'What they say'), 'rp-wide', 300);
  npc.append(ui.field(null, [name]), ui.field(null, [line]), ui.acts([[t('rp.pane.npcGo', 'Speak'), () => { const n = ui.words(name), w = ui.words(line); if (w) ui.say(n ? `/npc ${n}: ${w}` : `/npc ${w}`)(); }, true]]));
  const sc = ui.card(host, t('rp.pane.sceneHead', 'Scene note'), t('rp.pane.scene', 'Everyone entering this place reads it once.'));
  const note = ui.input(t('rp.pane.scenePh', 'Smoke hangs low. A bard tunes in the corner.'), 'rp-wide', 300);
  sc.append(ui.field(null, [note]), ui.acts([[t('rp.pane.sceneSet', 'Set the scene'), () => { const w = ui.words(note); if (w) ui.say(`/scene ${w}`)(); }], [t('rp.pane.sceneClear', 'Clear it'), ui.say('/scene clear')]]));
  const snd = ui.card(host, t('rp.pane.soundHead', 'Sound and music'), t('rp.pane.sound', 'Daggerfall\'s own sounds and songs, for the players around you.'));
  const sound = ui.input(t('rp.pane.soundPh', 'Sound name or number'), 'rp-wide', 40);
  const song = ui.input(t('rp.pane.songPh', 'Song name'), 'rp-wide', 40);
  snd.append(
    ui.field(null, [sound]), ui.acts([[t('rp.pane.soundGo', 'Play the sound'), () => { const w = ui.words(sound); if (w) ui.say(`/sound ${w}`)(); }], [t('rp.pane.soundList', 'List sounds'), ui.say('/sound list')]]),
    ui.field(null, [song]), ui.acts([[t('rp.pane.songGo', 'Play the song'), () => { const w = ui.words(song); if (w) ui.say(`/music ${w}`)(); }], [t('rp.pane.songOff', 'Stop the music'), ui.say('/music off')], [t('rp.pane.songList', 'List songs'), ui.say('/music list')]]),
  );
  const h = ui.card(host, t('rp.pane.handHead', 'Handout'), t('rp.pane.hand', 'A parchment letter for one player, or for everyone here.'));
  const to = ui.input(t('rp.pane.handTo', 'Player name, or empty for everyone here'), 'rp-wide', 40);
  const text = /** @type {HTMLTextAreaElement} */ (ui.el('textarea', 'ui-input'));
  text.maxLength = 1000; text.placeholder = t('rp.pane.handPh', 'Title: the words of the letter');
  text.addEventListener('keydown', (e) => e.stopPropagation());
  h.append(ui.field(null, [to]), ui.field(null, [text]), ui.acts([[t('rp.pane.handGo', 'Hand it out'), () => { const w = ui.words(text); if (!w) return; const n = ui.words(to); ui.say(`/handout ${n ? (/\s/.test(n) ? `"${n}"` : n) : 'here'} ${w}`)(); }]]));
}

