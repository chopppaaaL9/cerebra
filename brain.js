/* Cerebra: procedural 3D brain with a holographic HUD.
   Coordinates: x = right(+)/left(-), y = superior(+), z = anterior(+). 1 unit ≈ 75 mm. */
{
const R = window.R, CATS = window.CATS;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- extra knowledge entries used by the 3D model ---------- */
R.cst = R.cst || { n: "Corticospinal tract", s: "Corticospinal tr.", a: "Pyramidal tract", c: "wm",
  d: "The principal descending pathway for skilled voluntary movement, running from the cerebral cortex to the spinal cord.",
  loc: "Arises mainly from the precentral gyrus (BA4), premotor/SMA (BA6) and the postcentral gyrus; descends through the corona radiata, the posterior limb of the internal capsule, the middle three-fifths of the crus cerebri, the basilar pons (broken into fascicles by pontine nuclei) and the medullary pyramid. About 85–90% of fibres cross in the pyramidal decussation to form the lateral corticospinal tract; the rest descend uncrossed as the anterior corticospinal tract.",
  fn: "Fractionated, skilled movement of the distal limbs (especially the hand), via direct monosynaptic contacts on alpha motor neurons (in primates) and through spinal interneurons. Also modulates sensory transmission in the dorsal horn.",
  conn: "Upper motor neurons (including giant Betz cells of layer V) → lower motor neurons in the ventral horn (lamina IX) and interneurons (laminae IV–VIII). Collaterals to striatum, thalamus, red nucleus, pontine nuclei and the dorsal column nuclei.",
  bs: "Lenticulostriate branches of the MCA and the anterior choroidal artery (internal capsule); paramedian basilar branches (pons); anterior spinal artery (pyramids).",
  cl: "Upper motor neuron syndrome: contralateral weakness (above the decussation), spasticity, hyperreflexia, clonus and an extensor plantar response (Babinski sign). Internal capsule lacunar infarct gives pure motor hemiparesis. Medial medullary syndrome: contralateral hemiparesis with ipsilateral tongue deviation (CN XII).",
  ph: "About 1 million axons per pyramid; roughly 3% arise from Betz cells. Myelination continues into the second year of life, which is why the Babinski sign is normal in infants.",
  rel: ["precentral", "ic_post", "crus", "pons", "pyramid", "pyr_decuss", "corona"] };
R.cord = R.cord || { n: "Spinal cord (cervical)", s: "Spinal cord", a: "Medulla spinalis", c: "bs",
  d: "The caudal continuation of the medulla below the foramen magnum, shown here as its upper cervical segments.",
  loc: "Begins at the level of the foramen magnum / first cervical rootlets, just below the pyramidal decussation; the cervical enlargement (C5–T1) supplies the upper limbs.",
  fn: "Conducts ascending sensory and descending motor tracts and contains segmental reflex circuits and central pattern generators.",
  conn: "Dorsal columns (fasciculus gracilis and cuneatus) ascend to the dorsal column nuclei; spinothalamic and spinocerebellar tracts ascend; lateral and anterior corticospinal, rubrospinal, reticulospinal and vestibulospinal tracts descend.",
  bs: "Anterior spinal artery (anterior two-thirds) and paired posterior spinal arteries (dorsal columns), reinforced by radicular arteries.",
  cl: "Brown-Séquard hemisection: ipsilateral weakness and loss of proprioception, contralateral loss of pain and temperature. Central cord syndrome after hyperextension injury affects the arms more than the legs.",
  ph: "Grey matter is organised into Rexed laminae I–X; the ventral horn contains somatotopically arranged motor pools.",
  rel: ["cst", "medulla", "pyr_decuss", "asa"] };

/* ---------- math helpers ---------- */
const PI = Math.PI;
const ss = (e0, e1, x) => { let t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const gs = (x, w) => Math.exp(-(x / w) * (x / w));
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
let rs = 1234567;
const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;

// 3D simplex noise (Gustavson)
const NZ = (() => {
  const g = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const p = []; for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const perm = new Uint8Array(512); for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const F3 = 1 / 3, G3 = 1 / 6;
  return (x, y, z) => {
    const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
    const t = (i + j + k) * G3, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (x0 >= z0) { i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
    else { if (y0 < z0) { i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (x0 < z0) { i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; } }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3, x2 = x0 - i2 + 2*G3, y2 = y0 - j2 + 2*G3, z2 = z0 - k2 + 2*G3, x3 = x0 - 1 + 3*G3, y3 = y0 - 1 + 3*G3, z3 = z0 - 1 + 3*G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    const c = (gi, xx, yy, zz) => { let tt = 0.6 - xx*xx - yy*yy - zz*zz; if (tt < 0) return 0; tt *= tt; const q = g[gi]; return tt * tt * (q[0]*xx + q[1]*yy + q[2]*zz); };
    return 32 * (c(perm[ii+perm[jj+perm[kk]]] % 12, x0, y0, z0) + c(perm[ii+i1+perm[jj+j1+perm[kk+k1]]] % 12, x1, y1, z1)
      + c(perm[ii+i2+perm[jj+j2+perm[kk+k2]]] % 12, x2, y2, z2) + c(perm[ii+1+perm[jj+1+perm[kk+1]]] % 12, x3, y3, z3));
  };
})();

/* ---------- region index ---------- */
const IDS = Object.keys(R);
const IDX = {}; IDS.forEach((k, i) => IDX[k] = i);
const ix = id => id == null ? -1 : (IDX[id] ?? -1);

const CAT_HUE = { fr: 205, pa: 42, te: 130, oc: 345, li: 285, di: 25, th: 15, bg: 55, wm: 190, vt: 215, bs: 165, cb: 320, cn: 60, en: 300, ar: 0, su: 180, ba: 0, cx: 260, so: 95, bn: 140, sc: 175, fn: 50, me: 230, pn: 75, mc: 300, nm: 270 };
const hsl = (h, s, l) => { const c = new THREE.Color(); c.setHSL(((h % 360) + 360) % 360 / 360, s, l); return c; };
const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
const RCOL = {};
IDS.forEach(id => { const c = R[id].c; RCOL[id] = c === 'ba' ? hsl(hash(id) * 47, 0.75, 0.55) : hsl((CAT_HUE[c] ?? hash(c) % 360) + (hash(id) % 40) - 20, 0.62, 0.42 + (hash(id) % 20) / 100); });

/* ---------- state ---------- */
const S = { mode: 0, deep: false, act: true, rot: true, labels: true, explode: 0, focus: false, cut: false, peel: 0, iso: null, splitCur: 0, splitT: 0, lowq: false, bgLight: false, autoLight: false, sel: null, hov: null, slice: '', slicePos: 0.1, hemiL: true, hemiR: true,
  layers: { cortex: true, deep: true, vent: true, hind: true, art: true, cn: true, so: false, tract: true, func: false, mening: false } };
const MOBILE = Math.min(innerWidth, innerHeight) < 700 || /Mobi|Android/i.test(navigator.userAgent);

/* ---------- boot log ---------- */
const blog = $('blog');
const log = (t) => { const d = document.createElement('div'); d.textContent = t; blog.appendChild(d); while (blog.children.length > 8) blog.firstChild.remove(); };
const prog = (p, t) => { $('bar').firstElementChild.style.width = (p * 100).toFixed(0) + '%'; $('bp').textContent = (p * 100).toFixed(0) + '%'; if (t) $('bstep').textContent = t; };
const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const fail = (m) => { const e = $('err'); e.style.display = 'block'; e.textContent = m; };

if (!window.THREE || !THREE.OrbitControls || !THREE.EffectComposer) { fail('The 3D engine could not load. Check your connection and reload the page.'); throw new Error('three missing'); }

/* ---------- renderer & scene ---------- */
const canvas = $('gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { fail('WebGL is not available in this browser, so the 3D brain cannot be drawn.'); throw e; }
const DPR_MAX = Math.min(devicePixelRatio || 1, MOBILE ? 1.0 : 1.25);
let DPR = DPR_MAX;
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02070d);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.05, 60);
const HOME = { pos: new THREE.Vector3(3.6, 1.3, 3.4), tgt: new THREE.Vector3(0, -0.3, 0) };
camera.position.copy(HOME.pos);
const controls = new THREE.OrbitControls(camera, canvas);
controls.target.copy(HOME.tgt);
controls.enableDamping = true; controls.dampingFactor = 0.07;
controls.minDistance = 1.1; controls.maxDistance = 11;
controls.autoRotate = true; controls.autoRotateSpeed = 0.55;
controls.update();

let composer, bloom;
{
  const w = innerWidth, h = innerHeight;
  let rt;
  if (renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget) {
    rt = new THREE.WebGLMultisampleRenderTarget(w * DPR, h * DPR, { format: THREE.RGBAFormat });
    rt.samples = MOBILE ? 2 : 4;
  }
  composer = new THREE.EffectComposer(renderer, rt);
  composer.setPixelRatio(DPR);
  composer.setSize(w, h);
  composer.addPass(new THREE.RenderPass(scene, camera));
  bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w * DPR * 0.5, h * DPR * 0.5), 0.95, 0.55, 0.08);
  composer.addPass(bloom);
  composer.addPass(new THREE.ShaderPass(THREE.CopyShader));   // final pass so bloom can be switched off without losing the MSAA target
}

/* ---------- shared uniforms & material ---------- */
const U = {
  uTime: { value: 0 }, uMode: { value: 0 }, uReveal: { value: 0 }, uGain: { value: 0.7 },
  uAct: { value: 1 }, uDeep: { value: 0 }, uHasSel: { value: 0 }, uSelCol: { value: new THREE.Color(1.0, 0.42, 0.12) },
  uPathCol: { value: new THREE.Color(0.45, 1.0, 0.55) }, uHL: { value: null }, uIso: { value: 0 },
  uPal: { value: null }, uFocusOn: { value: 0 }, uCutOn: { value: 0 }, uCutC: { value: new THREE.Vector3() }, uCutR: { value: 0.55 },
  uTerOn: { value: 0 }, uTerIso: { value: -1 }, uT0: { value: new THREE.Color(0x3fa9ff) }, uT1: { value: new THREE.Color(0xff5a4d) }, uT2: { value: new THREE.Color(0xffd23f) }
};
// highlight lookup: one texel per structure. R = selected, G = pathway step, B = hover
const HLN = 1024;   // highlight texture width = maximum number of structures
const HLD = new Uint8Array(HLN * 4);
const HLT = new THREE.DataTexture(HLD, HLN, 1, THREE.RGBAFormat);
HLT.needsUpdate = true; U.uHL.value = HLT;
const HLTOUCH = [[], [], [], []];
function hlSet(ch, pairs) {
  const t = HLTOUCH[ch]; for (let j = 0; j < t.length; j++) HLD[t[j] * 4 + ch] = 0; t.length = 0;
  for (const [id, v] of pairs) { const k = IDX[id]; if (k != null && k < HLN) { HLD[k * 4 + ch] = v; t.push(k); } }
  HLT.needsUpdate = true;
}
// per-structure palette: RGB = colour of the active colour mode, A = visibility (255 normal, 0 hidden by peel, low = ghosted by legend isolation)
const PALD = new Uint8Array(HLN * 4).fill(255);
const PALT = new THREE.DataTexture(PALD, HLN, 1, THREE.RGBAFormat);
PALT.needsUpdate = true; U.uPal.value = PALT;
const HLGLSL = `uniform sampler2D uHL;
vec4 L(float id){ return id < -0.5 ? vec4(0.0) : texture2D(uHL, vec2((id + 0.5) / 1024.0, 0.5)); }
uniform sampler2D uPal;
vec4 PL(float id){ return id < -0.5 ? vec4(0.4, 0.4, 0.42, 1.0) : texture2D(uPal, vec2((id + 0.5) / 1024.0, 0.5)); }
const float CUT_EPS = 0.02;`;
const VS = `
#include <common>
#include <clipping_planes_pars_vertex>
attribute float rid; attribute float sid; attribute float bid; attribute float dep; attribute float seed; attribute vec3 acol; attribute vec3 bcol; attribute float ter;
${HLGLSL}
varying vec3 vN; varying vec3 vW; varying float vDep; varying float vSeed; varying vec3 vA; varying vec3 vB; varying float vSel; varying float vHov; varying float vPath; varying vec3 vP; varying float vVis; varying float vFoc; varying float vTer; varying float vRid;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vDep = dep; vSeed = seed; vA = acol; vB = bcol;
  vec4 h = max(max(L(rid), L(sid)), L(bid));
  vSel = h.r; vPath = h.g; vHov = h.b; vFoc = h.a;
  vec4 pl = PL(rid); vP = pl.rgb; vVis = pl.a; vTer = ter; vRid = rid;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
const FS = `
#include <common>
#include <clipping_planes_pars_fragment>
uniform float uTime, uMode, uReveal, uAct, uHasSel, uAlpha, uGhost, uCortex, uDeep, uGain, uIso, uFocusOn, uCutOn, uCutR, uTerOn, uTerIso;
uniform vec3 uTint, uTis, uSelCol, uPathCol, uCutC, uT0, uT1, uT2;
const float CUT_EPS = 0.02;
varying vec3 vN; varying vec3 vW; varying float vDep; varying float vSeed; varying vec3 vA; varying vec3 vB; varying float vSel; varying float vHov; varying float vPath; varying vec3 vP; varying float vVis; varying float vFoc; varying float vTer; varying float vRid;
void main(){
  #include <clipping_planes_fragment>
  if (vVis < 0.02) discard;
  float cutRim = 0.0;
  if (uCutOn > 0.5) {
    vec3 dv = uCutC - cameraPosition; float dl = length(dv); vec3 dn = dv / dl; vec3 rv0 = vW - cameraPosition;
    float tp = dot(rv0, dn); float q = length(rv0 - dn * tp);
    if (tp < dl - CUT_EPS) { if (q < uCutR && vSel < 0.5 && vFoc < 0.5) discard; cutRim = exp(-pow((q - uCutR) * 38.0, 2.0)); }
  }
  float rv = mix(-2.3, 1.6, uReveal);
  if (vW.y > rv) discard;
  float edge = exp(-pow((rv - vW.y) * 18.0, 2.0)) * (1.0 - step(0.999, uReveal));
  vec3 N = normalize(vN); bool front = gl_FrontFacing; if (!front) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.2);
  // cheap path: structures that are ghosted by focus / isolate / legend-isolate and not hovered, selected or on the pathway skip the expensive shading
  {
    float hi0 = max(vSel, vPath);
    bool ghosted = (uFocusOn > 0.5 && vFoc < 0.5) || vVis < 0.6 || (uIso > 0.5 && uHasSel > 0.5 && hi0 < 0.01 && uCortex < 0.5);
    if (ghosted && hi0 < 0.01 && vHov < 0.01 && uReveal > 0.999 && uCutOn < 0.5 && uTerOn < 0.5) {
      float ca = vVis;
      if (uFocusOn > 0.5) ca *= mix(0.045, 1.0, vFoc);
      vec3 cc;
      if (uMode < 0.5) {
        ca *= uAlpha * mix(1.0, 0.13, uGhost);
        if (uCortex < 0.5) ca *= mix(0.2, 0.34, uDeep) * (1.0 - uHasSel * mix(0.6, 0.74, uIso));
        else ca *= 1.0 - uIso * uHasSel * 0.25;
        cc = uTint * (0.1 + 0.5 * fres) * (front ? 1.0 : 0.35) * (1.0 - uHasSel * mix(0.5, 0.68, uIso)) * uGain * 1.4;
      } else {
        vec3 b0 = uMode < 1.5 ? uTis : (uMode < 2.5 ? vA : (uMode < 3.5 ? vB : vP));
        if (uMode > 4.5) b0 = vP;
        ca *= mix(1.0, 0.13, uGhost) * (1.0 - uIso * uHasSel * 0.3);
        cc = b0 * (0.45 + 0.4 * max(dot(N, vec3(0.45, 0.85, 0.55)), 0.0)) * (front ? 1.0 : 0.5);
      }
      if (ca < 0.012 || (uFocusOn > 0.5 && ca < 0.06)) discard;
      gl_FragColor = vec4(cc, ca); return;
    }
  }
  float act = 0.0;
  if (uAct > 0.0) {
    float sp = pow(max(0.0, sin(uTime * 1.3 + vSeed * 97.0)), 40.0) * step(0.965, fract(vSeed * 13.17));
    float wpos = -1.5 + mod(uTime * 0.55, 3.4);
    float wave = exp(-pow((vW.z + 0.15 * vW.y - wpos) * 7.0, 2.0));
    act = uAct * (sp * 1.6 + wave * 0.22) * uCortex + uAct * sp * 0.6 * (1.0 - uCortex);
    if (uMode > 0.5) act *= 0.35;
  }
  float pulse = 0.5 + 0.5 * sin(uTime * 4.0);
  float hpulse = 0.6 + 0.4 * sin(uTime * 9.0);
  float hi = max(vSel, vPath);
  float focus = 1.0 - uHasSel * (1.0 - hi) * mix(0.5, 0.68, uIso);
  vec3 col; float alpha;
  if (uMode < 0.5) {
    float crown = 1.0 - vDep;
    float lf = abs(fract(vW.y * 26.0) - 0.5); float aa = fwidth(vW.y * 26.0);
    float lines = 1.0 - smoothstep(0.0, aa * 1.5, lf - 0.5 + aa * 1.5);
    lines = smoothstep(0.5 - aa * 2.0, 0.5, lf);
    float sweep = exp(-pow((vW.y - (mod(uTime * 0.45, 3.6) - 1.9)) * 9.0, 2.0));
    col = uTint * (0.035 + 0.5 * fres + 0.13 * crown * crown) + uTint * lines * 0.14 * (0.4 + crown) + vec3(0.5, 0.9, 1.0) * sweep * 0.12;
    col *= 0.9 + 0.1 * sin(gl_FragCoord.y * 1.4 - uTime * 30.0);
    if (!front) col *= 0.35;
    col *= focus;
    col = mix(col, uPathCol * (0.4 + 0.8 * fres) * (0.7 + 0.45 * pulse), vPath * (1.0 - vSel) * 0.9);
    col = mix(col, uSelCol * (0.5 + 0.8 * fres) * (0.8 + 0.4 * pulse), vSel);
    col += vec3(0.25, 0.6, 0.8) * vHov * (0.2 + fres * 0.5) * (0.5 + hpulse);
    alpha = uAlpha * mix(1.0, 0.13, uGhost * (1.0 - hi));
    if (uCortex < 0.5) alpha *= mix(0.2, 0.27, uDeep) * (1.0 - uHasSel * (1.0 - hi) * mix(0.6, 0.74, uIso)) + hi * 0.3;
    else alpha *= 1.0 - uIso * uHasSel * (1.0 - hi) * 0.25;
  } else {
    vec3 base = uMode < 1.5 ? uTis : (uMode < 2.5 ? vA : (uMode < 3.5 ? vB : vP));
    if (uMode > 2.5 && uMode < 3.5 && vB.r + vB.g + vB.b < 0.01) base = uTis * 0.75;
    float terG = 1.0;
    if (uMode > 3.5 && uTerOn > 0.5 && vTer > -0.5) { base = vTer < 0.5 ? uT0 : (vTer < 1.5 ? uT1 : uT2); if (uTerIso > -0.5 && abs(vTer - uTerIso) > 0.5) terG = 0.12; }
    vec3 L1 = normalize(vec3(0.45, 0.85, 0.55)), L2 = normalize(vec3(-0.6, 0.15, -0.6)), L3 = normalize(vec3(0.0, -1.0, 0.2));
    float dif = max(dot(N, L1), 0.0) * 0.78 + max(dot(N, L2), 0.0) * 0.3 + max(dot(N, L3), 0.0) * 0.12 + 0.2;
    float ao = mix(1.0, 0.38, vDep);
    vec3 H = normalize(L1 + V);
    float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.28 * (1.0 - vDep);
    col = base * dif * ao + spec * vec3(1.0, 0.95, 0.9) + uTint * fres * 0.22;
    if (!front) col = base * 0.42 + vec3(0.04, 0.02, 0.02);
    col *= mix(1.0, focus, 0.7);
    col = mix(col, uPathCol * (0.45 + 0.5 * dif) + uPathCol * pulse * 0.2, vPath * 0.8 * (1.0 - vSel));
    col = mix(col, uSelCol * (0.55 + 0.5 * dif) + uSelCol * pulse * 0.25, vSel * 0.85);
    col += vec3(0.12, 0.25, 0.32) * vHov * (0.5 + hpulse);
    alpha = mix(1.0, 0.13, uGhost * (1.0 - hi)) * (1.0 - uIso * uHasSel * (1.0 - hi) * 0.3) * terG;
    if (uMode > 4.5) {
      vec3 Lt = normalize(vec3(0.35, 0.8, 0.5));
      col = vP * (0.74 + 0.26 * max(dot(N, Lt), 0.0)) + uTint * 0.0;
      col = mix(col, uPathCol * 0.85, vPath * 0.7 * (1.0 - vSel)); col = mix(col, uSelCol, vSel * 0.8);
      col += vec3(0.1, 0.2, 0.25) * vHov * hpulse;
      float rim = 1.0 - smoothstep(0.0, 0.3, ndv);
      float eb = step(0.3, fwidth(vRid));
      col = mix(col, vec3(0.07, 0.09, 0.12), clamp(rim * 0.9 + eb * 0.8, 0.0, 1.0));
    }
  }
  col += uTint * act * 1.3 + vec3(1.0) * act * 0.25;
  col += uTint * edge * 3.0 + vec3(1.0) * edge;
  if (uMode < 0.5) col *= uGain * 1.4 * mix(1.0, mix(0.7, 1.0, max(hi, uCortex)), uDeep);
  col += vec3(0.3, 0.8, 1.0) * cutRim * 0.5;
  alpha *= vVis;
  if (uFocusOn > 0.5) alpha *= mix(0.045, 1.0, vFoc);
  gl_FragColor = vec4(col, alpha);
}`;
const MATS = [];
function makeMat(o) {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, {
      uTint: { value: new THREE.Color(o.tint || 0x39e1ff) }, uTis: { value: new THREE.Color(o.tis || 0xc9a49c) },
      uAlpha: { value: o.alpha ?? 0.9 }, uGhost: { value: 0 }, uCortex: { value: o.cortex ? 1 : 0 }
    }),
    vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, clipping: true, extensions: { derivatives: true }
  });
  m.userData = o; MATS.push(m); return m;
}
// line material for tracts (always glowing)
const LMATS = [];
function makeLineMat(tint) {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uTint: { value: new THREE.Color(tint) }, uAlpha: { value: 0.75 } }),
    vertexShader: `#include <common>
#include <clipping_planes_pars_vertex>
attribute float rid; attribute float tt; attribute float seed; ${HLGLSL} varying float vT; varying float vS; varying float vSel; varying float vHov; varying float vY; varying vec3 vW; varying vec3 vP; varying float vVis; varying float vFoc;
void main(){ vT = tt; vS = seed; vec4 h = L(rid); vSel = max(h.r, h.g); vHov = h.b; vFoc = h.a; vec4 pl = PL(rid); vP = pl.rgb; vVis = pl.a;
 vec4 wp = modelMatrix * vec4(position,1.0); vY = wp.y; vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
 #include <clipping_planes_vertex>
}`,
    fragmentShader: `#include <common>
#include <clipping_planes_pars_fragment>
uniform float uTime, uAlpha, uHasSel, uReveal, uAct, uDeep, uGain, uIso, uMode, uFocusOn, uCutOn, uCutR; uniform vec3 uTint, uSelCol, uCutC; varying float vT; varying float vS; varying float vSel; varying float vHov; varying float vY; varying vec3 vW; varying vec3 vP; varying float vVis; varying float vFoc;
void main(){
 #include <clipping_planes_fragment>
 if (vVis < 0.02) discard;
 if (uCutOn > 0.5) { vec3 dv = uCutC - cameraPosition; float dl = length(dv); vec3 dn = dv / dl; vec3 rv0 = vW - cameraPosition; float tp = dot(rv0, dn); if (tp < dl - 0.02 && length(rv0 - dn * tp) < uCutR && vSel < 0.5 && vFoc < 0.5) discard; }
 if (vY > mix(-2.3, 1.6, uReveal)) discard;
 float f = pow(fract(vT * 5.0 - uTime * 0.45 * (0.4 + uAct) + vS), 10.0);
 vec3 tc = uMode > 3.5 ? vP * 0.8 : uTint;
 vec3 c = mix(tc, uSelCol, vSel) * (0.2 + 1.1 * f) + vec3(0.3) * vHov;
 c *= 1.0 - uHasSel * (1.0 - vSel) * mix(0.6, 0.8, uIso);
 float la = uAlpha * mix(0.1, 0.5, max(uDeep, vSel)) * vVis; if (uMode > 3.5) la = max(la, 0.35 * vVis);
 if (uFocusOn > 0.5) la *= mix(0.045, 1.0, vFoc);
 gl_FragColor = vec4(c * (0.5 + uGain * 0.7), la);
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, clipping: true
  });
  LMATS.push(m); return m;
}

/* ---------- geometry helpers ---------- */
const PICK = [];       // meshes that can be raycast
const LAYER = {};      // layer -> objects
const CENT = {};       // id -> {sum, n, cnt, grp, nrm}
const G = {};          // explode groups
['hemiR', 'hemiL', 'deepR', 'deepL', 'mid', 'cereb', 'stem'].forEach(k => { G[k] = new THREE.Group(); G[k].userData.k = k; scene.add(G[k]); });
const EXPL = { hemiR: [0.62, 0.18, 0], hemiL: [-0.62, 0.18, 0], deepR: [0.18, 0.05, 0], deepL: [-0.18, 0.05, 0], mid: [0, 0.02, 0], cereb: [0, -0.32, -0.55], stem: [0, -0.5, 0.05] };
let triCount = 0;

function accum(id, grp, x, y, z, nx, ny, nz, w = 1) {
  if (id == null) return;
  const c = CENT[id] || (CENT[id] = { s: [0, 0, 0], n: [0, 0, 0], c: 0, grp, q: 0 });
  if (c.grp !== grp && grp !== 'hemiR' && grp !== 'deepR' && grp !== 'mid' && grp !== 'stem' && grp !== 'cereb') return; // prefer right side
  if (c.grp !== grp && (c.grp === 'hemiL' || c.grp === 'deepL')) { c.s = [0, 0, 0]; c.n = [0, 0, 0]; c.c = 0; c.q = 0; c.grp = grp; }
  if (c.grp !== grp) return;
  c.s[0] += x * w; c.s[1] += y * w; c.s[2] += z * w; c.q = (c.q || 0) + (x * x + y * y + z * z) * w; c.n[0] += nx * w; c.n[1] += ny * w; c.n[2] += nz * w; c.c += w;
}

// fills attributes. ridf(i,x,y,z,t) -> id string; returns geometry
function attrs(geo, ridf, o = {}) {
  const P = geo.attributes.position, n = P.count;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const Nn = geo.attributes.normal;
  const ter = new Float32Array(n).fill(-1), rid = new Float32Array(n), sid = new Float32Array(n).fill(-1), bid = new Float32Array(n).fill(-1), dep = new Float32Array(n), seed = new Float32Array(n), ac = new Float32Array(n * 3), bc = new Float32Array(n * 3);
  const T = geo.attributes.tt;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const r = typeof ridf === 'function' ? ridf(i, x, y, z, T ? T.getX(i) : 0) : ridf;
    const id = Array.isArray(r) ? r[0] : r, s2 = Array.isArray(r) ? r[1] : (o.sid || null);
    rid[i] = ix(id); sid[i] = ix(s2); seed[i] = rnd();
    dep[i] = o.dep ? o.dep(i, x, y, z) : 0;
    const c = RCOL[id] || new THREE.Color(0.5, 0.5, 0.5); ac[i * 3] = c.r; ac[i * 3 + 1] = c.g; ac[i * 3 + 2] = c.b;
    if (o.grp) { accum(id, o.grp, x, y, z, Nn.getX(i), Nn.getY(i), Nn.getZ(i)); if (s2) accum(s2, o.grp, x, y, z, Nn.getX(i), Nn.getY(i), Nn.getZ(i)); }
  }
  const A = (k, a, s) => geo.setAttribute(k, new THREE.BufferAttribute(a, s));
  A('rid', rid, 1); A('ter', ter, 1); A('sid', sid, 1); A('bid', bid, 1); A('dep', dep, 1); A('seed', seed, 1); A('acol', ac, 3); A('bcol', bc, 3);
  return geo;
}
function addMesh(geo, grp, layer, mat, pick = true) {
  const m = new THREE.Mesh(geo, mat);
  m.userData.layer = layer; G[grp].add(m);
  (LAYER[layer] = LAYER[layer] || []).push(m);
  if (pick) PICK.push(m);
  triCount += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  return m;
}
function ellG(c, r, rot, ws = 40, hs = 28) {
  const g = new THREE.SphereGeometry(1, ws, hs); g.deleteAttribute('uv');
  g.scale(r[0], r[1], r[2]);
  if (rot) { g.rotateX(rot[0] || 0); g.rotateY(rot[1] || 0); g.rotateZ(rot[2] || 0); }
  g.translate(c[0], c[1], c[2]);
  return g;
}
// tube with variable radius; ry scales the radius along binormal-ish world y (for flattened tubes)
function tubeG(pts, rf, n = 64, m = 18, flat) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const fr = curve.computeFrenetFrames(n, false);
  const pos = [], tt = [], nor = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, P = curve.getPointAt(t), N = fr.normals[i], B = fr.binormals[i];
    const r = typeof rf === 'function' ? rf(t) : rf;
    for (let j = 0; j <= m; j++) {
      const a = j / m * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      let nx = c * N.x + s * B.x, ny = c * N.y + s * B.y, nz = c * N.z + s * B.z;
      let k = r; if (flat) { k = r * (1 + (flat - 1) * Math.abs(ny)); }
      pos.push(P.x + k * nx, P.y + k * ny, P.z + k * nz); nor.push(nx, ny, nz); tt.push(t);
    }
  }
  const idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tt', new THREE.Float32BufferAttribute(tt, 1));
  g.setIndex(idx);
  // ensure outward winding
  const p = g.attributes.position, A = new THREE.Vector3(), Bv = new THREE.Vector3(), C = new THREE.Vector3();
  const i0 = (Math.floor(n / 2)) * (m + 1) + 2;
  A.fromBufferAttribute(p, i0); Bv.fromBufferAttribute(p, i0 + m + 1); C.fromBufferAttribute(p, i0 + 1);
  const fn = Bv.sub(A).cross(C.sub(A));
  const rn = new THREE.Vector3(nor[i0 * 3], nor[i0 * 3 + 1], nor[i0 * 3 + 2]);
  if (fn.dot(rn) < 0) { const ia = g.index.array; for (let q = 0; q < ia.length; q += 3) { const t = ia[q + 1]; ia[q + 1] = ia[q + 2]; ia[q + 2] = t; } }
  g.computeVertexNormals();
  return g;
}
const both = f => { f(1); f(-1); };

/* =================================================================
   CEREBRAL HEMISPHERE: procedural shape, gyri, sulci, Brodmann map
   ================================================================= */
