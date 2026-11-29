import { MISSILE_SPEED } from '../magic/spellcast.js';
import { createSkin } from './paperdoll/skin.js';
import { buildPaperdollPayload } from '../characters/paperdollPayload.js';
import { makeCoreFn, buildCloth, stepCloth, articulatedCapsules } from '../characters/clothSim.js';
import { beastAttackPose, hitPointOf } from '../characters/beastAttack.js';
import { DIRECTION_TO_STRIKE, STRIKES, sampleClip, REACTIONS } from '../characters/anims.js';
import {
  CLASSIC_UPDATE_INTERVAL,
  getMeleeWeaponAnimTime,
  getBowCooldownTime,
  MAX_GESTURE_SECONDS,
  MAX_BOW_HELD_DRAWN_SECONDS,
  ATTACK_THRESHOLD,
  MELEE_NUM_FRAMES,
  HIT_FRAME_MELEE,
  HIT_FRAME_BOW,
  BOW_SOUND_FRAME,
  BOW_NUM_FRAMES,
  gestureDirection,
  createWeaponMachine,
  machineAttack,
  machineCancelBowDraw,
  machineStep,
} from '../characters/weaponStates.js';
import {
  rotX,
  rotY,
  rotZ,
  POSE_L,
  WALK,
  RUN,
  createAnimContext,
  animateTarget as animateTargetCore,
} from '../characters/animate.js';

/* global THREE */

async function tryArena2() {
  try {
    const [{ getBytes }, { DFPalette }, { ImgFile }, { CifRciFile }] = await Promise.all([
      import('../scenes/dataSource.js'),
      import('../formats/dfPalette.js'),
      import('../formats/imgFile.js'),
      import('../formats/cifRciFile.js'),
    ]);
    const race = (p) => Promise.race([p, new Promise((_, no) => setTimeout(no, 4000))]);
    const pal = new DFPalette();
    pal.load(await race(getBytes('ART_PAL.COL')), 'ART_PAL.COL');
    const img = new ImgFile();
    img.load(await race(getBytes('BODY00I0.IMG')), 'BODY00I0.IMG', pal);
    let cif = null;
    try {
      cif = new CifRciFile();
      cif.load(await race(getBytes('FACE00I0.CIF')), 'FACE00I0.CIF', pal);
    } catch {
      cif = null;
    }
    return { pal, img, cif };
  } catch {
    return { pal: null, img: null, cif: null };
  }
}

const { pal, img, cif } = await tryArena2();
const D = buildPaperdollPayload(pal, img, cif);

const coreFn = makeCoreFn(D.bodyCore || [[1.5,0.2,0.1],[0,0.14,0.05]]);
const CLOTH_RAMP = D.cloth || [[60,50,40],[210,190,155]];
function shadeClothGeo(geo, mat) {
  const nrm = geo.attributes.normal.array, col = geo.attributes.color.array;
  const ramp = mat.ramp, sheen = mat.sheen||0, rim = mat.rim||0, N = ramp.length-1;
  const Lx=0.5, Ly=0.55, Lz=0.67, Ln=Math.hypot(Lx,Ly,Lz);
  let Hx=Lx/Ln, Hy=Ly/Ln, Hz=Lz/Ln+1; const Hl=Math.hypot(Hx,Hy,Hz); Hx/=Hl; Hy/=Hl; Hz/=Hl;
  for (let i = 0; i < col.length; i += 3) {
    const nx=nrm[i], ny=nrm[i+1], nz=nrm[i+2];
    let it = (nx*Lx + ny*Ly + nz*Lz)/Ln * 0.9 + 0.2; it = Math.max(0.08, Math.min(1, it));
    const c = ramp[Math.max(0, Math.min(N, Math.round(it*N)))];
    let r=c[0], g=c[1], b=c[2];
    if (sheen) { let sp = nx*Hx + ny*Hy + nz*Hz; if (sp > 0) { sp = Math.pow(sp, 30)*sheen*255; r+=sp; g+=sp; b+=sp; } }
    if (rim)   { let rr = 1 - Math.max(0, nz); rr = rr*rr*rim*170; r+=rr*0.55; g+=rr*0.7; b+=rr; }
    col[i]=Math.min(255,r)/255; col[i+1]=Math.min(255,g)/255; col[i+2]=Math.min(255,b)/255;
  }
  geo.attributes.color.needsUpdate = true;
}
const S = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas: S, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x14141a);
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
let fpMode = false;
// First-person near plane 0.10 makes chest and arm surfaces clip instead of filling the screen.
const setFP = (on) => { fpMode = on; camera.fov = on ? 62 : 35; camera.near = on ? 0.10 : 0.01; camera.updateProjectionMatrix(); document.getElementById('fpv').textContent = 'view: ' + (on ? 'first person' : 'orbit'); };
// Equal to CHAR_PIXEL in src/render/renderer.js, so the viewer pixelates like the game.
let pixel = 9, levels = 0;
const rt = new THREE.WebGLRenderTarget(2, 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  uniforms: { tex: { value: rt.texture }, res: { value: new THREE.Vector2(2, 2) }, levels: { value: 0 }, bg: { value: new THREE.Color(0x14141a) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: [
    'varying vec2 vUv; uniform sampler2D tex; uniform vec2 res; uniform float levels; uniform vec3 bg;',
    'float dither(vec2 p){ int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0)); int i=x+y*4;',
    '  float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;',
    '  m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;',
    '  float v=0.; for(int k=0;k<16;k++){ if(k==i) v=m[k]; } return v/16.0 - 0.5; }',
    'void main(){ vec4 t = texture2D(tex, vUv); vec3 c = t.rgb;',
    '  if(levels >= 1.0){ vec2 px = vUv*res; c += dither(px)/levels; c = floor(c*levels + 0.5)/levels; }',
    '  gl_FragColor = vec4(mix(bg, clamp(c,0.0,1.0), t.a), 1.0); }'
  ].join('\n'),
});
{ const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat); postScene.add(q); }

const nf = D.n;
const pos = new Float32Array(nf * 6 * 3);
const col = new Float32Array(nf * 6 * 3);
const nrm = new Float32Array(nf * 6 * 3);
const TRI = [0, 1, 2, 0, 2, 3];
let o = 0;
for (let f = 0; f < nf; f++) {
  const pb = f * 12, cb = f * 3, nb = f * 3;
  const r = D.C[cb] / 255, g = D.C[cb + 1] / 255, b = D.C[cb + 2] / 255;
  const nx = D.N[nb] / 127, ny = D.N[nb + 1] / 127, nz = D.N[nb + 2] / 127;
  for (const vi of TRI) {
    pos[o] = D.P[pb + vi * 3] / 1000;
    pos[o + 1] = D.P[pb + vi * 3 + 1] / 1000;
    pos[o + 2] = D.P[pb + vi * 3 + 2] / 1000;
    col[o] = r; col[o + 1] = g; col[o + 2] = b;
    nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz;
    o += 3;
  }
}
const vgrp = new Uint8Array(nf * 6);
for (let f = 0; f < nf; f++) for (let k = 0; k < 6; k++) vgrp[f*6+k] = D.G ? D.G[f] : 0;
const basePos = pos.slice();
const pristinePos = pos.slice(), pristineCol = col.slice();
let villagerOn = null;
// applyVillagerTone calls setBodyRamp, which repaints every body face, so the garment delta is laid after the
// tone.
function applyVillager(v) {
  pos.set(pristinePos); col.set(pristineCol);
  applyVillagerTone(v);
  if (v) {
    for (let k = 0; k < v.idx.length; k++) {
      const f = v.idx[k], pb = k * 12, cb = k * 3;
      const r = v.C[cb] / 255, g = v.C[cb + 1] / 255, b = v.C[cb + 2] / 255;
      let o = f * 18;
      for (const vi of TRI) {
        pos[o] = v.P[pb + vi * 3] / 1000;
        pos[o + 1] = v.P[pb + vi * 3 + 1] / 1000;
        pos[o + 2] = v.P[pb + vi * 3 + 2] / 1000;
        col[o] = r; col[o + 1] = g; col[o + 2] = b;
        o += 3;
      }
    }
  }
  basePos.set(pos);
  geo.getAttribute('position').needsUpdate = true;
  geo.getAttribute('color').needsUpdate = true;
  villagerOn = v;
  if (!v) { shownLine = null; shownIdx = -1; shownDesign = null; beastAtk = null; }
  // Anything not spectral is reset to solid, since the body material is shared by every design.
  mat.transparent = false;
  mat.opacity = 1;
  mat.depthWrite = true;
  mat.blending = THREE.NormalBlending;
  mat.needsUpdate = true;
  applyVillagerDrape(v);
  if (v) setLoosePieces(false);
}

