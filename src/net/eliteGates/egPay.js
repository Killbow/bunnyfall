// @ts-check
// The account service claim and the client spoils roll both read this file, so their rolls agree.
export const EG_PAY_MARKS = 20;
export const EG_PANOPLY_PITY = 10;
export const EG_PANOPLY_VALK_IN = 3;
export const EG_VALK_KEY_ODDS = 1 / 4;
export const EG_SINK_EMBERS = 20;
export const EG_LORD_ARM_IN = 8;

export const egValkRedoubt = (w) => Number.isSafeInteger(w) && w >= 5 && w % 5 === 0;
export const egSpoilsPasses = (w) => (egValkRedoubt(w) ? 2 : 1);
export const egPanoplyIn = (w) => (egValkRedoubt(w) ? EG_PANOPLY_VALK_IN : Math.max(4, 12 - Math.floor(Math.max(1, w | 0) / 2)));
export const egLegendaryShare = (w) => Math.min(0.65, 0.2 + 0.03 * (Math.max(1, w | 0) - 1));

function mix(x) {
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}
export const egPassSeed = (seed, pass) => (pass ? mix(((seed >>> 0) ^ Math.imul(pass, 0x9e3779b9)) >>> 0) : seed >>> 0);
// The Panoply draw is its own stream off the pass seed, so the service reads a pity miss without the loot ladder.
export const egPanoplyDraw = (seed, pass) => mix((egPassSeed(seed, pass) ^ 0x7a40b1e5) >>> 0) / 4294967296;
// The nonce is the account service draw at the claim; the same nonce gives the same seed on a repeated claim.
export function egSpoilsSeed(c, nonce) {
  const n = typeof nonce === 'string' && /^[0-9a-f]{16}$/.test(nonce) ? nonce : '0'.repeat(16);
  return mix((mix(((c >>> 0) ^ parseInt(n.slice(0, 8), 16)) >>> 0) ^ parseInt(n.slice(8), 16)) >>> 0);
}
export const egPanoplyHit = (seed, w, pass) => egPanoplyDraw(seed, pass) * egPanoplyIn(w) < 1;

export const egEmbersOf = (w, firstThisSeason) => (egValkRedoubt(w) ? 1 + Math.floor(w / 10) : 0) + (firstThisSeason ? 1 : 0);

export const EG_PANOPLY_KEYS = Object.freeze(['warhelm', 'right-pauldron', 'left-pauldron', 'cuirass', 'gauntlets', 'greaves', 'boots', 'shield', 'saber']);
export const EG_PANOPLY_IDS = Object.freeze(EG_PANOPLY_KEYS.map((k) => `panoply-${k}`));
