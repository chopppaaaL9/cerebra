/* Cell lab modules: sensory transduction and glia. photo, haircell, chemo, somato, glia. */
(function () {
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const COL = { na: '#ffb04a', k: '#b48cff', ca: '#7cffc9', cl: '#5ad8ff', glu: '#ffe066', atp: '#ffd24a', acc: '#39e1ff', dim: '#7fb2c4', red: '#ff6b6b', pink: '#ff6bd8' };
const SP = { cg: { col: '#f4f4ff', sym: 'cG' }, gmp: { col: '#8a9aaa', sym: 'GMP' }, camp: { col: '#ff9ad0', sym: 'cA' }, ip3: { col: '#ffd0a0', sym: 'IP3' }, gtp: { col: '#ffd24a', sym: 'GTP' }, odor: { col: '#ff8a5a', sym: 'Od' }, tast: { col: '#ff8ad0', sym: 'S' }, hplus: { col: '#ff6b6b', sym: 'H⁺' } };

/* shared drawing / animation toolkit (per module instance) */
function tools(ctx) {
  const g = ctx.g, draw = ctx.draw, T = {};
  T.pill = (s, x, y, col, size, align) => draw.label(g, s, x, y, { size: size || 11, col: col || '#d8f6ff', bg: true, bold: true, align });
  T.txt = (s, x, y, col, size, align, o) => draw.label(g, s, x, y, Object.assign({ size: size || 11, col: col || '#d8f6ff', align }, o));
  T.blob = (x, y, w, h, fill, r, al, stroke) => { g.save(); if (al != null) g.globalAlpha = al; g.fillStyle = fill; g.strokeStyle = stroke || 'rgba(255,255,255,.5)'; g.lineWidth = 1.1; draw.roundRect(g, x - w / 2, y - h / 2, w, h, r == null ? Math.min(w, h) / 2.5 : r); g.fill(); g.stroke(); g.restore(); };
  T.ion = (sp, x, y, r) => draw.ion(g, x, y, sp, r || 6.5);
  // generic pore channel: two lobes with a gap (gap grows with open 0..1); y = bilayer centre
  T.pore = (x, y, o) => {
    const th = o.th || 30, lw = o.lw || 13, pr = o.pr || 12, gap = lerp(1.6, o.gapMax || 9, clamp(o.open || 0, 0, 1)), col = o.col || '#4a90c8';
    [-1, 1].forEach(s => T.blob(x + s * (gap + lw / 2), y, lw, th + pr * 2, col, 4, o.alpha));
    if (o.open < 0.5 && !o.noGate) { g.save(); g.fillStyle = '#e8f6ff'; g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * (1 - (o.open || 0) * 2); g.fillRect(x - 5, y - 2, 10, 4); g.restore(); }
  };
  // polyline flow particles (ions, vesicles, ligands moving along paths)
  const fl = [];
  T.flow = { n: () => fl.length, clear: () => { fl.length = 0; },
    add(sp, pts, dur, r, wait, fade) { if (fl.length > 260) return; let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; } fl.push({ sp, pts, seg, L: Math.max(L, 1), u: 0, dur, r: r || 6, wait: wait || 0, fade }); },
    update(dt) { for (let i = fl.length - 1; i >= 0; i--) { const p = fl[i]; if (p.wait > 0) { p.wait -= dt; continue; } p.u += dt / p.dur; if (p.u >= 1) fl.splice(i, 1); } },
    draw() { for (const p of fl) { if (p.wait > 0) continue; let d = sm(p.u) * p.L, i = 0; while (i < p.seg.length - 1 && d > p.seg[i]) { d -= p.seg[i]; i++; } const a = p.pts[i], b = p.pts[i + 1], f = clamp(d / (p.seg[i] || 1), 0, 1); const al = p.fade ? 1 - p.u * p.u : (p.u < 0.1 ? p.u * 10 : 1); if (al < 1) g.globalAlpha = al; draw.ion(g, lerp(a[0], b[0], f), lerp(a[1], b[1], f), p.sp, p.r); g.globalAlpha = 1; } } };
  // brownian cloud confined to box() = [x0,y0,x1,y1]
  T.cloud = (n, sp, r, box, speed) => {
    const a = []; const b0 = box(); for (let i = 0; i < n; i++) a.push({ x: rnd(b0[0], b0[2]), y: rnd(b0[1], b0[3]), vx: rnd(-20, 20), vy: rnd(-20, 20) });
    return { a, sp, r, box, speed: speed || 34, n,
      step(dt) { const b = this.box(), mx = this.speed; for (const p of this.a) { p.vx += (Math.random() - 0.5) * 240 * dt; p.vy += (Math.random() - 0.5) * 240 * dt; const s = Math.hypot(p.vx, p.vy); if (s > mx) { p.vx *= mx / s; p.vy *= mx / s; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < b[0]) { p.x = b[0]; p.vx = Math.abs(p.vx); } else if (p.x > b[2]) { p.x = b[2]; p.vx = -Math.abs(p.vx); } if (p.y < b[1]) { p.y = b[1]; p.vy = Math.abs(p.vy); } else if (p.y > b[3]) { p.y = b[3]; p.vy = -Math.abs(p.vy); } } },
      draw(k) { const m = k == null ? this.a.length : Math.min(this.a.length, k | 0); for (let i = 0; i < m; i++) draw.ion(g, this.a[i].x, this.a[i].y, this.sp, this.r); } };
  };
  // plot stack layout below the scene: returns {sceneH, rects}
  T.layout = (keys, frac) => {
    const W = ctx.W(), H = ctx.H(), n = H < 480 ? 1 : H < 700 ? Math.min(2, keys.length) : keys.length;
    const sceneH = Math.round(H * (frac || (H < 480 ? 0.7 : H < 700 ? 0.6 : 0.52))), avail = H - sceneH - 6; const rects = []; let y = sceneH + 6; const hh = (avail - (n - 1) * 5) / n;
    for (let i = 0; i < n; i++) { rects.push({ k: keys[i], x: 6, y, w: W - 12, h: hh }); y += hh + 5; }
    return { W, H, sceneH, rects, key: W + 'x' + H };
  };
  T.arrowTo = (x1, y1, x2, y2, col, lw) => draw.arrow(g, x1, y1, x2, y2, col, lw || 2);
  T.glow = (x, y, r, col, a) => { g.save(); g.globalAlpha = a; const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
  T.poisson = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L && k < 60); return k - 1; };
  return T;
}
const fmt = (v, d) => (d == null ? String(v) : v.toFixed(d)).replace('-', '\u2212');

/* ======================= 1. PHOTOTRANSDUCTION ======================= */
CELL.register({
  id: 'photo', group: 'Sensory transduction', title: 'Phototransduction: rod and cone', level: 'core',
  summary: 'A rod outer segment at molecular scale: photon, rhodopsin, transducin, PDE6, cGMP, CNG channel closure, hyperpolarisation. A kinetic model with Ca²⁺ feedback drives the scene; test single photons, background light, mutations and vitamin A.',
  refs: ['Kandel 6e ch.22', 'Purves 6e ch.11', 'Bear 4e ch.10', 'Pugh & Lamb 2000', 'Fain et al. 2010 (Photoreceptor adaptation)'],
  build(ctx) {
    const T = tools(ctx), { g, ui, draw, util } = ctx;
    const S = { speed: 80, cone: false, fb: true, grk: true, pdeLoF: false, pig: 100, flash: 1, bg: -1 };
    const KN = 3, Fc = G => G * G * G / (G * G * G + KN), F1 = Fc(1);
    let y = null, tms = 0, hold = null, paused = false, view = 'scene', stage = 0, iso = 0, peak = 1, budget = 0, lastPush = -9, I = 1, V = -40, nPh = 0;
    const phot = [], gts = [], PL = { V: null, G: null, R: null };
    const prm = () => { const c = S.cone; return { kR: S.grk ? (c ? 45 : 12) : (c ? 6 : 0.8), kE: c ? 45 : 5, nu: c ? 2 : 8, kCa: c ? 60 : 20, bd: S.pdeLoF ? 0.6 : 3, S0: 3 }; };
    PL.V = ctx.plot({ title: 'Membrane potential', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 2.2 }], yMin: -75, yMax: -25, yUnit: 'mV', xUnit: 'ms', win: 1500, lines: [{ y: -40, label: 'dark −40', col: '#6a8a98' }, { y: -70, label: 'saturated −70', col: '#ff8a8a' }] });
    PL.G = ctx.plot({ title: 'Second messengers', series: [{ key: 'cg', label: 'cGMP', col: '#f4f4ff' }, { key: 'ca', label: 'Ca²⁺', col: '#7cffc9' }, { key: 'I', label: 'I_CNG', col: '#ffb04a', w: 2.2 }], yMin: 0, yMax: 130, yUnit: '% of dark', xUnit: 'ms', win: 1500 });
    PL.R = ctx.plot({ title: 'Activated enzymes', series: [{ key: 'R', label: 'R* (count)', col: '#ff6b8a' }, { key: 'E', label: 'PDE6* (hydrolysis s⁻¹)', col: '#ffa04a' }], yMin: 0, yMax: 12, yUnit: 'a.u.', xUnit: 'ms', win: 1500 });
    const stepModel = dt => { const P = prm(), Gs = P.S0 * (1 + 8.16) / (1 + Math.pow(y[3] / 0.35, 2)); // dark (Ca=1): (1/0.35)^2 = 8.16
      const bg = S.bg < 0 ? 0 : Math.pow(10, S.bg) * S.pig / 100; if (bg > 0) y[0] += T.poisson(bg * dt);
      const syn = S.fb ? Gs : P.S0 * 1; y[1] += (P.nu * y[0] - P.kE * y[1]) * dt; y[0] -= P.kR * y[0] * dt; y[2] += (syn - (P.bd + y[1]) * y[2]) * dt; I = Fc(Math.max(y[2], 0)) / F1; y[3] += P.kCa * (I - y[3]) * dt; if (y[3] < 0) y[3] = 0; };
    const Vof = i => -70 + 30 * Math.min(i, 1.5);
    function push() { V = Vof(I); const k = (tms / 1000); if (tms - lastPush < 3) return; lastPush = tms; const v = { V, cg: y[2] * 100, ca: y[3] * 100, I: I * 100, R: y[0], E: y[1] }; for (const p in PL) PL[p].push(tms, v); }
    function reset() { y = [0, 0, 1, 1]; for (let i = 0; i < 6000; i++) stepModel(0.001); y[0] = 0; y[1] = 0; tms = 0; lastPush = -9; hold = null; peak = I; for (const p in PL) PL[p].clear(); nPh = 0; iso = 0; paused = false; tPause.set(false, true); push(); }
    const dark0 = () => { return 1; };
    function flash(n) { const k = Math.round(n * S.pig / 100); const m = n > 20 ? Math.round(n * S.pig / 100) : T.poisson(n * S.pig / 100); y[0] += m; nPh = n; peak = I; phot.length = 0; for (let i = 0; i < Math.min(3, Math.max(1, n)); i++) phot.push({ u: -i * 0.12 }); return m; }
    function advance(ms) { let left = ms, n = 0; while (left > 1e-6 && n++ < 80) { const h = Math.min(0.5, left); left -= h; stepModel(h / 1000); tms += h; if (I < peak) peak = I; if (hold != null && tms >= hold) { paused = true; tPause.set(true, true); hold = null; push(); break; } push(); } }
    function scen(n, holdMs, st, o) { o = o || {}; reset(); stage = st; view = 'scene'; if (o.cone != null) setType(o.cone); if (o.bg != null) { S.bg = o.bg; sBg.set(o.bg, true); } hold = holdMs; sWinS(o.win || 1500); if (n) { setTimeout(() => { if (y) flash(n); }, 0); } }
    function sWinS(w) { for (const p in PL) PL[p].set('win', w); }
    function setType(c) { S.cone = c; selType.set(c ? 'cone' : 'rod', true); PL.R.set('yMax', c ? 6 : 12); }

    /* ---------- controls ---------- */
    const sFl = ui.slider('Flash size', 0, 4, 0.1, S.flash, v => S.flash = v, 'log₁₀ R*');
    ui.button('Flash', () => { if (paused) { paused = false; tPause.set(false, true); hold = null; } flash(Math.max(1, Math.round(Math.pow(10, S.flash)))); stage = 0; });
    ui.button('Single photon', () => { if (paused) { paused = false; tPause.set(false, true); hold = null; } flash(1); });
    ui.button('Reset', () => { reset(); stepsC && stepsC.go(0); });
    const sBg = ui.slider('Background light', -1, 4, 0.1, S.bg, v => S.bg = v, 'log₁₀ R*/s (−1 = dark)');
    const selType = ui.select('Photoreceptor', [['rod', 'Rod'], ['cone', 'Cone']], 'rod', v => { setType(v === 'cone'); reset(); });
    const sPig = ui.slider('11-cis-retinal available', 5, 100, 1, S.pig, v => S.pig = v, '%');
    const tFb = ui.toggle('Ca²⁺ feedback (GCAP, CaM)', true, v => { S.fb = v; });
    const tGrk = ui.toggle('GRK1 / arrestin present', true, v => { S.grk = v; });
    const tPde = ui.toggle('PDE6 loss of function (RP)', false, v => { S.pdeLoF = v; reset(); });
    const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
    const sSp = ui.slider('Slow motion', 10, 600, 10, S.speed, v => S.speed = v, 'ms/s');
    const rV = ui.readout('Vm'), rI = ui.readout('Circulating current'), rGlu = ui.readout('Glutamate release'), rPk = ui.readout('Peak suppression');

    ctx.text(`<p><b>The cascade.</b> A rod outer segment holds ~1000 stacked discs, each studded with ~10⁵ <b>rhodopsin</b> molecules (opsin, 7 TM helices, plus 11-<i>cis</i>-retinal bound as a protonated Schiff base to Lys296). Photon absorption isomerises retinal to all-<i>trans</i> in ~200 fs (quantum yield 0.67), producing <b>metarhodopsin II (R*)</b> in ~1 ms. Each R* catalyses GDP→GTP exchange on ~500–1000 <b>transducin</b> (Gt; α·β·γ) per second. Gα<sub>t</sub>·GTP removes the inhibitory γ subunits of <b>PDE6</b> (α/β catalytic dimer), which hydrolyses cGMP at k<sub>cat</sub> ≈ 4000 s⁻¹ (near diffusion limited). Falling [cGMP] releases the <b>CNG channel</b> (CNGA1/CNGB1; 3 cGMP bind, Hill n ≈ 3), closing it and stopping the dark inward Na⁺ (and ~10–15 % Ca²⁺) current.</p>
<p class="eq">dR*/dt = −k<sub>R</sub>R* · dE/dt = νR* − k<sub>E</sub>E · d[cGMP]/dt = S(Ca) − (β<sub>d</sub>+E)[cGMP] · S(Ca) = S<sub>0</sub>(1+K<sup>m</sup>)/(1+(Ca/K)<sup>m</sup>)</p>
<p>Dark: rod Vm ≈ −40 mV (circulating current ~20–60 pA carried by CNG, balanced by K<sup>+</sup> efflux via Kv2.1/Kx channels and HCN1), tonic glutamate release from the ribbon synapse via Cav1.4. Light <b>hyperpolarises</b> the cell towards −70 mV and <b>reduces</b> glutamate release; a single photon changes Vm by ~1 mV (≈ 3–5 % of the current). Gain: 1 R* → ~10⁴ Gt → ~10⁵–10⁶ cGMP hydrolysed. Ca²⁺ continues to leave via NCKX (4 Na⁺ in : 1 Ca²⁺ + 1 K⁺ out), so [Ca²⁺] falls → <b>GCAP1/2</b> stimulate guanylate cyclase (GC-E), recoverin releases its inhibition of GRK1, and Ca²⁺/CaM modulation of CNG shifts its sensitivity: <b>light adaptation</b> extends the operating range ~4–5 log units.</p>
<p><b>Rods vs cones.</b> Rods (498 nm peak, ~120 million) detect single photons but saturate in daylight and recover slowly (τ ≈ 200 ms); cones (S 420, M 530, L 560 nm; ~6 million) have lower gain, 5–10× faster R* shut-off and PDE6 GAP activity, and rarely saturate.</p>
<div class="clin"><b>Clinical.</b> <b>Retinitis pigmentosa</b>: RHO P23H (misfolded rhodopsin, ER stress), PDE6A/B/G mutations (cGMP and Ca²⁺ overload, rod death, tunnel vision). <b>CSNB</b> (congenital stationary night blindness): GNAT1, CABP4, TRPM1. <b>Oguchi disease</b>: GRK1/SAG (arrestin) mutations delay recovery. <b>Vitamin A deficiency</b> lowers 11-<i>cis</i>-retinal and causes night blindness (nyctalopia), first from rods. <b>LCA</b> (RPE65, GUCY2D); <b>Stargardt</b> (ABCA4, toxic bis-retinoid A2E); colour blindness: L/M opsin gene rearrangements on Xq28.</div>`);

    /* ---------- walk-through ---------- */
    let stepsC = null;
    stepsC = ctx.steps([
      { t: 'Dark state: the dark current', d: 'In darkness the rod is <b>depolarised (≈ −40 mV)</b>. [cGMP] ≈ 3–5 µM keeps ~3 % of CNG channels open; Na⁺ and some Ca²⁺ flow in (the <b>dark current</b>, ~20–60 pA per rod) while K⁺ leaves through Kv2.1/Kx channels. Ca²⁺ is extruded by NCKX, so cytosolic [Ca²⁺] stays ~250–500 nM. The depolarisation opens Cav1.4 and the ribbon synapse releases glutamate <b>continuously</b>; ON-bipolar cells (mGluR6) are hyperpolarised by it.', enter() { scen(0, null, 0); } },
      { t: 'A photon is absorbed', d: 'A photon (peak 498 nm) hits rhodopsin in the disc membrane. The retinal chromophore isomerises from <b>11-<i>cis</i> (bent) to all-<i>trans</i> (straight)</b> in ~200 fs, one of the fastest and most efficient photochemical reactions in biology (quantum yield ≈ 0.67). The straightened retinal pushes on the opsin helices, which relax through Meta I to <b>Meta II</b> in ~1 ms. Here the sim is frozen 5 ms after a single photon.', enter() { scen(1, 6, 1); } },
      { t: 'Metarhodopsin II (R*)', d: 'In Meta II the cytoplasmic cleft opens (helix 6 swings outward) and Schiff-base proton transfer exposes the Gt binding site. This single active molecule can stay on for ~80–200 ms (<b>τ<sub>R</sub> = 1/k<sub>R</sub></b>) before being shut off, and it behaves as an enzyme-like catalyst: it will activate hundreds of transducins before it is capped.', enter() { scen(1, 25, 2); } },
      { t: 'Transducin activation: first amplification', d: 'R* docks the Gt heterotrimer (Gα<sub>t</sub>-GDP·β₁γ₁, lipid anchored to the disc) and catalyses GDP release and GTP binding (a GPCR acting as GEF). Gα<sub>t</sub>·GTP dissociates from βγ. One R* activates ~500–1000 Gt/s, so within 100 ms ~10²–10³ Gα<sub>t</sub>·GTP exist. Teal α subunits travel along the disc surface to PDE6.', enter() { scen(1, 70, 3); } },
      { t: 'PDE6 activation: second amplification', d: 'Each Gα<sub>t</sub>·GTP binds a PDE6 inhibitory Pγ subunit and displaces it from the catalytic site (PDE6 αβγ₂; ~100 PDE6 per Gt-activating R*). Active PDE6* hydrolyses cGMP to 5′-GMP with k<sub>cat</sub> ≈ 4000 s⁻¹, almost diffusion limited. The activated enzyme level rises with a lag of ~50–100 ms (right plot, orange). Gα<sub>t</sub>·GTP is limited in time by GTP hydrolysis, accelerated by the RGS9-1·Gβ5·R9AP complex (GAP).', enter() { scen(1, 130, 4); } },
      { t: 'cGMP hydrolysis', d: 'Net cGMP hydrolysis rate = (β<sub>d</sub> + E)·[cGMP]: the free cGMP concentration falls locally by ~10–30 % within 200 ms after a single photon (second plot, white). Since CNG gating is cooperative (Hill n ≈ 3), a ~2 % change of [cGMP] becomes a ~6 % change in open fraction: <b>third amplification</b> via cooperativity.', enter() { scen(10, 210, 5); } },
      { t: 'CNG channels close', d: 'With fewer cGMP molecules per channel, <b>CNG channels close</b>; the Na⁺/Ca²⁺ dark current falls. A single photon suppresses ≈ 3–5 % of the circulating current (about 1 pA). This is a graded, noise-limited signal: a rod can reliably report one photon because spontaneous R* thermal isomerisations are rarer than 1 per 100 s per rod (≈ 0.003 s⁻¹ in human) .', enter() { scen(20, 300, 6); } },
      { t: 'Hyperpolarisation and less glutamate', d: 'Loss of inward current leaves K⁺ efflux unopposed: Vm falls from −40 toward −70 mV (with 6 photons about 5–10 mV here). The Cav1.4 channels close and <b>glutamate release decreases</b> (a photoreceptor signals light as a reduction of transmitter). ON-bipolar cells (mGluR6 → TRPM1) depolarise when glutamate drops; OFF-bipolar cells (AMPA/kainate) hyperpolarise: sign inversion sets up ON/OFF pathways and centre-surround.', enter() { scen(300, 500, 7); } },
      { t: 'Recovery: shutting the cascade off', d: 'Each stage must be terminated for the signal to end: <b>R*</b> is phosphorylated by <b>GRK1</b> on C-terminal Ser/Thr (up to ~6 sites) and capped by <b>arrestin-1</b>; Gα<sub>t</sub>·GTP hydrolyses its GTP (RGS9); then cGMP is re-synthesised by guanylate cyclase (GC-E, GUCY2D). The slowest of these steps (usually PDE* decay) sets the dominant time constant of recovery (~200 ms). Toggle <i>GRK1/arrestin present</i> off to mimic Oguchi disease: R* persists and the response is prolonged.', enter() { scen(30, 1400, 8, { win: 2500 }); } },
      { t: 'Ca²⁺ feedback and light adaptation', d: 'Because NCKX keeps extruding Ca²⁺ while the channels are shut, cytosolic [Ca²⁺] <b>falls</b> (green). Low Ca²⁺ unbinds <b>GCAP1/2</b>, which switch on guanylate cyclase (up to ~10-fold), re-raising cGMP; recoverin releases GRK1 (faster R* shut-off); Ca²⁺/calmodulin shifts CNG affinity. Together they speed recovery and, in steady light, shift the operating range: the rod does not saturate at 10–100 R*/s. Compare with <i>Ca²⁺ feedback</i> off at a background of 10 R*/s.', enter() { scen(0, null, 9, { bg: 1.3, win: 4000 }); } },
      { t: 'The retinoid (visual) cycle', d: 'All-<i>trans</i>-retinal released from opsin is flipped by <b>ABCA4</b> and reduced to all-<i>trans</i>-retinol (RDH8/12) in the outer segment, carried by IRBP to the <b>retinal pigment epithelium</b>, esterified by LRAT and isomerised by <b>RPE65</b> (retinoid isomerohydrolase) to 11-<i>cis</i>-retinol, oxidised by RDH5 to 11-<i>cis</i>-retinal and returned. Cones also use Müller glia. Without vitamin A (retinol) the cycle starves and rod function fades.', enter() { scen(0, null, 10); view = 'cycle'; } },
      { t: 'Cones vs rods', d: 'Same cascade with different parameters: cone opsin (L/M/S) shut-off is ~5× faster, PDE6* decays 9× faster, and gain is ~50× lower. A single photon is invisible; ~100–1000 photons are needed for a half-saturating flash, but the response peaks in ~50 ms and the cone can follow flicker at ~60 Hz and adapt to full sunlight (10⁵ R*/s). Rod single-photon detection is the price for slow, saturable kinetics.', enter() { scen(0, null, 11, { cone: true, win: 500 }); setTimeout(() => y && flash(300), 0); } },
      { t: 'Your turn', d: 'Try: a flash series (log slider), then a background of 10–1000 R*/s and compare with Ca²⁺ feedback off; reduce 11-<i>cis</i>-retinal to 10 % (vitamin A deficiency); disable GRK1/arrestin; switch to PDE6 loss-of-function, where cGMP and I<sub>CNG</sub> exceed normal (toxic Ca²⁺ overload in retinitis pigmentosa).', enter() { scen(0, null, 0, { cone: false }); } }
    ]);

    /* ---------- scene ---------- */
    let L = null, cg = null, lastKey = '';
    function layout() {
      L = T.layout(['V', 'G', 'R']); const H = L.sceneH, W = L.W; L.th = H < 300 ? 22 : 30; L.yP = H < 300 ? 66 : 82; L.yD = H - L.th - (H < 300 ? 46 : 58); L.yc = L.yP + L.th / 2; L.dc = L.yD + L.th / 2;
      L.cng = [0.16, 0.5, 0.84].map(f => f * W); L.nckx = 0.33 * W; L.rh = [0.2 * W, 0.78 * W]; L.pde = [0.5 * W, 0.63 * W]; L.gc = 0.9 * W;
      cg = T.cloud(W < 520 ? 30 : 56, SP.cg, W < 520 ? 5 : 6, () => [10, L.yP + L.th + 18, W - 10, L.yD - 14], 36); lastKey = L.key;
      gts.length = 0; for (let i = 0; i < 6; i++) gts.push({ hx: W * (0.3 + i * 0.04) - (i > 2 ? 0.02 * W : 0) + 0.02 * W, hy: L.yD - 9, x: 0, y: 0, st: 0, tm: 0, ax: 0, ay: 0, tgt: 0 }); gts.forEach(q => { q.x = q.hx; q.ay = q.hy - 10; q.ax = q.hx + 4; });
    }
    let accNa = 0, accCa = 0, accPd = 0;
    function updateAnim(dt) {
      const W = L.W, R = y[0], rate = Math.min(R, 3);
      cg.step(dt); const target = clamp(Math.round(y[2] / 1 * 28 * Math.min(1, 1)), 0, 34); // visible cGMP follows [cGMP]
      const k = Math.min(cg.n, Math.round(cg.n * clamp(y[2], 0, 1.4) / 1.4 * 1.2));
      cg.shown = lerp(cg.shown == null ? k : cg.shown, k, 0.15);
      accNa += dt * (2 + 9 * clamp(I, 0, 1.3)); while (accNa > 1) { accNa--; const c = L.cng[(Math.random() * 3) | 0], ca = Math.random() < 0.18; const op = I; if (Math.random() < clamp(op, 0, 1)) T.flow.add(ca ? 'ca' : 'na', [[c + rnd(-5, 5), L.yP - 26], [c, L.yc], [c + rnd(-9, 9), L.yP + L.th + 34]], 0.6, 6.2, 0, true); }
      accCa += dt * 3 * y[3]; while (accCa > 1) { accCa--; T.flow.add('ca', [[L.nckx, L.yP + L.th + 26], [L.nckx, L.yc], [L.nckx + rnd(-8, 8), L.yP - 26]], 0.7, 6, 0, true); }
      accPd += dt * clamp(y[1], 0, 14) * 1.6; while (accPd > 1) { accPd--; const q = cg.a[(Math.random() * cg.n) | 0], pe = L.pde[(Math.random() * 2) | 0]; T.flow.add(SP.gmp, [[q.x, q.y], [pe, L.yD - 22]], 0.55, 5.5, 0, true); if (cg.shown > 8 && Math.random() < 0.5) { q.x = rnd(40, W - 40); q.y = rnd(L.yP + L.th + 20, L.yD - 24); } }
      if (stage >= 3 || R > 0.1) { for (const q of gts) { q.tm += dt; if (q.st === 0) { if (rate > 0.05 && Math.random() < dt * 2.2 * rate) { q.st = 1; q.tm = 0; } } else if (q.st === 1) { q.x = lerp(q.hx, L.rh[0] + 30, sm(q.tm / 0.35)); if (q.tm > 0.5) { q.st = 2; q.tm = 0; q.tgt = (Math.random() * 2) | 0; q.ax = q.x; q.ay = q.hy - 10; } } else if (q.st === 2) { const u = sm(q.tm / 0.8); q.x = lerp(L.rh[0] + 30, q.hx, u); q.ax = lerp(L.rh[0] + 30, L.pde[q.tgt] - 6, u); q.ay = lerp(q.hy - 10, L.yD - 26, u) - Math.sin(u * Math.PI) * 16; if (q.tm > 0.9) { q.st = 3; q.tm = 0; } } else if (q.st === 3) { if (q.tm > 1.5) { q.st = 4; q.tm = 0; } } else if (q.st === 4) { const u = sm(q.tm / 0.6); q.ax = lerp(L.pde[q.tgt] - 6, q.hx + 4, u); q.ay = lerp(L.yD - 26, q.hy - 10, u); if (q.tm > 0.65) { q.st = 0; q.ax = q.hx + 4; q.ay = q.hy - 10; } } } }
      iso = lerp(iso, clamp(R, 0, 1), 0.2); T.flow.update(dt);
      for (let i = phot.length - 1; i >= 0; i--) { phot[i].u += dt / 0.5; if (phot[i].u > 1) phot.splice(i, 1); }
    }
    function rhodopsin(x, active, o) {
      const th = L.th, yc = L.dc, w = 40;
      g.save(); g.translate(x, yc);
      T.glow(0, 0, 44, '#ffd24a', 0.55 * active);
      for (let i = 0; i < 7; i++) { const cx = (i - 3) * 5.6; g.fillStyle = active > 0.5 ? '#ff8a6a' : '#c0527a'; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.9; draw.roundRect(g, cx - 2.3, -th / 2 - 7 - (i === 5 ? active * 3 : 0), 4.6, th + 14, 2.3); g.fill(); g.stroke(); }
      // retinal: 11-cis bent -> all-trans straight
      g.strokeStyle = active > 0.5 ? '#ff4a3a' : '#ffd24a'; g.lineWidth = 2; g.beginPath(); const kk = 7 * (1 - active); g.moveTo(-14, 4); g.lineTo(-7, 0); g.lineTo(0, -kk * 0.2 + 2); g.lineTo(4, -kk); g.lineTo(11, -kk * 0.2 - 2 * active); g.lineTo(16, -3 - 4 * active); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-14, 4, 2, 0, TAU); g.fill();
      // cytoplasmic cleft
      if (active > 0.1) { g.fillStyle = 'rgba(255,224,102,' + (0.6 * active) + ')'; g.beginPath(); g.moveTo(-6, -th / 2 - 7); g.lineTo(6, -th / 2 - 7); g.lineTo(0, -th / 2 + 2); g.fill(); }
      g.restore();
      T.pill(active > 0.5 ? 'R* (metarhodopsin II)' : 'Rhodopsin', x, L.yD + L.th + 18, active > 0.5 ? '#ff9a7a' : '#e08aaa', 10.5);
    }
    function drawCycle(t) {
      const W = L.W, H = L.sceneH, cx = [0.27 * W, 0.73 * W], ys = [0.2, 0.43, 0.68].map(f => 82 + f * (H - 120)), bw = Math.min(150, W * 0.42);
      g.save(); g.globalAlpha = 0.18; g.fillStyle = '#39e1ff'; draw.roundRect(g, 6, 54, W / 2 - 10, H - 60, 10); g.fill(); g.fillStyle = '#ffb04a'; draw.roundRect(g, W / 2 + 4, 54, W / 2 - 10, H - 60, 10); g.fill(); g.restore();
      T.txt('PHOTORECEPTOR OUTER SEGMENT', W * 0.27, 64, '#8fe8ff', W < 520 ? 8.5 : 10, 'center', { mono: true }); T.txt('RETINAL PIGMENT EPITHELIUM', W * 0.73, 64, '#ffcb8a', W < 520 ? 8.5 : 10, 'center', { mono: true });
      const nd = (x, yy, s, c) => { T.blob(x, yy, bw, 30, c + '55', 8, 1, c); T.txt(s, x, yy, '#fff', W < 520 ? 9.5 : 11.5, 'center', { bold: true }); };
      const n = [[cx[0], ys[0] + 8, '11-cis-retinal', '#ffd24a'], [cx[0], ys[1] + 8, 'all-trans-retinal', '#ff6a4a'], [cx[0], ys[2] + 8, 'all-trans-retinol', '#ff9a5a'], [cx[1], ys[2] + 8, 'retinyl ester', '#ffb070'], [cx[1], ys[1] + 8, '11-cis-retinol', '#c0c04a'], [cx[1], ys[0] + 8, '11-cis-retinal', '#ffd24a']];
      n.forEach(q => nd(q[0], q[1], q[2], q[3]));
      const edges = [[0, 1, 'photon (hν)  200 fs', 'l'], [1, 2, 'ABCA4 + RDH8/12 (NADPH)', 'l'], [2, 3, 'IRBP shuttle', 'm'], [3, 4, 'RPE65 isomerohydrolase', 'r'], [4, 5, 'RDH5 (NAD⁺)', 'r'], [5, 0, 'IRBP shuttle, regenerates rhodopsin', 'm']];
      edges.forEach((e, i) => { const a = n[e[0]], b = n[e[1]], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, hw = e[3] === 'm' ? bw / 2 + 2 : 0, hh = e[3] === 'm' ? 0 : 17; const x1 = a[0] + ux * hw + (e[3] === 'm' ? 0 : 0), y1 = a[1] + uy * hh, x2 = b[0] - ux * hw, y2 = b[1] - uy * hh; draw.arrow(g, x1, y1, x2, y2, '#8fe8ff', 1.8); T.txt(e[2], (a[0] + b[0]) / 2 + (e[3] === 'l' ? -4 : e[3] === 'r' ? 4 : 0), (a[1] + b[1]) / 2 + (e[3] === 'm' ? (i === 2 ? 16 : -16) : 0), '#d8f6ff', W < 520 ? 8.5 : 10, e[3] === 'l' ? 'right' : e[3] === 'r' ? 'left' : 'center', { bg: true }); if (e[3] === 'l') { } for (let k = 0; k < 2; k++) { const u = ((t * 0.3 + k * 0.5 + i * 0.17) % 1); draw.ion(g, lerp(x1, x2, u), lerp(y1, y2, u), { col: i === 0 ? '#ffd24a' : '#ff9a5a', sym: ' ' }, 4); } });
      T.pill('Vitamin A (retinol) from blood enters here', W * 0.73, H - 16, '#ffb04a', 10);
    }
    function drawScene(t) {
      const W = L.W, H = L.sceneH, th = L.th, yP = L.yP, yD = L.yD, io = clamp(I, 0, 1.5), op = clamp(io, 0, 1);
      T.txt('Vm ' + fmt(V, 1) + ' mV', 10, 16, '#39e1ff', W < 520 ? 17 : 21, 'left', { mono: true, bold: true });
      T.txt('t ' + fmt(tms, 0) + ' ms' + (paused ? ' · paused' : ''), W - 8, 12, paused ? '#ffd24a' : '#7fb2c4', 11, 'right', { mono: true });
      T.txt(S.cone ? 'CONE (cone opsin; fast shut-off, low gain)' : 'ROD (rhodopsin; high gain, slow)', 10, 36, S.cone ? '#ffcb8a' : '#9ad8ff', W < 520 ? 10 : 12, 'left', { bold: true });
      if (view === 'cycle') { drawCycle(t); return; }
      draw.membrane(g, 0, yP, W, th, { t, gaps: L.cng.map(x => [x, 19]).concat([[L.nckx, 21]]), shade: true, above: yP - 40, below: 40 });
      draw.membrane(g, 8, L.yD, W - 16, th, { t, gaps: L.rh.map(x => [x, 24]) });
      T.txt('EXTRACELLULAR (Na⁺ 145 mM, Ca²⁺ 1 mM)', 8, yP - 12, '#5ad8ff', 9, 'left', { mono: true, alpha: 0.8 }); T.txt('OUTER-SEGMENT PLASMA MEMBRANE', W - 8, yP + th + 11, '#6fb7d0', 9, 'right', { mono: true, alpha: 0.9 });
      T.txt('CYTOSOL (~3–5 µM cGMP)', 8, yP + th + 13, '#ffb04a', 9, 'left', { mono: true, alpha: 0.8 }); T.txt('DISC MEMBRANE', 10, yD + th + 12, '#6fb7d0', 9, 'left', { mono: true, alpha: 0.9 }); T.txt('disc lumen', W - 10, yD + th + 12, '#6a8a98', 9, 'right', { mono: true });
      // CNG channels
      L.cng.forEach((x, i) => { T.pore(x, L.yc, { th, open: op, gapMax: 8, col: '#4a90c8' }); if (i === 1) T.pill('CNG channel', x, yP - 12 - (W < 520 ? 2 : 0), '#7fc4ff', 10); const nb = Math.round(op * 3); for (let k = 0; k < 3; k++) { g.save(); g.globalAlpha = k < nb ? 1 : 0.18; draw.ion(g, x - 12 + k * 12, yP + th + 14, SP.cg, 4.2); g.restore(); } });
      draw.channel(g, L.nckx, L.yc, 'ncx', 'out', t, { th }); T.pill('NCKX', L.nckx, yP - 12, '#ff9a6a', 10);
      T.pill('GC / GCAP', L.gc, L.yD - 24 - 10, '#9aff9a', 9.5); T.blob(L.gc, L.yD - 8, 28, 16, '#3a9a5a', 5, 1); T.txt('GC', L.gc, L.yD - 8, '#fff', 8.5, 'center', { bold: true });
      // PDE6
      L.pde.forEach((x, i) => { const act = clamp(y[1] / (S.cone ? 3 : 4), 0, 1); T.glow(x, L.yD - 14, 34, '#ff9a4a', 0.5 * act); T.blob(x - 7, L.yD - 12, 20, 18, '#ff9a4a', 6); T.blob(x + 8, L.yD - 12, 16, 18, '#e07a2a', 6); const gy = -26 * act; T.blob(x - 4 + act * 10, L.yD - 26 + gy * 0.4 - 4 * act, 11, 8, '#9aa8b0', 3); T.blob(x + 8 + act * 14, L.yD - 26 - 6 * act, 10, 8, '#9aa8b0', 3); if (i === 0) T.pill('PDE6 (αβγ₂)', x, L.yD - 48, '#ffb06a', 10); });
      // cGMP
      const kk = Math.round(cg.shown == null ? cg.n : cg.shown); cg.draw(kk);
      // transducins
      gts.forEach((q, i) => { const gx = q.st === 1 || q.st === 2 ? q.x : q.hx; T.blob(gx, q.hy, 13, 11, '#2a8aa0', 4); const ax = q.st >= 2 && q.st <= 4 ? q.ax : (q.st === 1 ? q.x + 4 : q.hx + 4), ay = q.st >= 2 && q.st <= 4 ? q.ay : q.hy - 8; T.blob(ax, ay, 12, 10, q.st >= 2 && q.st <= 4 ? '#4ae0ff' : '#3ab0c8', 4); if (q.st >= 2 && q.st <= 4) draw.ion(g, ax + 6, ay - 7, SP.gtp, 4.5); });
      T.pill('Transducin (Gt)', W * 0.36, L.yD - 28 - (W < 520 ? 12 : 0), '#6adaf0', 10);
      rhodopsin(L.rh[0], iso, 0); rhodopsin(L.rh[1], 0, 1);
      // photons
      phot.forEach(p => { if (p.u < 0) return; const px = L.rh[0] + Math.sin(p.u * 30) * 3, py = lerp(H - 4, L.dc, sm(p.u)); g.save(); g.strokeStyle = '#fff2a0'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 18; k++) { const yy = py + k * 2, xx = px + Math.sin(k * 0.8 + t * 20) * 4 * (1 - k / 18); k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore(); draw.ion(g, px, py, { col: '#fff2a0', sym: 'hν' }, 7); });
      if (!phot.length) { T.txt('light (hν)', L.rh[0], H - 8, '#fff2a0', 9.5, 'center', { alpha: 0.7, mono: true }); }
      T.flow.draw();
      // glutamate release
      const rel = 1 / (1 + Math.exp(-(V + 53) / 4)), relN = rel / (1 / (1 + Math.exp(-(-40 + 53) / 4)));
      glu = relN * 100;
      T.txt('Glutamate release ' + glu.toFixed(0) + ' %', W - 8, 36, '#ffe066', W < 520 ? 10 : 12, 'right', { bold: true });
    }
    let glu = 100;
    reset(); layout();
    return {
      frame(dt, t) {
        if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout();
        if (!paused) { budget += dt * S.speed; if (budget > 80) budget = 80; advance(budget); budget = 0; }
        updateAnim(dt); drawScene(t);
        L.rects.forEach(r => PL[r.k].draw(g, r.x, r.y, r.w, r.h));
        rV.set(fmt(V, 1) + ' mV'); rI.set((I * 100).toFixed(0) + ' % of dark'); rGlu.set(glu.toFixed(0) + ' % of dark'); rPk.set(((1 - peak) * 100).toFixed(1) + ' % of current');
      },
      resize() { layout(); }
    };
  }
});

