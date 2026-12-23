// @ts-check
// The Pin toggle beside a skill on the character sheet or a profession on its page (src/characters/skillPins.js).
// With three pinned the others are dimmed and say why; pressing one still answers with a toast.
import { uiButton, toast } from './kit/kit.js';
import { skillPins, PIN_WORDS } from '../characters/skillPins.js';

/**
 * @param {string} key a skillPinKey or profPinKey
 * @param {string} name the skill's shown name
 * @param {(() => void)|null} [onChange] redraws the page after a pin or unpin
 */
export function skillPinToggle(key, name, onChange = null) {
  const on = skillPins.has(key);
  const shut = !on && skillPins.full();
  const label = on ? PIN_WORDS.unpinLabel(name) : shut ? PIN_WORDS.full() : PIN_WORDS.pinLabel(name);
  const btn = uiButton({
    label: on ? '\u25c6' : '\u25c7', kind: 'quiet', title: label, className: 'skpin-toggle',
    onPress: (e) => {
      e?.stopPropagation?.();
      const r = skillPins.toggle(key);
      if (r === 'full') { toast(PIN_WORDS.full()); return; }
      onChange?.();
    },
  });
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (shut) btn.setAttribute('aria-disabled', 'true');
  btn.setAttribute('aria-label', label);
  return btn;
}
