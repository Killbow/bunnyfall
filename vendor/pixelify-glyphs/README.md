# The 2, Z, C, B, G and c for the enhanced skin - six glyphs

`pixelify-glyphs.woff2` (520 bytes) holds six drawn glyphs, the digit TWO (U+0032) and the capitals Z (U+005A),
C (U+0043), B (U+0042), G (U+0047) and the small c (U+0063), made
for DFO with fontTools by `tools/pixelifyGlyphs.py`. They are our own drawing, not a subset of another font.

Why: the enhanced skin is set in Pixelify Sans, and its 2 is the same shape as its Z (one corner apart), so numbers
read as Z's and Z's as 2's - Dudey, 2026-10-18: "the number 2 looks like a Z". The new 2 has a rounded top and a
diagonal that steps down to a full base, on the same lines Pixelify's own 4 and N step on. The new Z has a flat top
and base and one straight diagonal, so it cannot be taken for the 2. They sit on Pixelify's own grid (at weight 500: columns 60-531,
base -12, top 633, advance 592), so they stand with the other letters and digits at both weights the skin uses.

The C, B and G came later (2026-12-10). Pixelify's own C leaves a gap narrower than one of its pixels, so at the
sizes the interface uses it closes into an O ("CREATE ACCOUNT" read "OREATE AOCOUNT"); its B's middle bar starts
away from the stem, so the B read as a G ("BRACELETS" read "GRACELETS"); and its G read as an S ("LEG" read "LES").
The small c had the same fault ("account" read "aoount") and is drawn the same way on Pixelify's x-height rows.
The new C is open for three rows, the new B's bar meets its stem, and the new G's bar steps in from the right.

They are served as a data URI from `src/ui/pixelifyFive.js` as a second face of the family `Pixelify Five` with
`unicode-range: U+0032, U+005A, U+0042, U+0043, U+0047, U+0063`, beside Silkscreen's five (`vendor/silkscreen-five/`). Pixelify Sans keeps every other
glyph, the small z included.
