// @ts-check
// BUNNYFALL RP suite: the storyteller's chat commands read into acts. Pure: no DOM, no network.
//   /npc <name>: <words>      /npc <words> (the townsperson faced)
//   /scene <words> | clear     /sound <name|number|list [letters]>     /music <song|off|list>
//   /handout <player|here> [from "<name>"] [Title:] <words>  ("quotes" round a full name; from "" sends no sender)
//   /narrate <words>          (the storyteller's own words to the players near them)
//   /beacon [Nh] <words> | close [id] | list | hide <id>
//   /storyteller [help] | <player> <hours>
import { STORY_NPC_NAME_MAX, STORY_SOUND_ID_MAX, STORY_HANDOUT_TITLE_MAX } from '../../net/storytellerLaw.js';

export const STORY_COMMANDS = Object.freeze(['npc', 'narrate', 'scene', 'sound', 'music', 'handout', 'beacon', 'storyteller']);

/**
 * @param {string} text
 * @returns {null | { cmd: string, [k: string]: any }}
 */
export function parseStoryCommand(text) {
  const m = /^\/([A-Za-z]+)(?:\s+([\s\S]*))?$/.exec(String(text ?? '').trim());
  if (!m) return null;
  const cmd = m[1].toLowerCase();
  if (!STORY_COMMANDS.includes(cmd)) return null;
  const rest = (m[2] ?? '').replace(/\s+/g, ' ').trim();
  const low = rest.toLowerCase();
  if (cmd === 'npc') {
    if (!rest) return { cmd, usage: true };
    const named = /^([^:]{1,64}):\s*(.+)$/.exec(rest);
    if (named && named[1].trim().length <= STORY_NPC_NAME_MAX) return { cmd, name: named[1].trim(), words: named[2].trim() };
    return { cmd, name: null, words: rest };
  }
  if (cmd === 'narrate') return rest ? { cmd, words: rest } : { cmd, usage: true };
  if (cmd === 'scene') return !rest ? { cmd, usage: true } : { cmd, words: ['clear', 'off', 'end'].includes(low) ? '' : rest };
  if (cmd === 'sound') {
    if (!rest) return { cmd, usage: true };
    const list = /^list(?:\s+(.+))?$/i.exec(rest);
    if (list) return { cmd, list: true, filter: (list[1] ?? '').toLowerCase() };
    if (/^\d+$/.test(rest)) { const id = Number(rest); return id <= STORY_SOUND_ID_MAX ? { cmd, id } : { cmd, usage: true }; }
    return { cmd, name: low.replace(/\s+/g, '_') };
  }
  if (cmd === 'music') {
    if (!rest) return { cmd, usage: true };
    if (low === 'list') return { cmd, list: true };
    return { cmd, song: ['off', 'clear', 'stop', 'none'].includes(low) ? '' : rest };
  }
  if (cmd === 'handout') {
    const q = /^"([^"]{1,24})"\s+(.+)$/.exec(rest) ?? /^(\S{1,24})\s+(.+)$/.exec(rest);
    if (!q) return { cmd, usage: true };
    const to = q[1].trim();
    const sent = /^from\s+"([^"]{0,64})"\s+(.+)$/i.exec(q[2].trim());
    const from = sent ? sent[1].trim() : null;
    const body = (sent ? sent[2] : q[2]).trim();
    const titled = /^([^:|]{1,64}):\s+(.+)$/.exec(body);
    const title = titled && titled[1].trim().length <= STORY_HANDOUT_TITLE_MAX ? titled[1].trim() : '';
    return { cmd, to: to.toLowerCase() === 'here' ? '' : to, title, words: title && titled ? titled[2].trim() : body, ...(from !== null ? { from } : {}) };
  }
  if (cmd === 'beacon') {
    if (!rest) return { cmd, usage: true };
    const close = /^(?:close|clear|off)(?:\s+(\d+))?$/i.exec(rest);
    if (close) return { cmd, close: true, id: close[1] ? Number(close[1]) : null };
    if (low === 'list') return { cmd, list: true };
    const hide = /^hide\s+(\d+)$/i.exec(rest);
    if (hide) return { cmd, hide: Number(hide[1]) };
    const hrs = /^(\d{1,2})h\s+(.+)$/i.exec(rest);
    return hrs ? { cmd, hours: Number(hrs[1]), words: hrs[2] } : { cmd, hours: null, words: rest };
  }
  // storyteller
  if (!rest || low === 'help') return { cmd, help: true };
  const g = /^(?:"([^"]{1,40})"|(\S{1,40}))\s+(\d{1,3})(?:\s*h(?:ours?)?)?$/i.exec(rest);
  return g ? { cmd, to: (g[1] ?? g[2]).trim(), hours: Number(g[3]) } : { cmd, usage: true };
}