const lsY = z => -0.25 + (0.55 - z) * 0.333;           // lateral sulcus line (direction space)
const zcF = (y, q) => 0.06 - 0.24 * Math.max(y, 0) + 0.018 * Math.sin(y * 17 + 1.3) + q;   // central sulcus
function shape(lx, ly, lz) {
  let a = 0.1 + 0.72 * ss(-0.25, 0.35, lx);
  a *= 1 - 0.14 * ss(0.45, 1, lz) - 0.22 * ss(-0.45, -1, lz);
  let b = 0.5 + 0.27 * ss(-0.3, 0.3, ly);
  b *= 1 + 0.07 * gs(lz + 0.25, 0.45) * ss(0, 0.5, ly) - 0.1 * ss(0.5, 1, lz) * ss(0, 0.6, ly);
  const c = 1.12;
  let X = a * lx, Y = b * ly, Z = c * lz;
  const lat = ss(0.0, 0.5, lx);
  const tl = lat * ss(-0.05, -0.55, ly) * gs(lz - 0.02, 0.55);
  Y -= 0.2 * tl; X += 0.03 * tl;
  const tp = lat * ss(-0.1, -0.5, ly) * gs(lz - 0.42, 0.2);  // temporal pole forward
  Z += 0.05 * tp;
  const fb = ss(0.3, 0.8, lz) * ss(-0.1, -0.6, ly);
  Y += 0.14 * fb;
  const ob = ss(-0.3, -0.8, lz) * ss(-0.15, -0.65, ly);
  Y += 0.17 * ob;
  const mb = ss(0.3, -0.35, lx) * ss(-0.15, -0.65, ly) * gs(lz + 0.05, 0.5);
  Y += 0.16 * mb;
  return [X, Y, Z, a, b, c];
}
// returns [D (displacement), rid, sid, bid, groove weight of named sulcus]
function cortexInfo(lx, ly, lz, X, Y, Z) {
  const n1 = NZ(X * 2.2 + 11, Y * 2.2, Z * 2.2), n2 = NZ(X * 2.2, Y * 2.2 + 7, Z * 2.2 - 3);
  const q = lz + 0.035 * n1, r = ly + 0.035 * n2;      // perturbed coordinates (wavy sulci)
  const lat = ss(-0.05, 0.3, lx), med = ss(-0.12, -0.4, lx), bas = ss(-0.45, -0.72, ly);
  const L = lsY(q);
  const zc = zcF(r, 0), dc = q - zc;
  let D = 0, best = 0, sid = null;
  const groove = (id, d, w, amp, wt) => { if (wt <= 0.001) return; const g = gs(d, w) * wt; D -= amp * g; if (id && g > best) { best = g; sid = id; } };
  // --- lateral surface primary sulci ---
  groove('ls', r - L, 0.04, 0.085, lat * ss(0.75, 0.5, q) * ss(-0.55, -0.35, q) * ss(-0.75, -0.45, r));
  groove('cs', dc, 0.026, 0.07, ss(L + 0.02, L + 0.1, r) * (ss(-0.35, -0.05, lx)));
  groove('precs', dc - 0.13, 0.024, 0.05, lat * ss(L + 0.03, L + 0.1, r) * ss(0.92, 0.8, r));
  groove('postcs', dc + 0.13, 0.024, 0.05, lat * ss(L + 0.03, L + 0.12, r) * ss(0.92, 0.8, r));
  groove('sfs', r - 0.6, 0.028, 0.045, lat * ss(0.12, 0.17, dc) * ss(0.95, 0.85, q));
  groove('ifs', r - 0.2, 0.028, 0.045, lat * ss(0.12, 0.17, dc) * ss(0.9, 0.78, q));
  groove('ips', r - 0.56 + 0.12 * (q + 0.5), 0.028, 0.05, lat * ss(-0.12, -0.17, dc) * ss(-0.92, -0.8, q));
  groove('sts', (L - r) - 0.17, 0.03, 0.05, lat * ss(L, L - 0.06, r) * ss(-0.85, -0.65, q) * ss(0.62, 0.45, q));
  groove('its', (L - r) - 0.38, 0.03, 0.04, ss(L - 0.2, L - 0.3, r) * ss(-0.85, -0.6, q) * ss(0.55, 0.35, q) * ss(-0.1, 0.25, lx));
  groove(null, dc - 0.25, 0.018, 0.03, lat * ss(L + 0.15, L + 0.02, r) * ss(0.17, 0.2, dc) * ss(L - 0.02, L + 0.02, r));
  groove(null, dc - 0.39, 0.018, 0.03, lat * ss(L + 0.15, L + 0.02, r) * ss(L - 0.02, L + 0.02, r));
  groove(null, q + 0.66 - 0.07 * r, 0.025, 0.03, lat * ss(L - 0.3, L, r));  // lateral occipital / preoccipital
  // --- medial surface ---
  const ex = (q + 0.04) / 0.6, ey = (r + 0.05) / 0.46, er = Math.sqrt(ex * ex + ey * ey);
  groove('cings', er - 1, 0.05, 0.055, med * ss(-0.35, -0.1, ey) * ss(-0.65, -0.4, ex));
  groove(null, ex + 0.62 - 0.5 * Math.max(0, ey - 0.85), 0.04, 0.04, med * ss(0.7, 1.0, ey)); // marginal ramus
  const pz = -0.47 + 0.2 * (0.75 - r);
  groove('pos', q - pz, 0.03, 0.075, med * ss(-0.15, 0.05, r) * ss(0.98, 0.85, r));
  const cz = -0.04 + 0.12 * (q + 0.6);
  groove('calc', r - cz, 0.03, 0.075, med * ss(-0.5, -0.6, q) * ss(-0.75, -0.55, lx) * 1 + ss(-0.5, -0.6, q) * ss(-0.5, -0.8, lx) * 0);
  groove(null, er - 0.62, 0.035, 0.03, med * ss(-0.5, -0.3, ey)); // callosal sulcus
  // --- basal surface ---
  groove(null, lx + 0.12, 0.03, 0.035, bas * ss(0.45, 0.6, q));            // olfactory sulcus
  groove(null, lx - 0.12, 0.035, 0.04, bas * ss(0.35, 0.2, q) * ss(-0.95, -0.7, q)); // collateral sulcus
  groove(null, lx - 0.38, 0.035, 0.035, bas * ss(0.35, 0.2, q) * ss(-0.9, -0.6, q)); // occipitotemporal sulcus
  // tertiary folding (convolutions)
  const f1 = NZ(X * 4.6, Y * 4.6, Z * 4.6) + 0.5 * NZ(X * 9 + 3, Y * 9, Z * 9 - 5);
  const flat = med * ss(1.05, 0.95, er);  // smooth near callosum
  const tert = gs(f1, 0.17) * 0.034 * (1 - flat) * (1 - 0.6 * best);
  D -= tert;
  D += 0.006 * (1 - gs(f1, 0.4));  // rounded crowns
  // --- medial wall opening (diencephalon / callosum exposure) & basal hilum ---
  const inner = med * ss(0.66, 0.5, er);
  const hil = ss(0.15, -0.2, lx) * ss(-0.35, -0.6, ly) * ss(0.46, 0.3, q) * ss(-0.35, -0.2, q);
  D -= 0.13 * Math.max(inner, hil);

  // --- gyral parcellation ---
  let id;
  const medial = lx < -0.28, basal = ly < -0.6 && !medial;
  if (inner > 0.5 || hil > 0.5) id = (hil > 0.5 && q > 0.12) ? 'aps' : null;
  else if (medial) {
    if (q < pz && r > cz) id = 'cuneus';
    else if (q < -0.5 && r <= cz) id = 'lingual';
    else if (er < 1 && ey > -0.6) id = (er < 0.72 && ey < -0.25 && ex > 0.75) ? 'subcallosal' : 'cingulate';
    else if (r < -0.35 && q > 0.45) id = 'gyrus_rectus';
    else if (r < -0.3 && q < 0.1) id = q > 0.15 ? 'uncus' : q > -0.12 ? 'entorhinal' : 'parahippo';
    else if (q < pz + 0.05) id = 'cuneus';
    else if (ex < -0.62 + 0.5 * Math.max(0, ey - 0.85) || q < -0.25) id = 'precuneus';
    else if (Math.abs(q - zcF(0.9, 0)) < 0.16) id = 'paracentral';
    else if (r < -0.15 && q > 0.55) id = 'gyrus_rectus';
    else id = 'medfg';
  } else if (basal) {
    if (q > 0.42 && lx < 0.62) id = lx < -0.1 ? 'gyrus_rectus' : 'orbital';
    else if (q > 0.36) id = 'temporal_pole';
    else if (lx < 0.12) id = q < -0.55 ? 'lingual' : (q > 0.12 ? 'uncus' : q > -0.12 ? 'entorhinal' : 'parahippo');
    else if (lx < 0.4) id = 'fusiform';
    else id = q < -0.7 ? 'latocc' : 'itg';
  } else {
    const occ = q < -0.66 + 0.07 * r;
    if (occ) id = 'latocc';
    else if (r < L) {          // temporal
      const t = L - r;
      if (q > 0.42) id = 'temporal_pole';
      else if (q > 0.58) id = 'temporal_pole';
      else id = t < 0.17 ? 'stg' : t < 0.38 ? 'mtg' : 'itg';
      if (q > 0.5 && r < -0.2) id = r < -0.3 && lx < 0.62 ? 'orbital' : id;
    } else if (dc > 0 && dc < 0.13) id = 'precentral';
    else if (dc <= 0 && dc > -0.13) id = 'postcentral';
    else if (dc >= 0.13) {    // frontal
      if (r > 0.6) id = 'sfg';
      else if (r > 0.2) id = 'mfg';
      else if (r < -0.38 && q > 0.45) id = 'orbital';
      else id = dc < 0.25 ? 'ifg_op' : dc < 0.39 ? 'ifg_tri' : 'ifg_orb';
    } else {                  // parietal
      if (r > 0.56 - 0.12 * (q + 0.5)) id = 'spl';
      else id = q > -0.4 ? 'smg' : 'angular';
    }
  }
  if (best < 0.55) sid = null;
  // --- Brodmann ---
  let ba = null;
  switch (id) {
    case 'precentral': ba = 'ba4'; break;
    case 'postcentral': ba = 'ba312'; break;
    case 'paracentral': ba = q > zcF(0.9, 0) ? 'ba4' : 'ba312'; break;
    case 'sfg': case 'mfg': case 'medfg': {
      const d2 = dc; ba = d2 < 0.3 ? 'ba6' : d2 < 0.45 ? 'ba8' : q > 0.88 ? 'ba10' : (id === 'mfg' ? 'ba46' : 'ba9');
      if (id === 'medfg') { const zz = q - zcF(0.9, 0); ba = zz < 0.32 ? 'ba6' : zz < 0.48 ? 'ba8' : q > 0.85 ? 'ba10' : 'ba9'; }
      if (id === 'mfg' && dc > 0.45 && r < 0.42) ba = q > 0.88 ? 'ba10' : 'ba46';
      break; }
    case 'ifg_op': ba = 'ba44'; break; case 'ifg_tri': ba = 'ba45'; break; case 'ifg_orb': ba = 'ba47'; break;
    case 'orbital': case 'gyrus_rectus': ba = 'ba11'; break;
    case 'spl': case 'precuneus': ba = q > zcF(0.8, 0) - 0.3 ? 'ba5' : 'ba7'; break;
    case 'smg': ba = 'ba40'; break; case 'angular': ba = 'ba39'; break;
    case 'stg': ba = (sid === 'ls' || (L - r) < 0.05) && q < 0.15 && q > -0.25 ? 'ba41' : 'ba22'; break;
    case 'mtg': ba = 'ba21'; break; case 'itg': case 'fusiform': ba = 'ba20'; break;
    case 'temporal_pole': ba = 'ba38'; break;
    case 'entorhinal': ba = null; break;
    case 'cuneus': case 'lingual': ba = (medial && Math.abs(r - cz) < 0.09 && q < -0.55) ? 'ba17' : (q < -0.78 ? 'ba18' : 'ba19'); if (q < -0.9 && medial) ba = 'ba17'; break;
    case 'latocc': ba = q < -0.86 ? 'ba18' : 'ba19'; break;
  }
  return [D, id, sid, ba];
}

function buildHemisphere(side, ws, hs) {
  const sg = new THREE.SphereGeometry(1, ws, hs);
  sg.rotateX(Math.PI / 2);
  sg.deleteAttribute('uv'); sg.deleteAttribute('normal');
  const geo = THREE.BufferGeometryUtils.mergeVertices(sg);
  const P = geo.attributes.position, n = P.count;
  const RID = new Array(n), SID = new Array(n), BID = new Array(n), DEP = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i);
    const l = Math.hypot(lx, ly, lz); lx /= l; ly /= l; lz /= l;
    const [X, Y, Z, a, b, c] = shape(lx, ly, lz);
    const info = cortexInfo(lx, ly, lz, X, Y, Z);
    let nx = lx / a, ny = ly / b, nz = lz / c; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const D = info[0];
    P.setXYZ(i, side * (X + nx * D + 0.11), Y + ny * D, Z + nz * D);
    RID[i] = info[1]; SID[i] = info[2]; BID[i] = info[3]; DEP[i] = clamp(-D / 0.075, 0, 1);
  }
  if (side < 0) { const ia = geo.index.array; for (let q = 0; q < ia.length; q += 3) { const t = ia[q + 1]; ia[q + 1] = ia[q + 2]; ia[q + 2] = t; } }
  geo.computeVertexNormals();
  const grp = side > 0 ? 'hemiR' : 'hemiL';
  attrs(geo, i => [RID[i] || 'cortex', SID[i]], { dep: i => DEP[i] });
  // bid / bcol / centroids
  const bid = geo.attributes.bid.array, bc = geo.attributes.bcol.array, rid = geo.attributes.rid.array, ac = geo.attributes.acol.array, N = geo.attributes.normal;
  for (let i = 0; i < n; i++) {
    if (BID[i]) { bid[i] = ix(BID[i]); const c = RCOL[BID[i]]; bc[i * 3] = c.r; bc[i * 3 + 1] = c.g; bc[i * 3 + 2] = c.b; }
    if (!RID[i]) { rid[i] = -1; ac[i * 3] = 0.25; ac[i * 3 + 1] = 0.22; ac[i * 3 + 2] = 0.24; }
    if (DEP[i] > 0.2) { const k = 1 - 0.35 * DEP[i]; ac[i * 3] *= k; ac[i * 3 + 1] *= k; ac[i * 3 + 2] *= k; }
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b2 = N.getY(i), c2 = N.getZ(i);
    if (RID[i]) accum(RID[i], grp, x, y, z, a, b2, c2);
    if (SID[i]) accum(SID[i], grp, x, y, z, a, b2, c2);
    if (BID[i]) accum(BID[i], grp, x, y, z, a, b2, c2);
  }
  geo.userData = { RID };
  return geo;
}
// surface point (crown level) of the right hemisphere for a direction
function surf(side, lx, ly, lz, off = 0) {
  const l = Math.hypot(lx, ly, lz); lx /= l; ly /= l; lz /= l;
  const [X, Y, Z, a, b, c] = shape(lx, ly, lz);
  let nx = lx / a, ny = ly / b, nz = lz / c; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  return [side * (X + nx * off + 0.11), Y + ny * off, Z + nz * off];
}

/* ---------- brainstem frame ---------- */
const SPINE = new THREE.CatmullRomCurve3([[0, -0.02, -0.2], [0, -0.38, -0.23], [0, -0.74, -0.27], [0, -1.12, -0.36], [0, -1.62, -0.47]].map(p => new THREE.Vector3(...p)));
function bsR(t) {
  // [lateral, anterior, posterior] radii along the spine (t 0 top of midbrain → 1 cervical cord)
  const k = (a, b, c, d, e) => t < 0.22 ? lerp(a, b, ss(0.0, 0.22, t)) : t < 0.48 ? lerp(b, c, ss(0.22, 0.3, t)) * (1 - ss(0.4, 0.48, t)) + lerp(c, d, ss(0.4, 0.48, t)) * ss(0.4, 0.48, t) : t < 0.72 ? lerp(d, e, ss(0.48, 0.74, t)) : e;
  const lat = k(0.15, 0.15, 0.19, 0.115, 0.075);
  const ant = k(0.1, 0.12, 0.22, 0.1, 0.07);
  const post = k(0.13, 0.11, 0.12, 0.1, 0.068);
  return [lat, ant, post];
}
function bsP(t, ang, mul = 1) { // ang: 0 anterior, ±π/2 lateral (sign = side), π posterior
  const C = SPINE.getPointAt(t), T = SPINE.getTangentAt(t);
  const A = new THREE.Vector3(0, 0, 1); A.addScaledVector(T, -A.dot(T)).normalize();
  const [lat, ant, post] = bsR(t);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ra = ca > 0 ? ant : post;
  return [C.x + sa * lat * mul, C.y + A.y * ca * ra * mul, C.z + A.z * ca * ra * mul];
}

/* =================================================================
   BUILD
   ================================================================= */
const TINT = { cortex: 0x34d8ff, deep: 0xffb04a, thal: 0x7cffc9, vent: 0x3d7bff, art: 0xff3b5c, cn: 0xffe066, wm: 0xcfe9ff, hind: 0x3ff0d8, endo: 0xff6bd8 };
const TIS = { cortex: 0xc89a92, wm: 0xeee3d6, grey: 0xb08680, thal: 0xb89089, bg: 0xa88078, gp: 0xc8b2a8, vent: 0x6fa8d8, art: 0xc0182c, cn: 0xf0e0b0, cb: 0xb07f7a, bs: 0xd8c4b4, endo: 0xc77a8a };
const BUILD = [];
const step = (t, f) => BUILD.push([t, f]);
const CORTEX = [];
const WS = MOBILE ? 230 : 380, HS = MOBILE ? 160 : 265;

step('Generating cerebral hemispheres · gyri, sulci, fissures', () => {
  both(side => {
    const g = buildHemisphere(side, WS, HS);
    const m = addMesh(g, side > 0 ? 'hemiR' : 'hemiL', 'cortex', makeMat({ tint: TINT.cortex, tis: TIS.cortex, alpha: 0.5, cortex: 1 }));
    m.userData.cortex = true; m.renderOrder = 2; CORTEX.push(m);
  });
});

step('Placing basal nuclei, thalamus and limbic structures', () => {
  both(s => {
    const grp = s > 0 ? 'deepR' : 'deepL';
    const M = (tint, tis, a) => makeMat({ tint, tis, alpha: a ?? 0.85 });
    const E = (id, c, r, rot, mat, sid) => { const g = attrs(ellG([c[0] * s, c[1], c[2]], r, rot ? [rot[0], (rot[1] || 0) * s, (rot[2] || 0) * s] : null), id, { grp, sid }); return addMesh(g, grp, 'deep', mat); };
    const T = (id, pts, rf, mat, n, m, flat, fn) => { const g = attrs(tubeG(pts.map(p => [p[0] * s, p[1], p[2]]), rf, n, m, flat), fn || id, { grp }); return addMesh(g, grp, 'deep', mat); };
    // thalamus with nuclear parcellation
    const tc = [0.135, 0.0, -0.1], tr = [0.105, 0.115, 0.2];
    const thal = attrs(ellG([tc[0] * s, tc[1], tc[2]], tr, null, 48, 34), (i, x, y, z) => {
      const u = (z - tc[2]) / tr[2], v = (y - tc[1]) / tr[1], w = (Math.abs(x) - tc[0]) / tr[0];
      let id;
      if (u < -0.6) id = 'th_pulv';
      else if (w > 0.82 && v > -0.6) id = 'th_ret';
      else if (u > 0.62) id = v > -0.1 ? 'th_an' : 'th_va';
      else if (w > -0.32 && w < -0.14 && v > -0.4) id = 'iml';
      else if (w <= -0.32) id = (v < -0.35 && u < 0.1 && u > -0.45) ? 'th_cm' : 'th_md';
      else if (v > 0.25) id = u > 0.1 ? 'th_ld' : 'th_lp';
      else if (u > 0.3) id = 'th_va';
      else if (u > -0.05) id = 'th_vl';
      else id = w > 0.35 ? 'th_vpl' : 'th_vpm';
      return [id, 'thalamus'];
    }, { grp });
    addMesh(thal, grp, 'deep', M(TINT.thal, TIS.thal));
    E('th_lgn', [0.2, -0.085, -0.25], [0.035, 0.028, 0.04], null, M(TINT.thal, TIS.thal), 'thalamus');
    E('th_mgn', [0.145, -0.1, -0.28], [0.028, 0.024, 0.032], null, M(TINT.thal, TIS.thal), 'thalamus');
    // caudate (C-shaped)
    T('caudate', [[0.15, 0.08, 0.46], [0.18, 0.17, 0.3], [0.2, 0.22, 0.06], [0.24, 0.18, -0.22], [0.3, 0.06, -0.4], [0.37, -0.14, -0.32], [0.4, -0.24, -0.08]],
      t => 0.085 * (1 - ss(0, 0.45, t)) + 0.018 + 0.03 * gs(t - 0.02, 0.12), M(TINT.deep, TIS.bg), 90, 18);
    // lentiform nucleus
    E('putamen', [0.33, 0.0, 0.1], [0.06, 0.13, 0.22], [0, -0.12, 0], M(TINT.deep, TIS.bg));
    E('gpe', [0.27, -0.03, 0.06], [0.03, 0.085, 0.14], [0, -0.14, 0], M(0xffd27a, TIS.gp));
    E('gpi', [0.235, -0.05, 0.04], [0.022, 0.065, 0.1], [0, -0.16, 0], M(0xfff0a0, TIS.gp));
    E('claustrum', [0.43, 0.0, 0.1], [0.008, 0.14, 0.22], [0, -0.1, 0], M(TINT.deep, TIS.grey));
    E('insula', [0.53, 0.02, 0.08], [0.035, 0.17, 0.25], [0, -0.1, 0], M(TINT.cortex, TIS.cortex));
    E('ext_capsule', [0.395, 0.0, 0.1], [0.008, 0.14, 0.22], [0, -0.1, 0], M(TINT.wm, TIS.wm, 0.5));
    E('extreme_capsule', [0.47, 0.01, 0.1], [0.008, 0.15, 0.23], [0, -0.1, 0], M(TINT.wm, TIS.wm, 0.5));
    // internal capsule
    E('ic_ant', [0.215, 0.07, 0.24], [0.022, 0.13, 0.13], [0, 0.5, 0], M(TINT.wm, TIS.wm, 0.55));
    E('ic_genu', [0.225, 0.04, 0.1], [0.03, 0.12, 0.04], null, M(TINT.wm, TIS.wm, 0.55));
    E('ic_post', [0.245, 0.02, -0.06], [0.022, 0.14, 0.15], [0, -0.45, 0], M(TINT.wm, TIS.wm, 0.55));
    // limbic
    {
      const hg = tubeG([[0.29 * s, -0.31, 0.15], [0.28 * s, -0.27, 0.0], [0.26 * s, -0.21, -0.18], [0.21 * s, -0.12, -0.32]], t => 0.052 * (1 - 0.55 * t) + 0.008, 50, 18, 0.75);
      const hp = hg.attributes.position, ctr = [];
      for (let r = 0; r <= 50; r++) { let x = 0, y = 0; for (let j = 0; j < 19; j++) { x += hp.getX(r * 19 + j); y += hp.getY(r * 19 + j); } ctr.push([x / 19, y / 19]); }
      attrs(hg, (i, x, y) => {
        const c = ctr[Math.floor(i / 19)], dx = (x - c[0]) * s, dy = y - c[1], a = Math.atan2(dy, dx) * 180 / PI;
        return [a > -50 && a <= 55 ? 'hc_ca1' : a > 55 && a <= 125 ? 'hc_ca3' : (a > 125 || a <= -150) ? 'hc_dg' : 'hc_sub', 'hippocampus'];
      }, { grp });
      addMesh(hg, grp, 'deep', M(0xc98bff, TIS.grey));
    }
    addMesh(attrs(ellG([0.28 * s, -0.3, 0.27], [0.055, 0.05, 0.06]), (i, x, y) => [Math.abs(x) < 0.285 && y > -0.31 ? 'amyg_ce' : 'amyg_bla', 'amygdala'], { grp }), grp, 'deep', M(0xff7ad0, TIS.grey));
    T('fornix', [[0.21, -0.12, -0.33], [0.12, 0.08, -0.33], [0.04, 0.16, -0.2], [0.03, 0.17, 0.0], [0.03, 0.12, 0.2], [0.035, -0.02, 0.22], [0.035, -0.16, 0.1]], 0.014, M(0xc98bff, TIS.wm), 90, 10);
    E('mammillary', [0.035, -0.19, 0.08], [0.024, 0.022, 0.024], null, M(0xff7ad0, TIS.grey));
    // subthalamic & midbrain nuclei
    E('stn', [0.11, -0.12, -0.03], [0.035, 0.014, 0.03], [0, 0.4, 0], M(0xffd27a, TIS.grey));
    E('sn', [0.075, -0.2, -0.1], [0.05, 0.014, 0.035], [0, 0.5, -0.3], M(0x9a6bff, 0x2a1a1a));
    E('red_nucleus', [0.045, -0.18, -0.16], [0.025, 0.025, 0.025], null, M(0xff4a4a, 0xa04040));
    // visual & olfactory
    T('optic_tract', [[0.05, -0.2, 0.25], [0.12, -0.2, 0.14], [0.17, -0.17, -0.04], [0.2, -0.1, -0.24]], 0.016, M(TINT.cn, TIS.cn), 40, 10, 0.7);
    T('cn2', [[0.03, -0.2, 0.28], [0.1, -0.22, 0.42], [0.15, -0.24, 0.56], [0.24, -0.37, 0.75], [0.31, -0.44, 0.81]], t => 0.022 * (1 - 0.2 * ss(0.9, 1, t)), M(TINT.cn, TIS.cn), 60, 12);
    const ob = surf(1, -0.2, -0.75, 0.78, -0.03), ot = surf(1, -0.12, -0.85, 0.42, -0.03);
    E('cn1', [ob[0] - 0.02, ob[1] - 0.02, ob[2]], [0.022, 0.016, 0.055], null, M(TINT.cn, TIS.cn));
    T('olf_tract', [[ob[0] - 0.02, ob[1] - 0.025, ob[2] - 0.04], [ot[0], ot[1] - 0.02, ot[2]], [0.11, -0.2, 0.3]], 0.01, M(TINT.cn, TIS.cn), 30, 8);
    // monro
    E('monro', [0.04, 0.07, 0.16], [0.02, 0.02, 0.02], null, M(TINT.vent, TIS.vent, 0.7));
  });
});

step('Carving the ventricular system', () => {
  both(s => {
    const grp = s > 0 ? 'deepR' : 'deepL';
    const M = () => makeMat({ tint: TINT.vent, tis: TIS.vent, alpha: 0.65 });
    const T = (id, pts, rf, flat) => { const g = attrs(tubeG(pts.map(p => [p[0] * s, p[1], p[2]]), rf, 60, 16, flat), id, { grp }); addMesh(g, grp, 'vent', M()); };
    T('frontal_horn', [[0.08, 0.1, 0.5], [0.1, 0.16, 0.36], [0.11, 0.2, 0.16]], t => 0.03 + 0.03 * ss(0, 0.4, t), 0.55);
    T('latvent', [[0.11, 0.2, 0.18], [0.12, 0.23, -0.02], [0.15, 0.22, -0.22], [0.21, 0.13, -0.36]], 0.05, 0.45);
    T('occipital_horn', [[0.21, 0.14, -0.35], [0.24, 0.1, -0.48], [0.22, 0.08, -0.66]], t => 0.055 * (1 - 0.8 * t) + 0.006);
    T('temporal_horn', [[0.22, 0.12, -0.36], [0.3, 0.0, -0.36], [0.34, -0.16, -0.18], [0.33, -0.23, 0.06], [0.31, -0.25, 0.17]], t => 0.04 * (1 - 0.6 * t) + 0.008, 0.7);
  });
  const M = () => makeMat({ tint: TINT.vent, tis: TIS.vent, alpha: 0.65 });
  addMesh(attrs(ellG([0, -0.03, -0.06], [0.014, 0.12, 0.22], [0.15, 0, 0]), 'third_vent', { grp: 'mid' }), 'mid', 'vent', M());
  addMesh(attrs(ellG([0, 0.16, 0.22], [0.006, 0.07, 0.2], [-0.15, 0, 0]), 'septum_pell', { grp: 'mid' }), 'mid', 'vent', M());
  addMesh(attrs(tubeG([[0, -0.1, -0.3], [0, -0.3, -0.34], [0, -0.5, -0.38]], 0.012, 30, 8), 'aqueduct', { grp: 'stem' }), 'stem', 'vent', M());
  addMesh(attrs(ellG([0, -0.72, -0.43], [0.11, 0.17, 0.045], [0.35, 0, 0]), 'fourth_vent', { grp: 'stem' }), 'stem', 'vent', M());
});

step('Laying white-matter commissures and the corpus callosum', () => {
  const ccPts = [[0, -0.06, 0.4], [0, -0.0, 0.53], [0, 0.12, 0.56], [0, 0.24, 0.42], [0, 0.29, 0.15], [0, 0.29, -0.15], [0, 0.22, -0.38], [0, 0.11, -0.44]];
  const g = tubeG(ccPts, t => 0.02 + 0.022 * gs(t - 0.2, 0.12) + 0.035 * gs(t - 0.97, 0.1) + 0.006, 120, 24);
  g.scale(7, 1, 1);
  g.computeVertexNormals();
  attrs(g, (i, x, y, z, t) => t < 0.1 ? 'cc_rostrum' : t < 0.3 ? 'cc_genu' : t < 0.84 ? 'cc_body' : 'cc_splenium', { grp: 'mid' });
  addMesh(g, 'mid', 'deep', makeMat({ tint: TINT.wm, tis: TIS.wm, alpha: 0.6 }));
  const M = () => makeMat({ tint: TINT.wm, tis: TIS.wm, alpha: 0.7 });
  addMesh(attrs(tubeG([[-0.3, -0.12, 0.12], [-0.15, -0.07, 0.19], [0, -0.05, 0.21], [0.15, -0.07, 0.19], [0.3, -0.12, 0.12]], t => 0.012 + 0.008 * Math.abs(t - 0.5), 60, 10), 'ant_comm', { grp: 'mid' }), 'mid', 'deep', M());
  addMesh(attrs(tubeG([[-0.05, -0.08, -0.29], [0, -0.07, -0.3], [0.05, -0.08, -0.29]], 0.01, 16, 8), 'post_comm', { grp: 'mid' }), 'mid', 'deep', M());
  addMesh(attrs(tubeG([[-0.15, 0.01, -0.09], [0, 0.02, -0.09], [0.15, 0.01, -0.09]], 0.022, 16, 12), 'adhesion', { grp: 'mid' }), 'mid', 'deep', makeMat({ tint: TINT.thal, tis: TIS.thal }));
  // diencephalon midline & neuroendocrine
  const E = (id, c, r, tint, tis, grp = 'mid') => addMesh(attrs(ellG(c, r), id, { grp }), grp, 'deep', makeMat({ tint, tis }));
  addMesh(attrs(ellG([0, -0.14, 0.13], [0.06, 0.055, 0.09]), 'hypothalamus', { grp: 'mid' }), 'mid', 'deep', makeMat({ tint: TINT.endo, tis: TIS.grey, alpha: 0.45 }));
  E('chiasm', [0, -0.21, 0.27], [0.07, 0.018, 0.035], TINT.cn, TIS.cn);
  addMesh(attrs(tubeG([[0, -0.18, 0.19], [0, -0.28, 0.22], [0, -0.36, 0.24]], t => 0.028 - 0.012 * t, 20, 12), 'infundibulum', { grp: 'mid' }), 'mid', 'deep', makeMat({ tint: TINT.endo, tis: TIS.endo }));
  E('pit_ant', [0, -0.41, 0.27], [0.055, 0.035, 0.035], TINT.endo, TIS.endo);
  E('pit_post', [0, -0.41, 0.225], [0.04, 0.03, 0.025], 0xb48cff, TIS.endo);
  E('pineal', [0, -0.06, -0.37], [0.022, 0.02, 0.035], TINT.endo, TIS.endo);
  // hypothalamic nuclei, septal area, habenula, stria terminalis, basal nucleus of Meynert (paired)
  [1, -1].forEach(s => {
    const grp = s > 0 ? 'deepR' : 'deepL';
    const N = (id, c, r, tint, tis) => E(id, [c[0] * s, c[1], c[2]], Array.isArray(r) ? r : [r, r, r], tint, tis, grp);
    N('hyp_po', [0.025, -0.1, 0.21], 0.018, 0xff9ae6, TIS.grey);
    N('hyp_sch', [0.012, -0.19, 0.25], 0.016, 0xffe0a0, TIS.grey);
    N('hyp_so', [0.06, -0.19, 0.22], [0.02, 0.008, 0.02], 0xc6a0ff, TIS.grey);
    N('hyp_pvn', [0.018, -0.08, 0.14], [0.015, 0.022, 0.026], 0xb48cff, TIS.grey);
    N('hyp_arc', [0.015, -0.19, 0.13], 0.017, 0xff6bd8, TIS.grey);
    N('hyp_vmh', [0.03, -0.15, 0.11], 0.02, 0xff7aa8, TIS.grey);
    N('hyp_lh', [0.06, -0.13, 0.1], [0.02, 0.03, 0.06], 0xffa860, TIS.grey);
    N('septal', [0.025, -0.03, 0.29], [0.018, 0.03, 0.025], 0xff8ad0, TIS.grey);
    N('habenula', [0.03, -0.02, -0.3], 0.012, 0x7cffc9, TIS.thal);
    N('nbm', [0.22, -0.12, 0.1], [0.05, 0.012, 0.04], 0xffd27a, TIS.grey);
    const tub = (id, pts, r, tint) => addMesh(attrs(tubeG(pts.map(p => [p[0] * s, p[1], p[2]]), r, Math.max(24, pts.length * 14), 8), id, { grp }), grp, 'deep', makeMat({ tint, tis: TIS.wm, alpha: 0.75 }));
    tub('habenula', [[0.06, 0.05, 0.12], [0.05, 0.06, -0.1], [0.035, -0.01, -0.29]], 0.005, 0x7cffc9); // stria medullaris thalami
    tub('stria_term', [[0.29, -0.27, 0.22], [0.36, -0.2, -0.05], [0.33, -0.1, -0.3], [0.26, 0.08, -0.36], [0.19, 0.16, -0.2], [0.15, 0.17, 0], [0.1, 0.1, 0.15], [0.07, -0.03, 0.2]], 0.006, 0xff7ad0);
    N('stria_term', [0.07, -0.05, 0.2], 0.016, 0xff7ad0, TIS.grey); // bed nucleus (BNST)
  });
});

step('Assembling brainstem · midbrain, pons, medulla', () => {
  const n = 120, m = 48, pos = [];
  for (let i = 0; i <= n; i++) { const t = i / n; for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2; const p = bsP(t, a); pos.push(...p); } }
  const idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // outward check
  { const N = g.attributes.normal; const k = Math.floor(n / 2) * (m + 1); const p = bsP(0.5, 0); const C = SPINE.getPointAt(0.5); if (N.getZ(k) * (p[2] - C.z) + N.getY(k) * (p[1] - C.y) < 0) { const ia = g.index.array; for (let q = 0; q < ia.length; q += 3) { const t = ia[q + 1]; ia[q + 1] = ia[q + 2]; ia[q + 2] = t; } g.computeVertexNormals(); } }
  attrs(g, (i, x, y, z) => {
    const t = Math.floor(i / (m + 1)) / n, a = (i % (m + 1)) / m * Math.PI * 2, ant = Math.cos(a) > 0.3;
    if (t < 0.22) return 'midbrain';
    if (t < 0.47) return 'pons';
    if (t < 0.72) return 'medulla';
    if (t < 0.8 && ant) return 'pyr_decuss';
    return 'cord';
  }, { grp: 'stem' });
  const stemShell = addMesh(g, 'stem', 'hind', makeMat({ tint: TINT.hind, tis: TIS.bs, alpha: 0.85, shell: 0.62 }));
  both(s => {
    const M = (tint, tis) => makeMat({ tint: tint || TINT.hind, tis: tis || TIS.bs });
    const E = (id, c, r, mat) => addMesh(attrs(ellG(c, r), id, { grp: 'stem' }), 'stem', 'hind', mat);
    const sc = bsP(0.06, Math.PI - 0.45 * s, 0.98), ic = bsP(0.15, Math.PI - 0.42 * s, 0.98);
    E('sup_coll', sc, [0.04, 0.034, 0.04], M(0x7cffc9, TIS.grey));
    E('inf_coll', ic, [0.034, 0.03, 0.034], M(0x7cffc9, TIS.grey));
    const cr0 = bsP(0.16, 0.55 * s, 0.82), cr1 = [0.15 * s, -0.08, -0.06];
    addMesh(attrs(tubeG([cr0, [0.1 * s, -0.16, -0.06], cr1], t => 0.06 - 0.015 * t, 30, 16), 'crus', { grp: 'stem' }), 'stem', 'hind', M(TINT.wm, TIS.wm));
    const py0 = bsP(0.49, 0.32 * s, 0.92), py1 = bsP(0.74, 0.25 * s, 0.85);
    addMesh(attrs(tubeG([py0, bsP(0.6, 0.3 * s, 0.98), py1], t => 0.03 * (1 - 0.4 * t), 30, 12), 'pyramid', { grp: 'stem' }), 'stem', 'hind', M(TINT.wm, TIS.wm));
    const ol = bsP(0.58, 0.95 * s, 0.94);
    E('olive', ol, [0.035, 0.07, 0.035], M(0x7cffc9, TIS.grey));
    // middle cerebellar peduncle
    const mp0 = bsP(0.36, 1.35 * s, 0.85);
    addMesh(attrs(tubeG([mp0, [0.22 * s, -0.6, -0.4], [0.28 * s, -0.6, -0.5]], t => 0.075 - 0.01 * t, 30, 18), 'mcp', { grp: 'cereb' }), 'cereb', 'hind', M(TINT.hind, TIS.wm));
  });
});

step('Folding the cerebellum · folia, vermis, flocculonodular lobe', () => {
  const cc = [0, -0.64, -0.66], rr = [0.58, 0.29, 0.38];
  const sg = new THREE.SphereGeometry(1, MOBILE ? 180 : 260, MOBILE ? 120 : 180); sg.deleteAttribute('uv'); sg.deleteAttribute('normal');
  const g = THREE.BufferGeometryUtils.mergeVertices(sg);
  const P = g.attributes.position, RID = [], DEP = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    let lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i); const l = Math.hypot(lx, ly, lz); lx /= l; ly /= l; lz /= l;
    let X = lx * rr[0], Y = ly * rr[1], Z = lz * rr[2];
    Z -= 0.13 * gs(lx, 0.3) * ss(0.1, 0.7, lz);            // anterior notch for brainstem
    Z += 0.05 * gs(lx, 0.09) * ss(-0.2, -0.8, lz);         // posterior vermian notch
    Y -= 0.08 * gs(lx, 0.12) * ss(0, -0.8, ly) * -1 * 0;  // keep
    Y += 0.06 * ss(0.2, 0.9, ly) * (1 - gs(lx, 0.25)) * 0;
    Y -= 0.06 * ss(-0.2, -0.9, ly) * gs(lx, 0.15);          // vallecula
    const phi = Math.atan2(Y + 0.05, -Z);
    const nn = NZ(X * 3, Y * 3, Z * 3);
    const fol = Math.abs(Math.sin(phi * 23 + nn * 0.9 + lx * 0.6));
    let D = -0.02 * (1 - ss(0.0, 0.32, fol));
    const prim = gs(phi - 0.95, 0.045), horiz = gs(phi + 0.45, 0.05) * ss(0.2, 0.5, Math.abs(lx));
    D -= 0.05 * prim + 0.045 * horiz;
    const nx = lx / rr[0], ny = ly / rr[1], nz = lz / rr[2], nl = Math.hypot(nx, ny, nz);
    P.setXYZ(i, cc[0] + X + nx / nl * D, cc[1] + Y + ny / nl * D, cc[2] + Z + nz / nl * D);
    DEP[i] = clamp(-D / 0.04, 0, 1);
    const verm = Math.abs(lx) < 0.17;
    RID[i] = (ly < -0.15 && lz > 0.25 && verm) ? 'nodulus' : (phi > 0.95 && lz > -0.4 ? 'cb_ant' : (verm ? 'cb_post' : 'cb_hemi'));
  }
  g.computeVertexNormals();
  attrs(g, i => RID[i], { grp: 'cereb', dep: i => DEP[i] });
  CORTEX.push(addMesh(g, 'cereb', 'hind', makeMat({ tint: TINT.hind, tis: TIS.cb, alpha: 0.5, cortex: 1 })));
  both(s => addMesh(attrs(ellG([0.29 * s, -0.78, -0.4], [0.05, 0.035, 0.04]), 'flocculus', { grp: 'cereb' }), 'cereb', 'hind', makeMat({ tint: TINT.hind, tis: TIS.cb })));
});

