// @ts-check
// BUNNYFALL RP-ROLLS: the client half of /check, /contest and /fortune (law: rollLaw.js; relay:
// server/src/message/frames/rpr.js). Wired by two lines in net/onlineSessionWorld.js (installRpRolls in chatStart,
// onSend in the chat's send) and the frame handler in net/onlineFrames/index.js.
import { playerEntity } from '../../characters/playerEntity.js';
import { liveStat } from '../../characters/statMods.js';
import { SKILLS, SKILL_NAMES, skillValue } from '../../characters/skills.js';
import { localLineHeard } from '../../net/chat.js';
import { rollGate } from '../../net/wire.js';
import { contentOn } from '../../mods/contentOff.js';
import { t } from '../../ui/textManager.js';
import { showContestPrompt, closeContestPrompt } from '../../ui/rp/contestPrompt.js';
import { fortuneCommand, setFortuneShare } from './fortunes.js';
import {
  RP_ATTRS, RP_SKILLS, RP_STAT_COUNT, RP_VALUE_MAX, RP_MOD_MAX, RP_CONTEST_MS, rpStatIsAttr, rpStatKey, rpOutcome,
  rpContestWinner, validRprOut,
} from './rollLaw.js';

const ATTR_WORDS = Object.freeze({
  strength: () => t('rp.stat.strength', 'Strength'), intelligence: () => t('rp.stat.intelligence', 'Intelligence'),
  willpower: () => t('rp.stat.willpower', 'Willpower'), agility: () => t('rp.stat.agility', 'Agility'),
  endurance: () => t('rp.stat.endurance', 'Endurance'), personality: () => t('rp.stat.personality', 'Personality'),
  speed: () => t('rp.stat.speed', 'Speed'), luck: () => t('rp.stat.luck', 'Luck'),
});
/** The stat's name as the sheet says it. @param {number} s */
export function rpStatName(s) {
  const key = rpStatKey(s);
  if (!key) return '?';
  return rpStatIsAttr(s) ? /** @type {any} */ (ATTR_WORDS)[key]() : (SKILL_NAMES[SKILLS[/** @type {keyof typeof SKILLS} */ (key)]] ?? key);
}

// Short words players type, folded (lower case, letters only).
const ALIASES = Object.freeze({
  str: 'strength', int: 'intelligence', wil: 'willpower', will: 'willpower', agi: 'agility', end: 'endurance',
  per: 'personality', pers: 'personality', spd: 'speed', luc: 'luck',
  pick: 'Pickpocket', lockpick: 'Lockpicking', picklock: 'Lockpicking', locks: 'Lockpicking', steal: 'Pickpocket', sneak: 'Stealth',
  hide: 'Stealth', hth: 'HandToHand', unarmed: 'HandToHand', fists: 'HandToHand', brawl: 'HandToHand', crit: 'CriticalStrike',
  blunt: 'BluntWeapon', mace: 'BluntWeapon', short: 'ShortBlade', dagger: 'ShortBlade', long: 'LongBlade', sword: 'LongBlade',
  bow: 'Archery', archer: 'Archery', heal: 'Medical', healing: 'Medical', medicine: 'Medical', barter: 'Mercantile',
  haggle: 'Mercantile', trade: 'Mercantile', manners: 'Etiquette', street: 'Streetwise', jump: 'Jumping', swim: 'Swimming',
  climb: 'Climbing', backstab: 'Backstabbing', dodge: 'Dodging', run: 'Running', sprint: 'Running', destro: 'Destruction',
  resto: 'Restoration', illu: 'Illusion', alt: 'Alteration', thaum: 'Thaumaturgy', myst: 'Mysticism', orc: 'Orcish',
  giant: 'Giantish', dragon: 'Dragonish', imp: 'Impish', centaur: 'Centaurian', daedra: 'Daedric',
});
const fold = (/** @type {string} */ s) => String(s ?? '').toLowerCase().replace(/[^a-z]/g, '');
const indexOfKey = (/** @type {string} */ key) => { const a = RP_ATTRS.indexOf(key); return a >= 0 ? a : RP_SKILLS.indexOf(key) >= 0 ? RP_ATTRS.length + RP_SKILLS.indexOf(key) : -1; };

