// The world's Motherlode reads: the Motherlode Sense check, the lode words, and the map marks.
// It also gives oreMapAt, the ore card for a pixel on the held map. It asks the gather host once
// per pixel.
import { localWhenText } from '../worldEvents/eventTimers.js';
import { lodeMapMarks } from '../ui/lodeMapMark.js';
import { materialLabel } from './profItems.js';
import { oreMapTip } from '../ui/oreMapTip.js';
import { SURVEYOR } from '../net/professionLaw.js';

/** @param {any} shared */
export function createMotherlodeWorld(shared) {
  const { _lodesSensed, maps, motherlodeBook, profBook } = shared;
  const lodeSense = () => !!motherlodeBook && profBook?.state.open === true && profBook.track('mining').specs?.[100] === 'motherlode-sense';
  const lodeWords = { oreName: (m) => materialLabel(m).replace(/ Ore$/, ''), clock: (s) => localWhenText(s * 1000 - shared._sharedOffsetMs, Date.now()) };
  const lodeMapMarksNow = () => {
    if (!lodeSense()) return [];
    return lodeMapMarks(motherlodeBook.sensedAll(_lodesSensed), Math.floor((Date.now() + shared._sharedOffsetMs) / 1000), lodeWords);
  };
  // A pixel is asked once per page, so a refused or silent ask leaves the card showing the rule.
  const ORE_ASK_MS = 400;
  const _oreAsked = new Set();
  let _oreAskTimer = null;
  const oreMapAt = (px, py, again) => {
    const fact = profBook?.state?.open === true ? profBook.pixel(px, py) : null;
    const k = `${px},${py}`;
    if (!fact && profBook?.state?.open === true && shared.gatherHost && !_oreAsked.has(k)) {
      clearTimeout(_oreAskTimer);
      _oreAskTimer = setTimeout(() => {
        if (_oreAsked.has(k)) return;
        _oreAsked.add(k);
        shared.gatherHost?.askPixels([[px, py]]).then(() => again?.(), () => {});
      }, ORE_ASK_MS);
    }
    const surveyed = profBook?.state?.open === true && profBook.track('mining').specs?.[100] === SURVEYOR;
    return oreMapTip({ climate: maps.getClimateIndex(px, py), region: maps.getRegionIndexAt(px, py), fact, surveyed });
  };
  return { lodeMapMarksNow, lodeSense, lodeWords, oreMapAt };
}
