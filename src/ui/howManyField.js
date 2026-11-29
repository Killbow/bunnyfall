// @ts-check
import { HOW_MANY_ITEMS, SPLIT_INPUT_MAX } from '../items/itemTransfer.js';
import { t } from './textManager.js';

/** @param {{max:number, text:string, onInput:(text:string) => void}} opts */
export function howManyField({ max, text, onInput }) {
  const doc = globalThis.document;
  const wrap = doc.createElement('label');
  wrap.className = 'qtyfield';
  const lead = doc.createElement('span');
  lead.textContent = t('qty.howMany', 'How many');
  const input = doc.createElement('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.maxLength = SPLIT_INPUT_MAX;
  input.value = text;
  input.setAttribute('aria-label', HOW_MANY_ITEMS(max));
  input.oninput = () => onInput(input.value);
  const of = doc.createElement('span');
  of.className = 'meta';
  of.textContent = `of ${max}`;
  wrap.append(lead, input, of);
  return wrap;
}