/** The stats a typed word names: one index when it is clear, several when it could be any of them, none at all.
 *  Exact names (the key, the sheet's word, an alias) first, then a unique start of one.
 *  @param {string} text @returns {number[]} */
export function matchStat(text) {
  const q = fold(text);
  if (!q) return [];
  /** @type {Array<[string, number]>} */
  const words = [];
  for (let s = 0; s < RP_STAT_COUNT; s++) { words.push([fold(/** @type {string} */ (rpStatKey(s))), s]); words.push([fold(rpStatName(s)), s]); }
  for (const [alias, key] of Object.entries(ALIASES)) words.push([alias, indexOfKey(key)]);
  const exact = new Set(words.filter(([w]) => w === q).map(([, s]) => s));
  if (exact.size) return [...exact];
  return [...new Set(words.filter(([w]) => w.startsWith(q)).map(([, s]) => s))];
}

/** The live value a check rolls against: the attribute through its drains and boosts, the skill as the formulas read it.
 *  @param {number} s @param {any} [entity] */
export function liveRpValue(s, entity = playerEntity) {
  const key = rpStatKey(s);
  if (!key) return 0;
  const v = rpStatIsAttr(s) ? liveStat(entity, key) : skillValue(entity, SKILLS[/** @type {keyof typeof SKILLS} */ (key)]);
  return Math.max(0, Math.min(RP_VALUE_MAX, Math.round(Number.isFinite(v) ? v : 0)));
}

/** /check's words after the command: a stat and an optional +/- modifier at the end.
 *  @param {string} rest @returns {{ s: number, md: number }|{ error: string }} */
export function parseCheck(rest) {
  const words = String(rest ?? '').trim().split(/\s+/).filter(Boolean);
  let md = 0;
  if (words.length > 1 && /^[+-]?\d{1,3}$/.test(words[words.length - 1])) md = Number(words.pop());
  if (!words.length) return { error: t('rp.check.usage', 'Usage: /check <skill or attribute> [+/-modifier], like /check stealth or /check luck -10.') };
  if (Math.abs(md) > RP_MOD_MAX) return { error: t('rp.check.badMod', 'A modifier runs from -{max} to +{max}.', { max: RP_MOD_MAX }) };
  const hit = matchStat(words.join(' '));
  if (hit.length === 1) return { s: hit[0], md };
  if (!hit.length) return { error: t('rp.check.noStat', 'There is no skill or attribute called "{word}".', { word: words.join(' ').slice(0, 24) }) };
  return { error: t('rp.check.manyStats', '"{word}" could be {list}. Say a little more.', { word: words.join(' ').slice(0, 24), list: hit.slice(0, 6).map(rpStatName).join(', ') }) };
}

/** A stat or two in the words after a contest's name: mine, then theirs (the same when not said).
 *  @param {string[]} words */
function parseContestStats(words) {
  let md = 0;
  if (words.length > 1 && /^[+-]?\d{1,3}$/.test(words[words.length - 1])) md = Number(words.pop());
  if (!words.length || Math.abs(md) > RP_MOD_MAX) return null;
  const one = matchStat(words.join(' '));
  if (one.length === 1) return { s: one[0], ts: one[0], md };
  for (let i = 1; i < words.length; i++) {
    const a = matchStat(words.slice(0, i).join(' ')), b = matchStat(words.slice(i).join(' '));
    if (a.length === 1 && b.length === 1) return { s: a[0], ts: b[0], md };
  }
  return null;
}

/** /contest's words: the player (quoted for a full name with spaces, or as many words as name someone nearby), my
 *  stat, their stat. `people` are those nearby, `{ id, name }`.
 *  @param {string} rest @param {Array<{ id: string, name: string }>} people */
