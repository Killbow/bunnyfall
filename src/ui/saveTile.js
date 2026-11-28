// @ts-check
import { t, localizedText } from './textManager.js';

export const CLOUD_STATES = Object.freeze(['off', 'none', 'saved', 'busy', 'bad', 'wait', 'only', 'newer']);

/**
 * @param {{gameTime?: number, realTime?: number}|null|undefined} card
 * @param {{gameTime?: number, realTime?: number}|null|undefined} local
 */
export function newerBackup(card, local) {
  const g = card?.gameTime, lg = local?.gameTime;
  if (!Number.isFinite(g) || !Number.isFinite(lg) || g === lg) return false;
  // Later by either clock: realTime comes from two devices and can be skewed, the game minute cannot.
  return (card?.realTime ?? 0) > (local?.realTime ?? 0) || g > lg;
}

/**
 * @param {object} [q]
 * @param {boolean} [q.signedIn]
 * @param {string|null} [q.characterId]
 * @param {{bytes?: number, updatedAt?: number, gameTime?: number, realTime?: number}|null} [q.card]
 * @param {boolean} [q.busy]
 * @param {string|null} [q.error]
 * @param {number} [q.nowS]
 * @param {boolean} [q.local]
 * @param {{gameTime?: number, realTime?: number}|null} [q.localTime]
 * @returns {{state: string, when: string|null, error: string|null}}
 */
export function cloudStateOf({ signedIn = false, characterId = null, card = null, busy = false, error = null, nowS = 0, local = true, localTime = null } = {}) {
  if (!signedIn) return { state: 'off', when: null, error: null };
  if (local === false) {
    if (busy) return { state: 'busy', when: null, error: null };
    if (error) return { state: 'bad', when: null, error };
    return { state: 'only', when: agoText(card?.updatedAt, nowS), error: null };
  }
  if (!characterId) return { state: 'wait', when: null, error: 'no-character' };
  if (busy) return { state: 'busy', when: null, error: null };
  if (error) return { state: 'bad', when: null, error };
  // Bytes stay 0 until the data lands, so a card alone is an interrupted upload, not a backup.
  if (card && (card.bytes ?? 0) > 0) {
    if (newerBackup(card, localTime)) return { state: 'newer', when: agoText(card.updatedAt, nowS), error: null };
    return { state: 'saved', when: agoText(card.updatedAt, nowS), error: null };
  }
  return { state: 'none', when: null, error: null };
}

export function agoText(thenS, nowS) {
  if (!Number.isFinite(thenS) || !Number.isFinite(nowS)) return '';
  const d = Math.max(0, Math.floor(nowS - thenS));
  if (d < 90) return t('menu.save.agoNow', 'just now');
  // Floor, not round: past 90 seconds rounding never yields 1, so the singular would be unreachable.
  const m = Math.floor(d / 60);
  if (m < 60) return t('menu.save.agoMinutes', '{n, plural, one {# minute ago} other {# minutes ago}}', { n: m });
  const h = Math.floor(d / 3600);
  if (h < 24) return t('menu.save.agoHours', '{n, plural, one {# hour ago} other {# hours ago}}', { n: h });
  const days = Math.floor(d / 86400);
  return t('menu.save.agoDays', '{n, plural, one {# day ago} other {# days ago}}', { n: days });
}

export const tileLine = (save) => [
  save?.race ?? null,
  save?.career ?? null,
  save?.level ? t('menu.save.level', 'level {level}', { level: save.level }) : null,
].filter(Boolean).join(' · ');

export const tileWhen = (save) => [save?.when ?? null, save?.hour ?? null].filter(Boolean).join(' · ');

/**
 * @param {any} card
 * @param {(m: number) => any} dateFrom
 * @param {(d: any) => string} dateText
 */
export function saveFromCard(card, dateFrom, dateText) {
  const m = card?.gameTime;
  const date = Number.isFinite(m) && dateFrom ? dateFrom(m) : null;
  return {
    characterId: card?.characterId ?? null,
    saveName: card?.saveName ?? '',
    name: card?.characterName || t('menu.save.unnamed', 'Unnamed'),
    when: date && dateText ? dateText(date) : null,
    hour: date ? `${String(date.hour).padStart(2, '0')}:${String(date.minute).padStart(2, '0')}` : null,
  };
}

export const initialOf = (save) => (String(save?.name ?? '').trim()[0] ?? '?').toUpperCase();