step('Routing cerebral arteries · circle of Willis', () => {
  const M = () => makeMat({ tint: TINT.art, tis: TIS.art, alpha: 0.95 });
  const A = (id, pts, r, grp = 'mid') => addMesh(attrs(tubeG(pts, r, Math.max(24, pts.length * 14), 10), id, { grp }), grp, 'art', M());
  const vb = t => bsP(t, 0, 1.0).map((v, k) => k === 2 ? v + 0.012 : v);
  A('basilar', [vb(0.47), vb(0.38), vb(0.3), vb(0.25)], 0.017, 'stem');
  A('asa', [vb(0.56), vb(0.7), vb(0.85), vb(1.0)], 0.006, 'stem');
  both(s => {
    const B = bsP(0.25, 0, 1.02);
    A('vertebral', [[0.1 * s, -1.6, -0.3], bsP(0.75, 0.6 * s, 1.15), bsP(0.6, 0.35 * s, 1.15), vb(0.47)], 0.014, 'stem');
    A('pica', [bsP(0.62, 0.55 * s, 1.15), bsP(0.66, 1.4 * s, 1.15), bsP(0.7, 2.4 * s, 1.15), [0.18 * s, -0.98, -0.75], [0.3 * s, -0.9, -0.98]], 0.008, 'stem');
    A('aica', [vb(0.44), bsP(0.43, 0.9 * s, 1.1), [0.3 * s, -0.75, -0.42], [0.42 * s, -0.78, -0.62]], 0.008, 'stem');
    A('sca', [vb(0.27), bsP(0.25, 0.9 * s, 1.12), bsP(0.24, 1.8 * s, 1.2), [0.22 * s, -0.45, -0.6], [0.36 * s, -0.47, -0.82]], 0.009, 'stem');
    A('pca', [B, [0.1 * s, -0.24, 0.0], bsP(0.12, 1.2 * s, 1.25), bsP(0.1, 2.2 * s, 1.3), [0.15 * s, -0.24, -0.6], [0.1 * s, -0.2, -0.86], [0.06 * s, -0.06, -1.0]], 0.012);
    const ica = [0.15 * s, -0.25, 0.2];
    A('pcom', [[0.1 * s, -0.24, 0.0], [0.13 * s, -0.25, 0.1], ica], 0.007);
    A('ica', [[0.17 * s, -0.75, 0.2], [0.19 * s, -0.5, 0.26], [0.16 * s, -0.36, 0.17], ica], 0.02);
    const acaPts = [ica, [0.07 * s, -0.22, 0.32], [0.02 * s, -0.17, 0.38], [0.02 * s, -0.04, 0.58], [0.02 * s, 0.14, 0.65], [0.02 * s, 0.33, 0.5], [0.02 * s, 0.38, 0.15], [0.02 * s, 0.36, -0.2], [0.02 * s, 0.25, -0.45]];
    A('aca', acaPts, 0.011);
    // MCA: M1 lateral into the Sylvian fissure, then cortical branches over the convexity
    const m1 = [ica, [0.3 * s, -0.24, 0.2], [0.46 * s, -0.17, 0.14]];
    A('mca', m1, 0.016);
    const ins = [0.52 * s, -0.12, 0.08];
    const branches = [[[0.62, -0.05, 0.42], [0.55, 0.35, 0.55], [0.4, 0.62, 0.5]], [[0.75, 0.15, 0.25], [0.6, 0.55, 0.15], [0.45, 0.8, 0.02]], [[0.82, 0.1, -0.05], [0.68, 0.5, -0.1], [0.5, 0.75, -0.25]], [[0.8, 0.05, -0.25], [0.7, 0.35, -0.42], [0.55, 0.45, -0.6]],
      [[0.85, -0.15, -0.2], [0.72, -0.05, -0.55], [0.55, 0.05, -0.78]], [[0.85, -0.35, 0.0], [0.8, -0.4, -0.3], [0.6, -0.4, -0.6]], [[0.8, -0.42, 0.25], [0.7, -0.55, 0.38]],
      [[0.7, -0.15, 0.6], [0.5, 0.05, 0.85]], [[0.78, 0.25, 0.42], [0.6, 0.62, 0.35], [0.42, 0.85, 0.25]], [[0.85, -0.1, -0.42], [0.62, 0.25, -0.72]], [[0.82, -0.3, -0.5], [0.58, -0.25, -0.82]], [[0.86, -0.48, 0.12], [0.78, -0.58, -0.12]], [[0.86, 0.15, 0.08], [0.72, 0.5, 0.02], [0.55, 0.72, -0.1]]];
    branches.forEach(br => {
      const pts = [m1[2], ins];
      br.forEach(d => pts.push(surf(s, d[0], d[1], d[2], 0.012)));
      A('mca', pts, t => 0.012 * (1 - 0.6 * t) + 0.002);
    });
    // ACA cortical branches (frontopolar, callosomarginal, paracentral, precuneal) over the medial surface onto the vertex
    [[4, 0.78, 0.25], [5, 0.48, 0.55], [6, 0.12, 0.75], [7, -0.25, 0.7], [8, -0.55, 0.5]].forEach(([k, lz, ly]) => {
      A('aca', [acaPts[k], surf(s, -0.9, ly, lz, 0.008), surf(s, -0.5, ly + 0.25, lz, 0.012), surf(s, 0.05, 0.98, lz * 0.95, 0.012)], t => 0.008 * (1 - 0.6 * t) + 0.002);
    });
    // PCA cortical branches: calcarine, parieto-occipital, posterior temporal
    const pe = [0.15 * s, -0.24, -0.6];
    A('pca', [pe, surf(s, -0.85, -0.1, -0.8, 0.008), surf(s, -0.6, 0.0, -1, 0.012)], t => 0.008 * (1 - 0.5 * t) + 0.002);
    A('pca', [pe, surf(s, -0.85, 0.3, -0.7, 0.008), surf(s, -0.6, 0.6, -0.6, 0.012)], t => 0.007 * (1 - 0.5 * t) + 0.002);
    A('pca', [[0.12 * s, -0.24, -0.35], surf(s, 0.15, -0.92, -0.35, 0.012), surf(s, 0.45, -0.85, -0.05, 0.012)], t => 0.007 * (1 - 0.5 * t) + 0.002);
  });
  A('acom', [[-0.025, -0.17, 0.385], [0, -0.165, 0.39], [0.025, -0.17, 0.385]], 0.007);
});

step('Threading cranial nerves III–XII', () => {
  const M = () => makeMat({ tint: TINT.cn, tis: TIS.cn, alpha: 0.95 });
  const N = (id, pts, r) => addMesh(attrs(tubeG(pts, r, 30, 10), id, { grp: 'stem' }), 'stem', 'cn', M());
  both(s => {
    N('cn3', [bsP(0.12, 0.2 * s, 0.95), [0.08 * s, -0.27, 0.05], [0.14 * s, -0.29, 0.22]], 0.012);
    N('cn4', [bsP(0.2, (Math.PI - 0.3) * s, 1.0), bsP(0.19, 1.6 * s, 1.15), bsP(0.17, 0.8 * s, 1.25), [0.17 * s, -0.31, 0.2]], 0.006);
    N('cn5', [bsP(0.35, 1.05 * s, 0.95), [0.27 * s, -0.5, -0.12], [0.36 * s, -0.48, 0.02]], t => 0.03 - 0.008 * t);
    N('cn6', [bsP(0.48, 0.25 * s, 0.98), [0.07 * s, -0.55, 0.0], [0.1 * s, -0.42, 0.18]], 0.007);
    N('cn7', [bsP(0.49, 1.2 * s, 0.95), [0.27 * s, -0.71, -0.22], [0.4 * s, -0.7, -0.2]], 0.011);
    N('cn8', [bsP(0.5, 1.4 * s, 0.95), [0.28 * s, -0.75, -0.26], [0.42 * s, -0.74, -0.24], [0.5 * s, -0.77, -0.21]], 0.014);
    [0.54, 0.58, 0.62].forEach((t, k) => N(k === 0 ? 'cn9' : 'cn10', [bsP(t, 1.45 * s, 0.97), [0.24 * s, -0.86 - 0.03 * k, -0.33], [0.36 * s, -0.92 - 0.02 * k, -0.34]], 0.008 + 0.002 * k));
    N('cn11', [[0.08 * s, -1.45, -0.44], [0.16 * s, -1.15, -0.4], [0.27 * s, -0.98, -0.36], [0.37 * s, -0.97, -0.35]], 0.007);
    [0.58, 0.64].forEach(t => N('cn12', [bsP(t, 0.55 * s, 0.98), [0.12 * s, -0.97, -0.18], [0.22 * s, -1.03, -0.06]], 0.008));
  });
});

/* key positions used by the pathways (filled in during the build) */
const K = {};
const kv = (k, s) => K[k + (s > 0 ? 'R' : 'L')];
step('Wiring sensory relays · lemnisci, spinothalamic tract, cerebellar peduncles', () => {
  const ST = (id, pts, rf, tint, tis, grp = 'stem', layer = 'hind', alpha) => addMesh(attrs(tubeG(pts, rf, Math.max(40, pts.length * 16), 12), id, { grp }), grp, layer, makeMat({ tint, tis, alpha: alpha ?? 0.9 }));
  const SE = (id, c, r, tint, tis, grp = 'stem', layer = 'hind', alpha) => addMesh(attrs(ellG(c, r, null, 28, 20), id, { grp }), grp, layer, makeMat({ tint, tis, alpha: alpha ?? 0.9 }));
  both(s => {
    const cb = 'cereb';
    // dorsal columns (fasciculus gracilis & cuneatus) and their nuclei
    ST('dcn', [bsP(0.995, (PI - 0.2) * s, 0.8), bsP(0.9, (PI - 0.2) * s, 0.82), bsP(0.78, (PI - 0.18) * s, 0.84), bsP(0.69, (PI - 0.15) * s, 0.85)], 0.016, 0xff8ae0, 0xe8d6c8);
    ST('dcn', [bsP(0.995, (PI - 0.5) * s, 0.8), bsP(0.9, (PI - 0.5) * s, 0.83), bsP(0.78, (PI - 0.47) * s, 0.86), bsP(0.68, (PI - 0.45) * s, 0.88)], 0.016, 0xff8ae0, 0xe8d6c8);
    SE('dcn', bsP(0.69, (PI - 0.15) * s, 0.85), [0.022, 0.03, 0.022], 0xff5ad8, 0xb89089);
    SE('dcn', bsP(0.68, (PI - 0.45) * s, 0.88), [0.025, 0.032, 0.025], 0xff5ad8, 0xb89089);
    // internal arcuate fibres (sensory decussation) from the opposite nuclei into this lemniscus
    ST('ml', [bsP(0.69, -(PI - 0.3) * s, 0.8), bsP(0.68, -1.2 * s, 0.5), bsP(0.67, 0, 0.3), bsP(0.66, 0.15 * s, 0.45)], 0.006, 0xff5ad8, 0xe8d6c8);
    // medial lemniscus
    K['ml' + (s > 0 ? 'R' : 'L')] = [bsP(0.66, 0.15 * s, 0.45), bsP(0.55, 0.2 * s, 0.4), bsP(0.4, 0.5 * s, 0.25), bsP(0.3, 0.9 * s, 0.35), bsP(0.15, 1.2 * s, 0.6), bsP(0.05, 1.1 * s, 0.7), [0.19 * s, -0.03, -0.15]];
    ST('ml', kv('ml', s), 0.012, 0xff5ad8, 0xe8d6c8);
    // spinothalamic tract: dorsal horn, crossing in the anterior white commissure, then up the opposite side
    K['stt' + (s > 0 ? 'R' : 'L')] = [bsP(0.995, -(PI - 0.9) * s, 0.55), bsP(0.985, -0.3 * s, 0.25), bsP(0.96, 0.95 * s, 0.72), bsP(0.7, 1.3 * s, 0.75), bsP(0.55, 1.35 * s, 0.78), bsP(0.4, 1.3 * s, 0.6), bsP(0.25, 1.4 * s, 0.75), bsP(0.1, 1.35 * s, 0.75), [0.19 * s, -0.05, -0.15]];
    ST('stt', kv('stt', s), 0.011, 0xff4a5a, 0xe8d6c8);
    // dentate nucleus: a crumpled bag of grey matter
    const dc = [0.17 * s, -0.64, -0.68];
    const dg = ellG(dc, [0.06, 0.045, 0.07], null, 40, 28);
    { const p = dg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - dc[0], y = p.getY(i) - dc[1], z = p.getZ(i) - dc[2]; const k = 1 + 0.15 * Math.sin(Math.atan2(y, z) * 11 + x * 40); p.setXYZ(i, dc[0] + x * (0.9 + 0.1 * k), dc[1] + y * k, dc[2] + z * k); } dg.computeVertexNormals(); }
    addMesh(attrs(dg, 'dentate', { grp: 'cereb' }), 'cereb', 'hind', makeMat({ tint: 0xff7ad0, tis: 0x9a6a64 }));
    K['dent' + (s > 0 ? 'R' : 'L')] = dc;
    // superior cerebellar peduncle → decussation → opposite red nucleus → VL thalamus
    K['scp' + (s > 0 ? 'R' : 'L')] = [[0.15 * s, -0.6, -0.63], [0.11 * s, -0.48, -0.5], bsP(0.22, (PI - 0.75) * s, 0.55), bsP(0.17, 0, 0.12), [-0.045 * s, -0.18, -0.16]];
    ST('scp', kv('scp', s), t => 0.024 - 0.01 * t, 0x6affea, TIS.wm, cb);
    ST('scp', [[-0.045 * s, -0.18, -0.16], [-0.12 * s, -0.1, -0.1], [-0.19 * s, -0.02, -0.07]], 0.008, 0x6affea, TIS.wm, cb);
    // inferior cerebellar peduncle
    ST('icp', [bsP(0.66, 1.9 * s, 0.9), bsP(0.55, 2.1 * s, 0.98), [0.17 * s, -0.72, -0.46], [0.27 * s, -0.7, -0.58]], t => 0.028 - 0.006 * t, TINT.hind, TIS.wm, cb);
    // auditory brainstem: cochlear nuclei, trapezoid body, superior olive, lateral lemniscus, brachium of the IC
    SE('cochlear_nuc', bsP(0.47, 1.45 * s, 0.97), [0.026, 0.03, 0.026], 0xb07aff, TIS.grey);
    SE('sup_olive', bsP(0.4, 0.9 * s, 0.55), [0.022, 0.03, 0.02], 0xb07aff, TIS.grey);
    ST('sup_olive', [bsP(0.47, -1.45 * s, 0.9), bsP(0.43, -0.6 * s, 0.5), bsP(0.41, 0, 0.45), bsP(0.4, 0.9 * s, 0.55)], 0.006, 0xb07aff, TIS.wm);
    K['ll' + (s > 0 ? 'R' : 'L')] = [bsP(0.4, 0.9 * s, 0.6), bsP(0.3, 1.3 * s, 0.85), bsP(0.2, 1.6 * s, 0.92), bsP(0.15, (PI - 0.42) * s, 0.98)];
    ST('lat_lemn', kv('ll', s), 0.01, 0xb07aff, TIS.wm);
    ST('inf_coll', [bsP(0.15, (PI - 0.42) * s, 0.98), bsP(0.08, 1.7 * s, 1.05), [0.145 * s, -0.1, -0.28]], 0.011, 0x7cffc9, TIS.wm);
    // limbic & reward bundles
    const D = s > 0 ? 'deepR' : 'deepL';
    ST('mtt', [[0.035 * s, -0.18, 0.08], [0.07 * s, -0.08, 0.05], [0.11 * s, 0.03, 0.05]], 0.008, 0xd78aff, TIS.wm, D, 'deep');
    K['cing' + (s > 0 ? 'R' : 'L')] = [[0.08 * s, -0.04, 0.48], [0.08 * s, 0.14, 0.64], [0.08 * s, 0.33, 0.45], [0.08 * s, 0.39, 0.1], [0.08 * s, 0.37, -0.25], [0.09 * s, 0.24, -0.52], [0.12 * s, 0.02, -0.6], [0.17 * s, -0.16, -0.47], [0.22 * s, -0.27, -0.28]];
    ST('cingulum', kv('cing', s), 0.014, 0xd78aff, TIS.wm, D, 'deep', 0.8);
    K['arc' + (s > 0 ? 'R' : 'L')] = [[0.6 * s, -0.22, -0.28], [0.58 * s, -0.06, -0.46], [0.55 * s, 0.17, -0.4], [0.52 * s, 0.27, -0.12], [0.5 * s, 0.18, 0.16], [0.53 * s, 0.05, 0.34]];
    ST('arcuate', kv('arc', s), t => 0.02 - 0.004 * t, 0xffb347, TIS.wm, D, 'deep', 0.8);
    SE('accumbens', [0.12 * s, -0.06, 0.36], [0.045, 0.035, 0.05], TINT.deep, TIS.bg, D, 'deep');
    // choroid plexus along the lateral ventricle (glomus in the atrium)
    addMesh(attrs(tubeG([[0.1 * s, 0.18, 0.14], [0.11 * s, 0.2, -0.02], [0.14 * s, 0.19, -0.22], [0.2 * s, 0.11, -0.36], [0.29 * s, -0.01, -0.36], [0.33 * s, -0.15, -0.18], [0.32 * s, -0.21, 0.02]],
      t => 0.011 + 0.005 * Math.sin(t * 90) + 0.022 * gs(t - 0.5, 0.08), 140, 10), 'choroid', { grp: D }), D, 'vent', makeMat({ tint: 0xff6bd8, tis: 0xb05070, alpha: 0.8 }));
    // sense organs: eye, cochlea, dorsal root ganglion
    const eye = [0.33 * s, -0.47, 0.93];
    addMesh(attrs(ellG(eye, [0.13, 0.13, 0.13], null, 40, 28), 'retina', { grp: D }), D, 'so', makeMat({ tint: 0xffe14a, tis: 0xf2ece4, alpha: 0.55 }));
    addMesh(attrs(ellG([eye[0], eye[1], eye[2] + 0.11], [0.06, 0.06, 0.035], null, 24, 16), 'retina', { grp: D }), D, 'so', makeMat({ tint: 0x9ad8ff, tis: 0x5a7a90, alpha: 0.5 }));
    K['eye' + (s > 0 ? 'R' : 'L')] = [eye[0] - 0.02 * s, eye[1] + 0.03, eye[2] - 0.12];
    K['eyeF' + (s > 0 ? 'R' : 'L')] = [eye[0], eye[1], eye[2] + 0.16];
    const cc = [0.52 * s, -0.77, -0.2], cpts = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * 2.6 * PI * 2, r = 0.055 * (1 - 0.72 * t); cpts.push([cc[0] + s * 0.035 * t, cc[1] + r * Math.cos(a), cc[2] + r * Math.sin(a)]); }
    addMesh(attrs(tubeG(cpts, t => 0.016 * (1 - 0.55 * t), 160, 10), 'cochlea', { grp: 'stem' }), 'stem', 'so', makeMat({ tint: 0xb07aff, tis: 0xe8dcc8 }));
    K['coch' + (s > 0 ? 'R' : 'L')] = [cc[0] + 0.02 * s, cc[1], cc[2]];
    const ri = bsP(0.88, (PI - 0.55) * s, 1.0), vr = bsP(0.88, 0.6 * s, 1.0);
    const gang = [0.19 * s, ri[1] - 0.04, ri[2] + 0.02], jn = [0.25 * s, ri[1] - 0.07, ri[2] + 0.07], sn = [0.4 * s, ri[1] - 0.14, ri[2] + 0.18];
    ST('drg', [ri, [0.1 * s, ri[1] - 0.02, ri[2] + 0.005], gang], 0.009, 0xffe066, TIS.cn, 'stem', 'so');
    SE('drg', gang, [0.032, 0.026, 0.042], 0xffe066, TIS.cn, 'stem', 'so');
    ST('drg', [gang, jn, sn], 0.012, 0xffe066, TIS.cn, 'stem', 'so');
    ST('cord', [vr, [0.12 * s, vr[1] - 0.04, vr[2] + 0.02], jn], 0.008, 0xffe066, TIS.cn, 'stem', 'so');
    K['ri' + (s > 0 ? 'R' : 'L')] = ri; K['vr' + (s > 0 ? 'R' : 'L')] = vr; K['drg' + (s > 0 ? 'R' : 'L')] = gang; K['sn' + (s > 0 ? 'R' : 'L')] = sn; K['jn' + (s > 0 ? 'R' : 'L')] = jn;
  });
  // midline: periaqueductal grey and the roof plexuses
  addMesh(attrs(tubeG([[0, -0.1, -0.3], [0, -0.3, -0.34], [0, -0.44, -0.37]], 0.032, 30, 16), 'pag', { grp: 'stem' }), 'stem', 'hind', makeMat({ tint: 0x9ad8ff, tis: 0x9a8a88, alpha: 0.55 }));
  addMesh(attrs(tubeG([[0, 0.035, 0.12], [0, 0.04, -0.05], [0, 0.02, -0.24]], t => 0.008 + 0.003 * Math.sin(t * 50), 50, 8), 'choroid', { grp: 'mid' }), 'mid', 'vent', makeMat({ tint: 0xff6bd8, tis: 0xb05070, alpha: 0.8 }));
  addMesh(attrs(tubeG([[0, -0.63, -0.5], [0, -0.72, -0.49], [0, -0.82, -0.46]], t => 0.009 + 0.004 * Math.sin(t * 40), 40, 8), 'choroid', { grp: 'stem' }), 'stem', 'vent', makeMat({ tint: 0xff6bd8, tis: 0xb05070, alpha: 0.8 }));
});

step('Seeding brainstem nuclei · cranial nerve columns, reticular core', () => {
  const MOT = 0xff9b4a, SEN = 0x5ad8ff, VIS = 0xff6bd8, AUT = 0xffe066, RET = 0x9ad8ff;
  const NE = (id, c, r, tint, tis = TIS.grey, a = 0.9) => addMesh(attrs(ellG(c, r, null, 20, 14), id, { grp: 'stem' }), 'stem', 'hind', makeMat({ tint, tis, alpha: a }));
  const NT = (id, pts, r, tint, tis = TIS.grey, a = 0.9) => addMesh(attrs(tubeG(pts, r, Math.max(24, pts.length * 10), 10), id, { grp: 'stem' }), 'stem', 'hind', makeMat({ tint, tis, alpha: a }));
  const col = (t0, t1, ang, mul, n = 5) => { const o = []; for (let k = 0; k < n; k++) o.push(bsP(lerp(t0, t1, k / (n - 1)), ang, mul)); return o; };
  both(s => {
    // midbrain
    NE('cn3_nuc', bsP(0.1, (PI - 0.22) * s, 0.4), [0.016, 0.045, 0.02], MOT);
    NE('ew_nuc', bsP(0.08, (PI - 0.1) * s, 0.5), [0.008, 0.03, 0.01], AUT);
    NE('cn4_nuc', bsP(0.18, (PI - 0.22) * s, 0.42), [0.013, 0.02, 0.014], MOT);
    NE('pretectal', bsP(0.015, (PI - 0.55) * s, 0.8), [0.02, 0.018, 0.022], VIS);
    NT('cn3', [bsP(0.1, (PI - 0.22) * s, 0.4), bsP(0.11, 0.6 * s, 0.25), bsP(0.12, 0.2 * s, 0.95)], 0.006, TINT.cn, TIS.cn);
    NT('mes5', col(0.04, 0.34, (PI - 0.75) * s, 0.62), 0.007, SEN);
    // pons
    NE('pr5', bsP(0.35, 1.75 * s, 0.68), [0.028, 0.03, 0.03], SEN);
    NE('mo5', bsP(0.35, 1.35 * s, 0.55), [0.022, 0.028, 0.026], MOT);
    NT('sp5', [bsP(0.36, 1.85 * s, 0.75), ...col(0.45, 0.98, 1.95 * s, 0.76, 6)], t => 0.02 - 0.006 * t, SEN);
    NT('cn5', [bsP(0.35, 1.05 * s, 0.95), bsP(0.35, 1.5 * s, 0.7), bsP(0.36, 1.85 * s, 0.75)], 0.008, TINT.cn, TIS.cn);
    NE('cn6_nuc', bsP(0.44, (PI - 0.22) * s, 0.72), [0.018, 0.02, 0.018], MOT);
    NE('pprf', bsP(0.4, (PI - 0.45) * s, 0.45), [0.018, 0.04, 0.02], MOT, TIS.grey, 0.75);
    const fn = bsP(0.46, 2.1 * s, 0.55), ab = bsP(0.44, (PI - 0.22) * s, 0.72);
    NE('fac_nuc', fn, [0.022, 0.03, 0.024], MOT);
    NT('fac_nuc', [fn, bsP(0.44, (PI - 0.55) * s, 0.7), [ab[0] + 0.0 * s, ab[1] + 0.025, ab[2] - 0.022], bsP(0.43, (PI - 0.05) * s, 0.75), bsP(0.45, 1.6 * s, 0.75), bsP(0.49, 1.2 * s, 0.95)], 0.006, MOT);
    NT('cn6', [ab, bsP(0.46, 0.4 * s, 0.5), bsP(0.48, 0.25 * s, 0.98)], 0.005, TINT.cn, TIS.cn);
    NT('vest_nuc', col(0.42, 0.6, (PI - 0.95) * s, 0.86, 4), 0.026, SEN);
    NE('lc', bsP(0.3, (PI - 0.5) * s, 0.86), [0.01, 0.035, 0.012], 0x6a8aff, 0x30304a);
    // medulla
    NT('solitary', col(0.48, 0.72, (PI - 0.55) * s, 0.72, 4), 0.013, AUT);
    NT('dmnx', col(0.55, 0.72, (PI - 0.3) * s, 0.8, 4), 0.011, AUT);
    NT('cn12_nuc', col(0.55, 0.73, (PI - 0.11) * s, 0.8, 4), 0.012, MOT);
    NT('cn12', [bsP(0.62, (PI - 0.11) * s, 0.8), bsP(0.62, 0.9 * s, 0.4), bsP(0.62, 0.55 * s, 0.98)], 0.005, TINT.cn, TIS.cn);
    NT('ambiguus', col(0.52, 0.7, 1.75 * s, 0.5, 4), 0.01, MOT);
    // MLF and reticular core
    NT('mlf', col(0.03, 0.85, (PI - 0.15) * s, 0.55, 8), 0.009, 0xd0f0ff, TIS.wm);
    NT('retic', col(0.04, 0.74, (PI - 1.15) * s, 0.42, 8), 0.04, RET, TIS.grey, 0.35);
  });
  NT('raphe', [0, 1, 2, 3, 4, 5, 6].map(k => bsP(lerp(0.12, 0.7, k / 6), PI, 0.3)), 0.012, 0xb48cff, TIS.grey, 0.7);
});

step('Sculpting spinal grey matter & cord tracts', () => {
  // right half of the grey "butterfly" (u lateral, v anterior +), as fractions of the cord radius
  const half = [[0, 0.14], [0.1, 0.28], [0.16, 0.58], [0.34, 0.66], [0.5, 0.48], [0.46, 0.2], [0.4, 0.04], [0.27, -0.08], [0.22, -0.22], [0.3, -0.56], [0.4, -0.84], [0.3, -0.9], [0.18, -0.62], [0.09, -0.24], [0, -0.07]];
  const ring = [...half, ...half.slice(1, -1).reverse().map(([u, v]) => [-u, v])];
  const rid = ([u, v]) => v > 0.22 ? 'ventral_horn' : v < -0.2 ? 'dorsal_horn' : 'cord_grey';
  const n = 36, M = ring.length, pos = [], ids = [];
  for (let i = 0; i <= n; i++) {
    const t = lerp(0.75, 0.995, i / n), C = SPINE.getPointAt(t), T = SPINE.getTangentAt(t);
    const A = new THREE.Vector3(0, 0, 1).addScaledVector(T, -T.z).normalize();
    const [lat, ant, post] = bsR(t);
    ring.forEach(([u, v]) => { pos.push(C.x + u * lat * 0.92, C.y + A.y * v * (v > 0 ? ant : post) * 0.92, C.z + A.z * v * (v > 0 ? ant : post) * 0.92); ids.push(rid([u, v])); });
  }
  const idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  attrs(g, i => ids[i], { grp: 'stem' });
  addMesh(g, 'stem', 'hind', makeMat({ tint: 0xffb04a, tis: 0xa88078, alpha: 0.85 }));
  addMesh(attrs(tubeG([0.75, 0.85, 0.95, 0.995].map(t => bsP(t, 0, 0.02)), 0.006, 24, 8), 'cord_grey', { grp: 'stem' }), 'stem', 'hind', makeMat({ tint: TINT.vent, tis: TIS.vent, alpha: 0.6 }));
  const TR = (id, pts, r, tint) => addMesh(attrs(tubeG(pts, r, Math.max(30, pts.length * 12), 10), id, { grp: 'stem' }), 'stem', 'hind', makeMat({ tint, tis: TIS.wm, alpha: 0.85 }));
  const col = (t0, t1, ang, mul, k = 4) => { const o = []; for (let i = 0; i < k; i++) o.push(bsP(lerp(t0, t1, i / (k - 1)), ang, mul)); return o; };
  both(s => {
    TR('cst', [bsP(0.75, -0.25 * s, 0.45), ...col(0.79, 0.995, (PI / 2 + 0.55) * s, 0.66)], 0.016, 0xff9b4a);           // lateral CST (crossed at the decussation)
    TR('cst', col(0.74, 0.995, 0.16 * s, 0.72), 0.009, 0xff9b4a);                                                       // anterior CST (uncrossed)
    TR('spinocereb', [...col(0.995, 0.72, (PI / 2 + 0.28) * s, 0.9), bsP(0.66, 1.9 * s, 0.9)], 0.01, 0x6affea);       // dorsal SCT → ICP
    TR('spinocereb', [...col(0.995, 0.6, (PI / 2 - 0.3) * s, 0.9), bsP(0.4, 1.6 * s, 0.92), bsP(0.25, 1.75 * s, 0.9), [0.15 * s, -0.6, -0.63]], 0.009, 0x6affea); // ventral SCT → SCP
    TR('rubrospinal', [[-0.045 * s, -0.18, -0.16], bsP(0.13, 0, 0.3), bsP(0.25, 1.1 * s, 0.55), bsP(0.45, 1.35 * s, 0.55), bsP(0.65, 1.5 * s, 0.6), ...col(0.8, 0.995, (PI / 2 + 0.2) * s, 0.55, 3)], 0.008, 0xff6b6b);
    TR('vestibulospinal', [bsP(0.5, (PI - 0.95) * s, 0.86), bsP(0.58, 1.3 * s, 0.6), bsP(0.68, 0.8 * s, 0.6), ...col(0.8, 0.995, 0.6 * s, 0.75, 3)], 0.008, 0x9ad8ff);
  });
});

step('Draining veins · superior sagittal sinus, bridging veins', () => {
  const M = () => makeMat({ tint: 0x7a6aff, tis: 0x3a2f7a, alpha: 0.95 });
  const pts = [];
  for (let k = 0; k <= 12; k++) { const th = lerp(-0.2, PI + 0.3, k / 12), p = surf(1, -0.3, Math.sin(th), Math.cos(th), 0.035); pts.push([0, p[1] + 0.03, p[2]]); }
  K.sss = pts;
  addMesh(attrs(tubeG(pts, t => 0.014 + 0.022 * t, 200, 12), 'sss', { grp: 'mid' }), 'mid', 'art', M());
  both(s => [0.55, 0.3, 0.05, -0.2, -0.45].forEach((z, k) => {
    const a = surf(s, 0.7, 0.55, z, 0.012), b = surf(s, 0.3, 0.92, z * 0.95, 0.014), c = surf(s, -0.2, 1, z * 0.9, 0.025);
    addMesh(attrs(tubeG([a, b, [c[0] * 0.4, c[1] + 0.02, c[2]]], t => 0.004 + 0.004 * t, 40, 8), 'sss', { grp: s > 0 ? 'hemiR' : 'hemiL' }), s > 0 ? 'hemiR' : 'hemiL', 'art', M());
  }));
});