function setLoosePieces(on) {
  for (const name of ['pauldrons', 'helm']) {
    const m = pieceMesh[name];
    if (!m) continue;
    m.visible = on;
    const btn = document.getElementById(name);
    if (btn) btn.classList.toggle('on', on);
  }
}
function setBodyColors(Carr) {
  if (!Carr) Carr = D.C;
  let o = 0;
  for (let f = 0; f < nf; f++) { const cb = f*3, r = Carr[cb]/255, g = Carr[cb+1]/255, b = Carr[cb+2]/255; for (let k = 0; k < 6; k++) { col[o]=r; col[o+1]=g; col[o+2]=b; o += 3; } }
  geo.getAttribute('color').needsUpdate = true;
}
function setBodyRamp(ramp) { let o = 0; for (let f = 0; f < nf; f++) { const c = snapRamp(ramp, D.Ib ? D.Ib[f] : 150); const r=c[0]/255,g=c[1]/255,b=c[2]/255; for (let k = 0; k < 6; k++) { col[o]=r; col[o+1]=g; col[o+2]=b; o += 3; } } geo.getAttribute('color').needsUpdate = true; }
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const mesh = new THREE.Mesh(geo, mat);
const pivot = new THREE.Group();
pivot.add(mesh);
mesh.position.y = -D.cy;

function snapRamp(ramp, i255) { const t = Math.max(0, Math.min(1, i255/255)); const idx = Math.max(0, Math.min(ramp.length-1, Math.round(t*(ramp.length-1)))); return ramp[idx]; }
function buildPiece(cp) {
  const ncf = cp.C.length / 3;
  const pp = new Float32Array(ncf*6*3), pc = new Float32Array(ncf*6*3), pn = new Float32Array(ncf*6*3), pg = new Uint8Array(ncf*6);
  let o = 0, gi = 0;
  for (let f = 0; f < ncf; f++) {
    const r = cp.C[f*3]/255, g = cp.C[f*3+1]/255, b = cp.C[f*3+2]/255;
    const nx = cp.N[f*3]/127, ny = cp.N[f*3+1]/127, nz = cp.N[f*3+2]/127;
    const grp = cp.G ? cp.G[f] : 0;
    const v = (k) => [cp.P[f*12+k*3]/1000, cp.P[f*12+k*3+1]/1000, cp.P[f*12+k*3+2]/1000];
    for (const [a,bb,c] of [[0,1,2],[0,2,3]]) for (const k of [a,bb,c]) {
      const P = v(k); pp[o]=P[0]; pp[o+1]=P[1]; pp[o+2]=P[2]; pc[o]=r; pc[o+1]=g; pc[o+2]=b; pn[o]=nx; pn[o+1]=ny; pn[o+2]=nz; o += 3; pg[gi++]=grp;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(pn, 3));
  const m = new THREE.Mesh(geo, mat); m.position.y = -D.cy; m.visible = true; pivot.add(m);
  animTargets.push({ pos: pp, base: pp.slice(), vgrp: pg, geo });
  m.userData.recolor = (ramp) => { if (!cp.I) return; let oo = 0; for (let f = 0; f < ncf; f++) { const c = snapRamp(ramp, cp.I[f]); const r=c[0]/255,g=c[1]/255,b=c[2]/255; for (let k=0;k<6;k++){ pc[oo]=r; pc[oo+1]=g; pc[oo+2]=b; oo+=3; } } geo.getAttribute('color').needsUpdate = true; };
  return m;
}

const animTargets = [{ pos, base: basePos, vgrp, geo }];
const pieceMesh = {};
for (const name of ['pauldrons','helm']) if (D[name]) pieceMesh[name] = buildPiece(D[name]);
const PIECE_KINDS = ['tusks', 'brow', 'ribcage', 'pelvis', 'horse', 'beast', 'beastHead', 'beastTail', 'arachnid', 'horns', 'wings', 'fish', 'claws'];
// Pieces are all built up front and hidden: a mesh added to animTargets mid-animation has no base-pose snapshot.
const buildPieces = (list) =>
  (list || []).map((d) => {
    const out = {};
    for (const k of PIECE_KINDS) out[k] = d[k] ? buildPiece(d[k]) : null;
    out.stingPoses = d.sting ? d.sting.map((p) => buildPiece(p)) : null;
    return out;
  });
const hidePieces = (table) => {
  for (const m of table) {
    for (const k of PIECE_KINDS) if (m[k]) m[k].visible = false;
    if (m.stingPoses) for (const p of m.stingPoses) p.visible = false;
  }
};
const showPieces = (table, i) => {
  const m = table[i];
  if (!m) return;
  for (const k of PIECE_KINDS) if (m[k]) m[k].visible = true;
  if (m.stingPoses) m.stingPoses.forEach((p, k) => (p.visible = k === 0));
};
const pieceTables = {
  orc: buildPieces(D.orcs),
  undead: buildPieces(D.undead),
  class: buildPieces(D.classes),
  atronach: buildPieces(D.atronachs),
  beast: buildPieces(D.beasts),
  daedra: buildPieces(D.daedra),
};
const orcPieceMesh = pieceTables.orc;
const undeadPieceMesh = pieceTables.undead;
for (const t of Object.values(pieceTables)) hidePieces(t);
const RACES = ['Breton','Redguard','Nord','High Elf','Wood Elf','Dark Elf','Khajiit','Argonian'];
const RACE_FAMILY = { Breton:'Human', Redguard:'Human', Nord:'Human',
  'High Elf':'Elf', 'Wood Elf':'Elf', 'Dark Elf':'Elf', Khajiit:'Khajiit', Argonian:'Argonian' };
const RACE_TONE = { Breton:0, Redguard:2, Nord:1, 'High Elf':0, 'Wood Elf':1, 'Dark Elf':2,
  Khajiit:0, Argonian:0 };
const HAS_TAIL = { Khajiit:'cat', Argonian:'lizard' };
const RACE_KEY = { Breton:'Breton', Redguard:'Redguard', Nord:'Nord',
  'High Elf':'HighElf', 'Wood Elf':'WoodElf', 'Dark Elf':'DarkElf',
  Khajiit:'Khajiit', Argonian:'Argonian' };
let gender = 'male';
let raceIx = 0;

const SKIN = createSkin({
  THREE, D, geo, mat, nf, TRI, RACES, RACE_KEY, snapRamp, setBodyRamp,
  getRaceIx: () => raceIx,
  getGender: () => gender,
  onReady: () => applyTone(),
});
const { loadSkin, loadHeads, loadFaceSet, ensureHead, setBodySkin } = SKIN;


const tailMesh = D.tail ? buildPiece(D.tail) : null;
const tailCatMesh = D.tailCat ? buildPiece(D.tailCat) : null;
const bodyScalesMesh = D.bodyScales ? buildPiece(D.bodyScales) : null;
const drapedMeshes = {}, clothSims = {}; const DRAPES = ['None', ...(D.drapedNames||[])];
for (const nm in (D.drapeGrids||{})) {
  const g = D.drapeGrids[nm]; g.pos = Float32Array.from(g.pos);
  const cloth = buildCloth(g, nm.indexOf('Cloak') >= 0 ? 2 : 1);
  const tris = []; for (const f of g.faces) { tris.push(f[0],f[1],f[2], f[0],f[2],f[3]); }
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(cloth.pos);
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cloth.V*3), 3));
  const mat = (D.drapeMaterials||{})[nm] || { ramp: CLOTH_RAMP, sheen: 0, rim: 0 };
  geo.setIndex(tris); geo.computeVertexNormals(); shadeClothGeo(geo, mat);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.position.y = -D.cy; m.visible = false; pivot.add(m);
  drapedMeshes[nm] = m; clothSims[nm] = { cloth, geo, posArr, mat };
}
for (const nm in (D.draped||{})) { const m = buildPiece(D.draped[nm]); m.visible = false; drapedMeshes[nm] = m; }
let drapeIx = 0;
const setDrape = () => { for (const nm in drapedMeshes) drapedMeshes[nm].visible = false; const cur = DRAPES[drapeIx]; if (cur !== 'None' && drapedMeshes[cur]) drapedMeshes[cur].visible = true; };
const drapeBaseRamp = {};
for (const nm in clothSims) drapeBaseRamp[nm] = clothSims[nm].mat.ramp;
for (const nm in drapedMeshes) if (!clothSims[nm]) drapeBaseRamp[nm] = ((D.drapeMaterials||{})[nm] || {}).ramp || CLOTH_RAMP;
function dyeDrape(nm, ramp) {
  const use = ramp || drapeBaseRamp[nm];
  if (!use) return;
  if (clothSims[nm]) { clothSims[nm].mat = Object.assign({}, clothSims[nm].mat, { ramp: use }); return; }
  const m = drapedMeshes[nm];
  if (m && m.userData.recolor) m.userData.recolor(use);
}
function applyVillagerTone(v) {
  if (v && v.tone) {
    const R = RACES.includes(v.race) ? v.race : RACES[raceIx];
    const pal = (D.PALETTES || {})[PKEY[RACE_FAMILY[R]]] || [];
    const ti = pal.findIndex((e) => e.name === v.tone);
    if (ti >= 0) { raceIx = RACES.indexOf(R); toneIx[R] = ti; }
  } else if (!v) { const R = RACES[raceIx]; toneIx[R] = RACE_TONE[R] ?? 0; }
  { const R = RACES[raceIx]; const pal = (D.PALETTES || {})[PKEY[RACE_FAMILY[R]]]; const b = document.getElementById('tone');
    if (pal && b) b.textContent = 'tone: ' + pal[toneIx[R] % pal.length].name; }
  syncRace();
}

