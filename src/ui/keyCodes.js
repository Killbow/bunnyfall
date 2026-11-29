const PAIRS = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => [c, `Key${c}`]),
  ...'0123456789'.split('').map((d) => [`Alpha${d}`, `Digit${d}`]),
  ...'0123456789'.split('').map((d) => [`Keypad${d}`, `Numpad${d}`]),
  ...Array.from({ length: 15 }, (_, i) => [`F${i + 1}`, `F${i + 1}`]),
  ['Space', 'Space'], ['Tab', 'Tab'], ['Return', 'Enter'], ['KeypadEnter', 'NumpadEnter'], ['Escape', 'Escape'],
  ['Backspace', 'Backspace'], ['Delete', 'Delete'], ['Insert', 'Insert'], ['Home', 'Home'], ['End', 'End'],
  ['PageUp', 'PageUp'], ['PageDown', 'PageDown'], ['CapsLock', 'CapsLock'], ['Numlock', 'NumLock'], ['ScrollLock', 'ScrollLock'],
  ['Pause', 'Pause'], ['Print', 'PrintScreen'], ['Menu', 'ContextMenu'],
  ['UpArrow', 'ArrowUp'], ['DownArrow', 'ArrowDown'], ['LeftArrow', 'ArrowLeft'], ['RightArrow', 'ArrowRight'],
  ['LeftShift', 'ShiftLeft'], ['RightShift', 'ShiftRight'], ['LeftControl', 'ControlLeft'], ['RightControl', 'ControlRight'],
  ['LeftAlt', 'AltLeft'], ['RightAlt', 'AltRight'], ['LeftCommand', 'MetaLeft'], ['RightCommand', 'MetaRight'],
  ['BackQuote', 'Backquote'], ['Minus', 'Minus'], ['Equals', 'Equal'], ['LeftBracket', 'BracketLeft'], ['RightBracket', 'BracketRight'],
  ['Backslash', 'Backslash'], ['Semicolon', 'Semicolon'], ['Quote', 'Quote'], ['Comma', 'Comma'], ['Period', 'Period'], ['Slash', 'Slash'],
  ['KeypadDivide', 'NumpadDivide'], ['KeypadMultiply', 'NumpadMultiply'], ['KeypadMinus', 'NumpadSubtract'], ['KeypadPlus', 'NumpadAdd'], ['KeypadPeriod', 'NumpadDecimal'],
  ['Mouse0', 'Mouse0'], ['Mouse1', 'Mouse1'], ['Mouse2', 'Mouse2'], ['Mouse3', 'Mouse3'], ['Mouse4', 'Mouse4'],
  ...Array.from({ length: 20 }, (_, i) => [`JoystickButton${i}`, `JoystickButton${i}`]),
];
const TO_DOM = new Map(PAIRS);
const TO_KEYCODE = new Map(PAIRS.map(([k, c]) => [c, k]));

export const KEYCODE_NONE = 'None';

export function domCodeForKeyCode(name) {
  if (typeof name !== 'string') return null;
  return TO_DOM.get(name.trim()) ?? null;
}

export function keyCodeForDomCode(code) {
  return TO_KEYCODE.get(code) ?? null;
}

export const isBindableKeyCode = (name) => domCodeForKeyCode(name) !== null;
