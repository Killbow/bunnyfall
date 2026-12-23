// @ts-check
// BUNNYFALL: the Duty Finder's own pictures (ui/dutyFinderWindow.js): a banner scene for each duty, a small crest, the
// Hunters' Lodge emblem and a party seat. Every shape is painted by class from theme tokens (ui/duty/dutyCss.js), so
// the pictures follow the theme. The markup is fixed text, parsed as SVG; no player text goes into it.

const SVG_NS = 'http://www.w3.org/2000/svg';
let _uid = 0;

/** @param {string} markup @param {Document} doc */
function parse(markup, doc) {
  const root = new (doc.defaultView?.DOMParser ?? globalThis.DOMParser)().parseFromString(markup, 'image/svg+xml').documentElement;
  return /** @type {SVGSVGElement} */ (/** @type {unknown} */ (doc.importNode(root, true)));
}

/** The sky, the low glow and the gradients every banner shares. @param {string} id @param {[number, number, number]} glow */
const sky = (id, [gx, gy, gr]) => `<defs>
<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="dfa-s1"/><stop offset="1" class="dfa-s2"/></linearGradient>
<radialGradient id="${id}g"><stop offset="0" class="dfa-g1"/><stop offset="1" class="dfa-g0"/></radialGradient>
<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="dfa-f0"/><stop offset="1" class="dfa-f1"/></linearGradient>
</defs>
<rect width="640" height="240" fill="url(#${id}s)"/>
<circle cx="${gx}" cy="${gy}" r="${gr}" fill="url(#${id}g)"/>`;

/** A row of spikes or merlons along a line. @param {number} x0 @param {number} x1 @param {number} y @param {number} step @param {number} h */
const teeth = (x0, x1, y, step, h) => {
  let d = '';
  for (let x = x0; x < x1; x += step) d += `M${x} ${y} l${step / 2} ${-h} l${step / 2} ${h}Z`;
  return d;
};
const merlons = (x0, x1, y, w) => {
  let d = '';
  for (let x = x0; x + w <= x1; x += w * 2) d += `M${x} ${y} v${-w} h${w} v${w}Z`;
  return d;
};
/** Embers drifting up, at fixed places so every frame of every client draws the same scene. */
const stars = () => [[40, 28], [96, 54], [150, 20], [214, 40], [268, 18], [330, 46], [380, 24], [430, 52], [590, 30], [612, 70], [560, 108], [24, 86]]
  .map(([x, y], i) => `<circle class="dfa-star" cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.6}" style="animation-delay:-${(i * 0.7) % 2.6}s"/>`).join('');
const embers = () => [[120, 200, 0], [176, 170, 1.2], [232, 214, 2.1], [300, 190, 0.6], [356, 206, 1.7], [410, 176, 2.6], [470, 210, 0.9], [528, 186, 1.9], [584, 204, 2.9], [262, 160, 3.3], [448, 150, 3.8]]
  .map(([x, y, d]) => `<circle class="dfa-ember" cx="${x}" cy="${y}" r="${1.6 + (x % 3) * 0.5}" style="animation-delay:-${d}s"/>`).join('');