function fitDrape(design) {
  const fit = design && design.drape ? design.drape.fit : null;
  const k = Array.isArray(fit) && fit.length ? Math.max(...fit) : typeof fit === 'number' ? fit : 1;
  // Garments scale in girth only: the rig constants are heights, so scaling Y would move the hem.
  for (const nm in drapedMeshes) drapedMeshes[nm].scale.set(k, 1, k);
}


function applyVillagerDrape(v) {
  for (const nm in drapeBaseRamp) dyeDrape(nm, null);
  const want = v && v.drape ? DRAPES.indexOf(v.drape.name) : (v ? 0 : drapeIx);
  if (want >= 0) drapeIx = want;
  setDrape();
  if (v && v.drape && want >= 0) dyeDrape(v.drape.name, v.drape.ramp);
  fitDrape(v);
  const btn = document.getElementById('drape');
  if (btn) btn.textContent = 'drape: ' + DRAPES[drapeIx];
}
function drapeColliders(phase, motion, bob, L) {
  L = L || WALK;
  const walking = motion > 0.5, sA = L.strideAmp, kA = L.kneeAmp, kb = L.kneeBase;
  const legL = walking ? { sw: -sA*Math.sin(phase),         bd: kb + kA*Math.max(0, Math.sin(phase+1.2)) }         : { sw: 0, bd: 0 };
  const legR = walking ? { sw: -sA*Math.sin(phase+Math.PI), bd: kb + kA*Math.max(0, Math.sin(phase+Math.PI+1.2)) } : { sw: 0, bd: 0 };
  const caps = articulatedCapsules({ legX: 0.082, hipY: hipY+bob, kneeY: kneeY+bob, ankleY: ankleY+bob, legR: [0.115, 0.10, 0.075] }, { legL, legR });
  const bones = { legX: 0.082, hipY, kneeY, ankleY, legL, legR, bob, strength: 0.85 };
  return { caps, bones };
}
function stepDrapeCloth(phase, motion, bob, L) {
  const cur = DRAPES[drapeIx]; const cs = clothSims[cur]; if (!cs) return;
  const col = drapeColliders(phase, motion, bob, L);
  const isCloak = cur.indexOf('Cloak') >= 0;
  const shoulderDrape = isCloak || cur === 'Wrap' || cur === 'Sash';
  const lean = (motion > 0.5 && L) ? L.lean : 0;
  const rp = effectivePose() || {};
  const leanAll = lean + (rp.lean || 0);
  const opts = { gy: -7, gx: motion * 0.3 * Math.sin(phase), gz: -motion * 0.9, pinDY: bob, lean: leanAll, leanPivot: hipY + 0.10, iters: 10, damp: 0.90, maxStep: 0.04, groundY: 0.02,
    rootX: rp.rootX || 0, rootY: rp.rootY || 0, rootZ: rp.rootZ || 0,
    capsules: shoulderDrape ? (motion > 0.5 ? col.caps : null) : col.caps, bones: shoulderDrape ? null : col.bones };
  stepCloth(cs.cloth, 1/60, opts, coreFn);
  stepCloth(cs.cloth, 1/60, opts, coreFn);
  cs.posArr.set(cs.cloth.pos); cs.geo.attributes.position.needsUpdate = true;
  cs.geo.computeVertexNormals(); shadeClothGeo(cs.geo, cs.mat);
}
const bodyFurCoat = D.bodyFurCoat ? buildPiece(D.bodyFurCoat) : null;
const bodyFurBelly = D.bodyFurBelly ? buildPiece(D.bodyFurBelly) : null;
const WEAPON_DEFS = D.weaponPacks;
for (const w of WEAPON_DEFS) {
  w.mesh = w.pack ? buildPiece(w.pack) : null;
  if (!w.mesh) continue;
  w.mesh.visible = false;
  w.T = animTargets[animTargets.length - 1];
  w.T.held = true;
  w.fit0 = { base: w.T.base.slice(), nrm: w.mesh.geometry.getAttribute('normal').array.slice() };
}
let wpnIx = 0;
const activeWpn = () => WEAPON_DEFS[wpnIx];
const swordMesh = WEAPON_DEFS[0].mesh;
const arrowMesh = buildPiece(D.arrow);
arrowMesh.visible = false;
const arrowT = animTargets[animTargets.length - 1];
arrowT.held = true;
let arrowFlight = null;
let arrowHidden = false;
const ARROW_RANGE = 28;
// A flying arrow is world state, so a weapon switch must not hide it mid-air.
const arrowVisible = () => { arrowMesh.visible = !!arrowFlight || (activeWpn().hands === 'bow' && !arrowHidden); };
let swordT = WEAPON_DEFS[0].T, swordFit0 = WEAPON_DEFS[0].fit0;
const swordFit = { pitch: 0, dy: 0, dz: 0 };
function applySwordFit() {
  const w = activeWpn(); if (!w.T) return;
  const B = w.T.base, B0 = w.fit0.base;
  const N = w.mesh.geometry.getAttribute('normal').array, N0 = w.fit0.nrm;
  const gY = 0.81, c = Math.cos(swordFit.pitch), s = Math.sin(swordFit.pitch);
  for (let i = 0; i < B.length; i += 3) {
    const dy = B0[i+1] - gY, z = B0[i+2];
    B[i] = B0[i];
    B[i+1] = gY + c*dy - s*z + swordFit.dy;
    B[i+2] = s*dy + c*z + swordFit.dz;
  }
  for (let i = 0; i < N.length; i += 3) {
    const ny = N0[i+1], nz = N0[i+2];
    N[i] = N0[i]; N[i+1] = c*ny - s*nz; N[i+2] = s*ny + c*nz;
  }
  swordMesh.geometry.getAttribute('normal').needsUpdate = true;
}
window.__swordFit = (pitch, dy, dz) => { swordFit.pitch = pitch; swordFit.dy = dy; swordFit.dz = dz; applySwordFit(); };
if (bodyScalesMesh) bodyScalesMesh.visible = false;
if (bodyFurCoat) bodyFurCoat.visible = false;
if (bodyFurBelly) bodyFurBelly.visible = false;
if (tailMesh) tailMesh.visible = false;
if (tailCatMesh) tailCatMesh.visible = false;
const helmOn = () => !!(pieceMesh.helm && pieceMesh.helm.visible);
const PKEY = { Human:'human', Elf:'elf', Khajiit:'khajiit', Argonian:'argonian' };
const toneIx = Object.fromEntries(RACES.map((R) => [R, RACE_TONE[R] ?? 0]));
function applyTone() {
  const R = RACES[raceIx], pal = (D.PALETTES||{})[PKEY[RACE_FAMILY[R]]]; if (!pal) return;
  const e = pal[toneIx[R] % pal.length];
  if (tailMesh) tailMesh.visible = (HAS_TAIL[R] === 'lizard');
  if (tailCatMesh) tailCatMesh.visible = (HAS_TAIL[R] === 'cat');
  if (R === 'Khajiit') {
    setBodySkin(e.coat);
    if (bodyFurCoat) bodyFurCoat.userData.recolor(e.coat);
    if (bodyFurBelly) bodyFurBelly.userData.recolor(e.belly);
    if (tailCatMesh) tailCatMesh.userData.recolor(e.coat);
  } else if (R === 'Argonian') {
    setBodySkin(e.ramp);
    if (bodyScalesMesh) bodyScalesMesh.userData.recolor(e.ramp);
    if (tailMesh) tailMesh.userData.recolor(e.ramp);
  } else {
    setBodySkin(e.ramp);
  }
}
const syncRace = () => { applyTone(); loadFaceSet(); loadHeads(); };
window.__face = (i) => { SKIN.setFacePick(i); applyTone(); };
window.__head = async (i) => { SKIN.setHeadPick(i); await ensureHead(SKIN.getHeadPick()); applyTone(); };
window.__gender = (g) => { gender = (g === 'female') ? 'female' : 'male'; SKIN.setFacePick(0); loadFaceSet(); };
syncRace();
loadSkin();
loadFaceSet();
loadHeads();
scene.add(pivot);