/* ======================= 2. HAIR-CELL MECHANOTRANSDUCTION ======================= */
CELL.register({
  id: 'haircell', group: 'Sensory transduction', title: 'Hair cells: mechanotransduction', level: 'core',
  summary: 'Stereocilia deflection stretches tip links, gating TMC1 MET channels; K⁺ from +80 mV endolymph depolarises the cell, drives Cav1.3 and ribbon-synapse glutamate release. Also tonotopy, adaptation, OHC prestin amplification, vestibular cells and ototoxicity.',
  refs: ['Kandel 6e ch.26', 'Purves 6e ch.13', 'Bear 4e ch.11', 'Fettiplace & Kim 2014', 'Hudspeth 2014'],
  build(ctx) {
    const T = tools(ctx), { g, ui, draw } = ctx;
    const S = { speed: 4, amp: 40, fl: 2.7, off: 0, adapt: true, tip: true, ep: 80, agm: false, prestin: true, level: 50, tilt: 0, view: 'bundle' };
    const Z = 0.1, X0 = Math.log(9) / Z, CM = 8, gM0 = 7, gL = 2.5, gKv = 14, EK = -85, TAU_A = 15;
    let y = [-58, 0], tms = 0, X = 0, Xeff = 0, Po = 0.1, Imet = 0, budget = 0, stepV = 0, stepEnd = 0, paused = false, lastP = -9, tox = 0, hold = null, stepsC = null, vs = 0, rate = 0, lastSp = 0;
    const PL = {}; let L = null, layoutKey = '', vesicles = [], accK = 0, accR = 0, phaseO = 0, ribbonT = 0;
    PL.V = ctx.plot({ title: 'Receptor potential', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 2.2 }], yMin: -90, yMax: -15, yUnit: 'mV', xUnit: 'ms', win: 20, lines: [{ y: -85, label: 'E_K −85', col: '#b48cff' }] });
    PL.I = ctx.plot({ title: 'MET current (inward)', series: [{ key: 'I', label: 'I_MET', col: '#ffb04a', w: 1.8 }, { key: 'P', label: 'Po×1000', col: '#7cffc9' }], yMin: -900, yMax: 1000, yUnit: 'pA | Po×10³', xUnit: 'ms', win: 20 });
    PL.X = ctx.plot({ title: 'Bundle deflection', series: [{ key: 'X', label: 'X', col: '#ffd24a', w: 1.8 }, { key: 'E', label: 'X − X_adapt', col: '#ff6bd8' }], yMin: -120, yMax: 120, yUnit: 'nm', xUnit: 'ms', win: 20, lines: [{ y: 0, col: '#6a8a98' }] });
    PL.OV = ctx.plot({ title: 'OHC membrane potential', series: [{ key: 'ov', label: 'Vm', col: '#39e1ff', w: 2 }], yMin: -85, yMax: -40, yUnit: 'mV', xUnit: 'ms', win: 10 });
    PL.OB = ctx.plot({ title: 'Basilar membrane displacement', series: [{ key: 'pas', label: 'passive', col: '#6a8a98' }, { key: 'act', label: 'with prestin', col: '#ffb04a', w: 2.2 }], yUnit: 'nm', xUnit: 'ms', win: 10 });
    PL.AF = ctx.plot({ title: 'Vestibular afferent firing', series: [{ key: 'r', label: 'spikes/s', col: '#7cffc9', w: 2.2 }, { key: 'tl', label: 'tilt×5', col: '#ffd24a' }], yMin: 0, yMax: 320, yUnit: 'spikes/s', xUnit: 's', win: 6 });
    const stim = t => S.off + (t < stepEnd ? stepV : 0) + S.amp * Math.sin(TAU * Math.pow(10, S.fl) * t / 1000);
    const vTilt = () => S.tilt * 3;
    function model(h) {
      if (S.view === 'vest' && S.auto) S.tilt = 25 * Math.sin(TAU * tms / 3000);
      X = S.view === 'vest' ? vTilt() : stim(tms); Xeff = X - (S.adapt ? y[1] : 0); const gM = gM0 * (S.agm ? 0.4 : 1);
      Po = S.tip ? 1 / (1 + Math.exp(-Z * (Xeff - X0))) : 0; Imet = gM * Po * (y[0] - S.ep);
      const IL = gL * (y[0] - EK), IK = gKv / (1 + Math.exp(-(y[0] + 35) / 9)) * (y[0] - EK);
      y[0] += -(Imet + IL + IK) / CM * h; y[1] += S.adapt ? (0.9 * X - y[1]) / TAU_A * h : 0; if (S.agm && S.tip) tox = Math.min(1, tox + h * 0.00004 * Po); tms += h;
    }
    const prestinG = () => S.prestin ? 45 * (1 - clamp((S.level - 20) / 70, 0, 1)) : 0;
    function pushAll() {
      const win = PL.V.win || 20, dtp = Math.max(0.05, (S.view === 'vest' ? 6000 : (S.view === 'ohc' ? 10 : 20)) / 500);
      if (tms - lastP < dtp) return; lastP = tms;
      if (S.view === 'vest') { const tt = tms / 1000; PL.AF.push(tt, { r: rate, tl: S.tilt * 5 + 160 }); return; }
      PL.V.push(tms, { V: y[0] }); PL.I.push(tms, { I: Imet, P: Po * 1000 }); PL.X.push(tms, { X, E: Xeff });
      const f = Math.pow(10, S.fl), A = 10 * Math.pow(10, (S.level - 40) / 20) * 0.01 * 100; const px = 0.001 * Math.pow(10, S.level / 20), ax = px * Math.pow(10, prestinG() / 20), ph = Math.sin(TAU * f * tms / 1000);
      PL.OV.push(tms, { ov: -62 + 10 * Math.min(1, 0.4 + 0.3 * (S.level / 40)) * ph * (S.prestin ? 1.2 : 1) }); PL.OB.push(tms, { pas: Math.min(40, px) * ph, act: Math.min(40, ax) * ph });
    }
    function resetSim() { y = [-58, 0]; for (let i = 0; i < 3000; i++) { X = S.view === 'vest' ? vTilt() : 0; Xeff = X - y[1]; Po = S.tip ? 1 / (1 + Math.exp(-Z * (Xeff - X0))) : 0; const gM = gM0 * (S.agm ? 0.4 : 1), I = gM * Po * (y[0] - S.ep) + gL * (y[0] - EK) + gKv / (1 + Math.exp(-(y[0] + 35) / 9)) * (y[0] - EK); y[0] -= I / CM * 0.05; y[1] += S.adapt ? (0.9 * X - y[1]) / TAU_A * 0.05 : 0; } tms = 0; stepEnd = 0; lastP = -9; for (const k in PL) PL[k].clear(); tox = 0; paused = false; tPause && tPause.set(false, true); hold = null; }
    function advance(ms) { let left = ms, n = 0; while (left > 1e-6 && n++ < 600) { const h = Math.min(S.view === 'vest' ? 0.2 : 0.02, left); left -= h; model(h); const pr = clamp(1 / (1 + Math.exp(-(y[0] + 42) / 5)), 0, 1); rate = clamp(90 + 4.2 * (y[0] + 57), 0, 350); pushAll(); if (hold != null && tms >= hold) { paused = true; tPause.set(true, true); hold = null; break; } } }
    function setView(v) { S.view = v; layoutKey = ''; if (v !== 'vest') { S.auto = false; if (typeof tAuto !== 'undefined') tAuto.set(false, true); } }

    /* ---------- controls ---------- */
    const sAmp = ui.slider('Tone amplitude', 0, 120, 1, S.amp, v => S.amp = v, 'nm');
    const sFl = ui.slider('Tone frequency', 1.3, 4.3, 0.05, S.fl, v => { S.fl = v; }, 'log₁₀ Hz');
    const sOff = ui.slider('Static deflection', -80, 100, 1, S.off, v => S.off = v, 'nm');
    ui.button('Step +80 nm', () => { stepV = 80; stepEnd = tms + 40; resume(); });
    ui.button('Step −80 nm', () => { stepV = -80; stepEnd = tms + 40; resume(); });
    ui.button('Reset', () => { resetSim(); stepsC && stepsC.go(0); });
    const tTip = ui.toggle('Tip links intact', true, v => { S.tip = v; });
    const tAd = ui.toggle('Adaptation (Myo1c, Ca²⁺)', true, v => { S.adapt = v; });
    const tAg = ui.toggle('Aminoglycoside (gentamicin)', false, v => { S.agm = v; });
    const sEp = ui.slider('Endocochlear potential', 0, 100, 1, S.ep, v => S.ep = v, 'mV');
    const tPr = ui.toggle('Prestin (OHC amplifier)', true, v => S.prestin = v);
    const sLv = ui.slider('Sound level', 0, 100, 1, S.level, v => S.level = v, 'dB SPL');
    const sTilt = ui.slider('Head tilt (vestibular)', -30, 30, 1, S.tilt, v => S.tilt = v, '°');
    const sSp = ui.slider('Slow motion', 0.5, 600, 0.5, S.speed, v => S.speed = v, 'ms/s');
    const tAuto = ui.toggle('Auto head tilt (vestibular)', false, v => { S.auto = v; });
    const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
    const rF = ui.readout('Tone'), rPo = ui.readout('MET open probability'), rV = ui.readout('Receptor potential'), rR = ui.readout('Ribbon release'), rG = ui.readout('Amplifier gain');
    function resume() { if (paused) { paused = false; tPause.set(false, true); } hold = null; }
    ctx.text(`<p><b>Mechanoelectrical transduction.</b> Each hair cell carries a bundle of ~20–300 <b>stereocilia</b> (actin-filled microvilli) arranged in a staircase. Adjacent stereocilia are joined by <b>tip links</b>: a <b>cadherin-23</b> (upper, ~27 EC repeats) and <b>protocadherin-15</b> (lower, 11 EC repeats) filament that meet in a "handshake". The lower end gates a <b>MET channel</b> (TMC1/TMC2 pore with TMIE, LHFPL5 and CIB2) at the tip of the shorter stereocilium. Deflection toward the tallest row (positive) stretches the link (gating spring; ~1 pN per channel) and opens the channel within ~10 µs. Deflection the other way closes channels that are open at rest (~10 %).</p>
<p class="eq">P<sub>o</sub> = 1 / (1 + exp[−z(X − X<sub>a</sub> − X<sub>0</sub>)]) · I<sub>MET</sub> = g<sub>MET</sub> P<sub>o</sub> (V<sub>m</sub> − E<sub>P</sub>) · C dV/dt = −I<sub>MET</sub> − I<sub>K</sub> − I<sub>Kv</sub></p>
<p>The channel is a non-selective cation channel (P<sub>Ca</sub>/P<sub>Na</sub> ≈ 5) but <b>K⁺ carries most current</b> because endolymph is high K⁺ (~150 mM) with +80 mV endocochlear potential (stria vascularis, Kir4.1/KCNQ1-KCNE1); with V<sub>m</sub> ≈ −55 mV the driving force is ~135 mV. Depolarisation opens basolateral Cav1.3 and a <b>ribbon synapse</b> releases glutamate (graded, up to hundreds of vesicles/s) onto type I spiral ganglion afferents. Ca²⁺ entering the tip drives <b>fast adaptation</b> (ms) and Myo1c/Myo7a climbing of the plaque (slow adaptation, 10–50 ms), resetting X<sub>0</sub> so the cell stays sensitive.</p>
<p><b>Tonotopy and amplification.</b> The basilar membrane is stiff and narrow at the base (20 kHz) and floppy and wide at the apex (20 Hz). Greenwood: f = 165.4(10<sup>2.1x</sup> − 0.88) Hz, x = fraction of length from the apex. <b>Outer hair cells</b> (3 rows, ~12 000 cells) change length with membrane potential via <b>prestin</b> (SLC26A5; depolarisation shortens, hyperpolarisation lengthens), feeding energy back into the travelling wave: 40–60 dB gain at low levels (compressive), sharp tuning, and otoacoustic emissions.</p>
<div class="clin"><b>Clinical.</b> <b>Aminoglycosides</b> (gentamicin, kanamycin) and cisplatin enter hair cells through the MET channel, generate mitochondrial ROS and kill hair cells (high-frequency loss first). <b>Loop diuretics</b> (furosemide) transiently lower the endocochlear potential via NKCC1 in stria. Genetic deafness: <b>GJB2</b> (connexin-26; ~50 % of recessive non-syndromic loss, K⁺ recycling), <b>TMC1</b> (DFNB7/11, DFNA36), <b>MYO7A / CDH23 / PCDH15 / USH1C</b> (Usher syndrome: deafness plus retinitis pigmentosa), <b>OTOF</b> (otoferlin; auditory neuropathy at the ribbon synapse), <b>SLC26A4</b> (Pendred). Noise damages stereocilia and tip links; cochlear implants bypass the hair cells by stimulating spiral ganglion neurons. <b>BPPV</b> arises from otoconia displaced into the semicircular canals.</div>`);

    stepsC = ctx.steps([
      { t: 'Cochlea and tonotopy', d: 'Sound enters at the <b>oval window</b> (stapes footplate) and sets up a <b>travelling wave</b> on the basilar membrane. Its stiffness falls ~10⁴-fold from base to apex, so each frequency has a place of maximal vibration: base 20 kHz, apex 20 Hz (human length ~35 mm). Move the frequency slider: the peak shifts as a log-frequency map (Greenwood function).', enter() { resetSim(); setView('cochlea'); S.fl = 3; sFl.set(3, true); } },
      { t: 'Organ of Corti: the hair cell at the peak', d: 'Resting on the basilar membrane are one row of <b>inner hair cells</b> (~3500; the true sensors, 95 % of afferent fibres) and three rows of <b>outer hair cells</b> (~12 000; amplifiers). Stereocilia tips of OHCs touch the tectorial membrane; shear between the tectorial membrane and reticular lamina deflects bundles by ~1 nm at threshold (0 dB SPL), 100 nm at the pain threshold.', enter() { resetSim(); setView('bundle'); S.amp = 0; sAmp.set(0, true); S.off = 0; sOff.set(0, true); } },
      { t: 'Rest: tip links under tension', d: 'At rest, tip links (CDH23·PCDH15) hold ~10 % of MET channels open. Bundle sits in a K⁺-rich <b>endolymph (≈ 150 mM K⁺, +80 mV)</b> while the cell body (perilymph side, 4 mM K⁺) is at −55 to −60 mV: a ~135 mV driving force pulls K⁺ <b>in</b> and keeps a small standing current (~ −70 pA). Cochlea needs no Na⁺ gradient for transduction: this is a battery (stria vascularis) rather than a pump-driven gradient.', enter() { resetSim(); setView('bundle'); S.amp = 0; sAmp.set(0, true); S.off = 0; sOff.set(0, true); hold = 60; resume(); } },
      { t: 'Deflect toward the tall row: channels open', d: 'Pushing the bundle <b>toward the tallest stereocilia</b> stretches the tip links, which pull the MET channel gates open (gating-spring model; z ≈ 0.1 nm⁻¹, ~1 nm of tip movement opens most channels). Response is fast (≈ 10 µs) so hair cells can follow tones up to ~kHz. Here a +80 nm step: Po rises from 0.1 to near 1, I<sub>MET</sub> reaches ~ −600 pA.', enter() { resetSim(); setView('bundle'); S.amp = 0; sAmp.set(0, true); stepV = 80; stepEnd = 80; sOff.set(0, true); S.off = 0; hold = 15; } },
      { t: 'K⁺ influx and the receptor potential', d: 'K⁺ (and ~10–15 % Ca²⁺) flows in via the MET channel at the stereocilia tips and the cell <b>depolarises</b> from −55 mV toward −30 mV (graded <i>receptor potential</i>); bundle deflection in the other direction closes channels and hyperpolarises. The membrane RC (≈ 0.3–1 ms) plus the fast K⁺ conductance g<sub>K,f</sub> low-pass filter the AC component above ~1 kHz while the DC component remains (phase locking to ~3–4 kHz is the neural limit).', enter() { resetSim(); setView('bundle'); S.amp = 60; sAmp.set(60, true); S.fl = 2.5; sFl.set(2.5, true); S.off = 0; sOff.set(0, true); sSp.set(3, true); S.speed = 3; } },
      { t: 'Cav1.3 and the ribbon synapse', d: 'Depolarisation opens <b>Cav1.3</b> L-type channels clustered under the <b>ribbon</b> (RIBEYE scaffold; each ribbon tethers ~10–20 vesicles). Ca²⁺ nanodomains trigger exocytosis via <b>otoferlin</b> (the Ca²⁺ sensor; synaptotagmin is not used) and glutamate spills onto AMPA receptors of the type I afferent (up to ~100s of vesicles/s, spontaneous rate 0.5–100 spikes/s). Release is graded, not all-or-none, and it supports sustained, phase-locked transmission.', enter() { resetSim(); setView('bundle'); S.amp = 70; sAmp.set(70, true); S.fl = 2.3; sFl.set(2.3, true); S.off = 20; sOff.set(20, true); S.speed = 3; sSp.set(3, true); } },
      { t: 'Adaptation', d: 'Under a sustained step the response <b>declines</b> within milliseconds: Ca²⁺ entering through the MET channel binds near the channel (calmodulin/CIB2) and promotes closure (fast, ~0.3–1 ms) and myosin-1c / myosin-7a motors slip down the stereocilium wall, relaxing the tip link (slow, 10–50 ms). X<sub>a</sub> follows the stimulus (pink curve) so P<sub>o</sub> returns toward 10 %, restoring sensitivity: the cell reports <b>changes</b>, not the standing offset. Toggle adaptation off to see a sustained current.', enter() { resetSim(); setView('bundle'); S.amp = 0; sAmp.set(0, true); S.off = 0; sOff.set(0, true); stepV = 80; stepEnd = 60; S.speed = 5; sSp.set(5, true); PL.V.set('win', 60); PL.I.set('win', 60); PL.X.set('win', 60); } },
      { t: 'Outer hair cells: prestin electromotility', d: 'OHC lateral walls are packed with <b>prestin</b> (SLC26A5), an anion-binding motor (Cl⁻/HCO₃⁻ as extrinsic voltage sensor, ~10⁶ µm⁻² area-density) that changes surface area with Vm: <b>depolarisation shortens</b> the cell, hyperpolarisation lengthens it, by up to ~4 % at >20 kHz rates (no ATP). This feeds energy back into the basilar membrane, amplifying low-level sounds ~100-fold (40 dB) and sharpening tuning, with compression at high levels. Move the sound level slider and toggle prestin.', enter() { resetSim(); setView('ohc'); S.fl = 3; sFl.set(3, true); S.speed = 4; sSp.set(4, true); S.level = 35; sLv.set(35, true); PL.OV.set('win', 10); PL.OB.set('win', 10); } },
      { t: 'Vestibular hair cells', d: 'Utricle and saccule macula hair cells (type I with calyx endings, type II with bouton) carry a bundle with one true <b>kinocilium</b> at the tall edge. Dense <b>otoconia</b> (CaCO₃ crystals on a gelatinous layer) shear the bundle during head tilt or linear acceleration. Same MET physics: shear toward the kinocilium depolarises and raises afferent firing above its ~90 spikes/s resting rate, the opposite direction lowers it. The striola reverses polarity; semicircular canal cupula movement uses the same mechanism for rotation.', enter() { resetSim(); setView('vest'); S.tilt = 0; sTilt.set(0, true); S.speed = 500; sSp.set(500, true); S.auto = true; tAuto.set(true, true); } },
      { t: 'Ototoxicity and deafness genes', d: 'Aminoglycosides permeate the MET channel (and block it at high concentration), accumulate in the cell, and trigger ROS-mediated death; base outer hair cells die first (high-frequency loss). <b>Loop diuretics</b> and ischaemia reduce the endocochlear potential. <b>Tip-link or MET mutations</b> (CDH23, PCDH15, TMC1, LHFPL5) abolish transduction: deflection no longer changes Po. Try the toggles: tip links off, gentamicin, EP dropped to 20 mV.', enter() { resetSim(); setView('bundle'); S.amp = 60; sAmp.set(60, true); S.fl = 2.5; sFl.set(2.5, true); S.speed = 3; sSp.set(3, true); tAg.set(true, true); S.agm = true; tAd.set(true, true); } }
    ]);

    /* ---------- scene geometry ---------- */
    function layout() {
      const keys = S.view === 'ohc' ? ['OV', 'OB'] : S.view === 'cochlea' ? ['OB', 'OV'] : S.view === 'vest' ? ['AF'] : ['V', 'I', 'X'];
      L = T.layout(keys); layoutKey = S.view + L.key;
      vesicles = []; for (let i = 0; i < 8; i++) vesicles.push({ s: 0, u: 0, k: i });
    }
    const f_hz = () => Math.pow(10, S.fl);
    const xOfF = f => clamp(Math.log10(f / 165.4 + 0.88) / 2.1, 0, 1); // 0 apex ... 1 base
    function drawCochlea(t) {
      const W = L.W, H = L.sceneH, x0 = W * 0.08, x1 = W * 0.95, yc = H * 0.56, bp = 1 - xOfF(f_hz()), f = f_hz();
      T.txt('COCHLEA (uncoiled): base to apex', 10, 16, '#8fe8ff', W < 520 ? 10.5 : 12, 'left', { bold: true });
      const bw = b => (0.05 + 0.2 * b) * H * 0.5; // half width
      // scalae
      g.save(); g.strokeStyle = 'rgba(111,183,208,.7)'; g.lineWidth = 1.5; g.fillStyle = 'rgba(57,225,255,.06)';
      g.beginPath(); g.moveTo(x0, yc - H * 0.3); g.lineTo(x1, yc - H * 0.3 + 6); g.lineTo(x1, yc + H * 0.3 - 6); g.lineTo(x0, yc + H * 0.3); g.closePath(); g.fill(); g.stroke(); g.restore();
      T.txt('scala vestibuli (perilymph)', W * 0.5, yc - H * 0.27, '#6a9cb8', 9.5, 'center', { mono: true }); T.txt('scala tympani (perilymph)', W * 0.5, yc + H * 0.27, '#6a9cb8', 9.5, 'center', { mono: true }); T.txt('scala media (endolymph, +80 mV)', W * 0.5, yc - H * 0.14, '#ffcb8a', 9, 'center', { mono: true, alpha: 0.9 });
      // basilar membrane tapered band coloured by stiffness
      const N = 70; const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#ff6a6a'); gr.addColorStop(0.5, '#e0c050'); gr.addColorStop(1, '#5aa0ff');
      const w0 = 8, w1 = 22; g.fillStyle = gr; g.globalAlpha = 0.5; g.beginPath(); for (let i = 0; i <= N; i++) { const b = i / N, xx = lerp(x0 + 24, x1 - 4, b); const hw = lerp(w0, w1, b); i ? g.lineTo(xx, yc - hw) : g.moveTo(xx, yc - hw); } for (let i = N; i >= 0; i--) { const b = i / N, xx = lerp(x0 + 24, x1 - 4, b); g.lineTo(xx, yc + lerp(w0, w1, b)); } g.fill(); g.globalAlpha = 1;
      // travelling wave
      const om = TAU * 1.1 * (0.4 + 0.15 * Math.log10(f)), amp = H * 0.2, act = S.prestin ? 3.2 : 1;
      const env = (b, a) => { const d = b - bp; const pas = d <= 0 ? Math.exp(-Math.pow(-d / 0.3, 2)) : Math.exp(-Math.pow(d / 0.045, 2)); return pas * (1 + (a - 1) * Math.exp(-Math.pow(d / 0.05, 2))) / a; };
      g.save(); g.lineWidth = 2.5; g.strokeStyle = '#39e1ff'; g.beginPath(); for (let i = 0; i <= N; i++) { const b = i / N, xx = lerp(x0 + 24, x1 - 4, b), ph = 8 * Math.pow(Math.min(b / Math.max(bp, 0.05), 1.3), 1.4); const yy = yc + env(b, act) * amp * Math.sin(om * t - ph); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
      g.setLineDash([4, 4]); g.lineWidth = 1; g.strokeStyle = '#ffd24a'; for (const sg of [-1, 1]) { g.beginPath(); for (let i = 0; i <= N; i++) { const b = i / N, xx = lerp(x0 + 24, x1 - 4, b), yy = yc + sg * env(b, act) * amp; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } g.setLineDash([]); g.restore();
      // oval window + stapes
      const sx = Math.sin(om * t) * 3; T.blob(x0 + 8 + sx, yc - H * 0.15, 12, 36, '#c0c8d0', 4); T.txt('stapes / oval window', x0 + 2, yc - H * 0.36 + 2, '#c0c8d0', 9.5, 'left', { mono: true, bg: true }); T.blob(x0 + 8, yc + H * 0.17, 8, 20, '#7a8a96', 3); T.txt('round window', x0 + 12, yc + H * 0.38, '#8a9aa6', 9, 'left', { mono: true });
      // frequency ticks
      const fs = W < 520 ? [20000, 5000, 1000, 200, 20] : [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 20];
      fs.forEach(ff => { const b = 1 - xOfF(ff), xx = lerp(x0 + 24, x1 - 4, b); g.strokeStyle = '#8fc4d6'; g.lineWidth = 1; g.beginPath(); g.moveTo(xx, yc + 22); g.lineTo(xx, yc + 28); g.stroke(); T.txt(ff >= 1000 ? (ff / 1000) + 'k' : String(ff), xx, yc + 36, '#8fc4d6', 9.5, 'center', { mono: true }); });
      T.txt('Hz (Greenwood map)', x1 - 4, yc + 50, '#8fc4d6', 9, 'right', { mono: true });
      // peak marker
      const px = lerp(x0 + 24, x1 - 4, bp); g.strokeStyle = '#ffd24a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, yc - amp * 1.3); g.lineTo(px, yc - amp * 1.7); g.stroke(); draw.arrow(g, px, yc - amp * 1.9, px, yc - amp * 1.3, '#ffd24a', 1.6);
      T.pill(Math.round(f) + ' Hz peaks ' + (bp * 35).toFixed(1) + ' mm from base', clamp(px, 100, W - 100), yc - amp * 2.0 - 6, '#ffd24a', 10.5);
      // gradient labels
      T.txt('stiff, narrow (high f)', x0 + 24, H - 8, '#ff9a8a', 9.5, 'left', { mono: true }); T.txt('floppy, wide (low f)', x1 - 4, H - 8, '#8ab4ff', 9.5, 'right', { mono: true });
    }
    // zoom inset showing the tip-link molecular complex
    function drawInset(cx, cy, R, op, t) {
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = 'rgba(4,16,24,.92)'; g.fill(); g.strokeStyle = 'rgba(57,225,255,.5)'; g.lineWidth = 1.5; g.stroke(); g.clip();
      const f = R / 70, u = (a, b) => [cx + a * f, cy + b * f];
      // shorter stereocilium tip (bottom) and taller neighbour wall (top-right)
      g.fillStyle = '#2a4a5a'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 3 * f; g.beginPath(); g.moveTo(...u(-70, 78)); g.lineTo(...u(-70, 38)); g.quadraticCurveTo(...u(-70, 26), ...u(-44, 26)); g.lineTo(...u(-6, 26)); g.quadraticCurveTo(...u(14, 26), ...u(14, 40)); g.lineTo(...u(14, 78)); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(...u(40, -70)); g.lineTo(...u(40, -34)); g.lineTo(...u(76, -34)); g.lineTo(...u(76, -70)); g.closePath(); g.fill(); g.stroke();
      T.txt('shorter stereocilium tip', cx - 52 * f, cy + 62 * f, '#9ad8ff', 8.5 + f, 'center', { alpha: 0.9 }); T.txt('taller neighbour', cx + 58 * f, cy - 50 * f, '#9ad8ff', 8.5 + f, 'center', { alpha: 0.9 });
      // tip link: PCDH15 (lower) + CDH23 (upper) with handshake
      const a = u(-18, 22), b = u(42, -30), mid = u(12, -4); g.strokeStyle = '#ffd24a'; g.lineWidth = 3 * f; g.globalAlpha = 0.5 + 0.5 * op; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(mid[0], mid[1]); g.stroke(); g.strokeStyle = '#ff9ad0'; g.beginPath(); g.moveTo(mid[0], mid[1]); g.lineTo(b[0], b[1]); g.stroke(); g.globalAlpha = 1;
      for (let k = 0; k < 5; k++) { const q = k / 4; const p1 = [lerp(a[0], mid[0], q), lerp(a[1], mid[1], q)], p2 = [lerp(mid[0], b[0], q), lerp(mid[1], b[1], q)]; g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(p1[0], p1[1], 2.4 * f, 0, TAU); g.fill(); g.fillStyle = '#ff9ad0'; g.beginPath(); g.arc(p2[0], p2[1], 2.4 * f, 0, TAU); g.fill(); }
      draw.ion(g, mid[0], mid[1], { col: '#ffffff', sym: ' ' }, 3.2 * f);
      // MET channel complex at lower end
      const gap = lerp(2, 12, op) * f; [-1, 1].forEach(s => T.blob(cx - 18 * f + s * (gap + 7 * f), cy + 34 * f, 14 * f, 34 * f, '#4a90c8', 4)); T.blob(cx - 18 * f, cy + 52 * f, 40 * f, 8 * f, '#2a6aa0', 3);
      // upper insertion plaque with myosin motor
      T.blob(cx + 54 * f, cy - 30 * f, 34 * f, 10 * f, '#9a6ad0', 3); T.blob(cx + 60 * f, cy - 14 * f, 28 * f, 10 * f, '#d08a4a', 3);
      T.txt('Myo1c', cx + 60 * f, cy - 14 * f, '#fff', 8 + f * 0.6, 'center', { bold: true });
      draw.arrow(g, cx + 60 * f, cy - 5 * f, cx + 60 * f, cy + 6 * f, '#ffb04a', 1.3);
      for (let i = 0; i < 3; i++) draw.ion(g, cx - 18 * f + Math.sin(t * 3 + i * 2) * 4 * f, lerp(cy - 44 * f, cy + 50 * f, ((t * 0.7 + i / 3) % 1)), 'k', 4.6 * f * (op > 0.3 ? 1 : 0.0001));
      g.restore();
      const sm2 = R < 60;
      T.pill('PCDH15', cx - 22 * f, cy - 2 * f, '#ffd24a', sm2 ? 8.5 : 9.5); T.pill('CDH23', cx + 30 * f, cy - 46 * f, '#ff9ad0', sm2 ? 8.5 : 9.5); T.pill('TMC1+TMIE\nLHFPL5', cx - 18 * f - 2, cy + 70 * f, '#7fc4ff', sm2 ? 8 : 9);
    }
    function drawBundle(t) {
      const W = L.W, H = L.sceneH, th = clamp(Math.round(H * 0.012 + 4), 4, 7), yS = H * 0.58, wide = W >= 560, bx = wide ? W * 0.1 : W * 0.07, dx = wide ? 46 : 30, hs = [0.17 * H, 0.26 * H, 0.35 * H], X0v = bx + 20, ang = clamp(X / 100, -1.2, 1.2) * 0.3;
      T.txt('Vm ' + fmt(y[0], 1) + ' mV', 10, 16, '#39e1ff', W < 520 ? 17 : 21, 'left', { mono: true, bold: true });
      T.txt('t ' + tms.toFixed(1) + ' ms' + (paused ? ' · paused' : ''), W - 8, 12, paused ? '#ffd24a' : '#7fb2c4', 11, 'right', { mono: true });
      // endolymph / tectorial membrane
      const gr = g.createLinearGradient(0, 40, 0, yS); gr.addColorStop(0, 'rgba(180,140,255,.0)'); gr.addColorStop(1, 'rgba(180,140,255,.16)'); g.fillStyle = gr; g.fillRect(0, 40, W, yS - 40);
      T.txt('ENDOLYMPH · K⁺ 150 mM · +' + Math.round(S.ep) + ' mV (EP)', bx + 2 * dx + 40, yS - 10, '#c8a8ff', 9.5, 'left', { mono: true });
      // cell body (rounded) + cuticular plate
      const cx0 = bx - 22, cx1 = bx + 2 * dx + 40;
      g.save(); g.fillStyle = 'rgba(42,74,90,.35)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2.2; draw.roundRect(g, cx0, yS, cx1 - cx0, H - yS - 6, 20); g.fill(); g.stroke(); g.fillStyle = '#4a6a7a'; g.fillRect(cx0 + 6, yS - 3, cx1 - cx0 - 12, 7); g.restore();
      T.txt('inner hair cell\n(' + (S.ep ? 'Vm ' + fmt(y[0], 0) + ' mV' : '') + ')', (cx0 + cx1) / 2, yS + 22, '#d8f6ff', 10, 'center', { mono: true });
      T.txt('cuticular plate', cx0 - 2, yS - 10, '#8aa4b2', 8.5, 'right', { mono: true, alpha: 0.0 });
      // stereocilia
      const ps = [];
      for (let i = 0; i < 3; i++) { const bxx = X0v + i * dx, u = [Math.sin(ang), -Math.cos(ang)]; ps.push({ bx: bxx, tip: [bxx + u[0] * hs[i], yS + u[1] * hs[i]], u }); g.save(); g.translate(bxx, yS); g.rotate(ang); g.fillStyle = 'rgba(120,170,200,.35)'; g.strokeStyle = '#8fd0f0'; g.lineWidth = 1.5; draw.roundRect(g, -7, -hs[i], 14, hs[i], 6); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.15)'; for (let k = -2; k <= 2; k += 2) { g.beginPath(); g.moveTo(k * 1.4, -hs[i] + 6); g.lineTo(k * 1.4, -2); g.stroke(); } g.restore(); }
      T.txt('stereocilia', ps[2].tip[0] + 12, ps[2].tip[1] + 14, '#8fd0f0', 9.5, 'left', { mono: true, alpha: 0.9 });
      // tip links and MET channels
      const opn = S.tip ? Po : 0, ell = 20;
      for (let i = 0; i < 2; i++) { const p1 = ps[i].tip, u = ps[i + 1].u, p2 = [ps[i + 1].bx + u[0] * (hs[i] + ell), yS + u[1] * (hs[i] + ell)]; const tens = S.tip ? clamp(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / Math.hypot(dx, ell), 0.8, 1.3) : 0; g.save(); g.strokeStyle = S.tip ? (opn > 0.5 ? '#ffe066' : '#d8b44a') : '#5a6a74'; g.lineWidth = 2.2; g.setLineDash(S.tip ? [] : [3, 5]); g.beginPath(); g.moveTo(p1[0], p1[1]); const mx = (p1[0] + p2[0]) / 2 + 3 * (1.3 - tens) * 8, my = (p1[1] + p2[1]) / 2; g.quadraticCurveTo(mx, my, p2[0], p2[1]); g.stroke(); g.restore();
        const gp = lerp(1.2, 5, opn); T.blob(p1[0] - gp - 2.5, p1[1] + 5, 5, 12, '#4a90c8', 2); T.blob(p1[0] + gp + 2.5, p1[1] + 5, 5, 12, '#4a90c8', 2); }
      T.pill('tip links', ps[0].tip[0] + dx * 0.55, ps[0].tip[1] - 4 - 12, '#ffd24a', 9.5);
      { const ay = Math.max(yS - hs[2] - 18, 62); draw.arrow(g, X0v - 12, ay, X0v + 2 * dx + 18, ay, '#7cffc9', 1.4); T.txt('(+) excitatory direction', X0v + dx, ay - 11, '#7cffc9', 9.5, 'center', { mono: true }); }
      // K+ flux
      const rate = Math.abs(Imet) / 750 * 16 * clamp(S.ep / 80, 0.1, 1.5) * (S.tip ? 1 : 0);
      accK += (0.3 + rate) * ctx.dtv; while (accK > 1) { accK--; const i = (Math.random() * 2) | 0, p = ps[i].tip; const ca = Math.random() < 0.12; T.flow.add(ca ? 'ca' : 'k', [[p[0] + rnd(-6, 6), p[1] - 48], [p[0], p[1] + 4], [ps[i].bx, yS + 14], [ps[i].bx + rnd(-10, 14), yS + 54]], 1.0, 6.2, 0, true); }
      // ribbon synapse (right side of the cell)
      const ryc = yS + (H - yS) * 0.55, rx = cx1, vc = Math.min(1, Math.max(0, 1 / (1 + Math.exp(-(y[0] + 42) / 5))));
      g.save(); g.fillStyle = 'rgba(255,176,74,.12)'; g.strokeStyle = '#ffb04a'; g.lineWidth = 1.5; draw.roundRect(g, rx + 4, ryc - 34, Math.min(70, W - rx - 14), 68, 12); g.fill(); g.stroke(); g.restore();
      const cavOpen = vc > 0.3 ? 1 : vc * 2; g.save(); g.translate(cx1, ryc + 26); g.rotate(Math.PI / 2); draw.channel(g, 0, 0, 'cav', cavOpen > 0.5 ? 'open' : 'closed', t, { th: 8, scale: 0.55, gate: cavOpen }); g.restore();
      T.txt('Cav1.3', cx1 - 24, ryc + 34, '#7cffc9', 9.5, 'right', { bold: true });
      g.fillStyle = '#d0a060'; draw.roundRect(g, rx - 16, ryc - 22, 9, 40, 3); g.fill(); T.txt('ribbon', rx - 28, ryc - 12, '#e0b070', 9.5, 'right', { mono: true });
      ribbonT += ctx.dtv; const lam = 0.6 + 14 * vc; if (Math.random() < lam * ctx.dtv) { const v = vesicles.find(q => q.s === 0); if (v) { v.s = 1; v.u = 0; } }
      vesicles.forEach((v, i) => { const hx = rx - 16 - 10 - (i % 2) * 10, hy = ryc - 16 + Math.floor(i / 2) * 11 + (i % 2) * 4; if (v.s === 0) draw.vesicle(g, hx, hy, 4.5, '#ffe066', {}); else { v.u += ctx.dtv / 0.25; const e = sm(v.u); draw.vesicle(g, lerp(hx, rx + 1, e), lerp(hy, ryc + (i - 4) * 3, e), 4.5, '#ffe066'); if (v.u >= 1) { v.s = 0; for (let k = 0; k < 2; k++) T.flow.add('glu', [[rx + 4, ryc + (i - 4) * 3], [rx + 34 + rnd(0, 12), ryc + rnd(-18, 18)]], 0.5, 5.2, k * 0.05, true); } } });
      T.txt('afferent\nglutamate', rx + 12 + Math.min(70, W - rx - 14) / 2, ryc - 44, '#ffcb8a', 9.5, 'center', { mono: true });
      T.txt('~' + Math.round(2 + 100 * vc) + ' vesicles/s', rx + 8, ryc + 48, '#ffe066', 9.5, 'left', { mono: true });
      T.flow.draw();
      // inset
      const R = wide ? Math.min(W * 0.17, H * 0.3, 120) : Math.min(W * 0.17, 62), ix = wide ? W * 0.74 : W - R - 6, iy = wide ? yS * 0.58 + 20 : yS * 0.6 + 12;
      if (wide || ix - R > cx1 - 10 || true) { drawInset(ix, iy, R, opn, t); T.txt('zoom: tip link + MET channel', ix, iy - R - 9, '#8fe8ff', 9, 'center', { mono: true }); }
      if (tox > 0.02) { T.pill('Aminoglycoside toxicity ' + Math.round(tox * 100) + ' %', cx0 + 20, H - 18, '#ff8a8a', 10, 'left'); }
      if (S.agm) T.pill('gentamicin enters via MET channel', (cx0 + cx1) / 2, yS + 52, '#ff8aa8', 9.5);
      if (!S.tip) T.pill('tip links cut: no transduction', X0v + dx, yS - hs[1] / 2, '#ff8a8a', 10);
    }
    function drawOHC(t) {
      const W = L.W, H = L.sceneH, cx = W * 0.3, f = f_hz(), ph = Math.sin(TAU * f * tms / 1000), px = 0.001 * Math.pow(10, S.level / 20), amp = Math.min(40, px * Math.pow(10, prestinG() / 20)), pas = Math.min(40, px);
      const Vo = -62 + 10 * Math.min(1, 0.4 + 0.3 * S.level / 40) * ph * (S.prestin ? 1.2 : 1), dl = 0.04 * 1 / (1 + Math.exp((Vo + 40) / -20)) - 0.02;
      const L0 = H * 0.4, len = L0 * (1 - dl * 4), yTop = H * 0.3, bmY = yTop + L0 + 18 + ph * Math.min(10, amp * 0.5);
      T.txt('Outer hair cell (OHC): prestin electromotility', 10, 16, '#8fe8ff', W < 520 ? 10.5 : 12, 'left', { bold: true });
      T.txt('Vm ' + fmt(Vo, 1) + ' mV   ΔL ' + (dl * 100).toFixed(1) + ' %', 10, 34, '#39e1ff', 11, 'left', { mono: true });
      g.fillStyle = 'rgba(150,170,190,.25)'; g.fillRect(cx - 80, yTop - 14, 160, 8); g.strokeStyle = '#8aa4b2'; g.strokeRect(cx - 80, yTop - 14, 160, 8); T.txt('reticular lamina', cx - 84, yTop - 10, '#8aa4b2', 9, 'right', { mono: true });
      // tectorial membrane and stereocilia tuft
      g.fillStyle = 'rgba(255,176,74,.18)'; g.fillRect(cx - 80, yTop - 58, 160, 10); T.txt('tectorial membrane', cx - 84, yTop - 53, '#ffcb8a', 9, 'right', { mono: true });
      for (let k = -2; k <= 2; k++) { g.strokeStyle = '#8fd0f0'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + k * 9, yTop - 14); g.lineTo(cx + k * 9 + ph * 3, yTop - 47); g.stroke(); }
      // cell body
      g.save(); g.fillStyle = 'rgba(42,74,90,.35)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; draw.roundRect(g, cx - 19, yTop, 38, len, 14); g.fill(); g.stroke(); g.restore();
      // prestin ovals on lateral wall
      const rows = Math.floor(len / 14), sp = S.prestin ? 1 : 0.6; for (let i = 0; i < rows; i++) for (const s of [-1, 1]) { const w = 3.2 + (1 - clamp((Vo + 62) / 20 + 0.5, 0, 1)) * 2.2 * sp; const yy = yTop + 12 + i * 14; g.fillStyle = '#e8a050'; g.beginPath(); g.ellipse(cx + s * 19, yy, w, 4.2, 0, 0, TAU); g.fill(); }
      T.pill('prestin (SLC26A5)', cx + 52, yTop + len * 0.45, '#ffb070', 10, 'left'); draw.arrow(g, cx + 52, yTop + len * 0.45, cx + 25, yTop + len * 0.45, '#ffb070', 1.2);
      // anion
      draw.ion(g, cx + 19 + 10, yTop + 12 + ((t * 40) % Math.max(len - 20, 10)), 'cl', 4.6);
      T.txt('nucleus', cx, yTop + len * 0.78, '#8aa4b2', 9, 'center', { mono: true, alpha: 0.8 }); g.fillStyle = 'rgba(100,130,160,.45)'; g.beginPath(); g.ellipse(cx, yTop + len * 0.85, 12, 8, 0, 0, TAU); g.fill();
      // Deiters cup and BM
      T.blob(cx, yTop + len + 7, 46, 14, '#7a8a96', 6); T.txt('Deiters cell', cx + 30, yTop + len + 8, '#9aa8b4', 9, 'left', { mono: true });
      g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 100, bmY + 2); g.quadraticCurveTo(cx, bmY + 8 - ph * 2, cx + 100, bmY + 2); g.stroke(); T.txt('basilar membrane', cx - 104, bmY + 14, '#ffd24a', 9, 'left', { mono: true });
      draw.arrow(g, cx - 120, yTop + L0 + 14, cx - 120, yTop + L0 + 14 + ph * 20, '#ffd24a', 1.5);
      // right panel: gain bars
      const gx = W * 0.6, gw = W * 0.34; T.txt('Basilar-membrane response at ' + S.level + ' dB SPL', gx, 56, '#d8f6ff', 10.5, 'left', { bold: true });
      const bar = (yy, v, col, lab) => { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(gx, yy, gw, 14); g.fillStyle = col; g.fillRect(gx, yy, gw * clamp(Math.log10(v * 1000 + 1) / 5, 0, 1), 14); T.txt(lab + ' ' + (v < 1 ? v.toFixed(3) : v.toFixed(1)) + ' nm', gx + 4, yy + 7, '#fff', 9.5, 'left', { mono: true, bold: true }); };
      bar(70, pas, '#4a6a7a', 'passive'); bar(90, amp, '#ff9a3a', 'active'); T.txt('cochlear amplifier gain ' + prestinG().toFixed(0) + ' dB', gx, 124, '#ffb04a', 11, 'left', { bold: true });
      T.txt('compressive: gain falls ~45 dB → 0\nbetween 20 and 90 dB SPL\n(prestin off = ~40 dB hearing loss)', gx, 160, '#9ac0d0', 10, 'left', { lh: 14 });
      T.txt('OHC electromotility moves ~1 nm/mV\n(×10⁵ faster than ATP-driven motors)', gx, H - 38, '#9ac0d0', 9.5, 'left', { mono: true, lh: 13 });
    }
    function drawVest(t) {
      const W = L.W, H = L.sceneH, tilt = S.tilt * Math.PI / 180, shear = S.tilt / 30; const cx = W * 0.5, yS = H * 0.66;
      T.txt('Vestibular macula: head tilt shears otoconia', 10, 16, '#8fe8ff', W < 520 ? 10.5 : 12, 'left', { bold: true });
      T.txt('afferent firing ' + rate.toFixed(0) + ' spikes/s', 10, 36, '#7cffc9', 12, 'left', { mono: true, bold: true });
      g.save(); g.translate(cx, yS); g.rotate(tilt * 0.6); g.translate(-cx, -yS);
      const x0 = W * 0.08, x1 = W * 0.92;
      g.fillStyle = 'rgba(255,255,255,.18)'; g.strokeStyle = '#c8d8e0'; for (let i = 0; i < 26; i++) { const xx = lerp(x0, x1, i / 25) + shear * 14 + Math.sin(i * 5.3) * 3, yy = yS - H * 0.33 + (i % 3) * 5; g.save(); g.translate(xx, yy); g.rotate(i); g.fillRect(-4, -2.5, 8, 5); g.restore(); }
      T.txt('otoconia (CaCO₃ crystals)', x0, yS - H * 0.33 - 12, '#dde8ee', 10, 'left', { mono: true });
      g.fillStyle = 'rgba(120,170,200,.2)'; g.fillRect(x0 + shear * 10, yS - H * 0.28, x1 - x0, H * 0.14); T.txt('gelatinous layer', x1, yS - H * 0.21, '#8ab0c0', 9.5, 'right', { mono: true });
      const n = W < 520 ? 3 : 4;
      for (let i = 0; i < n; i++) { const hx = lerp(x0 + 50, x1 - 40, i / (n - 1)), ang = shear * 0.4; g.fillStyle = 'rgba(42,74,90,.4)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; draw.roundRect(g, hx - 20, yS, 40, H * 0.22, 14); g.fill(); g.stroke(); if (i === 0) T.txt('hair cell', hx, yS + H * 0.12, '#d8f6ff', 9.5, 'center', { mono: true });
        for (let k = 0; k < 3; k++) { g.save(); g.translate(hx - 14 + k * 8, yS); g.rotate(ang); g.strokeStyle = '#8fd0f0'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -(26 + k * 7)); g.stroke(); g.restore(); }
        g.save(); g.translate(hx + 20, yS); g.rotate(ang); g.strokeStyle = '#ffd24a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.stroke(); g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(0, -52, 3, 0, TAU); g.fill(); g.restore(); if (i === 0) T.pill('kinocilium', hx + 24, yS - 62, '#ffd24a', 9.5, 'left'); }
      g.restore();
      draw.arrow(g, W * 0.3, H - 18, W * 0.7, H - 18, '#7cffc9', 1.5); T.txt('shear toward kinocilium → depolarise → ↑ firing', W * 0.5, H - 30, '#7cffc9', 9.5, 'center', { mono: true });
    }
    function drawScene(t) {
      if (S.view === 'cochlea') drawCochlea(t); else if (S.view === 'ohc') drawOHC(t); else if (S.view === 'vest') drawVest(t); else drawBundle(t);
    }
    resetSim();
    ctx.dtv = 0.016;
    return {
      frame(dt, t) {
        ctx.dtv = dt; if (!L || layoutKey !== S.view + ctx.W() + 'x' + ctx.H()) layout();
        if (!paused) { budget = Math.min(budget + dt * S.speed, 6); advance(budget); budget = 0; }
        if (S.view === 'vest' && S.auto) sTilt.set(Math.round(S.tilt), true);
        T.flow.update(dt); drawScene(t);
        if (S.view === 'ohc' || S.view === 'cochlea' && false) { } L.rects.forEach(r => PL[r.k].draw(g, r.x, r.y, r.w, r.h));
        const ff = f_hz(); rF.set(Math.round(ff) + ' Hz · place ' + ((1 - xOfF(ff)) * 35).toFixed(1) + ' mm'); rPo.set((Po * 100).toFixed(0) + ' %'); rV.set(fmt(y[0], 1) + ' mV'); rR.set(Math.round(2 + 100 * clamp(1 / (1 + Math.exp(-(y[0] + 42) / 5)), 0, 1)) + ' /s'); rG.set(prestinG().toFixed(0) + ' dB (' + S.level + ' dB SPL)');
      },
      resize() { layoutKey = ''; }
    };
  }
});