const SCENES = {
  barrow: (/** @type {string} */ id) => `${sky(id, [500, 62, 120])}
${stars()}<circle cx="500" cy="62" r="24" class="dfa-moon"/>
<path class="dfa-far" d="M0 150 L60 128 L130 140 L210 112 L290 136 L360 120 L440 138 L520 116 L640 134 V240 H0Z"/>
<path class="dfa-mid" d="M120 178 Q320 54 520 178 Z"/>
<path class="dfa-near" d="M286 178 V136 Q320 100 354 136 V178 Z"/>
<path class="dfa-door" d="M298 178 V140 Q320 116 342 140 V178 Z"/>
<path class="dfa-near" d="M196 180 l6 -36 l13 2 l-3 34Z M228 180 l3 -24 l10 1 l0 23Z M420 180 l4 -32 l12 0 l3 32Z M458 180 l2 -22 l9 1 l1 21Z"/>
<rect y="178" width="640" height="62" fill="url(#${id}f)"/>
<path class="dfa-ripple" d="M232 192 h80 M330 199 h96 M168 208 h70 M372 216 h124 M96 226 h90 M300 232 h60"/>
<path class="dfa-moonref" d="M478 188 h44 M486 198 h28 M492 208 h16"/>
<rect y="164" width="640" height="22" class="dfa-mist"/>
<path class="dfa-near" d="M0 240 V204 Q30 198 58 208 Q80 190 112 212 L132 240Z M548 240 Q580 200 610 206 Q628 198 640 202 V240Z"/>`,

  orcstone: (/** @type {string} */ id) => `${sky(id, [150, 176, 190])}${stars()}
<path class="dfa-far" d="M0 142 L50 98 L90 124 L150 72 L210 122 L262 92 L330 130 L400 80 L470 126 L540 88 L640 122 V240 H0Z"/>
<path class="dfa-mid" d="M0 204 Q200 150 330 152 Q470 154 640 198 V240 H0Z"/>
<path class="dfa-near" d="M262 160 V122 H398 V160Z ${merlons(262, 398, 122, 8)}"/>
<path class="dfa-near" d="M244 160 V102 h-6 l22 -22 l22 22 h-6 V160Z M378 160 V94 h-6 l24 -26 l24 26 h-6 V160Z"/>
<path class="dfa-door" d="M318 160 V140 Q330 128 342 140 V160Z M256 116 h8 v10 h-8Z M392 108 h8 v10 h-8Z"/>
<path class="dfa-banner" d="M260 80 V58 l22 7 l-22 7Z M396 68 V46 l22 7 l-22 7Z"/>
<path class="dfa-pole" d="M260 82 V56 M396 70 V44"/>
<path class="dfa-near" d="M0 240 V214 ${teeth(0, 230, 214, 14, 22)} L230 214 V240Z M430 240 V212 ${teeth(430, 640, 212, 14, 22)} L640 212 V240Z"/>
<circle cx="330" cy="214" r="40" fill="url(#${id}g)"/>
<path class="dfa-flame" d="M330 222 q-10 -12 0 -30 q10 18 0 30Z"/>
<path class="dfa-near" d="M300 240 Q330 224 360 240Z"/>`,

  ember: (/** @type {string} */ id) => `${sky(id, [320, 270, 260])}
<path class="dfa-far" d="M0 160 L80 132 L150 150 L230 124 L320 144 L410 120 L500 146 L570 128 L640 140 V240 H0Z"/>
<path class="dfa-near" d="M168 104 L320 54 L472 104Z M182 116 h276 v-10 h-276Z"/>
<path class="dfa-near" d="M200 116 h16 v68 h-16Z M244 116 h16 v68 h-16Z M380 116 h16 v68 h-16Z M424 116 h16 v68 h-16Z"/>
<path class="dfa-door" d="M272 116 h96 v68 h-96Z"/>
<path class="dfa-near" d="M300 184 v-18 h40 v18Z M300 166 q-16 -18 -6 -38 q2 16 14 24Z M340 166 q16 -18 6 -38 q-2 16 -14 24Z"/>
<path class="dfa-flame" d="M320 164 q-14 -18 0 -44 q14 26 0 44Z"/>
<path class="dfa-near" d="M150 200 h340 v-8 h-22 v-8 h-296 v8 h-22Z"/>
<rect y="200" width="640" height="40" class="dfa-ground"/>
<path class="dfa-crack" d="M40 214 l40 6 l30 -4 l44 10 M200 228 l50 -8 l36 6 M360 222 l48 8 l40 -10 l50 6 M520 232 l46 -8 l60 4"/>
${embers()}`,

  breach: (/** @type {string} */ id) => `${sky(id, [446, 150, 170])}${stars()}
<path class="dfa-far" d="M0 128 L70 82 L120 110 L190 58 L250 104 L300 76 L370 112 L440 64 L500 100 L560 70 L640 106 V240 H0Z"/>
<path class="dfa-wall" d="M0 200 V100 ${merlons(0, 340, 100, 10)} L340 100 L360 112 L376 102 L394 124 L410 112 L430 132 L448 110 L466 126 L482 108 L500 118 L520 100 ${merlons(520, 640, 100, 10)} L640 100 V200Z"/>
<path class="dfa-course" d="M0 122 H380 M502 122 H640 M0 144 H396 M494 144 H640 M0 166 H402 M490 166 H640 M0 188 H640 M40 100 V122 M110 122 V144 M180 144 V166 M70 166 V188 M220 100 V122 M150 166 V188 M290 122 V144 M330 166 V188 M260 144 V166 M560 100 V122 M600 144 V166 M530 166 V188"/>
<path class="dfa-gap" d="M398 200 L392 170 L382 156 L394 140 L404 124 L422 132 L436 116 L452 128 L468 122 L474 144 L488 156 L478 176 L482 200Z"/>
<ellipse cx="438" cy="172" rx="44" ry="40" fill="url(#${id}g)"/>
<path class="dfa-pale" d="M428 200 L431 180 Q438 164 445 180 L448 200Z"/>
<path class="dfa-crack" d="M394 140 l-26 -10 l-22 8 M382 156 l-36 12 l-24 -4 M404 124 l-10 -18 M468 122 l16 -16 l20 2 M488 156 l32 -6 l18 8 M478 176 l34 8"/>
<rect y="198" width="640" height="42" fill="url(#${id}f)"/>
<rect y="178" width="640" height="26" class="dfa-mist"/>
<path class="dfa-near" d="M356 240 l10 -26 l26 -4 l8 12 l20 -10 l14 14 l22 -6 l22 8 l18 -14 l26 10 l12 16Z M300 240 l6 -14 l18 2 l4 12Z M560 240 l8 -18 l20 4 l6 14Z M0 240 V218 l40 -6 l30 10 l26 -4 l20 22Z M600 240 l14 -16 l26 -2 V240Z"/>`,
};

