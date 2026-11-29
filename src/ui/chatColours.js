export const CHAT_GROUNDS = Object.freeze({ light: '#343638', dark: '#c9a864' });

export const CHANNEL_COLOURS = Object.freeze({
  world: Object.freeze({ light: '#f6f2ea', dark: '#24160a' }),
  region: Object.freeze({ light: '#8fe28f', dark: '#194815' }),
  lang: Object.freeze({ light: '#ffaad4', dark: '#76134e' }),
  party: Object.freeze({ light: '#6fe6d4', dark: '#0a4641' }),
  guild: Object.freeze({ light: '#d2b6ff', dark: '#4e1f8f' }),
  local: Object.freeze({ light: '#c4beb2', dark: '#443e39' }),
  trade: Object.freeze({ light: '#f0dc5a', dark: '#3f3300' }),
  lfg: Object.freeze({ light: '#98c4ff', dark: '#173478' }),
});

export const RP_COLOURS = Object.freeze({ light: '#a8e66e', dark: '#1d420a' });

export const NAME_COLOURS = Object.freeze({
  other: Object.freeze({ light: '#f4b86c', dark: '#7a170c' }),
  mine: Object.freeze({ light: '#e8cf86', dark: '#563500' }),
  party: Object.freeze({ light: '#73ff73', dark: '#0c491d' }),
  friend: Object.freeze({ light: '#8fd0ff', dark: '#153d7c' }),
});

export const PING_COLOURS = Object.freeze({
  mention: Object.freeze({ light: '#ffd35a', dark: '#4a2600' }),
  wash: Object.freeze({ light: 'rgba(255, 200, 70, 0.16)', dark: 'rgba(214, 150, 20, 0.22)' }),
  bar: Object.freeze({ light: '#ffc845', dark: '#a8620a' }),
});

export const COLOURED_LINE = ':not(.system):not(.red):not(.dm):not(.ooc):not(.me):not(.roll):not(.rp)';

export function channelRules(scope, tone, imp = false) {
  const bang = imp ? ' !important' : '';
  return Object.entries(CHANNEL_COLOURS).map(([ch, c]) =>
    `${scope} .dfchat-line[data-ch="${ch}"]${COLOURED_LINE} .dfchat-text { color: ${c[tone]}${bang}; }`).join('\n');
}
export function pipRules(scope, tone, imp = false) {
  const bang = imp ? ' !important' : '';
  return Object.entries(CHANNEL_COLOURS).map(([ch, c]) =>
    `${scope} :is(.dfchat-tab, .dfchat-chan)[data-tab="${ch}"]::before { background: ${c[tone]}${bang}; }`).join('\n');
}

export const PING_GROUNDS = Object.freeze({ light: '#544d3a', dark: '#cca452' });
export function luminance(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