/* ======================= 3. CHEMOSENSATION (olfaction + taste) ======================= */
CELL.register({
  id: 'chemo', group: 'Sensory transduction', title: 'Olfaction and taste transduction', level: 'core',
  summary: 'Olfactory GPCR to Golf, adenylyl cyclase III, cAMP, CNG and Ca²⁺-activated Cl⁻ amplification with adaptation; glomerular convergence and combinatorial coding; taste T1R/T2R, gustducin, PLCβ2, TRPM5, CALHM1 ATP release, plus ENaC (salt) and OTOP1 (sour).',
  refs: ['Kandel 6e ch.29', 'Purves 6e ch.15', 'Bear 4e ch.7', 'Buck & Axel 1991', 'Kleene 2008', 'Roper & Chaudhari 2017'],
  build(ctx) {
    const T = tools(ctx), { g, ui, draw } = ctx;
    const S = { speed: 1, conc: 0, on: false, fb: true, ano: true, view: 'olf', mod: 'sweet', str: 70, amil: false, odor: 0, tr: 1 };
    let O = { R: 0, c: 0.2, Ca: 0.1, V: -65, Po: 0, Pc: 0, Icng: 0, Icl: 0, rate: 0, m: 0 }, K = { R: 0, ip3: 0.05, Ca: 0.1, V: -65, Po: 0, Pa: 0, Pt: 0 }, tms = 0, t0 = -99, dur = 2, paused = false, budget = 0, hold = null, stepsC = null, lastP = -9, spikes = [], flowT = 0;
    const PL = {}; let L = null, LK = '', odor = null, cAmp = null, caC = null, gprot = { x: 0, u: 0, st: 0 }, accA = 0, accI = 0, accC = 0, accL = 0, glomT = 0;
    PL.V = ctx.plot({ title: 'Receptor potential and spikes', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 2.2 }], yMin: -75, yMax: -10, yUnit: 'mV', xUnit: 's', win: 8, lines: [{ y: -65, label: 'rest', col: '#6a8a98' }, { y: -45, label: 'spike threshold', col: '#ff8a8a' }] });
    PL.C = ctx.plot({ title: 'Second messengers', series: [{ key: 'c', label: 'cAMP (µM)', col: '#ff9ad0', w: 2 }, { key: 'ca', label: 'Ca²⁺ (µM ×5)', col: '#7cffc9', w: 2 }], yMin: 0, yMax: 10, yUnit: 'µM', xUnit: 's', win: 8 });
    PL.I = ctx.plot({ title: 'Transduction currents (inward)', series: [{ key: 'cng', label: 'CNG Na⁺/Ca²⁺', col: '#ffb04a', w: 2 }, { key: 'cl', label: 'ANO2 Cl⁻ efflux', col: '#5ad8ff', w: 2 }], yMin: -250, yMax: 10, yUnit: 'pA', xUnit: 's', win: 8 });
    PL.TV = ctx.plot({ title: 'Taste cell Vm', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 2.2 }], yMin: -75, yMax: -10, yUnit: 'mV', xUnit: 's', win: 8, lines: [{ y: -65, label: 'rest', col: '#6a8a98' }] });
    PL.TC = ctx.plot({ title: 'Cascade', series: [{ key: 'R', label: 'R*', col: '#ff6b8a' }, { key: 'ip3', label: 'IP₃ (µM)', col: '#ffd0a0', w: 2 }, { key: 'ca', label: 'Ca²⁺ (µM)', col: '#7cffc9', w: 2 }], yMin: 0, yMax: 3, yUnit: 'µM | frac', xUnit: 's', win: 8 });
    PL.TA = ctx.plot({ title: 'CALHM1/3 ATP release', series: [{ key: 'po', label: 'CALHM open', col: '#ffd24a', w: 2 }, { key: 'tr', label: 'TRPM5/ENaC open', col: '#ffb04a' }], yMin: 0, yMax: 1, yUnit: 'prob.', xUnit: 's', win: 8 });
    const conc = () => tms >= t0 && tms < t0 + dur || S.on ? Math.pow(10, S.conc) : 0;
    const strn = () => tms >= t0 && tms < t0 + dur || S.on ? S.str / 100 : 0;
    function stepO(dt) {
      const C = conc(), P = O; const fb = S.fb ? 1 : 0;
      P.R += (2 * C * (1 - P.R) - 1.2 * P.R) * dt;
      P.m += ((P.Ca * P.Ca / (P.Ca * P.Ca + 0.5)) - P.m) * dt; const inh = 1 / (1 + fb * 6 * P.m), kC = 4 * (1 + fb * 8 * P.m);
      P.c += (55 * P.R * inh - 6 * (P.c - 0.2)) * dt; if (P.c < 0) P.c = 0;
      P.Po = Math.pow(P.c, 2.2) / (Math.pow(P.c, 2.2) + Math.pow(kC, 2.2)); P.Pc = S.ano ? P.Ca * P.Ca / (P.Ca * P.Ca + 1.0) : 0;
      P.Ca += (9 * P.Po - 5 * (P.Ca - 0.1)) * dt; if (P.Ca < 0.05) P.Ca = 0.05;
      const gC = 1.6, gCl = 4.2, gL = 1, tau = 0.03; P.Icng = gC * P.Po * P.V * 6; P.Icl = gCl * P.Pc * (P.V + 5) * 6;
      P.V += (-(P.V + 65) * gL - gC * P.Po * P.V - gCl * P.Pc * (P.V + 5)) / tau * dt / 10 * 1; P.V = clamp(P.V, -80, 10);
      P.rate = clamp((P.V + 52) * 2.2, 0, 120); if (Math.random() < P.rate * dt) spikes.push(tms);
    }
    function stepK(dt) {
      const C = strn(), P = K, m = S.mod; P.Pt = 0;
      if (m === 'salty' || m === 'sour') { P.Pt = C / (C + 0.45) * (m === 'salty' && S.amil ? 0.04 : 1); P.R = C; P.ip3 = 0.05; P.Ca = 0.1; const tauV = 0.04; P.V += (-(P.V + 65) - 2.4 * P.Pt * P.V) / tauV * dt / 2; }
      else { P.R += (4 * C * (1 - P.R) - 1.2 * P.R) * dt; P.ip3 += (6 * P.R - 3 * (P.ip3 - 0.05)) * dt; const ip = P.ip3; P.Ca += (10 * ip * ip / (ip * ip + 1) - 5 * (P.Ca - 0.1)) * dt; P.Pt = P.Ca * P.Ca / (P.Ca * P.Ca + 0.64); P.V += (-(P.V + 65) - 2.4 * P.Pt * P.V) / 0.05 * dt / 2; }
      P.V = clamp(P.V, -80, 10); P.Pa = 1 / (1 + Math.exp(-(P.V + 32) / 5)); if (m !== 'salty' && m !== 'sour') { } P.rate = 4 + 90 * P.Pa;
    }
    function pushP() { if (tms - lastP < 0.02) return; lastP = tms; if (S.view === 'taste') { PL.TV.push(tms, { V: K.V }); PL.TC.push(tms, { R: K.R, ip3: K.ip3, ca: K.Ca }); PL.TA.push(tms, { po: K.Pa, tr: K.Pt }); } else { PL.V.push(tms, { V: O.V }); PL.C.push(tms, { c: O.c, ca: O.Ca * 5 }); PL.I.push(tms, { cng: O.Icng, cl: O.Icl }); } }
    function reset() { O = { R: 0, c: 0.2, Ca: 0.1, V: -65, Po: 0, Pc: 0, Icng: 0, Icl: 0, rate: 0, m: 0 }; K = { R: 0, ip3: 0.05, Ca: 0.1, V: -65, Po: 0, Pa: 0, Pt: 0 }; tms = 0; t0 = -99; hold = null; spikes.length = 0; lastP = -9; for (const k in PL) PL[k].clear(); T.flow.clear(); paused = false; tPause && tPause.set(false, true); for (let i = 0; i < 100; i++) { stepO(0.01); stepK(0.01); } tms = 0; O.rate = 0; }
    function advance(sec) { let left = sec, n = 0; while (left > 1e-6 && n++ < 80) { const h = Math.min(0.004, left); left -= h; tms += h; if (S.view === 'taste') stepK(h); else stepO(h); pushP(); if (hold != null && tms >= hold) { paused = true; tPause.set(true, true); hold = null; break; } } }
    function stim(d) { if (paused) { paused = false; tPause.set(false, true); } hold = null; t0 = tms + 0.2; dur = d || 2; }
    function setView(v) { S.view = v; LK = ''; }
    function scen(view, o, hold_) { reset(); setView(view); o = o || {}; if (o.mod) { S.mod = o.mod; selMod.set(o.mod, true); } if (o.conc != null) { S.conc = o.conc; sConc.set(o.conc, true); } if (o.fb != null) { S.fb = o.fb; tFb.set(o.fb, true); } if (o.ano != null) { S.ano = o.ano; tAno.set(o.ano, true); } if (o.on != null) { S.on = o.on; tOn.set(o.on, true); } else { S.on = false; tOn.set(false, true); } if (o.str != null) { S.str = o.str; sStr.set(o.str, true); } S.tr = o.tr || 1; if (o.win) for (const k in PL) PL[k].set('win', o.win); if (o.go) { t0 = 0.4; dur = o.dur || 2; } hold = hold_ != null ? hold_ : null; }

    /* ---------- controls ---------- */
    const sConc = ui.slider('Odorant concentration', -2, 2, 0.1, S.conc, v => S.conc = v, 'log₁₀ µM');
    const sStr = ui.slider('Tastant strength', 5, 100, 1, S.str, v => S.str = v, '%');
    const selMod = ui.select('Taste modality', [['sweet', 'Sweet (T1R2+T1R3)'], ['umami', 'Umami (T1R1+T1R3)'], ['bitter', 'Bitter (T2Rs)'], ['salty', 'Salty (ENaC)'], ['sour', 'Sour (OTOP1)']], 'sweet', v => { S.mod = v; reset(); });
    ui.button('Sniff / taste (2 s)', () => stim(2));
    ui.button('Reset', () => { reset(); stepsC && stepsC.go(0); });
    const tOn = ui.toggle('Continuous stimulus', false, v => { S.on = v; });
    const tFb = ui.toggle('Ca²⁺/CaM feedback (adaptation)', true, v => { S.fb = v; });
    const tAno = ui.toggle('ANO2 Cl⁻ channel present', true, v => { S.ano = v; });
    const tAm = ui.toggle('Amiloride (block ENaC)', false, v => { S.amil = v; });
    const selOd = ui.select('Odorant (coding)', [[0, 'A: isoamyl acetate (banana)'], [1, 'B: eugenol (clove)'], [2, 'C: carvone (spearmint)']], 0, v => { S.odor = +v; });
    const sSp = ui.slider('Time scale', 0.2, 3, 0.1, S.speed, v => S.speed = v, '× real');
    const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
    const rV = ui.readout('Vm'), rC = ui.readout('cAMP / Ca²⁺'), rP = ui.readout('CNG / ANO2 open'), rS = ui.readout('Spike rate');
    ctx.text(`<p><b>Olfactory transduction (cilia of olfactory sensory neurons).</b> An odorant dissolved in mucus binds one of ~400 functional human <b>ORs</b> (~1000 in mouse; the largest GPCR family, Buck &amp; Axel, Nobel 2004). Each neuron expresses <b>one</b> OR allele (singular choice) and the receptor activates <b>G<sub>olf</sub></b> (Gα<sub>olf</sub>) → <b>adenylyl cyclase III</b> → cAMP (rises to ~µM). cAMP opens <b>CNG channels</b> (CNGA2, CNGA4, CNGB1b; Na⁺ and ~15–20 % Ca²⁺; K<sub>1/2</sub> ~ 2–5 µM, Hill n ≈ 2). Ca²⁺ entering opens <b>Ca²⁺-activated Cl⁻ channels (ANO2/TMEM16B)</b>: because OSN cilia accumulate Cl⁻ (NKCC1), Cl⁻ <b>leaves</b>, giving a depolarising current that can carry most of the signal (amplification; though ANO2 knockout mice still smell, so the amplifier is not essential).</p>
<p class="eq">dR/dt = k<sub>on</sub>C(1−R) − k<sub>off</sub>R · dcAMP/dt = k<sub>AC</sub>R·f(Ca) − k<sub>PDE</sub>(cAMP−c<sub>0</sub>) · P<sub>CNG</sub> = cAMP<sup>n</sup>/(cAMP<sup>n</sup> + K<sup>n</sup>(Ca/CaM))</p>
<p><b>Adaptation</b> is Ca²⁺-dependent: Ca²⁺-calmodulin lowers CNG affinity for cAMP (~10×), CaMKII phosphorylates ACIII and inhibits it, PDE1C hydrolyses cAMP faster, and GRK3/β-arrestin2 desensitise ORs. <b>Coding:</b> axons from all neurons expressing the same OR converge on 1–2 <b>glomeruli</b> (≈ 2000 per mouse bulb, ~5 million OSNs in humans), where they synapse on mitral/tufted cells; each odorant activates a combinatorial set of receptors and a spatial map of glomeruli; OSNs turn over every ~30–60 days from basal stem cells.</p>
<p><b>Taste.</b> Taste buds (~50–100 cells) contain type II (sweet, umami, bitter), type III (sour) and type I (supporting) cells. Sweet = <b>T1R2/T1R3</b>, umami = <b>T1R1/T1R3</b> (GPCR heterodimers with Venus-flytrap domains), bitter = ~25 <b>T2R</b>s. They share <b>α-gustducin (Gβ3γ13) → PLCβ2 → IP₃ → IP3R3 → Ca²⁺ release → TRPM5</b> (Ca²⁺-activated, heat-potentiated cation channel) → depolarisation → Nav → <b>CALHM1/3</b> hexamers release ATP (not vesicular) onto <b>P2X2/P2X3</b> on gustatory afferents (CN VII, IX, X). <b>Salt</b> enters through ENaC (amiloride-sensitive; low-salt appetite), <b>sour</b> H⁺ through <b>OTOP1</b> (type III cells; Zn²⁺-sensitive proton channel).</p>
<div class="clin"><b>Clinical.</b> <b>Anosmia</b> after head trauma (shearing of olfactory filaments through the cribriform plate), viral infection (COVID-19 sustentacular-cell damage), and as an early sign of Parkinson and Alzheimer disease. <b>CNGA2</b> and <b>ANO2</b> variants affect smell; CNGB3 / CNGA3 (cone channels) cause achromatopsia. Taste loss (ageusia) follows chorda tympani injury, radiotherapy and drugs; <b>amiloride</b> reduces salt taste; <b>gymnemic acid</b> blocks sweet; <b>TAS2R38</b> polymorphisms govern PTC/PROP bitter sensitivity; <b>miraculin</b> and <b>zinc deficiency</b> alter sweet/sour perception; chemotherapy commonly gives dysgeusia.</div>`);

    stepsC = ctx.steps([
      { t: 'Odorant binds an olfactory receptor', d: 'Volatile odorant molecules dissolve in the mucus overlying the cilia (up to ~1–2 mm long; ~10–30 per neuron) and bind a specific <b>OR</b>, a 7-TM GPCR (K<sub>d</sub> ~ 0.1–100 µM; most ORs are broadly tuned). Concentration shown: ' + '1 µM. The activated receptor fraction R* follows binding kinetics with k<sub>on</sub> = 2 µM⁻¹s⁻¹, k<sub>off</sub> = 1.2 s⁻¹. Frozen 0.3 s after the sniff starts.', enter() { scen('olf', { conc: 0, go: true, fb: true, ano: true }, 0.7); } },
      { t: 'G<sub>olf</sub> activation', d: 'The activated OR acts as a GEF on <b>G<sub>olf</sub></b>: GDP is exchanged for GTP, Gα<sub>olf</sub>·GTP leaves βγ and diffuses along the ciliary membrane to adenylyl cyclase. One OR can activate several G proteins, giving the first amplification step (~10–100 ×). Gα<sub>olf</sub> is the olfactory homologue of Gα<sub>s</sub>.', enter() { scen('olf', { conc: 0.5, go: true }, 0.85); } },
      { t: 'Adenylyl cyclase III makes cAMP', d: '<b>ACIII</b> converts ATP to cAMP (ATP → cAMP + PP<sub>i</sub>), raising ciliary [cAMP] from ~0.2 µM to several µM within ~0.2–0.3 s. cAMP is degraded by PDE1C (k ≈ 6 s⁻¹ here). Because cilia are thin (~0.2 µm), small numbers of cAMP molecules are a large concentration.', enter() { scen('olf', { conc: 0.5, go: true }, 1.1); } },
      { t: 'CNG channels open: Na⁺ and Ca²⁺ enter', d: 'cAMP binds the cytoplasmic cyclic nucleotide-binding domains of the heterotetrameric <b>CNGA2/A4/B1b</b> channel (needs ~ 2–3 cAMP; Hill n ≈ 2). The channel is a non-selective cation channel; with high mucus Na⁺ (~55 mM) and Ca²⁺ (~1–2 mM) the main influx is Na⁺, with ~15–20 % of current carried by Ca²⁺, which rises to ~1–2 µM in the cilium.', enter() { scen('olf', { conc: 0.5, go: true }, 1.4); } },
      { t: 'Ca²⁺-activated Cl⁻ channels amplify', d: 'Ca²⁺ binds ANO2/TMEM16B; because [Cl⁻]<sub>cilia</sub> ≈ 50–70 mM (NKCC1), E<sub>Cl</sub> ≈ −10 to 0 mV, so opening them makes Cl⁻ <b>leave</b> the cell: a depolarising (inward) current. It supplies the larger share of the receptor current at moderate odorant levels, boosting sensitivity and sharpening the dose-response (steep Ca²⁺ dependence). Compare with <i>ANO2 present</i> off.', enter() { scen('olf', { conc: 0.5, go: true }, 2.0); } },
      { t: 'Receptor potential and spikes', d: 'The receptor potential (~ −65 → −20 mV in the cilia, ~10–30 mV at the soma) spreads passively to the axon hillock; spikes (Nav) are generated, with rates of ~10–100 Hz scaled to odorant concentration. Each OSN reports a single OR; the concentration is encoded in the rate, the identity by the labelled-line glomerulus.', enter() { scen('olf', { conc: 0.7, go: true, dur: 3 }, 3.1); } },
      { t: 'Adaptation: Ca²⁺-calmodulin feedback', d: 'During a sustained odour the response <b>decays</b> over ~1–3 s: Ca²⁺/CaM binds the CNGB1b subunit and lowers cAMP sensitivity; CaMKII phosphorylates ACIII (a ≥ 10× reduction in cAMP synthesis), and PDE1C is stimulated by Ca²⁺/CaM. Set <i>Ca²⁺/CaM feedback</i> off to see a non-adapting plateau. Adaptation lets you ignore constant smells but detect changes.', enter() { scen('olf', { conc: 1, on: true, fb: true, win: 10 }); stim(9); S.on = true; tOn.set(true, true); } },
      { t: 'One receptor per neuron, glomerular convergence', d: 'In the olfactory epithelium neurons that express the same OR are scattered at random within a zone, but their axons <b>converge</b> (via axon-guidance cues such as Nrp1/Sema3A and the OR itself) onto 1–2 glomeruli in the olfactory bulb (≈ 2000 per mouse bulb; ~ 25,000 OSN axons per glomerulus). Mitral/tufted cells receive input from one glomerulus (apical dendrite) and lateral inhibition via periglomerular and granule cells sharpens contrast.', enter() { scen('glom'); S.odor = 0; selOd.set(0, true); } },
      { t: 'Combinatorial coding', d: 'An odorant binds several OR types with different affinities, and each OR responds to many odorants: the percept is a <b>pattern</b> across glomeruli. Three odorants give three different patterns; trillions of discriminable mixtures are possible even with ~400 receptors. Choose a different odorant to see the map change. Humans can discriminate more than a trillion olfactory stimuli (disputed estimate).', enter() { scen('glom'); S.odor = 1; selOd.set(1, true); } },
      { t: 'Taste: GPCR → gustducin → PLCβ2', d: 'In type II cells, sugars and sweeteners bind the Venus-flytrap domain of <b>T1R2</b> (T1R3 also binds some), activating <b>gustducin</b> (Gα, Gβ3γ13). Gβγ activates <b>PLCβ2</b>, which cleaves PIP₂ into <b>IP₃</b> and DAG. IP₃ rises to ~1–3 µM here and binds <b>IP3R3</b> on the ER. Umami (glutamate, IMP) uses T1R1+T1R3 and bitter uses ~25 T2Rs with the same downstream cascade.', enter() { scen('taste', { mod: 'sweet', str: 80, go: true }, 1.0); } },
      { t: 'IP₃R3 Ca²⁺ release, TRPM5 and CALHM1', d: 'Ca²⁺ released from the ER activates <b>TRPM5</b> (Ca²⁺-gated monovalent cation channel; EC<sub>50</sub> ≈ 0.7 µM, potentiated by warm temperature: warm sweet foods taste sweeter). The cell depolarises, Nav channels fire, and depolarisation opens the voltage-gated <b>CALHM1/CALHM3</b> channel which releases <b>ATP</b> onto P2X2/P2X3 receptors on afferents and onto type III cells (paracrine). Taste receptor cells release ATP, not glutamate, to the nerve.', enter() { scen('taste', { mod: 'sweet', str: 80, go: true }, 2.0); } },
      { t: 'Salty and sour: ion channels directly', d: '<b>Salt</b>: Na⁺ enters through apical <b>ENaC</b> (amiloride-sensitive, αβγ; dominant in rodents at low NaCl, in humans partly; high salt aversion uses additional, TMC4 and acid-sensing pathways). <b>Sour</b>: H⁺ enters type III cells via <b>OTOP1</b> (proton channel, Zn²⁺-sensitive) and acidifies the cell, also blocking K⁺ leak channels. Both depolarise directly with no second-messenger delay, so these responses are faster (tens of ms).', enter() { scen('taste', { mod: 'salty', str: 70, go: true }, 1.3); } },
      { t: 'Try it', d: 'Explore: vary odorant concentration (log slider) and turn Ca²⁺ feedback or ANO2 off; select tastants and strength; try amiloride on salt; switch to the glomerulus view and compare the activity pattern of three odorants.', enter() { scen('olf', { conc: 0.5 }); } }
    ]);

    /* ---------- scene ---------- */
    const OD = [[0.95, 0.15, 0.05, 0.5, 0.1], [0.1, 0.9, 0.5, 0.05, 0.2], [0.05, 0.3, 0.1, 0.95, 0.7]]; // activation of 5 OR types
    const GC = ['#ff6b8a', '#ffb04a', '#7cffc9', '#5ad8ff', '#b48cff'];
    function layout() {
      const keys = S.view === 'taste' ? ['TV', 'TC', 'TA'] : S.view === 'glom' ? [] : ['V', 'C', 'I'];
      L = T.layout(keys, S.view === 'glom' ? 1 : 0); LK = S.view + L.key; const H = L.sceneH, W = L.W; L.th = H < 300 ? 22 : 30; L.yP = Math.round(H * 0.3); L.yc = L.yP + L.th / 2; L.yB = H - L.th - (H < 300 ? 34 : 50);
      odor = T.cloud(16, SP.odor, 6, () => [10, 56, W - 10, L.yP - 16], 40); cAmp = T.cloud(W < 520 ? 14 : 26, SP.camp, 5.5, () => [10, L.yP + L.th + 14, W - 10, S.view === 'taste' ? L.yB - 16 : H - 26], 32); caC = T.cloud(10, 'ca', 5, () => [W * 0.35, L.yP + L.th + 14, W - 10, S.view === 'taste' ? L.yB - 16 : H - 26], 26);
    }
    const eff = () => S.view === 'taste' ? K : O;
    function drawOlf(t) {
      const W = L.W, H = L.sceneH, th = L.th, yP = L.yP, yc = L.yc, P = O, mob = W < 520, X = f => f * W;
      T.txt('Vm ' + fmt(P.V, 1) + ' mV', 10, 16, '#39e1ff', mob ? 17 : 21, 'left', { mono: true, bold: true });
      T.txt('t ' + tms.toFixed(1) + ' s' + (paused ? ' · paused' : ''), W - 8, 12, paused ? '#ffd24a' : '#7fb2c4', 11, 'right', { mono: true });
      T.txt('Olfactory cilium · C = ' + (conc() > 0 ? conc().toFixed(2) + ' µM' : '0'), 10, 36, '#ffcb8a', mob ? 10 : 12, 'left', { bold: true });
      const gaps = [[X(0.13), 24], [X(0.3), 22], [X(0.52), 20], [X(0.76), 20]];
      draw.membrane(g, 0, yP, W, th, { t, gaps, shade: true, above: yP - 50, below: 60 });
      T.txt('MUCUS (Na⁺ 55 mM, Ca²⁺ ~1–2 mM)', 8, yP - 10, '#5ad8ff', 9, 'left', { mono: true, alpha: .8 }); T.txt('CILIUM CYTOPLASM (Cl⁻ ~50–70 mM)', 8, yP + th + 12, '#ffb04a', 9, 'left', { mono: true, alpha: .8 });
      // odorants
      odor.step(ctx.dtv); const nOd = Math.round(clamp(Math.log10(Math.max(conc(), 0.001)) * 3 + 9, 0, 16)); if (conc() > 0) { for (let i = 0; i < nOd; i++) draw.ion(g, odor.a[i].x, odor.a[i].y, SP.odor, 6); }
      // OR (gpcr)
      const R = P.R; draw.channel(g, X(0.13), yc, 'gpcr', 'inactive', t, { th, act: R > 0.4 ? clamp((R - 0.3) * 2, 0, 1) : 0, diss: R > 0.7 ? 1 : 0, bound: R > 0.4, ligand: 'glu' });
      if (R > 0.15) draw.ion(g, X(0.13), yP - 20 - Math.sin(t * 5) * 1.5, SP.odor, 6.5 * clamp(R * 2, 0.5, 1));
      T.pill('OR (GPCR)', X(0.13), yP - 36, '#ff9a7a', 10); T.pill('Gαolf', X(0.13) + (R > 0.5 ? 16 + (X(0.3) - X(0.13) - 16) * ((t * 0.6) % 1) : 22), yP + th + 34 - (R > 0.5 ? Math.sin(((t * 0.6) % 1) * Math.PI) * 10 : 0), '#6adaf0', 9.5);
      // AC3
      const act = clamp(P.R * (1 / (1 + (S.fb ? 6 * P.m : 0))) * 1.4, 0, 1); T.glow(X(0.3), yc, 40, '#ff9ad0', 0.5 * act); T.blob(X(0.3), yc, 40, th + 6, '#c85a98', 8); T.blob(X(0.3), yc + th / 2 + 12, 26, 14, '#e07ab8', 5); T.txt('AC3', X(0.3), yc, '#fff', 11, 'center', { bold: true }); T.pill('ACIII', X(0.3), yP - 20, '#ff9ad0', 10);
      // CNG
      T.pore(X(0.52), yc, { th, open: P.Po, gapMax: 9, col: '#4a90c8' }); T.pill('CNG (A2/A4/B1b)', X(0.52), yP - 20, '#7fc4ff', 10);
      for (let k = 0; k < 4; k++) { g.save(); g.globalAlpha = k < Math.round(P.Po * 4) ? 1 : 0.15; draw.ion(g, X(0.52) - 16 + k * 10.5, yP + th + 12, SP.camp, 4.2); g.restore(); }
      // ANO2
      T.pore(X(0.76), yc, { th, open: P.Pc, gapMax: 9, col: S.ano ? '#3aa070' : '#555' }); T.pill(S.ano ? 'ANO2 (Ca²⁺-Cl⁻)' : 'ANO2 absent', X(0.76), yP - 20, S.ano ? '#7affb0' : '#999', 10); if (S.ano) { const k = Math.round(P.Pc * 3); for (let j = 0; j < 3; j++) { g.save(); g.globalAlpha = j < k ? 1 : 0.15; draw.ion(g, X(0.76) - 8 + j * 8, yP + th + 12, 'ca', 3.8); g.restore(); } }
      // PDE & pump
      T.blob(X(0.42), yP + th + 30, 34, 16, '#9a7a4a', 6); T.txt('PDE1C', X(0.42), yP + th + 30, '#fff', 9.5, 'center', { bold: true }); T.blob(X(0.92), yc, 26, th + 6, '#e0885a', 6); T.pill('NCKX4', X(0.92), yP - 20, '#ff9a6a', 9.5);
      // cAMP/Ca clouds
      cAmp.step(ctx.dtv); caC.step(ctx.dtv); const nc = Math.round(clamp(P.c / 10 * cAmp.n * 1.4 + 2, 1, cAmp.n)), nca = Math.round(clamp(P.Ca / 1.6 * 10, 0, 10)); cAmp.draw(nc); caC.draw(nca);
      // flux
      const dt = ctx.dtv; accA += dt * act * 5; while (accA > 1) { accA--; T.flow.add(SP.camp, [[X(0.3), yc + th / 2 + 6], [X(0.3) + rnd(-20, 20), yc + th + 30]], 0.7, 5, 0, true); }
      accI += dt * P.Po * 12; while (accI > 1) { accI--; const ca = Math.random() < 0.18, c = X(0.52); T.flow.add(ca ? 'ca' : 'na', [[c + rnd(-5, 5), yP - 24], [c, yc], [c + rnd(-8, 8), yP + th + 36]], 0.6, 6, 0, true); }
      accL += dt * P.Pc * 11; while (accL > 1) { accL--; const c = X(0.76); T.flow.add('cl', [[c + rnd(-8, 8), yP + th + 40], [c, yc], [c + rnd(-8, 8), yP - 30]], 0.6, 6, 0, true); }
      T.flow.draw();
      // spikes raster
      const y0 = H - 20; T.txt('spikes', 8, y0 - 12, '#7cffc9', 9.5, 'left', { mono: true }); g.strokeStyle = '#7cffc9'; g.lineWidth = 1.5; g.beginPath(); for (const s of spikes) { const xx = W - 8 - (tms - s) * 40; if (xx < 50) continue; g.moveTo(xx, y0 - 8); g.lineTo(xx, y0 + 4); } g.stroke(); while (spikes.length && tms - spikes[0] > 12) spikes.shift();
      if (S.view === 'olf' && !S.ano) T.pill('Cl⁻ amplification off', W - 10, H - 40, '#ff8a8a', 10, 'right');
    }
    function drawGlom(t) {
      const W = L.W, H = L.sceneH, a = OD[S.odor], mob = W < 520; T.txt('Olfactory epithelium → bulb', 10, 16, '#8fe8ff', mob ? 11 : 13, 'left', { bold: true });
      const yE = 62, yG = H * 0.55, yM = H * 0.74, n = 5, gx = i => W * (0.12 + 0.76 * (i + 0.5) / n);
      g.fillStyle = 'rgba(255,176,74,.08)'; g.fillRect(0, yE - 22, W, 48); T.txt('OLFACTORY EPITHELIUM', W - 8, yE - 14, '#ffb04a', 9, 'right', { mono: true });
      g.strokeStyle = '#8aa4b2'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, H * 0.34); g.lineTo(W, H * 0.34); g.stroke(); g.setLineDash([]); T.txt('cribriform plate', 8, H * 0.34 - 8, '#8aa4b2', 9.5, 'left', { mono: true });
      T.txt('OLFACTORY BULB', W - 8, H * 0.37 + 4, '#8fe8ff', 9, 'right', { mono: true });
      glomT += ctx.dtv;
      const per = mob ? 4 : 5;
      for (let ty = 0; ty < n; ty++) for (let k = 0; k < per; k++) {
        const px = ((ty * 7 + k * 13 + 3) * 0.6180339 % 1) * (W - 40) + 20, py = yE + ((k * 3 + ty) % 3) * 9 - 6, A = a[ty];
        const gxv = gx(ty) + (k - per / 2) * 3; g.strokeStyle = GC[ty]; g.globalAlpha = 0.25 + 0.5 * A; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py + 8); g.bezierCurveTo(px, H * 0.3, gxv, H * 0.3, gxv, yG - 14); g.stroke(); g.globalAlpha = 1;
        if (A > 0.3) { const u = ((glomT * (0.6 + A) + k * 0.21 + ty * 0.1) % 1); const yy = lerp(py + 8, yG - 14, u), q = u; const xx = lerp(px, gxv, sm(q)); draw.ion(g, xx, yy, { col: GC[ty], sym: ' ' }, 4); }
        g.fillStyle = A > 0.3 ? GC[ty] : GC[ty] + '55'; g.strokeStyle = '#fff8'; g.lineWidth = 1; g.beginPath(); g.ellipse(px, py, 4.2, 7, 0, 0, TAU); g.fill(); g.stroke(); if (A > 0.3) T.glow(px, py, 14, GC[ty], 0.35 * A);
      }
      for (let i = 0; i < n; i++) { const A = a[i], x = gx(i), r = Math.min(22, W * 0.05); T.glow(x, yG, r * 2.4, GC[i], 0.5 * A); g.fillStyle = GC[i] + (A > 0.3 ? 'cc' : '44'); g.strokeStyle = GC[i]; g.lineWidth = 2; g.beginPath(); g.arc(x, yG, r, 0, TAU); g.fill(); g.stroke(); T.txt('OR' + (i + 1), x, yG, '#fff', 10, 'center', { bold: true }); T.txt('glomerulus', x, yG + r + 10, '#9ac0d0', 8.5, 'center', { mono: true, alpha: i === 0 ? 1 : 0 });
        g.strokeStyle = '#8fe8ff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, yG + r); g.lineTo(x, yM - 8); g.stroke(); g.fillStyle = A > 0.3 ? '#8fe8ff' : '#5a7a88'; g.beginPath(); g.moveTo(x - 8, yM + 10); g.lineTo(x + 8, yM + 10); g.lineTo(x, yM - 8); g.closePath(); g.fill(); T.txt('mitral', x, yM + 22, '#8fe8ff', 8.5, 'center', { mono: true, alpha: i === 0 ? 1 : 0 });
        // activity bar
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x - 14, H - 38, 28, 8); g.fillStyle = GC[i]; g.fillRect(x - 14, H - 38, 28 * A, 8); }
      T.txt(['A: isoamyl acetate', 'B: eugenol', 'C: carvone'][S.odor] + ' → activity pattern across ' + n + ' ORs', W / 2, H - 10, '#ffd24a', mob ? 10 : 11.5, 'center', { bold: true });
      T.txt('same-colour OSNs (one OR each) are scattered; their axons converge on one glomerulus', W / 2, H * 0.34 + 18, '#9ac0d0', mob ? 8.5 : 10, 'center', { mono: true });
    }
    function tasteR(x, y, act, col1, col2, label) {
      const th = L.th; T.blob(x - 10, y - th / 2 - 14, 18, 22, col1, 7); T.blob(x + 10, y - th / 2 - 14, 18, 22, col2, 7); g.fillStyle = '#04141c'; g.beginPath(); g.moveTo(x - 6, y - th / 2 - 24); g.lineTo(x, y - th / 2 - 15); g.lineTo(x + 6, y - th / 2 - 24); g.fill();
      for (let i = 0; i < 7; i++) { g.fillStyle = act > 0.4 ? '#ffb070' : '#a85a8a'; draw.roundRect(g, x - 20 + i * 2.7 - (i > 3 ? -2 : 0), y - th / 2, 2.4, th, 1.2); g.fill(); }
      for (let i = 0; i < 7; i++) { g.fillStyle = act > 0.4 ? '#ffb070' : '#7a5aa8'; draw.roundRect(g, x + 2 + i * 2.7, y - th / 2, 2.4, th, 1.2); g.fill(); }
      T.pill(label, x, y - th / 2 - 48, '#ff9ad0', 9.5);
    }
    function drawTaste(t) {
      const W = L.W, H = L.sceneH, th = L.th, yP = L.yP, yc = L.yc, yB = L.yB, P = K, mob = W < 520, X = f => f * W, m = S.mod, gp = m === 'sweet' || m === 'umami' || m === 'bitter';
      T.txt('Vm ' + fmt(P.V, 1) + ' mV', 10, 16, '#39e1ff', mob ? 17 : 21, 'left', { mono: true, bold: true });
      T.txt('t ' + tms.toFixed(1) + ' s' + (paused ? ' · paused' : ''), W - 8, 12, paused ? '#ffd24a' : '#7fb2c4', 11, 'right', { mono: true });
      T.txt({ sweet: 'Sweet: T1R2/T1R3, type II taste cell', umami: 'Umami: T1R1/T1R3, type II cell', bitter: 'Bitter: T2R family, type II cell', salty: 'Salty: apical ENaC', sour: 'Sour: OTOP1, type III cell' }[m], 10, 36, '#ffcb8a', mob ? 10 : 12, 'left', { bold: true });
      draw.membrane(g, 0, yP, W, th, { t, gaps: (m === 'bitter' || m === 'salty') ? [[X(0.2), 24], [X(0.4), 24]] : [[X(0.2), 24]], shade: true, above: yP - 50, below: 50 });
      draw.membrane(g, 0, yB, W, th, { t, gaps: [[X(0.2), 20], [X(0.64), 22]] });
      T.txt('SALIVA / TASTE PORE', 8, yP - 10 - 0, '#5ad8ff', 9, 'left', { mono: true, alpha: 0.8 }); T.txt('APICAL MEMBRANE', W - 8, yP + th + 11, '#6fb7d0', 9, 'right', { mono: true }); T.txt('BASOLATERAL MEMBRANE', W - 8, yB - 10, '#6fb7d0', 9, 'right', { mono: true });
      const C = strn(); const R = P.R;
      if (gp) { if (m === 'bitter') { tasteR(X(0.2), yc, R, '#e08a4a', '#d0a060', 'T2R'); tasteR(X(0.4), yc, R, '#e08a4a', '#d0a060', 'T2R'); } else tasteR(X(0.2), yc, R, m === 'sweet' ? '#ff8ab0' : '#ffe066', '#b48cff', m === 'sweet' ? 'T1R2+T1R3' : 'T1R1+T1R3'); }
      else if (m === 'salty') { [0.2, 0.4].forEach(f => T.pore(X(f), yc, { th, open: P.Pt, gapMax: 8, col: '#4a90c8' })); T.pill('ENaC αβγ', X(0.3), yP - 36, '#7fc4ff', 10); if (S.amil) { T.pill('amiloride', X(0.3), yP - 18, '#ff8a8a', 9.5); } }
      else { T.pore(X(0.2), yc, { th, open: P.Pt, gapMax: 8, col: '#cf6a4a' }); T.pill('OTOP1 (H⁺)', X(0.2), yP - 36, '#ff9a7a', 10); }
      // tastants above
      const tn = Math.round(C * 14); odor.step(ctx.dtv); const tsp = m === 'salty' ? 'na' : m === 'sour' ? SP.hplus : m === 'bitter' ? { col: '#d0a060', sym: 'Q' } : m === 'umami' ? 'glu' : SP.tast; for (let i = 0; i < Math.min(tn, odor.a.length); i++) draw.ion(g, odor.a[i].x, odor.a[i].y, tsp, 6.2);
      // cascade
      if (gp) {
        const ga = clamp(R * 1.3, 0, 1); T.blob(X(0.3), yP + th + 24, 24, 14, '#2a8aa0', 5); T.blob(X(0.3) + 14 * ga, yP + th + 24 - 8 * ga, 14, 10, '#4ae0ff', 4); T.pill('gustducin', X(0.3), yP + th + 40, '#6adaf0', 9.5);
        T.glow(X(0.5), yP + th + 26, 34, '#ffd0a0', 0.55 * clamp(P.ip3 / 2, 0, 1)); T.blob(X(0.5), yP + th + 22, 34, 18, '#d08a50', 6); T.txt('PLCβ2', X(0.5), yP + th + 22, '#fff', 9.5, 'center', { bold: true });
        g.fillStyle = 'rgba(120,90,160,.35)'; g.strokeStyle = '#a080d0'; g.lineWidth = 1.5; draw.roundRect(g, X(0.7), yP + th + 40, X(0.24), (yB - yP - th) * 0.5, 14); g.fill(); g.stroke(); T.txt('ER (IP3R3)', X(0.82), yP + th + 52, '#c0a8f0', 9.5, 'center', { mono: true });
        cAmp.step(ctx.dtv); const nI = Math.round(clamp(P.ip3 / 2.2 * 14, 0, 14)); for (let i = 0; i < nI; i++) draw.ion(g, cAmp.a[i].x * 0.5 + X(0.28), cAmp.a[i].y * 0.6 + 20 + yP * 0.55, SP.ip3, 5); caC.step(ctx.dtv); const nc = Math.round(clamp(P.Ca / 2.2 * 10, 0, 10)); for (let i = 0; i < nc; i++) draw.ion(g, caC.a[i].x, caC.a[i].y * 0.9 + 8, 'ca', 5);
      }
      // basolateral
      T.pore(X(0.2), yB + th / 2, { th, open: P.Pt, gapMax: 8, col: '#cf8a4a' }); T.pill(gp ? 'TRPM5' : 'Nav / K⁺ leak', X(0.2), yB - 22, '#ffb04a', 9.5);
      T.pore(X(0.64), yB + th / 2, { th, open: P.Pa, gapMax: 12, col: '#d0b040', lw: 15 }); T.pill('CALHM1/3', X(0.64), yB - 22, '#ffd24a', 9.5);
      accC += ctx.dtv * P.Pa * 9; while (accC > 1) { accC--; const c = X(0.64); T.flow.add('atp', [[c + rnd(-8, 8), yB + th / 2], [c + rnd(-14, 14), yB + th + 40]], 0.8, 6, 0, true); }
      if (gp) { accI += ctx.dtv * P.Pt * 6; while (accI > 1) { accI--; T.flow.add('ca', [[X(0.76) + rnd(-20, 20), yP + th + 56 + rnd(0, 20)], [X(0.4) + rnd(-20, 40), yP + th + 100]], 0.9, 5, 0, true); } }
      else { accI += ctx.dtv * P.Pt * 12; while (accI > 1) { accI--; const f = m === 'salty' ? 0.2 + (Math.random() < 0.5 ? 0.2 : 0) : 0.2; T.flow.add(m === 'salty' ? 'na' : SP.hplus, [[X(f) + rnd(-5, 5), yP - 24], [X(f), yc], [X(f) + rnd(-8, 8), yP + th + 30]], 0.6, 6, 0, true); } }
      T.flow.draw();
      // afferent
      const ay = yB + th + 14; g.fillStyle = 'rgba(255,176,74,.12)'; g.strokeStyle = '#ffb04a'; g.lineWidth = 1.5; draw.roundRect(g, X(0.5), ay, X(0.34), H - ay - 6, 10); g.fill(); g.stroke(); T.txt('gustatory afferent (P2X2/P2X3): ' + P.rate.toFixed(0) + ' spikes/s', X(0.67), H - 14, '#ffcb8a', mob ? 8.5 : 10, 'center', { mono: true }); for (let i = 0; i < 3; i++) { T.blob(X(0.56) + i * 16, ay + 8, 10, 8, '#9a6a2a', 3); }
    }
    layout(); reset();
    ctx.dtv = 0.016;
    return {
      frame(dt, t) {
        ctx.dtv = dt; if (!L || LK !== S.view + ctx.W() + 'x' + ctx.H()) layout();
        if (!paused) { budget = Math.min(budget + dt * S.speed, 0.15); advance(budget); budget = 0; }
        T.flow.update(dt); g.save(); if (S.view === 'olf') drawOlf(t); else if (S.view === 'glom') drawGlom(t); else drawTaste(t); g.restore();
        L.rects.forEach(r => PL[r.k].draw(g, r.x, r.y, r.w, r.h));
        const P = eff(); rV.set(fmt(P.V, 1) + ' mV'); if (S.view === 'taste') { rC.set('IP₃ ' + K.ip3.toFixed(2) + ' / Ca²⁺ ' + K.Ca.toFixed(2) + ' µM'); rP.set('TRPM5/ENaC ' + (K.Pt * 100).toFixed(0) + ' % · CALHM ' + (K.Pa * 100).toFixed(0) + ' %'); rS.set(K.rate.toFixed(0) + ' /s (afferent)'); } else { rC.set(O.c.toFixed(2) + ' µM / ' + O.Ca.toFixed(2) + ' µM'); rP.set((O.Po * 100).toFixed(0) + ' % / ' + (O.Pc * 100).toFixed(0) + ' %'); rS.set(O.rate.toFixed(0) + ' /s'); }
      },
      resize() { LK = ''; }
    };
  }
});

