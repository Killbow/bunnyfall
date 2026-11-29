// @ts-check
import { t } from './textManager.js';
/** @param {Array<{race?: string|null, chargenDone?: boolean}>} saves */
export function portraitSave(saves) {
  return (saves ?? []).find((s) => s && s.chargenDone !== false && typeof s.race === 'string' && s.race) ?? null;
}

/** @param {{race?: string|null, gender?: string, faceIndex?: number, name?: string, level?: number}|null|undefined} entity */
export function liveCharacter(entity) {
  if (!entity || typeof entity.race !== 'string' || !entity.race) return null;
  return { name: entity.name, level: entity.level, race: entity.race, gender: entity.gender, faceIndex: entity.faceIndex };
}

export function characterLine(save) {
  if (!save) return t('profile.noCharacter', 'No character yet');
  return [save.name || t('profile.unnamed', 'Unnamed'), Number.isFinite(save.level) ? `level ${save.level}` : null].filter(Boolean).join(' \u00b7 ');
}

/**
 * @param {Document} doc
 * @param {{session?: {name?: string}|null, save?: object|null, face?: HTMLCanvasElement|Promise<HTMLCanvasElement|null>|null, onOpen?: () => void}} [opts]
 */
export function profileBadge(doc, { session = null, save = null, face = null, onOpen = () => {} } = {}) {
  const el = (t, cls, txt) => {
    const n = doc.createElement(t);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const b = el('button', 'px-profile');
  b.type = 'button';
  b.setAttribute('aria-label', session
    ? `Profile: ${session.name ?? t('profile.signedIn', 'signed in')}${save ? `, playing ${characterLine(save)}` : ''}`
    : t('profile.signInAria', 'Sign in or create an account'));

  const frame = el('span', 'px-portrait');
  frame.setAttribute('aria-hidden', 'true');
  const stand = el('span', 'px-silhouette');
  frame.append(stand);
  const show = (art) => {
    if (!art) return;
    stand.remove();
    frame.append(art);
    frame.className = 'px-portrait has-face';
  };
  if (face && typeof (/** @type {any} */ (face).then) === 'function') {
    /** @type {Promise<HTMLCanvasElement|null>} */ (face).then(show).catch(() => {});
  } else show(face);
  frame.append(el('span', `px-profilegem${session ? ' on' : ''}`, session ? '\u25c6' : '\u25c7'));
  b.append(frame);

  const words = el('span', 'px-profiletext');
  words.append(el('span', 'px-profilename', session?.name ?? t('profile.signIn', 'Sign in')));
  words.append(el('span', 'px-profilesub', characterLine(save)));
  b.append(words);

  b.onclick = () => onOpen();
  return b;
}