export function parseContest(rest, people) {
  const text = String(rest ?? '').trim();
  const usage = { error: t('rp.contest.usage', 'Usage: /contest <player> <skill> [their skill], like /contest Kael pickpocket streetwise. /contest accept or /contest decline answers one.') };
  if (!text) return usage;
  /** @param {string} q */
  const who = (q) => {
    const f = q.toLowerCase();
    const exact = people.filter((p) => p.name.toLowerCase() === f);
    if (exact.length === 1) return exact[0];
    const starts = people.filter((p) => p.name.toLowerCase().startsWith(f));
    return starts.length === 1 ? starts[0] : null;
  };
  const quoted = /^"([^"]{1,40})"\s*([\s\S]*)$/.exec(text);
  const tries = [];
  if (quoted) tries.push([quoted[1], quoted[2].split(/\s+/).filter(Boolean)]);
  else { const words = text.split(/\s+/); for (let k = words.length - 1; k >= 1; k--) tries.push([words.slice(0, k).join(' '), words.slice(k)]); }
  let named = null;
  for (const [name, after] of tries) {
    const p = who(name);
    if (!p) continue;
    named = p;
    const stats = parseContestStats([...after]);
    if (stats) return { to: p.id, name: p.name, ...stats };
  }
  if (named) return { error: t('rp.contest.noStat', 'Name a skill or attribute to contest {name} with.', { name: named.name }) };
  return { error: t('rp.contest.noOne', 'No one nearby answers to that name.') };
}

/** The target as the line says it: the value, and the modifier when there is one. @param {number} v @param {number} md */
const targetText = (v, md) => (md ? `${v + md} (${v}${md > 0 ? '+' : ''}${md})` : String(v));
/** @param {ReturnType<typeof rpOutcome>} o */
const verdictWord = (o) => (o.crit === 'win' ? t('rp.check.critWin', 'a critical success') : o.crit === 'fail' ? t('rp.check.critFail', 'a critical failure')
  : o.ok ? t('rp.check.win', 'success') : t('rp.check.fail', 'failure'));

/** The line a check is said as, after the roller's name. @param {{ s: number, v: number, md: number, r: number }} f */
export function checkLineText(f) {
  return t('rp.check.line', 'checks {stat}: rolls {roll} against {target} - {verdict}.', { stat: rpStatName(f.s), roll: f.r, target: targetText(f.v, f.md), verdict: verdictWord(rpOutcome(f.r, f.v, f.md)) });
}

/** The line a contest's result is said as, after the challenger's name. @param {any} f */
export function contestLineText(f) {
  const w = rpContestWinner({ r: f.r, v: f.v, md: f.md }, { r: f.br, v: f.bv, md: f.bmd });
  const outcome = !w.win ? t('rp.contest.even', 'Neither gives an inch.')
    : t('rp.contest.wins', '{winner} wins by {by}.', { winner: w.win === 'a' ? f.name : f.bname, by: w.by });
  return t('rp.contest.line', 'contests {other}: {stat} rolls {roll} against {target} ({verdict}); {theirStat} rolls {broll} against {btarget} ({bverdict}). {outcome}', {
    other: f.bname, stat: rpStatName(f.s), roll: f.r, target: targetText(f.v, f.md), verdict: verdictWord(w.a),
    theirStat: rpStatName(f.ts), broll: f.br, btarget: targetText(f.bv, f.bmd), bverdict: verdictWord(w.b), outcome,
  });
}

/** OnlineSession's handler for the relay's `rpr` frame (net/onlineFrames/index.js), `this` the session: read by the
 *  law, the room's lines on the chat's own budget, and handed to `onRpr`.
 *  @this {any} @param {any} m @param {string} room @param {number} now @param {boolean} primary */
