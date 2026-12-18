// @ts-check
// The outline of each enemy Hunter's Awareness senses, drawn over the world with no depth test, so it shows through walls.
// It redraws the enemy's own billboard quad (the batch drawBillboards drew), widened, and lights the texels beside the
// sprite's silhouette, with a faint fill inside it.
import { buildProgram } from './glProgram.js';

export const SENSED_OUTLINE_RGB = Object.freeze([1.0, 0.42, 0.22]);
export const SENSED_FILL_ALPHA = 0.28;
// Texels of room past the sprite on each side, so the outline is never cut off at the quad's edge.
const PAD_TEXELS = 4;

const VS = `#version 300 es
layout(location=0) in vec3 aCenter;
layout(location=1) in vec2 aCorner;
uniform mat4 uProj;
uniform mat4 uView;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uOrigin;
uniform vec2 uSize;
uniform sampler2D uTex;
out vec2 vUV;
void main() {
  // As the billboard program's quad (renderer.js BB_VS), widened by a few texels on every side.
  vec2 pad = max(vec2(${PAD_TEXELS}.0) / vec2(textureSize(uTex, 0)), vec2(0.15));   // a far sprite's wider rim (FS) fits too
  float fs = abs(aCorner.x) * 2.0;
  vec2 ac = vec2(aCorner.x < 0.0 ? -0.5 : 0.5, aCorner.y);
  vec2 cu = vec2(mix(-0.5 - pad.x, 0.5 + pad.x, ac.x + 0.5), mix(-0.5 - pad.y, 0.5 + pad.y, ac.y + 0.5));
  vec2 cn = vec2(cu.x * fs, (cu.y + 0.5) * fs - 0.5);
  vec3 world = aCenter + uOrigin + uRight * (cn.x * uSize.x) + uUp * ((cn.y + 0.5) * uSize.y);
  vUV = cu + 0.5;
  gl_Position = uProj * uView * vec4(world, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec3 uColor;
uniform float uPulse;
uniform float uFill;
out vec4 o;
float alphaAt(ivec2 p) {
  ivec2 ts = textureSize(uTex, 0);
  if (p.x < 0 || p.y < 0 || p.x >= ts.x || p.y >= ts.y) return 0.0;
  return texelFetch(uTex, p, 0).a;
}
void main() {
  vec2 ts = vec2(textureSize(uTex, 0));
  vec2 q = vUV * ts;
  ivec2 p = ivec2(floor(q));
  if (alphaAt(p) >= 0.5) { o = vec4(uColor, uFill); return; }
  // The rim is at least 2 screen pixels wide: a far sprite has several texels to a pixel, and a 2-texel rim broke into dots.
  float k = max(max(fwidth(q.x), fwidth(q.y)) * 2.0, 2.0);
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 0.39269908;
    vec2 d = vec2(cos(a), sin(a));
    if (alphaAt(ivec2(floor(q + d * k))) >= 0.5 || alphaAt(ivec2(floor(q + d * k * 0.5))) >= 0.5) { o = vec4(uColor * uPulse, 1.0); return; }
  }
  discard;
}`;

export class SensedOutlinePass {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.prog = buildProgram(gl, VS, FS, 'sensed-outline');
    const u = (/** @type {string} */ n) => gl.getUniformLocation(this.prog, n);
    this.u = { proj: u('uProj'), view: u('uView'), right: u('uRight'), up: u('uUp'), origin: u('uOrigin'), size: u('uSize'), tex: u('uTex'), color: u('uColor'), pulse: u('uPulse'), fill: u('uFill') };
  }

  /**
   * @param {Array<any>} batches the sensed enemies' billboard batches
   * @param {{ proj: any, view: any, right: ArrayLike<number>, up: ArrayLike<number>, texOf: (b: any) => WebGLTexture | null, secs: number }} f
   */
  draw(batches, { proj, view, right, up, texOf, secs }) {
    const gl = this.gl, u = this.u;
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(u.proj, false, proj);
    gl.uniformMatrix4fv(u.view, false, view);
    gl.uniform3f(u.right, right[0], right[1], right[2]);
    gl.uniform3f(u.up, up[0], up[1], up[2]);
    gl.uniform1i(u.tex, 0);
    gl.uniform3f(u.color, SENSED_OUTLINE_RGB[0], SENSED_OUTLINE_RGB[1], SENSED_OUTLINE_RGB[2]);
    gl.uniform1f(u.pulse, 0.85 + 0.15 * Math.sin(secs * 4));
    gl.uniform1f(u.fill, SENSED_FILL_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);
    let n = 0;
    for (const b of batches) {
      const tex = b?.vao ? texOf(b) : null;
      if (!tex) continue;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform2f(u.size, b.size.w, b.size.h);
      const o = b.origin ?? [0, 0, 0];
      gl.uniform3f(u.origin, o[0], o[1], o[2]);
      gl.bindVertexArray(b.vao);
      gl.drawElements(gl.TRIANGLES, b.indexCount, gl.UNSIGNED_INT, b._ibOff | 0);
      n++;
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    return n;
  }
}