scene.add(new THREE.HemisphereLight(0xffffff, 0x40404a, 0.9));
const key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(1, 1.4, 1.2); scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(-1, 0.5, -0.8); scene.add(fill);

const ACTX = createAnimContext({ basePos, vgrp, armX: D.armX, wristY: D.wristY, neckY: D.neckY });

// The orc and villager pickers write the same face list from the same pristine copy, so only one may be active.
let orcOn = null;
function applyOrc(o) {
  for (const t of Object.values(pieceTables)) hidePieces(t);
  orcOn = o;
  if (!o) { applyVillager(null); return; }
  applyVillager(null);
  setLoosePieces(false);
  // setBodyRamp repaints every body face, so it runs before the delta.
  if (o.hide) setBodyRamp(o.hide);
  for (let k = 0; k < o.idx.length; k++) {
    const f = o.idx[k], pb = k * 12, cb = k * 3;
    const r = o.C[cb] / 255, g = o.C[cb + 1] / 255, b = o.C[cb + 2] / 255;
    let oo = f * 18;
    for (const vi of TRI) {
      pos[oo] = o.P[pb + vi * 3] / 1000;
      pos[oo + 1] = o.P[pb + vi * 3 + 1] / 1000;
      pos[oo + 2] = o.P[pb + vi * 3 + 2] / 1000;
      col[oo] = r; col[oo + 1] = g; col[oo + 2] = b;
      oo += 3;
    }
  }
  basePos.set(pos);
  geo.getAttribute('position').needsUpdate = true;
  geo.getAttribute('color').needsUpdate = true;
  // The body material is shared by every design, so its spectral state is set and reset on each selection.
  const spec = o && o.spectral;
  mat.transparent = !!spec;
  mat.opacity = spec ? spec.opacity : 1;
  mat.depthWrite = !spec;
  mat.blending = spec && spec.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  mat.needsUpdate = true;

  const line = o.line || 'orc';
  const list = { orc: D.orcs, undead: D.undead, class: D.classes, atronach: D.atronachs, beast: D.beasts, daedra: D.daedra }[line];
  const idx = (list || []).findIndex((x) => x.id === o.id);
  if (idx >= 0 && pieceTables[line]) showPieces(pieceTables[line], idx);
  shownLine = idx >= 0 ? line : null;
  shownIdx = idx;
  shownDesign = o;
  // Pass the design, not null: null leaves the drape control where the user put it, so an animal would wear that
  // garment.
  applyVillagerDrape(o);
}

