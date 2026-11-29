// @ts-check
export const MARK_PX = 4;

/**
 * @typedef {object} SupportAsk
 * @property {string} id
 * @property {string} name
 * @property {string} label
 * @property {string} url
 * @property {readonly string[]} art
 */

export const MARK_BODY_ROWS = 5;

const PATREON_ART = Object.freeze([
  '+..###.',
  '+.#####',
  '+.#####',
  '+.#####',
  '+..###.',
]);

const KOFI_ART = Object.freeze([
  '.+.+..',
  '+.+...',
  '......',
  '####..',
  '######',
  '####.#',
  '######',
  '####..',
]);

/** @type {readonly SupportAsk[]} */
export const SUPPORT_ASKS = Object.freeze([]);

/**
 * @param {SupportAsk} ask
 * @param {number} [px]
 */
export function markCss(ask, px = MARK_PX) {
  const rows = ask.art.length;
  const cols = Math.max(...ask.art.map((r) => r.length));
  const colour = (ch) => (ch === '#' ? 'var(--mk-hi)' : 'var(--mk-lo)');
  let ground = 'transparent';
  const shadows = [];
  ask.art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    if (x === 0 && y === 0) { ground = colour(ch); return; }
    shadows.push(`${x * px}px ${y * px}px 0 ${colour(ch)}`);
  }));
  return `.supmark-${ask.id} { width: ${cols * px}px; height: ${rows * px}px; }\n`
    + `.supmark-${ask.id}::before { background: ${ground}; box-shadow: ${shadows.join(', ')}; }`;
}

export const SUPPORT_MARKS_CSS = `/* SUPPORT1: the asks' marks (ui/supportAsks.js) - the site's corner and the door's icons */
.supmark { --mk-hi: var(--brass); --mk-lo: #7d7460; position: relative; display: block; flex: none; }
.supmark::before { content: ''; position: absolute; left: 0; top: 0; width: ${MARK_PX}px; height: ${MARK_PX}px; }
a:hover > .supmark, a:focus-visible > .supmark { --mk-hi: rgb(243,239,44); }
${SUPPORT_ASKS.map((a) => markCss(a)).join('\n')}
`;