const LINES = [];
step('Tracing projection fibres · corticospinal tract, optic radiation', () => {
  const pre = [], vis = [], par = [];
  const hg = CORTEX.find(m => m.parent === G.hemiR).geometry, P = hg.attributes.position, RID = hg.userData.RID, Nn = hg.attributes.normal;
  for (let i = 0; i < P.count; i += 7) {
    const id = RID[i];
    if (id === 'precentral' && rnd() < 0.35) pre.push(i);
    if ((id === 'cuneus' || id === 'lingual') && P.getX(i) < 0.2 && rnd() < 0.6) vis.push(i);
    if ((id === 'sfg' || id === 'spl' || id === 'postcentral' || id === 'mfg') && rnd() < 0.08) par.push(i);
  }
  const pick = (arr, k) => { const out = []; for (let j = 0; j < k && arr.length; j++) out.push(arr[Math.floor(rnd() * arr.length)]); return out; };
  const vpt = (i, d = 0.03) => [P.getX(i) - Nn.getX(i) * d, P.getY(i) - Nn.getY(i) * d, P.getZ(i) - Nn.getZ(i) * d];
  const J = (a, k = 0.015) => [a[0] + (rnd() - 0.5) * k, a[1] + (rnd() - 0.5) * k, a[2] + (rnd() - 0.5) * k];
  const build = (paths, id, tint) => {
    const pos = [], tt = [], seed = [], rid = [];
    paths.forEach(pts => {
      const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
      const N = 70, sd = rnd(); let prev = c.getPointAt(0);
      for (let i = 1; i <= N; i++) { const p = c.getPointAt(i / N); pos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); tt.push((i - 1) / N, i / N); seed.push(sd, sd); rid.push(ix(id), ix(id)); prev = p; }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tt', new THREE.Float32BufferAttribute(tt, 1));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1)); g.setAttribute('rid', new THREE.Float32BufferAttribute(rid, 1));
    const l = new THREE.LineSegments(g, makeLineMat(tint)); l.userData.layer = 'tract'; l.userData.line = true; G.mid.add(l);
    (LAYER.tract = LAYER.tract || []).push(l); PICK.push(l); LINES.push(l);
    // centroid
    const box = new THREE.Box3().setFromBufferAttribute(g.attributes.position); const c = box.getCenter(new THREE.Vector3());
    if (!CENT[id]) CENT[id] = { s: [c.x, c.y, c.z], n: [0, 0, 0], c: 1, grp: 'mid', line: box.getSize(new THREE.Vector3()).length() * 0.25 };
  };
  const cst = [], ora = [], cor = [], cc = [];
  both(s => {
    pick(pre, MOBILE ? 22 : 40).forEach(i => {
      const a = vpt(i); a[0] *= s;
      const ic = J([0.245 * s, 0.02, -0.07], 0.04);
      cst.push([a, J([(a[0] + ic[0]) / 2, (a[1] + ic[1]) / 2 + 0.05, (a[2] + ic[2]) / 2]), ic, J([0.13 * s, -0.14, -0.08], 0.02), J(bsP(0.3, 0.45 * s, 0.55), 0.03), J(bsP(0.42, 0.35 * s, 0.55), 0.03), J(bsP(0.62, 0.28 * s, 0.6), 0.01), bsP(0.76, -0.4 * s, 0.4), J(bsP(0.95, -1.2 * s, 0.6), 0.01)]);
    });
    pick(vis, MOBILE ? 16 : 30).forEach((i, k) => {
      const a = vpt(i); a[0] *= s;
      const lgn = J([0.2 * s, -0.085, -0.25], 0.02);
      if (k % 2) ora.push([lgn, J([0.3 * s, -0.12, -0.12], 0.03), J([0.36 * s, -0.17, 0.02], 0.03), J([0.4 * s, -0.08, -0.25], 0.03), J([0.36 * s, -0.0, -0.55], 0.03), a]);
      else ora.push([lgn, J([0.3 * s, 0.0, -0.36], 0.03), J([0.3 * s, 0.04, -0.6], 0.03), a]);
    });
    pick(par, MOBILE ? 14 : 26).forEach(i => {
      const a = vpt(i); a[0] *= s;
      cor.push([J([0.2 * s, -0.02, -0.05], 0.05), J([(a[0] + 0.2 * s) / 2, (a[1] + 0.0) / 2 + 0.06, a[2] * 0.7], 0.03), a]);
    });
  });
  pick(par, MOBILE ? 16 : 30).forEach(i => {
    const a = vpt(i, 0.05), b = [-a[0], a[1], a[2]];
    cc.push([a, [a[0] * 0.5, Math.max(0.3, a[1] * 0.6), a[2] * 0.8], [0, 0.29, clamp(a[2] * 0.8, -0.4, 0.45)], [b[0] * 0.5, Math.max(0.3, b[1] * 0.6), b[2] * 0.8], b]);
  });
  build(cst, 'cst', 0xff9b4a); build(ora, 'optic_rad', 0x8dff6a); build(cor, 'corona', 0x9ad8ff); build(cc, 'cc_body', 0xd9a6ff);
});

/* ---------- extension modules (anat-*.js register into window.CEREBRA_EXT) ---------- */
// Each module: { name, build(API), pathways(API) -> [PW objects], proj: { id: [targetIds] }, sections: [SECTIONS objects] }
const EXT = window.CEREBRA_EXT = window.CEREBRA_EXT || [];
const XAPI = (() => {
  const grpOf = (c, o) => o.grp || (c[0] > 0.012 ? 'deepR' : c[0] < -0.012 ? 'deepL' : 'mid');
  const arr = r => Array.isArray(r) ? r : [r, r, r];
  const mat = o => { const m = makeMat({ tint: o.tint ?? TINT.deep, tis: o.tis ?? TIS.grey, alpha: o.alpha ?? 0.85, shell: o.shell }); m.uniforms.uAlpha.value *= 0.5; return m; };  // dimmer in hologram so ~250 added structures don't wash out to white
  const A = {
    THREE, R, TINT, TIS, PI, lerp, both, bsP, bsR, SPINE, surf, K, kv, ellG, tubeG, attrs, addMesh, makeMat,
    // ellipsoid nucleus at c (world coords). o: { tint, tis, alpha, grp, layer, rot, seg }
    ell(id, c, r, o = {}) { const grp = grpOf(c, o); const sg = o.seg || [20, 14]; return addMesh(attrs(ellG(c, arr(r), o.rot, sg[0], sg[1]), id, { grp }), grp, o.layer || 'deep', mat(o)); },
    // tube through pts; rad = number or t => number. o: { tint, tis, alpha, grp, layer, n, m, flat }
    tube(id, pts, rad, o = {}) { const mid = pts[Math.floor(pts.length / 2)]; const grp = grpOf(mid, o); return addMesh(attrs(tubeG(pts, rad, o.n || Math.max(24, pts.length * 10), o.m || 10, o.flat), id, { grp }), grp, o.layer || 'deep', mat(o)); },
    // mirrored pair: fn(s, mx) where s = +1 right / -1 left and mx([x,y,z]) mirrors x by s
    pair(fn) { both(s => fn(s, p => [p[0] * s, p[1], p[2]])); },
    // flattened patch lying on the cortical surface of side s, centred on direction (lx,ly,lz). size [w,h], thick
    patch(id, s, dir, size, o = {}) {
      const p = surf(s, dir[0], dir[1], dir[2], o.off ?? 0.012), q = surf(s, dir[0], dir[1], dir[2], 0.1);
      const n = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
      const g = new THREE.SphereGeometry(1, 18, 10); g.deleteAttribute('uv'); g.scale(size[0], size[1], o.thick || 0.006);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n))); g.translate(p[0], p[1], p[2]);
      const grp = s > 0 ? 'hemiR' : 'hemiL';
      return addMesh(attrs(g, id, { grp }), grp, o.layer || 'func', mat(Object.assign({ tint: 0xffe066, alpha: 0.7 }, o)));
    },
    centroid: id => C(id)
  };
  return A;
})();
step('Loading extended atlas modules', () => { EXT.forEach(m => { if (m.build) try { m.build(XAPI); } catch (e) { console.error('ext ' + m.name, e); } }); });

/* ---------- environment: projector, rings, dust ---------- */
const ENV = new THREE.Group(); scene.add(ENV);
step('Calibrating holographic projector', () => {
  const baseY = -1.9;
  const tex = (draw, s = 1024) => { const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'); draw(x, s); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  const ringTex = tex((x, s) => {
    x.translate(s / 2, s / 2); x.strokeStyle = '#39e1ff'; x.fillStyle = '#39e1ff';
    const R0 = s * 0.48;
    x.lineWidth = 3; x.globalAlpha = 0.9; x.beginPath(); x.arc(0, 0, R0, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 180; i++) { const a = i / 180 * Math.PI * 2, L = i % 15 === 0 ? 34 : i % 5 === 0 ? 18 : 9; x.globalAlpha = i % 15 === 0 ? 0.95 : 0.55; x.lineWidth = i % 15 === 0 ? 3 : 1.5; x.beginPath(); x.moveTo(Math.cos(a) * R0, Math.sin(a) * R0); x.lineTo(Math.cos(a) * (R0 - L), Math.sin(a) * (R0 - L)); x.stroke(); }
    x.globalAlpha = 0.5; x.lineWidth = 2; x.setLineDash([24, 12]); x.beginPath(); x.arc(0, 0, R0 * 0.82, 0, Math.PI * 2); x.stroke();
    x.setLineDash([]); x.globalAlpha = 0.85; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, R0 * 0.72, 0.2, 1.3); x.stroke(); x.beginPath(); x.arc(0, 0, R0 * 0.72, 2.6, 3.1); x.stroke(); x.beginPath(); x.arc(0, 0, R0 * 0.72, 4.2, 5.5); x.stroke();
    x.globalAlpha = 0.25; x.lineWidth = 1; for (let r = 0.2; r < 0.7; r += 0.08) { x.beginPath(); x.arc(0, 0, R0 * r, 0, Math.PI * 2); x.stroke(); }
    x.globalAlpha = 0.18; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * R0 * 0.7, Math.sin(a) * R0 * 0.7); x.stroke(); }
  });
  const mk = (r, tx, op, y, spd) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0x39e1ff })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.userData.spd = spd; ENV.add(m); return m; };
  mk(1.7, ringTex, 0.55, baseY, 0.05); mk(1.15, ringTex, 0.4, baseY + 0.01, -0.12); mk(2.6, ringTex, 0.16, baseY - 0.01, 0.02);
  const glowTex = tex((x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(120,230,255,.9)'); g.addColorStop(0.25, 'rgba(57,225,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }, 256);
  mk(1.0, glowTex, 0.7, baseY + 0.02, 0);
  // light cone
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.55, 1.75, 64, 1, true), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vU; void main(){ float a = pow(1.0 - vU.y, 2.2) * 0.12; a *= 0.75 + 0.25 * sin(vU.x * 80.0 + uTime * 2.0); gl_FragColor = vec4(0.22, 0.85, 1.0, a); }'
  }));
  cone.position.y = baseY + 0.875; ENV.add(cone);
  // dust
  const N = MOBILE ? 500 : 1100, dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const r = Math.sqrt(rnd()) * 3.2, a = rnd() * Math.PI * 2; dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = baseY + rnd() * 4.2; dp[i * 3 + 2] = Math.sin(a) * r; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dot = tex((x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }, 64);
  const dmat = new THREE.PointsMaterial({ size: 0.022, map: dot, color: 0x6fe8ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  dmat.onBeforeCompile = sh => { sh.uniforms.uTimeD = U.uTime; sh.vertexShader = 'uniform float uTimeD;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); transformed.y = -1.9 + mod(transformed.y + 1.9 + uTimeD * 0.05, 4.2);'); };
  const dust = new THREE.Points(dg, dmat); dust.frustumCulled = false;
  dust.userData.dust = true; ENV.add(dust);
  // slice plane indicator
  SLICE.mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4, 1, 1), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vU; void main(){ vec2 g = abs(fract(vU * 34.0) - 0.5); float l = 1.0 - smoothstep(0.44, 0.5, max(g.x, g.y)); float e = 1.0 - smoothstep(0.0, 0.01, min(min(vU.x, 1.0 - vU.x), min(vU.y, 1.0 - vU.y))); float r = length(vU - 0.5); gl_FragColor = vec4(0.25, 0.85, 1.0, (0.03 + (1.0 - l) * 0.0 + l * 0.0 + e * 0.6 + (1.0 - smoothstep(0.42, 0.5, max(g.x, g.y))) * 0.0) * (1.0 - smoothstep(0.3, 0.5, r)) + 0.06 * (1.0 - step(0.47, max(g.x,g.y))) * 0.0 + 0.1 * step(0.46, max(g.x, g.y)) * (1.0 - smoothstep(0.3, 0.5, r))); }'
  }));
  SLICE.mesh.visible = false; scene.add(SLICE.mesh);
});
const SLICE = { plane: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.1), mesh: null, planes: [] };
const clipped = p => S.slice && SLICE.planes.some(pl => pl.distanceToPoint(p) < 0);   // three.js keeps the positive side

/* =================================================================
   INTERACTION, HUD
   ================================================================= */
const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.02;
const mouse = new THREE.Vector2();
const tip = $('tip');
function pickAt(cx, cy) {
  const r = canvas.getBoundingClientRect();
  mouse.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const cand = PICK.filter(o => {
    if (!o.visible || !o.parent.visible) return false;
    if (S.deep && o.userData.cortex) return false;
    if (o.userData.line && !S.deep) return false;
    return true;
  });
  const hits = ray.intersectObjects(cand, false), ids = [];   // valid hit ids along the ray, nearest first
  for (const h of hits) {
    if (clipped(h.point)) continue;
    const o = h.object, g = o.geometry; let r = -1;
    if (o.userData.line) { const q = g.attributes.rid.getX(h.index); if (pickable(q)) r = q; }
    else {
      const a = h.face.a, rid = g.attributes.rid.getX(a), sid = g.attributes.sid.getX(a), bid = g.attributes.bid.getX(a);
      if (S.mode === 3 && bid >= 0 && pickable(bid)) r = bid;
      else if (o.userData.cortex && sid >= 0 && pickable(sid)) r = sid;
      else if (pickable(rid)) r = rid;
    }
    if (r < 0) continue;
    const id = IDS[r]; if (!id) continue;
    if (cutHit(h.point, id)) continue;
    if (!ids.some(q => q.id === id)) ids.push({ id, d: h.distance });
    if (ids.length >= 6 || !(S.deep || (S.focus && S.sel))) break;
  }
  if (ids.length && !S.deep && !(S.focus && S.sel)) return ids[0].id;
  return padPick(cx, cy, ids, ids.length ? ids[0].d : 1e9);
}
// Screen-space picking so tiny structures stay clickable. Candidates = ray hits + projected centroids within a padded radius.
// Each is scored by screen distance to its projected centroid relative to a size-dependent padded radius, weighted by size, so a
// small structure wins when the click lands inside its padded radius and large shells only win on a close click.
const _pv = new THREE.Vector3(), PADPX = 12, _rad = {};
function structRad(id) {
  if (_rad[id] != null) return _rad[id];
  const c = CENT[id]; if (!c || !c.c) return (_rad[id] = 0.05);
  if (c.line) return (_rad[id] = c.line);
  const mx = c.s[0] / c.c, my = c.s[1] / c.c, mz = c.s[2] / c.c;
  return (_rad[id] = Math.sqrt(Math.max(1e-6, (c.q || 0) / c.c - mx * mx - my * my - mz * mz)) * 1.25);
}
function padPick(cx, cy, hits, hitD) {
  const hitIds = hits.map(h => h.id), hit0 = hitIds[0] || null, deepish = S.deep || (S.focus && S.sel);
  const r = canvas.getBoundingClientRect(), fpx = r.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  let best = null, bs = 1e9;
  const consider = id => {
    const lay = RIDLAYER[id]; if (lay === 'cortex' || lay === 'func' || lay === 'mening' || RIDCORTEX[id]) return;
    const ri = ix(id); if (ri < 0 || !pickable(ri)) return;
    const c = CENT[id]; if (!c || !G[c.grp] || !G[c.grp].visible) return;
    if (lay && LAYER[lay] && LAYER[lay].length && !LAYER[lay].some(o => o.visible)) return;
    const p = centWorld(id); if (!p) return;
    if (S.slice && SLICE.planes.some(pl => pl.distanceToPoint(p) < 0)) return;
    const dist = p.distanceTo(camera.position);
    _pv.copy(p).project(camera); if (_pv.z > 1 || _pv.z < -1) return;
    const dx = (_pv.x * 0.5 + 0.5) * r.width + r.left - cx, dy = (-_pv.y * 0.5 + 0.5) * r.height + r.top - cy, d = Math.hypot(dx, dy);
    const rs = structRad(id) * fpx / dist, pr = Math.min(rs, 40) * 0.6 + PADPX;     // padded radius in px
    const hi = hitIds.indexOf(id);
    if (c.line && hi < 0) return;                                                    // fibre-line tracts are picked by ray only
    let dn = d / pr;
    if (hi >= 0) dn = Math.min(dn, hi === 0 ? 0.4 : 0.6);                            // the click really is on its surface
    else if (dn > 1) return;
    if (!deepish && hit0 && dist > hitD - 0.02) return;
    if (cutHit(p, id)) return;
    const sc = dn * (1 + rs / 18);                                                    // larger structures need a closer click
    if (sc < bs) { bs = sc; best = id; }
  };
  hitIds.forEach(consider);
  for (const id in CENT) if (R[id] && !hitIds.includes(id)) consider(id);
  return best;
}
addEventListener('pointerdown', () => document.body.classList.add('hint-off'), { once: true, capture: true });
addEventListener('wheel', () => document.body.classList.add('hint-off'), { once: true, passive: true });
let downAt = null, lastHover = 0, hoverXY = null, hoverDirty = false, dragging = false;
canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY, performance.now()]; dragging = true; setHover(null); stopIdle(); });
addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointerup', e => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  if (moved < 6 && performance.now() - downAt[2] < 600 && e.button === 0) { const id = pickAt(e.clientX, e.clientY); if (window.CB && CB.onPick.some(f => { try { return f(id, e); } catch (er) { console.error(er); } })) { downAt = null; return; } if (id) select(id, true); }
  downAt = null;
});
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { hoverXY = [e.clientX, e.clientY]; hoverDirty = true; } });
canvas.addEventListener('pointerleave', () => { hoverXY = null; setHover(null); });
canvas.addEventListener('wheel', stopIdle, { passive: true });
function setHover(id) {
  if (S.hov === id) return;
  S.hov = id; hlSet(2, id ? [[id, 255]] : []);
  if (!id) { tip.style.opacity = 0; canvas.style.cursor = ''; return; }
  const r = R[id]; tip.innerHTML = `${esc(r.n)}<small>${esc(CATS[r.c] || '')}</small>`; tip.style.opacity = 1; canvas.style.cursor = 'pointer';
}
let idleT = 0;
function stopIdle() { idleT = performance.now(); }

/* ---------- camera flight ---------- */
let fly = null;
function flyTo(pos, tgt, dur = 1.3) {
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  if (camera.aspect < 1) pos = tgt.clone().add(pos.clone().sub(tgt).multiplyScalar(Math.min(1.7, 0.85 / camera.aspect))); fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt, s: performance.now(), d: dur * 1000 }; }
function centWorld(id) {
  const c = CENT[id]; if (!c || !c.c) return null;
  const p = new THREE.Vector3(c.s[0] / c.c, c.s[1] / c.c, c.s[2] / c.c);
  const K = EX.byId[id]; if (K) { p.x += K.cur[0]; p.y += K.cur[1]; p.z += K.cur[2]; }
  G[c.grp].updateMatrixWorld(); return G[c.grp].localToWorld(p);
}
function centNormal(id) { const c = CENT[id]; if (!c) return null; const n = new THREE.Vector3(...c.n); return n.length() > 1e-6 ? n.normalize() : null; }

/* ---------- projection fans (where a nucleus sends its output) ---------- */
const PROJ = {
  th_vpl: ['postcentral'], th_vpm: ['postcentral', 'insula'], th_vl: ['precentral', 'sfg'], th_va: ['sfg', 'mfg'],
  th_an: ['cingulate'], th_md: ['mfg', 'orbital'], th_lgn: ['cuneus', 'lingual'], th_mgn: ['ba41'],
  th_pulv: ['angular', 'latocc', 'spl'], th_ld: ['cingulate', 'precuneus'], th_lp: ['spl', 'precuneus'], th_cm: ['putamen', 'caudate'],
  hyp_so: ['pit_post'], hyp_pvn: ['pit_post', 'pit_ant'], hyp_arc: ['pit_ant'], hyp_sch: ['pineal'],
  dentate: ['th_vl'], hc_sub: ['mammillary', 'entorhinal'], entorhinal: ['hc_dg'], hc_dg: ['hc_ca3'], hc_ca3: ['hc_ca1'], hc_ca1: ['hc_sub'],
  amyg_ce: ['hypothalamus', 'pag'], amyg_bla: ['amyg_ce', 'accumbens'], nbm: ['sfg', 'precentral', 'postcentral'],
  habenula: ['raphe', 'midbrain'], septal: ['hippocampus'], mammillary: ['th_an'], hyp_lh: ['lc']
};
const FAN = new THREE.Group(); scene.add(FAN);
const FAN_MAT = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  vertexShader: 'attribute float tt; varying float vT; void main(){ vT = tt; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform float uTime; varying float vT; void main(){ float f = pow(fract(vT * 3.0 - uTime * 0.7), 6.0); float e = smoothstep(0.0, 0.08, vT) * (0.55 + 0.45 * smoothstep(1.0, 0.85, vT)); gl_FragColor = vec4(vec3(1.0, 0.78, 0.35) * (0.25 + 1.2 * f), e * (0.35 + 0.65 * f)); }'
});
function clearFan() { while (FAN.children.length) { const m = FAN.children.pop(); m.geometry.dispose(); } }
function showFan(id) {
  clearFan();
  const src = centWorld(id), tg = (PROJ[id] || []).filter(k => CENT[k]);
  if (!src || !tg.length) return;
  tg.forEach(k => {
    let e = centWorld(k); if (!e) return;
    // keep the fan on the same side as the source where the target is paired
    if (Math.sign(e.x) !== Math.sign(src.x) && Math.abs(src.x) > 0.03 && Math.abs(e.x) > 0.03) e.x = -e.x;
    const mid = src.clone().lerp(e, 0.5), d = src.distanceTo(e);
    mid.y += d * 0.35; mid.x += Math.sign(src.x || 1) * d * 0.12;
    const pts = new THREE.QuadraticBezierCurve3(src, mid, e).getPoints(40).map(v => [v.x, v.y, v.z]);
    FAN.add(new THREE.Mesh(tubeG(pts, t => 0.006 + 0.004 * Math.sin(t * PI), 60, 6), FAN_MAT));
  });
  if (!P.pw) hlSet(1, tg.map(k => [k, 150]));
}

/* ---------- selection & info ---------- */
const LIST_BTN = {};
const focusUpd = () => { U.uHasSel.value = ((S.sel && CENT[S.sel]) || P.pw) ? 1 : 0; U.uIso.value = P.pw && P.iso && !S.sel ? 1 : 0; };
const STEM_LIKE = ['cb_hemi', 'cb_ant', 'cb_post', 'flocculus', 'nodulus', 'pons', 'medulla', 'midbrain', 'cord', 'mca', 'aca', 'pca', 'sca', 'aica', 'pica', 'vertebral', 'basilar', 'asa', 'mcp', 'acom', 'pcom', 'ica', 'sss', 'retina', 'cochlea', 'drg'];
function select(id, fromClick) {
  if (!id || !R[id]) { clearSel(); return; }
  S.sel = id;
  const inModel = !!CENT[id];
  hlSet(0, inModel ? [[id, 255]] : []); focusUpd();
  if (!P.pw) hlSet(1, []);
  inModel ? showFan(id) : clearFan();
  if (S.cut && !inModel) { S.cut = false; U.uCutOn.value = 0; }
  refreshFocus();
  Object.values(LIST_BTN).forEach(b => b.classList.remove('on'));
  if (LIST_BTN[id]) { LIST_BTN[id].classList.add('on'); const d = LIST_BTN[id].closest('details'); if (d && !d.open) d.open = true; if (fromClick) LIST_BTN[id].scrollIntoView({ block: 'nearest' }); }
  if (P.pw) { P.playing = false; updPlayBtn(); }
  showInfo(id, inModel);
  setHash(id.replace(/_/g, '-'));
  if (SEC.cur) $('sec').classList.add('off');
  if (!inModel || P.pw || SEC.cur) return;          // during a pathway or cross-section keep the camera
  const c = CENT[id], isCortex = c.grp === 'hemiR' || c.grp === 'hemiL';
  const isDeep = !isCortex && R[id].c !== 'cn' && !STEM_LIKE.includes(id);
  const tgt = centWorld(id);
  const lay = layerOf(id); if (lay && !S.layers[lay]) toggleLayer(lay, true);
  if (isDeep && !S.deep) setDeep(true);
  const n = centNormal(id);
  if (isCortex && n) {
    const medial = n.x < -0.45;
    if (medial && S.hemiL) { setHemi('L', false); S.autoHidL = true; toast('Left hemisphere hidden to expose the medial surface'); }
    else if (!medial && !S.hemiL && S.autoHidL) setHemi('L', true);
    const dir = n.clone(); dir.y += 0.25; if (Math.abs(n.y) > 0.7) dir.z += 0.3 * Math.sign(camera.position.z || 1); dir.normalize();
    flyTo(tgt.clone().addScaledVector(dir, 3.7), tgt.clone().lerp(new THREE.Vector3(0, -0.2, 0), 0.35));
  } else {
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (dir.y < -0.2 || isDeep) dir.y = Math.max(dir.y, 0.25);
    if (n && !isDeep) dir.lerp(n, 0.5);
    dir.normalize();
    flyTo(tgt.clone().addScaledVector(dir, isDeep ? 3.0 : 3.4), tgt.clone());
  }
  S.rot && setRot(false);
}
function clearSel() {
  S.sel = null; S.focus = false; S.cut = false; U.uCutOn.value = 0; hlSet(0, []); focusUpd(); clearFan(); refreshFocus(); if (!P.pw) hlSet(1, []);
  $('info').classList.add('off'); $('lg').style.display = 'none';
  Object.values(LIST_BTN).forEach(b => b.classList.remove('on'));
  if (P.pw) { $('pw').classList.remove('off'); setHash('path-' + P.pw.id); } else if (SEC.cur) { $('sec').classList.remove('off'); setHash('section-' + SEC.cur.id); } else setHash('');
}
function setHash(h) { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} }
const LAYER_CACHE = {};
function layerOf(id) {
  if (id in LAYER_CACHE) return LAYER_CACHE[id];
  const v = ix(id);
  for (const k in LAYER) for (const o of LAYER[k]) { const a = o.geometry.attributes.rid; if (!a) continue; const arr = a.array; for (let i = 0; i < arr.length; i += 61) if (arr[i] === v) return (LAYER_CACHE[id] = k); }
  return (LAYER_CACHE[id] = null);
}
let typeT = null;
function typeIn(el, txt) {
  clearInterval(typeT); el.textContent = '';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = txt; return; }
  let i = 0; typeT = setInterval(() => { i += 2; el.textContent = txt.slice(0, i) + (i < txt.length ? '▌' : ''); if (i >= txt.length) clearInterval(typeT); }, 16);
}
function showInfo(id, inModel) {
  const r = R[id];
  $('pw').classList.add('off');
  $('info').classList.remove('off');
  $('iback').hidden = !P.pw;
  $('icat').textContent = (CATS[r.c] || '') + (inModel ? '' : ' · information only');
  typeIn($('iname'), r.n);
  $('iaka').textContent = r.a || '';
  const c = centWorld(id);
  $('ixy').textContent = c ? `Model position  x ${(c.x * 75).toFixed(0)} · y ${(c.y * 75).toFixed(0)} · z ${(c.z * 75).toFixed(0)} mm (approx.)` : 'Not drawn as a separate surface in this model';
  const sec = (h, t, open, cls = '') => t ? `<details class="${cls}"${open ? ' open' : ''}><summary>${h}</summary><p>${esc(t)}</p></details>` : '';
  const rel = (r.rel || []).filter(k => R[k]);
  const pws = PW.filter(p => p.steps.some(s => s.ids.includes(id)));
  const prj = (PROJ[id] || []).filter(k => R[k]);
  $('ibody').innerHTML = (r.d ? `<p class="lead">${esc(r.d)}</p>` : '')
    + (pws.length ? `<div class="sub"><h4>Animated in</h4><div class="chips">${pws.map(p => `<button class="play" data-pw="${p.id}"><i style="background:#${new THREE.Color(p.col).getHexString()}"></i>${esc(p.name)}</button>`).join('')}</div></div>` : '')
    + (prj.length ? `<div class="sub"><h4>Projects to <span class="prj">(gold arcs in the model)</span></h4><div class="chips">${prj.map(k => `<button data-id="${esc(k)}">${esc(chipName(k))}</button>`).join('')}</div></div>` : '')
    + sec('Location & boundaries', r.loc, true) + sec('Function', r.fn, true) + sec('Connections', r.conn) + sec('Blood supply', r.bs)
    + sec('Clinical correlation', r.cl, false, 'cl') + sec('Physiology & histology', r.ph)
    + (rel.length ? `<div class="sub"><h4>Related structures</h4><div class="chips">${rel.map(k => `<button data-id="${esc(k)}">${esc(chipName(k))}</button>`).join('')}</div></div>` : '');
  $('ibody').scrollTop = 0;
}
$('ibody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.id) select(b.dataset.id, true);
  if (b.dataset.pw) startPathway(b.dataset.pw);
});
$('ix').addEventListener('click', clearSel);
$('iback').addEventListener('click', clearSel);

/* ---------- structure list ---------- */
const CAT_ORDER = ['fr', 'pa', 'te', 'oc', 'li', 'cx', 'fn', 'su', 'ba', 'di', 'th', 'bg', 'wm', 'vt', 'bs', 'bn', 'sc', 'cb', 'cn', 'so', 'pn', 'en', 'ar', 'me', 'nm', 'mc'];
Object.keys(CATS).forEach(c => { if (!CAT_ORDER.includes(c)) CAT_ORDER.push(c); });
function buildList() {
  const L = $('list'); L.innerHTML = '';
  CAT_ORDER.forEach(c => {
    const ids = IDS.filter(k => R[k].c === c); if (!ids.length) return;
    const d = document.createElement('details'); if (c === 'fr') d.open = true;
    const s = document.createElement('summary'); s.innerHTML = `${esc(CATS[c])}<span>${ids.length}</span>`; d.appendChild(s);
    ids.forEach(k => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = k;
      b.innerHTML = `<i style="background:#${RCOL[k].getHexString()}"></i>`; b.appendChild(document.createTextNode(R[k].n));
      if (!CENT[k]) { b.classList.add('na'); b.title = 'Information only'; }
      b.addEventListener('click', () => { peekPrev = null; select(k, false); closeDrawer(); });
      b.addEventListener('mouseenter', () => { if (CENT[k]) { hlSet(2, [[k, 200]]); peek(true, k); } });
      b.addEventListener('mouseleave', () => { hlSet(2, S.hov ? [[S.hov, 255]] : []); peek(false); });
      LIST_BTN[k] = b; d.appendChild(b);
    });
    L.appendChild(d);
  });
}
$('q').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  $('list').querySelectorAll('details').forEach(d => {
    let any = 0;
    d.querySelectorAll('button').forEach(b => { const r = R[b.dataset.id]; const hit = !q || (r.n + ' ' + (r.a || '') + ' ' + (r.s || '')).toLowerCase().includes(q); b.style.display = hit ? '' : 'none'; any += hit; });
    d.style.display = any ? '' : 'none'; if (q) d.open = !!any;
  });
});
addEventListener('claude:export', e => e.detail?.setRows?.('#list', IDS.map(k => ({ Structure: R[k].n, Category: CATS[R[k].c] || '', 'Also known as': R[k].a || '', Definition: R[k].d || '', Function: R[k].fn || '', Clinical: R[k].cl || '' }))));

/* ---------- side panel tabs & drawer ---------- */
const TABS = ['str', 'pw', 'dis', 'stu', 'cell'];
function setTab(t) {
  TABS.forEach(k => { const on = k === t; $('t-' + k).setAttribute('aria-selected', on); $('p-' + k).hidden = !on; });
  try { localStorage.setItem('holoatlas-tab', t); } catch (e) {}
}
TABS.forEach(k => $('t-' + k).addEventListener('click', () => setTab(k)));
$('side').querySelector('.tabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = TABS.findIndex(k => $('t-' + k).getAttribute('aria-selected') === 'true');
  const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]; setTab(n); $('t-' + n).focus();
});
function closeDrawer() { if (innerWidth <= 900) { $('side').classList.remove('open'); press($('menu'), false); } }
$('menu').addEventListener('click', () => { const o = $('side').classList.toggle('open'); press($('menu'), o); });

/* ---------- controls ---------- */
const press = (el, on) => el && el.setAttribute('aria-pressed', on ? 'true' : 'false');
function applyMaterials() {
  const holo = S.mode === 0, needT = !!(S.iso != null || (S.focus && S.sel));
  MATS.forEach(m => {
    const ghost = S.deep && (CORTEX.some(c => c.material === m) || !!m.userData.shell);
    m.uniforms.uGhost.value = ghost ? (m.userData.shell || 1) : 0;
    if (holo) { m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; }
    else if (ghost || needT || (m.userData.alpha < 0.7 && !m.userData.cortex)) { m.transparent = true; m.blending = THREE.NormalBlending; m.depthWrite = false; }
    else { m.transparent = false; m.blending = THREE.NormalBlending; m.depthWrite = true; }
  });
  (LAYER.vent || []).forEach(o => { const m = o.material; if (!holo) { m.transparent = true; m.depthWrite = false; } });
  LMATS.forEach(m => { m.blending = (!holo && S.bgLight) ? THREE.NormalBlending : THREE.AdditiveBlending; });
  U.uMode.value = MODES[S.mode].u;
  setBloom(); cullGhost();
}
// hide whole meshes whose structures are all fully ghosted (focus mode) or peeled away: no vertex/blend work for them
const _rset = new WeakMap();
function meshRids(o) {
  let s = _rset.get(o); if (s) return s; s = new Set();
  const g = o.geometry, a = g.attributes.rid, b = g.attributes.sid; if (!a) { _rset.set(o, s); return s; }
  for (let i = 0; i < a.count; i++) { s.add(a.getX(i)); if (b) { const q = b.getX(i); if (q >= 0) s.add(q); } }
  s.delete(-1); s.forEach(v => { if (v >= HLN) s.clear(); }); _rset.set(o, s); return s;
}
function cullGhost() {
  const foc = !!(S.focus && S.sel && CENT[S.sel]);
  for (const k in LAYER) (LAYER[k] || []).forEach(o => {
    if (!o.geometry || !o.geometry.attributes.rid || o.userData.line && !o.isMesh) return;
    let hide = false;
    if (foc || S.peel) {
      const rs = meshRids(o); hide = rs.size > 0;
      if (hide) for (const r of rs) { if (PALD[r * 4 + 3] > 0 && (!foc || HLD[r * 4 + 3] > 0 || HLD[r * 4 + 2] > 0 || HLD[r * 4 + 1] > 0 || HLD[r * 4] > 0)) { hide = false; break; } }
    }
    o.visible = (S.layers[k] !== false) && !hide;
  });
}
function setBloom() {
  const holo = S.mode === 0, g = U.uGain.value;
  bloom.enabled = holo && !S.lowq;
  bloom.strength = holo ? (0.25 + 0.55 * g) * (S.deep ? 0.45 : 1) : 0.28; bloom.threshold = holo ? 0.28 : 0.6; bloom.radius = holo ? 0.5 : 0.4;
}
function setDeep(on) { S.deep = on; U.uDeep.value = on ? 1 : 0; press($('deep'), on); applyMaterials(); }
$('deep').addEventListener('click', () => setDeep(!S.deep));
function setAct(on) { S.act = on; press($('act'), on); }
$('act').addEventListener('click', () => setAct(!S.act));
function setRot(on) { S.rot = on; controls.autoRotate = on; press($('rot'), on); }
$('rot').addEventListener('click', () => setRot(!S.rot));
$('lab').addEventListener('click', () => { S.labels = !S.labels; press($('lab'), S.labels); });
function setHemi(w, on) { S['hemi' + w] = on; G['hemi' + w].visible = on; press($(w === 'L' ? 'hl' : 'hr'), on); if (w === 'L' && on) S.autoHidL = false; }
$('hl').addEventListener('click', () => { setHemi('L', !S.hemiL); S.autoHidL = false; });
$('hr').addEventListener('click', () => setHemi('R', !S.hemiR));
const LAY_NAMES = [['cortex', 'Cerebral cortex', TINT.cortex], ['deep', 'Deep nuclei & white matter', TINT.deep], ['vent', 'Ventricles', TINT.vent], ['hind', 'Brainstem & cerebellum', TINT.hind], ['art', 'Blood vessels', TINT.art], ['cn', 'Cranial nerves', TINT.cn], ['so', 'Sense organs & spinal nerves', 0xffe14a], ['tract', 'Fibre tracts', 0x9ad8ff], ['func', 'Functional areas', 0xffe066], ['mening', 'Meninges & venous sinuses', 0x8fa8ff]];
LAY_NAMES.forEach(([k, n, c]) => {
  const b = document.createElement('button'); b.className = 'sw'; b.id = 'L_' + k; b.type = 'button';
  b.innerHTML = `<i style="background:#${new THREE.Color(c).getHexString()}"></i><span>${n}</span>`; press(b, S.layers[k]);
  b.addEventListener('click', () => toggleLayer(k)); $('layers').appendChild(b);
});
function toggleLayer(k, force) { S.layers[k] = force ?? !S.layers[k]; press($('L_' + k), S.layers[k]); (LAYER[k] || []).forEach(o => o.visible = S.layers[k]); }
$('focusB').addEventListener('click', () => setFocus(!S.focus)); $('dFocus').addEventListener('click', () => setFocus(!S.focus));
$('cutB').addEventListener('click', () => setCut(!S.cut)); $('dCut').addEventListener('click', () => setCut(!S.cut));
$('cutr').addEventListener('input', e => { U.uCutR.value = +e.target.value; });
$('peel').addEventListener('input', e => setPeel(+e.target.value));
$('perf').addEventListener('click', () => setQuality(!S.lowq));
$('exp').addEventListener('input', e => setExplode(+e.target.value));
$('exp2').addEventListener('input', e => setExplode(+e.target.value));
$('exp2').addEventListener('change', () => { if (SEC.cur && !SEC.cur.svg && SEC.dist0) { const t = controls.target.clone(), d = camera.position.clone().sub(t).normalize(); flyTo(t.clone().addScaledVector(d, SEC.dist0 * (1 + 0.7 * ss(0, 1, S.explode))), t, 0.5); } });
function setGlow(v) { U.uGain.value = v; $('glow').value = v; setBloom(); try { localStorage.setItem('holoatlas-glow', v); } catch (e) {} }
$('glow').addEventListener('input', e => setGlow(+e.target.value));
function setSlice() {
  const ax = $('slc').value; S.slice = ax; $('slp').disabled = !ax;
  const p = +$('slp').value;
  const planes = ax ? [SLICE.plane] : null; SLICE.planes = planes || [];
  if (ax === 'x') SLICE.plane.set(new THREE.Vector3(-1, 0, 0), p);
  if (ax === 'xr') SLICE.plane.set(new THREE.Vector3(1, 0, 0), -p);
  if (ax === 'z') SLICE.plane.set(new THREE.Vector3(0, 0, 1), -p * 1.2);
  if (ax === 'y') SLICE.plane.set(new THREE.Vector3(0, 1, 0), -p * 0.9);
  [...MATS, ...LMATS].forEach(m => { const had = (m.clippingPlanes || []).length; m.clippingPlanes = planes; if (had !== (planes ? 1 : 0)) m.needsUpdate = true; });
  const sm = SLICE.mesh; sm.visible = !!ax;
  if (ax) {
    const n = SLICE.plane.normal, d = -SLICE.plane.constant;
    sm.position.copy(n).multiplyScalar(d); sm.position.y += ax === 'y' ? 0 : -0.35;
    sm.lookAt(sm.position.clone().add(n));
  }
}
$('slc').addEventListener('change', () => { if (SEC.cur) { const keep = $('slc').value; exitSection(); $('slc').value = keep; } const v = $('slc').value; $('slp').value = v === 'z' ? 0.1 : v === 'y' ? -0.05 : v === 'xr' ? 0 : 0.05; setSlice(); if (v) toast('Drag the depth slider to sweep the cut through the brain'); });
$('slp').addEventListener('input', setSlice);
function resetAll() {
  exitSection(); stopPathway(); clearSel(); setMode(0); setDeep(false); setExplode(0); setPeel(0); setSplit(false); S.splitCur = 0; S.cut = false; U.uCutOn.value = 0; $('slc').value = ''; setSlice(); setHemi('L', true); setHemi('R', true);
  LAY_NAMES.forEach(([k]) => toggleLayer(k, k !== 'so')); flyTo(HOME.pos.clone(), HOME.tgt.clone()); setRot(true);
}
$('rst').addEventListener('click', resetAll);