function applyUndead(u) {
  applyOrc(u ? { ...u, line: 'undead' } : null);
}
{
  const sel = document.getElementById('daedra');
  if (sel) {
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'daedra: none (bare rig)';
    sel.appendChild(none);
    for (const dd of D.daedra || []) {
      const opt = document.createElement('option');
      opt.value = String(dd.id);
      opt.textContent = dd.name + '  (lvl ' + dd.level + ')';
      sel.appendChild(opt);
    }
    sel.onchange = () => {
      const dd = (D.daedra || []).find((x) => String(x.id) === sel.value) || null;
      for (const other of ['orc', 'undead', 'villager', 'classes', 'atronach', 'beast', 'daedra']) {
        const o = document.getElementById(other);
        if (o) o.value = '';
      }
      applyOrc(dd ? { ...dd, line: 'daedra' } : null);
      const hud = document.getElementById('hud');
      if (hud && dd) hud.textContent = dd.name + ' \u00b7 level ' + dd.level + ' \u00b7 ' + dd.damage[0] + '-' + dd.damage[1] + ' damage';
    };
  }
}
{
  const sel = document.getElementById('beast');
  if (sel) {
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'beast: none (bare rig)';
    sel.appendChild(none);
    for (const bst of D.beasts || []) {
      const opt = document.createElement('option');
      opt.value = String(bst.id);
      opt.textContent = bst.name + '  (lvl ' + bst.level + ')';
      sel.appendChild(opt);
    }
    sel.onchange = () => {
      const bst = (D.beasts || []).find((x) => String(x.id) === sel.value) || null;
      for (const other of ['orc', 'undead', 'villager', 'classes', 'atronach', 'daedra']) {
        const o = document.getElementById(other);
        if (o) o.value = '';
      }
      applyOrc(bst ? { ...bst, line: 'beast' } : null);
      const hud = document.getElementById('hud');
      if (hud && bst) hud.textContent = bst.name + ' \u00b7 level ' + bst.level + ' \u00b7 ' + bst.damage[0] + '-' + bst.damage[1] + ' damage';
    };
  }
}
{
  const sel = document.getElementById('atronach');
  if (sel) {
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'atronach: none (bare rig)';
    sel.appendChild(none);
    for (const a of D.atronachs || []) {
      const opt = document.createElement('option');
      opt.value = String(a.id);
      opt.textContent = a.name;
      sel.appendChild(opt);
    }
    sel.onchange = () => {
      const a = (D.atronachs || []).find((x) => String(x.id) === sel.value) || null;
      for (const other of ['orc', 'undead', 'villager', 'classes', 'beast', 'daedra']) {
        const o = document.getElementById(other);
        if (o) o.value = '';
      }
      applyOrc(a ? { ...a, line: 'atronach' } : null);
      const hud = document.getElementById('hud');
      if (hud && a) hud.textContent = a.name + ' \u00b7 level 16 \u00b7 5-15 damage (all four are)';
    };
  }
}
{
  const sel = document.getElementById('classes');
  if (sel) {
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'class: none (bare rig)';
    sel.appendChild(none);
    for (const c of D.classes || []) {
      const opt = document.createElement('option');
      opt.value = String(c.id);
      opt.textContent = c.name + '  (scales)';
      sel.appendChild(opt);
    }
    sel.onchange = () => {
      const c = (D.classes || []).find((x) => String(x.id) === sel.value) || null;
      for (const other of ['orc', 'undead', 'villager', 'atronach', 'beast', 'daedra']) {
        const o = document.getElementById(other);
        if (o) o.value = '';
      }
      applyOrc(c ? { ...c, line: 'class' } : null);
      const hud = document.getElementById('hud');
      if (hud && c) hud.textContent = c.name + ' \u00b7 scales to the player';
    };
  }
}
{
  const sel = document.getElementById('undead');
  if (sel) {
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'undead: none (bare rig)';
    sel.appendChild(none);
    for (const u of D.undead || []) {
      const opt = document.createElement('option');
      opt.value = String(u.id);
      opt.textContent = u.name + '  (lvl ' + u.level + ', ' + u.damage[0] + '-' + u.damage[1] + ')';
      sel.appendChild(opt);
    }
    sel.onchange = () => {
      const u = (D.undead || []).find((x) => String(x.id) === sel.value) || null;
      for (const other of ['orc', 'villager', 'classes', 'atronach', 'beast', 'daedra']) {
        const o = document.getElementById(other);
        if (o) o.value = '';
      }
      applyUndead(u);
      const hud = document.getElementById('hud');
      if (hud && u) hud.textContent = u.name + ' \u00b7 level ' + u.level + ' \u00b7 ' + u.damage[0] + '-' + u.damage[1] + ' damage';
    };
  }
}
{
  const sel = document.getElementById('orc');
  if (sel) {
    const none = document.createElement('option');
    none.value = ''; none.textContent = 'orc: none (bare rig)';
    sel.appendChild(none);
    for (const o of (D.orcs || [])) {
      const opt = document.createElement('option');
      opt.value = String(o.id);
      opt.textContent = o.name + '  (lvl ' + o.level + ', ' + o.damage[0] + '-' + o.damage[1] + ' dmg)';
      sel.appendChild(opt);
    }
    sel.onchange = () => {
      const o = (D.orcs || []).find((x) => String(x.id) === sel.value) || null;
      const vsel = document.getElementById('villager');
      if (o && vsel) vsel.value = '';
      applyOrc(o);
      const hud = document.getElementById('hud');
      if (hud) hud.textContent = o
        ? o.name + ' \u00b7 MobileType ' + o.id + ' \u00b7 lvl ' + o.level + ' \u00b7 ' + o.damage[0] + '-' + o.damage[1] + ' dmg \u00b7 weapon tier ' + o.weaponTier
        : 'NEUTRAL POSE prototype \u00b7 drag to rotate \u00b7 pinch to zoom';
    };
  }
}

{
  const sel = document.getElementById('villager');
  const none = document.createElement('option');
  none.value = ''; none.textContent = 'villager: none (bare rig)';
  sel.appendChild(none);
  const byRace = {};
  for (const v of (D.villagers || [])) (byRace[v.race] ||= []).push(v);
  for (const [race, list] of Object.entries(byRace)) {
    const g = document.createElement('optgroup');
    g.label = race;
    for (const v of list) {
      const o = document.createElement('option');
      o.value = String(v.archive);
      o.textContent = v.archive + '  ' + v.name + '  (' + v.gender + ', ' + v.build + ')';
      g.appendChild(o);
    }
    sel.appendChild(g);
  }
  sel.onchange = () => {
    const v = (D.villagers || []).find((x) => String(x.archive) === sel.value) || null;
    if (v) { const osel = document.getElementById('orc'); if (osel) osel.value = ''; applyOrc(null); }
    applyVillager(v);
    const hud = document.getElementById('hud');
    if (hud) hud.textContent = v
      ? v.name + ' \u00b7 ' + v.race + ' ' + v.gender + ' \u00b7 archive ' + v.archive + ' \u00b7 ' + v.build + ' build'
      : 'NEUTRAL POSE prototype \u00b7 drag to rotate \u00b7 pinch to zoom';
  };
}
const { hipY, shoulderY, kneeY, elbowY, wristY, armRootX, ankleY } = ACTX;
let gaitIx = 0, wt = 0;
const armTune = { pitch: 0, spread: 0, elbow: 0, hand: 0, handPitch: 0, handYaw: 0 };
function poseArms(T) {
  const P = T.pos, B = T.base, VG = T.vgrp;
  const held = !!T.held;
  for (let i=0;i<VG.length;i++) { const g = VG[i], o = i*3;
    if (g === 2 || g === 3) {
      // Joint gates read the rest y (by), because the pitch changes y and a moved vertex must not change joints.
      let x = B[o], y = B[o+1], z = B[o+2]; const by = y, rootX = armRootX[g], mir = g === 2 ? -1 : 1;
      const wpx = g === 2 ? -D.armX : D.armX;
      if (armTune.hand      && (held || by < wristY)) [x,z] = rotY(x, z, wpx, 0, mir * armTune.hand);
      if (armTune.handPitch && (held || by < wristY)) [y,z] = rotX(y, z, wristY, armTune.handPitch);
      if (armTune.handYaw   && (held || by < wristY)) [x,y] = rotZ(x, y, wpx, wristY, mir * armTune.handYaw);
      if (armTune.elbow  && (held || by < elbowY)) [y,z] = rotX(y, z, elbowY, -armTune.elbow);
      if (armTune.pitch)  [y,z] = rotX(y, z, shoulderY, armTune.pitch);
      if (armTune.spread) [x,y] = rotZ(x, y, rootX, shoulderY, mir * armTune.spread);
      P[o]=x; P[o+1]=y; P[o+2]=z;
    } else { P[o]=B[o]; P[o+1]=B[o+1]; P[o+2]=B[o+2]; }
  }
  T.geo.attributes.position.needsUpdate = true;
}
const animateTarget = (T, wt, L, bob, pose, moving) => { animateTargetCore(ACTX, T, wt, L, bob, pose, moving); T.geo.attributes.position.needsUpdate = true; T.dirty = false; };
let ambientT = 0; const GAITS = [null, WALK, RUN];
const POSE_NAMES = ['none', ...Object.keys(D.poses || {})];
let poseIx = 0;
const curPose = () => (poseIx ? D.poses[POSE_NAMES[poseIx]] : null);
let atk = null;