export function rprFrame(m, room, now, primary) {
  if (!primary) return;
  const f = validRprOut(m);
  if (!f) return;
  if ((f.k === 'check' || f.k === 'ask' || f.k === 'res') && !this._lineIn(room, null, now)) return;
  this._deliver('rpr', () => this.onRpr?.({ ...f, at: /** @type {any} */ (f).at ?? now }));
}

/** Installs the commands on a started chat. `shared` is the online session world's (onlineSessionWorld.js): its
 *  `online` session, `chatLog`, `peersNear`, `player` and `chatSend`. Answers `{ onSend }`.
 *  @param {any} shared */
export function installRpRolls(shared) {
  let bucket = null;
  /** @type {Map<string, { name: string, s: number, ts: number, at: number }>} */
  const asks = new Map();
  const session = () => shared.online;
  const myId = () => session()?.id ?? '';
  const note = (/** @type {string} */ text, tab = 'local') => { shared.chatLog?.push(tab, { text, system: true }); };
  const said = (/** @type {{ id: string, name: string, at: number|null, sub?: string }} */ f, /** @type {string} */ text) => shared.chatLog?.push('local', {
    id: f.id, name: f.name, text, at: f.at, mine: f.id === myId(), me: true, ...(f.sub ? { sub: f.sub } : {}),
  });
  const heard = (/** @type {string} */ id) => id === myId() || localLineHeard({ id, mine: false }, shared.peersNear?.() ?? [], shared.player?.feetAt?.());
  const blockedSub = (/** @type {unknown} */ sub) => typeof sub === 'string' && !!sub && !!shared.chatLog?.hears && !shared.chatLog.hears(sub);
  const people = () => {
    const near = new Set((shared.peersNear?.() ?? []).map((/** @type {any} */ p) => p.id));
    const out = [];
    for (const [id, p] of session()?.peers ?? []) if (near.has(id) && typeof p?.name === 'string' && p.name) out.push({ id, name: p.name });
    return out;
  };
  /** @param {object} frame */
  const send = (frame) => {
    const s = session();
    if (!contentOn('rpRolls')) return t('rp.check.off', 'Checks and contests are switched off on this server.');
    if (!s || s.status !== 'open') return t('rp.check.offline', 'Checks and contests need you to be online.');
    if (!s.rprOk) return t('rp.check.oldRelay', 'This server does not roll checks yet.');
    const gate = rollGate(bucket, Date.now());
    if (!gate.pass) return t('rp.check.slow', 'Wait a moment before rolling again.');
    if (!s._send({ t: 'rpr', ...frame })) return t('rp.check.lost', 'The roll did not reach the server. Try again.');
    bucket = gate.bucket;
    return null;
  };
  const answer = (/** @type {string} */ from, /** @type {boolean} */ ok) => {
    const a = asks.get(from);
    asks.delete(from);
    if (!a || Date.now() - a.at > RP_CONTEST_MS) return t('rp.contest.lateMine', 'That contest has run out.');
    closeContestPrompt();
    return send(ok ? { k: 'ans', to: from, ok: true, v: liveRpValue(a.ts), md: 0 } : { k: 'ans', to: from, ok: false });
  };
  const answerTyped = (/** @type {string} */ word, /** @type {string} */ name) => {
    const now = Date.now();
    for (const [id, a] of asks) if (now - a.at > RP_CONTEST_MS) asks.delete(id);
    const q = name.toLowerCase();
    const list = [...asks.entries()].filter(([, a]) => !q || a.name.toLowerCase().startsWith(q));
    if (!list.length) return t('rp.contest.noneAsked', 'No one has asked you for a contest.');
    const [from] = list[list.length - 1];
    return answer(from, word === 'accept' || word === 'yes');
  };

  session().onRpr = (/** @type {any} */ f) => {
    // RP1 D3: an ask, result or refusal naming a blocked account (either side) leaves nothing on screen.
    if ((f.k === 'ask' || f.k === 'res' || f.k === 'no') && (blockedSub(f.sub) || blockedSub(f.bsub))) return;
    if (f.k === 'check') { if (heard(f.id)) said(f, checkLineText(f)); return; }
    if (f.k === 'ask') {
      const toMe = f.to === myId();
      if (!toMe && !heard(f.id)) return;
      // RP2: and so does one the player takes from nobody (or friends only), or one held while Busy or AFK (net/reachLaw.js)
      if (toMe && shared.chatSafety?.reach && shared.chatSafety.reach('contest', f.sub ?? null, f.name) !== 'yes') return;
      if (f.id === myId()) { note(t('rp.contest.asked', 'You challenge {name}: your {stat} against their {theirStat}. They have a minute to answer.', { name: f.toName, stat: rpStatName(f.s), theirStat: rpStatName(f.ts) })); return; }
      said(f, t('rp.contest.askLine', 'challenges {other}: {stat} against their {theirStat}.', { other: toMe ? t('rp.contest.you', 'you') : f.toName, stat: rpStatName(f.s), theirStat: rpStatName(f.ts) }));
      if (!toMe) return;
      asks.set(f.id, { name: f.name, s: f.s, ts: f.ts, at: Date.now() });
      note(t('rp.contest.howAnswer', '/contest accept rolls your {theirStat} ({value}) against them; /contest decline turns it down.', { theirStat: rpStatName(f.ts), value: liveRpValue(f.ts) }));
      showContestPrompt({
        text: t('rp.contest.prompt', '{name} challenges you: their {stat} against your {theirStat} ({value}).', { name: f.name, stat: rpStatName(f.s), theirStat: rpStatName(f.ts), value: liveRpValue(f.ts) }),
        ms: RP_CONTEST_MS,
        accept: () => { const why = answer(f.id, true); if (why) note(why); },
        decline: () => { const why = answer(f.id, false); if (why) note(why); },
      });
      return;
    }
    if (f.k === 'res') { if (heard(f.id) || heard(f.bid)) said(f, contestLineText(f)); return; }
    if (f.k === 'no') { note(t('rp.contest.declined', '{name} declines your contest.', { name: f.name })); return; }
    if (f.k === 'miss') {
      note(f.why === 'far' ? t('rp.contest.far', 'They are too far away to contest.')
        : f.why === 'late' ? t('rp.contest.late', 'That contest is no longer open.')
          : f.why === 'busy' ? t('rp.contest.busy', 'Too many contests are open here. Try again in a minute.')
            : f.why === 'off' ? t('rp.check.off', 'Checks and contests are switched off on this server.')
              : t('rp.contest.gone', 'They are not here any more.'));
    }
  };
  setFortuneShare((text) => !!shared.chatSend?.('local', text, 'local', { me: true }));

  /** The chat's send asks this first: undefined when the line is not one of ours, else what the send answers.
   *  @param {string} _tabId @param {string} text */
  function onSend(_tabId, text) {
    const m = /^\/(check|contest|fortune)(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
    if (!m) return undefined;
    const name = m[1].toLowerCase(), rest = (m[2] ?? '').trim();
    if (name === 'fortune') { for (const line of fortuneCommand(rest)) note(line); return 'read'; }
    if (name === 'check') {
      const c = parseCheck(rest);
      if ('error' in c) { note(c.error); return false; }
      const why = send({ k: 'check', s: c.s, v: liveRpValue(c.s), md: c.md });
      if (why) { note(why); return false; }
      return true;
    }
    const answerWord = /^(accept|yes|decline|no)\b\s*([\s\S]*)$/i.exec(rest);
    if (answerWord) { const why = answerTyped(answerWord[1].toLowerCase(), answerWord[2].trim()); if (why) { note(why); return false; } return true; }
    const c = parseContest(rest, people());
    if ('error' in c) { note(c.error); return false; }
    const why = send({ k: 'ask', to: c.to, s: c.s, v: liveRpValue(c.s), md: c.md, ts: c.ts });
    if (why) { note(why); return false; }
    return true;
  }
  return { onSend };
}