/* ---------- standard anatomical views ---------- */
const VIEWS = {
  lat: { d: [1, 0.05, 0.02], t: 'Lateral view (right hemisphere)' },
  med: { d: [-1, 0.05, 0.02], t: 'Medial view (left hemisphere hidden)', hideL: true },
  sup: { d: [0.001, 1, -0.02], t: 'Superior view' },
  inf: { d: [0.001, -1, 0.05], t: 'Inferior (basal) view' },
  ant: { d: [0.02, 0.08, 1], t: 'Anterior view' },
  post: { d: [0.02, 0.08, -1], t: 'Posterior view' },
  midsag: { d: [-1, 0.05, 0.02], t: 'Mid-sagittal section (left hemisphere hidden, cut at the midline)', hideL: true, mid: true },
  basal: { d: [0.12, -0.78, 0.6], t: 'Basal view with the brainstem and cranial nerves' }
};
function setView(k) {
  const v = VIEWS[k]; if (!v) return;
  if (v.hideL) { setHemi('L', false); S.autoHidL = true; } else if (!S.hemiL && S.autoHidL) setHemi('L', true);
  if (v.mid) { $('slc').value = 'xr'; $('slp').value = 0; setSlice(); S.viewSlice = true; } else if (S.viewSlice) { $('slc').value = ''; setSlice(); S.viewSlice = false; }
  const tgt = new THREE.Vector3(0, -0.25, 0), dir = new THREE.Vector3(...v.d).normalize();
  setRot(false); flyTo(tgt.clone().addScaledVector(dir, 4.8), tgt);
  document.querySelectorAll('[data-view]').forEach(b => press(b, b.dataset.view === k));
  toast(v.t);
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
controls.addEventListener('start', () => document.querySelectorAll('[data-view]').forEach(b => press(b, false)));

let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => el.style.opacity = 0, 2600); }

/* =================================================================
   ANIMATED PATHWAYS
   ================================================================= */
const C = id => { const p = centWorld(id); return p ? [p.x, p.y, p.z] : null; };
const MX = a => a ? [-a[0], a[1], a[2]] : a;
const chipName = k => R[k].c === 'ba' ? R[k].n : (R[k].s || R[k].n);
const L_ = k => () => kv(k, -1), R_ = k => () => kv(k, 1);
const seg = (k, side, a, b) => () => kv(k, side).slice(a, b);   // a slice of a stored route, used as via points
const PW = [
 { id: 'motor', name: 'Voluntary movement', sub: 'Corticospinal tract: upper to lower motor neuron', col: 0x6dff7a, deep: true, cam: [1, 0.35, 0.5], dist: 3.7, steps: [
  { ids: ['precentral', 'ba4'], lv: 'cx', at: 'precentral', f: ['Upper motor neuron', 'Layer V · Betz cells', 'Glutamate'], t: 'Primary motor cortex (M1)', d: 'Upper motor neurons in layer V of the precentral gyrus (BA 4), including giant Betz cells, fire. The body is mapped as a motor homunculus: face lowest, hand on the lateral convexity, leg on the medial surface. Premotor cortex and the SMA (BA 6) plan the movement a fraction of a second earlier.' },
  { ids: ['corona', 'cst'], lv: 'wm', at: [0.32, 0.3, -0.04], f: ['Projection fibres', 'Centrum semiovale'], t: 'Corona radiata', d: 'Axons funnel down through the corona radiata and centrum semiovale, joined by fibres from premotor cortex, the SMA and parietal cortex (about a third of the tract does not come from M1).' },
  { ids: ['ic_post'], lv: 'wm', at: [0.245, 0.02, -0.07], f: ['Face → genu, arm, leg posteriorly', 'Lenticulostriate arteries'], t: 'Internal capsule, posterior limb', d: 'The fibres pack tightly between the thalamus and the lentiform nucleus, arranged face (front) to leg (back). A small lacunar infarct here (lenticulostriate branches of the MCA) causes pure motor hemiparesis of face, arm and leg.' },
  { ids: ['crus'], lv: 'mb', at: () => bsP(0.15, 0.55, 0.8), f: ['Middle 3/5 of the crus', 'Weber syndrome'], t: 'Cerebral peduncle', d: 'The tract occupies the middle three-fifths of the crus cerebri in the ventral midbrain, with corticopontine fibres on either side. Weber syndrome: oculomotor (CN III) palsy with contralateral hemiparesis.' },
  { ids: ['pons', 'cst'], lv: 'po', at: () => bsP(0.34, 0.45, 0.6), f: ['Broken into fascicles', 'Corticopontine collaterals'], t: 'Basilar pons', d: 'Pontine nuclei break the tract into scattered fascicles. Corticobulbar fibres peel off to cranial nerve motor nuclei along the way; corticopontine collaterals relay to the opposite cerebellum.' },
  { ids: ['pyramid'], lv: 'md', at: () => bsP(0.6, 0.3, 0.95), f: ['Anterior spinal artery', 'Medial medullary syndrome'], t: 'Medullary pyramid', d: 'The fibres regroup as the pyramid on the ventral medulla. Medial medullary syndrome: contralateral hemiparesis and loss of proprioception (medial lemniscus) with ipsilateral tongue weakness (CN XII).' },
  { ids: ['pyr_decuss'], lv: 'md', at: () => bsP(0.76, 0, 0.45), f: ['85–90% cross', 'Anterior CST stays uncrossed'], t: 'Pyramidal decussation', d: 'About 85–90% of axons cross the midline at the cervicomedullary junction to form the lateral corticospinal tract; the rest continue uncrossed as the anterior corticospinal tract for axial muscles.' },
  { ids: ['cord', 'cst'], lv: 'sc', at: () => bsP(0.9, -1.25, 0.6), f: ['Lateral funiculus', 'Lamina IX'], t: 'Lateral corticospinal tract', d: 'Crossed fibres descend in the opposite lateral funiculus and synapse on alpha motor neurons in the ventral horn (lamina IX), directly or through interneurons. A lesion above the decussation gives contralateral upper motor neuron signs; below it, ipsilateral.' },
  { ids: ['cord'], lv: 'pe', via: [L_('vr'), L_('jn')], at: L_('sn'), f: ['Lower motor neuron', 'Acetylcholine at the NMJ', 'Final common path'], t: 'Ventral root → spinal nerve → muscle', d: 'The alpha motor neuron axon leaves through the ventral root, joins the spinal nerve and releases acetylcholine at the neuromuscular junction. Lower motor neuron lesions cause flaccid weakness, wasting, fasciculations and lost reflexes, the opposite of upper motor neuron signs.' }] },
 { id: 'touch', name: 'Fine touch & proprioception', sub: 'Dorsal column–medial lemniscus', col: 0xff5ad8, deep: true, cam: [0.9, 0.3, -0.55], dist: 3.7, steps: [
  { ids: ['drg'], lv: 'pe', from: L_('sn'), via: [L_('jn')], at: L_('drg'), f: ['1st-order neuron', 'Aβ fibres', 'Pseudounipolar'], t: 'Receptor → dorsal root ganglion', d: 'Meissner and Pacinian corpuscles, Merkel discs, muscle spindles and joint receptors fire. The large myelinated Aβ axon runs back in the spinal nerve to its cell body in the dorsal root ganglion (left side of the body here).' },
  { ids: ['dcn'], lv: 'sc', via: [L_('ri')], at: () => bsP(0.88, -(PI - 0.2), 0.82), f: ['Ipsilateral', 'Gracilis: leg · Cuneatus: arm'], t: 'Dorsal column', d: 'The central branch enters through the dorsal root and turns straight up in the dorsal column of the same side, without synapsing: fasciculus gracilis carries the leg (medial), fasciculus cuneatus the arm (lateral, above T6).' },
  { ids: ['dcn'], lv: 'md', at: () => bsP(0.69, -(PI - 0.15), 0.85), f: ['1st synapse', 'Glutamate', 'Lateral inhibition'], t: 'Nucleus gracilis & cuneatus', d: 'The axons synapse in the dorsal column nuclei of the caudal medulla, which sharpen the signal by lateral inhibition and are gated by the cortex.' },
  { ids: ['ml'], lv: 'md', via: [() => bsP(0.68, -1.2, 0.5), () => bsP(0.67, 0, 0.3)], at: () => bsP(0.66, 0.15, 0.45), f: ['2nd-order neuron', 'Internal arcuate fibres'], t: 'Sensory decussation', d: 'Second-order axons sweep forward as internal arcuate fibres and cross the midline in the sensory decussation. From here on, the signal travels on the side opposite the body.' },
  { ids: ['ml'], lv: 'md', via: [() => bsP(0.6, 0.18, 0.42)], at: () => bsP(0.5, 0.25, 0.35), f: ['Vertical ribbon', 'Behind the pyramid'], t: 'Medial lemniscus in the medulla', d: 'The medial lemniscus stands as a vertical ribbon beside the midline, just behind the pyramid. Medial medullary syndrome damages it together with the pyramid and CN XII.' },
  { ids: ['ml'], lv: 'po', at: () => bsP(0.38, 0.55, 0.27), f: ['Ribbon turns horizontal', 'Crossed by trapezoid body'], t: 'Pontine tegmentum', d: 'In the pons the lemniscus rotates into a horizontal band at the base of the tegmentum, crossed by auditory fibres of the trapezoid body. The trigeminal lemniscus (face) joins it.' },
  { ids: ['ml', 'red_nucleus'], lv: 'mb', via: [() => bsP(0.3, 0.9, 0.35)], at: () => bsP(0.15, 1.2, 0.6), f: ['Lateral to the red nucleus'], t: 'Midbrain tegmentum', d: 'In the midbrain it drifts dorsolaterally, lateral to the red nucleus, on its way to the thalamus.' },
  { ids: ['th_vpl'], lv: 'di', via: [() => bsP(0.05, 1.1, 0.7)], at: [0.19, -0.03, -0.15], f: ['3rd-order neuron', 'Face → VPM'], t: 'VPL nucleus of the thalamus', d: 'Third-order neurons sit in the ventral posterolateral nucleus (the face uses VPM). A thalamic stroke here causes contralateral sensory loss and sometimes later Dejerine–Roussy pain.' },
  { ids: ['ic_post', 'corona'], lv: 'wm', at: [0.27, 0.12, -0.1], f: ['Thalamocortical radiation'], t: 'Posterior limb of the internal capsule', d: 'Thalamocortical fibres run just behind the motor fibres in the posterior limb, then fan out through the corona radiata.' },
  { ids: ['postcentral', 'ba312'], lv: 'cx', at: 'postcentral', f: ['BA 3a, 3b, 1, 2', 'Sensory homunculus'], t: 'Primary somatosensory cortex (S1)', d: 'BA 3a, 3b, 1 and 2 of the postcentral gyrus hold the sensory homunculus. Lesions cause contralateral loss of fine touch, two-point discrimination and astereognosis.' }] },
 { id: 'pain', name: 'Pain & temperature', sub: 'Anterolateral (spinothalamic) system', col: 0xff4a5a, deep: true, cam: [1, 0.25, -0.35], dist: 3.7, steps: [
  { ids: ['drg'], lv: 'pe', from: L_('sn'), via: [L_('jn')], at: L_('drg'), f: ['1st-order neuron', 'Aδ (sharp) · C (burning)', 'TRPV1 · TRPM8'], t: 'Nociceptor → dorsal root ganglion', d: 'Free nerve endings respond to heat (TRPV1), cold (TRPM8) and tissue damage. Thinly myelinated Aδ fibres give fast, sharp pain; unmyelinated C fibres give slow, burning pain.' },
  { ids: ['stt'], lv: 'sc', via: [L_('ri')], at: () => kv('stt', 1)[0], f: ['1st synapse', 'Laminae I, II, V', 'Glutamate · substance P'], t: 'Dorsal horn', d: "The axons rise a segment or two in Lissauer's tract and synapse in the dorsal horn (laminae I, II = substantia gelatinosa, and V). Touch input and descending fibres can 'close the gate' here." },
  { ids: ['stt'], lv: 'sc', via: [() => kv('stt', 1)[1]], at: () => kv('stt', 1)[2], f: ['2nd-order neuron', 'Anterior white commissure'], t: 'Crossing in the anterior white commissure', d: 'Second-order axons cross within one or two segments and climb in the opposite anterolateral column. Syringomyelia damages this crossing and causes cape-like loss of pain and temperature.' },
  { ids: ['stt'], lv: 'md', via: [() => kv('stt', 1)[3]], at: () => kv('stt', 1)[4], f: ['PICA territory', 'Wallenberg syndrome'], t: 'Lateral medulla', d: 'The tract runs in the lateral medulla. Wallenberg (PICA) syndrome: loss of pain and temperature on the opposite body and the same side of the face (spinal trigeminal nucleus).' },
  { ids: ['stt'], lv: 'po', via: [() => kv('stt', 1)[5]], at: () => kv('stt', 1)[6], f: ['Lateral to the medial lemniscus', 'Spinoreticular fibres'], t: 'Pons', d: 'It ascends in the lateral tegmentum, lateral to the medial lemniscus, giving off spinoreticular fibres that drive arousal.' },
  { ids: ['pag'], lv: 'mb', at: [0, -0.28, -0.34], f: ['Spinomesencephalic collaterals', 'Opioid-rich'], t: 'Periaqueductal grey', d: 'Collaterals reach the periaqueductal grey, which can switch pain down through the descending control pathway (see the pain-control pathway).' },
  { ids: ['th_vpl', 'th_cm'], lv: 'di', via: [() => kv('stt', 1)[7]], at: [0.19, -0.05, -0.15], f: ['3rd-order neuron', 'Lateral: where · Medial: how bad'], t: 'VPL and intralaminar thalamus', d: 'Sharp, localised pain relays in VPL; the emotional, aching component relays through the medial and intralaminar nuclei such as the centromedian.' },
  { ids: ['postcentral', 'insula', 'cingulate'], lv: 'cx', via: [[0.27, 0.12, -0.1]], at: 'postcentral', f: ['S1: location', 'Insula & ACC: suffering'], t: 'S1, insula and anterior cingulate', d: 'S1 tells you where and how intense the stimulus is; the insula and anterior cingulate make it unpleasant. Pain has both a sensory and an emotional side.' }] },
 { id: 'vision', name: 'Vision', sub: 'Retina to visual cortex', col: 0xffe14a, deep: true, cam: [-0.55, -0.42, 0.6], dist: 3.7, steps: [
  { ids: ['retina'], lv: 'pe', from: R_('eyeF'), at: R_('eye'), f: ['Photoreceptor → bipolar → ganglion', 'Rods · cones', 'Glutamate'], t: 'Retina', d: 'Light passes through the lens to the retina. Cones (colour, acuity, concentrated in the fovea) and rods (dim light) hyperpolarise to light; bipolar cells pass the signal to retinal ganglion cells, whose axons gather at the optic disc.' },
  { ids: ['cn2'], lv: 'pe', via: [[0.24, -0.37, 0.75]], at: [0.15, -0.24, 0.56], f: ['CNS tract', 'Myelinated by oligodendrocytes'], t: 'Optic nerve (CN II)', d: 'About 1.2 million ganglion cell axons leave the right eye through the optic canal. The optic nerve is really CNS white matter, which is why multiple sclerosis can cause optic neuritis.' },
  { ids: ['chiasm'], lv: 'di', via: [[0.1, -0.22, 0.42]], at: [0, -0.205, 0.27], f: ['Nasal fibres cross', 'Pituitary below'], t: 'Optic chiasm', d: 'Fibres from the nasal half of each retina (seeing the temporal visual fields) cross here. A pituitary adenoma pressing from below causes bitemporal hemianopia.' },
  { ids: ['optic_tract'], lv: 'di', via: [[-0.1, -0.2, 0.16]], at: [-0.17, -0.17, -0.04], f: ['Carries the opposite visual field'], t: 'Optic tract', d: 'Each tract now carries the opposite visual field: the crossed nasal fibres of the right eye travel in the left tract, wrapping around the cerebral peduncle. A tract lesion causes contralateral homonymous hemianopia.' },
  { ids: ['th_lgn'], lv: 'di', at: [-0.2, -0.085, -0.25], f: ['Synapse', 'Layers 1, 4, 6 crossed', 'Magno 1–2 · parvo 3–6'], t: 'Lateral geniculate nucleus', d: 'Six layers: crossed fibres end in layers 1, 4 and 6, uncrossed in 2, 3 and 5. Magnocellular layers (1–2) carry motion; parvocellular layers (3–6) carry colour and fine detail. About 10% of fibres bypass the LGN to the pretectum (pupillary reflex) and superior colliculus.' },
  { ids: ['optic_rad'], lv: 'wm', via: [[-0.31, -0.13, -0.14], [-0.37, -0.17, 0.02], [-0.41, -0.09, -0.24]], at: [-0.36, 0.0, -0.55], f: ["Meyer's loop: upper field", 'Parietal: lower field'], t: "Optic radiation & Meyer's loop", d: "Lower fibres loop forward around the temporal horn (Meyer's loop): a temporal lobe lesion gives a contralateral upper quadrantanopia ('pie in the sky'). Upper fibres run through the parietal lobe ('pie on the floor')." },
  { ids: ['calc', 'ba17', 'cuneus', 'lingual'], lv: 'cx', at: () => MX(C('calc')), f: ['BA 17 · striate cortex', 'Macula at the pole'], t: 'Primary visual cortex (V1)', d: 'Striate cortex (BA 17) lines the calcarine sulcus and shows the stria of Gennari. The upper field maps below the sulcus (lingual gyrus), the lower field above (cuneus). The macula maps to the occipital pole, which has a dual MCA/PCA supply; this explains macular sparing in PCA strokes.' },
  { ids: ['latocc', 'fusiform', 'ba18', 'ba19'], lv: 'cx', via: [() => MX(C('latocc'))], at: () => MX(C('fusiform')), f: ['Dorsal: where/how', 'Ventral: what'], t: 'Visual association cortex', d: 'Signals split into a dorsal stream to the parietal lobe ("where/how": motion and location) and a ventral stream to the inferior temporal lobe ("what": objects, colour and faces in the fusiform face area; lesion gives prosopagnosia).' }] },
 { id: 'hearing', name: 'Hearing', sub: 'Cochlea to auditory cortex', col: 0xb07aff, deep: true, cam: [0.25, 0.2, -1], dist: 3.6, steps: [
  { ids: ['cochlea'], lv: 'pe', at: R_('coch'), f: ['Inner hair cells', 'Tonotopic: base high · apex low', 'K⁺-rich endolymph'], t: 'Cochlea', d: 'Sound waves set the basilar membrane vibrating at a place set by pitch: high frequencies at the base, low at the apex. Inner hair cells transduce the motion; outer hair cells amplify it.' },
  { ids: ['cn8'], lv: 'pe', via: [[0.42, -0.74, -0.24]], at: [0.28, -0.75, -0.26], f: ['Spiral ganglion', 'Internal acoustic meatus'], t: 'Cochlear nerve (CN VIII)', d: 'Spiral ganglion axons run in CN VIII through the internal acoustic meatus to the cerebellopontine angle, the site of vestibular schwannomas (unilateral hearing loss and tinnitus).' },
  { ids: ['cochlear_nuc'], lv: 'po', at: () => bsP(0.47, 1.45, 0.97), f: ['1st central synapse', 'ABR wave II–III'], t: 'Cochlear nuclei', d: 'The first synapse is in the dorsal and ventral cochlear nuclei at the pontomedullary junction. Damage here (or to the nerve) is the only central lesion that causes complete deafness in one ear.' },
  { ids: ['sup_olive'], lv: 'po', via: [() => bsP(0.43, 0.6, 0.5), () => bsP(0.41, 0, 0.45)], at: () => bsP(0.4, -0.9, 0.55), f: ['Trapezoid body', 'MSO: timing · LSO: loudness'], t: 'Trapezoid body → superior olive', d: 'Fibres cross in the trapezoid body to both superior olives, which compare the two ears: arrival-time differences (medial superior olive) and loudness differences (lateral superior olive) locate the sound.' },
  { ids: ['lat_lemn'], lv: 'po', via: [() => kv('ll', -1)[1]], at: () => kv('ll', -1)[2], f: ['Bilateral input', 'ABR wave IV'], t: 'Lateral lemniscus', d: 'The lateral lemniscus climbs along the lateral edge of the pons. From here up, each side carries input from both ears.' },
  { ids: ['inf_coll'], lv: 'mb', at: () => kv('ll', -1)[3], f: ['Obligatory relay', 'ABR wave V'], t: 'Inferior colliculus', d: 'Nearly all ascending auditory input relays in the inferior colliculus of the midbrain roof, which integrates sound location and drives startle and orienting reflexes.' },
  { ids: ['th_mgn', 'inf_coll'], lv: 'di', via: [() => bsP(0.08, -1.7, 1.05)], at: [-0.145, -0.1, -0.28], f: ['Brachium of the inferior colliculus'], t: 'Medial geniculate nucleus', d: 'The brachium of the inferior colliculus carries the signal to the medial geniculate nucleus of the thalamus.' },
  { ids: ['ba41', 'stg'], lv: 'cx', via: [[-0.3, -0.12, -0.18]], at: () => MX(C('ba41') || C('stg')), f: ['BA 41/42', "Heschl's gyri", 'Tonotopic'], t: 'Primary auditory cortex', d: 'Auditory radiations pass under the lentiform nucleus to the transverse temporal gyri (BA 41/42), arranged by pitch. Because input is bilateral from the olives upward, one-sided cortical damage does not cause deafness.' }] },
 { id: 'language', name: 'Language', sub: 'Wernicke–Broca network (dominant hemisphere)', col: 0xffb347, deep: true, cam: [-1, 0.3, 0.25], dist: 3.9, steps: [
  { ids: ['ba41', 'stg'], lv: 'cx', at: () => MX(C('ba41') || C('stg')), f: ['Left in >90% of right-handers'], t: 'Hearing speech', d: 'Spoken words reach the primary auditory cortex of the dominant hemisphere, the left in over 90% of right-handers.' },
  { ids: ['stg', 'ba22'], lv: 'cx', at: () => MX(surf(1, 0.86, -0.04, -0.38, 0)), f: ['BA 22', 'Comprehension'], t: "Wernicke's area", d: "The posterior superior temporal gyrus (BA 22) decodes word meaning. A lesion gives fluent but empty speech with poor comprehension (Wernicke's aphasia)." },
  { ids: ['angular', 'smg'], lv: 'cx', at: () => MX(C('angular')), f: ['BA 39/40', 'Reading & writing'], t: 'Angular & supramarginal gyri', d: "The inferior parietal lobule links sound with written words and meaning. A dominant angular gyrus lesion causes alexia with agraphia, and with acalculia, finger agnosia and left-right confusion it forms Gerstmann syndrome." },
  { ids: ['arcuate'], lv: 'wm', via: [() => kv('arc', -1)[1], () => kv('arc', -1)[2], () => kv('arc', -1)[3]], at: () => kv('arc', -1)[4], f: ['Dorsal stream', 'Repetition'], t: 'Arcuate fasciculus', d: "This white-matter arc curves around the back of the lateral sulcus, deep to the supramarginal gyrus, linking Wernicke's and Broca's areas. A lesion gives conduction aphasia: comprehension is intact but repetition fails." },
  { ids: ['ifg_op', 'ifg_tri', 'ba44', 'ba45'], lv: 'cx', via: [() => kv('arc', -1)[5]], at: () => MX(C('ifg_tri')), f: ['BA 44/45', 'Grammar · speech planning'], t: "Broca's area", d: "Pars opercularis and triangularis (BA 44/45) plan the motor sequence of speech and handle grammar. A lesion gives slow, effortful speech with relatively preserved comprehension (Broca's aphasia)." },
  { ids: ['insula'], lv: 'cx', at: () => MX([0.53, 0.04, 0.12]), f: ['Articulatory coordination'], t: 'Anterior insula', d: 'The anterior insula coordinates the complex articulatory movements of speech; damage can cause apraxia of speech.' },
  { ids: ['precentral'], lv: 'cx', at: () => MX(surf(1, 0.8, 0.0, 0.12, 0)), f: ['Corticobulbar', 'CN V, VII, X, XII'], t: 'Face area of the motor cortex', d: 'The lowest part of the precentral gyrus drives the lips, tongue and larynx through corticobulbar fibres to the nuclei of CN V, VII, X and XII.' }] },
 { id: 'papez', name: 'Memory circuit', sub: 'Papez circuit (limbic system)', col: 0xd78aff, deep: true, hideL: true, cam: [-1, 0.25, 0.15], dist: 3.5, steps: [
  { ids: ['hippocampus'], lv: 'cx', at: [0.27, -0.24, -0.05], f: ['Archicortex', 'CA1 → subiculum'], t: 'Hippocampus', d: 'The hippocampal formation (via the subiculum) sends its output into the fimbria and fornix. Losing both hippocampi (as in patient H.M.) prevents forming new declarative memories.' },
  { ids: ['fornix'], lv: 'wm', via: [[0.2, -0.11, -0.32], [0.12, 0.08, -0.33], [0.04, 0.16, -0.2], [0.03, 0.17, 0.0], [0.03, 0.12, 0.2]], at: [0.035, -0.02, 0.22], f: ['Fimbria → crus → body → column'], t: 'Fornix', d: 'The fornix arches up behind the thalamus and runs forward under the corpus callosum (crus, body, column), then dives down just behind the anterior commissure.' },
  { ids: ['mammillary'], lv: 'di', at: [0.035, -0.19, 0.08], f: ['Hypothalamus', 'Thiamine-sensitive'], t: 'Mammillary bodies', d: 'The fornix ends in the mammillary bodies of the hypothalamus, which are damaged in Wernicke–Korsakoff syndrome (thiamine deficiency).' },
  { ids: ['mtt', 'th_an'], lv: 'di', via: [[0.07, -0.08, 0.05]], at: [0.11, 0.03, 0.05], f: ["Bundle of Vicq d'Azyr"], t: 'Mammillothalamic tract → anterior thalamus', d: "The mammillothalamic tract carries the signal up to the anterior nucleus of the thalamus. Anterior thalamic infarcts that cut it cause dense amnesia." },
  { ids: ['ic_ant', 'cingulate'], lv: 'cx', via: [[0.1, 0.2, 0.2]], at: () => kv('cing', 1)[2], f: ['Anterior thalamic radiation'], t: 'Cingulate gyrus', d: 'Anterior thalamic radiations pass through the anterior limb of the internal capsule to the cingulate gyrus, which links emotion with memory and attention.' },
  { ids: ['cingulum'], lv: 'wm', via: [() => kv('cing', 1)[3], () => kv('cing', 1)[4], () => kv('cing', 1)[5], () => kv('cing', 1)[6]], at: () => kv('cing', 1)[7], f: ['Association bundle', 'Around the splenium'], t: 'Cingulum bundle', d: 'The cingulum runs back inside the cingulate gyrus, curves around the splenium of the corpus callosum and descends into the parahippocampal gyrus.' },
  { ids: ['parahippo'], lv: 'cx', at: () => kv('cing', 1)[8], f: ['Entorhinal cortex · BA 28'], t: 'Parahippocampal gyrus & entorhinal cortex', d: 'The entorhinal cortex is the main gateway to the hippocampus and the first area affected by Alzheimer tangles.' },
  { ids: ['hippocampus'], lv: 'cx', at: [0.27, -0.24, -0.05], f: ['Perforant path', 'Loop closed'], t: 'Back into the hippocampus', d: 'The perforant path from the entorhinal cortex re-enters the hippocampus (dentate gyrus → CA3 → CA1), closing the loop. Papez proposed it in 1937 as a circuit for emotion; today it is seen mainly as a memory circuit.' }] },
 { id: 'bgdirect', name: 'Basal ganglia: direct', sub: 'Releasing the brake on movement', col: 0x7dffb0, deep: true, cam: [0.9, 0.7, 0.6], dist: 3.3, steps: [
  { ids: ['precentral', 'sfg'], lv: 'cx', at: 'precentral', f: ['Glutamate', 'Excitatory'], t: 'Motor cortex', d: 'Motor and premotor cortex send excitatory (glutamate) input to the striatum: a movement is proposed.' },
  { ids: ['sn'], lv: 'mb', at: [0.075, -0.2, -0.1], f: ['Pars compacta', 'Dopamine', 'Nigrostriatal'], t: 'Substantia nigra (dopamine)', d: "Dopaminergic neurons of the pars compacta (pigmented with neuromelanin) project up to the striatum. In Parkinson's disease, about 60–80% are lost before symptoms appear." },
  { ids: ['putamen'], lv: 'bg', via: [[0.2, -0.12, -0.02]], at: [0.33, 0.02, 0.05], f: ['D1 receptors (excited by DA)', 'Medium spiny neurons · GABA'], t: 'Putamen (striatum), D1 neurons', d: 'Medium spiny neurons with D1 receptors fire, helped by dopamine. They are GABAergic and also release substance P and dynorphin.' },
  { ids: ['gpi'], lv: 'bg', at: [0.235, -0.05, 0.04], f: ['GABA', 'Inhibits the inhibitor'], t: 'Globus pallidus internus', d: 'Striatal D1 neurons inhibit the GPi (GABA). The GPi normally inhibits the thalamus all the time, so inhibiting it takes the brake off.' },
  { ids: ['th_va', 'th_vl'], lv: 'di', via: [[0.2, -0.08, 0.0]], at: [0.19, -0.02, -0.05], f: ['Disinhibition', 'Ansa & lenticular fasciculi'], t: 'VA/VL thalamus', d: 'Freed from pallidal inhibition, the ventral anterior and ventral lateral nuclei fire. GPi fibres reach them through the ansa lenticularis and lenticular fasciculus (joining as the thalamic fasciculus).' },
  { ids: ['precentral', 'sfg'], lv: 'cx', at: 'sfg', f: ['Net: more movement'], t: 'Back to cortex: movement goes ahead', d: "Thalamocortical fibres excite the SMA and motor cortex, so the chosen movement proceeds. Losing nigral dopamine (Parkinson's disease) weakens this pathway and causes bradykinesia." }] },
 { id: 'bgindirect', name: 'Basal ganglia: indirect', sub: 'Suppressing competing movements', col: 0xff7a9a, deep: true, cam: [0.9, 0.7, 0.6], dist: 3.3, steps: [
  { ids: ['precentral', 'sfg'], lv: 'cx', at: 'precentral', f: ['Glutamate'], t: 'Motor cortex', d: 'The cortex excites the striatum.' },
  { ids: ['putamen'], lv: 'bg', at: [0.33, 0.02, 0.05], f: ['D2 receptors (inhibited by DA)', 'GABA · enkephalin'], t: 'Putamen, D2 neurons', d: 'Striatal neurons with D2 receptors (which dopamine inhibits) fire and inhibit the external globus pallidus.' },
  { ids: ['gpe'], lv: 'bg', at: [0.27, -0.03, 0.06], f: ['GABA', 'Silenced'], t: 'Globus pallidus externus', d: 'The GPe is silenced, so its constant inhibition of the subthalamic nucleus is lifted.' },
  { ids: ['stn'], lv: 'di', at: [0.11, -0.12, -0.03], f: ['Glutamate', 'Only excitatory BG nucleus', 'DBS target'], t: 'Subthalamic nucleus', d: "Released, the STN excites the GPi (glutamate). A lesion here causes contralateral hemiballismus; the STN is also the main target of deep brain stimulation in Parkinson's disease." },
  { ids: ['gpi'], lv: 'bg', at: [0.235, -0.05, 0.04], f: ['More inhibition'], t: 'Globus pallidus internus', d: 'Driven harder by the STN, the GPi increases its inhibition of the thalamus.' },
  { ids: ['th_va', 'th_vl'], lv: 'di', via: [[0.2, -0.08, 0.0]], at: [0.19, -0.02, -0.05], f: ['Suppressed'], t: 'VA/VL thalamus suppressed', d: 'The motor thalamus is held quiet.' },
  { ids: ['precentral', 'sfg'], lv: 'cx', at: 'sfg', f: ['Net: less movement'], t: 'Cortex: unwanted movement blocked', d: "Less thalamic drive means competing movements are suppressed. Early loss of these striatal neurons in Huntington's disease releases movement and causes chorea." }] },
 { id: 'cereb', name: 'Cerebellar motor loop', sub: 'Cortex–pons–cerebellum–thalamus–cortex', col: 0x6affea, deep: true, cam: [0.55, 0.3, -1], dist: 3.9, steps: [
  { ids: ['precentral', 'sfg'], lv: 'cx', at: 'precentral', f: ['Efference copy'], t: 'Motor and premotor cortex', d: 'The cortex sends a copy of its motor plan (efference copy) down the corticopontine fibres.' },
  { ids: ['pons', 'crus'], lv: 'po', via: [[0.245, 0.02, -0.07], () => bsP(0.15, 0.5, 0.8)], at: () => bsP(0.36, 0.4, 0.55), f: ['Corticopontine', 'Ipsilateral synapse'], t: 'Pontine nuclei', d: 'Corticopontine fibres pass through the internal capsule and cerebral peduncle to synapse in the pontine nuclei of the same side.' },
  { ids: ['mcp'], lv: 'cb', via: [() => bsP(0.36, -0.9, 0.8)], at: [-0.3, -0.6, -0.52], f: ['Mossy fibres', 'Largest peduncle'], t: 'Middle cerebellar peduncle', d: 'Pontocerebellar fibres cross the midline and enter the opposite cerebellar hemisphere through the middle cerebellar peduncle.' },
  { ids: ['olive', 'icp'], lv: 'md', from: () => bsP(0.58, 0.95, 0.94), via: [() => bsP(0.62, 0, 0.4), () => bsP(0.6, -2.0, 0.98), [-0.17, -0.72, -0.46]], at: [-0.27, -0.7, -0.58], f: ['Climbing fibres', 'Error signal', 'Inferior peduncle'], t: 'Inferior olive → inferior peduncle', d: 'Climbing fibres from the opposite inferior olive enter through the inferior cerebellar peduncle. Each wraps a single Purkinje cell and signals movement errors, the teaching signal of motor learning.' },
  { ids: ['cb_hemi'], lv: 'cb', at: [-0.4, -0.62, -0.75], f: ['Granule → parallel fibres', 'Purkinje cells · GABA'], t: 'Cerebellar cortex', d: 'Mossy fibres excite granule cells, whose parallel fibres drive Purkinje cells. The cerebellum compares the intended movement with what actually happens.' },
  { ids: ['dentate'], lv: 'cb', at: L_('dent'), f: ['Deep nucleus', 'Purkinje inhibition'], t: 'Dentate nucleus', d: 'Purkinje cells (the only output of the cerebellar cortex, inhibitory) shape the firing of the dentate nucleus, the largest deep cerebellar nucleus.' },
  { ids: ['scp'], lv: 'mb', via: [() => kv('scp', -1)[1], () => kv('scp', -1)[2]], at: () => kv('scp', -1)[3], f: ['Brachium conjunctivum', 'Decussation'], t: 'Superior cerebellar peduncle', d: 'Dentate axons leave through the superior cerebellar peduncle and cross in the caudal midbrain.' },
  { ids: ['red_nucleus'], lv: 'mb', at: [0.045, -0.18, -0.16], f: ['Rubral collaterals'], t: 'Red nucleus', d: 'Collaterals reach the opposite red nucleus. A lesion of this outflow gives a coarse rubral (Holmes) tremor.' },
  { ids: ['th_vl', 'scp'], lv: 'di', via: [[0.12, -0.1, -0.1]], at: [0.19, -0.02, -0.07], f: ['Dentatothalamic', 'Ventral lateral nucleus'], t: 'VL thalamus', d: 'Dentatothalamic fibres end in the ventral lateral nucleus.' },
  { ids: ['precentral'], lv: 'cx', at: 'precentral', f: ['Double crossing → ipsilateral signs'], t: 'Correction delivered', d: 'VL projects to motor and premotor cortex to fine-tune the ongoing movement. Because of the double crossing, a cerebellar hemisphere lesion causes ataxia, dysmetria and intention tremor on the same side.' }] },
 { id: 'paincontrol', name: 'Pain control', sub: 'Descending analgesia: PAG–RVM–dorsal horn', col: 0x4ad8ff, deep: true, cam: [1, 0.2, 0.35], dist: 3.8, steps: [
  { ids: ['cingulate', 'medfg'], lv: 'cx', at: () => kv('cing', 1)[2], f: ['Expectation', 'Placebo'], t: 'Prefrontal & anterior cingulate cortex', d: 'Expectation, attention and emotion change how much something hurts. Prefrontal and anterior cingulate cortex start the descending control (the basis of placebo analgesia).' },
  { ids: ['amygdala', 'hypothalamus'], lv: 'di', at: [0.05, -0.14, 0.13], f: ['Stress-induced analgesia'], t: 'Amygdala & hypothalamus', d: 'Stress and fear recruit the system through the amygdala and hypothalamus, which is why injuries can go unnoticed in an emergency.' },
  { ids: ['pag'], lv: 'mb', at: [0, -0.28, -0.34], f: ['Endorphins · enkephalin', 'Morphine acts here'], t: 'Periaqueductal grey', d: 'Opioids released in the PAG inhibit local GABA interneurons, unleashing PAG output neurons. Electrical stimulation here produces profound analgesia.' },
  { ids: ['medulla'], lv: 'md', via: [[0, -0.55, -0.3]], at: () => bsP(0.6, 0, 0.3), f: ['Nucleus raphe magnus', 'Serotonin (5-HT)'], t: 'Rostral ventromedial medulla', d: 'The PAG excites the nucleus raphe magnus and nearby RVM neurons. Noradrenergic neurons of the locus coeruleus join the descending pathway.' },
  { ids: ['cord'], lv: 'sc', via: [() => bsP(0.85, -0.6, 0.6)], at: () => bsP(0.97, -(PI - 0.9), 0.55), f: ['Dorsolateral funiculus', '5-HT · noradrenaline'], t: 'Descending to the dorsal horn', d: 'Serotonergic and noradrenergic axons descend in the dorsolateral funiculus to the dorsal horn at every level.' },
  { ids: ['stt'], lv: 'sc', at: () => kv('stt', 1)[0], f: ['Enkephalin interneurons', 'Presynaptic inhibition'], t: 'Gate closed in the dorsal horn', d: 'Enkephalin interneurons inhibit nociceptor terminals (presynaptically, by closing Ca²⁺ channels) and spinothalamic neurons. Less pain signal leaves the cord. Spinal opioids and SNRIs (duloxetine) work on this circuit.' }] },
 { id: 'reward', name: 'Reward & motivation', sub: 'Mesolimbic dopamine pathway', col: 0xffd24a, deep: true, cam: [0.85, 0.25, 0.7], dist: 3.4, steps: [
  { ids: ['sn', 'midbrain'], lv: 'mb', at: [0.03, -0.21, -0.12], f: ['Ventral tegmental area', 'Dopamine'], t: 'Ventral tegmental area (VTA)', d: 'Dopamine neurons of the VTA, medial to the substantia nigra, fire when a reward is better than expected: a reward prediction error.' },
  { ids: ['accumbens'], lv: 'bg', via: [[0.06, -0.15, 0.1], [0.1, -0.1, 0.28]], at: [0.12, -0.06, 0.36], f: ['Ventral striatum', 'Medial forebrain bundle'], t: 'Nucleus accumbens', d: 'The axons run forward in the medial forebrain bundle to the nucleus accumbens. Every addictive drug raises dopamine here, directly or indirectly.' },
  { ids: ['amygdala', 'hippocampus'], lv: 'cx', at: [0.28, -0.3, 0.27], f: ['Context & emotional value'], t: 'Amygdala & hippocampus', d: 'The amygdala adds emotional value and the hippocampus adds context to cues that predict reward; both project to the accumbens.' },
  { ids: ['th_md'], lv: 'di', via: [[0.12, -0.08, 0.2]], at: [0.1, 0.02, -0.08], f: ['Ventral pallidum → MD'], t: 'Ventral pallidum → mediodorsal thalamus', d: 'Accumbens output passes through the ventral pallidum to the mediodorsal nucleus of the thalamus.' },
  { ids: ['orbital', 'medfg'], lv: 'cx', via: [[0.12, 0.1, 0.4]], at: () => C('orbital'), f: ['Orbitofrontal · BA 11', 'Value-based choice'], t: 'Orbitofrontal & prefrontal cortex', d: 'The loop reaches orbitofrontal and medial prefrontal cortex, which weigh rewards against costs. A parallel mesocortical pathway goes straight from the VTA to prefrontal cortex.' }] },
 { id: 'csf', name: 'CSF circulation', sub: 'Choroid plexus to venous sinus', col: 0x5aa0ff, deep: true, cam: [1, 0.35, 0.6], dist: 3.6, layers: ['vent', 'art'], steps: [
  { ids: ['choroid'], lv: 'vt', at: [0.2, 0.11, -0.36], f: ['~500 mL/day', 'Blood–CSF barrier'], t: 'Choroid plexus', d: 'Choroid plexus epithelium secretes about 500 mL of CSF a day by active Na⁺ transport. Total volume is about 150 mL, so it is replaced three to four times daily. The glomus in the atrium often calcifies with age.' },
  { ids: ['latvent', 'frontal_horn', 'occipital_horn', 'temporal_horn'], lv: 'vt', via: [[0.15, 0.22, -0.22]], at: [0.12, 0.22, 0.0], f: ['Body, frontal, occipital & temporal horns'], t: 'Lateral ventricles', d: 'CSF fills the C-shaped lateral ventricles, which follow the curve of the hemisphere into the temporal lobe.' },
  { ids: ['monro'], lv: 'vt', via: [[0.11, 0.18, 0.15]], at: [0.04, 0.07, 0.16], f: ['Colloid cyst risk'], t: 'Interventricular foramen (Monro)', d: 'Each lateral ventricle drains into the third ventricle here. A colloid cyst can block both foramina and cause sudden hydrocephalus.' },
  { ids: ['third_vent'], lv: 'vt', at: [0, -0.05, -0.05], f: ['Between the thalami'], t: 'Third ventricle', d: 'A slit-like midline cavity between the two thalami, crossed by the interthalamic adhesion, with the hypothalamus in its walls and floor.' },
  { ids: ['aqueduct', 'pag'], lv: 'mb', via: [[0, -0.12, -0.28]], at: [0, -0.4, -0.36], f: ['Narrowest point'], t: 'Cerebral aqueduct', d: 'The narrowest point of the system, surrounded by the periaqueductal grey. Aqueductal stenosis causes non-communicating hydrocephalus: large lateral and third ventricles but a normal fourth.' },
  { ids: ['fourth_vent'], lv: 'vt', at: [0, -0.72, -0.43], f: ['Rhomboid fossa'], t: 'Fourth ventricle', d: 'Lies between the pons and medulla in front and the cerebellum behind; its floor (rhomboid fossa) holds cranial nerve nuclei.' },
  { ids: ['fourth_vent'], lv: 'vt', via: [[0, -0.92, -0.5]], at: [0, -0.95, -0.85], f: ['Magendie (median)', 'Luschka (lateral)'], t: 'Apertures → cisterna magna', d: 'CSF exits through the median aperture (Magendie) and the two lateral apertures (Luschka) into the subarachnoid space and the cisterna magna.' },
  { ids: ['sss'], lv: 'vs', cam: [1, 0.45, 0.1], dist: 4.4, via: [[0, -0.3, -1.15], [0, 0.5, -0.95]], at: () => K.sss[7], f: ['Arachnoid granulations', 'One-way valves'], t: 'Subarachnoid space → superior sagittal sinus', d: 'CSF flows over the hemispheres and is absorbed by arachnoid granulations into the superior sagittal sinus. Blocked absorption (after meningitis or haemorrhage) causes communicating hydrocephalus.' }] },
 { id: 'blood', name: 'Blood supply', sub: 'Carotid & vertebrobasilar systems, circle of Willis', col: 0xff3b4a, deep: true, cam: [0.45, -1, 0.55], dist: 3.6, layers: ['art'], steps: [
  { ids: ['ica'], lv: 'vs', from: [0.17, -0.75, 0.2], via: [[0.19, -0.5, 0.26], [0.16, -0.36, 0.17]], at: [0.15, -0.25, 0.2], f: ['Carotid siphon', 'Ophthalmic branch'], t: 'Internal carotid artery', d: 'Each ICA enters through the carotid canal, bends through the cavernous sinus (carotid siphon), gives off the ophthalmic artery and ends beside the optic chiasm by splitting into the ACA and MCA.' },
  { ids: ['mca'], lv: 'vs', via: [[0.3, -0.24, 0.2]], at: [0.46, -0.17, 0.14], f: ['Lenticulostriate branches', 'M1 segment'], t: 'Middle cerebral artery (M1)', d: 'The largest branch runs out in the lateral sulcus. Its lenticulostriate branches feed the basal ganglia and internal capsule; they are a common site of hypertensive haemorrhage and lacunes.' },
  { ids: ['mca'], lv: 'vs', via: [[0.52, -0.12, 0.08], () => surf(1, 0.82, 0.1, -0.05, 0.012)], at: () => surf(1, 0.5, 0.75, -0.25, 0.012), f: ['Superior & inferior divisions', 'Lateral convexity'], t: 'MCA cortical branches', d: 'Over the insula the MCA divides into superior and inferior divisions that fan out over most of the lateral surface. MCA stroke: contralateral face and arm weakness and sensory loss, plus aphasia if dominant or neglect if non-dominant.' },
  { ids: ['aca', 'acom'], lv: 'vs', from: [0.15, -0.25, 0.2], via: [[0.07, -0.22, 0.32], [0.02, -0.17, 0.38], [0.02, -0.04, 0.58]], at: [0.02, 0.33, 0.5], f: ['ACom: commonest aneurysm site', 'Medial surface'], t: 'Anterior cerebral & anterior communicating', d: 'The ACA runs medially, linked to its partner by the anterior communicating artery (the commonest site of berry aneurysms), then curves around the genu to supply the medial frontal and parietal lobes. ACA stroke: contralateral leg weakness.' },
  { ids: ['vertebral', 'pica'], lv: 'vs', from: [0.1, -1.6, -0.3], via: [() => bsP(0.75, 0.6, 1.15)], at: () => bsP(0.6, 0.35, 1.15), f: ['From the subclavian', 'PICA · anterior spinal'], t: 'Vertebral arteries', d: 'From the subclavian arteries, they enter the skull through the foramen magnum and give off the PICA (lateral medulla, lower cerebellum) and the anterior spinal artery.' },
  { ids: ['basilar', 'aica', 'sca'], lv: 'vs', via: [() => bsP(0.47, 0, 1.0)], at: () => bsP(0.27, 0, 1.02), f: ['Pontine perforators', 'Locked-in syndrome'], t: 'Basilar artery', d: 'The vertebrals join at the pontomedullary junction. The basilar climbs the pons giving pontine perforators, AICA (and the labyrinthine artery) and SCA. Basilar occlusion can cause locked-in syndrome.' },
  { ids: ['pca'], lv: 'vs', via: [[0.1, -0.24, 0.0], () => bsP(0.12, 1.2, 1.25), () => bsP(0.1, 2.2, 1.3)], at: [0.15, -0.24, -0.6], f: ['Calcarine branch', 'Thalamoperforators'], t: 'Posterior cerebral artery', d: 'The PCAs wrap around the midbrain to the occipital lobe, inferior temporal lobe and thalamus. Occlusion: contralateral homonymous hemianopia with macular sparing.' },
  { ids: ['pcom'], lv: 'vs', from: [0.1, -0.24, 0.0], via: [[0.13, -0.25, 0.1]], at: [0.15, -0.25, 0.2], f: ['Closes the circle', 'CN III palsy if aneurysm'], t: 'Posterior communicating artery', d: 'Joins the PCA to the ICA and closes the circle of Willis, which can reroute blood when one vessel narrows slowly. A PCom aneurysm can compress CN III and blow the pupil.' },
  { ids: ['sss'], lv: 'vs', cam: [1, 0.55, -0.35], dist: 4.6, from: () => K.sss[2], via: [() => K.sss[5], () => K.sss[8], () => K.sss[11]], at: () => K.sss[12], f: ['Bridging veins', 'Confluence → transverse → sigmoid → IJV'], t: 'Venous return: superior sagittal sinus', d: 'Cortical blood returns through superior cerebral (bridging) veins into the superior sagittal sinus, then the confluence, transverse and sigmoid sinuses to the internal jugular veins. Tearing of bridging veins causes subdural haematoma; sinus thrombosis causes venous infarcts.' }] }
];
const P = { pw: null, i: 0, playing: false, t: 0, speed: 1, follow: true, iso: true, segs: [], anchors: [], cross: [], mk: [] };
const LEVELS = { cx: ['Cortex', 'CTX'], wm: ['White matter', 'WM'], bg: ['Basal nuclei', 'BN'], di: ['Diencephalon', 'DIEN'], mb: ['Midbrain', 'MID'], po: ['Pons', 'PONS'], cb: ['Cerebellum', 'CBL'], md: ['Medulla', 'MED'], sc: ['Spinal cord', 'CORD'], pe: ['Periphery', 'PNS'], vt: ['Ventricles', 'VENT'], vs: ['Vessels', 'VESS'] };
const LV_ORDER = Object.keys(LEVELS);
const LV_CAT = { fr: 'cx', pa: 'cx', te: 'cx', oc: 'cx', li: 'cx', cx: 'cx', ba: 'cx', su: 'cx', wm: 'wm', bg: 'bg', di: 'di', th: 'di', en: 'di', bs: 'po', cb: 'cb', cn: 'pe', so: 'pe', vt: 'vt', ar: 'vs' };
const stepLv = s => s.lv || LV_CAT[(R[s.ids[0]] || {}).c] || 'cx';
const STEP_MS = 7000, TRAVEL_MS = 1900;
const toV = v => { if (typeof v === 'function') v = v(); if (typeof v === 'string') v = C(v); return v ? new THREE.Vector3(v[0], v[1], v[2]) : null; };
// route line + comet particles
const RL = { line: null, pts: null };
const NP = 160;
{
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  pg.setAttribute('size', new THREE.BufferAttribute(new Float32Array(NP), 1));
  pg.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(NP), 1));
  RL.pts = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: { uCol: U.uPathCol, uScale: { value: innerHeight * DPR * 0.6 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size; attribute float alpha; uniform float uScale; varying float vA; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); float core = smoothstep(0.18, 0.0, d); gl_FragColor = vec4(mix(uCol, vec3(1.0), core * 0.8), a * vA); }'
  }));
  RL.pts.frustumCulled = false; RL.pts.visible = false; RL.pts.renderOrder = 10; scene.add(RL.pts);
}
function buildRoute() {
  if (RL.line) { scene.remove(RL.line); RL.line.geometry.dispose(); }
  const pos = [], seg = [], uu = [];
  P.segs.forEach((c, i) => {
    if (!c) return; const N = 48; let prev = c.getPoint(0);
    for (let k = 1; k <= N; k++) { const p = c.getPoint(k / N); pos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); seg.push(i, i); uu.push((k - 1) / N, k / N); prev = p; }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('seg', new THREE.Float32BufferAttribute(seg, 1)); g.setAttribute('uu', new THREE.Float32BufferAttribute(uu, 1));
  RL.line = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms: { uCol: U.uPathCol, uStep: { value: 0 }, uHead: { value: 0 }, uTime: U.uTime }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float seg; attribute float uu; varying float vS; varying float vU; void main(){ vS = seg; vU = uu; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uStep, uHead, uTime; varying float vS; varying float vU; void main(){ float done = vS < uStep - 0.5 ? 1.0 : (abs(vS - uStep) < 0.5 && vU <= uHead ? 1.0 : 0.0); float dash = pow(fract(vU * 6.0 - uTime * 1.2), 6.0); float a = mix(0.16, 0.6 + 0.4 * dash, done); gl_FragColor = vec4(uCol * (0.6 + 0.8 * done * dash), a); }'
  }));
  RL.line.frustumCulled = false; RL.line.renderOrder = 9; scene.add(RL.line);
}
function startPathway(id) {
  const pw = PW.find(p => p.id === id); if (!pw) return;
  exitSection();
  if (S.sel) { S.sel = null; hlSet(0, []); $('info').classList.add('off'); }
  P.pw = pw; P.speed = 1; P.follow = true; press($('pfol'), true); $('pspd').textContent = '1×';
  $('exp').value = 0; S.explode = 0; for (const k in EXPL) G[k].position.set(0, 0, 0); G.hemiR.parent.updateMatrixWorld(true);
  setDeep(!!pw.deep);
  if (pw.hideL) { setHemi('L', false); S.autoHidL = true; } else if (!S.hemiL && S.autoHidL) setHemi('L', true);
  (pw.layers || []).concat(['deep']).forEach(k => toggleLayer(k, true));
  new Set(pw.steps.flatMap(s => s.ids).map(layerOf).filter(Boolean)).forEach(k => { if (!S.layers[k]) toggleLayer(k, true); });
  setRot(false);
  U.uPathCol.value.set(pw.col);
  let prev = null; P.segs = []; P.anchors = []; P.cross = [];
  pw.steps.forEach(s => {
    const at = toV(s.at) || prev || new THREE.Vector3();
    const from = s.from ? toV(s.from) : prev;
    const pts = [from, ...(s.via || []).map(toV), at].filter(Boolean);
    const cv = pts.length > 1 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5) : null;
    P.segs.push(cv);
    let lo = 9, hi = -9; if (cv) for (let k = 0; k <= 40; k++) { const x = cv.getPoint(k / 40).x; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    P.cross.push(lo < -0.02 && hi > 0.02 && Math.sign(pts[0].x) !== Math.sign(at.x));
    P.anchors.push(at); prev = at;
  });
  buildRoute(); RL.pts.visible = true;
  // panel
  $('pname').textContent = pw.name; $('psub').textContent = pw.sub;
  $('pcat').textContent = 'Pathway · ' + pw.steps.length + ' steps';
  $('psteps').innerHTML = pw.steps.map((s, i) => `<li data-i="${i}"><button type="button" class="pst"><b>${i + 1}</b><span>${esc(s.t)}</span></button><div class="pd"><div class="tags"><span class="lvl">${esc(LEVELS[stepLv(s)][0])}</span>${P.cross[i] ? '<span class="cx">Crosses the midline</span>' : ''}${(s.f || []).map(t => `<span>${esc(t)}</span>`).join('')}</div><p>${esc(s.d)}</p><div class="chips">${s.ids.filter(k => R[k]).map(k => `<button data-id="${k}">${esc(chipName(k))}</button>`).join('')}</div></div></li>`).join('');
  $('pw').style.setProperty('--pc', '#' + new THREE.Color(pw.col).getHexString());
  $('pmk').style.setProperty('--pc', '#' + new THREE.Color(pw.col).getHexString());
  const used = new Set(pw.steps.map(stepLv));
  $('plev').innerHTML = LV_ORDER.filter(k => used.has(k)).map((k, n) => `${n ? '<i>›</i>' : ''}<span data-lv="${k}" title="${LEVELS[k][0]}">${LEVELS[k][1]}</span>`).join('');
  $('pmk').innerHTML = pw.steps.map((s, i) => `<button type="button" class="pm" data-i="${i}" tabindex="-1"><b>${i + 1}</b><span>${esc(s.t)}</span></button>`).join('');
  P.mk = [...$('pmk').children];
  P.iso = true; press($('piso'), true);
  $('info').classList.add('off'); $('pw').classList.remove('off');
  document.querySelectorAll('.pwc').forEach(b => b.classList.toggle('on', b.dataset.pw === id));
  setHash('path-' + id); closeDrawer();
  P.playing = true; updPlayBtn(); goStep(0); focusUpd();
}
function stopPathway() {
  if (!P.pw) return;
  P.pw = null; P.playing = false; hlSet(1, []); focusUpd();
  RL.pts.visible = false; if (RL.line) { scene.remove(RL.line); RL.line = null; }
  $('pw').classList.add('off'); $('pmk').innerHTML = ''; P.mk = [];
  document.querySelectorAll('.pwc').forEach(b => b.classList.remove('on'));
  if (!S.sel) setHash('');
}
function goStep(i) {
  const pw = P.pw; if (!pw) return;
  P.i = Math.max(0, Math.min(pw.steps.length - 1, i)); P.t = 0;
  const pairs = [];
  pw.steps.forEach((s, k) => { if (k < P.i) s.ids.forEach(id => pairs.push([id, 70])); });
  pw.steps[P.i].ids.forEach(id => pairs.push([id, 255]));
  hlSet(1, pairs);
  $('psteps').querySelectorAll('li').forEach((li, k) => { li.className = k < P.i ? 'done' : k === P.i ? 'cur' : ''; });
  const cur = $('psteps').children[P.i]; if (cur) cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  $('pnum').textContent = `${P.i + 1} / ${pw.steps.length}`;
  const seen = new Set(pw.steps.slice(0, P.i).map(stepLv)), now = stepLv(pw.steps[P.i]);
  $('plev').querySelectorAll('span').forEach(e => e.className = e.dataset.lv === now ? 'c' : seen.has(e.dataset.lv) ? 'v' : '');
  P.mk.forEach((m, k) => m.className = 'pm' + (k < P.i ? ' done' : k === P.i ? ' cur' : ''));
  if (P.follow) {
    const a = P.anchors[P.i], tgt = a.clone().lerp(new THREE.Vector3(0, -0.3, 0), 0.45);
    const st = pw.steps[P.i], dir = new THREE.Vector3(...(st.cam || pw.cam)).normalize();
    flyTo(tgt.clone().addScaledVector(dir, st.dist || pw.dist), tgt, 1.6);
  }
}
function updPlayBtn() {
  const end = P.pw && P.i === P.pw.steps.length - 1 && P.t >= STEP_MS;
  $('pplay').textContent = P.playing ? 'Pause' : end ? 'Replay' : 'Play';
  press($('pplay'), P.playing);
}
$('pplay').addEventListener('click', () => {
  if (!P.pw) return;
  if (!P.playing && P.i === P.pw.steps.length - 1 && P.t >= STEP_MS) { goStep(0); P.playing = true; }
  else P.playing = !P.playing;
  if (S.sel) clearSel();
  updPlayBtn();
});
$('pprev').addEventListener('click', () => { goStep(P.i - 1); updPlayBtn(); });
$('pnext').addEventListener('click', () => { goStep(P.i + 1); updPlayBtn(); });
$('pspd').addEventListener('click', () => { P.speed = P.speed === 1 ? 2 : P.speed === 2 ? 0.5 : 1; $('pspd').textContent = (P.speed === 0.5 ? '½' : P.speed) + '×'; });
$('piso').addEventListener('click', () => { P.iso = !P.iso; press($('piso'), P.iso); focusUpd(); });
$('pmk').addEventListener('click', e => { const b = e.target.closest('.pm'); if (b) { goStep(+b.dataset.i); updPlayBtn(); } });
$('pfol').addEventListener('click', () => { P.follow = !P.follow; press($('pfol'), P.follow); if (P.follow) goStepCam(); });
function goStepCam() { const t = P.t; goStep(P.i); P.t = t; }
$('px').addEventListener('click', stopPathway);
$('psteps').addEventListener('click', e => {
  const c = e.target.closest('button[data-id]'); if (c) { select(c.dataset.id, true); return; }
  const li = e.target.closest('li[data-i]'); if (li) { goStep(+li.dataset.i); updPlayBtn(); }
});
function buildPathList() {
  $('pwlist').innerHTML = PW.map(p => `<button type="button" class="pwc" data-pw="${p.id}"><i style="background:#${new THREE.Color(p.col).getHexString()};box-shadow:0 0 10px #${new THREE.Color(p.col).getHexString()}"></i><span><b>${esc(p.name)}</b><small>${esc(p.sub)} · ${p.steps.length} steps</small></span></button>`).join('');
  $('pwlist').addEventListener('click', e => { const b = e.target.closest('[data-pw]'); if (b) startPathway(b.dataset.pw); });
}
const easeIO = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const tmpV = new THREE.Vector3();
function updatePathway(dt, time) {
  if (!P.pw) return;
  const n = P.pw.steps.length;
  if (P.playing) {
    P.t += dt * 1000 * P.speed;
    if (P.t >= STEP_MS) { if (P.i < n - 1) goStep(P.i + 1); else { P.t = STEP_MS; P.playing = false; updPlayBtn(); } }
  }
  const head = easeIO(Math.min(1, P.t / TRAVEL_MS));
  if (RL.line) { RL.line.material.uniforms.uStep.value = P.i; RL.line.material.uniforms.uHead.value = head; }
  $('pbar').firstElementChild.style.width = ((P.i + Math.min(1, P.t / STEP_MS)) / n * 100).toFixed(1) + '%';
  const g = RL.pts.geometry, pa = g.attributes.position.array, sz = g.attributes.size.array, al = g.attributes.alpha.array;
  let j = 0;
  const put = (v, s, a) => { if (j >= NP) return; pa[j * 3] = v.x; pa[j * 3 + 1] = v.y; pa[j * 3 + 2] = v.z; sz[j] = s; al[j] = a; j++; };
  const segAt = (i, u) => { const c = P.segs[i]; return c ? c.getPoint(Math.max(0, Math.min(1, u))) : P.anchors[i]; };
  // comet head + trail
  { const hp = segAt(P.i, head), x = hp.x, el = $('pside');
    el.querySelector('b').style.left = (50 + clamp(x / 0.55, -1, 1) * 50).toFixed(1) + '%';
    const em = el.querySelector('em'), side = Math.abs(x) < 0.025 ? 'Midline' : x > 0 ? 'Right side' : 'Left side';
    const txt = P.cross[P.i] && head < 1 ? 'Crossing the midline' : side;
    if (em.textContent !== txt) { em.textContent = txt; em.className = P.cross[P.i] && head < 1 ? 'x' : ''; } }
  for (let k = 0; k < 26; k++) { const u = head - k * 0.018; if (u < 0 && k) break; put(segAt(P.i, u), (k === 0 ? 0.09 : 0.055) * (1 - k / 30), (k === 0 ? 1 : 0.85 * (1 - k / 26))); }
  // halo pulse at the current structure once arrived
  if (head >= 1) { const pz = (time * 1.4) % 1; put(P.anchors[P.i], 0.12 + 0.35 * pz, 0.9 * (1 - pz)); put(P.anchors[P.i], 0.14, 0.6); }
  // anchors of visited steps
  for (let i = 0; i < P.i; i++) put(P.anchors[i], 0.07, 0.55);
  // continuous signal flow along the travelled route
  const segs = P.i + 1;
  for (let k = 0; j < NP - 2 && k < 90; k++) {
    const si = k % segs; if (!P.segs[si]) continue;
    const ph = (k * 0.618 + time * (0.25 + 0.1 * (k % 3))) % 1;
    const lim = si === P.i ? head : 1; if (ph > lim) continue;
    put(segAt(si, ph), 0.03, 0.55);
  }
  for (; j < NP; j++) { al[j] = 0; sz[j] = 0; }
  g.attributes.position.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
}

