// @ts-check
// The name question a character without a first and last name is asked once, in the world. A kit window, so it wears
// the theme the player picked; it cannot be dismissed without a first name.
import { playerEntity } from '../characters/playerEntity.js';
import { needsNames, setNames, splitName, nameFits, nameRoomLeft, NAME_PART_MAX, NAME_FULL_MAX } from '../characters/names.js';
import { h, openWindow, uiButton, uiField, uiInput, uiNote } from './kit/kit.js';
import { t } from './textManager.js';
import { cinemaOn } from '../scenes/cinema.js';

const CHECK_MS = 2000;
const ID = 'bf-name-picker';

let open = false;

const menuUp = () => {
  const shell = globalThis.document?.querySelector?.('.shell');
  return !!shell && /** @type {HTMLElement} */ (shell).offsetParent !== null;
};

export function showNamePicker(entity = playerEntity, done = () => {}) {
  const doc = globalThis.document;
  if (!doc || open) return;
  open = true;
  try { doc.exitPointerLock?.(); } catch { }
  const parts = splitName(entity.name);
  const firstIn = uiInput({ doc, value: entity.firstName ?? parts.first, maxLength: NAME_PART_MAX });
  const lastIn = uiInput({ doc, value: entity.lastName ?? parts.last, maxLength: NAME_PART_MAX });
  /** @type {any} */ let win = null;
  let named = false;
  const send = () => {
    if (!firstIn.value.trim() || !setNames(entity, firstIn.value, lastIn.value)) return;
    named = true;
    win?.close('named');
  };
  const button = uiButton({ doc, label: t('names.pick.done', 'Done'), kind: 'primary', onPress: send });
  const room = uiNote('', null, doc);
  const sync = () => {
    const left = nameRoomLeft(firstIn.value, lastIn.value);
    button.disabled = !firstIn.value.trim() || !nameFits(firstIn.value, lastIn.value);
    room.textContent = left < 0
      ? t('names.pick.tooLong', 'Too long by {n, plural, one {# letter} other {# letters}}. A full name can be {max} letters long, counting the space.', { n: -left, max: NAME_FULL_MAX })
      : t('names.pick.room', '{n, plural, one {# letter} other {# letters}} left.', { n: left });
  };
  for (const input of [firstIn, lastIn]) {
    input.addEventListener('input', sync);
    input.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  }
  win = openWindow({
    doc, modal: true, rung: 'system', size: 'sm', id: ID, title: t('names.pick.title', 'Your name'),
    body: [
      h('p', { doc }, t('names.pick.body', 'Strangers will address you by a title and your last name. Those who like you will use your first name.')),
      uiField(t('names.pick.first', 'First name'), firstIn, null, doc),
      uiField(t('names.pick.last', 'Last name'), lastIn, null, doc),
      room,
      uiNote(t('names.pick.once', 'You choose this once.'), null, doc),
    ],
    foot: button, focus: firstIn,
    // Escape and the pad's back are refused until the name is given.
    onClose: () => { if (!named) return false; open = false; done(); return true; },
  });
  win.closeBtn?.remove();
  sync();
  firstIn.select();
}

function check() {
  if (open || menuUp() || cinemaOn()) return;
  if (!needsNames(playerEntity) || !(playerEntity.health > 0)) return;
  showNamePicker(playerEntity);
}

if (globalThis.document && typeof setInterval === 'function') setInterval(check, CHECK_MS);