let shownLine = null;
let shownIdx = -1;
let shownDesign = null;
let beastAtk = null;
const fireBeastAttack = (design) => {
  if (!design || !design.attack) return false;
  beastAtk = { kind: design.attack, t: 0, dur: 0.62, hit: hitPointOf(design.attackFrames) };
  return true;
};
let wm = null;
let liveSpeed = 50;
const BOW_ANCHOR_U = 0.50;
const machineFrames = () => (wm.isBow ? BOW_NUM_FRAMES : MELEE_NUM_FRAMES)[wm.state] ?? 5;
const machineClipU = () => {
  if (!wm || wm.state === 'Idle') return null;
  const tick = wm.isBow ? CLASSIC_UPDATE_INTERVAL : getMeleeWeaponAnimTime(liveSpeed);
  if (wm.isBow) {
    if (wm.state === 'StrikeUp') return Math.min(BOW_ANCHOR_U, ((Math.min(wm.frame, 3)) + Math.min(wm.acc / tick, 1)) / 3 * BOW_ANCHOR_U);
    return Math.min(0.9999, BOW_ANCHOR_U + ((wm.frame - 3) + wm.acc / tick) / 3 * (1 - BOW_ANCHOR_U));
  }
  return Math.min(0.9999, (wm.frame + wm.acc / tick) / machineFrames());
};
const ZERO_ARM = { sw: 0, bd: 0, spread: 0, handRoll: 0, handPitch: 0, handYaw: 0 };
function effectivePose() {
  const base = curPose();
  if (!atk) return base;
  const d = sampleClip(atk.clip, atk.t);
  if (!d) { atk = null; return base; }
  const b = base || { lean: 0, armL: ZERO_ARM, armR: ZERO_ARM };
  const limb = (k, zero) => { const has = b[k] || d[k]; if (!has) return b[k]; const o = { ...(b[k] || zero) }; const dd = d[k]; if (dd) for (const c in dd) o[c] = (o[c] || 0) + dd[c]; return o; };
  return { ...b, gaitArm: 0, gaitElbow: 0, runElbow: 0,
    lean: (b.lean || 0) + (d.lean || 0), twist: (b.twist || 0) + (d.twist || 0), headPitch: (b.headPitch || 0) + (d.headPitch || 0),
    rootX: (b.rootX || 0) + (d.rootX || 0), rootY: (b.rootY || 0) + (d.rootY || 0), rootZ: (b.rootZ || 0) + (d.rootZ || 0),
    armL: limb('armL', ZERO_ARM), armR: limb('armR', ZERO_ARM),
    legL: limb('legL', { sw: 0, bd: 0 }), legR: limb('legR', { sw: 0, bd: 0 }) };
}
function animate(dt) {
  // The weapon machine clock runs every frame so cooldowns expire while idle.
  if (wm) {
    const evs = machineStep(wm, dt, liveSpeed);
    for (const e of evs) {
      if (e === 'hit') { swordInfo.textContent = 'HIT (frame ' + (wm.isBow ? HIT_FRAME_BOW : HIT_FRAME_MELEE) + ')';
        if (wm.isBow && arrowMesh.visible) {
          let hx=0,hy=0,hz=0,hn=0,tx=0,ty=0,tz=0,tn=0;
          for (let i=0;i<arrowT.vgrp.length;i++){ const by=arrowT.base[i*3+1];
            if (Math.hypot(arrowT.base[i*3]+0.235,by-0.594,arrowT.base[i*3+2])<0.03){hx+=arrowT.pos[i*3];hy+=arrowT.pos[i*3+1];hz+=arrowT.pos[i*3+2];hn++;}
            if (by>1.02){tx+=arrowT.pos[i*3];ty+=arrowT.pos[i*3+1];tz+=arrowT.pos[i*3+2];tn++;} }
          const dir=[hx/hn-tx/tn, hy/hn-ty/tn, hz/hn-tz/tn]; const L=Math.hypot(...dir);
          arrowFlight = { dir: [dir[0]/L, dir[1]/L, dir[2]/L], d: 0, snap: arrowT.pos.slice() };
        } }
      if (e === 'bowSound') swordInfo.textContent = 'loose (sound frame ' + BOW_SOUND_FRAME + ')';
      if (e === 'undraw') swordInfo.textContent = 'held past ' + MAX_BOW_HELD_DRAWN_SECONDS + 's: un-drawn';
      if (e === 'done') swordInfo.textContent = wm.isBow ? ('cooldown ' + getBowCooldownTime(liveSpeed).toFixed(2) + 's') : '';
    }
    if (atk && !atk.free) { const u = machineClipU(); if (u === null) atk = null; else atk.t = u * atk.clip.dur; }
    if (atk && atk.free) { atk.t += dt; if (atk.t >= atk.clip.dur) atk = null; }
  } else if (atk) { atk.t += dt; if (atk.t >= atk.clip.dur) atk = null; }

  if (beastAtk) {
    beastAtk.t += dt;
    if (beastAtk.t >= beastAtk.dur) beastAtk = null;
  }
  {
    const line = shownLine;
    const table = line && pieceTables[line];
    const idx = shownIdx;
    const m = table && idx >= 0 ? table[idx] : null;
    if (m) {
      const p = beastAtk
        ? beastAttackPose(beastAtk.kind, beastAtk.t / beastAtk.dur, beastAtk.hit)
        : { z: 0, y: 0, pitch: 0, roll: 0 };
      if (m.stingPoses) {
        const u = beastAtk ? Math.min(1, beastAtk.t / beastAtk.dur) : 0;
        const hitAt = beastAtk ? beastAtk.hit : 0.45;
        const thrown = u <= hitAt ? (hitAt ? u / hitAt : 0) : 1 - (u - hitAt) / Math.max(0.05, 1 - hitAt);
        const k = Math.max(0, Math.min(m.stingPoses.length - 1, Math.round(thrown * (m.stingPoses.length - 1))));
        m.stingPoses.forEach((mesh, j) => (mesh.visible = j === k));
      }
      for (const k of ['beast', 'arachnid', 'fish', 'wings', 'beastTail']) {
        const mesh = m[k];
        if (!mesh) continue;
        mesh.position.z = p.z;
        mesh.position.y = -D.cy + p.y;
        mesh.rotation.x = p.pitch;
        mesh.rotation.z = p.roll;
      }
      if (m.stingPoses) {
        for (const mesh of m.stingPoses) {
          mesh.position.z = p.z;
          mesh.position.y = -D.cy + p.y;
          mesh.rotation.x = p.pitch;
          mesh.rotation.z = p.roll;
        }
      }
    }
  }
  if (arrowFlight) {
    arrowFlight.d += MISSILE_SPEED * dt;
    const { dir, d, snap } = arrowFlight;
    for (let i = 0; i < arrowT.pos.length; i += 3) { arrowT.pos[i] = snap[i] + dir[0]*d; arrowT.pos[i+1] = snap[i+1] + dir[1]*d; arrowT.pos[i+2] = snap[i+2] + dir[2]*d; }
    arrowT.dirty = true;
    if (d > ARROW_RANGE) { arrowFlight = null; arrowHidden = true; arrowVisible(); }
  }
  const L = GAITS[gaitIx];
  const pose = effectivePose();
  if (L) {
    wt += dt * L.cadence;
    const bob = L.bobAmp * Math.sin(wt*2);
    for (const T of animTargets) { if (T === arrowT && arrowFlight) continue; animateTarget(T, wt, L, bob, pose, true); }
    stepDrapeCloth(wt, 1, bob, L);
  } else if (poseIx || atk) {
    ambientT += dt * 1.4;
    for (const T of animTargets) { if (T === arrowT && arrowFlight) continue; animateTarget(T, 0, POSE_L, 0, pose, false); }
    stepDrapeCloth(ambientT, 0.10, 0, WALK);
  } else {
    ambientT += dt * 1.4;
    for (const T of animTargets) poseArms(T);
    stepDrapeCloth(ambientT, 0.10, 0, WALK);
  }
}