/* ---------- spinal cord level diagrams (SVG) ---------- */
const CORD_LV = {
  C7: { rx: 80, ry: 52, g: 0.82, vh: 1.3, dh: 0.8, lh: 0, cl: 0, cun: 1, d: 'Cervical enlargement: wide, oval cord with lots of white matter (all ascending and descending tracts are present at this level) and broad ventral horns whose lateral motor pools supply the arm and hand. Both the gracile and cuneate fasciculi are present.' },
  T8: { rx: 58, ry: 46, g: 0.72, vh: 0.55, dh: 0.55, lh: 1, cl: 1, cun: 0, d: "Thoracic: small, round cord with slender horns and a pointed lateral horn (intermediolateral column, sympathetic preganglionic neurons, T1–L2). Clarke's nucleus bulges at the medial base of the dorsal horn. Only the fasciculus gracilis is present below T6." },
  L4: { rx: 60, ry: 52, g: 0.95, vh: 1.25, dh: 1.0, lh: 0, cl: 0, cun: 0, d: 'Lumbar enlargement: round cord with large ventral and dorsal horns for the leg and relatively less white matter (descending tracts have ended at higher levels). No lateral horn and no Clarke\'s nucleus below L3.' },
  S2: { rx: 46, ry: 42, g: 1.08, vh: 1.0, dh: 1.3, lh: 2, cl: 0, cun: 0, d: 'Sacral: small cord where grey matter dominates, with thick dorsal horns and very little white matter. The sacral parasympathetic nucleus (S2–S4, bladder, bowel and erection) lies where the lateral horn would be.' }
};
function cordSVG(k) {
  const L0 = CORD_LV[k], L = Object.assign({}, L0, { rx: L0.rx * 1.3, ry: L0.ry * 1.3 }), gx = L.rx * L.g * 0.9, gy = L.ry * L.g * 0.9;
  const P = (pts, sx = 1, mir = 1) => pts.map(([u, v]) => `${(u * sx * gx * mir).toFixed(1)},${(v * gy).toFixed(1)}`).join(' ');
  const vh = [[0.08, 0.22], [0.15, 0.58], [0.34, 0.68], [0.5, 0.5], [0.46, 0.22]], dh = [[0.06, -0.2], [0.22, -0.2], [0.3, -0.56], [0.38, -0.86], [0.28, -0.92], [0.16, -0.62]];
  const im = [[0.46, 0.22], L.lh === 1 ? [0.64, 0.1] : [0.44, 0.08], [0.27, -0.08], [0.22, -0.2]];
  const inter = [...im, ...im.slice().reverse().map(([u, v]) => [-u, v])];
  const poly = (id, pts, sx, mir, cls = 'gm') => `<polygon class="${cls}" data-id="${id}" points="${P(pts, sx, mir)}"/>`;
  let g = '';
  [1, -1].forEach(m => { g += poly('ventral_horn', vh, L.vh, m) + poly('dorsal_horn', dh, L.dh, m); });
  g += `<polygon class="gm" data-id="${L.lh === 1 ? 'cord_grey' : 'cord_grey'}" points="${inter.map(([u, v]) => `${(u * gx * (u > 0.3 && L.lh === 1 ? 1 : 1)).toFixed(1)},${(v * gy).toFixed(1)}`).join(' ')}"/>`;
  g += `<circle class="cc" cx="0" cy="${(0.02 * gy).toFixed(1)}" r="2"/>`;
  const W = (u, v, ru, rv, id, cls) => `<ellipse class="tr ${cls}" data-id="${id}" cx="${(u * L.rx).toFixed(1)}" cy="${(v * L.ry).toFixed(1)}" rx="${(ru * L.rx).toFixed(1)}" ry="${(rv * L.ry).toFixed(1)}"/>`;
  const lab = [];   // [x, y, text, id, side]
  const T = (u, v, text, id, side = 1) => lab.push([u * L.rx * side, v * L.ry, text, id, side]);
  let t = '';
  t += W(0.07, -0.6, 0.06, 0.3, 'dcn', 't1') + W(-0.07, -0.6, 0.06, 0.3, 'dcn', 't1'); T(0.07, -0.72, 'Fasciculus gracilis', 'dcn');
  if (L.cun) { t += W(0.2, -0.58, 0.07, 0.26, 'dcn', 't1b') + W(-0.2, -0.58, 0.07, 0.26, 'dcn', 't1b'); T(0.22, -0.5, 'Fasciculus cuneatus', 'dcn'); }
  if (k !== 'S2') { t += W(0.6, -0.2, 0.15 * (k === 'L4' ? 0.7 : 1), 0.17 * (k === 'L4' ? 0.7 : 1), 'cst', 't2'); T(0.62, -0.22, 'Lateral corticospinal', 'cst'); }
  if (k === 'C7' || k === 'T8') { t += W(0.86, -0.25, 0.06, 0.2, 'spinocereb', 't3') + W(0.87, 0.2, 0.06, 0.18, 'spinocereb', 't3'); T(0.88, -0.02, 'Spinocerebellar', 'spinocereb'); }
  t += W(0.68, 0.42, 0.12, 0.14, 'stt', 't4'); T(0.68, 0.44, 'Spinothalamic', 'stt');
  if (k === 'C7') { t += W(0.56, 0.06, 0.07, 0.07, 'rubrospinal', 't5'); T(0.56, 0.08, 'Rubrospinal', 'rubrospinal'); t += W(0.1, 0.84, 0.06, 0.11, 'cst', 't2'); T(0.1, 0.9, 'Anterior corticospinal', 'cst'); }
  if (k !== 'S2') { t += W(0.36, 0.84, 0.1, 0.08, 'vestibulospinal', 't6'); T(0.38, 0.92, 'Vestibulospinal', 'vestibulospinal'); }
  T(-0.3, -0.7, 'Dorsal horn', 'dorsal_horn', 1); T(-0.36, 0.5, 'Ventral horn', 'ventral_horn', 1);
  if (L.lh === 1) { T(-0.6, 0.08, 'Lateral horn (IML)', 'lat_horn', 1); }
  if (L.lh === 2) { t += `<circle class="tr t7" data-id="lat_horn" cx="${(-0.42 * gx).toFixed(1)}" cy="${(0.08 * gy).toFixed(1)}" r="4"/>`; T(-0.42 * gx / L.rx, 0.08, 'Sacral parasympathetic n.', 'lat_horn', 1); }
  if (L.cl) { t += `<circle class="tr t8" data-id="clarke" cx="${(-0.12 * gx).toFixed(1)}" cy="${(-0.17 * gy).toFixed(1)}" r="4"/>`; T(-0.12 * gx / L.rx, -0.17, "Clarke's nucleus", 'clarke', 1); }
  // labels: right side for tracts, left for grey matter; leader lines to the margin
  const R0 = L.rx + 14, side = { r: [], l: [] };
  lab.forEach(l => (l[0] >= 0 ? side.r : side.l).push(l));
  let txt = '';
  ['r', 'l'].forEach(sd => {
    const arr = side[sd].sort((a, b) => a[1] - b[1]); let lastY = -999;
    arr.forEach(([x, y, text, id]) => {
      const ty = Math.max(y, lastY + 12); lastY = ty; const tx = sd === 'r' ? R0 : -R0;
      txt += `<g class="lb" data-id="${id}"><polyline points="${x.toFixed(1)},${y.toFixed(1)} ${(tx * 0.93).toFixed(1)},${ty.toFixed(1)} ${tx},${ty.toFixed(1)}"/><text x="${tx + (sd === 'r' ? 2 : -2)}" y="${(ty + 3).toFixed(1)}" text-anchor="${sd === 'r' ? 'start' : 'end'}">${esc(text)}</text></g>`;
    });
  });
  return `<svg viewBox="${-(R0 + 128)} -92 ${2 * (R0 + 128)} 184" role="img" aria-label="Spinal cord cross-section at ${k}"><ellipse class="wm" cx="0" cy="0" rx="${L.rx}" ry="${L.ry}"/><path class="fis" d="M0 ${L.ry - 1} v-${(L.ry * 0.16).toFixed(1)}"/>${g}${t}${txt}<text class="ax" x="0" y="${-L.ry - 6}" text-anchor="middle">Dorsal</text><text class="ax" x="0" y="${L.ry + 13}" text-anchor="middle">Ventral</text></svg>`;
}

