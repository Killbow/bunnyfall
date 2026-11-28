// 054c is Sony's USB vendor id, which Chrome puts in the id of every DualShock and DualSense.
export const PS_ID_RE = /playstation|dualshock|dualsense|sony|054c/i;

export const PAD_FAMILIES = Object.freeze(['xbox', 'ps']);

export function padFamilyOf(id) {
  return PS_ID_RE.test(String(id ?? '')) ? 'ps' : 'xbox';
}

let _family = null;
export const padFamily = () => _family;
export function setPadFamily(f) { _family = f === 'ps' || f === 'xbox' ? f : null; }

const W = 11;

const ring = (mark) => [
  '...#####...',
  '.##.....##.',
  '.#.......#.',
  ...mark.map((r) => `#..${r}..#`),
  '.#.......#.',
  '.##.....##.',
  '...#####...',
];

const pill = (rows) => [
  '...........',
  '...........',
  '.#########.',
  ...rows.map((r) => `#.${r}.#`),
  '.#########.',
  '...........',
  '...........',
];

const word = (a, b) => a.map((r, i) => `${r}.${b[i]}`);

const L3 = ['o..', 'o..', 'o..', 'o..', 'ooo'];
const R3 = ['oo.', 'o.o', 'oo.', 'o.o', 'o.o'];
const B3 = ['oo.', 'o.o', 'oo.', 'o.o', 'oo.'];
const ONE3 = ['.o.', 'oo.', '.o.', '.o.', 'ooo'];
const T3 = ['ooo', '.o.', '.o.', '.o.', '.o.'];
const TWO3 = ['oo.', '..o', '.o.', 'o..', 'ooo'];

const dpad = (dir) => {
  const u = dir === 'up' ? 'o' : '.', d = dir === 'down' ? 'o' : '.';
  const l = dir === 'left' ? 'ooo' : '...', r = dir === 'right' ? 'ooo' : '...';
  return [
    '....###....',
    `....#${u}#....`,
    `....#${u}#....`,
    `#####${u}#####`,
    `#${l}...${r}#`,
    `#${l}...${r}#`,
    `#${l}...${r}#`,
    `#####${d}#####`,
    `....#${d}#....`,
    `....#${d}#....`,
    '....###....',
  ];
};

const A5 = ['.ooo.', 'o...o', 'ooooo', 'o...o', 'o...o'];
const B5 = ['oooo.', 'o...o', 'oooo.', 'o...o', 'oooo.'];
const X5 = ['o...o', '.o.o.', '..o..', '.o.o.', 'o...o'];
const Y5 = ['o...o', '.o.o.', '..o..', '..o..', '..o..'];

const CROSS5 = ['o...o', '.o.o.', '..o..', '.o.o.', 'o...o'];
const CIRCLE5 = ['.ooo.', 'o...o', 'o...o', 'o...o', '.ooo.'];
const SQUARE5 = ['ooooo', 'o...o', 'o...o', 'o...o', 'ooooo'];
const TRIANGLE5 = ['..o..', '.o.o.', '.o.o.', 'o...o', 'ooooo'];

const VIEW7 = ['.ooo...', '.o.o...', '.ooooo.', '...o.o.', '...ooo.'];
const BARS7 = ['ooooooo', '.......', 'ooooooo', '.......', 'ooooooo'];
const SHARE7 = ['...o...', '..ooo..', 'o..o..o', 'o.....o', 'ooooooo'];

const stick = (side) => {
  const l = side === 'left' ? '##' : '.#';
  const r = side === 'left' ? '#.' : '##';
  return [
    '...#####...',
    '.##.....##.',
    '.#.......#.',
    `${l}.......${r}`,
    `${l}..ooo..${r}`,
    `${l}..ooo..${r}`,
    `${l}..ooo..${r}`,
    `${l}.......${r}`,
    '.#.......#.',
    '.##.....##.',
    '...#####...',
  ];
};

export const PAD_GLYPHS = Object.freeze({
  xbox: Object.freeze({
    JoystickButton0: ring(A5),
    JoystickButton1: ring(B5),
    JoystickButton2: ring(X5),
    JoystickButton3: ring(Y5),
    JoystickButton4: pill(word(L3, B3)),
    JoystickButton5: pill(word(R3, B3)),
    JoystickButton6: pill(VIEW7),
    JoystickButton7: pill(BARS7),
    JoystickButton8: stick('left'),
    JoystickButton9: stick('right'),
    JoystickAxis7Button0: dpad('up'),
    JoystickAxis7Button1: dpad('down'),
    JoystickAxis6Button1: dpad('left'),
    JoystickAxis6Button0: dpad('right'),
    JoystickAxis9Button0: pill(word(L3, T3)),
    JoystickAxis10Button0: pill(word(R3, T3)),
  }),
  ps: Object.freeze({
    JoystickButton0: ring(CROSS5),
    JoystickButton1: ring(CIRCLE5),
    JoystickButton2: ring(SQUARE5),
    JoystickButton3: ring(TRIANGLE5),
    JoystickButton4: pill(word(L3, ONE3)),
    JoystickButton5: pill(word(R3, ONE3)),
    JoystickButton6: pill(SHARE7),
    JoystickButton7: pill(BARS7),
    JoystickButton8: stick('left'),
    JoystickButton9: stick('right'),
    JoystickAxis7Button0: dpad('up'),
    JoystickAxis7Button1: dpad('down'),
    JoystickAxis6Button1: dpad('left'),
    JoystickAxis6Button0: dpad('right'),
    JoystickAxis9Button0: pill(word(L3, TWO3)),
    JoystickAxis10Button0: pill(word(R3, TWO3)),
  }),
});

export const GLYPH_AXIS_KEYS = Object.freeze(['JoystickAxis7Button0', 'JoystickAxis7Button1', 'JoystickAxis6Button1', 'JoystickAxis6Button0', 'JoystickAxis9Button0', 'JoystickAxis10Button0']);

export function unityButtonGlyph(family, code) {
  if (typeof code !== 'string' || !(/^JoystickButton[0-9]$/.test(code) || GLYPH_AXIS_KEYS.includes(code))) return null;
  return PAD_GLYPHS[family === 'ps' ? 'ps' : 'xbox'][code] ?? null;
}

export const GLYPH_SIZE = W;

const _svgs = new Map();

export function glyphSvg(family, code, { size = 12, color = '#d8cfae', accent = null } = {}) {
  const rows = unityButtonGlyph(family, code);
  if (!rows) return null;
  const ink = accent ?? color;
  const key = `${family === 'ps' ? 'ps' : 'xbox'}|${code}|${size}|${color}|${ink}`;
  const had = _svgs.get(key);
  if (had !== undefined) return had;
  let rects = '';
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') { x++; continue; }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run++;
      rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${ch === 'o' ? ink : color}"/>`;
      x += run;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges">${rects}</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  _svgs.set(key, url);
  return url;
}

export function _clearGlyphCache() { _svgs.clear(); }