let yaw = 0.5, pitch = 0.15, dist = D.h * 2.1, autospin = true;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, true);
  const rw = Math.max(1, Math.round(w / pixel)), rh = Math.max(1, Math.round(h / pixel));
  rt.setSize(rw, rh); postMat.uniforms.res.value.set(rw, rh);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const pxrowEl = document.getElementById('pxrow'), tunerTab = document.getElementById('tunertab');
tunerTab.onclick = () => { const open = pxrowEl.classList.toggle('open'); tunerTab.innerHTML = 'tuners ' + (open ? '&#9660;' : '&#9650;'); };
const pxLab = document.getElementById('pxlab'), cdLab = document.getElementById('cdlab');
const wireArm=(id,key,scale)=>{const el=document.getElementById(id),lab=document.getElementById(id+'_lab'),name=lab.textContent.split(':')[0];el.addEventListener('input',e=>{armTune[key]=(+e.target.value)/100*scale;lab.textContent=name+': '+e.target.value;});};
wireArm('ap','pitch',0.9); wireArm('as','spread',0.7); wireArm('ae','elbow',1.6); wireArm('ah','hand',Math.PI);
wireArm('ahp','handPitch',1.3); wireArm('ahy','handYaw',1.0);
const wireSword = (id, key, scale, fmt) => { const el = document.getElementById(id), lab = document.getElementById(id + '_lab'), name = lab.textContent.split(':')[0];
  el.addEventListener('input', (e) => { swordFit[key] = (+e.target.value) / 100 * scale; applySwordFit(); lab.innerHTML = name + ': ' + fmt(swordFit[key]); }); };
wireSword('sp', 'pitch', Math.PI / 4, (v) => Math.round(v * 180 / Math.PI) + '&deg;');
wireSword('sf', 'dz', 0.12, (v) => v.toFixed(3));
wireSword('su', 'dy', 0.12, (v) => v.toFixed(3));
document.getElementById('px').addEventListener('input', (e) => { pixel = +e.target.value; pxLab.textContent = pixel <= 1 ? 'pixelize: off' : 'pixelize: ' + pixel + 'x'; resize(); });
document.getElementById('cd').addEventListener('input', (e) => { const v = +e.target.value; levels = v >= 9 ? 0 : Math.round(2 + (v-1) * 3); postMat.uniforms.levels.value = levels; cdLab.textContent = levels === 0 ? 'color: full' : 'color: ' + levels + ' lvl'; });