/* ---------- cross-section viewer ---------- */
const SECTIONS = [
 { id: 'mb-sc', t: 0.07, box: [0.2, 0.22, 0.2], name: 'Rostral midbrain', sub: 'Level of the superior colliculus', d: 'Look for the oculomotor nucleus and Edinger–Westphal nucleus ventral to the aqueduct, the red nucleus with CN III fibres passing through it, the substantia nigra and the crus cerebri. Lesions: Weber syndrome (crus + CN III: contralateral hemiparesis, ipsilateral third nerve palsy), Benedikt syndrome (red nucleus + CN III: contralateral tremor), Parinaud syndrome (dorsal midbrain: upgaze palsy, light–near dissociation).' },
 { id: 'mb-ic', t: 0.17, box: [0.22, 0.24, 0.2], name: 'Caudal midbrain', sub: 'Level of the inferior colliculus', d: 'The inferior colliculus caps the tectum; the trochlear nucleus sits in the dorsal edge of the MLF, and the superior cerebellar peduncles cross in the centre of the tegmentum. The lateral lemniscus reaches the inferior colliculus; the medial lemniscus and spinothalamic tract run laterally.' },
 { id: 'po-mid', t: 0.33, box: [0.42, 0.42, 0.25], name: 'Mid pons', sub: 'Level of the trigeminal nerve', d: 'The basilar pons holds scattered corticospinal fascicles among pontine nuclei, feeding the huge middle cerebellar peduncles. In the tegmentum: the principal sensory and motor nuclei of V side by side, the mesencephalic nucleus, the locus coeruleus, and the medial lemniscus lying horizontally. Lesion: ipsilateral facial numbness and jaw weakness.' },
 { id: 'po-lo', t: 0.44, box: [0.42, 0.45, 0.25], name: 'Caudal pons', sub: 'Level of the facial colliculus', d: 'The facial nerve loops around the abducens nucleus (internal genu), raising the facial colliculus in the floor of the fourth ventricle. Nearby: the PPRF, MLF, vestibular nuclei and superior olive with the trapezoid body. Lesions: Foville syndrome (ipsilateral gaze palsy + facial palsy + contralateral hemiparesis), Millard–Gubler syndrome (CN VI + VII + contralateral hemiparesis), INO from the MLF.' },
 { id: 'md-open', t: 0.58, box: [0.34, 0.42, 0.22], name: 'Rostral (open) medulla', sub: 'Level of the inferior olive', d: 'The floor of the fourth ventricle holds, from medial to lateral: hypoglossal nucleus, dorsal motor nucleus of X, solitary nucleus and vestibular nuclei. The olive bulges laterally, the pyramids lie ventrally with the medial lemniscus behind them, and the nucleus ambiguus, spinal trigeminal nucleus and spinothalamic tract occupy the lateral medulla. Lesions: medial medullary (pyramid, ML, XII) and lateral medullary / Wallenberg (sp5, STT, ambiguus, vestibular, ICP, descending sympathetics).' },
 { id: 'md-cl', t: 0.69, box: [0.26, 0.3, 0.2], name: 'Caudal (closed) medulla', sub: 'Level of the sensory decussation', d: 'The central canal is still closed. Dorsally sit the gracile and cuneate nuclei; their internal arcuate fibres sweep ventrally and cross as the sensory decussation to form the medial lemniscus. The spinal trigeminal nucleus lies dorsolaterally and the pyramids ventrally, about to decussate.' },
 { id: 'cord-c', t: 0.9, box: [0.2, 0.2, 0.18], name: 'Cervical spinal cord', sub: 'Upper cervical segment', d: 'Grey matter forms the butterfly: dorsal horns (sensory) and ventral horns (motor) joined by the intermediate grey around the central canal. White matter: dorsal columns (gracilis medial, cuneatus lateral), lateral funiculus (lateral corticospinal, rubrospinal, spinocerebellar at the edge, spinothalamic anterolaterally) and anterior funiculus (anterior corticospinal, vestibulospinal). Brown-Séquard hemisection: ipsilateral weakness and loss of touch/proprioception, contralateral loss of pain and temperature. Use the cord-level diagrams below to compare segments.' },
 { id: 'cord-C7', svg: 'C7', name: 'Spinal cord · C7', sub: 'Cervical enlargement' },
 { id: 'cord-T8', svg: 'T8', name: 'Spinal cord · T8', sub: 'Thoracic level' },
 { id: 'cord-L4', svg: 'L4', name: 'Spinal cord · L4', sub: 'Lumbar enlargement' },
 { id: 'cord-S2', svg: 'S2', name: 'Spinal cord · S2', sub: 'Sacral level' }
];
const SEC = { cur: null, pts: [], els: [] };
const SEC_SKIP = new Set(['midbrain', 'pons', 'medulla', 'cord', 'cb_hemi', 'cb_ant', 'cb_post']);
function clipAll(planes) { SLICE.planes = planes || []; [...MATS, ...LMATS].forEach(m => { const had = (m.clippingPlanes || []).length; m.clippingPlanes = planes; if (had !== (planes ? planes.length : 0)) m.needsUpdate = true; }); }
function setSection(id) {
  const sec = SECTIONS.find(x => x.id === id);
  if (!sec) { exitSection(); return; }
  if (SEC.cur) exitSection();
  stopPathway(); if (S.sel) clearSel();
  $('sdiag').innerHTML = ''; $('sdiag').hidden = true;
  if (sec.svg) {
    SEC.cur = sec;
    $('sname').textContent = sec.name; $('ssub').textContent = sec.sub; $('sdesc').textContent = CORD_LV[sec.svg].d;
    $('sdiag').innerHTML = cordSVG(sec.svg); $('sdiag').hidden = false; svgExplodeInit(); applyExplode(true);
    const ids = [...new Set([...$('sdiag').querySelectorAll('[data-id]')].map(e => e.dataset.id))];
    $('schips').innerHTML = ids.map(k => `<button data-id="${k}">${esc(chipName(k))}</button>`).join('');
    document.querySelectorAll('[data-sec]').forEach(b => press(b, b.dataset.sec === id));
    $('sec').classList.remove('off'); closeDrawer(); setRot(false);
    const c = new THREE.Vector3(...bsP(0.88, 0, 0)); flyTo(c.clone().add(new THREE.Vector3(1.3, 0.35, 1.5)), c, 1.4);
    setHash('section-' + id); return;
  }
  $('slc').value = ''; for (const k in EXPL) G[k].position.set(0, 0, 0); scene.updateMatrixWorld(true);
  SEC.cur = sec;
  const C = SPINE.getPointAt(sec.t), T = SPINE.getTangentAt(sec.t), A = new THREE.Vector3(0, 0, 1).addScaledVector(T, -T.z).normalize();
  SLICE.plane.setFromNormalAndCoplanarPoint(T, C);
  const [bx, bp, ba] = sec.box, X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const PL = (n, p) => new THREE.Plane().setFromNormalAndCoplanarPoint(n, p);
  S.slice = 'sec'; SLICE.mesh.visible = false;
  clipAll([SLICE.plane, PL(T.clone().negate(), C.clone().addScaledVector(T, 0.32)), PL(X.clone().negate(), new THREE.Vector3(bx, 0, 0)), PL(X, new THREE.Vector3(-bx, 0, 0)),
    PL(Z.clone().negate(), new THREE.Vector3(0, 0, C.z + ba)), PL(Z, new THREE.Vector3(0, 0, C.z - bp))]);
  setHemi('L', false); setHemi('R', false); S.secHid = true;
  setRot(false);
  // structures cut by the plane
  const acc = {};
  PICK.forEach(o => {
    if (!o.visible || !o.parent.visible || !o.geometry.attributes.rid) return;
    const P = o.geometry.attributes.position, rid = o.geometry.attributes.rid.array, OA = o.__ex ? o.__ex.orig : P.array;
    for (let i = 0; i < P.count; i++) {
      v3.set(OA[i * 3], OA[i * 3 + 1], OA[i * 3 + 2]);
      if (Math.abs(SLICE.plane.distanceToPoint(v3)) > 0.012 || SLICE.planes.some(pl => pl.distanceToPoint(v3) < -0.002)) continue;
      const id = IDS[rid[i]]; if (!id || SEC_SKIP.has(id)) continue;
      const sd = v3.x > 0.012 ? 'R' : v3.x < -0.012 ? 'L' : 'M', e = acc[id] || (acc[id] = {});
      const a = e[sd] || (e[sd] = [0, 0, 0, 0]); a[0] += v3.x; a[1] += v3.y; a[2] += v3.z; a[3]++;
    }
  });
  // one label per structure: midline ones in place, paired ones alternately on the right and left copy
  let nR = 0, nL = 0;
  SEC.pts = Object.entries(acc).map(([id, e]) => {
    const n = k => (e[k] ? e[k][3] : 0);
    let k = n('M') >= Math.max(n('R'), n('L')) ? 'M' : (n('R') && n('L') ? (nR <= nL ? 'R' : 'L') : (n('R') ? 'R' : 'L'));
    if (n(k) < 2) return null;
    if (k === 'R') nR++; if (k === 'L') nL++;
    const a = e[k]; const p0 = new THREE.Vector3(a[0] / a[3], a[1] / a[3], a[2] / a[3]); return { id, p: p0.clone(), base: p0, key: exKey(id, k === 'R' ? 1 : k === 'L' ? -1 : 0) };
  }).filter(Boolean).sort((a, b) => a.p.z - b.p.z);
  $('sxl').innerHTML = SEC.pts.map(o => `<button type="button" class="sx" data-id="${o.id}"><u></u><i></i><span>${esc(R[o.id].s || R[o.id].n)}</span></button>`).join('');
  SEC.els = [...$('sxl').children];
  $('sname').textContent = sec.name; $('ssub').textContent = sec.sub; $('sdesc').textContent = sec.d;
  $('schips').innerHTML = SEC.pts.map(o => `<button data-id="${o.id}">${esc(chipName(o.id))}</button>`).join('');
  document.querySelectorAll('[data-sec]').forEach(b => press(b, b.dataset.sec === id));
  $('sec').classList.remove('off'); closeDrawer();
  exSecOffsets(C, T, acc); SEC.pb = { bx, bp, ba, C: C.clone() }; applyExplode(true);
  const dist = (innerWidth < innerHeight ? 1.3 : 0.8) * (sec.box[0] / 0.35); SEC.dist0 = dist; controls.minDistance = 0.18;
  flyTo(C.clone().addScaledVector(T, -dist * 0.93).addScaledVector(A, dist * 0.36), C.clone().addScaledVector(A, -0.04), 1.4);
  setHash('section-' + id);
}
function exitSection() {
  if (!SEC.cur) return;
  controls.minDistance = 1.1;
  const wasSvg = !!SEC.cur.svg; SEC.cur = null; $('sdiag').innerHTML = ''; SEC.pts = []; SEC.els = []; $('sxl').innerHTML = ''; $('sec').classList.add('off');
  document.querySelectorAll('[data-sec]').forEach(b => press(b, false));
  if (!wasSvg) { S.slice = ''; clipAll(null); setSlice(); }
  if (S.secHid) { setHemi('L', true); setHemi('R', true); S.secHid = false; }
  applyExplode(true);
  if (!S.sel) setHash('');
}
function updateSectionLabels() {
  if (!SEC.cur || !SEC.els.length) return;
  const W = innerWidth, H = innerHeight, hidden = !$('info').classList.contains('off') && innerWidth <= 900, mob = innerWidth <= 900;
  const c = v3.copy(SPINE.getPointAt(SEC.cur.t)).project(camera), cx = (c.x * 0.5 + 0.5) * W;
  const items = SEC.pts.map((o, k) => { v3.copy(o.p).project(camera); const x = (v3.x * 0.5 + 0.5) * W, y = (-v3.y * 0.5 + 0.5) * H; return { k, x, y, ly: y, left: x < cx, z: v3.z, show: true, w: 0 }; });
  const GAP = mob ? 12 : 15, top = mob ? 64 : -1e9, bot = mob ? H * 0.58 : H - 90;
  const xs = items.filter(i => i.z <= 1).map(i => i.x), xmin = Math.min(...xs), xmax = Math.max(...xs);
  if (mob) {   // phones: short labels, only what fits (larger / more central structures first), the rest stay as chips
    const cap = Math.max(3, Math.floor((bot - top) / GAP));
    [true, false].forEach(side => {
      const g = items.filter(i => i.left === side && i.z <= 1);
      g.forEach(i => { i.pri = structRad(SEC.pts[i.k].id) - Math.abs(i.x - W / 2) * 0.0004 - Math.abs(i.y - (top + bot) / 2) * 0.0003; i.show = false; });
      g.filter(i => i.y > top - 20 && i.y < bot + 20).sort((a, b) => b.pri - a.pri).slice(0, Math.min(cap, 8)).forEach(i => { i.show = true; });
    });
    items.forEach(i => { i.w = Math.min(18, (R[SEC.pts[i.k].id].s || R[SEC.pts[i.k].id].n).length) * 5.9 + 10; });
  }
  [true, false].forEach(side => {
    const g = items.filter(i => i.left === side && i.show).sort((a, b) => a.y - b.y);
    if (mob) g.forEach(i => { i.ly = Math.min(Math.max(i.y, top), bot); });
    for (let i = 1; i < g.length; i++) if (g[i].ly < g[i - 1].ly + GAP) g[i].ly = g[i - 1].ly + GAP;
    const over = g.length ? g[g.length - 1].ly - (mob ? bot : H - 90) : 0;
    if (over > 0) g.forEach(i => i.ly -= over);
    for (let i = g.length - 2; i >= 0; i--) if (g[i].ly > g[i + 1].ly - GAP) g[i].ly = g[i + 1].ly - GAP;
  });
  items.forEach(it => {
    const el = SEC.els[it.k], left = it.left, x = it.x, ly = it.ly, vis = !hidden && it.z <= 1;
    el.classList.toggle('lft', left);
    el.classList.toggle('nl', mob && !it.show);
    el.style.opacity = vis ? 1 : 0; el.style.pointerEvents = vis ? '' : 'none';
    if (mob) {
      if (!it.show) { el.querySelector('i').style.transform = ''; el.style.transform = `translate(${x.toFixed(1)}px,${it.y.toFixed(1)}px) translate(0,-50%)`; return; }
      // anchor the label outward of the dot (clamped on screen) and draw a leader line from the label edge to the dot
      const ax = left ? Math.max(Math.min(x - 20, xmin - 16), it.w + 4) : Math.min(Math.max(x + 20, xmax + 16), W - it.w - 4), dx = x - ax, dy = it.y - ly;
      el.style.transform = `translate(${ax.toFixed(1)}px,${ly.toFixed(1)}px) translate(${left ? '-100%' : '0'},-50%)`;
      const i = el.querySelector('i'), u = el.querySelector('u'), L = Math.hypot(dx, dy);
      i.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
      u.style.width = L.toFixed(1) + 'px'; u.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
      return;
    }
    el.style.transform = `translate(${x.toFixed(1)}px,${ly.toFixed(1)}px) translate(${left ? 'calc(-100% + 4px)' : '-4px'},-50%)`;
    el.querySelector('i').style.transform = `translateY(${(it.y - ly).toFixed(1)}px)`;
  });
}
function buildSectionList() {
  const bt = x => `<button type="button" class="b secb" data-sec="${x.id}" aria-pressed="false"><b>${esc(x.name)}</b><small>${esc(x.sub)}</small></button>`;
  $('seclist').innerHTML = SECTIONS.filter(x => !x.svg).map(bt).join('');
  $('cordlist').innerHTML = SECTIONS.filter(x => x.svg).map(x => `<button type="button" class="b" data-sec="${x.id}" aria-pressed="false">${x.svg}</button>`).join('');
  $('cordlist').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) { SEC.cur && SEC.cur.id === b.dataset.sec ? exitSection() : setSection(b.dataset.sec); } });
  $('seclist').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) { SEC.cur && SEC.cur.id === b.dataset.sec ? exitSection() : setSection(b.dataset.sec); } });
}
$('sxl').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) select(b.dataset.id, true); });
$('sdiag').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) select(b.dataset.id, true); });
$('sdiag').addEventListener('mouseover', e => { const b = e.target.closest('[data-id]'); hlSet(2, b && CENT[b.dataset.id] ? [[b.dataset.id, 220]] : []); });
$('schips').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) select(b.dataset.id, true); });
$('sx').addEventListener('click', exitSection);

/* ---------- welcome / help ---------- */
function showWelcome(on) { $('welcome').hidden = !on; if (on) $('wgo').focus(); }
$('wgo').addEventListener('click', () => { showWelcome(false); try { localStorage.setItem('holoatlas-welcome', '1'); } catch (e) {} });
$('wpath').addEventListener('click', () => { showWelcome(false); try { localStorage.setItem('holoatlas-welcome', '1'); } catch (e) {} setTab('pw'); startPathway('motor'); });
$('help').addEventListener('click', () => showWelcome(true));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('welcome').hidden) { showWelcome(false); return; }
  if (e.target.matches && e.target.matches('input,textarea,select')) return;
  if (e.target.matches && e.target.matches('button') && (e.key === ' ' || e.key === 'Enter')) return;
  if (e.key === 'Escape') { if (S.sel) clearSel(); else if (SEC.cur) exitSection(); else stopPathway(); }
  else if (e.key === 'r' || e.key === 'R') setRot(!S.rot);
  else if (e.key === 'd' || e.key === 'D') setDeep(!S.deep);
  else if (e.key === '?') showWelcome(true);
  else if (e.key >= '1' && e.key <= '9') setMode(+e.key - 1);
  else if (e.key === '0') setMode(9);
  else if (e.key === 'f' || e.key === 'F') setFocus(!S.focus);
  else if (e.key === 'x' || e.key === 'X') setCut(!S.cut);
  else if (P.pw && e.key === ' ') { e.preventDefault(); $('pplay').click(); }
  else if (P.pw && e.key === 'ArrowRight') $('pnext').click();
  else if (P.pw && e.key === 'ArrowLeft') $('pprev').click();
});

