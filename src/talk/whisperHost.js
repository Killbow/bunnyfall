// @ts-check
// Private lines: /w, /whisper, /tell, or /msg <name> <text>, and /reply or /re <text>.
export const WHISPER_NAMES = Object.freeze(['w', 'whisper', 'tell', 'msg']);
export const REPLY_NAMES = Object.freeze(['reply', 're']);

export function parseWhisper(line) {
  const m = /^\/([A-Za-z]+)(?:\s+([\s\S]*))?$/.exec(String(line ?? '').trim());
  if (!m) return null;
  const name = m[1].toLowerCase(), rest = (m[2] ?? '').trim();
  if (REPLY_NAMES.includes(name)) return rest ? { reply: rest } : { error: 'Type what to say after /reply.' };
  if (!WHISPER_NAMES.includes(name)) return null;
  const q = /^"([^"]+)"\s*([\s\S]*)$/.exec(rest);
  const to = q ? q[1].trim() : rest.split(/\s+/)[0] ?? '';
  const text = (q ? q[2] : rest.slice(to.length)).trim();
  if (!to) return { error: `Whisper to whom? Use /${name} <name> <text>.` };
  if (!text) return { error: `Type what to say to ${to}.` };
  return { to, text };
}

/** @param {{ log: () => any, link: () => any }} deps */
export function createWhisperHost({ log, link }) {
  let partner = '';
  const note = (tabId, text) => log()?.push(tabId, { text, system: true });
  const show = () => { log()?.setShown?.('whisper', true); };
  const send = (to, text, from) => {
    const s = link();
    if (!s || s.status !== 'open') { note(from, 'Whispers only work while you are online.'); return false; }
    if (!s.sendChat(text, { ch: 'whisper', to })) return false;
    partner = to;
    show();
    return true;
  };

  return {
    onSend(tabId, text) {
      const w = parseWhisper(text);
      if (w && 'error' in w) { note(tabId, w.error); return false; }
      if (w && 'reply' in w) return partner ? send(partner, w.reply, tabId) : (note(tabId, 'Nobody has whispered to you yet. Use /w <name> <text>.'), false);
      if (w) return send(w.to, w.text, tabId);
      if (tabId === 'whisper' && !String(text ?? '').trim().startsWith('/')) {
        return partner ? send(partner, text, tabId) : (note(tabId, 'Start with /w <name> <text>.'), false);
      }
      return undefined;
    },
    heard(line) {
      show();
      if (line.miss) { note('whisper', line.miss === 'many' ? `More than one player online is called "${line.to}". Type more of the name.` : `Nobody online is called "${line.to}".`); return true; }
      if (line.mine) { if (line.to) partner = line.to; log()?.push('whisper', { ...line, name: `To ${line.to ?? '?'}` }); return true; }
      partner = line.name || partner;
      log()?.push('whisper', line);
      return true;
    },
  };
}
