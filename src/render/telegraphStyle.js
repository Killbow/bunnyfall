// @ts-check
// Telegraph look as GLSL that imports nothing, so the enemy telegraph pass can use it without the boss pass.
// It returns premultiplied color for the ONE, ONE_MINUS_SRC_ALPHA blend, and fogK scales both color and alpha.

export const IRON_INSET = 0.25;
export const IRON_HATCH = 0.35;
export const CONTRAST_DOTS = 0.3;
export const CONTRAST_DOT_R = 0.06;
// Caps the meters one band pixel may cover, so outer bands stay inside the 0.5 m the pass draws past an outline.
export const TELEGRAPH_BAND_CAP = 0.1;
export const CONTRAST_BAND_CAP = 0.0625;

export const TELEGRAPH_STYLE_GLSL = `
// edge: metres to the shape's outline (unsigned); fin: 1 inside, 0 outside; s: the fill coordinate (0 its root, 1 its far
// edge); t: how far the fill has reached; nowK: 0..1 through the last stretch; flash: the landing's 1..0; col: its colour
// R2: fillK (0.5..1, the Danger fill setting) dims the inside only; the outline stays whole
vec4 telegraphStyleK(float edge, float fin, float s, float t, float nowK, float flash, vec3 col, float fogK, float fillK) {
  float aa = min(max(fwidth(edge), 1e-4), ${TELEGRAPH_BAND_CAP.toFixed(4)});
  float core = 1.0 - smoothstep(aa, 2.2 * aa, edge);
  float keyl = (1.0 - fin) * (1.0 - core) * (1.0 - smoothstep(2.2 * aa, 5.0 * aa, edge));
  float glow = (1.0 - fin) * smoothstep(4.0 * aa, 6.0 * aa, edge) * exp(-(edge - 5.0 * aa) / (4.0 * aa + 0.08));   // past the keyline, never over it
  float fs = max(fwidth(s), 1e-4);
  float filled = fin * (1.0 - smoothstep(t - fs, t + fs, s));
  vec3 lineCol = mix(col, vec3(1.0, 0.95, 0.85), 0.45 * nowK);
  vec3 rgb = col * (fin * 0.10 + filled * (0.22 + 0.40 * t * t + 0.25 * nowK)) * fillK + lineCol * (core * (0.9 + 0.6 * nowK) + glow * 0.2);
  float a = fin * (0.20 + 0.20 * filled) * fillK + keyl * 0.55 + core * 0.6;
  if (flash > 0.0) {
    vec3 hot = mix(col, vec3(1.0, 0.96, 0.88), 0.6);
    rgb = hot * fin * (0.25 + 1.1 * flash) + lineCol * core;
    a = fin * (0.35 + 0.35 * flash) + core * 0.6;
  }
  return vec4(rgb * fogK, clamp(a, 0.0, 1.0) * fogK);
}
vec4 telegraphStyle(float edge, float fin, float s, float t, float nowK, float flash, vec3 col, float fogK) {
  return telegraphStyleK(edge, fin, s, t, nowK, flash, col, fogK, 1.0);
}
// TELL3: the iron mark over the style's colour - p the fragment's place in the shape's own frame (across, along)
vec4 telegraphIron(vec4 o, float edge, float fin, vec2 p, vec3 col, float fogK) {
  float aa = min(max(fwidth(edge), 1e-4), ${TELEGRAPH_BAND_CAP.toFixed(4)});
  float inner = fin * (1.0 - smoothstep(aa, 2.2 * aa, abs(edge - ${IRON_INSET.toFixed(3)})));
  float u = (p.x + p.y) / ${IRON_HATCH.toFixed(3)};
  float fu = max(fwidth(u), 1e-4);
  float hatch = fin * (1.0 - smoothstep(0.12, 0.12 + fu, abs(fract(u) - 0.5))) * step(${IRON_INSET.toFixed(3)} + 2.2 * aa, edge);
  vec3 rgb = col * (inner * 0.9 + hatch * 0.35);
  return vec4(o.rgb + rgb * fogK, clamp(o.a + (inner * 0.55 + hatch * 0.18) * fogK, 0.0, 1.0));
}
// TELL9: telegraph contrast over the style (and iron's) - the line widened to twice its width, a white keyline outside
// it, and a poise mark's fill dotted (iron 1 keeps its hatch alone); AUDIT TELL U2: a dark band between the two
vec4 telegraphContrast(vec4 o, float edge, float fin, vec2 p, float iron, vec3 col, float fogK) {
  float aa = min(max(fwidth(edge), 1e-4), ${CONTRAST_BAND_CAP.toFixed(4)});
  float thick = (1.0 - smoothstep(2.2 * aa, 4.4 * aa, edge)) * smoothstep(aa, 2.2 * aa, edge);
  float kd = (1.0 - fin) * smoothstep(4.0 * aa, 4.4 * aa, edge) * (1.0 - smoothstep(5.0 * aa, 5.4 * aa, edge));
  float kw = (1.0 - fin) * smoothstep(5.0 * aa, 5.4 * aa, edge) * (1.0 - smoothstep(7.0 * aa, 7.5 * aa, edge));
  vec2 q = (fract(p / ${CONTRAST_DOTS.toFixed(3)} + 0.5) - 0.5) * ${CONTRAST_DOTS.toFixed(3)};
  float fq = max(fwidth(length(q)), 1e-4);
  float dots = (1.0 - iron) * fin * (1.0 - smoothstep(${CONTRAST_DOT_R.toFixed(3)}, ${CONTRAST_DOT_R.toFixed(3)} + fq, length(q))) * step(0.1 + 4.4 * aa, edge);
  vec3 rgb = col * (thick * 0.9 + dots * 0.55) + vec3(1.0) * kw * 0.85;
  return vec4(o.rgb * (1.0 - kd * 0.7 * fogK) + rgb * fogK, clamp(o.a + (thick * 0.6 + kd * 0.6 + kw * 0.6 + dots * 0.3) * fogK, 0.0, 1.0));
}`;