let _last = performance.now();
function frame() {
  const now = performance.now(); const dt = Math.min(0.05, (now - _last) / 1000); _last = now;
  animate(dt);
  if (autospin) yaw += 0.005;
  pitch = Math.max(-1.2, Math.min(1.2, pitch));
  dist = Math.max(D.h * 0.9, Math.min(D.h * 6, dist));
  if (fpMode) {
    const Bo = animTargets[0];
    let hx = 0, hy = 0, hz = 0, hn = 0;
    for (let i = 0; i < Bo.vgrp.length; i++) if (Bo.vgrp[i] === 0 && Bo.base[i*3+1] > 1.55) { hx += Bo.pos[i*3]; hy += Bo.pos[i*3+1]; hz += Bo.pos[i*3+2]; hn++; }
    const ex = hx/hn, ey = hy/hn - D.cy + 0.04, ez = hz/hn + 0.18;
    camera.position.set(ex, ey, ez);
    camera.lookAt(ex, ey - 0.05, ez + 1);
  } else {
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(0, 0, 0);
  }
  if (pixel <= 1 && levels === 0) { renderer.setRenderTarget(null); renderer.render(scene, camera); }
  else {
    const bgKeep = scene.background; scene.background = null;
    renderer.setClearAlpha(0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
    scene.background = bgKeep; renderer.setClearAlpha(1);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  }
  requestAnimationFrame(frame);
}
frame();

let px = 0, py = 0, drag = false, pinchD = 0;
const pts = new Map();
let gest = null;
const combatPose = () => poseIx > 0;
const gestureStart = () => {
  if (!combatPose()) return false;
  if (POSE_NAMES[poseIx] === 'rangedAim') { fireAttack('Up'); return true; }
  gest = { points: [], x: 0, y: 0, travel: 0 };
  return true;
};
const gestureMove = (dx, dy) => {
  if (!gest) return;
  // The gesture trail is a rolling window; travel is the summed path length, not the magnitude of the sum, because
  // the trail may bend.
  const now = performance.now() / 1000;
  let old = 0;
  for (const p of gest.points) {
    if (now - p.t <= MAX_GESTURE_SECONDS) break;
    old++; gest.x -= p.dx; gest.y -= p.dy; gest.travel -= p.mag;
  }
  if (old) gest.points.splice(0, old);
  const mag = Math.hypot(dx, dy);
  gest.points.push({ t: now, dx, dy, mag });
  gest.x += dx; gest.y += dy; gest.travel += mag;
  const longest = Math.max(S.clientWidth, S.clientHeight);
  if (gest.travel / longest >= ATTACK_THRESHOLD) {
    const ang = Math.atan2(-gest.y, gest.x) * 180 / Math.PI;
    fireAttack(gestureDirection(ang));
    gest = { points: [], x: 0, y: 0, travel: 0 };
  }
};
const gestureEnd = () => { gest = null; if (POSE_NAMES[poseIx] === 'rangedAim') bowRelease(); };
S.addEventListener('contextmenu', (e) => e.preventDefault());
S.addEventListener('pointerdown', (e) => {
  const swing = (e.button === 2) || (fpMode && e.button === 0);
  if (swing && gestureStart()) { pts.set(e.pointerId, [e.clientX, e.clientY]); px = e.clientX; py = e.clientY; e.target.dataset.swing = e.pointerId; return; }
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1) { drag = true; px = e.clientX; py = e.clientY; autospin = false; document.getElementById('spin').classList.remove('on'); }
});
S.addEventListener('pointermove', (e) => {
  if (!pts.has(e.pointerId)) return;
  const swinging = e.target.dataset.swing == e.pointerId;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (swinging) { gestureMove(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; return; }
  if (pts.size >= 2) {
    const [a, b] = [...pts.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinchD) dist *= pinchD / d;
    pinchD = d; drag = false; return;
  }
  if (drag) {
    yaw -= (e.clientX - px) * 0.01;
    pitch += (e.clientY - py) * 0.01;
    px = e.clientX; py = e.clientY;
  }
});
function up(e) { if (e.target.dataset.swing == e.pointerId) { delete e.target.dataset.swing; gestureEnd(); } pts.delete(e.pointerId); if (pts.size < 2) pinchD = 0; if (pts.size === 0) drag = false; }
S.addEventListener('pointerup', up); S.addEventListener('pointercancel', up);
S.addEventListener('wheel', (e) => { dist *= 1 + Math.sign(e.deltaY) * 0.1; e.preventDefault(); }, { passive: false });

document.getElementById('spin').onclick = (e) => { autospin = !autospin; e.target.classList.toggle('on', autospin); };
document.getElementById('reset').onclick = () => { yaw = 0.5; pitch = 0.15; dist = D.h * 2.1; };
document.getElementById('wire').onclick = (e) => { mat.wireframe = !mat.wireframe; e.target.classList.toggle('on', mat.wireframe); };
let bgi = 0; const bgs = [0x14141a, 0x000000, 0x808088, 0xf0f0f0];
postMat.uniforms.bg.value = new THREE.Color(bgs[0]);

for (const name of ['pauldrons','helm']) { const btn = document.getElementById(name); if (btn) btn.onclick = (e) => { const m = pieceMesh[name]; if (m) { m.visible = !m.visible; e.target.classList.toggle('on', m.visible); if (name === 'helm') syncRace(); } }; }
// PKEY is keyed by race family, as applyTone reads it through RACE_FAMILY.
document.getElementById('race').onclick = (e) => { raceIx = (raceIx+1)%RACES.length; syncRace(); e.target.textContent = 'race: '+RACES[raceIx]; const pal=(D.PALETTES||{})[PKEY[RACE_FAMILY[RACES[raceIx]]]]; if(pal) document.getElementById('tone').textContent='tone: '+pal[toneIx[RACES[raceIx]]%pal.length].name;  };
document.getElementById('tone').onclick = (e) => { const R=RACES[raceIx], pal=(D.PALETTES||{})[PKEY[RACE_FAMILY[R]]]; if(!pal)return; toneIx[R]=(toneIx[R]+1)%pal.length; applyTone(); e.target.textContent='tone: '+pal[toneIx[R]%pal.length].name; };
document.getElementById('walk').onclick = (e) => { gaitIx = (gaitIx+1)%3; e.target.textContent = ['idle','walk','run'][gaitIx]; e.target.classList.toggle('on', gaitIx>0); };
const poseBtn = document.getElementById('pose');
// A pose change clears the clip and the weapon machine, so a drawn bow does not persist over a melee stance.
const setPose = (i) => { poseIx = ((i % POSE_NAMES.length) + POSE_NAMES.length) % POSE_NAMES.length; poseBtn.textContent = 'pose: ' + POSE_NAMES[poseIx]; poseBtn.classList.toggle('on', poseIx > 0); atk = null; wm = null; arrowFlight = null; arrowHidden = false; arrowVisible(); swordInfo.textContent = ''; };
poseBtn.onclick = () => setPose(poseIx + 1);
window.__setPose = setPose;
window.__setView = (y, p, d) => { autospin = false; yaw = y; pitch = p; if (d) dist = d; };
document.getElementById('fpv').onclick = () => setFP(!fpMode);
document.getElementById('hurt').onclick = () => { fireHurt(); hurtIx = (hurtIx + 1) % HURT_DIRS.length; };
window.__setFP = (on) => setFP(!!on);
const SWORD_MATS = Object.keys(D.swordRamps || {});
let swordIx = -1;
const swordInfo = document.getElementById('swordinfo');
const setSword = (i) => {
  swordIx = i;
  const on = swordIx >= 0, name = on ? SWORD_MATS[swordIx] : null;
  for (const w of WEAPON_DEFS) if (w.mesh) w.mesh.visible = false;
  const aw = activeWpn();
  if (aw.mesh) aw.mesh.visible = on;
  document.getElementById('sword').textContent = 'sword: ' + (on ? name : 'off');
  document.getElementById('sword').classList.toggle('on', on);
  if (on) {
    const aw2 = activeWpn();
    aw2.mesh.userData.recolor(D.swordRamps[name]);
    const it = aw2.items[name];
    const mod = it.materialModifier >= 0 ? '+' + it.materialModifier : String(it.materialModifier);
    swordInfo.textContent = `${name} ${it.name} \u00b7 dmg ${it.minDamage}\u2013${it.maxDamage} \u00b7 mat ${mod} \u00b7 hit ${it.toHitModifier >= 0 ? '+' : ''}${it.toHitModifier} \u00b7 ${it.weightInKg.toFixed(2)}kg \u00b7 ${it.value}g \u00b7 cond ${it.maxCondition}`;
  } else swordInfo.textContent = '';
};
document.getElementById('sword').onclick = () => setSword(swordIx + 2 > SWORD_MATS.length ? -1 : swordIx + 1);
window.__setSword = setSword;
{ const sel = document.getElementById('wpn');
  for (let i = 0; i < WEAPON_DEFS.length; i++) { const o = document.createElement('option'); o.value = i; o.textContent = WEAPON_DEFS[i].name; sel.appendChild(o); }
  sel.onchange = (e) => { wpnIx = +e.target.value; applySwordFit(); setSword(swordIx); arrowVisible(); }; }
window.__setWeapon = (i) => { wpnIx = i % WEAPON_DEFS.length; document.getElementById('wpn').value = wpnIx; setSword(swordIx); arrowVisible(); };
const ATK_DIRS = ['Down', 'DownLeft', 'DownRight', 'Left', 'Right', 'Up'];
let atkDirIx = 0;
document.getElementById('atkdir').onclick = (e) => { atkDirIx = (atkDirIx + 1) % ATK_DIRS.length; e.target.textContent = 'dir: ' + ATK_DIRS[atkDirIx]; };
const fireAttack = (dirOrStrike) => {

  const isBow = POSE_NAMES[poseIx] === 'rangedAim';
  if (!wm || wm.isBow !== isBow) wm = createWeaponMachine(isBow);
  if (isBow) {
    if (machineAttack(wm, 'StrikeUp')) { atk = { clip: D.attacksRanged.Release, t: 0 }; swordInfo.textContent = 'drawing...'; arrowFlight = null; arrowHidden = false; arrowVisible(); }
    else if (wm.now < wm.cooldownUntil) swordInfo.textContent = 'bow cooldown';
    return;
  }
  const name = D.dirToStrike[dirOrStrike] || dirOrStrike;
  const table = POSE_NAMES[poseIx] === 'melee2H' ? D.attacks2H : (POSE_NAMES[poseIx] === 'fpMelee1H' ? D.attacksFP : D.attacks);
  const clip = table[name];
  if (clip && machineAttack(wm, name)) atk = { clip, t: 0 };
};
const bowRelease = () => { if (wm && wm.isBow && wm.state === 'StrikeUp') { machineAttack(wm, 'StrikeDown'); swordInfo.textContent = 'loose!'; } };
window.__bowRelease = bowRelease;
const HURT_DIRS = ['HurtFront', 'HurtLeft', 'HurtBack', 'HurtRight'];
let hurtIx = 0;
const fireHurt = (name) => { const clip = D.reactions[name || HURT_DIRS[hurtIx]]; if (clip) { atk = { clip, t: 0, free: true }; swordInfo.textContent = (name || HURT_DIRS[hurtIx]); } };
window.__hurt = fireHurt;
window.__bowCancel = () => { if (wm && machineCancelBowDraw(wm)) { atk = null; swordInfo.textContent = 'un-drawn'; } };
window.__setSpeed = (v) => { liveSpeed = v; document.getElementById('spdv').textContent = 'SPD ' + v; };
document.getElementById('strike').onclick = () => {
  if (fireBeastAttack(shownDesign)) {
    const si = document.getElementById('swordinfo');
    if (si) si.textContent = shownDesign.name + ' \u00b7 ' + shownDesign.attack;
    return;
  }
  return oldStrike();
};
const oldStrike = () => { if (POSE_NAMES[poseIx] === 'rangedAim') return; fireAttack(ATK_DIRS[atkDirIx]); };
window.__attack = fireAttack;
document.getElementById('spd').oninput = (e) => window.__setSpeed(+e.target.value);
{ const sb = document.getElementById('strike');
  sb.addEventListener('pointerdown', () => { if (POSE_NAMES[poseIx] === 'rangedAim') fireAttack('Up'); });
  sb.addEventListener('pointerup', () => { if (POSE_NAMES[poseIx] === 'rangedAim') bowRelease(); }); }
document.getElementById('bg').onclick = () => { bgi = (bgi + 1) % bgs.length; scene.background = new THREE.Color(bgs[bgi]); postMat.uniforms.bg.value = new THREE.Color(bgs[bgi]); };
document.getElementById('drape').onclick = (e) => { drapeIx = (drapeIx+1) % DRAPES.length; setDrape(); e.target.textContent = 'drape: ' + DRAPES[drapeIx]; };
