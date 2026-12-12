// The film tool's sky and light, kept from the earlier procedural intro's shaders (sky, sun, stars, moons, haze).

export const COMMON = `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec3 uEye;
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uSkyAmb;
uniform vec3 uGroundAmb;
uniform float uNight;
uniform float uMist;
uniform float uTime;
uniform float uFogA;
uniform float uFogH;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 5; i++){ v += a * vnoise(p); p = mat2(1.6, -1.2, 1.2, 1.6) * p + 3.1; a *= 0.5; } return v; }
float fbm3(vec2 p){ float a = 0.5, v = 0.0; for (int i = 0; i < 3; i++){ v += a * vnoise(p); p = mat2(1.6, -1.2, 1.2, 1.6) * p + 3.1; a *= 0.5; } return v; }
vec3 toLinear(vec3 c){ return pow(c, vec3(2.2)); }
vec3 display(vec3 c){ c = max(c, 0.0); c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }

vec3 skyColour(vec3 ray){
  float s = uSun.y;
  float day = smoothstep(-0.14, 0.32, s);
  float up = max(ray.y, 0.0);
  vec3 zenith = mix(vec3(0.004, 0.007, 0.022), vec3(0.055, 0.13, 0.32), day);
  vec3 horizon = mix(vec3(0.018, 0.022, 0.05), vec3(0.42, 0.46, 0.52), day);
  vec2 rh = normalize(ray.xz + 1e-5), sh = normalize(uSun.xz + 1e-5);
  float toward = max(0.0, dot(rh, sh));
  float dawn = smoothstep(-0.2, 0.0, s) * (1.0 - smoothstep(0.12, 0.5, s));
  float hz = exp(-up * 5.5);
  vec3 c = mix(zenith, horizon, hz);
  c += (vec3(1.0, 0.34, 0.09) * pow(toward, 8.0) * 1.3 + vec3(0.5, 0.26, 0.2) * pow(toward, 2.5) * 0.18) * dawn * hz * hz;
  c += vec3(0.16, 0.07, 0.12) * dawn * exp(-up * 3.0) * 0.18;
  if (ray.y < 0.0) c = mix(c, horizon * 0.55, (1.0 - smoothstep(-0.25, 0.0, ray.y)));
  float cosS = dot(ray, uSun);
  c += uSunCol * (smoothstep(0.99972, 0.99992, cosS) * 7.0 + pow(max(cosS, 0.0), 380.0) * 1.1 + pow(max(cosS, 0.0), 22.0) * 0.16);
  return c;
}

// exponential height fog along a segment, in the form that never overflows: the two ends' densities, not a ratio of
// exponentials of the whole path (a ray from a continent's height reads exp(2800) the other way)
float heightFog(float a, float b, float y0, float y1, float len){
  float e0 = exp(-max(y0, -50.0) * b), e1 = exp(-max(y1, -50.0) * b), dy = (y1 - y0) * b;
  return abs(dy) < 1e-3 ? a * len * e0 : a * len * (e0 - e1) / dy;
}
vec3 aerial(vec3 col, vec3 p){
  vec3 d = p - uEye; float len = length(d); vec3 rd = d / max(len, 1e-3);
  float fog = heightFog(uFogA, 1.0 / uFogH, uEye.y, p.y, len);
  float mist = heightFog(0.0011 * uMist, 1.0 / 26.0, max(uEye.y, 0.0), max(p.y, 0.0), len) * (0.55 + 0.9 * vnoise(p.xz * 0.0035 + vec2(uTime * 0.03, uTime * 0.01)));
  vec3 sky = skyColour(rd);
  vec3 mistCol = uSkyAmb * 1.5 + uSunCol * 0.12 + sky * 0.25;
  col = mix(col, sky * 0.95, 1.0 - exp(-fog));
  return mix(col, mistCol, 1.0 - exp(-mist));
}

vec3 shade(vec3 albedo, vec3 n, float ao, float lit){
  float ndl = max(dot(n, uSun), 0.0);
  vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5);
  return albedo * (amb * ao + uSunCol * ndl * lit);
}
`;

export const FULLSCREEN = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0, 1); }`;

export const SKY = `#version 300 es
${COMMON}
uniform vec2 uRes; uniform mat3 uBasis; uniform vec2 uHalf; uniform float uCirrus;
out vec4 o;
vec3 stars(vec3 ray){
  if (ray.y < -0.02) return vec3(0);
  vec2 g = vec2(atan(ray.z, ray.x), asin(clamp(ray.y, -1.0, 1.0))) * vec2(160.0, 160.0);
  vec2 i = floor(g), f = fract(g) - 0.5;
  float h = hash12(i);
  if (h < 0.991) return vec3(0);
  float tw = 0.65 + 0.35 * sin(uTime * (2.0 + h * 9.0) + h * 40.0);
  float r = exp(-dot(f, f) * 30.0);
  return mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), hash12(i + 7.0)) * r * tw * (h - 0.991) * 200.0 * smoothstep(0.02, 0.3, ray.y);
}
vec3 moon(vec3 ray, vec3 at, float size, vec3 tint){
  float c = dot(ray, normalize(at));
  if (c < cos(size * 4.0)) return vec3(0);
  float disc = smoothstep(cos(size), cos(size * 0.92), c);
  vec3 a = normalize(at), t1 = normalize(cross(a, vec3(0, 1, 0))), t2 = cross(t1, a);
  vec2 q = vec2(dot(ray - a, t1), dot(ray - a, t2)) / size;
  float lit = smoothstep(-0.25, 0.35, dot(q, normalize(vec2(-0.8, -0.35))) + 0.55);
  float mare = 0.75 + 0.25 * fbm3(q * 3.0 + at.xy * 10.0);
  return tint * disc * (0.12 + 0.88 * lit) * mare + tint * pow(max(c, 0.0), 900.0) * 0.08;
}
void main(){
  vec2 q = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 ray = normalize(uBasis * vec3(q.x * uHalf.x, q.y * uHalf.y, 1.0));
  vec3 c = skyColour(ray);
  float night = uNight;
  c += stars(ray) * night * night;
  c += (moon(ray, vec3(0.62, 0.30, -0.72), 0.075, vec3(0.62, 0.42, 0.36)) + moon(ray, vec3(0.80, 0.40, -0.44), 0.032, vec3(0.55, 0.57, 0.62))) * (0.25 + 0.75 * night);
  // high cloud: streaks lit rose at dawn, gold by day
  if (ray.y > 0.0) {
    vec2 p = ray.xz / (ray.y + 0.12) * 1.6 + vec2(uTime * 0.008, 0.0);
    float k = smoothstep(0.6, 0.9, fbm(p * vec2(1.0, 3.2))) * smoothstep(0.0, 0.18, ray.y) * uCirrus;
    float toward = pow(max(0.0, dot(normalize(ray.xz + 1e-5), normalize(uSun.xz + 1e-5))), 3.0);
    vec3 lit = mix(vec3(0.8, 0.34, 0.24), vec3(1.0, 0.86, 0.66), smoothstep(0.0, 0.3, uSun.y)) * (0.15 + 0.7 * toward) * smoothstep(-0.11, 0.04, uSun.y);
    c = mix(c, lit + uSkyAmb * 0.4, k * 0.45);
  }
  o = vec4(display(c), 1.0);
}`;
