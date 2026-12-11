// @ts-check
// BUNNYFALL: the Calling card on the Company page (src/ui/socialPanel.js guildOverviewNodes). A Company with a
// calling (src/net/callingLaw.js) sees its name, the path it chose and what it does; the House of Spiders also sees
// its web of threads.
import { REGION_NAMES } from '../formats/mapsTables.js';
import { WEB_WEEKS } from '../net/callingLaw.js';
import { t } from '../ui/textManager.js';

/**
 * @param {any} v the Company view (server-account/src/guilds.js viewOf)
 * @param {(tag: string, cls: string|null, text?: string|null) => HTMLElement} el
 * @returns {HTMLElement[]}
 */
export function callingNodes(v, el) {
  const c = v?.calling;
  if (!c) return [];
  const out = [el('div', 'dfsocial-sec', t('social.guild.calling.head', 'Calling: {name}', { name: c.name }))];
  out.push(el('div', 'dfsocial-note', t('social.guild.calling.path', 'The path you chose: {path}.', { path: c.path })));
  out.push(el('div', 'dfsocial-note', c.says));
  if (!c.built) {
    out.push(el('div', 'dfsocial-note', t('social.guild.calling.soon', 'Its workings are still being built.')));
    return out;
  }
  if (Array.isArray(v.web)) out.push(...webNodes(v.web, el));
  return out;
}

/** @param {{ region: number, xp: number }[]} web @param {(tag: string, cls: string|null, text?: string|null) => HTMLElement} el */
function webNodes(web, el) {
  const out = [el('div', 'dfsocial-label', t('social.guild.web.head', 'The web'))];
  if (!web.length) {
    out.push(el('div', 'dfsocial-note', t('social.guild.web.none',
      'No threads yet. Each region where a member earns Renown gets a thread, which lasts while Renown is earned there this week or last week.')));
    return out;
  }
  out.push(el('div', 'dfsocial-note', t('social.guild.web.count',
    '{n, plural, one {# region holds} other {# regions hold}} a thread. A thread lasts while members earn Renown there this week or last week.', { n: web.length, weeks: WEB_WEEKS })));
  const list = el('ul', 'dfguild-web');
  for (const w of web) {
    const li = el('li', 'dfguild-web-thread', t('social.guild.web.thread', '{region}: {xp, number} Renown XP', { region: REGION_NAMES[w.region] ?? t('social.guild.stat.bay', 'Iliac Bay'), xp: w.xp }));
    list.append(li);
  }
  out.push(list);
  return out;
}