/* ======================= 4. SOMATOSENSORY AND NOCICEPTOR TRANSDUCTION ======================= */
CELL.register({
  id: 'somato', group: 'Sensory transduction', title: 'Touch and pain transduction', level: 'core',
  summary: 'Piezo2 in Merkel, Meissner and Pacinian endings (adaptation by terminal structure), then nociceptors: TRPV1 (heat, capsaicin, H⁺), TRPM8 (cold, menthol), TRPA1, Nav1.7/1.8 gain and peripheral sensitisation by bradykinin, PGE₂ and NGF, with NSAID and channelopathy toggles.',
  refs: ['Kandel 6e ch.24-25', 'Purves 6e ch.9-10', 'Bear 4e ch.12', 'Julius 2013 (Nobel 2021)', 'Coste et al. 2010', 'Woo et al. 2014'],
  build(ctx) {
    const T = tools(ctx), { g, ui, draw } = ctx;
    const S = { view: 'touch', proto: 'step', amp: 100, speed: 60, T: 32, cap: 0, ment: 0, aitc: false, ph: 7.4, bk: false, pge: false, ngf: false, nsaid: false, nav: 'normal', ramp: false };
    let tms = 0, X = 0, paused = false, budget = 0, hold = null, stepsC = null, lastP = -9, ts = 0, sens = 0, stepNo = 0, ph = [0, 0, 0], spk = [[], [], []], accS = [0, 0, 0], accF = 0, accC = 0;
    const F = { u1: 0, a1: 0, a2: 0, hp: 0, g: [0, 0, 0], rate: [0, 0, 0], Po: 0 }; // filter states
    const N = { Pv: 0, Pm: 0, Pa: 0, Vg: 0, rate: 0, Ph: 0 };
    const PL = {}; let L = null, LK = '', odor = null;
    PL.X = ctx.plot({ title: 'Skin indentation', series: [{ key: 'x', label: 'x (µm)', col: '#ffd24a', w: 2 }], yMin: -150, yMax: 250, yUnit: 'µm', xUnit: 'ms', win: 600, lines: [{ y: 0, col: '#6a8a98' }] });
    PL.G = ctx.plot({ title: 'Generator potentials (Piezo2 current)', series: [{ key: 'sa', label: 'SA I Merkel', col: '#ff9ad0', w: 2 }, { key: 'ra', label: 'RA I Meissner', col: '#7cffc9', w: 2 }, { key: 'pc', label: 'PC Pacinian', col: '#5ad8ff', w: 2 }], yMin: 0, yMax: 40, yUnit: 'mV', xUnit: 'ms', win: 600 });
    PL.T = ctx.plot({ title: 'Skin temperature', series: [{ key: 'T', label: 'T (°C)', col: '#ff8a5a', w: 2 }], yMin: 0, yMax: 58, yUnit: '°C', xUnit: 's', win: 20, lines: [{ y: 43, label: 'TRPV1 threshold 43', col: '#ff6b6b' }, { y: 26, label: 'TRPM8 26', col: '#5ad8ff' }] });
    PL.P = ctx.plot({ title: 'Channel open probability', series: [{ key: 'v', label: 'TRPV1', col: '#ff6b6b', w: 2 }, { key: 'm', label: 'TRPM8', col: '#5ad8ff', w: 2 }, { key: 'a', label: 'TRPA1', col: '#b8ff7a', w: 2 }], yMin: 0, yMax: 1, yUnit: 'prob.', xUnit: 's', win: 20 });
    PL.F = ctx.plot({ title: 'Nociceptor output', series: [{ key: 'r', label: 'firing (Hz)', col: '#ffd24a', w: 2.2 }, { key: 'vg', label: 'generator (mV×4)', col: '#ff9ad0' }], yMin: 0, yMax: 130, yUnit: 'Hz | mV×4', xUnit: 's', win: 20 });
    /* ----- touch model ----- */
    const period = () => S.proto === 'step' ? 700 : 100000;
    function stimX(t) {
      if (S.proto === 'step') { const u = t % 700; return S.amp * (u < 20 ? u / 20 : u < 420 ? 1 : u < 440 ? 1 - (u - 420) / 20 : 0); }
      if (S.proto === 'v50') return S.amp * 0.5 * Math.sin(TAU * 50 * t / 1000);
      return S.amp * 0.05 * Math.sin(TAU * 250 * t / 1000);
    }
    let prevX = 0, hpA = 0, hpB = 0, hpC = 0, lp1 = 0, lp2 = 0, lpSA = 0;
    function stepTouch(h) {
      X = stimX(tms);
      const hp = (u, x, tau) => u + (x - u) * h / tau;
      hpA = hp(hpA, X, 150); const saIn = 0.55 * X + 0.5 * (X - hpA); // slowly adapting: static plus transient
      hpB = hp(hpB, X, 25); const raIn = (X - hpB); lp1 += (raIn - lp1) * h / 2.5; // Meissner: band-pass 10-100 Hz
      const p1 = X - hpC; hpC = hp(hpC, X, 3); const p2 = p1 - F.hp; F.hp += (p1 - F.hp) * h / 3; lp2 += (p2 - lp2) * h / 0.45; // Pacinian: 2nd-order high-pass then low-pass
      F.g[0] = clamp(Math.abs(saIn) * 0.3, 0, 40); F.g[1] = clamp(Math.abs(lp1) * 0.9, 0, 40); F.g[2] = clamp(Math.abs(lp2) * 5 * (S.amp > 0 ? 1 : 0), 0, 40);
      F.Po = clamp(F.g[0] / 40, 0, 1);
      for (let i = 0; i < 3; i++) { F.rate[i] = clamp((F.g[i] - 3) * [7, 9, 14][i], 0, i === 2 ? 400 : 300); accS[i] += F.rate[i] * h / 1000; if (accS[i] >= 1) { accS[i] -= 1; spk[i].push(tms); } }
      tms += h;
    }
    /* ----- nociceptor model ----- */
    function stepNoci(dt) {
      if (S.ramp) { S.T = 30 + (tms % 12) * 2.1; sT.set(S.T, true); if (tms % 12 < 0.02) { } }
      const bk = S.bk ? 1 : 0, pg = S.pge ? (S.nsaid ? 0.1 : 1) : 0, ng = S.ngf ? 0.7 : 0, tgt = clamp(0.55 * bk + 0.6 * pg + ng, 0, 1); sens += (tgt - sens) * dt / 4;
      const Tth = 43 - 8 * sens, capEff = S.cap, hq = Math.max(0, 7.4 - S.ph);
      const a = (S.T - Tth) / 1.5 + 2.6 * Math.log(1 + capEff / 0.2) + 2.2 * hq * (1 + sens);
      N.Pv = 1 / (1 + Math.exp(-(a - 1.5)));
      N.Pm = 1 / (1 + Math.exp(-((26 - S.T) / 2.6 + 3 * Math.log(1 + S.ment / 4) - 2.5)));
      N.Pa = S.aitc ? 0.75 : 0.02 + 0.2 * (S.bk ? 1 : 0) * 0.5;
      N.Vg = 4 + 28 * (0.8 * N.Pv + 0.4 * N.Pa + 0.35 * N.Pm) - 4;
      const th = S.nav === 'cip' ? 60 : S.nav === 'ery' ? 3 : 10 - 4 * sens; N.th = th;
      N.rate = clamp((N.Vg - th) * 8, 0, 125); accF += N.rate * dt; if (accF >= 1) { accF -= 1; spk[0].push(tms); }
      tms += dt;
    }
    function pushP() {
      if (S.view === 'touch') { if (tms - lastP < 0.4) return; lastP = tms; PL.X.push(tms, { x: X }); PL.G.push(tms, { sa: F.g[0], ra: F.g[1], pc: F.g[2] }); }
      else { if (tms - lastP < 0.04) return; lastP = tms; PL.T.push(tms, { T: S.T }); PL.P.push(tms, { v: N.Pv, m: N.Pm, a: N.Pa }); PL.F.push(tms, { r: N.rate, vg: N.Vg * 4 }); }
    }
    function advance(x) {
      if (S.view === 'touch') { let left = x, n = 0; while (left > 1e-6 && n++ < 1200) { const h = Math.min(0.1, left); left -= h; stepTouch(h); pushP(); if (hold != null && tms >= hold) { paused = true; tPause.set(true, true); hold = null; break; } } }
      else { let left = x, n = 0; while (left > 1e-6 && n++ < 100) { const h = Math.min(0.02, left); left -= h; stepNoci(h); pushP(); if (hold != null && tms >= hold) { paused = true; tPause.set(true, true); hold = null; break; } } }
      for (let i = 0; i < 3; i++) while (spk[i].length && tms - spk[i][0] > (S.view === 'touch' ? 700 : 8)) spk[i].shift();
    }
    function reset(full) { tms = 0; X = 0; hpA = hpB = hpC = lp1 = lp2 = 0; F.hp = 0; spk = [[], [], []]; lastP = -9; hold = null; T.flow.clear(); for (const k in PL) PL[k].clear(); paused = false; tPause && tPause.set(false, true); if (full) { sens = 0; } }
    function setView(v) { S.view = v; LK = ''; }
    function setProto(p) { S.proto = p; selP.set(p, true); const w = p === 'step' ? 700 : p === 'v50' ? 120 : 40; for (const k of ['X', 'G']) PL[k].set('win', w); S.speed = p === 'step' ? 150 : p === 'v50' ? 25 : 8; sSp.set(S.speed, true); PL.X.set('yMin', p === 'step' ? -20 : -S.amp * 0.6); PL.X.set('yMax', p === 'step' ? S.amp * 1.3 : S.amp * 0.6); }
    function scen(view, o, h) { o = o || {}; reset(true); setView(view); S.ramp = false; tRamp.set(false, true); const set = (k, v, ctl) => { S[k] = v; ctl && ctl.set(v, true); }; if (view === 'touch') { setProto(o.proto || 'step'); set('amp', o.amp || 100, sAmp); PL.X.set('yMin', S.proto === 'step' ? -20 : -S.amp * 0.6); PL.X.set('yMax', S.proto === 'step' ? S.amp * 1.3 : S.amp * 0.6); tms = o.t0 || 0; } else { set('T', o.T != null ? o.T : 32, sT); set('cap', o.cap || 0, sCap); set('ment', o.ment || 0, sMen); set('aitc', !!o.aitc, tAitc); set('ph', o.ph || 7.4, sPh); set('bk', !!o.bk, tBk); set('pge', !!o.pge, tPge); set('ngf', !!o.ngf, tNgf); set('nsaid', !!o.nsaid, tNs); S.nav = o.nav || 'normal'; selNav.set(S.nav, true); if (o.ramp) { S.ramp = true; tRamp.set(true, true); } for (const k of ['T', 'P', 'F']) PL[k].set('win', o.win || 20); if (o.sens) sens = o.sens; } hold = h != null ? h : null; if (view === 'noci') { stepNoci(0.02); tms = 0; for (const k in PL) PL[k].clear(); } }

    /* ---------- controls ---------- */
    const selP = ui.select('Touch stimulus', [['step', 'Indentation step (ramp-and-hold)'], ['v50', 'Vibration 50 Hz'], ['v250', 'Vibration 250 Hz']], 'step', v => { setProto(v); reset(); });
    const sAmp = ui.slider('Stimulus amplitude', 10, 250, 5, S.amp, v => { S.amp = v; if (S.view === 'touch') { PL.X.set('yMax', S.proto === 'step' ? v * 1.3 : v * 0.6); PL.X.set('yMin', S.proto === 'step' ? -20 : -v * 0.6); } }, 'µm');
    const sT = ui.slider('Skin temperature', 0, 55, 0.5, S.T, v => S.T = v, '°C');
    const tRamp = ui.toggle('Heat ramp 30 → 51 °C', false, v => { S.ramp = v; });
    const sCap = ui.slider('Capsaicin', 0, 10, 0.1, S.cap, v => S.cap = v, 'µM');
    const sMen = ui.slider('Menthol', 0, 100, 1, S.ment, v => S.ment = v, 'µM');
    const sPh = ui.slider('pH (acid)', 5.5, 7.4, 0.05, S.ph, v => S.ph = v, '');
    const tAitc = ui.toggle('Mustard oil / wasabi (AITC)', false, v => S.aitc = v);
    const tBk = ui.toggle('Bradykinin (B2R → PLC/PKC)', false, v => S.bk = v);
    const tPge = ui.toggle('PGE₂ (EP → PKA)', false, v => S.pge = v);
    const tNgf = ui.toggle('NGF (TrkA)', false, v => S.ngf = v);
    const tNs = ui.toggle('NSAID (block COX, ↓PGE₂)', false, v => S.nsaid = v);
    const selNav = ui.select('Nav1.7 (SCN9A)', [['normal', 'Normal'], ['cip', 'Loss of function (CIP)'], ['ery', 'Gain of function (erythromelalgia)']], 'normal', v => S.nav = v);
    ui.button('Reset', () => { reset(true); stepsC && stepsC.go(0); });
    const sSp = ui.slider('Slow motion (touch)', 1, 400, 1, S.speed, v => S.speed = v, 'ms/s');
    const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
    const rA = ui.readout('Afferent 1 / 2 / 3 (SA, RA, PC)'), rT = ui.readout('TRPV1 / TRPM8 / TRPA1'), rN = ui.readout('Nociceptor firing / sensitisation');
    ctx.text(`<p><b>Touch.</b> <b>Piezo2</b> (Nobel 2021, Patapoutian; Coste 2010) is a ~2.5 MDa homotrimeric, propeller-shaped, curved mechanosensitive cation channel (38 TM helices per protomer). It locally bends the bilayer into a dome; membrane tension flattens the dome, pulling the blades and opening the central pore (force-from-lipids, with tethers). It is non-selective (Na⁺, K⁺, Ca²⁺) and inactivates in ~ 5–10 ms. <b>Merkel cell-neurite complexes</b> (SA I; fine detail, edges, braille; ~Piezo2 in both Merkel cell and neurite), <b>Meissner corpuscles</b> (RA I; flutter 10–60 Hz, grip slip), <b>Pacinian corpuscles</b> (RA II; vibration 100–400 Hz, peak ~ 250 Hz, 1 µm displacement) and <b>Ruffini endings</b> (SA II; skin stretch) share Piezo2; <b>adaptation is largely set by accessory structures</b>: the Pacinian onion of ~20-60 lamellae and fluid filters out static pressure (a high-pass mechanical filter), Meissner lamellar cells similarly, Merkel complexes less so.</p>
<p class="eq">generator(SA) ≈ 0.55x + 0.5·hp<sub>150</sub>(x) · generator(RA) = lp<sub>2.5</sub>[hp<sub>25</sub>(x)] · generator(PC) = lp<sub>0.45</sub>[hp<sub>3</sub>²(x)] · rate = g·(V<sub>gen</sub> − θ)</p>
<p><b>Nociception.</b> Free endings of Aδ (thin myelinated, ~5–30 m/s, fast sharp pain) and C fibres (unmyelinated, ~1 m/s, slow burning pain) express <b>TRPV1</b> (Nobel 2021, Julius; heat &gt; ~43 °C, capsaicin, H⁺, vanilloids; P<sub>Ca</sub>/P<sub>Na</sub> ≈ 10), <b>TRPM8</b> (cold &lt; ~26 °C, menthol, icilin), <b>TRPA1</b> (mustard oil/wasabi, acrolein, reactive electrophiles via cysteine modification, cold in some species) and <b>Nav1.7</b> (threshold amplifier near rest), <b>Nav1.8</b> (TTX-resistant, carries the spike upstroke; works at cold) and Nav1.9 (persistent, sets resting excitability). Inflammatory mediators produce <b>peripheral sensitisation</b>: <b>bradykinin</b> (B2R → PLC → PKCε), <b>PGE₂</b> (EP2/4 → cAMP → PKA), <b>NGF</b> (TrkA → PI3K/Src; also upregulates TRPV1) phosphorylate TRPV1 and Nav1.8 and lower the heat threshold from 43 °C to body temperature (and below), causing hyperalgesia and allodynia. Substance P/CGRP released peripherally cause neurogenic inflammation.</p>
<div class="clin"><b>Clinical.</b> <b>NSAIDs</b> (ibuprofen, aspirin) inhibit COX-1/2, lowering PGE₂ and so sensitisation (use the toggle). <b>Capsaicin</b> patches/cream (8 %) deplete and defunctionalise TRPV1 fibres (neuropathic pain). <b>SCN9A (Nav1.7)</b>: loss of function causes <b>congenital insensitivity to pain</b> (and anosmia); gain-of-function causes <b>inherited erythromelalgia</b> and paroxysmal extreme pain disorder. <b>Lidocaine</b> and <b>carbamazepine</b> block Nav channels; <b>opioids</b> (μ-receptor, Gi) lower cAMP, open GIRK and shut Cav2.2 in nociceptors and dorsal horn; <b>ziconotide</b> blocks Cav2.2. <b>Merkel-cell carcinoma</b>, peripheral neuropathies and <b>PIEZO2 loss</b> (loss of touch/proprioception, Marsili syndrome) are examples where mechanotransduction fails. <b>Central sensitisation</b> (NMDA-dependent wind-up in dorsal horn) and the <b>gate-control</b> idea (Aβ touch inhibition of C-fibre input) modulate pain centrally.</div>`);

    function proto(p) { return p; }
    stepsC = ctx.steps([
      { t: 'Piezo2: a force-from-lipids gate', d: 'The skin is indented; the membrane of the receptor terminal is stretched. <b>Piezo2</b> sits in a bilayer dome: tension flattens the dome (the energy of this flattening is stored in the curved blades), which pulls the blades and opens the 3-fold pore. This takes microseconds and needs no second messenger; half-activation at ~ 1–4 mN/m membrane tension; cations (Na⁺, Ca²⁺) enter and the terminal depolarises (inset, top right).', enter() { scen('touch', { proto: 'step', amp: 100 }, 30); } },
      { t: 'SA I: Merkel complex, sustained response', d: 'A maintained indentation (here 100 µm step) produces a Piezo2 generator potential that decays only partially: the Merkel cell-neurite complex is <b>slowly adapting</b>, firing throughout the hold and reporting pressure, edges and curvature at the highest spatial acuity (~0.5 mm). Pink trace (plot) is its generator potential; spikes below.', enter() { scen('touch', { proto: 'step', amp: 100 }, 250); } },
      { t: 'RA I: Meissner corpuscle responds to change', d: 'Meissner corpuscles (dermal papillae of glabrous skin, ~ 20 mm⁻² fingertip) respond to the <b>onset and offset</b> of indentation, and to flutter (10–60 Hz). Layered lamellar cells filter the static component so only velocity-like transients reach the ending: a band-pass filter (green). They signal slip between object and fingertip.', enter() { scen('touch', { proto: 'step', amp: 100 }, 620); } },
      { t: 'Vibration at 50 Hz: RA I preferred', d: 'With a 50 Hz sine the Meissner (RA I) generator is large and phase-locked while the SA I is weakly modulated and the Pacinian response is small. The three afferents form parallel channels with different frequency tuning (Bolanowski 4-channel model: Merkel &lt; 10 Hz, Meissner 10–60 Hz, Pacinian 50–500 Hz).', enter() { scen('touch', { proto: 'v50', amp: 100 }, 80); } },
      { t: 'Pacinian corpuscle: a mechanical high-pass filter', d: 'At 250 Hz the <b>Pacinian corpuscle</b> (RA II; ~1 mm onion of 20–60 lamellae around a single axon ending in the deep dermis) responds to ~1 µm vibration and fires 1:1 with the stimulus. The fluid-filled lamellae slip under maintained pressure, so only fast components reach the axon ending: a mechanical <b>second-order high-pass filter</b> (blue). Remove the capsule and the response becomes slowly adapting.', enter() { scen('touch', { proto: 'v250', amp: 100 }, 30); } },
      { t: 'Heat: TRPV1 gating at 43 °C', d: 'In a nociceptor ending, warming above ~43 °C opens <b>TRPV1</b> (very high temperature coefficient, Q<sub>10</sub> ≈ 20–40, so its opening is a steep function of T). Ca²⁺ and Na⁺ flow in and depolarise; above threshold Nav1.7/1.8 generate spikes that signal burning pain along C and Aδ fibres. Here the skin temperature is ramped from 30 to 51 °C.', enter() { scen('noci', { ramp: true, win: 12 }, null); } },
      { t: 'Capsaicin and protons: more ways to open TRPV1', d: '<b>Capsaicin</b> (chilli) binds the vanilloid pocket between S3-S4 and the S4-S5 linker, shifting the gating curve so the channel opens at body temperature: the "hot" taste. <b>Protons</b> (pH &lt; 6.5; ischaemia, inflammation) potentiate and open TRPV1 and activate ASICs. Heat, capsaicin and H⁺ summate: the same channel integrates them. Here 1 µM capsaicin at 34 °C.', enter() { scen('noci', { T: 34, cap: 1.5 }, null); } },
      { t: 'Cold: TRPM8, and TRPA1 for reactive irritants', d: '<b>TRPM8</b> opens below ~26 °C and with menthol (a cooling agonist: ~ shifts the threshold upward by ~ 10 °C), making cool and menthol feel alike. <b>TRPA1</b> is a ~ 1000 residue, 16-ankyrin-repeat channel covalently opened by electrophiles (allyl isothiocyanate in mustard/wasabi, acrolein, 4-HNE), and so reports tissue damage and oxidative stress. Mustard oil at 33 °C and menthol at 28 °C here.', enter() { scen('noci', { T: 25, ment: 40, aitc: true }, null); } },
      { t: 'Nav1.7 and Nav1.8: from generator to spike', d: 'The generator potential from TRP channels is small (~10–25 mV). <b>Nav1.7</b> activates at very depolarised-near-rest potentials and amplifies small depolarisations, setting the threshold; <b>Nav1.8</b> (TTX-resistant; slow inactivation, works at cold) carries most of the spike upstroke. Loss of Nav1.7 (SCN9A, congenital insensitivity to pain) means the same generator potential never reaches threshold; gain-of-function (erythromelalgia) lowers it. Here: 47 °C with normal Nav1.7. Use the selector to see CIP or erythromelalgia.', enter() { scen('noci', { T: 47 }, null); } },
      { t: 'Peripheral sensitisation', d: 'Tissue injury releases <b>bradykinin, PGE₂, NGF, H⁺, ATP, cytokines</b> (the "inflammatory soup"). Their GPCR/kinase pathways phosphorylate TRPV1 (PKC, PKA) and Nav1.8, lowering TRPV1 heat threshold from 43 °C to ~ 35 °C: normally non-painful warmth now hurts (<b>hyperalgesia</b>). Sensitisation builds with τ ≈ 4 s here. Skin at 38 °C with bradykinin + PGE₂ + NGF.', enter() { scen('noci', { T: 38, bk: true, pge: true, ngf: true, win: 40 }, null); for (const k of ['T', 'P', 'F']) PL[k].set('win', 40); } },
      { t: 'NSAIDs and Nav1.7 mutations', d: 'NSAIDs block COX and so PGE₂ synthesis, removing that arm of sensitisation (use the toggle while PGE₂ is on). Genetic Nav1.7 changes are dramatic: <b>CIP</b> (no pain, but normal touch) and <b>erythromelalgia</b> (burning pain triggered by mild warmth). Therapeutic Nav1.8 blockers (suzetrigine, 2025) work on this logic: selectively reduce nociceptor excitability without CNS effects or opioid addiction.', enter() { scen('noci', { T: 38, pge: true, bk: true, nsaid: true, win: 40 }, null); for (const k of ['T', 'P', 'F']) PL[k].set('win', 40); } },
      { t: 'Beyond the ending: gate control and central sensitisation', d: 'Aβ touch fibres can inhibit pain transmission at the dorsal horn (Melzack-Wall gate: rubbing a bumped shin relieves pain). Sustained C-fibre input causes <b>wind-up</b> and <b>central sensitisation</b> via NMDA-receptor and BDNF/TrkB mechanisms, amplifying pain. Opioids act pre- and post-synaptically at the same dorsal-horn synapses and in descending PAG–RVM pathways.', enter() { scen('noci', { T: 36, bk: true, pge: true }, null); } }
    ]);

    /* ---------- scene ---------- */
    function layout() { L = T.layout(S.view === 'touch' ? ['G', 'X'] : ['F', 'P', 'T']); LK = S.view + L.key; odor = T.cloud(18, SP.odor, 6, () => [10, 54, L.W - 10, L.sceneH * 0.22], 30); }
    function piezoInset(cx, cy, R, op, t) {
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = 'rgba(4,16,24,.92)'; g.fill(); g.strokeStyle = 'rgba(57,225,255,.5)'; g.lineWidth = 1.5; g.stroke(); g.clip();
      const f = R / 70, d = lerp(26, 4, op) * f, w = 62 * f, yb = cy + 8 * f;
      // bilayer outer / inner leaflets forming a dome
      for (const off of [0, 11]) { g.strokeStyle = off ? '#2a4a5a' : '#6fb7d0'; g.lineWidth = 5 * f; g.beginPath(); g.moveTo(cx - 70 * f, yb + off * f); g.quadraticCurveTo(cx - 28 * f, yb + off * f, cx - 12 * f, yb - d + off * f * 0.5 + 0); g.quadraticCurveTo(cx, yb - d * 1.1 + off * f, cx + 12 * f, yb - d + off * f * 0.5); g.quadraticCurveTo(cx + 28 * f, yb + off * f, cx + 70 * f, yb + off * f); g.stroke(); }
      // blades
      g.fillStyle = '#c85a98'; g.strokeStyle = '#ffd0e8'; g.lineWidth = 1; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 4 * f, yb - d + 6 * f); g.quadraticCurveTo(cx + s * 28 * f, yb - d + 8 * f, cx + s * 52 * f, yb - d * 0.1 - 6 * f); g.lineTo(cx + s * 52 * f, yb - d * 0.1 + 4 * f); g.quadraticCurveTo(cx + s * 26 * f, yb - d + 20 * f, cx + s * 4 * f, yb - d + 16 * f); g.closePath(); g.fill(); g.stroke(); }
      // pore plug
      const gp = lerp(0, 9, op) * f; T.blob(cx - 5 * f - gp, yb - d + 12 * f, 8 * f, 26 * f, '#e07ab8', 3); T.blob(cx + 5 * f + gp, yb - d + 12 * f, 8 * f, 26 * f, '#e07ab8', 3); T.blob(cx, yb - d - 12 * f, 22 * f, 10 * f, '#a04a80', 4);
      // tension arrows
      const ta = clamp(op * 1.3, 0.1, 1); g.globalAlpha = 0.4 + 0.6 * ta; draw.arrow(g, cx - 42 * f, yb + 28 * f, cx - 66 * f, yb + 28 * f, '#ffd24a', 1.6); draw.arrow(g, cx + 42 * f, yb + 28 * f, cx + 66 * f, yb + 28 * f, '#ffd24a', 1.6); g.globalAlpha = 1;
      if (op > 0.15) for (let i = 0; i < 3; i++) { const u = ((t * 0.9 + i / 3) % 1); draw.ion(g, cx + Math.sin(i * 2 + t * 3) * 4 * f, lerp(cy - 60 * f, cy + 56 * f, u), i === 1 ? 'ca' : 'na', 4.6 * f); }
      g.restore();
      T.txt('Piezo2 trimer', cx, cy - R - 9, '#8fe8ff', 9.5, 'center', { mono: true }); if (R > 50) T.txt('tension flattens dome → pore opens', cx, cy + R + 10, '#ffd24a', 9, 'center', { mono: true });
    }
    function drawTouch(t) {
      const W = L.W, H = L.sceneH, mob = W < 520, skinW = mob ? W : W * 0.64, yS = H * 0.2, yE = H * 0.34, yD = H * 0.36;
      T.txt('x ' + X.toFixed(0) + ' µm   t ' + tms.toFixed(0) + ' ms' + (paused ? '  · paused' : ''), 10, 14, '#39e1ff', 11, 'left', { mono: true, bold: true });
      const dent = clamp(X / 250, -0.4, 1) * 16;
      // skin
      g.save(); g.beginPath(); g.moveTo(0, yS + dent * 0); const mx = skinW * 0.34; g.lineTo(mx - 40, yS); g.quadraticCurveTo(mx, yS + dent * 1.4, mx + 40, yS); g.lineTo(skinW, yS); g.lineTo(skinW, H - 8); g.lineTo(0, H - 8); g.closePath(); g.fillStyle = 'rgba(255,176,74,.07)'; g.fill(); g.strokeStyle = 'rgba(255,176,74,.5)'; g.lineWidth = 1.5; g.stroke(); g.restore();
      g.fillStyle = 'rgba(255,176,74,.08)'; g.fillRect(0, yS + 2, skinW, yE - yS - 2); g.strokeStyle = 'rgba(255,176,74,.35)'; g.beginPath(); g.moveTo(0, yE); g.lineTo(skinW, yE); g.stroke();
      T.txt('EPIDERMIS', 6, yS + 10, '#ffcb8a', 9, 'left', { mono: true, alpha: 0.9 }); T.txt('DERMIS', 6, yE + 10, '#d8a070', 9, 'left', { mono: true, alpha: 0.9 }); T.txt('SUBCUTIS', 6, H * 0.64 + 10, '#b08a60', 9, 'left', { mono: true, alpha: 0.8 });
      // probe
      const py = yS - 16 + dent * 1.4 * 0.6; g.fillStyle = '#c0c8d0'; draw.roundRect(g, mx - 10, py - 20, 20, 20, 5); g.fill(); g.fillRect(mx - 3, 36, 6, py - 20 - 36); draw.arrow(g, mx + 22, py - 18, mx + 22, py - 18 + (X > 0 ? 12 : 0) + (S.proto === 'step' ? 0 : 0), '#ffd24a', 1.5); T.txt('probe', mx + 30, py - 12, '#c0c8d0', 9.5, 'left', { mono: true });
      // receptors
      const rx = [skinW * 0.12 + (mob ? 6 : 0), skinW * 0.46, skinW * 0.78], ry = [yE - 8, yE + 20, H * 0.6];
      const cols = ['#ff9ad0', '#7cffc9', '#5ad8ff'];
      // axons
      rx.forEach((x, i) => { g.strokeStyle = cols[i]; g.lineWidth = 2; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(x, ry[i] + (i === 2 ? 28 : 8)); g.lineTo(x, H - 34); g.stroke(); g.globalAlpha = 1; for (const s of spk[i]) { const age = (tms - s); const u = age / (S.proto === 'step' ? 60 : 8); if (u >= 0 && u < 1) draw.ion(g, x, lerp(ry[i] + 10, H - 34, u), { col: cols[i], sym: ' ' }, 4.6); } });
      // Merkel
      g.fillStyle = '#c85a98aa'; g.strokeStyle = '#ff9ad0'; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(rx[0] - 18 + k * 18, ry[0] - 2, 8, 6, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = '#ff9ad0'; g.beginPath(); g.moveTo(rx[0] - 18 + k * 18, ry[0] + 4); g.lineTo(rx[0], ry[0] + 12); g.stroke(); }
      T.glow(rx[0], ry[0], 30, '#ff9ad0', 0.5 * clamp(F.g[0] / 20, 0, 1)); T.pill('SA I · Merkel (Piezo2)', rx[0] + (mob ? 38 : 24), ry[0] - 26 + (mob ? 6 : 0), '#ff9ad0', mob ? 9 : 10);
      // Meissner (stacked lamellae in dermal papilla)
      g.strokeStyle = cols[1]; g.fillStyle = 'rgba(124,255,201,.18)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(rx[1], ry[1] - 4, 22 - k * 3.5, 8 - k * 1, 0, 0, TAU); g.fill(); g.stroke(); } T.glow(rx[1], ry[1], 32, '#7cffc9', 0.5 * clamp(F.g[1] / 20, 0, 1)); T.pill('RA I · Meissner', rx[1] + (mob ? 4 : 0), ry[1] - 28, '#7cffc9', mob ? 9 : 10);
      // Pacinian
      for (let k = 0; k < 10; k++) { g.strokeStyle = 'rgba(90,216,255,' + (0.9 - k * 0.07) + ')'; g.fillStyle = 'rgba(90,216,255,.05)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(rx[2], ry[2], 36 - k * 3.2, 25 - k * 2.2, 0, 0, TAU); g.fill(); g.stroke(); }
      g.fillStyle = '#5ad8ff'; g.beginPath(); g.arc(rx[2], ry[2], 3, 0, TAU); g.fill(); T.glow(rx[2], ry[2], 44, '#5ad8ff', 0.5 * clamp(F.g[2] / 20, 0, 1)); T.pill('RA II · Pacinian (onion)', rx[2] + (mob ? -16 : 0), ry[2] - 38, '#5ad8ff', mob ? 9 : 10);
      T.txt('spike trains →', 6, H - 20, '#9ac0d0', 9, 'left', { mono: true });
      rx.forEach((x, i) => T.txt(Math.round(F.rate[i]) + ' /s', x, H - 12, cols[i], 10, 'center', { mono: true, bold: true }));
      // inset + raster
      const R = mob ? 44 : Math.min(W * 0.16, H * 0.17, 90);
      piezoInset(mob ? W - R - 6 : W * 0.82, mob ? 62 : H * 0.28, R, F.Po, t);
      if (!mob) { const rx0 = W * 0.66, rw = W * 0.32, ry0 = H * 0.56; T.txt('Spike rasters (last ' + (S.proto === 'step' ? 700 : S.proto === 'v50' ? 120 : 40) + ' ms)', rx0, ry0 - 8, '#d8f6ff', 10, 'left', { bold: true }); const win = S.proto === 'step' ? 700 : S.proto === 'v50' ? 120 : 40; ['SA I', 'RA I', 'PC'].forEach((nm, i) => { const yy = ry0 + 14 + i * 28; g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(rx0, yy - 10, rw, 22); T.txt(nm, rx0 + 3, yy + 1, cols[i], 9.5, 'left', { mono: true, bold: true }); g.strokeStyle = cols[i]; g.lineWidth = 1.4; g.beginPath(); for (const s of spk[i]) { const u = (s - (tms - win)) / win; if (u < 0 || u > 1) continue; const xx = rx0 + 30 + u * (rw - 34); g.moveTo(xx, yy - 7); g.lineTo(xx, yy + 8); } g.stroke(); }); }
      T.flow.draw();
    }
    function drawNoci(t) {
      const W = L.W, H = L.sceneH, th = H < 300 ? 22 : 30, yP = Math.round(H * 0.36), yc = yP + th / 2, mob = W < 520, X = f => f * W, P = N;
      T.txt('Skin ' + S.T.toFixed(1) + ' °C', 10, 14, '#ff8a5a', mob ? 14 : 17, 'left', { mono: true, bold: true });
      T.txt('firing ' + N.rate.toFixed(0) + ' Hz · generator ' + N.Vg.toFixed(1) + ' mV (θ ' + (N.th || 0).toFixed(0) + ')', 10, 34, '#ffd24a', mob ? 10 : 11.5, 'left', { mono: true });
      if (sens > 0.05) T.txt('SENSITISED ' + Math.round(sens * 100) + ' %', W - 8, 14, '#ff9ad0', 11.5, 'right', { mono: true, bold: true });
      draw.membrane(g, 0, yP, W, th, { t, gaps: [0.12, 0.3, 0.47, 0.64, 0.8].map(f => [X(f), 21]).concat([[X(0.93), 20]]), shade: true, above: yP - 60, below: 60 });
      T.txt('SKIN / EXTRACELLULAR', 8, yP - 9, '#5ad8ff', 9, 'left', { mono: true, alpha: .8 }); T.txt('FREE NERVE ENDING (C / Aδ)', 8, yP + th + 12, '#ffb04a', 9, 'left', { mono: true, alpha: .8 });
      const ch = [[0.12, 'TRPV1', '#e86a6a', P.Pv], [0.3, 'TRPM8', '#5ad8ff', P.Pm], [0.47, 'TRPA1', '#7acc5a', P.Pa]];
      ch.forEach(c => { T.pore(X(c[0]), yc, { th, open: c[3], gapMax: 9, col: c[2] }); T.pill(c[1], X(c[0]), yP - 22, c[2], mob ? 9 : 10); });
      const spiking = N.rate > 3; draw.channel(g, X(0.64), yc, 'nav', 'closed', t, { th, scale: mob ? 0.8 : 1, gate: spiking ? 1 : 0, s4: spiking ? 1 : 0, plug: 0 }); T.pill('Nav1.7' + (S.nav === 'cip' ? ' ✕' : S.nav === 'ery' ? ' GoF' : ''), X(0.64), yP - 22, S.nav === 'cip' ? '#999' : '#ffb07a', mob ? 9 : 10);
      draw.channel(g, X(0.8), yc, 'nav', 'closed', t, { th, scale: mob ? 0.8 : 1, gate: spiking ? 1 : 0, s4: spiking ? 1 : 0, plug: spiking ? 0.7 : 0 }); T.pill('Nav1.8', X(0.8), yP - 22, '#ff9a5a', mob ? 9 : 10);
      draw.channel(g, X(0.93), yc, 'gpcr', 'inactive', t, { th, act: sens > 0.2 ? 1 : 0, bound: sens > 0.2 }); T.pill('GPCR', X(0.93), yP - 22, '#ff9ad0', mob ? 9 : 10);
      // sensitisation: PKC/PKA phosphorylation on TRPV1
      if (sens > 0.1) { g.save(); g.globalAlpha = clamp(sens * 1.5, 0, 1); draw.ion(g, X(0.12) + 14, yP + th + 18, { col: '#ffd24a', sym: 'P' }, 6); draw.ion(g, X(0.64) + 14, yP + th + 18, { col: '#ffd24a', sym: 'P' }, 6); g.restore(); T.pill(S.bk ? 'PKC / PKA' : 'PKA', X(0.3), yP + th + 30, '#ffd24a', 9.5); draw.arrow(g, X(0.3) - 36, yP + th + 30, X(0.12) + 12, yP + th + 22, '#ffd24a', 1.2); }
      // extracellular agonists
      odor.step(ctx.dtv); let ai = 0; const add = (n, sp) => { for (let i = 0; i < n && ai < odor.a.length; i++, ai++) draw.ion(g, odor.a[ai].x, odor.a[ai].y, sp, 6); };
      add(Math.round(S.cap / 10 * 6 + (S.cap > 0 ? 1 : 0)), { col: '#ff5a3a', sym: 'Cap' }); add(Math.round(S.ment / 100 * 5 + (S.ment > 0 ? 1 : 0)), { col: '#6af0d0', sym: 'Men' }); add(S.aitc ? 3 : 0, { col: '#c8e04a', sym: 'AITC' }); add(Math.round(Math.max(0, 7.4 - S.ph) * 3), SP.hplus); add(S.bk ? 3 : 0, { col: '#ff6bd8', sym: 'BK' }); add(S.pge && !S.nsaid ? 3 : S.pge ? 1 : 0, { col: '#ffd24a', sym: 'PGE' }); add(S.ngf ? 3 : 0, { col: '#b48cff', sym: 'NGF' });
      // heat wave glyphs
      const hh = clamp((S.T - 30) / 25, 0, 1), cc = clamp((30 - S.T) / 30, 0, 1); if (hh > 0.05) { g.save(); g.strokeStyle = '#ff6a3a'; g.globalAlpha = 0.25 + 0.6 * hh; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); for (let j = 0; j < 10; j++) { const xx = W * (0.06 + k * 0.28) + Math.sin(j * 0.9 + t * 4 + k) * 5, yy = 56 + j * 4; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } g.restore(); } else if (cc > 0.1) { g.save(); g.fillStyle = '#9ae8ff'; g.globalAlpha = 0.3 + 0.5 * cc; for (let k = 0; k < 8; k++) g.fillRect(W * (0.06 + k * 0.12) + Math.sin(t + k) * 4, 60 + (k % 3) * 8, 3, 3); g.restore(); }
      // flux
      accC += ctx.dtv; const rate1 = P.Pv * 10 + P.Pa * 6 + P.Pm * 6; if (accC > 1 / Math.max(rate1, 0.5)) { accC = 0; const r = Math.random() * (P.Pv + P.Pa + P.Pm + 1e-6), c = r < P.Pv ? 0.12 : r < P.Pv + P.Pm ? 0.3 : 0.47; if (rate1 > 0.8) T.flow.add(Math.random() < (c === 0.12 ? 0.3 : 0.2) ? 'ca' : 'na', [[X(c) + rnd(-5, 5), yP - 26], [X(c), yc], [X(c) + rnd(-9, 9), yP + th + 36]], 0.6, 6, 0, true); }
      T.flow.draw();
      // axon and spikes
      const ay = H - 44; g.strokeStyle = '#8aa4b2'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, ay); g.lineTo(W, ay); g.stroke(); T.txt('axon → dorsal horn', W - 6, ay - 10, '#8aa4b2', 9.5, 'right', { mono: true }); for (const s of spk[0]) { const u = (tms - s) / 1.2; if (u >= 0 && u < 1) draw.ion(g, lerp(X(0.64), W - 6, u), ay, { col: '#ffd24a', sym: ' ' }, 5.5); }
      const bw = W * 0.3; T.txt('perceived pain (proxy)', 8, H - 14, '#ffcb8a', 9.5, 'left', { mono: true }); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(W * 0.34, H - 20, bw, 9); g.fillStyle = '#ff6a4a'; g.fillRect(W * 0.34, H - 20, bw * clamp(N.rate / 100, 0, 1), 9); T.txt((N.rate / 12).toFixed(1) + ' / 10', W * 0.34 + bw + 6, H - 15, '#ffd24a', 10, 'left', { mono: true });
    }
    reset(true); layout(); ctx.dtv = 0.016;
    return {
      frame(dt, t) {
        ctx.dtv = dt; if (!L || LK !== S.view + ctx.W() + 'x' + ctx.H()) layout();
        if (!paused) { budget = Math.min(budget + dt * (S.view === 'touch' ? S.speed : 1), S.view === 'touch' ? 40 : 0.1); advance(budget); budget = 0; }
        T.flow.update(dt); if (S.view === 'touch') drawTouch(t); else drawNoci(t);
        L.rects.forEach(r => PL[r.k].draw(g, r.x, r.y, r.w, r.h));
        rA.set(F.rate.map(v => Math.round(v)).join(' / ') + ' spikes/s'); rT.set((N.Pv * 100).toFixed(0) + ' / ' + (N.Pm * 100).toFixed(0) + ' / ' + (N.Pa * 100).toFixed(0) + ' %'); rN.set(N.rate.toFixed(0) + ' Hz / ' + Math.round(sens * 100) + ' %');
      },
      resize() { LK = ''; }
    };
  }
});