/** A duty's banner scene, or an empty frame for a key with no scene. @param {string} key @param {Document} [doc] */
export function dutyBanner(key, doc = globalThis.document) {
  const id = `dfa${++_uid}`;
  const scene = SCENES[/** @type {keyof typeof SCENES} */ (key)];
  return parse(`<svg xmlns="${SVG_NS}" class="dfa-banner-art" viewBox="0 0 640 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${scene ? scene(id) : ''}</svg>`, doc);
}

const CRESTS = {
  barrow: '<path class="dfc-line" d="M6 29 V14 Q16 2 26 14 V29"/><circle class="dfc-fill" cx="16" cy="17" r="5.5"/><path class="dfc-fill" d="M12.5 21 h7 v4 h-7Z"/><circle class="dfc-hole" cx="14" cy="17" r="1.4"/><circle class="dfc-hole" cx="18" cy="17" r="1.4"/>',
  orcstone: '<path class="dfc-fill" d="M7 19 Q7 6 16 6 Q25 6 25 19 V24 H7Z"/><path class="dfc-hole" d="M10 15 h12 v2.4 h-12Z"/><path class="dfc-line" d="M11 24 q-2 4 1 6 M21 24 q2 4 -1 6 M16 6 V2"/>',
  ember: '<path class="dfc-fill" d="M16 3 Q24 12 21 19 Q26 17 24 24 Q22 30 16 30 Q10 30 8 24 Q6 17 11 19 Q8 12 16 3Z"/><path class="dfc-hole" d="M16 15 Q20 21 18 25 Q16 28 14 25 Q12 21 16 15Z"/>',
  breach: '<path class="dfc-fill" d="M3 29 V11 h4 V7 h4 v4 h2 l3 3 l3 -3 h2 V7 h4 v4 h4 V29Z"/><path class="dfc-hole" d="M12 29 L11 23 L13 18 L16 15 L19 18 L21 23 L20 29Z"/><path class="dfc-line" d="M11 20 l-5 -2 M21 21 l5 -1 M16 15 V12"/>',
};

/** A duty's small crest. @param {string} key @param {Document} [doc] */
export function dutyCrest(key, doc = globalThis.document) {
  return parse(`<svg xmlns="${SVG_NS}" class="dfc" viewBox="0 0 32 32" aria-hidden="true">${CRESTS[/** @type {keyof typeof CRESTS} */ (key)] ?? ''}</svg>`, doc);
}

/** The Hunters' Lodge emblem: a shield, two crossed arrows and antlers. @param {Document} [doc] */
export function lodgeEmblem(doc = globalThis.document) {
  return parse(`<svg xmlns="${SVG_NS}" class="dfe" viewBox="0 0 48 52" aria-hidden="true">
<path class="dfe-shield" d="M24 8 L42 14 V27 Q42 41 24 49 Q6 41 6 27 V14Z"/>
<path class="dfe-line" d="M13 40 L35 18 M35 40 L13 18 M31 18 h4 v4 M17 18 h-4 v4"/>
<path class="dfe-line" d="M17 9 Q14 4 10 3 M14 6 L11 8 M31 9 Q34 4 38 3 M34 6 L37 8"/>
<circle class="dfe-dot" cx="24" cy="29" r="3"/></svg>`, doc);
}

/** A party seat: a figure, taken or open. @param {boolean} taken @param {Document} [doc] */
export function seatFigure(taken, doc = globalThis.document) {
  return parse(`<svg xmlns="${SVG_NS}" class="dfs-fig" data-taken="${taken ? 1 : 0}" viewBox="0 0 32 32" aria-hidden="true">
<circle cx="16" cy="11" r="6"/><path d="M5 30 Q5 19 16 19 Q27 19 27 30Z"/></svg>`, doc);
}
