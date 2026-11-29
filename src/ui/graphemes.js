let segmenter = null;

export function graphemesOf(text) {
  const s = String(text ?? '');
  const Seg = globalThis.Intl?.Segmenter;
  if (!Seg) return Array.from(s);
  segmenter ??= new Seg(undefined, { granularity: 'grapheme' });
  return Array.from(segmenter.segment(s), (g) => g.segment);
}