/* ---------- floating labels ---------- */
const LBL = ['precentral', 'postcentral', 'sfg', 'mfg', 'ifg_tri', 'stg', 'mtg', 'itg', 'smg', 'angular', 'spl', 'latocc', 'temporal_pole', 'cb_hemi', 'pons', 'medulla', 'cuneus', 'precuneus', 'cingulate', 'orbital', 'fusiform', 'thalamus', 'caudate', 'putamen', 'hippocampus', 'latvent', 'cc_body'];
const LBLEL = {};
function buildLabels() {
  const box = $('labels');
  LBL.forEach(k => { if (!CENT[k]) return; const d = document.createElement('div'); d.className = 'lb'; d.textContent = R[k].s || R[k].n; box.appendChild(d); LBLEL[k] = d; });
}
const DEEPSET = new Set(['thalamus', 'caudate', 'putamen', 'hippocampus', 'latvent', 'cc_body']);
const v3 = new THREE.Vector3();
function updateLabels() {
  const W = innerWidth, H = innerHeight, placed = [];
  for (const k in LBLEL) {
    const el = LBLEL[k];
    let show = S.labels && !S.sel && !P.pw;
    const deep = DEEPSET.has(k);
    if (show) show = deep ? S.deep : !S.deep || ['cb_hemi', 'pons', 'medulla'].includes(k);
    const c = CENT[k];
    if (show && c) {
      if (!G[c.grp].visible) show = false;
      const p = centWorld(k), n = centNormal(k);
      if (n && !deep) { const toCam = v3.copy(camera.position).sub(p).normalize(); if (toCam.dot(n) < 0.25) show = false; p.addScaledVector(n, 0.06); }
      if (clipped(p)) show = false;
      if (show) {
        p.project(camera);
        if (p.z > 1) show = false;
        const sx = (p.x * 0.5 + 0.5) * W, sy = (-p.y * 0.5 + 0.5) * H, w = el._w || (el._w = el.offsetWidth || 70);
        if (placed.some(b => Math.abs(b.x - sx) < (b.w + w) / 2 + 6 && Math.abs(b.y - sy) < 15)) show = false;
        else { placed.push({ x: sx, y: sy, w }); el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-50%)`; }
      }
    }
    el.style.opacity = show ? 1 : 0;
  }
}

/* ---------- pathway step markers ---------- */
function updateMarkers() {
  if (!P.pw || !P.mk.length) return;
  const W = innerWidth, H = innerHeight;
  P.mk.forEach((el, k) => {
    const p = P.anchors[k]; if (!p) return;
    v3.copy(p).project(camera);
    const show = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05 && (k <= P.i + 1 || k === P.mk.length - 1);
    el.style.opacity = show ? (k === P.i ? 1 : 0.8) : 0;
    el.style.pointerEvents = show ? 'auto' : 'none';
    const x = (v3.x * 0.5 + 0.5) * W, r = k === P.i ? 12 : 10, lft = k === P.i && (x > W - (W > 900 ? 640 : 220) || (W > 900 && x + el.offsetWidth + 30 > W - 400));
    el.classList.toggle('lft', lft);
    el.style.transform = `translate(${x.toFixed(1)}px,${((-v3.y * 0.5 + 0.5) * H).toFixed(1)}px) translate(${lft ? `calc(-100% + ${r}px)` : -r + 'px'},-50%)`;
  });
}

/* ---------- leader line ---------- */
function updateLeader() {
  const g = $('lg');
  let p = null, panel = null;
  if (S.sel && CENT[S.sel] && !$('info').classList.contains('off')) { p = centWorld(S.sel); panel = $('info'); }
  else if (P.pw && !$('pw').classList.contains('off')) { p = P.anchors[P.i].clone(); panel = $('pw'); }
  if (!p) { g.style.display = 'none'; return; }
  p.project(camera);
  if (p.z > 1) { g.style.display = 'none'; return; }
  const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight;   // projection already includes the view offset
  const ib = panel.getBoundingClientRect();
  if (innerWidth > 900) { const ey = ib.top + 40; $('ll').setAttribute('points', `${x},${y} ${ib.left - 40},${ey} ${ib.left},${ey}`); }
  else { const ex = Math.min(Math.max(x, ib.left + 30), ib.right - 30); $('ll').setAttribute('points', `${x},${y} ${ex},${ib.top - 20} ${ex},${ib.top}`); }
  const col = panel === $('pw') ? '#' + U.uPathCol.value.getHexString() : '#ff7a2e';
  g.style.display = '';
  ['ll', 'lc'].forEach(i => $(i).setAttribute('stroke', col)); $('lc2').setAttribute('fill', col);
  $('lc').setAttribute('cx', x); $('lc').setAttribute('cy', y); $('lc2').setAttribute('cx', x); $('lc2').setAttribute('cy', y);
  $('lc').setAttribute('r', 6 + 2 * Math.sin(performance.now() / 200));
}

/* ---------- gizmo & trace ---------- */
const GZ = [['A', [0, 0, 1], '#39e1ff'], ['P', [0, 0, -1], '#2a7d96'], ['S', [0, 1, 0], '#7cffc9'], ['I', [0, -1, 0], '#3a8f76'], ['R', [1, 0, 0], '#ffb04a'], ['L', [-1, 0, 0], '#8a6a3a']];
function updateGizmo() {
  const q = camera.quaternion.clone().invert();
  const items = GZ.map(([t, d, c]) => { const v = new THREE.Vector3(...d).applyQuaternion(q); return { t, c, x: v.x * 32, y: -v.y * 32, z: v.z }; }).sort((a, b) => a.z - b.z);
  $('gz').innerHTML = items.map(o => `<line x1="0" y1="0" x2="${o.x.toFixed(1)}" y2="${o.y.toFixed(1)}" stroke="${o.c}" stroke-width="1.5" opacity="${o.z > -0.1 ? 1 : 0.45}"/><circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="8" fill="#02121b" stroke="${o.c}"/><text x="${o.x.toFixed(1)}" y="${(o.y + 4).toFixed(1)}" text-anchor="middle" style="fill:${o.c}">${o.t}</text>`).join('');
}
const tr = $('trace'), tx = tr.getContext('2d'), TR = new Array(110).fill(0);
function updateTrace(t) {
  TR.shift();
  const spike = Math.random() < (S.act ? 0.06 : 0.01) ? (Math.random() * 0.8 + 0.4) : 0;
  TR.push(Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.06 + (Math.random() - 0.5) * 0.12 + spike);
  tx.clearRect(0, 0, 440, 60); tx.strokeStyle = 'rgba(57,225,255,.25)'; tx.beginPath(); tx.moveTo(0, 30); tx.lineTo(440, 30); tx.stroke();
  tx.strokeStyle = '#39e1ff'; tx.lineWidth = 2; tx.beginPath();
  TR.forEach((v, i) => { const x = i * 4, y = 30 - v * 26; i ? tx.lineTo(x, y) : tx.moveTo(x, y); }); tx.stroke();
}

/* =================================================================
   PER-STRUCTURE EXPLODE · COLOUR MODES · FOCUS / CUT-AWAY / PEEL
   ================================================================= */
const EX = { meshes: [], klist: [], byId: {}, byIS: {}, dirty: false, last: '', maxOff: 0, maxF1: 0, maxSec: 0 };
const SEC_K = 0.8;
const GROUPK = ['hemiR', 'hemiL', 'deepR', 'deepL', 'mid', 'cereb', 'stem'];
const RIDLAYER = {}, PEELRANK = {}, RIDCORTEX = {}, DEPTH = {};
const SPL = []; for (let i = 0; i <= 80; i++) SPL.push({ t: i / 80, p: SPINE.getPointAt(i / 80), tn: SPINE.getTangentAt(i / 80) });
const vlen = a => Math.hypot(a[0], a[1], a[2]);
function radial(d, base, gain, cap, id) {
  let l = vlen(d), u;
  if (l < 1e-3) { const a = (hash(id || 'x') % 360) * PI / 180; u = [Math.cos(a) * 0.7, 0.3, Math.sin(a) * 0.7]; l = 0; } else u = [d[0] / l, d[1] / l, d[2] / l];
  const m = base + gain * Math.min(l, cap); return [u[0] * m, u[1] * m, u[2] * m];
}
const meanC = list => { const o = [0, 0, 0]; list.forEach(k => { o[0] += k.cen[0]; o[1] += k.cen[1]; o[2] += k.cen[2]; }); const n = Math.max(1, list.length); return [o[0] / n, o[1] / n, o[2] / n]; };
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function terOf(side, x, y, z, nx, ny) {
  const ax = Math.abs(x), med = nx * side < -0.55;
  if (z < -0.75) return 2;
  if (med) return z > -0.3 ? 0 : 2;
  if (y > 0.55 && ax < 0.3) return 0;
  if (ny < -0.5) { if (z > 0.35) return ax < 0.5 ? 0 : 1; if (z < 0.2 && ax < 0.8) return 2; return 1; }
  return 1;
}
function buildExplode() {
  const keys = new Map(), meshes = [];
  GROUPK.forEach(gk => G[gk].children.forEach(m => { const g = m.geometry; if (g && g.attributes && g.attributes.rid && g.attributes.position && (m.isMesh || m.isLineSegments || m.isLine)) meshes.push(m); }));
  // cortical territory per vertex (blood supply mode)
  CORTEX.forEach(m => { const gk = m.parent.userData.k; if (gk !== 'hemiR' && gk !== 'hemiL') return; const side = gk === 'hemiR' ? 1 : -1, g = m.geometry, P = g.attributes.position, N = g.attributes.normal, t = g.attributes.ter.array; for (let i = 0; i < P.count; i++) t[i] = terOf(side, P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i)); });
  meshes.forEach(m => {
    const geo = m.geometry, P = geo.attributes.position, rid = geo.attributes.rid.array, n = P.count, gk = m.parent.userData.k, layer = m.userData.layer;
    const isLine = !!(m.isLine || m.isLineSegments), isCortexMesh = CORTEX.includes(m) && (gk === 'hemiR' || gk === 'hemiL');
    const ex = m.__ex = { orig: P.array.slice(), vk: new Uint16Array(n).fill(65535), vf1: null, vf2: null, r0: 0, line: isLine, zero: true };
    const loc = new Map(), A = P.array;
    for (let i = 0; i < n; i++) { const r = rid[i]; if (r < 0) continue; let e = loc.get(r); if (!e) loc.set(r, e = [0, 0, 0, 0]); e[0] += A[i * 3]; e[1] += A[i * 3 + 1]; e[2] += A[i * 3 + 2]; e[3]++; }
    const kmap = new Map();
    loc.forEach((e, r) => {
      const id = IDS[r]; if (!id) return;
      const cx = e[0] / e[3], side = gk === 'hemiR' || gk === 'deepR' ? 1 : gk === 'hemiL' || gk === 'deepL' ? -1 : (Math.abs(cx) < 0.05 ? 0 : Math.sign(cx));
      const ks = r + '|' + side + '|' + gk;
      let K = keys.get(ks);
      if (!K) { K = { id, rid: r, side, gk, sum: [0, 0, 0], c: 0, cen: null, off: [0, 0, 0], g1: [0, 0, 0], sec: [0, 0, 0], cur: [0, 0, 0], i: EX.klist.length, line: isLine, cortex: isCortexMesh, patch: !isCortexMesh && !isLine && (layer === 'func' || layer === 'cortex') && (gk === 'hemiR' || gk === 'hemiL') }; keys.set(ks, K); EX.klist.push(K); }
      K.sum[0] += e[0]; K.sum[1] += e[1]; K.sum[2] += e[2]; K.c += e[3];
      kmap.set(r, K);
      if (!RIDLAYER[id]) RIDLAYER[id] = layer;
      if (isCortexMesh) RIDCORTEX[id] = true;
      const pk = id + '|' + side; if (!EX.byIS[pk]) EX.byIS[pk] = K;
      const cw = CENT[id]; if (!EX.byId[id] || (cw && cw.grp === gk && EX.byId[id].gk !== gk)) EX.byId[id] = K;
    });
    for (let i = 0; i < n; i++) { const K = kmap.get(rid[i]); if (K) ex.vk[i] = K.i; }
    geo.computeBoundingSphere(); ex.r0 = geo.boundingSphere.radius; geo.boundingBox = null;
    EX.meshes.push(m);
  });
  EX.klist.forEach(K => { K.cen = [K.sum[0] / K.c, K.sum[1] / K.c, K.sum[2] / K.c]; });
  // peel ranks
  Object.keys(RIDLAYER).forEach(id => {
    const lay = RIDLAYER[id], c = (R[id] || {}).c;
    PEELRANK[id] = (lay === 'cortex' || lay === 'func' || lay === 'mening') ? 1 : (c === 'wm' || lay === 'tract') ? 2 : ((lay === 'deep' && (c === 'bg' || c === 'li') && !['stn', 'sn', 'nbm'].includes(id)) || id === 'thalamus') ? 3 : 0;
  });
  // reference centres
  const cortexK = { hemiR: EX.klist.filter(k => k.gk === 'hemiR' && k.cortex), hemiL: EX.klist.filter(k => k.gk === 'hemiL' && k.cortex) };
  const hemiC = {}; ['hemiR', 'hemiL'].forEach(g => { hemiC[g] = cortexK[g].length ? meanC(cortexK[g]) : meanC(EX.klist.filter(k => k.gk === g)); });
  const deepK = EX.klist.filter(k => (k.gk === 'deepR' || k.gk === 'deepL' || k.gk === 'mid') && !k.line);
  const cls = {}; deepK.forEach(k => { const c = (R[k.id] || {}).c || 'x'; (cls[c] = cls[c] || []).push(k); });
  const clsC = {}; for (const c in cls) clsC[c] = meanC(cls[c]);
  const core = meanC(Object.keys(clsC).map(c => ({ cen: clsC[c] })));
  const cerebC = meanC(EX.klist.filter(k => k.gk === 'cereb'));
  EX.klist.forEach(K => {
    if (K.line) return;
    const g = K.gk;
    if (g === 'hemiR' || g === 'hemiL') {
      if (K.patch && cortexK[g].length) { let best = null, bd = 1e9; cortexK[g].forEach(c => { const d = vlen(sub3(c.cen, K.cen)); if (d < bd) { bd = d; best = c; } }); K.patchOf = best; }
      else K.off = radial(sub3(K.cen, hemiC[g]), 0.05, 0.45, 0.9, K.id);
    } else if (g === 'stem') {
      let s = SPL[0], bd = 1e9; SPL.forEach(q => { const d = Math.hypot(K.cen[0] - q.p.x, K.cen[1] - q.p.y, K.cen[2] - q.p.z); if (d < bd) { bd = d; s = q; } });
      const d = sub3(K.cen, [s.p.x, s.p.y, s.p.z]), dt = d[0] * s.tn.x + d[1] * s.tn.y + d[2] * s.tn.z;
      d[0] -= s.tn.x * dt; d[1] -= s.tn.y * dt; d[2] -= s.tn.z * dt;
      const o = radial(d, 0.06, 1.1, 0.4, K.id), a = (s.t - 0.5) * 0.4;
      K.off = [o[0] + s.tn.x * a, o[1] + s.tn.y * a, o[2] + s.tn.z * a];
    } else if (g === 'cereb') {
      const o = radial(sub3(K.cen, cerebC), 0.05, 0.8, 0.6, K.id); K.off = [o[0], o[1] - 0.08, o[2] - 0.12];
    } else {
      const c = (R[K.id] || {}).c || 'x', cc = clsC[c] || core;
      K.off = add3(radial(sub3(cc, core), 0.05, 0.5, 0.8, c), radial(sub3(K.cen, cc), 0.04, 0.9, 0.5, K.id));
    }
  });
  EX.klist.forEach(K => { if (K.patchOf) K.off = K.patchOf.off.slice(); });
  EX.maxOff = Math.max(0.01, ...EX.klist.filter(k => !k.line).map(k => vlen(k.off)));
  // fibre bundles: smooth field of the offsets of the structures around each vertex
  const cell = 0.25, grid = new Map();
  EX.meshes.forEach(m => {
    const ex = m.__ex; if (ex.line) return; const o = ex.orig, n = o.length / 3;
    for (let i = 0; i < n; i += 17) { const k = ex.vk[i]; if (k === 65535) continue; const s = [o[i * 3], o[i * 3 + 1], o[i * 3 + 2], k]; const gi = Math.floor(s[0] / cell) + ',' + Math.floor(s[1] / cell) + ',' + Math.floor(s[2] / cell); let a = grid.get(gi); if (!a) grid.set(gi, a = []); a.push(s); }
  });
  EX.meshes.forEach(m => {
    const ex = m.__ex; if (!ex.line) return; const o = ex.orig, n = o.length / 3;
    ex.vf1 = new Float32Array(n * 3); ex.vf2 = new Float32Array(n * 3);
    const kacc = {};
    for (let i = 0; i < n; i++) {
      const x = o[i * 3], y = o[i * 3 + 1], z = o[i * 3 + 2], cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      const a2 = [0, 0, 0], a1 = [0, 0, 0]; let ws = 0;
      for (let r = 1; r <= 2 && ws === 0; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
        const arr = grid.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if (!arr) continue;
        for (const s of arr) { const d2 = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2, w = 1 / (d2 + 0.01), K = EX.klist[s[3]], e = EXPL[K.gk];
          a2[0] += K.off[0] * w; a2[1] += K.off[1] * w; a2[2] += K.off[2] * w; a1[0] += e[0] * w; a1[1] += e[1] * w; a1[2] += e[2] * w; ws += w; }
      }
      if (ws > 0) for (let q = 0; q < 3; q++) { ex.vf2[i * 3 + q] = a2[q] / ws; ex.vf1[i * 3 + q] = a1[q] / ws; }
      const K = EX.klist[ex.vk[i]]; if (K) { const t = kacc[K.i] || (kacc[K.i] = [0, 0, 0, 0, 0, 0, 0]); for (let q = 0; q < 3; q++) { t[q] += ex.vf2[i * 3 + q]; t[3 + q] += ex.vf1[i * 3 + q]; } t[6]++; }
    }
    for (const ki in kacc) { const t = kacc[ki], K = EX.klist[ki]; K.off = [t[0] / t[6], t[1] / t[6], t[2] / t[6]]; K.g1 = [t[3] / t[6], t[4] / t[6], t[5] / t[6]]; EX.maxF1 = Math.max(EX.maxF1, vlen(K.g1)); }
  });
  EX.klist.filter(k => k.line).forEach(k => { EX.maxOff = Math.max(EX.maxOff, vlen(k.off)); });
  // depth from the cortical surface (depth mode)
  const surfPts = []; CORTEX.forEach(m => { const gk = m.parent.userData.k; if (gk !== 'hemiR' && gk !== 'hemiL') return; const o = m.__ex.orig; for (let i = 0; i < o.length; i += 33) surfPts.push(o[i], o[i + 1], o[i + 2]); });
  Object.keys(CENT).forEach(id => {
    if (!R[id]) return;
    if (RIDCORTEX[id] || RIDLAYER[id] === 'cortex' || RIDLAYER[id] === 'func') { DEPTH[id] = 0; return; }
    const c = CENT[id]; if (!c.c) return; const px = c.s[0] / c.c, py = c.s[1] / c.c, pz = c.s[2] / c.c; let b = 1e9;
    for (let i = 0; i < surfPts.length; i += 3) { const d = (surfPts[i] - px) ** 2 + (surfPts[i + 1] - py) ** 2 + (surfPts[i + 2] - pz) ** 2; if (d < b) b = d; }
    DEPTH[id] = Math.sqrt(b);
  });
}
step('Computing per-structure explode · colour modes', () => { buildExplode(); rebuildPalette(); });

function exKey(id, side) { return EX.byIS[id + '|' + side] || EX.byId[id] || null; }
function exSecOffsets(C, T, acc) {
  const X = new THREE.Vector3(1, 0, 0), b1 = X.clone().addScaledVector(T, -X.dot(T)).normalize(), b2 = new THREE.Vector3().crossVectors(T, b1);
  let mx = 0;
  EX.klist.forEach(K => {
    if (SEC_SKIP.has(K.id)) { K.sec = [0, 0, 0]; return; }
    let p = K.cen; const a = acc[K.id];
    if (a) { const L = K.side > 0 ? 'R' : K.side < 0 ? 'L' : 'M'; let q = a[L]; if (!q) { for (const s in a) if (!q || a[s][3] > q[3]) q = a[s]; } if (q && q[3] >= 2) p = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; }
    const v = new THREE.Vector3(p[0] - C.x, p[1] - C.y, p[2] - C.z); v.addScaledVector(T, -v.dot(T));
    let l = v.length();
    if (l < 0.02) { const ang = (hash(K.id) % 360) * PI / 180; v.copy(b1).multiplyScalar(Math.cos(ang)).addScaledVector(b2, Math.sin(ang)); l = 0.02; v.multiplyScalar(l); }
    const m = 0.03 + SEC_K * l; K.sec = [v.x / l * m, v.y / l * m, v.z / l * m]; mx = Math.max(mx, m);
  });
  EX.maxSec = mx;
}
function applyExplode(force) {
  const x = S.explode, svgSec = !!(SEC.cur && SEC.cur.svg), sec = !!SEC.cur && !svgSec;
  const e1 = (sec || svgSec) ? 0 : ss(0, 0.55, x), e2 = svgSec ? 0 : sec ? ss(0, 1, x) : ss(0.35, 1, x), sp = sec || svgSec ? 0 : (S.splitCur || 0);
  if (svgSec) svgExplode();
  const sig = e1.toFixed(4) + ',' + e2.toFixed(4) + ',' + (sec ? 1 : 0) + ',' + sp.toFixed(3);
  if (!force && sig === EX.last) return;
  EX.last = sig;
  GROUPK.forEach(k => { const d = EXPL[k]; G[k].position.set(d[0] * e1, d[1] * e1, d[2] * e1); });
  G.hemiR.position.x += sp * 0.6; G.hemiL.position.x -= sp * 0.6;
  const kl = EX.klist;
  for (let q = 0; q < kl.length; q++) { const K = kl[q], o = sec ? K.sec : K.off, g = (!sec && K.line) ? K.g1 : null; K.cur[0] = o[0] * e2 + (g ? g[0] * e1 : 0); K.cur[1] = o[1] * e2 + (g ? g[1] * e1 : 0); K.cur[2] = o[2] * e2 + (g ? g[2] * e1 : 0); }
  const pad = (sec ? EX.maxSec : EX.maxOff) * e2 + EX.maxF1 * e1 + 0.01;
  for (const m of EX.meshes) {
    const ex = m.__ex, geo = m.geometry, arr = geo.attributes.position.array, o = ex.orig, field = ex.vf2 && !sec;
    const zero = e2 === 0 && (!field || e1 === 0);
    if (zero && ex.zero) continue;
    if (field) { const f1 = ex.vf1, f2 = ex.vf2; for (let i = 0; i < arr.length; i++) arr[i] = o[i] + f2[i] * e2 + f1[i] * e1; }
    else { const vk = ex.vk, n = vk.length; for (let i = 0, j = 0; i < n; i++, j += 3) { const k = vk[i]; if (k === 65535) { arr[j] = o[j]; arr[j + 1] = o[j + 1]; arr[j + 2] = o[j + 2]; } else { const c = kl[k].cur; arr[j] = o[j] + c[0]; arr[j + 1] = o[j + 1] + c[1]; arr[j + 2] = o[j + 2] + c[2]; } } }
    ex.zero = zero; geo.attributes.position.needsUpdate = true; geo.boundingSphere.radius = ex.r0 + pad;
  }
  if (sec) {
    const pb = SEC.pb, f = 1 + (SEC_K + 0.15) * e2, X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
    if (pb && SLICE.planes.length >= 6) {
      SLICE.planes[2].setFromNormalAndCoplanarPoint(X.clone().negate(), new THREE.Vector3(pb.bx * f, 0, 0)); SLICE.planes[3].setFromNormalAndCoplanarPoint(X, new THREE.Vector3(-pb.bx * f, 0, 0));
      SLICE.planes[4].setFromNormalAndCoplanarPoint(Z.clone().negate(), new THREE.Vector3(0, 0, pb.C.z + pb.ba * f)); SLICE.planes[5].setFromNormalAndCoplanarPoint(Z, new THREE.Vector3(0, 0, pb.C.z - pb.bp * f));
    }
    SEC.pts.forEach(o => { if (o.key) o.p.set(o.base.x + o.key.cur[0], o.base.y + o.key.cur[1], o.base.z + o.key.cur[2]); });
  }
  if (S.sel && FAN.children.length) showFan(S.sel);
}
function setExplode(v) {
  S.explode = v; $('exp').value = v; const e2 = $('exp2'); if (e2) e2.value = v;
  EX.dirty = true;
}
// spinal-cord SVG diagrams: pull each region outward from the cord centre
const SVGX = { svg: null, shapes: [], labels: [] };
function svgExplodeInit() {
  const svg = $('sdiag').firstElementChild; SVGX.svg = svg; SVGX.shapes = []; SVGX.labels = [];
  if (!svg) return; svg.style.overflow = 'visible';
  svg.querySelectorAll('polygon[data-id],ellipse[data-id],circle[data-id]').forEach(el => { const b = el.getBBox(); SVGX.shapes.push({ el, id: el.dataset.id, cx: b.x + b.width / 2, cy: b.y + b.height / 2 }); });
  svg.querySelectorAll('g.lb').forEach(g => {
    const pl = g.querySelector('polyline'), pts = pl.getAttribute('points').split(' ').map(s => s.split(',').map(Number));
    let best = null, bd = 1e9; SVGX.shapes.forEach(s => { if (s.id !== g.dataset.id) return; const d = Math.hypot(s.cx - pts[0][0], s.cy - pts[0][1]); if (d < bd) { bd = d; best = s; } });
    SVGX.labels.push({ pl, pts, shape: best });
  });
  svgExplode();
}
function svgExplode() {
  if (!SVGX.svg || SVGX.svg !== $('sdiag').firstElementChild) return;
  const e = ss(0, 1, S.explode), off = new Map();
  SVGX.shapes.forEach(s => { const l = Math.hypot(s.cx, s.cy), k = l < 4 ? 0 : 0.4 * e, u = l < 4 ? 0 : 12 * e / l; const dx = s.cx * (k + u), dy = s.cy * (k + u); off.set(s, [dx, dy]); s.el.setAttribute('transform', e ? `translate(${dx.toFixed(1)} ${dy.toFixed(1)})` : ''); });
  SVGX.labels.forEach(L => { const o = (L.shape && off.get(L.shape)) || [0, 0]; const p = L.pts.map((q, i) => i ? q : [q[0] + o[0], q[1] + o[1]]); L.pl.setAttribute('points', p.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')); });
}

/* ---------- colour modes ---------- */
const MD = window.CEREBRA_MODES || { fields: {}, catDefaults: {}, palettes: {}, legends: {} };
const fieldOf = (id, k) => { const r = R[id]; if (r && r[k]) return r[k]; const f = MD.fields && MD.fields[id]; if (f && f[k]) return f[k]; const cd = r && MD.catDefaults && MD.catDefaults[r.c]; return cd ? cd[k] : null; };
const WHITE_RE = /tract|fascic|capsule|commissure|lemniscus|peduncle|radiation|corona|decussation|fornix|cingulum|callosum|lamina|funiculus|columns?\b|bundle|stria/i;
const gwOf = id => { const r = R[id], c = r.c; if (c === 'wm') return 'white'; if (c === 'cn' || c === 'pn') return 'nerve'; if (c === 'vt') return 'csf'; if (c === 'ar') return 'vessel'; if (c === 'me') return 'meninges'; if (WHITE_RE.test(r.n) && !/nucle|ganglion|gyrus|cortex/i.test(r.n)) return 'white'; return 'grey'; };
const DEPTH_COL = ['#ffd9a0', '#ff9a5a', '#e04a6a', '#8a3fc0', '#3a4fd0'];
const depthBucket = id => { const d = DEPTH[id]; return d == null ? null : String(d < 0.1 ? 0 : d < 0.3 ? 1 : d < 0.55 ? 2 : d < 0.8 ? 3 : 4); };
const catsPresent = () => [...new Set(Object.keys(CENT).filter(k => R[k]).map(k => R[k].c))];
const MODES = [
  { k: 'holo', n: 'Hologram', u: 0, sw: '#34d8ff' },
  { k: 'tissue', n: 'Tissue', u: 1, sw: '#c89a92' },
  { k: 'atlas', n: 'Atlas (colour per structure)', u: 2, sw: 'linear-gradient(90deg,#4f8cff,#ffb04a,#5be08a,#e060c0)' },
  { k: 'brod', n: 'Brodmann areas', u: 3, sw: 'linear-gradient(90deg,#e0a040,#50c0a0,#8070e0)' },
  { k: 'sys', n: 'Functional systems', u: 4, pal: 'sys', key: id => fieldOf(id, 'sys') },
  { k: 'ter', n: 'Blood supply territories', u: 4, pal: 'ter', key: id => fieldOf(id, 'ter') },
  { k: 'emb', n: 'Embryology', u: 4, pal: 'emb', key: id => fieldOf(id, 'emb') },
  { k: 'nt', n: 'Neurotransmitter', u: 4, pal: 'nt', key: id => fieldOf(id, 'nt') },
  { k: 'gw', n: 'Grey vs white matter', u: 4, pal: 'gw', key: gwOf },
  { k: 'text', n: 'Textbook (exam diagram)', u: 5, pal: 'textbook', key: id => R[id].c, light: true, sw: 'linear-gradient(90deg,#f4b6a6,#f6dc96,#a9dcb0,#b9b3ec)' },
  { k: 'clin', n: 'Clinical / lesion heat', u: 4, custom: true, sw: 'linear-gradient(90deg,#2a3a44,#ff5a2e,#ffe066)' },
  { k: 'depth', n: 'Depth from cortical surface', u: 4, pal: 'depth', key: depthBucket, sw: 'linear-gradient(90deg,#ffd9a0,#e04a6a,#3a4fd0)' }
];
MODES.forEach(m => {
  if (m.sw) return;
  const p = m.pal && MD.palettes && MD.palettes[m.pal], lg = MD.legends && MD.legends[m.pal];
  if (lg && p) m.sw = 'linear-gradient(90deg,' + lg.slice(0, 5).map(e => p[e.k] || '#888').join(',') + ')';
});
const CMOD = MODES.findIndex(m => m.k === 'clin');
const legendOf = m => {
  if (m.custom) return m.leg || [];
  if (m.k === 'depth') return ['Surface', 'Shallow', 'Intermediate', 'Deep', 'Deepest'].map((n, i) => ({ k: String(i), n, c: DEPTH_COL[i] }));
  if (m.k === 'text') return catsPresent().map(c => ({ k: c, n: CATS[c] || c, c: (MD.palettes.textbook || {})[c] || '#ddd' }));
  const lg = (MD.legends && MD.legends[m.pal]) || [], p = (MD.palettes && MD.palettes[m.pal]) || {};
  return lg.map(e => ({ k: e.k, n: e.n, c: p[e.k] || '#888' }));
};
const _c = new THREE.Color();
function colorFor(m, id) {
  if (m.custom) { const v = m.fn ? m.fn(id) : null; return v == null ? null : _c.set(v); }
  const key = m.key(id); if (key == null) return null;
  const hx = m.k === 'depth' ? DEPTH_COL[+key] : ((MD.palettes || {})[m.pal] || {})[key];
  return hx ? _c.set(hx) : null;
}
const DIM = new THREE.Color(0.11, 0.15, 0.19), TBNULL = new THREE.Color(0.85, 0.85, 0.87);
function rebuildPalette() {
  const m = MODES[S.mode], useP = m.u >= 4, iso = S.iso, N = Math.min(IDS.length, HLN);
  const terIso = m.k === 'ter' && iso != null ? ['aca', 'mca', 'pca'].indexOf(iso) : -1;
  U.uTerIso.value = m.k === 'ter' && iso != null ? (terIso >= 0 ? terIso : 9) : -1;
  for (let i = 0; i < N; i++) {
    const id = IDS[i]; let a = 255;
    const pr = PEELRANK[id];
    if (pr && S.peel >= pr) a = 0;
    else if (iso != null && useP && m.key) { const key = m.key(id); if (key !== iso && !(m.k === 'ter' && RIDCORTEX[id])) a = 30; }
    if (useP) { const c = colorFor(m, id) || (m.u === 5 ? TBNULL : DIM); PALD[i * 4] = Math.round(c.r * 255); PALD[i * 4 + 1] = Math.round(c.g * 255); PALD[i * 4 + 2] = Math.round(c.b * 255); }
    PALD[i * 4 + 3] = a;
  }
  PALT.needsUpdate = true; if (typeof cullGhost === 'function') cullGhost();
}
function updateLegend() {
  const m = MODES[S.mode], box = $('legend'), items = legendOf(m);
  if (!items.length && !m.custom) { box.hidden = true; return; }
  box.hidden = false;
  const light = m.light ? `<button type="button" class="lgl" id="lgLight" aria-pressed="${S.bgLight}">Light background</button>` : '';
  const empty = m.custom && !items.length ? '<p class="lgn">Lesion / case painter: use the Study tab. Everything else is dimmed so painted structures stand out.</p>' : '';
  box.innerHTML = `<h6>${esc(m.n)}</h6><div class="lgi">${items.map(e => `<button type="button" data-k="${esc(e.k ?? e.n)}" aria-pressed="${S.iso === (e.k ?? e.n)}"><i style="background:${esc(e.c)}"></i><span>${esc(e.n)}</span></button>`).join('')}</div>${empty}${items.length && (m.key) ? '<p class="lgn">Click an entry to isolate that group</p>' : ''}${light}`;
}
$('legend').addEventListener('click', e => {
  if (e.target.closest('h6') && innerWidth <= 900) { $('legend').classList.toggle('open'); return; }
  if (e.target.closest('#lgLight')) { S.autoLight = false; setLight(!S.bgLight); return; }
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const m = MODES[S.mode]; if (!m.key) return;
  S.iso = S.iso === b.dataset.k ? null : b.dataset.k; rebuildPalette(); applyMaterials(); updateLegend();
});
function setLight(on) {
  S.bgLight = on; scene.background.set(on ? 0xeef2f5 : 0x02070d); document.body.classList.toggle('light', on);
  const lb = $('lgLight'); if (lb) press(lb, on);
  applyMaterials();
}
function setMode(m) {
  m = Math.max(0, Math.min(MODES.length - 1, m | 0)); const md = MODES[m];
  S.mode = m; S.iso = null; U.uMode.value = md.u; U.uTerOn.value = md.k === 'ter' ? 1 : 0;
  if (md.light) { S.autoLight = !S.bgLight; setLight(true); } else if (S.autoLight) { S.autoLight = false; setLight(false); }
  rebuildPalette(); applyMaterials(); updateLegend();
  $('modeName').textContent = md.n.replace(/ \(.*\)/, ''); $('modeSw').style.background = md.sw || '#34d8ff';
  document.querySelectorAll('#modeMenu [data-mode]').forEach(b => press(b, +b.dataset.mode === m));
  if (m === 3) toast('Brodmann mode: click the cortex to identify cytoarchitectonic areas');
}
// palette API for study.js: fn(id) -> THREE.Color | hex | null; legend: [{c, n, ids?}] or [[colour, name]]
function setPalette(fn, legend) {
  const md = MODES[CMOD];
  if (!fn) { md.fn = null; md.leg = null; delete md.key; if (S.mode === CMOD) setMode(0); return; }
  md.fn = fn;
  md.leg = (legend || []).map(e => Array.isArray(e) ? { c: e[0], n: e[1] } : { c: e.c || e.color, n: e.n || e.name || e.label || '', ids: e.ids });
  if (md.leg.some(e => e.ids)) md.key = id => { const e = md.leg.find(q => q.ids && q.ids.includes(id)); return e ? e.n : null; }; else delete md.key;
  md.leg.forEach(e => { e.k = e.n; e.c = '#' + new THREE.Color(e.c).getHexString(); });
  setMode(CMOD);
}
function buildModeMenu() {
  $('modeMenu').innerHTML = MODES.map((m, i) => `<button type="button" role="menuitem" data-mode="${i}" aria-pressed="false"><i style="background:${m.sw || '#34d8ff'}"></i><span>${esc(m.n)}</span><kbd>${i < 9 ? i + 1 : i === 9 ? 0 : ''}</kbd></button>`).join('');
}
function popup(menu, btn) {
  const wasHidden = menu.hidden; closePops();
  if (!wasHidden) return;
  menu.hidden = false; btn.setAttribute('aria-expanded', 'true');
  const r = btn.getBoundingClientRect(); menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px'; menu.style.bottom = (innerHeight - r.top + 8) + 'px';
}
function closePops() { ['modeMenu', 'viewMenu'].forEach(k => { $(k).hidden = true; }); $('modeBtn').setAttribute('aria-expanded', 'false'); $('viewBtn').setAttribute('aria-expanded', 'false'); }
$('modeBtn').addEventListener('click', e => { e.stopPropagation(); popup($('modeMenu'), $('modeBtn')); });
$('viewBtn').addEventListener('click', e => { e.stopPropagation(); popup($('viewMenu'), $('viewBtn')); });
$('modeMenu').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) { setMode(+b.dataset.mode); closePops(); } });
$('viewMenu').addEventListener('click', e => { const b = e.target.closest('[data-view],[data-split]'); if (!b) return; if (b.dataset.split != null) { setSplit(!S.splitT); closePops(); } else { setView(b.dataset.view); closePops(); } });
addEventListener('pointerdown', e => { if (!e.target.closest('#modeMenu,#viewMenu,#modeBtn,#viewBtn')) closePops(); });
function setSplit(on) { S.splitT = on ? 1 : 0; press($('splitB'), on); if (on) { setView('sup'); toast('Hemispheres split apart: medial surfaces and midline structures are exposed'); } }

/* ---------- focus, cut-away, peel ---------- */
function focusSet(id) {
  const s = new Set([id]); ((R[id] || {}).rel || []).forEach(k => R[k] && s.add(k)); (PROJ[id] || []).forEach(k => R[k] && s.add(k));
  for (const k in PROJ) if (PROJ[k].includes(id)) s.add(k);
  return s;
}
function refreshFocus() {
  const on = !!(S.focus && S.sel && CENT[S.sel]);
  hlSet(3, on ? [...focusSet(S.sel)].map(k => [k, 255]) : []); U.uFocusOn.value = on ? 1 : 0;
  applyMaterials(); updToolBtns();
}
function setFocus(on) {
  if (on && !(S.sel && CENT[S.sel])) { toast('Select a structure first, then press F to focus on it'); return; }
  S.focus = !!on; refreshFocus();
  if (S.focus) toast('Focus: only the structure and its related structures are solid · F to exit');
}
function setCut(on) {
  if (on && !(S.sel && CENT[S.sel])) { toast('Select a structure first, then press X to cut away what is in front of it'); return; }
  S.cut = !!on; U.uCutOn.value = on ? 1 : 0; updToolBtns();
  if (on) toast('Cut-away: everything between the camera and the structure is removed · orbit to look from any side');
}
function updToolBtns() { const ok = !!(S.sel && CENT[S.sel]); $('itools').hidden = !ok; press($('focusB'), S.focus && ok); press($('cutB'), S.cut && ok); press($('dFocus'), S.focus && ok); press($('dCut'), S.cut && ok); }
const PEEL_TXT = ['All layers', 'Cortex removed', '+ white matter removed', '+ basal nuclei, thalamus shell & limbic removed'];
function setPeel(v) { S.peel = v | 0; $('peel').value = S.peel; $('peelT').textContent = PEEL_TXT[S.peel]; rebuildPalette(); }
function cutHit(p, id) {
  if (!(S.cut && S.sel) || id === S.sel || (S.focus && HLD[ix(id) * 4 + 3] > 0)) return false;
  const c = U.uCutC.value, cp = camera.position, dx = c.x - cp.x, dy = c.y - cp.y, dz = c.z - cp.z, dl = Math.hypot(dx, dy, dz);
  const rx = p.x - cp.x, ry = p.y - cp.y, rz = p.z - cp.z, tp = (rx * dx + ry * dy + rz * dz) / dl;
  if (tp >= dl - 0.02) return false;
  return Math.hypot(rx - dx / dl * tp, ry - dy / dl * tp, rz - dz / dl * tp) < U.uCutR.value;
}
const pickable = r => r >= 0 && PALD[r * 4 + 3] > 100 && (!(S.focus && S.sel) || HLD[r * 4 + 3] > 0);
let peekPrev = null;
function peek(on, k) {
  if (on) { if (peekPrev === null && !S.deep && CENT[k] && !['cortex', 'func', 'mening'].includes(RIDLAYER[k]) && !RIDCORTEX[k]) { peekPrev = false; setDeep(true); } }
  else if (peekPrev !== null) { setDeep(peekPrev); peekPrev = null; }
}
let DPR_CAP = DPR_MAX;
function setRes(r) {
  r = Math.max(0.5, Math.min(r, DPR_CAP)); if (Math.abs(r - DPR) < 0.01) return;
  DPR = r; renderer.setPixelRatio(r); composer.setPixelRatio(r); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * r * 0.5, innerHeight * r * 0.5);
  if (RL.pts) RL.pts.material.uniforms.uScale.value = innerHeight * r * 0.6;
}
function setQuality(low) {
  S.lowq = low; press($('perf'), low); DPR_CAP = low ? (MOBILE ? 0.75 : 1.0) : DPR_MAX; setRes(low ? Math.min(DPR, DPR_CAP) : DPR_CAP);
  setBloom(); ENV.children.forEach(o => { if (o.userData.dust) o.visible = !low; });
  try { localStorage.setItem('cerebra-lowq', low ? '1' : '0'); } catch (e) {}
}

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let VOFF = 0, fpsN = 0, fpsT = 0, revealStart = null, actLvl = 1, FN = 0;
// adaptive resolution: drop pixel ratio when frames take > 20 ms for a second, raise it when they take < 12 ms for two
const GOV = { n: 0, sum: 0, fast: 0 };
function govern(raw) {
  if (revealStart == null || performance.now() - revealStart < 3000 || raw > 0.25 || document.hidden) return;
  GOV.n++; GOV.sum += raw * 1000;
  if (GOV.n < 45) return;
  const avg = GOV.sum / GOV.n; GOV.n = 0; GOV.sum = 0;
  if (avg > 20) { GOV.fast = 0; setRes(DPR - 0.15); }
  else if (avg < 12) { if (++GOV.fast >= 2) { GOV.fast = 0; setRes(DPR + 0.1); } } else GOV.fast = 0;
}
// render-on-demand: full rate while anything moves or the user interacts, ~30 fps for ambient-only animation (hologram shimmer / neural activity), ~4 fps safety refresh otherwise, nothing while the tab is hidden
let PAUSED = false;
let RC = 0, wakeUntil = 0, lastRender = 0, looping = false, prevFull = false;
const wake = (ms = 1500) => { const n = performance.now() + ms; if (n > wakeUntil) wakeUntil = n; };
['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'click', 'input', 'change', 'touchstart', 'touchmove', 'resize', 'hashchange'].forEach(ev => addEventListener(ev, () => wake(ev === 'pointermove' ? 500 : 1500), { capture: true, passive: true }));
controls.addEventListener('change', () => wake(400));
document.addEventListener('visibilitychange', () => { if (!document.hidden && !looping && revealStart != null) { looping = true; clock.getDelta(); wake(); requestAnimationFrame(frame); } });
function frame() {
  if (document.hidden || PAUSED) { looping = false; return; }
  looping = true; requestAnimationFrame(frame);
  const now = performance.now();
  const busy = now < wakeUntil || fly || S.rot || P.pw || EX.dirty || S.splitCur !== S.splitT || Math.abs(actLvl - (S.act ? 1 : 0)) > 0.01 || (revealStart != null && now - revealStart < 2700) || dragging;
  const iv = busy ? 0 : ((S.mode === 0 || S.act) ? 30 : 250);
  if (iv && now - lastRender < iv) return;
  lastRender = now; RC++; const full = !iv, wasFull = prevFull; prevFull = full;
  const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05), t = clock.elapsedTime; FN++;
  U.uTime.value = t;
  if (revealStart != null) U.uReveal.value = Math.min(1, (performance.now() - revealStart) / 2400);
  actLvl += ((S.act ? 1 : 0) - actLvl) * Math.min(1, dt * 4); U.uAct.value = actLvl;
  if (Math.abs(S.splitCur - S.splitT) > 0.001) { S.splitCur += (S.splitT - S.splitCur) * Math.min(1, dt * 5); EX.dirty = true; } else if (S.splitCur !== S.splitT) { S.splitCur = S.splitT; EX.dirty = true; }
  if (EX.dirty) { EX.dirty = false; applyExplode(); }
  if (S.cut && S.sel) { const cp = centWorld(S.sel); if (cp) U.uCutC.value.copy(cp); }
  if (fly) {
    const k = Math.min(1, (performance.now() - fly.s) / fly.d), q = easeIO(k);
    camera.position.lerpVectors(fly.p0, fly.p1, q); controls.target.lerpVectors(fly.t0, fly.t1, q);
    if (k >= 1) fly = null;
  }
  controls.update();
  ENV.children.forEach(o => { if (o.userData.spd) o.rotation.z += o.userData.spd * dt; });
  ENV.visible = camera.position.y > -1.6 && !S.bgLight;
  updatePathway(dt, t);
  if (S.rot) hoverDirty = true;
  if (hoverXY && hoverDirty && !dragging && !fly && performance.now() - lastHover > 90) { lastHover = performance.now(); hoverDirty = false; setHover(pickAt(hoverXY[0], hoverXY[1])); }
  if (S.hov && hoverXY) tip.style.transform = `translate(${hoverXY[0] + 16}px,${hoverXY[1] + 14}px)`;
  { const want = (innerWidth <= 900 && (!$('info').classList.contains('off') || !$('pw').classList.contains('off') || !$('sec').classList.contains('off'))) ? innerHeight * 0.24 : 0;
    VOFF += (want - VOFF) * Math.min(1, dt * 5);
    if (Math.abs(VOFF) > 0.5) camera.setViewOffset(innerWidth, innerHeight, 0, VOFF, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset(); }
  composer.render();
  if (FN % (S.lowq ? 3 : 2) === 0) updateLabels(); else { updateLeader(); updateMarkers(); updateSectionLabels(); }
  if (full && wasFull) govern(rawDt);
  if ((fpsN++ & 3) === 0) { updateGizmo(); updateTrace(t); }
  fpsT += rawDt; if (fpsT > 1) { $('sFps').textContent = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; }
}
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h; camera.fov = w < h ? 52 : 38; camera.updateProjectionMatrix();
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w * DPR * 0.5, h * DPR * 0.5);
  RL.pts.material.uniforms.uScale.value = h * DPR * 0.6;
}
addEventListener('resize', resize);
window.__B = { rc: () => RC, camera, controls, S, P, select, setMode, setDeep, setRot, flyTo, U, G, setHemi, toggleLayer, startPathway, goStep, setView, setGlow, setSection, exitSection, SEC, stopPathway, EX, setExplode, setPeel, setFocus, setCut, setSplit, setPalette, MODES, PALD };

/* ---------- boot sequence ---------- */
/* ---------- public API for study.js and other add-ons ---------- */
window.CB = Object.assign(window.CB || {}, {
  R, IDS, PW, CENT, THREE, scene, camera, controls, U, S,
  select: (id, fly = true) => select(id, fly), clearSel, showInfo, toast, setMode, setView, setDeep, setTab, flyTo, centWorld, hlSet,
  startPathway, stopPathway, setSection, exitSection, toggleLayer, layerOf,
  pickAt, // (clientX, clientY) -> id | null
  setPalette, focus: id => { if (id) select(id, true); setFocus(!!id); }, setFocusMode: setFocus, setCut, setPeel, setExplode, MODES, setQuality,
  pauseRender(on) { PAUSED = !!on; if (!on && !looping && revealStart != null && !document.hidden) { looping = true; clock.getDelta(); wake(); requestAnimationFrame(frame); } },
  onPick: [], // push fn(id) -> return true to swallow the normal selection
  _ready: (window.CB && window.CB._ready) || [],
  ready(f) { this._ready.push(f); }
});
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('cell-')) { window.CELL && window.CELL.open(h.slice(5)); return; }
  if (window.CELL && window.CELL.isOpen && window.CELL.isOpen()) window.CELL.close(true);
  if (h.startsWith('section-')) { const id = h.slice(8); if (!SEC.cur || SEC.cur.id !== id) setSection(id); return; }
  if (h.startsWith('path-')) { const id = h.slice(5); if (PW.some(p => p.id === id) && (!P.pw || P.pw.id !== id)) startPathway(id); return; }
  const k = h.replace(/-/g, '_'); if (k && R[k] && k !== S.sel) select(k, false);
}
(async () => {
  try {
    log('WebGL ' + (renderer.capabilities.isWebGL2 ? '2.0' : '1.0') + ' context acquired · ' + (MOBILE ? 'mobile' : 'desktop') + ' profile');
    for (let i = 0; i < BUILD.length; i++) { const [t, f] = BUILD[i]; prog(i / BUILD.length, t); log(t); await tick(); f(); }
    prog(0.96, 'Compiling shaders'); log('Compiling shaders · bloom pipeline'); await tick();
    let g0 = 0.7; try { const v = parseFloat(localStorage.getItem('holoatlas-glow')); if (v >= 0.25 && v <= 1.4) g0 = v; } catch (e) {}
    U.uGain.value = g0; $('glow').value = g0;
    resize(); applyMaterials();
    EXT.forEach(m => { try { if (m.pathways) PW.push(...m.pathways(XAPI)); if (m.proj) Object.assign(PROJ, m.proj); if (m.sections) SECTIONS.push(...m.sections); } catch (e) { console.error('ext ' + m.name, e); } });
    buildList(); buildLabels(); buildPathList(); buildSectionList(); buildModeMenu(); setMode(0); setPeel(0);
    try { if (localStorage.getItem('cerebra-lowq') === '1') setQuality(true); } catch (e) {}
    window.CB && window.CB._ready && window.CB._ready.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    toggleLayer('so', false); toggleLayer('func', false); toggleLayer('mening', false);
    $('q').placeholder = `Search ${IDS.length} structures…`;
    try { const tb = localStorage.getItem('holoatlas-tab'); if (TABS.includes(tb)) setTab(tb); } catch (e) {}
    $('sTri').textContent = (triCount / 1e6).toFixed(2) + 'M';
    $('sSt').textContent = Object.keys(CENT).filter(k => R[k]).length;
    renderer.compile(scene, camera);
    prog(1, 'Ready'); log('Model online · ' + Object.keys(CENT).length + ' mapped structures · ' + PW.length + ' animated pathways');
    await tick();
    $('boot').classList.add('done');
    revealStart = performance.now();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { revealStart = -1e9; setRot(false); }
    frame();
    let seen = false; try { seen = !!localStorage.getItem('holoatlas-welcome'); } catch (e) {}
    if (location.hash.length > 1) setTimeout(route, 1200);
    else if (!seen) setTimeout(() => showWelcome(true), 1600);
    addEventListener('hashchange', route);
  } catch (err) { console.error(err); fail('Something went wrong while building the model: ' + err.message); }
})();
}