/* ======================= 5. GLIA ======================= */
CELL.register({
  id: 'glia', group: 'Glia and support', title: 'Glia: myelin, astrocytes and microglia', level: 'core',
  summary: 'Oligodendrocyte and Schwann cell myelination with saltatory conduction and MS conduction block; the astrocyte tripartite synapse (EAAT uptake, glutamine cycle, Kir4.1 K⁺ buffering, lactate, neurovascular coupling, AQP4/BBB); microglial surveillance and complement-mediated synaptic pruning.',
  refs: ['Kandel 6e ch.1 & 7', 'Purves 6e ch.1', 'Bear 4e ch.2', 'Stevens et al. 2007 (C1q/C3)', 'Nave & Werner 2014', 'Allen & Eroglu 2017'],
  build(ctx) {
    const T = tools(ctx), { g, ui, draw } = ctx;
    const S = { view: 'myelin', cell: 'olig', gr: 0.65, D: 8, demy: false, fever: false, ap4: false, rate: 10, eaat: true, kir: true, gj: true, nmo: false, speed: 2, act: 1, comp: true, inflam: false, trem: true, microSp: 1.5 };
    let tms = 0, budget = 0, paused = false, hold = null, stepsC = null, lastP = -9, wrapT = 1, injury = 0, tPulse = 0, lat = [0, 0];
    const A = { K: 3, G: 0.03, Ca: 0.1, D: 100, burst: 0 };
    let syn = [], day = 0, popN = 0;
    const PL = {}; let L = null, LK = '';
    PL.A = ctx.plot({ title: 'Conduction velocity', series: [{ key: 'vm', label: 'myelinated (m/s)', col: '#7cffc9', w: 2.2 }, { key: 'vu', label: 'unmyelinated, same axon (m/s)', col: '#ffb04a', w: 2 }, { key: 'sf', label: 'safety×10', col: '#ff9ad0' }], yMin: 0, yMax: 100, yUnit: 'm/s', xUnit: 's', win: 30 });
    PL.K = ctx.plot({ title: 'Extracellular [K⁺]', series: [{ key: 'K', label: '[K⁺]o (mM)', col: '#b48cff', w: 2.2 }], yMin: 2, yMax: 16, yUnit: 'mM', xUnit: 's', win: 30, lines: [{ y: 3, label: 'rest 3 mM', col: '#6a8a98' }, { y: 12, label: 'seizure threshold ~12', col: '#ff8a8a' }] });
    PL.G = ctx.plot({ title: 'Extrasynaptic glutamate', series: [{ key: 'G', label: '[Glu] (µM)', col: '#ffe066', w: 2.2 }], yMin: 0, yMax: 6, yUnit: 'µM', xUnit: 's', win: 30, lines: [{ y: 1, label: 'NMDA spillover ~1 µM', col: '#ff8a8a' }] });
    PL.V = ctx.plot({ title: 'Astrocyte Ca²⁺ and capillary diameter', series: [{ key: 'ca', label: 'astro Ca²⁺ (×100 nM)', col: '#7cffc9', w: 2 }, { key: 'd', label: 'vessel diameter (%/100)', col: '#ff6b6b', w: 2.2 }], yMin: 0, yMax: 2, yUnit: 'a.u.', xUnit: 's', win: 30 });
    PL.S = ctx.plot({ title: 'Synapse number during development', series: [{ key: 'n', label: 'synapses (% of P5)', col: '#7cffc9', w: 2.2 }, { key: 'w', label: 'mean strength of survivors (%)', col: '#ffd24a', w: 2 }, { key: 'tag', label: 'C3-tagged (%)', col: '#ff9ad0' }], yMin: 0, yMax: 110, yUnit: '%', xUnit: 'days', win: 30 });
    /* ---- myelin model ---- */
    const cvMy = (D, g) => g >= 0.98 ? 1.0 * Math.sqrt(D) : 14 * D * g * Math.sqrt(-Math.log(g));
    const cvUn = (D, g) => 1.0 * Math.sqrt(Math.max(0.3, D * Math.min(g, 1)));
    const demyF = () => S.demy ? (S.fever ? 0.5 : S.ap4 ? 0.8 : 0.62) : 1;
    /* ---- astro model ---- */
    function stepA(dt) {
      const f = A.burst > 0 ? 60 : S.rate; if (A.burst > 0) A.burst -= dt;
      const kir = S.kir ? (S.nmo ? 0.5 : 1) : 0.08, gj = S.gj ? 1 : 0, kK = 0.5 + 3.5 * kir * (0.4 + 0.6 * gj) * (S.nmo ? 0.75 : 1);
      A.K += (0.1 * f - kK * (A.K - 3)) * dt; A.K = clamp(A.K, 2.5, 30);
      const kU = S.eaat ? (S.nmo ? 9 : 25) : 2.2; A.G += (0.4 * f / 1 - kU * (A.G - 0.025) * 1) * dt * 0.1 * 10 / 10; A.G = clamp(A.G, 0.02, 60);
      A.Ca += ((2 * A.G / (A.G + 0.5) + 0.1) * (S.nmo ? 0.6 : 1) - A.Ca) / 1.5 * dt;
      const dTarget = 100 + 30 * A.Ca / (A.Ca + 0.8) * (S.nmo ? 0.5 : 1) * 0.9; A.D += (dTarget - A.D) / 1.2 * dt;
    }
    /* ---- microglia pruning model ---- */
    function initPop() { syn = []; for (let i = 0; i < 120; i++) syn.push({ a: Math.pow(Math.random(), 0.8), c: 0, alive: true }); day = 0; popN = 120; }
    function stepM(dt) { // dt in days
      day += dt; const C = S.comp ? 1 : 0.03, inf = S.inflam ? 1.8 : 1, act = S.act, tr = S.trem ? 1 : 0.25; let alive = 0, tag = 0, sw = 0;
      for (const s of syn) { if (!s.alive) continue; const ae = clamp(s.a * act, 0, 1); s.c += dt * (C * inf * 0.7 * Math.pow(1 - ae, 2) - 0.08 * ae * s.c) ; if (s.c < 0) s.c = 0; if (s.c > 1 && Math.random() < dt * 1.4 * tr) s.alive = false; if (s.alive) { alive++; sw += s.a; if (s.c > 0.5) tag++; } }
      popN = alive; return { n: alive / 1.2, w: alive ? sw / alive * 100 : 0, tag: alive ? tag / alive * 100 : 0 };
    }
    function pushP() {
      if (S.view === 'myelin') { if (tms - lastP < 0.2) return; lastP = tms; PL.A.push(tms, { vm: cvMy(S.D, S.gr) * demyF() * (S.demy ? 0.4 : 1), vu: cvUn(S.D, S.gr), sf: 10 * (S.demy ? 1.6 * demyF() : 3) }); }
      else if (S.view === 'astro') { if (tms - lastP < 0.1) return; lastP = tms; PL.K.push(tms, { K: A.K }); PL.G.push(tms, { G: A.G }); PL.V.push(tms, { ca: A.Ca, d: A.D / 100 }); }
      else { if (tms - lastP < 0.2) return; lastP = tms; const r = stepM(0); PL.S.push(day, { n: r.n, w: r.w, tag: r.tag }); }
    }
    function advance(dt) {
      if (S.view === 'astro') { let left = dt, n = 0; while (left > 1e-6 && n++ < 100) { const h = Math.min(0.01, left); left -= h; stepA(h); tms += h; pushP(); } }
      else if (S.view === 'micro') { const r = dt * S.microSp; let left = r, n = 0; while (left > 1e-6 && n++ < 50) { const h = Math.min(0.01, left); left -= h; stepM(h); } tms += dt; day += 0; pushP(); }
      else { tms += dt; pushP(); }
      if (hold != null && tms >= hold) { paused = true; tPause.set(true, true); hold = null; }
      wrapT = Math.min(1, wrapT + dt * 0.25);
    }
    function reset() { tms = 0; lastP = -9; A.K = 3; A.G = 0.03; A.Ca = 0.1; A.D = 100; A.burst = 0; initPop(); hold = null; paused = false; tPulse = 0; wrapT = 0; for (const k in PL) PL[k].clear(); T.flow.clear(); tPause && tPause.set(false, true); injury = 0; }
    function setView(v) { S.view = v; LK = ''; }
    function scen(view, o, h) { reset(); setView(view); o = o || {}; const set = (k, v, c) => { S[k] = v; c && c.set(v, true); }; if (view === 'myelin') { set('cell', o.cell || 'olig', selC); set('gr', o.gr || 0.65, sGr); set('D', o.D || 8, sD); set('demy', !!o.demy, tDemy); set('fever', !!o.fever, tFev); set('ap4', !!o.ap4, tAp); wrapT = o.wrap != null ? o.wrap : 1; } else if (view === 'astro') { set('rate', o.rate != null ? o.rate : 10, sRate); set('eaat', o.eaat !== false, tEaat); set('kir', o.kir !== false, tKir); set('gj', o.gj !== false, tGj); set('nmo', !!o.nmo, tNmo); S.speed = o.speed || 3; sSp.set(S.speed, true); } else { set('comp', o.comp !== false, tComp); set('inflam', !!o.inflam, tInf); set('trem', o.trem !== false, tTrem); set('act', o.act != null ? o.act : 1, sAct); if (o.sp) { S.microSp = o.sp; sMs.set(o.sp, true); } } stage = o.stage || 0; hold = h != null ? h : null; if (o.burst) A.burst = o.burst; }
    let stage = 0;
    /* ---- controls ---- */
    const selC = ui.select('Myelinating cell', [['olig', 'Oligodendrocyte (CNS)'], ['schw', 'Schwann cell (PNS)']], 'olig', v => { S.cell = v; wrapT = 0; });
    const sGr = ui.slider('g-ratio (axon/fibre diameter)', 0.4, 1, 0.01, S.gr, v => S.gr = v, '');
    const sD = ui.slider('Fibre diameter', 1, 16, 0.5, S.D, v => S.D = v, 'µm');
    const tDemy = ui.toggle('Demyelination lesion (MS)', false, v => S.demy = v);
    const tFev = ui.toggle('Fever (Uhthoff)', false, v => S.fever = v);
    const tAp = ui.toggle('4-aminopyridine (Kv block)', false, v => S.ap4 = v);
    const sRate = ui.slider('Neuronal firing', 0, 60, 1, S.rate, v => S.rate = v, 'Hz');
    ui.button('Burst 5 s (60 Hz)', () => { A.burst = 5; });
    const tEaat = ui.toggle('EAAT1/2 uptake (off = TBOA)', true, v => S.eaat = v);
    const tKir = ui.toggle('Kir4.1 (off = Ba²⁺)', true, v => S.kir = v);
    const tGj = ui.toggle('Gap junctions Cx43/30', true, v => S.gj = v);
    const tNmo = ui.toggle('NMO: anti-AQP4 IgG', false, v => S.nmo = v);
    const tComp = ui.toggle('Complement C1q/C3 (off = C1q KO)', true, v => S.comp = v);
    const tTrem = ui.toggle('TREM2 / CR3 phagocytosis', true, v => S.trem = v);
    const tInf = ui.toggle('Inflammatory activation (IL-1β, TNF)', false, v => S.inflam = v);
    const sAct = ui.slider('Neuronal activity (protects synapses)', 0.2, 1.6, 0.05, S.act, v => S.act = v, '×');
    const sMs = ui.slider('Development speed', 0.3, 6, 0.1, S.microSp, v => S.microSp = v, 'days/s');
    ui.button('Injury: release ATP', () => { injury = 6; });
    const sSp = ui.slider('Time scale', 0.5, 8, 0.1, S.speed, v => S.speed = v, '× real');
    ui.button('Reset', () => { reset(); stepsC && stepsC.go(0); });
    const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
    const rA = ui.readout('Conduction velocity'), rB = ui.readout('Extracellular [K⁺] / [Glu]'), rC = ui.readout('Synapses remaining');
    ctx.text(`<p><b>Myelin.</b> <b>Oligodendrocytes</b> (CNS) extend 20–60 processes, each wrapping an internode of a different axon, while a <b>Schwann cell</b> (PNS) makes a single internode (one cell per segment, ~1 mm). The sheath is compacted membrane: <b>MBP</b> (myelin basic protein) zips the cytoplasmic leaflets into the major dense line; <b>PLP</b>/DM20 (CNS) and <b>P0</b> / PMP22 (PNS) stabilise the intraperiod line; <b>MAG</b> anchors the sheath to the axon; <b>MOG</b> lies on the surface. Schwann myelination is driven by axonal neuregulin-1 (NRG1 type III → ErbB2/3) and Krox20 (EGR2); OPCs (NG2, PDGFRα) remyelinate in the CNS. Sheaths insulate (higher R<sub>m</sub>, lower C<sub>m</sub>) and Nav channels cluster at <b>nodes</b> (ankyrin-G, neurofascin-186), flanked by <b>paranodes</b> (Caspr/contactin/NF155 septate-like junctions) and <b>juxtaparanodes</b> (Kv1.1/1.2). Saltatory conduction speed (Rushton): <span class="eq">v ≈ k·D·g·√(−ln g)</span>, maximal at g ≈ 0.61 (optimal ~0.6–0.77); unmyelinated axons conduct at ~ √d m/s.</p>
<p><b>Astrocytes</b> contact ~100,000 synapses each (rodent; ~2 million in human) and form the <b>tripartite synapse</b>. <b>EAAT1 (GLAST) and EAAT2 (GLT-1)</b> take up &gt; 90 % of glutamate (3 Na⁺ + 1 H⁺ in, 1 K⁺ out per glutamate); <b>glutamine synthetase</b> converts glutamate + NH₄⁺ to glutamine, which returns to neurons via SNAT and phosphate-activated glutaminase (glutamate–glutamine cycle). <b>Kir4.1</b> takes up extracellular K⁺ and the astrocyte syncytium (<b>Cx43/Cx30</b> gap junctions) redistributes it (<b>spatial buffering</b>). Glycogen and glucose are converted to <b>lactate</b> (MCT1/4 to MCT2 in neurons; astrocyte-neuron lactate shuttle, debated). Ca²⁺ (IP3R2) signals in endfeet release arachidonic-acid metabolites (PGE₂, EETs) for <b>neurovascular coupling</b> (functional hyperaemia: BOLD), and <b>AQP4</b> in endfeet (with dystrophin-associated complex) polarises water flux; endfeet, endothelial tight junctions (claudin-5, occludin), the basement membrane and pericytes form the <b>blood–brain barrier</b>.</p>
<p><b>Microglia</b> (5–10 % of brain cells; yolk-sac derived, CSF1R/PU.1) continuously extend and retract processes to survey the parenchyma (P2Y12 senses ATP/ADP; CX3CR1 senses neuronal fractalkine). During development, weak or inactive synapses are tagged by <b>C1q</b>, then <b>C3</b> (iC3b), and engulfed through <b>CR3 (CD11b/CD18)</b> (Stevens 2007; retinogeniculate refinement); <b>TREM2/DAP12</b> supports phagocytosis. Activated microglia release IL-1β, TNF-α (NLRP3 inflammasome) and can over-prune.</p>
<div class="clin"><b>Clinical.</b> <b>Multiple sclerosis</b>: autoimmune CNS demyelination; fever worsens block (Uhthoff phenomenon), <b>dalfampridine (4-AP)</b> blocks exposed Kv1 channels and improves walking. <b>Guillain–Barré</b> and <b>CMT1A</b> (PMP22 duplication) affect Schwann cells; <b>Pelizaeus–Merzbacher</b> (PLP1). <b>NMO spectrum disorder</b>: anti-AQP4 IgG damages astrocyte endfeet (optic neuritis, longitudinal myelitis; distinct from anti-MOG disease). Astrocyte glutamate/K⁺ failure contributes to <b>epilepsy</b> and <b>ischaemic excitotoxicity</b> (EAAT2 reversal). <b>Microglia</b>: TREM2 variants raise Alzheimer risk, excessive C1q/C3 pruning links to Alzheimer and schizophrenia (C4A); minocycline and CSF1R inhibitors are experimental; microglia also contribute to neuropathic pain.</div>`);

    stepsC = ctx.steps([
      { t: 'Two myelinating cells', d: 'A single <b>oligodendrocyte</b> sends out 20–60 processes, each wrapping an internode (~0.2–1 mm) of a different CNS axon; a <b>Schwann cell</b> myelinates one segment of one axon (and ensheathes many unmyelinated C fibres in Remak bundles). Toggle the cell type to compare. Myelin is ~70–80 % lipid (cholesterol, galactocerebrosides) with unusually high lipid-to-protein ratio.', enter() { scen('myelin', { cell: 'olig', wrap: 1 }); } },
      { t: 'Wrapping and compaction', d: 'The glial process spirals around the axon (inner tongue advancing); each wrap squeezes out cytoplasm. <b>MBP</b> neutralises the cytoplasmic faces and creates the <b>major dense line</b>; <b>PLP</b> (CNS) or <b>P0</b> (PNS) stabilises the extracellular <b>intraperiod line</b>. Typical large axons have 50–150 lamellae; thickness is set by axonal NRG1 (type III) signalling in the PNS and by axon calibre/neuronal activity in the CNS. Animation: watch the cross-section wrap (bottom right).', enter() { scen('myelin', { cell: 'olig', wrap: 0 }); } },
      { t: 'The node of Ranvier', d: 'Between internodes, 1 µm <b>nodes</b> hold ~1000–2000 Nav1.6 channels/µm² (ankyrin-G, βIV spectrin, NF186); flanking <b>paranodes</b> attach the sheath to the axon (Caspr–contactin–NF155) forming a diffusion barrier; <b>juxtaparanodes</b> sit Kv1.1/1.2 (with Caspr2/TAG-1) beneath the sheath. Myelin lowers membrane capacitance (~ 1/100) and raises resistance so current flows through the axoplasm to the next node.', enter() { scen('myelin', { cell: 'olig', wrap: 1 }); } },
      { t: 'Saltatory conduction', d: 'The action potential regenerates only at nodes; the local circuit current (arcs) charges the next node above threshold in ~20 µs. Compared with an unmyelinated axon of the same calibre (lower lane), propagation is far faster (here 5–10×, up to 100× for large fibres) and uses ~100× less ATP because ion flux is confined to nodes.', enter() { scen('myelin', { cell: 'olig', gr: 0.65, D: 8, wrap: 1 }); } },
      { t: 'g-ratio and conduction velocity', d: 'Thicker myelin lowers capacitance but also reduces the axon core; Rushton showed v ∝ D·g·√(−ln g) with an optimum near g = 0.61 (CNS g ≈ 0.7–0.8; PNS ≈ 0.6–0.7). The curve at the right shows the model; the dot is your axon. Try g = 0.4 (hypermyelination, little gain), 0.9 (thin, slower), and 1.0 (unmyelinated). Larger fibres conduct faster (Aα ~ 80–120 m/s, Aδ 5–30, C ~ 1).', enter() { scen('myelin', { cell: 'olig', gr: 0.8, D: 8, wrap: 1 }); } },
      { t: 'Demyelination: conduction slowing and block', d: 'In MS, T-cell and antibody attack strips internodes. The exposed axon has few Nav channels and a high capacitance, so the safety factor falls below ~1 and the AP is slowed or <b>blocked</b> (amplitude shown to decay; the pulse stops). Fever (Uhthoff) and exertion worsen it; <b>4-aminopyridine</b> blocks the newly exposed juxtaparanodal Kv1 channels, restoring conduction a little. Toggle each.', enter() { scen('myelin', { cell: 'olig', demy: true, wrap: 1 }); } },
      { t: 'The tripartite synapse', d: 'Fine astrocyte processes wrap pre- and post-synaptic elements. They carry <b>EAAT1/EAAT2</b> glutamate transporters around the cleft, <b>Kir4.1</b> channels, gap junctions to neighbouring astrocytes, glutamine synthetase and, through endfeet, contact capillaries. Blue shows an active synapse firing at 10 Hz. Press the Burst button to stress the system.', enter() { scen('astro', { rate: 10, speed: 3 }); } },
      { t: 'Glutamate uptake and the glutamate–glutamine cycle', d: 'Released glutamate is removed within milliseconds by astrocyte EAATs (glutamate:3Na⁺:1H⁺:1K⁺ countertransport, driven by the Na⁺ gradient; EAAT2/GLT-1 does ~90 %). Inside, <b>glutamine synthetase</b> amidates glutamate (ATP); glutamine leaves via SNAT and is turned back into glutamate by neuronal glutaminase. Block uptake (TBOA) and [Glu] rises to µM levels that activate extrasynaptic NMDARs (excitotoxicity).', enter() { scen('astro', { rate: 20, eaat: false, speed: 3 }); } },
      { t: 'K⁺ spatial buffering', d: 'Each spike releases K⁺ into the cleft (~0.15 mM/s per Hz in this model). Astrocytes are almost exclusively permeable to K⁺ (Kir4.1/5.1, V<sub>m</sub> ≈ −80 mV): they take K⁺ up where it is high and release it where it is low through the gap-junction syncytium (<b>spatial buffering</b>). Block Kir4.1 (Ba²⁺) and [K⁺]<sub>o</sub> climbs toward the 12 mM seizure range; block gap junctions and it also rises.', enter() { scen('astro', { rate: 40, kir: false, speed: 3 }); } },
      { t: 'Lactate shuttle and neurovascular coupling', d: 'Glutamate uptake raises astrocyte [Na⁺] and glycolysis; lactate is exported (MCT1/4) and imported by neurons (MCT2) as fuel (ANLS hypothesis). Glutamate also raises astrocyte Ca²⁺ (mGluR5, IP3R2), which activates PLA₂ and COX-1 to form <b>PGE₂/EETs</b>, dilating arterioles and capillaries (pericytes): <b>functional hyperaemia</b>, the basis of fMRI BOLD. See the vessel plot (red).', enter() { scen('astro', { rate: 25, speed: 3 }); } },
      { t: 'The blood–brain barrier and AQP4 (NMO)', d: 'Astrocyte endfeet ensheathe capillaries and express <b>AQP4</b> in orthogonal arrays at the glia limitans; endothelial <b>tight junctions</b> (claudin-5, occludin, ZO-1), pericytes and basement membrane form the barrier. In <b>neuromyelitis optica</b>, anti-AQP4 IgG with complement destroys endfeet: uptake, K⁺ buffering and coupling all degrade (toggle NMO).', enter() { scen('astro', { rate: 25, nmo: true, speed: 3 }); } },
      { t: 'Microglial surveillance', d: 'Resting microglia are ramified cells whose processes move at ~1–2 µm/min, sampling the entire parenchyma every few hours and contacting synapses. <b>P2Y12</b> receptors follow ATP/ADP gradients (press Injury): processes converge on a lesion within minutes (the "find-me" signal), and <b>CX3CR1</b> detects neuronal fractalkine.', enter() { scen('micro', { sp: 0.01 }); injury = 6; } },
      { t: 'Complement-mediated synaptic pruning', d: 'Weak, less active synapses bind <b>C1q</b> (released by neurons/astrocytes), activating the cascade so that <b>C3</b> is cleaved and iC3b deposited. Microglia recognise iC3b through <b>CR3</b> (CD11b/CD18) and phagocytose the terminal (assisted by TREM2). In the retinogeniculate system C1q/C3/CR3 knockout mice retain excess, immature synapses. The plot shows synapse number falling from P5 while mean strength of survivors rises.', enter() { scen('micro', { sp: 1.5 }); } },
      { t: 'Activity, inflammation and disease', d: 'Higher neuronal activity protects synapses (they escape tagging); inflammatory activation (IL-1β, TNF-α, NLRP3) increases complement and pruning; reduced TREM2 function slows clearance (Alzheimer risk). Compare: complement off (C1q KO) → excess synapses persist; inflammation on → synapse loss; low activity → more pruning.', enter() { scen('micro', { sp: 1.5, inflam: true }); } }
    ]);

    /* ---------- scene ---------- */
    function layout() { L = T.layout(S.view === 'astro' ? ['K', 'G', 'V'] : S.view === 'micro' ? ['S'] : ['A']); LK = S.view + L.key; }
    const mel = { cx: 0, cy: 0 };
    function lane(y, kind, p, myeln, W) { // draws a longitudinal axon lane; p = pulse position 0..N; returns
      const N = 5, x0 = W * 0.06, x1 = W * 0.7 - 10, Li = (x1 - x0) / N, ah = clamp(S.D * 0.9 * S.gr * (kind === 'my' ? 1 : 1), 3, 11), mt = (kind === 'my' && myeln) ? clamp(S.D * (1 - S.gr) * 1.0, 0, 11) : 0;
      g.fillStyle = '#c0a060'; g.fillRect(x0 - 10, y - ah / 2, x1 - x0 + 20, ah); g.strokeStyle = '#ffd890'; g.lineWidth = 1; g.strokeRect(x0 - 10, y - ah / 2, x1 - x0 + 20, ah);
      for (let i = 0; i < N; i++) { const a = x0 + i * Li + 7, b = x0 + (i + 1) * Li - 7, bare = S.demy && (i === 1 || i === 2 || i === 3) && kind === 'my';
        if (kind === 'my' && mt > 0.5 && !bare) { for (const s of [-1, 1]) { g.fillStyle = 'rgba(180,200,255,.55)'; g.strokeStyle = '#a8c0ff'; draw.roundRect(g, a, y + s * (ah / 2 + mt / 2) - mt / 2, b - a, mt, mt / 2.4); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); for (let k = 1; k < 3; k++) { g.moveTo(a + 4, y + s * (ah / 2 + mt * k / 3)); g.lineTo(b - 4, y + s * (ah / 2 + mt * k / 3)); } g.stroke(); }
          for (const s of [-1, 1]) { g.fillStyle = '#b48cff'; g.fillRect(b - 12, y + s * (ah / 2) - 1.5 + (s > 0 ? 0 : 0), 6, 3); g.fillStyle = '#e0a0ff'; g.fillRect(a, y + s * (ah / 2 + 1) - 1.5, 4, 3); } }
        else if (bare) { g.setLineDash([3, 3]); g.strokeStyle = 'rgba(255,120,120,.6)'; g.strokeRect(a, y - ah / 2 - 5, b - a, ah + 10); g.setLineDash([]); }
        if (kind === 'my') { const nx = x0 + (i + 1) * Li; if (i < N - 1 || true) { g.fillStyle = '#ffb04a'; for (const s of [-1, 1]) g.fillRect(nx - 3, y + s * ah / 2 - (s < 0 ? 4 : 0) , 6, 4); } } }
      return { x0, Li, N, ah };
    }
    function drawMyelin(t) {
      const W = L.W, H = L.sceneH, mob = W < 520, vm = cvMy(S.D, S.gr), vu = cvUn(S.D, S.gr), Li = 1;
      T.txt('Myelinated axon vs unmyelinated (same axon calibre)', 10, 14, '#8fe8ff', mob ? 10.5 : 12.5, 'left', { bold: true });
      const y1 = H * 0.2, y2 = H * 0.36, W70 = W * 0.7;
      // pulse times: lane 1 takes T1 for 5 internodes, auto time scale to 3 s
      const tcyc = 6, tt = (tms * 1) % tcyc, f1 = clamp(tt / 3, 0, 1.15), f2 = f1 * (vu / Math.max(vm, 0.01));
      const ln1 = lane(y1, 'my', 0, true, W), ln2 = lane(y2, 'un', 0, false, W); const N = 5;
      // pulse in lane 1: node jumping with demyelinated slowing
      const demy = S.demy; let pos = f1 * N, amp = 1, blocked = false;
      const dF = demyF();
      if (demy) { // internodes 1,2,3 are demyelinated
        pos = 0; let u = f1 * N; for (let i = 0; i < N; i++) { const slow = (i >= 1 && i <= 3) ? 6 : 1; const step = Math.min(u, 1 / 1) ; /* time scaling */ }
        // compute time to node k with slowdown
        const times = [0]; for (let i = 0; i < N; i++) times.push(times[i] + ((i >= 1 && i <= 3) ? 5 : 1)); const total = times[N]; const q = f1 * total; let i = 0; while (i < N - 1 && q > times[i + 1]) i++; pos = i + clamp((q - times[i]) / (times[i + 1] - times[i]), 0, 1); amp = Math.pow(dF, clamp(Math.min(pos, 4) - 1, 0, 3) > 0 ? Math.ceil(clamp(Math.min(pos, 4) - 1, 0, 3)) : 0); if (amp < 0.35) { blocked = true; amp = 0; pos = Math.min(pos, 1 + 3 - 3 * 0 + (Math.log(0.35) / Math.log(dF) | 0)); }
      }
      if (f1 < 1.1 && (!blocked || true)) { const px = ln1.x0 + pos * ln1.Li - (blocked ? 0 : 0), a = demy ? amp : 1; if (a > 0.02) { T.glow(px, y1, 26, '#7cffc9', 0.85 * a); draw.ion(g, px, y1, 'na', 5 + 2 * a); } if (blocked) T.pill('conduction block', px, y1 - 22, '#ff8a8a', 10); }
      if (f2 < 5.5) { const px = ln2.x0 + (f2) * ln2.Li; T.glow(px, y2, 24, '#ffb04a', 0.8); draw.ion(g, px, y2, 'na', 6); }
      T.txt('myelinated  v = ' + (vm * (demy ? 0.4 * 1 : 1)).toFixed(1) + ' m/s', W70 + 6, y1, '#7cffc9', mob ? 9.5 : 11, 'left', { mono: true, bold: true }); T.txt('unmyelinated  v = ' + vu.toFixed(1) + ' m/s', W70 + 6, y2, '#ffb04a', mob ? 9.5 : 11, 'left', { mono: true, bold: true });
      if (!mob) { T.txt('node of Ranvier: Nav1.6', ln1.x0 + ln1.Li, y1 - ln1.ah / 2 - 24, '#ffb04a', 9.5, 'center', { mono: true }); T.txt('paranode: Caspr', ln1.x0 + ln1.Li - 11, y1 + ln1.ah / 2 + 22, '#e0a0ff', 9, 'right', { mono: true }); T.txt('juxtaparanode: Kv1', ln1.x0 + ln1.Li * 2 - 22, y1 + ln1.ah / 2 + 22, '#b48cff', 9, 'center', { mono: true }); }
      // local circuit arcs between nodes
      if (!blocked && f1 < 1.1) { const k = Math.floor(clamp(pos, 0, N - 1)); const xa = ln1.x0 + (k) * ln1.Li, xb = xa + ln1.Li; g.strokeStyle = 'rgba(255,176,74,.5)'; g.setLineDash([4, 3]); g.lineWidth = 1.3; g.beginPath(); g.moveTo(xa, y1 - ln1.ah / 2 - 8); g.quadraticCurveTo((xa + xb) / 2, y1 - 28, xb, y1 - ln1.ah / 2 - 8); g.stroke(); g.setLineDash([]); }
      // CV vs g curve
      const cx0 = W * 0.08, cw = W * 0.38, cy0 = H * 0.52, ch = H * 0.17; T.txt('Rushton: v vs g-ratio (D = ' + S.D + ' µm)', cx0, cy0 - 12, '#d8f6ff', 10, 'left', { bold: true }); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(cx0, cy0, cw, ch); g.strokeStyle = '#7cffc9'; g.lineWidth = 2; g.beginPath(); let vmax = 0; for (let k = 0; k <= 40; k++) vmax = Math.max(vmax, cvMy(S.D, 0.4 + 0.58 * k / 40)); for (let k = 0; k <= 40; k++) { const gg = 0.4 + 0.58 * k / 40, xx = cx0 + (gg - 0.4) / 0.6 * cw, yy = cy0 + ch - cvMy(S.D, gg) / vmax * ch; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); const gx = cx0 + (clamp(S.gr, 0.4, 1) - 0.4) / 0.6 * cw, gv = S.gr >= 0.98 ? vu : vm; g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(gx, cy0 + ch - clamp(gv / vmax, 0, 1) * ch, 5, 0, TAU); g.fill(); T.txt('0.4', cx0, cy0 + ch + 9, '#8fc4d6', 9, 'left', { mono: true }); T.txt('g-ratio', cx0 + cw / 2, cy0 + ch + 9, '#8fc4d6', 9, 'center', { mono: true }); T.txt('1.0', cx0 + cw, cy0 + ch + 9, '#8fc4d6', 9, 'right', { mono: true }); T.txt('optimum 0.61', cx0 + (0.61 - 0.4) / 0.6 * cw, cy0 - 1, '#7cffc9', 9, 'center', { mono: true });
      // glial cell(s) and cross section
      const xs = W * 0.78, ys = H * 0.72, R = Math.min(W * 0.16, H * 0.2), w = wrapT;
      g.save(); g.translate(xs, ys); g.fillStyle = '#c0a060'; g.beginPath(); g.arc(0, 0, R * 0.28, 0, TAU); g.fill(); g.strokeStyle = 'rgba(190,210,255,.9)'; g.lineWidth = 2.2; g.beginPath(); const turns = 6 * w; for (let a = 0; a <= turns * TAU; a += 0.15) { const r = R * 0.3 + a / TAU * R * 0.1; a ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.fillStyle = 'rgba(190,210,255,.15)'; g.beginPath(); g.arc(0, 0, R * 0.3 + turns * R * 0.1, 0, TAU); g.fill(); g.restore(); T.txt('cross-section · ' + Math.round(6 * w * 6) + ' lamellae', xs, ys + R + 10, '#a8c0ff', 9, 'center', { mono: true }); T.txt('axon', xs, ys, '#2a1a00', 9, 'center', { bold: true });
      T.txt(S.cell === 'olig' ? 'MBP: major dense line\nPLP: intraperiod line' : 'MBP: major dense line\nP0 / PMP22: intraperiod', xs, ys - R - 16, '#a8c0ff', 9, 'center', { mono: true, lh: 11 });
      // glial cell body
      const gx0 = W * 0.08, gy0 = H * 0.9;
      g.fillStyle = 'rgba(190,210,255,.2)'; g.strokeStyle = '#a8c0ff'; g.lineWidth = 1.5; draw.roundRect(g, gx0 - 6, gy0 - 18, 70, 36, 16); g.fill(); g.stroke(); T.txt(S.cell === 'olig' ? 'oligodendrocyte' : 'Schwann cell', gx0 + 29, gy0, '#d8e4ff', 9.5, 'center', { bold: true });
      const np = S.cell === 'olig' ? 4 : 1; for (let k = 0; k < np; k++) { g.strokeStyle = '#a8c0ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(gx0 + 64, gy0 - 4 + k * 4); g.bezierCurveTo(gx0 + 120, gy0 - 8 - k * 4, W * 0.2 + 30 * k, H * 0.86, W * (0.24 + 0.09 * k), H * (0.78 + (k % 2) * 0.04)); g.stroke(); g.fillStyle = 'rgba(190,210,255,.55)'; g.fillRect(W * (0.22 + 0.09 * k), H * (0.78 + (k % 2) * 0.04) - 4, 36, 8); }
      T.txt(S.cell === 'olig' ? '1 cell → 20–60 internodes' : '1 cell → 1 internode', gx0 + 64, gy0 + 14, '#a8c0ff', 9, 'left', { mono: true });
    }
    function drawAstro(t) {
      const W = L.W, H = L.sceneH, mob = W < 520, X = f => f * W, Y = f => f * H, cx = X(0.3), cyC = Y(0.3);
      T.txt('Tripartite synapse: ' + (A.burst > 0 ? 'BURST 60' : S.rate) + ' Hz', 10, 14, '#8fe8ff', mob ? 11 : 13, 'left', { bold: true });
      // astrocyte body (translucent)
      g.save(); g.fillStyle = 'rgba(124,255,201,.10)'; g.strokeStyle = 'rgba(124,255,201,.55)'; g.lineWidth = 1.5; draw.roundRect(g, X(0.04), Y(0.16), X(0.62), Y(0.62), 30); g.fill(); g.stroke(); g.restore(); T.txt('ASTROCYTE', X(0.07), Y(0.2), '#7cffc9', 9.5, 'left', { mono: true, bold: true });
      // pre / post
      const pw = X(0.22), ph = Y(0.13);
      g.fillStyle = 'rgba(111,183,208,.25)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; draw.roundRect(g, cx - pw / 2, cyC - 10 - ph, pw, ph, 18); g.fill(); g.stroke(); draw.roundRect(g, cx - pw * 0.4, cyC + 10, pw * 0.8, ph * 0.9, 16); g.fill(); g.stroke(); T.txt('presynaptic', cx, cyC - 10 - ph - 9, '#9ad8ff', 9.5, 'center', { mono: true }); T.txt('postsynaptic spine', cx, cyC + 10 + ph * 0.9 + 10, '#9ad8ff', 9.5, 'center', { mono: true });
      for (let i = 0; i < 5; i++) draw.vesicle(g, cx - pw * 0.35 + i * pw * 0.17, cyC - 24 - ph * 0.3 + (i % 2) * 8, 5, '#ffe066', {});
      // EAAT, Kir on astro processes
      const eaat = (x, y, up) => { T.blob(x, y, 9, 20, S.eaat ? (S.nmo ? '#6a9a5a' : '#3aa070') : '#555', 4); }; [cx - pw / 2 - 14, cx + pw / 2 + 14].forEach((x, i) => { for (let k = 0; k < 3; k++) eaat(x, cyC - 24 + k * 22, 0); T.blob(x + (i ? 14 : -14), cyC - 8, 8, 22, S.kir ? '#b48cff' : '#555', 3); });
      T.pill('EAAT1/2', cx - pw / 2 - 14, cyC + 52, '#7affb0', 9.5); T.pill('Kir4.1', cx + pw / 2 + 28, cyC - 28, '#b48cff', 9.5);
      // glutamate and K+ in cleft
      const nG = Math.round(clamp(Math.log10(A.G / 0.03 + 1) * 5, 0, 10)), nK = Math.round(clamp((A.K - 3) * 1.4, 0, 14)); for (let i = 0; i < nG; i++) draw.ion(g, cx - pw * 0.4 + (i * 53 % 100) / 100 * pw * 0.8, cyC + Math.sin(t * 2 + i) * 4, 'glu', 5); for (let i = 0; i < nK; i++) draw.ion(g, cx - pw / 2 - 30 + (i * 37 % 100) / 100 * (pw + 60), cyC - 10 - ph - 10 + (i % 3) * 14 + Math.sin(t * 2 + i * 2) * 3, 'k', 5);
      // flows: glutamate uptake, K+ to gap junction, glutamine, lactate
      const f = A.burst > 0 ? 60 : S.rate, dt = ctx.dtv; accGl += dt * f * 0.25; while (accGl > 1) { accGl--; if (S.eaat) T.flow.add('glu', [[cx - pw * 0.4, cyC], [cx - pw / 2 - 14, cyC - 2], [cx - pw / 2 - 40, cyC + 24]], 0.6, 5, 0, true); else T.flow.add('glu', [[cx - pw * 0.4, cyC], [cx, cyC + 4], [cx + pw * 0.45, cyC + 6]], 0.8, 5, 0, true); }
      accKk += dt * f * 0.12 * (S.kir ? 1 : 0.1); while (accKk > 1) { accKk--; T.flow.add('k', [[cx + pw / 2 + 14, cyC - 20], [cx + pw / 2 + 28, cyC - 4], [X(0.62), cyC + 20], [X(0.78), cyC + 20]], 1.0, 5, 0, true); }
      accGln += dt * 1.2; while (accGln > 1) { accGln--; T.flow.add({ col: '#9ad8ff', sym: 'Gln' }, [[cx - pw / 2 - 40, cyC + 30], [cx - pw / 2 - 10, cyC - 6 - ph * 0.3], [cx - pw * 0.3, cyC - 20 - ph * 0.4]], 1.2, 6, 0, true); }
      accLac += dt * (1 + f * 0.05); while (accLac > 1) { accLac--; T.flow.add({ col: '#e8e8a0', sym: 'Lac' }, [[X(0.18), Y(0.62)], [cx - pw / 2 - 20, Y(0.44)], [cx - pw * 0.2, cyC + 24]], 1.4, 6, 0, true); }
      // GS and nucleus
      T.blob(X(0.12), Y(0.4), 36, 16, '#3a9a5a', 6); T.txt('GS', X(0.12), Y(0.4), '#fff', 10, 'center', { bold: true }); T.pill('glutamine synthetase', X(0.12) + 10, Y(0.4) + 20, '#9aff9a', 9); g.fillStyle = 'rgba(100,130,160,.45)'; g.beginPath(); g.ellipse(X(0.2), Y(0.67), 24, 13, 0, 0, TAU); g.fill(); T.txt('nucleus · glycogen', X(0.2), Y(0.67), '#c0d8e0', 8.5, 'center', { mono: true });
      // gap junction and neighbour astrocyte
      g.fillStyle = 'rgba(124,255,201,.10)'; g.strokeStyle = 'rgba(124,255,201,.55)'; draw.roundRect(g, X(0.7), Y(0.16), X(0.28), Y(0.6), 26); g.fill(); g.stroke(); T.txt('neighbouring\nastrocyte', X(0.84), Y(0.22), '#7cffc9', 9, 'center', { mono: true, lh: 11 }); [Y(0.4), Y(0.48)].forEach(yy => { T.blob(X(0.66) + 0, yy, 22, 6, S.gj ? '#e0a050' : '#555', 3); }); T.pill(S.gj ? 'Cx43/Cx30 gap junctions' : 'gap junctions blocked', X(0.68), Y(0.55), S.gj ? '#ffb070' : '#999', 9);
      // capillary
      const capY = Y(0.89), dm = (A.D / 100) * (H * 0.045), cw2 = X(0.8);
      g.fillStyle = 'rgba(255,107,107,.15)'; g.strokeStyle = '#ff8a8a'; g.lineWidth = 2; draw.roundRect(g, X(0.1), capY - dm, cw2, dm * 2, dm); g.fill(); g.stroke(); T.txt('capillary: ' + A.D.toFixed(0) + ' % diameter', X(0.9), capY + dm + 10, '#ff9a9a', 9.5, 'right', { mono: true });
      for (let k = 0; k < 4; k++) { const rx = X(0.14) + ((t * 40 + k * cw2 / 4) % (cw2 - 40)); g.fillStyle = '#c8403a'; g.beginPath(); g.ellipse(rx, capY, 9, Math.min(dm * 0.7, 6), 0, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(124,255,201,.2)'; g.strokeStyle = 'rgba(124,255,201,.7)'; draw.roundRect(g, X(0.1), capY - dm - 14, cw2, 12, 6); g.fill(); g.stroke(); T.txt('astrocyte endfoot (AQP4' + (S.nmo ? ' destroyed' : '') + ')', X(0.12), capY - dm - 8, S.nmo ? '#ff8a8a' : '#7cffc9', 9, 'left', { mono: true }); for (let k = 0; k < 8; k++) { g.fillStyle = S.nmo ? '#664' : '#3aa0d0'; g.fillRect(X(0.12) + k * cw2 / 8.5 + 10, capY - dm - 13, 6, 10); }
      g.strokeStyle = '#d8d8d8'; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(X(0.1), capY - dm); g.lineTo(X(0.9), capY - dm); g.stroke(); g.setLineDash([]); T.txt('tight junctions (claudin-5)', X(0.5), capY + dm + 10, '#d8d8d8', 9, 'center', { mono: true });
      draw.arrow(g, X(0.4), Y(0.55), X(0.4), capY - dm - 18, '#ff9ad0', 1.4); T.txt('Ca²⁺ → PLA₂ → PGE₂/EET → dilation', X(0.42), Y(0.7), '#ff9ad0', 9, 'left', { mono: true });
      T.flow.draw();
      T.txt('[K⁺]o ' + A.K.toFixed(1) + ' mM   [Glu] ' + A.G.toFixed(2) + ' µM', W - 8, 14, A.K > 10 || A.G > 2 ? '#ff8a8a' : '#d8f6ff', 11, 'right', { mono: true, bold: true });
    }
    let accGl = 0, accKk = 0, accGln = 0, accLac = 0, mgp = [];
    function drawMicro(t) {
      const W = L.W, H = L.sceneH, mob = W < 520, ns = mob ? 5 : 8, ys = H * 0.72, sx = i => W * (0.1 + 0.8 * (i + 0.5) / ns);
      T.txt(mob ? 'Microglia and synaptic pruning' : 'Microglia: surveillance and complement-mediated synaptic pruning', 10, 14, '#8fe8ff', mob ? 10.5 : 12.5, 'left', { bold: true });
      T.txt('day P' + (5 + day).toFixed(0) + '   synapses ' + Math.round(popN / 1.2) + ' %', W - 8, 14, '#ffd24a', 11, 'right', { mono: true, bold: true });
      // dendrite
      g.fillStyle = 'rgba(111,183,208,.25)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; draw.roundRect(g, 10, ys + 18, W - 20, 16, 8); g.fill(); g.stroke(); T.txt('dendrite', 14, ys + 44, '#9ad8ff', 9, 'left', { mono: true });
      // synapses i = sample of population
      const st = []; for (let i = 0; i < ns; i++) { const s = syn[i * 14] || { a: 0.5, c: 0, alive: true }; const alive = syn.slice(i * 14, i * 14 + 14); const aliveFrac = alive.filter(q => q.alive).length / 14, cm = alive.reduce((u, q) => u + (q.alive ? q.c : 0), 0) / Math.max(1, alive.filter(q => q.alive).length), am = alive.reduce((u, q) => u + (q.alive ? q.a : 0), 0) / Math.max(1, alive.filter(q => q.alive).length); st.push({ f: aliveFrac, c: cm, a: am }); }
      st.forEach((s, i) => { const x = sx(i), sc = 0.4 + 0.6 * s.f; if (s.f < 0.05) { T.txt('pruned', x, ys, '#6a8a98', 8.5, 'center', { mono: true }); return; } g.save(); g.globalAlpha = 0.35 + 0.65 * s.f; const bw = 26 * (0.5 + 0.7 * s.a), bh = 18 * sc; g.fillStyle = 'rgba(111,183,208,.3)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 1.5; draw.roundRect(g, x - bw / 2, ys - bh - 4, bw, bh, 7); g.fill(); g.stroke(); draw.vesicle(g, x, ys - bh / 2 - 4, Math.max(3, bw * 0.22), '#ffe066', {}); g.fillStyle = 'rgba(111,183,208,.4)'; g.fillRect(x - 3, ys + 2, 6, 16); g.globalAlpha = 1; g.restore();
        const tag = clamp(s.c, 0, 1.2); for (let k = 0; k < Math.round(tag * 3); k++) draw.ion(g, x - 12 + k * 12, ys - bh - 14 - (k % 2) * 6, k === 0 ? { col: '#ff9ad0', sym: 'C1q' } : { col: '#ffb070', sym: 'C3' }, 6); g.save(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x - 11, ys + 60, 22, 5); g.fillStyle = '#ffd24a'; g.fillRect(x - 11, ys + 60, 22 * clamp(s.a, 0, 1), 5); g.restore(); if (i === 0) T.txt('strength', x - 14, ys + 72, '#ffd24a', 8, 'left', { mono: true }); });
      // microglia: soma + processes targeting highest tag
      const mx = W * 0.5 + Math.sin(t * 0.2) * 10, my = H * 0.25; const order = st.map((s, i) => [s.c * s.f, i]).sort((a, b) => b[0] - a[0]);
      const np = 7; g.save(); g.strokeStyle = '#c8a0ff'; g.fillStyle = '#9a6ad0'; g.lineWidth = 3; g.lineCap = 'round';
      for (let k = 0; k < np; k++) { let tx, ty, eng = false; if (injury > 0) { tx = W * 0.9; ty = H * 0.45; } else if (k < 3 && order[k][0] > 0.22) { tx = sx(order[k][1]); ty = ys - 34; eng = true; } else { const a = k / np * TAU + Math.sin(t * 0.6 + k) * 0.5; tx = mx + Math.cos(a) * W * 0.18 * (0.8 + 0.3 * Math.sin(t * 0.8 + k * 2)); ty = my + Math.sin(a) * H * 0.12 - 4; } g.beginPath(); g.moveTo(mx, my); const mxp = (mx + tx) / 2 + Math.sin(t * 2 + k) * 6, myp = (my + ty) / 2 + Math.cos(t * 2 + k) * 6; g.quadraticCurveTo(mxp, myp, tx, ty); g.stroke(); g.beginPath(); g.arc(tx, ty, eng ? 5 : 3, 0, TAU); g.fill(); if (eng) { g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 6, ty - 5); g.moveTo(tx, ty); g.lineTo(tx - 6, ty - 5); g.stroke(); } }
      g.beginPath(); g.arc(mx, my, 14, 0, TAU); g.fill(); g.restore(); T.pill('microglia (CR3 · P2Y12 · CX3CR1)', mx, my - 24, '#d0b0ff', mob ? 9 : 10);
      if (injury > 0) { injury -= ctx.dtv; const pr = (6 - injury) * 12; g.strokeStyle = '#ffd24a'; g.lineWidth = 1.5; g.globalAlpha = 0.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(W * 0.9, H * 0.45, (pr + k * 14) % 60 + 5, 0, TAU); g.stroke(); } g.globalAlpha = 1; draw.ion(g, W * 0.9, H * 0.45, 'atp', 8); T.pill('ATP "find-me" → P2Y12', W * 0.9 - 4, H * 0.45 + 24, '#ffd24a', 9.5, 'right'); }
      // legend
      T.txt('weak synapse → C1q → C3/iC3b → CR3 engulfment', W / 2, H - 8, '#ff9ad0', mob ? 9 : 10.5, 'center', { mono: true });
    }
    reset(); layout(); ctx.dtv = 0.016;
    return {
      frame(dt, t) {
        ctx.dtv = dt; if (!L || LK !== S.view + ctx.W() + 'x' + ctx.H()) layout();
        if (!paused) { budget = Math.min(budget + dt * (S.view === 'astro' ? S.speed : 1), 0.2); advance(budget); budget = 0; }
        T.flow.update(dt); if (S.view === 'astro') drawAstro(t); else if (S.view === 'micro') drawMicro(t); else drawMyelin(t);
        L.rects.forEach(r => PL[r.k].draw(g, r.x, r.y, r.w, r.h));
        const vm = cvMy(S.D, S.gr) * (S.demy ? 0.4 * demyF() : 1); rA.set(vm.toFixed(1) + ' m/s (myelinated), ' + cvUn(S.D, S.gr).toFixed(1) + ' (unmyel.)'); rB.set(A.K.toFixed(1) + ' mM / ' + A.G.toFixed(2) + ' µM'); rC.set(Math.round(popN / 1.2) + ' % of P5');
      },
      resize() { LK = ''; }
    };
  }
});
})();
