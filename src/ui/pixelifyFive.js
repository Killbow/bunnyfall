export const PIXELIFY_FIVE_FAMILY = 'Pixelify Five';
export const PIXELIFY_FIVE_WOFF2_BASE64 = 'd09GMgABAAAAAAIIAA0AAAAABKQAAAG5AAEAQgAAAAAAAAAAAAAAAAAAAAAAAAAAGyAcIAZgADQRCAo8UQE2AiQDCAsGAAQgBYQEByAb0gMRFZQRZF8mbyrtyKnsmUtW0uh5eajRkkYiwmd9zzwevvZ7PXd3A4jjU0BFqJDHE1p0Mq4uqiyrUX1VpBcA/QCAwLv/sfo5F6Rn9t09Ls65/8pEjkFdE/m2A84AIXIHmiZwJJFm0pbQC2cFlGjCRS2xqAUWJRAZpScLgtmEN4H2INg9T6DZqHGxacuuvRoVqAhYvaSloI70IIWdVRLHLfgNBOxl356deyxZYUWpr+rJNb8JiK/pmJSRkNErC/QqJlEUgRWVXLV6ESBEVQESKEjoRA+gAFJrOROtuU2rFi1ORpsvt1y9+lW3f3N7TL8NBMKGS6Nj8yes/za5Bg8HfwuvHq+zWX05l2uol0Dwz5V3RP1cQJeUzrud3rstkMyqCwJGSQINDsuiNGGRJvRaJGn3iGytlxSz0U6dvbHww+rNxh0babDbhyLLJzB13YBvnsCnqKuRDUnSwnPAMmETnOcpx2EEPp+mbgw1LSumfKYqw0bLELM6SbGdRm08TAsa7XeSzTUZDFX+dPS7X+6RR5RVmJvg9p8MY4EtHAlMk2kyC+YFf/8E/GKovmqrnuLEDhW0/Ak2MwEAAA==';
export const PIXELIFY_GLYPHS_WOFF2_BASE64 = 'd09GMgABAAAAAAIIAAoAAAAABSQAAAG+AAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAABmAAWAqFBIQIATYCJAMSCxAABCAFaQcwG+QDAC4KY3BekzRsZcWRinyLhRvHfoiHr/1ez919QdIApAChhE4SKF1VZ5LxaWW/Hz+3g2oh/22REE2j6L37CTErcaQilcoyWhF3+f8MUKOoUzf1RwtD7KIUfuj/eQJl4VxahukEzQILLEo40Px58crhOxuVly7OniintfigTKE6A1y6Kaa8yj/+35N/hQEQf1KkAyRktMoCrQrrSK1KSWHKmizRLIkpq5a/oSk9pEA1gEIGFaAe4/iNO0ABqJRVqVGjrKDgs6jzPGrUZXhufX54HnWu3nle37rqvI86eI7hTOxxOCLHc/ydTWrwyiMe83xR52s7TBynM5mZMz171thhk+HAYNzhv7654cr4g4L7sddlk/bLIH+BGeUNfqYwBgLymNA4cREUxNudfCZr/vER68Wf0vAUYySwOBxryX6rz/rXaEoTokUL14ichQgCwdvKy3/PGub/VuZ8D3cVtI350kNqSXskSzzJyxXpGGFYmBAWN8UD8fGOQIURNSDhrcKcAKEafTupUC2Lokpo1ZS2knq965mcyo72s97y37BvQCkZOcqWkb2ZnqWitq61kboFNzIqzLVZ0KfXkE0AAA==';
// Declared over the 5, 2, Z, C, B, G and c only and first in every stack, so all other glyphs come from Pixelify Sans.
export const PIXELIFY_FIVE_FACE = `@font-face { font-family: '${PIXELIFY_FIVE_FAMILY}'; unicode-range: U+0035; font-display: swap; src: url(data:font/woff2;base64,${PIXELIFY_FIVE_WOFF2_BASE64}) format('woff2'); }
@font-face { font-family: '${PIXELIFY_FIVE_FAMILY}'; unicode-range: U+0032, U+005A, U+0042, U+0043, U+0047, U+0063; font-display: swap; src: url(data:font/woff2;base64,${PIXELIFY_GLYPHS_WOFF2_BASE64}) format('woff2'); }`;
export const PIXEL_FAMILIES = `'${PIXELIFY_FIVE_FAMILY}', 'Pixelify Sans'`;
export const PIXEL_STACK = `${PIXEL_FAMILIES}, monospace`;

// Goes first in a rule: a rule that sets its own weight or spacing after it keeps it.
export const PIXEL_READ_CSS = 'font-weight: 500; letter-spacing: 0.5px;';
// The face without the reading pair, for elements inside a surface that already wears it, so their spacing wins.
export const PIXEL_FACE_CSS = `font-family: ${PIXEL_STACK}; -webkit-font-smoothing: none;
  font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0;`;
export const PIXEL_FONT_CSS = `${PIXEL_FACE_CSS} ${PIXEL_READ_CSS}`;
export const PIXEL_TEXT_SHADOW = '2px 2px 0 rgba(0,0,0,0.85)';