/**
 * @param {Document} doc
 * @param {{name?: string, race?: string, career?: string, level?: number, health?: number, maxHealth?: number, gold?: number|null, when?: string|null, hour?: string|null, saveName?: string, house?: string|null}} save
 * @param {object} [opts]
 * @param {Array<{label: string, primary?: boolean, disabled?: boolean, onClick?: Function|null}>} [opts.actions]
 * @param {{state?: string, when?: string|null, why?: string|null, actions?: Array<any>}|null} [opts.cloud]
 * @param {HTMLCanvasElement|Promise<HTMLCanvasElement|null>|null} [opts.face]
 * @param {boolean} [opts.current]
 */
export function saveTile(doc, save, { actions = [], cloud = null, face = null, current = false } = {}) {
  const el = (t, cls, txt) => {
    const n = doc.createElement(t);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };

  const root = el('div', `svtile${current ? ' sv-current' : ''}`);

  const well = el('div', 'svface');
  const fallback = el('span', 'svinitial', initialOf(save));
  well.append(fallback);
  const waited = /** @type {Promise<HTMLCanvasElement|null>|null} */ (
    face && typeof (/** @type {any} */ (face).then) === 'function' ? face : null);
  if (waited) {
    // Not awaited: the tile shows at once with the initial and the art swaps in later.
    waited.then((art) => { if (art) { fallback.remove(); well.append(art); } }).catch(() => {});
  } else if (face) {
    fallback.remove();
    well.append(/** @type {HTMLCanvasElement} */ (face));
  }
  root.append(well);

  const who = el('div', 'svwho');
  const top = el('div', 'svtop');
  top.append(el('h3', null, save?.name || t('menu.save.unnamed', 'Unnamed')));
  if (save?.saveName) top.append(el('span', 'svslot', save.saveName));
  who.append(top);
  if (save?.house) who.append(el('p', 'svhouse', save.house));
  const line = tileLine(save);
  if (line) who.append(el('p', 'svsub', line));
  const when = tileWhen(save);
  if (when) who.append(el('p', 'svwhen', when));

  const dl = el('dl', 'stats');
  const row = (k, v) => { if (v != null) dl.append(el('dt', null, k), el('dd', null, String(v))); };
  row(localizedText('health', 'Health'), save?.maxHealth ? `${save.health} / ${save.maxHealth}` : save?.health);
  row(t('menu.save.gold', 'Gold'), Number.isFinite(save?.gold) ? save.gold.toLocaleString() : null);
  if (dl.childNodes.length) who.append(dl);
  root.append(who);

  const foot = el('div', 'svfoot');

  if (cloud && cloud.state && cloud.state !== 'off') {
    const state = CLOUD_STATES.includes(cloud.state) ? cloud.state : 'none';
    const bar = el('div', `svcloud is-${state}`);
    const said = {
      none: t('menu.cloud.none', 'Not backed up'),
      saved: cloud.when ? t('menu.cloud.savedWhen', 'Backed up · {when}', { when: cloud.when }) : t('menu.cloud.saved', 'Backed up'),
      busy: t('menu.cloud.busy', 'Backing up…'),
      bad: cloud.why || t('menu.cloud.bad', 'Could not back up'),
      wait: cloud.why || t('menu.cloud.wait', 'Not backed up yet'),
      only: cloud.when ? t('menu.cloud.onlyWhen', 'Only in your backup · {when}', { when: cloud.when }) : t('menu.cloud.only', 'Only in your backup'),
      newer: cloud.when ? t('menu.cloud.newerWhen', 'Newer backup · {when}', { when: cloud.when }) : t('menu.cloud.newer', 'Newer backup'),
    }[state];
    bar.append(el('span', 'svsay', said));
    for (const a of cloud.actions ?? []) bar.append(actionButton(el, a));
    foot.append(bar);
  }

  if (actions.length) {
    const row2 = el('div', 'acts');
    for (const a of actions) row2.append(actionButton(el, a));
    foot.append(row2);
  }
  if (foot.childNodes.length) root.append(foot);
  return root;
}

function actionButton(el, a) {
  const b = el('button', `act${a.primary ? ' primary' : ''}`, a.label);
  b.type = 'button';
  if (a.disabled) b.disabled = true;
  if (a.onClick && !a.disabled) b.onclick = a.onClick;
  return b;
}
