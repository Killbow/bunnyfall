let placer = null;

export function seatHudPlacer(fn) { placer = typeof fn === 'function' ? fn : null; }

export function placeHudPieces(doc) {
  if (!placer) return;
  try { placer(doc); } catch { }
}
