// cell-synapse.js
/* Cell lab modules: chemical synaptic transmission (release), synaptic vesicle cycle, quantal release and short-term plasticity,
   neuromuscular junction and excitation-contraction coupling. Each is a precomputed or live kinetic model driving a canvas scene. */
(function () {
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
const CO = { vamp: '#4aa8ff', syx: '#6bd36b', snap: '#ff8f70', syt: '#d9a0ff', cplx: '#f2e6a0', m13: '#d0a060', m18: '#8aa0d8', bg: 'rgba(2,12,18,.8)', lip: '#6fb7d0', tail: '#2a4a5a', cyt: '#ffb04a', ext: '#5ad8ff' };
const fmt = (v, d) => (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d == null ? 1 : d);

/* Fixed-design-size stage: geometry is drawn in design units (DW x DH) scaled to the canvas; labels are drawn in screen px. */
function mkStage(ctx, DW, DH) {
  const S = { s: 1, ox: 0, sh: 0, W: 0, H: 0, key: '' };
  S.upd = () => { const W = ctx.W(), H = ctx.H(), fr = H >= 640 ? 0.5 : H >= 440 ? 0.52 : 0.6; S.W = W; S.H = H; S.s = clamp(Math.min(W / DW, H * fr / DH), 0.3, 1.25); S.ox = (W - DW * S.s) / 2; S.sh = DH * S.s; return S; };
  S.on = g => { g.save(); g.translate(S.ox, 0); g.scale(S.s, S.s); }; S.off = g => g.restore();
  S.x = x => S.ox + x * S.s; S.y = y => y * S.s;
  S.lab = (g, txt, x, y, o) => ctx.draw.label(g, txt, S.x(x), S.y(y), Object.assign({ size: 11 }, o));
  S.grid = total => {
    const W = S.W, H = S.H, top = S.sh + 4, avail = H - top - 6, cols = W >= 640 ? 2 : 1, minH = cols === 2 ? 96 : 84, fit = Math.max(1, Math.floor((avail + 6) / (minH + 6)));
    const n = Math.min(total, fit * cols), rows = Math.ceil(n / cols), cw = (W - 16 - (cols - 1) * 6) / cols, ch = (avail - (rows - 1) * 6) / rows, r = [];
    for (let i = 0; i < n; i++) { const row = Math.floor(i / cols), col = i % cols, wide = cols === 2 && i === n - 1 && n % 2 === 1; r.push({ x: 8 + (wide ? 0 : col * (cw + 6)), y: top + row * (ch + 6), w: wide ? W - 16 : cw, h: ch }); }
    return r;
  };
  return S;
}
function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// wavy strand between two points (alpha-helix cartoon)
function strand(g, x1, y1, x2, y2, amp, turns, ph, col, lw) {
  const n = 18, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  g.strokeStyle = col; g.lineWidth = lw || 2.2; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i <= n; i++) { const u = i / n, o = amp * Math.sin(u * turns * TAU + ph); const x = x1 + dx * u + nx * o, y = y1 + dy * u + ny * o; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
}
function pill(g, x, y, w, h, fill, stroke) { rr(g, x, y, w, h, Math.min(h / 2, 8)); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); } }
function plotPush(plots, t, vals) { for (const k in plots) plots[k].push(t, vals); }
// flip drawing vertically about y = yc (for presynaptic channels, whose cytoplasm is "up")
function flipY(g, yc, fn) { g.save(); g.translate(0, 2 * yc); g.scale(1, -1); fn(); g.restore(); }

/* ================================================================
   1. Chemical synaptic transmission: precomputed single-AP release model
   ================================================================ */
const KON = 0.1, KOFF = 40, BB = 0.25, F5 = 1000, FF = 100; // Ca-synaptotagmin allosteric model (Lou/Schneggenburger-style), per ms and per uM
function apV(t, noAP) { return noAP ? -70 : -70 + 100 * Math.exp(-Math.pow((t - 1) / 0.28, 2)) - 9 * Math.exp(-Math.pow((t - 1.9) / 0.7, 2)); }
function simRelease(P, u) {
  const dt = 0.001, T = P.T || 10, N = Math.round(T / dt), S = 10, M = N / S + 1, L = F5 / Math.pow(FF, 5), dist = [1, P.d1 || 0.65], comp = P.comp == null ? 1 : P.comp;
  const out = { n: M, dt: dt * S, V: new Float32Array(M), po: new Float32Array(M), c0: new Float32Array(M), c1: new Float32Array(M), b0: new Float32Array(M), b1: new Float32Array(M), F0: new Float32Array(M), F1: new Float32Array(M), r0: new Float32Array(M), G: new Float32Array(M), O: new Float32Array(M), I: new Float32Array(M), tf: [Infinity, Infinity] };
  let m = 0; const c = [0.1, 0.1], p = [[1, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]], fz = [0, 0], pf = [0, 0]; let B = 0, O = 0, D = 0, Cc = 1;
  const gam = []; for (let s = 0; s <= 5; s++) gam[s] = s === 0 ? (P.g0 || 1e-6) : comp * L * Math.pow(FF, s);
  for (let i = 0; i <= N; i++) {
    const t = i * dt, V = apV(t, P.noAP), minf = 1 / (1 + Math.exp(-(V + 12) / 5)); m += dt * (minf - m) / 0.18;
    const po = m * m * (1 - (P.block || 0)), I = po * (120 - V) / 100 * (P.ca / 2), pore = P.pore && t > 0.5 ? P.pore : 0;
    for (let k = 0; k < 2; k++) {
      c[k] += dt * (17 * I * dist[k] * 60 + pore * dist[k] - (c[k] - 0.1) / 0.06);
      const q = p[k], cc = c[k]; let hz = 0;
      for (let s = 5; s >= 0; s--) {
        const fu = q[s] * (1 - Math.exp(-gam[s] * dt)); q[s] -= fu; fz[k] += fu; hz += gam[s] * q[s];
      }
      for (let s = 0; s < 5; s++) { const up = (5 - s) * KON * cc * q[s] * dt; q[s] -= up; q[s + 1] += up; }
      for (let s = 1; s <= 5; s++) { const dn = s * KOFF * Math.pow(BB, s - 1) * q[s] * dt; q[s] -= dn; q[s - 1] += dn; }
      if (out.tf[k] === Infinity && fz[k] >= u[k]) out.tf[k] = t;
      if (k === 0) pf[0] = hz;
    }
    let G = 0; for (let k = 0; k < 2; k++) { const tau = t - out.tf[k]; if (tau >= 0) G += (k ? 0.55 : 1.1) * 1.25 * (1 - Math.exp(-tau / 0.03)) * Math.exp(-tau / 0.12); }
    const dB = 20 * G * Cc - 13 * B + 2.2 * O - 0.8 * B + 0.02 * D, dO = 4 * B - 2.2 * O, dD = 0.8 * B - 0.02 * D; B += dt * dB; O += dt * dO; D += dt * dD; Cc = 1 - B - O - D;
    if (i % S === 0) {
      const j = i / S; out.V[j] = V; out.po[j] = po; out.c0[j] = c[0]; out.c1[j] = c[1]; out.F0[j] = fz[0]; out.F1[j] = fz[1]; out.r0[j] = pf[0]; out.G[j] = G; out.O[j] = O; out.I[j] = -130 * 0.01 * 70 * O;
      for (let k = 0; k < 2; k++) { const q = p[k]; let a = 0, tot = 0; for (let s = 0; s <= 5; s++) { a += s * q[s]; tot += q[s]; } (k ? out.b1 : out.b0)[j] = tot > 1e-9 ? a / tot : 0; }
    }
  }
  return out;
}
const TOXINS = {
  none: { n: 'Control' },
  bota: { n: 'Botulinum toxin A', comp: 0.03, cut: 'snap' }, botb: { n: 'Botulinum toxin B', comp: 0.01, cut: 'vamp' }, botc: { n: 'Botulinum toxin C', comp: 0.02, cut: 'syx' },
  tent: { n: 'Tetanus toxin', comp: 0.01, cut: 'vamp' }, alt: { n: 'alpha-latrotoxin', noAP: true, pore: 600 },
  ctx: { n: 'omega-conotoxin / agatoxin', block: 0.92 }, m13: { n: 'Munc13 knock-out', comp: 0, m13: true }, cplx: { n: 'Complexin knock-down', comp: 0.5, g0: 3e-4, cplx: true }
};

CELL.register({
  id: 'release', group: 'Synaptic transmission', title: 'Chemical transmission: Ca\u00B2\u207A, SNAREs and the fusion pore', level: 'core',
  summary: 'One action potential, millisecond by millisecond: Cav2 opening, nanodomain Ca\u00B2\u207A, synaptotagmin-1, SNARE zippering, fusion pore, glutamate across a 20 nm cleft and the AMPA-receptor current, driven by a kinetic model with toxins and knock-outs.',
  refs: ['Kandel 6e ch.12', 'Purves 6e ch.5', 'S\u00FCdhof 2013 Neuron 80:675', 'Katz & Miledi 1965', 'Schneggenburger & Neher 2000 Nature'],
  build(ctx) {
    const { g, ui, draw } = ctx, ST = mkStage(ctx, 720, 372), BM = 34;
    const Y = { mem: 178, cl0: 212, cl1: 272, post: 272 }; // pre membrane top, cleft top, cleft bottom (= post membrane top)
    const VX = [330, 560], CAVX = [236, 440, 650], AMPX = [296, 330, 364, 526, 560, 594], NMDX = [214, 450, 668], VR = 31;
    const S = { ca: 2, speed: 0.7, tox: 'none', repeat: false };
    let TR = null, tp = 0, tend = 8, playing = false, holdT = null, prevJ = 0, endT = 0, forced = false, caPart = [], gluPart = [], cavThr = [], ampThr = [], measDelay = null, pushJ = 0, restart = 0;
    for (let i = 0; i < 3; i++) cavThr.push(0.25 + 0.5 * (i / 2)); for (let i = 0; i < 6; i++) ampThr.push(0.02 + 0.5 * Math.random());
    const plots = {
      V: ctx.plot({ title: 'Presynaptic membrane potential', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 2 }], yMin: -80, yMax: 40, yUnit: 'mV', win: 8, xUnit: 'ms' }),
      c: ctx.plot({ title: 'Ca\u00B2\u207A at the synaptotagmin sensor (nanodomain)', series: [{ key: 'c0', label: 'near site', col: '#7cffc9', w: 2 }, { key: 'c1', label: 'far site', col: '#3fa585' }], yMin: 0, yMax: 80, yUnit: '\u00B5M', win: 8, xUnit: 'ms' }),
      R: ctx.plot({ title: 'Cumulative fusion probability of the docked vesicles', series: [{ key: 'F0', label: 'near site', col: '#ffe066', w: 2 }, { key: 'F1', label: 'far site', col: '#b89a2e' }], yMin: 0, yMax: 1, yUnit: 'P', win: 8, xUnit: 'ms' }),
      I: ctx.plot({ title: 'Postsynaptic AMPA current (V\u2095 = \u221270 mV)', series: [{ key: 'I', label: 'EPSC', col: '#ffe066', w: 2 }], yMin: -30, yMax: 2, yUnit: 'pA', win: 8, xUnit: 'ms' })
    };
    const pickPlots = { 1: ['I'], 2: ['c', 'I'], 3: ['V', 'c', 'I'], 4: ['V', 'c', 'R', 'I'] };
    function P() { const T = TOXINS[S.tox]; return { ca: S.ca, comp: T.comp, block: T.block, g0: T.g0, noAP: T.noAP, pore: T.pore }; }
    function trial(force, opts) {
      opts = opts || {}; const par = P(); let u = [Math.random(), Math.random()];
      if (force) { const pre = simRelease(par, [9, 9]); u = [0.45 * pre.F0[pre.n - 1], 9]; }
      TR = simRelease(par, u); forced = !!force; tp = 0; pushJ = 0; measDelay = null; plotsClear(); caPart.length = 0; gluPart.length = 0; holdT = null; playing = false; prevJ = 0;
      if (TR.tf[0] < 99 || TR.tf[1] < 99) { for (let j = 0; j < TR.n; j++) if (TR.I[j] < -1) { measDelay = j * TR.dt - 1.0; break; } }
    }
    function plotsClear() { for (const k in plots) plots[k].clear(); }
    function run(from, to, o) { o = o || {}; if (!TR || o.fresh !== false) trial(o.force !== false && S.tox === 'none'); const R = v => typeof v === 'string' ? Math.max(0, TR.tf[0] + parseFloat(v.slice(1))) : v; from = R(from); to = R(to); tp = from; pushJ = 0; plotsClear(); catchUp(from); holdT = to > from ? to : null; playing = to > from; prevJ = Math.floor(from / TR.dt); }
    function catchUp(to) { const J = Math.min(TR.n - 1, Math.floor(to / TR.dt)); for (let j = pushJ; j <= J; j++) pushSample(j); pushJ = J + 1; }
    function pushSample(j) { const t = j * TR.dt; plots.V.push(t, { V: TR.V[j] }); plots.c.push(t, { c0: TR.c0[j], c1: TR.c1[j] }); plots.R.push(t, { F0: TR.F0[j], F1: TR.F1[j] }); plots.I.push(t, { I: TR.I[j] }); }
    const sCa = ui.slider('[Ca\u00B2\u207A] outside', 0.25, 4, 0.05, S.ca, v => { S.ca = v; trial(S.tox === 'none' && forced); endT = TR.n * TR.dt; }, 'mM');
    const sTox = ui.select('Toxin / mutation', Object.keys(TOXINS).map(k => [k, TOXINS[k].n]), S.tox, v => { S.tox = v; run(0, 8, { force: false }); });
    ui.button('Fire an action potential', () => { run(0, 8, { force: false }); });
    const tRep = ui.toggle('Repeat automatically', false, v => { S.repeat = v; restart = 0; });
    const sSpd = ui.slider('Slow motion', 0.1, 3, 0.05, S.speed, v => S.speed = v, 'ms/s');
    const rV = ui.readout('Presynaptic Vm'), rC = ui.readout('[Ca\u00B2\u207A] at sensor'), rB = ui.readout('Ca\u00B2\u207A bound to syt'), rP = ui.readout('Fusion probability (near site)'), rG = ui.readout('[Glutamate] in cleft'), rI = ui.readout('EPSC'), rD = ui.readout('Synaptic delay');
    ctx.text(`<p><b>Chemical transmission in one action potential.</b> The AP depolarises the bouton (about 0.3\u20131 ms wide) and opens <b>Cav2.1 (P/Q) or Cav2.2 (N-type)</b> channels clustered within ~20\u2013100 nm of docked, primed vesicles (RIM, RIM-BP, Munc13 and ELKS hold them there). Ca\u00B2\u207A entry makes a <b>nanodomain</b> of 10\u2013100 \u00B5M that collapses in &lt;1 ms.</p>
<p class="eq">Release \u221D [Ca\u00B2\u207A]<sup>n</sup> at the sensor, n \u2248 3\u20135 (five Ca\u00B2\u207A bind synaptotagmin-1: three on C2A, two on C2B)</p>
<p>The vesicle is <b>primed</b> by Munc13 (MUN domain) and Munc18, which template a partly zippered <b>trans-SNARE complex</b>: <span style="color:#4aa8ff">VAMP2/synaptobrevin</span> on the vesicle, <span style="color:#6bd36b">syntaxin-1</span> and <span style="color:#ff8f70">SNAP-25</span> (two helices) on the plasma membrane, held by <span style="color:#f2e6a0">complexin</span>. Ca\u00B2\u207A\u2013<span style="color:#d9a0ff">synaptotagmin-1</span> inserts into the membrane and relieves the clamp; the bundle zippers (about 35\u201365 k<sub>B</sub>T) and pulls the membranes into a <b>fusion pore</b> that expands. Glutamate (~1 mM peak) crosses the 20 nm cleft in microseconds and binds AMPARs; NMDARs stay Mg\u00B2\u207A-blocked at \u221270 mV.</p>
<p>The simulation integrates a five-site cooperative allosteric Ca\u00B2\u207A\u2013synaptotagmin model (k<sub>on</sub> = 10<sup>8</sup> M\u207B\u00B9s\u207B\u00B9, each bound Ca\u00B2\u207A multiplies the fusion rate and lowers the off-rate) for two vesicles at different distances from the channels, then a lumped glutamate pulse and a 4-state AMPAR scheme. Fusion times are stochastic: on average only about 10\u201330 % of docked vesicles fuse per AP. <b>Synaptic delay</b> (AP peak to EPSC onset) \u2248 0.5 ms.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Botulinum toxins</b> are Zn\u00B2\u207A proteases: A and E cleave SNAP-25, B, D, F, G cleave VAMP2, C cleaves syntaxin and SNAP-25. At the NMJ they block ACh release (flaccid paralysis, botulism; Botox for dystonia, spasticity, migraine). <b>Tetanus toxin</b> is carried retrogradely to the spinal cord and cleaves VAMP2 in inhibitory glycinergic/GABAergic interneurons: disinhibition gives spastic paralysis. <b>\u03B1-Latrotoxin</b> (black widow) binds latrophilin/neurexin, forms Ca\u00B2\u207A-permeable pores and floods the synapse with release. <b>\u03C9-Conotoxin GVIA/MVIIC</b> (cone snail; ziconotide for severe pain) blocks Cav2.2; \u03C9-agatoxin IVA blocks Cav2.1. Mutations: CACNA1A (episodic ataxia 2, familial hemiplegic migraine), STXBP1 (Munc18-1, epileptic encephalopathy), SNAP25, SYT1, UNC13A.</div>`);
    // ----- narrated steps -----
    const ST1 = (t, d, from, to, o) => ({ t, d, enter() { if (o && o.tox) { S.tox = o.tox; sTox.set(o.tox, true); } else if (S.tox !== 'none') { S.tox = 'none'; sTox.set('none', true); } run(from, to, o); } });
    ctx.steps([
      ST1('1. Docked and primed vesicle', 'At rest a glutamate-filled vesicle (~40 nm, ~4000 transmitter molecules, ~100 mM) is <b>docked</b> at the active zone. <b>Munc13</b> (MUN domain) and <b>Munc18</b> have opened syntaxin and templated a partly zippered <b>trans-SNARE complex</b> (VAMP2 + syntaxin-1 + SNAP-25). <b>Complexin</b> and synaptotagmin-1 clamp the bundle half-way, so the vesicle is primed (the <i>readily releasable pool</i>) but spontaneous fusion is rare (~0.001\u20130.01 s\u207B\u00B9 per vesicle). Cav2 channels are closed. Vm = \u221270 mV.', 0, 0.4),
      ST1('2. The action potential invades the bouton', 'A Na\u207A-channel-driven spike propagates into the terminal and reaches the bouton membrane. Boutons are small (~1 \u00B5m), so the spike is brief (half-width 0.3\u20130.5 ms) and fast K\u207A channels (Kv3, Kv1) repolarise it quickly. The depolarisation (here peaking at +30 mV at t = 1.0 ms) opens voltage-gated Ca\u00B2\u207A channels with a tiny delay, so the Ca\u00B2\u207A signal is gated by AP <i>shape</i> (broadening an AP with 4-AP increases release).', 0, 0.95),
      ST1('3. Cav2 channels open', '<b>Cav2.1 / Cav2.2</b> (\u03B11A or \u03B11B + \u03B22 + \u03B12\u03B4) activate with \u03C4 \u2248 0.2 ms. Opening is greatest on the falling phase of the spike, when the driving force for Ca\u00B2\u207A is large again (the <i>tail current</i>). Each channel passes ~0.3 pA, i.e. ~1000 Ca\u00B2\u207A per ms. Channels are tethered by RIM-BP and RIM to the same scaffold as the vesicle (nanodomain coupling, 20\u2013100 nm).', 0, 1.13),
      ST1('4. Nanodomain of Ca\u00B2\u207A', 'Ca\u00B2\u207A entering through one or a few channels forms a steep local gradient: near the mouth [Ca\u00B2\u207A] reaches <b>~20\u2013100 \u00B5M</b> (readout and plot), 1000\u00D7 above resting ~100 nM, and collapses within ~0.1\u20130.5 ms by diffusion and buffering (calbindin, parvalbumin; ATP and fixed buffers). The <i>far</i> vesicle, farther from the channels, sees a lower, slower signal. Because release depends on the 3rd\u20135th power of Ca\u00B2\u207A, distance matters enormously.', 0, 'f-0.16'),
      ST1('5. Synaptotagmin-1 binds Ca\u00B2\u207A', '<b>Synaptotagmin-1</b> (a vesicle protein; C2A and C2B domains) is the fast Ca\u00B2\u207A sensor. C2A binds 3 and C2B binds 2 Ca\u00B2\u207A (low intrinsic affinity, ~10\u2013100 \u00B5M, strongly raised by phosphatidylserine and PIP\u2082 on the plasma membrane). Watch the mint ions occupy the five sites (readout: Ca\u00B2\u207A bound). Each additional bound Ca\u00B2\u207A raises the fusion rate ~100-fold in the model, the source of the steep cooperativity.', 0, 'f-0.08'),
      ST1('6. SNAREs zipper; complexin clamp is released', 'Ca\u00B2\u207A\u2013synaptotagmin C2B hydrophobic loops insert into the membrane (and bind SNAREs), displacing the complexin accessory helix. The four-helix bundle then <b>zippers</b> from the N-terminal end towards the membrane anchors, drawing the vesicle ~10 nm closer and releasing roughly 35\u201365 k<sub>B</sub>T of energy to push the lipid bilayers together (hemifusion stalk).', 0, 'f-0.03'),
      ST1('7. Fusion pore opens', 'The stalk opens a <b>fusion pore</b> ~1 nm wide (conductance ~300 pS) in under 100 \u00B5s that flickers, then dilates to merge the vesicle into the plasma membrane (full collapse), or reseals after partial release (kiss-and-run). Whether a given vesicle fuses is probabilistic: this run forces the near vesicle to fuse so you can see it; the other docked vesicle stays closed. Probability per vesicle per AP, <i>Pr</i>, is typically 0.1\u20130.5 at central synapses.', 0, 'f+0.12'),
      ST1('8. Glutamate crosses the cleft', 'Released glutamate (a quantum of ~4000 molecules) diffuses across the 20\u201325 nm cleft in a few microseconds (D \u2248 4\u00D710\u207B\u2076 cm\u00B2/s inside the cleft) and reaches ~1 mM near the release site. It is cleared in &lt;1 ms by diffusion out of the cleft and uptake by astrocytic EAAT1/2 (GLT-1) and neuronal EAATs. Note that the postsynaptic AMPARs lie in front of the release site (the \u201Cnanocolumn\u201D).', 'f+0.0', 'f+0.4'),
      ST1('9. The postsynaptic response', 'Two glutamate molecules must bind to open an AMPA receptor (GluA1\u20134; GluA2-containing = Ca\u00B2\u207A-impermeable). Rise time ~0.2 ms, decay \u03C4 \u2248 1\u20132 ms, unitary conductance ~10 pS: a quantum activates ~50\u2013150 channels (peak <b>mEPSC \u2248 \u221220 pA</b>). NMDARs bind glutamate but remain blocked by Mg\u00B2\u207A at \u221270 mV; they pass current only if the spine is depolarised. Receptors desensitise within milliseconds.', 'f+0.0', 'f+0.8'),
      ST1('10. Synaptic delay', 'Katz and Miledi (1965) showed that the <b>synaptic delay of ~0.5 ms</b> (squid giant synapse, 0.2\u20130.5 ms at warm mammalian synapses) is nearly all Ca\u00B2\u207A-channel activation plus the sensor/fusion steps; neurotransmitter diffusion across the cleft takes microseconds. The readout shows the AP-peak-to-EPSC-onset interval for this trial. Delay lengthens at low temperature (Q<sub>10</sub> \u2248 3).', 0, 5),
      ST1('11. Stochastic release', 'Real release is probabilistic. Without forcing, each docked vesicle fuses with its own probability, so some APs produce <b>failures</b> and others one or two quanta (observe the amplitude change trial to trial). Press \u201CFire an action potential\u201D several times, or turn on <i>Repeat</i>. Lower [Ca\u00B2\u207A]\u2092 to 0.5 mM: Pr falls steeply (cooperativity) and failures dominate.', 0, 5, { force: false }),
      ST1('12. Block it: toxins and knock-outs', 'The <i>Toxin / mutation</i> selector reproduces the clinical pharmacology: botulinum A cleaves SNAP-25 (C-terminal 9 residues), B/D/F/G (and tetanus) cleave VAMP2, C cleaves syntaxin: SNARE zippering fails and evoked release collapses. \u03C9-conotoxin blocks Cav2.2 so no nanodomain forms. <b>Munc13 knock-out</b> abolishes priming. <b>\u03B1-Latrotoxin</b> instead forms a Ca\u00B2\u207A-permeable pore and triggers release with no AP. Shown: botulinum toxin A.', 0, 5, { force: false, tox: 'bota' })
    ]);
    // ----- scene -----
    function cavState(i) { return TR.po[Math.min(TR.n - 1, Math.floor(tp / TR.dt))] > cavThr[i] * 0.5 ? 'open' : 'closed'; }
    function drawSNARE(cx, yTop, yBot, z, cut, bnd, clamped, t) {
      const gap = yBot - yTop, N = 24, vs = 14, ms = 12, defs = [{ c: CO.vamp, a: -vs, b: -3.2, ph: 0, anc: 'v' }, { c: CO.syx, a: ms, b: -0.8, ph: 1.6, anc: 'm' }, { c: CO.snap, a: -ms, b: 1.4, ph: 3.1, anc: 'm' }, { c: CO.snap, a: ms + 8, b: 3.2, ph: 4.7, anc: 'm' }];
      g.lineCap = 'round';
      defs.forEach((d, j) => {
        let lim = 1; if (cut === 'vamp' && j === 0) lim = 0.42; else if (cut === 'snap' && j >= 2) lim = 0.6; else if (cut === 'syx' && j === 1) lim = 0.42;
        g.strokeStyle = d.c; g.lineWidth = 2.2; g.beginPath(); let started = false;
        for (let k = 0; k <= N; k++) {
          const s = k / N; // 0 vesicle, 1 membrane
          if (s > lim) break;
          const w = sm((z * 1.12 - s) / 0.16), braid = 2.4 * Math.cos(s * 14 + d.ph), splay = d.anc === 'v' ? lerp(d.a, d.b, s * 0.4) : lerp(d.b, d.a, s), x = cx + lerp(splay, braid + d.b * 0.6, w), y = yTop + gap * s;
          started ? g.lineTo(x, y) : g.moveTo(x, y); started = true;
        }
        g.stroke();
        if (lim < 1) { const s = lim, x = cx + d.b * 0.6 + (d.anc === 'v' ? 0 : 3), y = yTop + gap * s; g.strokeStyle = '#ff4a5a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); }
      });
      // complexin clamp
      if (clamped > 0.05) { g.globalAlpha = clamped; strand(g, cx + 7, yTop + gap * 0.25, cx + 7, yTop + gap * 0.85, 1.2, 3, 0, CO.cplx, 2); g.globalAlpha = 1; } else { g.globalAlpha = 0.5; strand(g, cx + 24, yTop + gap * 0.3, cx + 30, yTop + gap * 0.9, 1.2, 3, 0, CO.cplx, 1.5); g.globalAlpha = 1; }
      // Munc18 cup + Munc13 rod
      g.strokeStyle = CO.m18; g.lineWidth = 3; g.beginPath(); g.arc(cx + 9, yBot - 2, 11, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      g.strokeStyle = CO.m13; g.lineWidth = 3.4; g.beginPath(); g.moveTo(cx - 38, yBot); g.lineTo(cx - 33, yTop + gap * 0.5); g.lineTo(cx - 26, yTop + 1); g.stroke();
    }
    function drawSyt(cx, yTop, yBot, nb, memTouch) {
      const gap = yBot - yTop, bx = cx - 22, ky = yTop + 2, reach = lerp(0.35, 0.95, clamp(nb / 5, 0, 1)) * (gap - 3);
      g.strokeStyle = CO.syt; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, ky); g.quadraticCurveTo(bx - 6, ky + reach * 0.5, bx - 3, ky + reach - 4); g.stroke();
      [[-7, 0], [7, 2]].forEach((o, j) => { const x = bx + o[0] - 3, y = ky + reach + o[1]; g.fillStyle = '#a56ce0'; g.strokeStyle = CO.syt; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); g.stroke(); });
      let n = Math.round(nb); for (let i = 0; i < Math.min(5, n); i++) { const j = i < 3 ? 0 : 1, x = bx + (j ? 7 : -7) - 3 + (i < 3 ? (i - 1) * 3.2 : (i - 3.5) * 5), y = ky + reach + (j ? 2 : 0) - 7 - (i % 2) * 1.5; draw.ion(g, x, y, 'ca', 2.6); }
    }
    function drawVesicle(k, t) {
      const x = VX[k], tf = TR.tf[k], j = Math.min(TR.n - 1, Math.floor(tp / TR.dt)), tau = tp - tf, fused = tau >= 0, T = TOXINS[S.tox];
      const b = (k ? TR.b1 : TR.b0)[j], cut = T.cut || null, m13 = T.m13;
      let z = m13 ? 0.12 : 0.5 + 0.1 * b; if (cut) z = Math.min(z, 0.5); z = clamp(z, 0, 1);
      if (!fused) {
        const gap = lerp(34, 7, z), cy = Y.mem - gap - VR;
        draw.vesicle(g, x, cy, VR, '#ffe066', { dots: 15, t });
        drawSNARE(x, cy + VR, Y.mem, z, cut, b, T.cplx ? 0 : clamp(1 - b / 3, 0, 1), t); drawSyt(x, cy + VR, Y.mem, b, z > 0.7);
        return { x, cy, gap };
      }
      const a = 1 - Math.exp(-tau / 0.8), pw = Math.min(21, 2 + 46 * Math.sqrt(Math.max(0, tau))), sq = 1 - 0.84 * a, rel = 1 - Math.exp(-tau / 0.35);
      g.save(); g.translate(x, Y.mem); g.scale(1 + 0.25 * a, sq);
      const phi = Math.asin(clamp(pw / (VR * (1 + 0.25 * a)), 0.05, 0.99)); g.beginPath(); g.arc(0, -VR, VR, Math.PI / 2 + phi, Math.PI / 2 - phi + TAU, false);
      g.fillStyle = 'rgba(255,224,102,' + (0.25 * (1 - rel)) + ')'; g.fill(); g.lineWidth = 3.4; g.strokeStyle = CO.lip; g.stroke();
      for (let i = 0; i < Math.round(15 * (1 - rel)); i++) { const aa = i * 2.4 + t, d = VR * 0.5 * Math.sqrt((i + 0.5) / 15); g.fillStyle = '#ffe066'; g.beginPath(); g.arc(Math.cos(aa) * d, -VR + Math.sin(aa) * d * 0.9, 2, 0, TAU); g.fill(); }
      g.restore();
      return { x, cy: Y.mem - VR * sq, pw };
    }
    function updParticles(dt) {
      const j = Math.min(TR.n - 1, Math.floor(tp / TR.dt)), cT = Math.min(34, Math.round(TR.c0[j] / 2.1)), over = TR.n * TR.dt;
      while (caPart.length < cT) { const i = Math.floor(Math.random() * 3); caPart.push({ x: CAVX[i] + rnd(-8, 8), y: Y.mem - 6, vx: 0, vy: -50, a: 0, tx: VX[Math.random() < 0.8 ? 0 : 1] - 22 + rnd(-30, 30), ty: Y.mem - rnd(14, 46) }); }
      if (caPart.length > cT) { const q = Math.min(caPart.length - cT, 3); for (let i = 0; i < q; i++) caPart.splice((Math.random() * caPart.length) | 0, 1); }
      caPart.forEach(p => { p.a = Math.min(1, p.a + dt * 6); p.vx += (p.tx - p.x) * 6 * dt + (Math.random() - 0.5) * 900 * dt; p.vy += (p.ty - p.y) * 6 * dt + (Math.random() - 0.5) * 900 * dt; p.vx *= 0.9; p.vy *= 0.9; p.x += p.vx * dt; p.y = Math.min(Y.mem - 3, p.y + p.vy * dt); });
      const T = TR.G[j] / 1.375, gT = Math.round(clamp(T, 0, 1) * 26), fused = (TR.tf[0] <= tp || TR.tf[1] <= tp), src = TR.tf[0] <= tp ? 0 : 1;
      if (fused) while (gluPart.length < gT) gluPart.push({ x: VX[src] + rnd(-6, 6), y: Y.mem + 6, vx: rnd(-40, 40), vy: rnd(120, 220), k: src });
      if (gluPart.length > gT) { const q = Math.min(gluPart.length - gT, 3); for (let i = 0; i < q; i++) gluPart.splice((Math.random() * gluPart.length) | 0, 1); }
      for (const p of gluPart) { p.vx += (Math.random() - 0.5) * 3600 * dt; p.vy += (Math.random() - 0.5) * 3600 * dt + 160 * dt * (p.y < Y.cl0 + 30 ? 1 : 0); p.vx *= 0.93; p.vy *= 0.93; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y < Y.cl0 + 3) { p.y = Y.cl0 + 3; p.vy = Math.abs(p.vy); } if (p.y > Y.cl1 - 5) { p.y = Y.cl1 - 5; p.vy = -Math.abs(p.vy) * 0.6; } p.x = clamp(p.x, 40, 680); }
    }
    ST.upd(); trial(true); run(0, 0.4, { fresh: false });
    function posterior(t) {
      const j = Math.min(TR.n - 1, Math.floor(tp / TR.dt)), O = TR.O[j];
      draw.membrane(g, 40, Y.post, 640, BM, { t, gaps: AMPX.map(x => [x, 19]).concat(NMDX.map(x => [x, 21])) });
      AMPX.forEach((x, i) => draw.channel(g, x, Y.post + BM / 2, 'ampa', O > ampThr[i] ? 'open' : (j > 0 && TR.O[j] < 0.02 && TR.G[j] > 0.1) ? 'desens' : 'closed', t, { th: BM, scale: 0.8, ligand: TR.G[j] > 0.15 ? 1 : 0, bound: TR.G[j] > 0.15 ? 1 : 0 }));
      NMDX.forEach(x => draw.channel(g, x, Y.post + BM / 2, 'nmda', TR.G[j] > 0.15 ? 'blocked' : 'blocked', t, { th: BM, scale: 0.8, mg: 1, ligand: TR.G[j] > 0.15 ? 1 : 0 }));
      // PSD
      g.fillStyle = 'rgba(70,95,115,.55)'; rr(g, 60, Y.post + BM + 24, 600, 16, 8); g.fill();
    }
    return {
      frame(dt, t) {
        dt = Math.max(0, dt || 0); ST.upd(); const W = ST.W;
        if (playing) { tp += dt * S.speed; if (holdT != null && tp >= holdT) { tp = holdT; playing = false; } if (tp >= endT && holdT == null) { tp = endT; playing = false; } }
        const J = Math.min(TR.n - 1, Math.floor(tp / TR.dt)); for (let j = pushJ, n = 0; j <= J && n < 80; j++, n++) { pushSample(j); pushJ = j + 1; }
        endT = (TR.n - 1) * TR.dt; if (!playing && S.repeat && holdT == null) { restart += dt; if (restart > 0.9) { restart = 0; run(0, 8, { force: false }); } }
        updParticles(dt);
        const j = J, V = TR.V[j];
        // ---- scene
        ST.on(g);
        // bouton
        g.fillStyle = 'rgba(255,176,74,.045)'; rr(g, 30, -40, 660, Y.mem + 40, 28); g.fill(); g.strokeStyle = 'rgba(111,183,208,.3)'; g.lineWidth = 1.5; g.stroke();
        // reserve vesicles tethered to actin by synapsin
        [[330, 40], [410, 74], [480, 30], [620, 40], [668, 92], [560, 24], [350, 110]].forEach((p, i) => { g.strokeStyle = 'rgba(180,200,210,.25)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p[0], p[1] + 24); g.lineTo(p[0] + (i % 2 ? 28 : -26), p[1] + 54); g.stroke(); draw.vesicle(g, p[0], p[1], 22, '#ffe066', { dots: 8, t }); });
        // AP wave in the terminal
        const ap = clamp((V + 70) / 100, 0, 1); if (ap > 0.02) { const gr = g.createRadialGradient(360, 60, 10, 360, 60, 380); gr.addColorStop(0, 'rgba(57,225,255,' + 0.22 * ap + ')'); gr.addColorStop(1, 'rgba(57,225,255,0)'); g.fillStyle = gr; g.fillRect(30, -40, 660, Y.mem + 40); }
        draw.membrane(g, 40, Y.mem, 640, BM, { t, gaps: CAVX.map(x => [x, 21]).concat(VX.map(x => [x, 14])) });
        CAVX.forEach((x, i) => flipY(g, Y.mem + BM / 2, () => draw.channel(g, x, Y.mem + BM / 2, 'cav', cavState(i), t, { th: BM, scale: 0.85 })));
        // vesicles + molecular machinery
        const vs = [drawVesicle(0, t), drawVesicle(1, t)];
        // ions and transmitter
        caPart.forEach(p => { g.globalAlpha = p.a; draw.ion(g, p.x, p.y, 'ca', 4.4); }); g.globalAlpha = 1;
        // cleft
        g.fillStyle = 'rgba(90,216,255,.05)'; g.fillRect(40, Y.cl0 + BM - 34 + 0, 640, 0); posterior(t);
        gluPart.forEach(p => draw.ion(g, p.x, p.y, 'glu', 3.6));
        // dimension marker for the cleft
        g.strokeStyle = 'rgba(216,246,255,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(88, Y.cl0 + 2); g.lineTo(88, Y.cl1 - 2); g.moveTo(83, Y.cl0 + 2); g.lineTo(93, Y.cl0 + 2); g.moveTo(83, Y.cl1 - 2); g.lineTo(93, Y.cl1 - 2); g.stroke();
        // ---- zoom lens on the near release site
        { const LX = 40, LY = 26, LW = 246, LH = 134, K = 2.6, lcx = LX + LW / 2, lby = LY + LH - 28;
          g.strokeStyle = 'rgba(57,225,255,.45)'; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.arc(VX[0], Y.mem - 28, 46, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(VX[0] - 44, Y.mem - 40); g.lineTo(LX + LW, LY + LH - 20); g.stroke(); g.setLineDash([]);
          g.save(); rr(g, LX, LY, LW, LH, 10); g.fillStyle = 'rgba(3,14,22,.97)'; g.fill(); g.clip();
          g.translate(lcx, lby); g.scale(K, K); g.translate(-VX[0], -Y.mem);
          g.fillStyle = 'rgba(42,74,90,.6)'; g.fillRect(VX[0] - 70, Y.mem + 3, 140, 30); for (let x = VX[0] - 66; x < VX[0] + 66; x += 7) { g.fillStyle = '#6fb7d0'; g.beginPath(); g.arc(x, Y.mem + 3, 3.1, 0, TAU); g.fill(); }
          drawVesicle(0, t);
          for (const p of caPart) if (Math.abs(p.x - VX[0]) < 62 && p.y > Y.mem - 80) { g.globalAlpha = p.a; draw.ion(g, p.x, p.y, 'ca', 4); } g.globalAlpha = 1;
          g.restore(); g.strokeStyle = 'rgba(57,225,255,.55)'; g.lineWidth = 1.2; rr(g, LX, LY, LW, LH, 10); g.stroke(); }
        ST.off(g);
        // labels
        if (W > 480) ST.lab(g, 'Presynaptic bouton (cytoplasm)', 684, 34, { align: 'right', col: '#ffb04a', size: 10.5, mono: true, alpha: 0.85 });
        ST.lab(g, 'Postsynaptic density (spine)', 44, Y.post + BM + 48, { align: 'left', col: '#7fb2c4', size: 10.5, mono: true, alpha: 0.9 });
        ST.lab(g, 'cleft ~20 nm', 96, (Y.cl0 + Y.cl1) / 2, { align: 'left', col: '#d8f6ff', size: 10.5, bg: true });
        CAVX.forEach((x, i) => { if (i < 2 || W > 520) ST.lab(g, 'Cav2.' + (i === 1 ? '2' : '1'), x, Y.mem + BM + 14, { size: 10.5, col: '#7cffc9', bold: true }); });
        const v0 = vs[0], T = TOXINS[S.tox];
        { const LX = 40, K = 2.6, lcx = LX + 123, lby = 26 + 134 - 28, X = x => lcx + (x - VX[0]) * K, Yy = y => lby + (y - Y.mem) * K; ST.lab(g, 'Release site (zoom x2.6)', LX + 6, 26 + 134 - 8, { align: 'left', size: 10, col: '#39e1ff', mono: true, bg: true });
          if (TR.tf[0] > tp) { const bx = X(VX[0] + 0), nar = ST.W < 480; ST.lab(g, 'Synaptotagmin-1', LX + 6, Yy(Y.mem - 24), { align: 'left', size: 10, col: CO.syt, bold: true, bg: true }); if (!nar) { ST.lab(g, 'VAMP2', bx + 30, Yy(Y.mem - 52), { align: 'left', size: 10, col: CO.vamp, bold: true }); ST.lab(g, 'Complexin', bx + 40, Yy(Y.mem - 26), { align: 'left', size: 10, col: CO.cplx, bold: true }); ST.lab(g, 'SNAP-25', bx + 40, Yy(Y.mem - 13), { align: 'left', size: 10, col: CO.snap, bold: true }); ST.lab(g, 'Syntaxin', bx + 40, Yy(Y.mem - 2), { align: 'left', size: 10, col: CO.syx, bold: true }); ST.lab(g, 'Munc13', LX + 6, Yy(Y.mem - 2), { align: 'left', size: 10, col: CO.m13, bold: true }); } }
          else ST.lab(g, 'fusion pore', lcx + 50, lby - 16, { col: '#ffe066', bold: true, size: 11, bg: true }); }
        if (W > 480) { ST.lab(g, 'docked vesicle (near site)', VX[0], vs[0].cy - VR - 12, { size: 10, col: '#ffe066', alpha: 0.9 }); ST.lab(g, 'docked vesicle (far from Cav)', VX[1], vs[1].cy - VR - 12, { size: 10, col: '#ffe066', alpha: 0.85 }); }
        if (T.cut) ST.lab(g, T.n + ' cuts ' + ({ snap: 'SNAP-25', vamp: 'VAMP2', syx: 'syntaxin' })[T.cut], VX[0], 30, { col: '#ff6b7a', bold: true, bg: true, size: 11 });
        if (T.noAP) ST.lab(g, 'toxin pore: Ca\u00B2\u207A in with no AP', 360, 30, { col: '#ff6b7a', bold: true, bg: true, size: 11 });
        if (T.block) ST.lab(g, T.n + ' blocks Cav2 pore', 360, 30, { col: '#ff6b7a', bold: true, bg: true, size: 11 });
        if (T.m13) ST.lab(g, 'No Munc13: vesicle docked but not primed', 360, 30, { col: '#ff6b7a', bold: true, bg: true, size: 11 });
        ST.lab(g, 'AMPAR', AMPX[1], Y.post + BM + 10, { col: '#ffd070', size: 10.5, bold: true }); if (W > 480) ST.lab(g, 'NMDAR (Mg\u00B2\u207A block)', NMDX[1], Y.post + BM + 10, { col: '#e07a9a', size: 10, bold: true });
        draw.label(g, 't = ' + tp.toFixed(2) + ' ms' + (forced ? '  (fusion forced)' : ''), 130, 12, { size: 11, align: 'left', col: '#7fb2c4', mono: true });
        draw.label(g, 'Vm ' + fmt(V, 0) + ' mV', 8, 12, { size: 13, align: 'left', col: '#39e1ff', mono: true, bold: true });
        // plots
        const keys = pickPlots[Math.min(4, ST.grid(4).length)] || pickPlots[1], rects = ST.grid(4); keys.forEach((k, i) => { if (rects[i]) plots[k].draw(g, rects[i].x, rects[i].y, rects[i].w, rects[i].h); });
        rV.set(fmt(V, 1) + ' mV'); rC.set(TR.c0[j].toFixed(1) + ' \u00B5M (near), ' + TR.c1[j].toFixed(1) + ' (far)'); rB.set(TR.b0[j].toFixed(1) + ' / 5'); rP.set((100 * TR.F0[j]).toFixed(1) + ' %' + (TR.tf[0] <= tp ? '  (fused)' : '')); rG.set(TR.G[j].toFixed(2) + ' mM'); rI.set(fmt(TR.I[j], 1) + ' pA'); rD.set(measDelay != null ? measDelay.toFixed(2) + ' ms (AP peak to EPSC onset)' : 'no release this trial');
      },
      resize() { ST.upd(); }
    };
  }
});

/* ================================================================
   2. Synaptic vesicle cycle: agent-based pool model
   ================================================================ */
const TRANSP = {
  glu: { n: 'Glutamate', v: 'VGLUT1\u20133', drv: '\u0394\u03C8 (inside +), Cl\u207B-allosteric', sp: 'glu', hOut: 0, drug: 'Evans blue, rose bengal' },
  gaba: { n: 'GABA / glycine', v: 'VGAT', drv: '\u0394pH and \u0394\u03C8 (1 H\u207A out per GABA)', sp: 'gaba', hOut: 1, drug: '' },
  da: { n: 'Dopamine / 5-HT / NE', v: 'VMAT2', drv: '\u0394pH (2 H\u207A out per amine)', sp: 'da', hOut: 2, drug: 'reserpine, tetrabenazine' },
  ach: { n: 'Acetylcholine', v: 'VAChT', drv: '\u0394pH (1 H\u207A out per ACh)', sp: 'ach', hOut: 1, drug: 'vesamicol' }
};
CELL.register({
  id: 'vesicle', group: 'Synaptic transmission', title: 'The synaptic vesicle cycle', level: 'core',
  summary: 'Filling by V-ATPase and vesicular transporters, docking, priming, fusion, clathrin/AP2 and dynamin endocytosis, kiss-and-run, and the readily releasable, recycling and reserve pools held by synapsin: a stochastic agent model you can stimulate and poison.',
  refs: ['Kandel 6e ch.15', 'S\u00FCdhof 2004 Annu Rev Neurosci', 'Rizzoli & Betz 2005 Nat Rev Neurosci', 'Saheki & De Camilli 2012 CSH Perspect Biol'],
  build(ctx) {
    const { g, ui, draw } = ctx, ST = mkStage(ctx, 720, 392), BM = 34, Ym = 292, VR = 12.5;
    const S = { freq: 10, pr: 0.3, speed: 4, stim: false, kr: 0.0, baf: false, dyn: false, syn: false, tr: 'glu', tau: 12 };
    const NS = 8, slotX = i => 130 + i * 42, pitX = [62, 482];
    let V = [], homesR = [], homesC = [], slots = [], tBio = 0, nextAP = 0, phi = 0, apCount = 0, lastRel = 0, lastAmp = 0, plotT = 0, flash = 0, baseAmp = 0, hl = null, killTimer = 0, relLog = [];
    const rr_ = (a, b) => a + Math.random() * (b - a);
    function mkHomes() {
      homesR = []; homesC = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) homesR.push({ x: 82 + c * 40 + (r % 2) * 18 + rr_(-3, 3), y: 34 + r * 31 + rr_(-3, 3), o: null });
      for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) homesC.push({ x: 82 + c * 40 + (r % 2) * 14 + rr_(-4, 4), y: 172 + r * 30 + rr_(-3, 3), o: null });
    }
    function takeHome(list, v) { const free = list.filter(h => !h.o); if (!free.length) return null; const h = free[(Math.random() * free.length) | 0]; h.o = v; v.home = h; return h; }
    function freeHome(v) { if (v.home) { v.home.o = null; v.home = null; } }
    function reset() {
      mkHomes(); V = []; slots = []; for (let i = 0; i < NS; i++) slots.push(null);
      for (let i = 0; i < 36; i++) { const v = mk('res'); takeHome(homesR, v); v.x = v.home.x; v.y = v.home.y; }
      for (let i = 0; i < 20; i++) { const v = mk('rec'); takeHome(homesC, v); v.x = v.home.x; v.y = v.home.y; }
      for (let i = 0; i < NS; i++) { const v = mk('dock'); v.slot = i; slots[i] = v; v.x = slotX(i); v.y = Ym - 7 - VR; }
      tBio = 0; nextAP = 0.3; phi = 0; apCount = 0; lastRel = 0; baseAmp = 0; for (const k in plots) plots[k].clear(); relLog.length = 0; killTimer = 0; plotT = 0;
    }
    function mk(st) { const v = { st, x: 0, y: 0, fill: 1, home: null, slot: -1, t: 0, q: 0, pit: 0, ph: Math.random() * 6, col: 0 }; V.push(v); return v; }
    const plots = {
      pools: ctx.plot({ title: 'Vesicle pools (number per terminal)', series: [{ key: 'rrp', label: 'RRP', col: '#ffe066', w: 2.2 }, { key: 'rec', label: 'recycling', col: '#7cffc9' }, { key: 'res', label: 'reserve', col: '#8ab4ff' }, { key: 'trn', label: 'in transit', col: '#ff9a6a' }], yMin: 0, yMax: 40, yUnit: '# vesicles', win: 60, xUnit: 's' }),
      amp: ctx.plot({ title: 'Release per action potential (quanta \u00D7 filling)', series: [{ key: 'amp', label: 'quanta/AP', col: '#39e1ff', w: 2 }], yMin: 0, yMax: 4, yUnit: 'quanta', win: 60, xUnit: 's' }),
      fill: ctx.plot({ title: 'Mean vesicle filling (quantal size)', series: [{ key: 'fill', label: 'filling', col: '#ffd24a', w: 2 }], yMin: 0, yMax: 110, yUnit: '%', win: 60, xUnit: 's' })
    };
    const pickP = { 1: ['pools'], 2: ['pools', 'amp'], 3: ['pools', 'amp', 'fill'] };
    function doAP() {
      apCount++; flash = 1; let q = 0;
      for (const v of V) if (v.st === 'dock' && Math.random() < S.pr * (v.fill > 0.05 ? 1 : 0)) {
        q += v.fill; if (Math.random() < S.kr) { v.st = 'kr'; v.t = 0; v.fillAfter = v.fill * 0.35; } else { v.st = 'fused'; v.t = 0; v.delay = -Math.log(Math.random()) * S.tau; slots[v.slot] = null; v.slotX = v.x; v.slot = -1; }
      }
      lastRel = q; phi += 0.09 * (1 - phi); if (!baseAmp && apCount === 1) baseAmp = q; plots.amp.push(tBio, { amp: q }); relLog.push(q);
    }
    function step(dt) {
      tBio += dt; phi -= phi * dt / 7; const kMob = 0.004 + 0.07 * phi;
      if (S.stim) { let n = 0; while (nextAP <= tBio && n++ < 200) { doAP(); nextAP += 1 / S.freq; } if (n >= 200) nextAP = tBio; } else nextAP = Math.max(nextAP, tBio);
      // priming: refill empty slots from the recycling pool
      for (let i = 0; i < NS; i++) if (!slots[i] && Math.random() < 0.45 * dt) { const c = V.filter(v => v.st === 'rec' && v.fill > 0.1); if (c.length) { const v = c[(Math.random() * c.length) | 0]; freeHome(v); v.st = 'prime'; v.slot = i; slots[i] = v; } }
      for (let i = V.length - 1; i >= 0; i--) {
        const v = V[i]; v.t += dt;
        if (v.st === 'res') { if (!S.syn && Math.random() < kMob * dt) { v.st = 'rec'; freeHome(v); if (!takeHome(homesC, v)) takeHome(homesR, v) && (v.st = 'res'); } }
        else if (v.st === 'kr') { if (v.t > 0.6) { v.st = 'dock'; v.fill = Math.min(1, v.fillAfter + 0.0); v.fill = Math.max(v.fill, 0.65); } }
        else if (v.st === 'fused') { if (v.t > v.delay) { v.st = 'toPit'; v.tx = pitX[v.x < 300 ? 0 : 1]; v.pit = v.x < 300 ? 0 : 1; } }
        else if (v.st === 'toPit') { v.x += clamp(v.tx - v.x, -60 * dt, 60 * dt); if (Math.abs(v.tx - v.x) < 1.5) { v.st = 'pit'; v.q = 0; v.t = 0; } }
        else if (v.st === 'pit') { v.q = Math.min(1, v.q + dt / 3); if (v.q >= 1) { if (S.dyn) v.stuck = true; else { v.st = 'bud'; v.t = 0; v.coat = 1; } } }
        else if (v.st === 'bud') { v.y = Ym - VR - 12 - Math.min(40, v.t * 28); v.coat = clamp(1 - (v.t - 1.2) / 1.6, 0, 1); if (v.t > 3) { v.st = 'load'; v.t = 0; v.fill = 0; v.coat = 0; } }
        else if (v.st === 'load') { v.y += (150 - v.y) * Math.min(1, dt * 0.8); if (!S.baf) v.fill = Math.min(1, v.fill + dt / 7); if (v.fill >= 0.97 || (S.baf && v.t > 5)) { v.st = 'rec'; if (!takeHome(homesC, v)) takeHome(homesR, v); } }
        else if (v.st === 'prime') { /* moving; handled in position update */ }
      }
      if (S.baf) V.forEach(v => { if (v.st === 'rec' || v.st === 'res' || v.st === 'dock') v.fill = Math.max(0, v.fill - dt / 90); });
      if (S.syn && V.length > 40) { killTimer += dt; if (killTimer > 0.15) { killTimer = 0; const vs = V.filter(v => v.st === 'res'); if (vs.length && V.length > 38) { const v = vs[(Math.random() * vs.length) | 0]; freeHome(v); V.splice(V.indexOf(v), 1); } } }
      plotT += dt; if (plotT > 0.25) { plotT = 0; const c = st => V.filter(v => st.includes(v.st)).length; const fills = V.filter(v => v.st !== 'load'); plotPush({ pools: plots.pools, fill: plots.fill }, tBio, { rrp: c('dock'), rec: c('rec') + c('prime'), res: c('res'), trn: c('fused') + c('toPit') + c('pit') + c('bud') + c('load') + c('kr'), fill: 100 * fills.reduce((a, v) => a + v.fill, 0) / Math.max(1, fills.length) }); }
    }
    function moveAgents(dt) {
      for (const v of V) {
        v.ph += dt; let tx = v.x, ty = v.y, k = 6;
        if (v.st === 'res' || v.st === 'rec') { if (v.home) { tx = v.home.x + Math.sin(v.ph * 1.3) * 3; ty = v.home.y + Math.cos(v.ph * 1.1) * 3; k = 3; } }
        else if (v.st === 'prime') { tx = slotX(v.slot); ty = Ym - 7 - VR; k = 4; if (Math.abs(v.x - tx) + Math.abs(v.y - ty) < 3) { v.st = 'dock'; v.x = tx; v.y = ty; } }
        else if (v.st === 'dock') { tx = slotX(v.slot); ty = Ym - 7 - VR; k = 8; }
        else if (v.st === 'fused' || v.st === 'kr') { ty = Ym; k = 0; }
        else if (v.st === 'toPit') { ty = Ym; k = 0; }
        else if (v.st === 'pit') { v.y = Ym - v.q * (VR + 6); k = 0; }
        else if (v.st === 'bud' || v.st === 'load') { k = 0; }
        if (k) { const a = 1 - Math.exp(-k * dt); v.x += (tx - v.x) * a; v.y += (ty - v.y) * a; } else if (v.st === 'fused' || v.st === 'kr' || v.st === 'toPit') v.y = Ym;
      }
    }
    // ---- controls
    const tStim = ui.toggle('Stimulate (continuous)', false, v => { S.stim = v; if (v) nextAP = tBio + 0.05; });
    ui.button('Single action potential', () => { doAP(); });
    ui.button('Reset terminal', () => { reset(); });
    const sFreq = ui.slider('Stimulation rate', 0.5, 50, 0.5, S.freq, v => S.freq = v, 'Hz');
    const sPr = ui.slider('Release probability', 0.05, 0.9, 0.05, S.pr, v => S.pr = v, '');
    const sKr = ui.slider('Kiss-and-run fraction', 0, 1, 0.05, S.kr, v => S.kr = v, '');
    const sSpd = ui.slider('Time compression', 0.5, 30, 0.5, S.speed, v => S.speed = v, '\u00D7');
    const tBaf = ui.toggle('Bafilomycin A1 (V-ATPase)', false, v => { S.baf = v; }), tDyn = ui.toggle('Dynasore (dynamin)', false, v => { S.dyn = v; if (!v) V.forEach(x => { x.stuck = false; }); }), tSyn = ui.toggle('Synapsin knock-out', false, v => { S.syn = v; if (v) { V.forEach(x => { if (x.st === 'res') { freeHome(x); x.st = 'rec'; if (!takeHome(homesC, x)) takeHome(homesR, x); x.st = x.home && homesC.includes(x.home) ? 'rec' : 'res'; } }); } });
    const sTr = ui.select('Vesicular transporter (inset)', Object.keys(TRANSP).map(k => [k, TRANSP[k].n]), S.tr, v => S.tr = v);
    const rP = ui.readout('RRP / recycling / reserve'), rT = ui.readout('Membrane and transit'), rA = ui.readout('Last AP released'), rS = ui.readout('Synapsin phosphorylation');
    ctx.text(`<p><b>The synaptic vesicle cycle.</b> A terminal holds ~100\u2013200 vesicles (40 nm; ~5000 transmitter molecules). Only a small <b>readily releasable pool</b> (RRP, ~5\u201310 per active zone, 1\u20132 %) is docked and primed; a <b>recycling pool</b> (~10\u201320 %) is mobile near the active zone and replaces it within seconds; the <b>reserve pool</b> (~80 %) is tethered to the actin network by <b>synapsin</b> and is recruited only during intense activity, when Ca\u00B2\u207A\u2013CaMKII/PKA phosphorylation of synapsin releases it.</p>
<p><b>Fusion</b> inserts vesicle membrane (and ~100 proteins) into the plasma membrane. <b>Endocytosis</b> by clathrin/AP2 (adaptor AP2 + AP180, epsin, endophilin, amphiphysin) forms a coated pit; <b>dynamin</b>, a GTPase, assembles into a collar at the neck and scissions it (\u03C4 \u2248 10\u201320 s in classical retrieval; <i>ultrafast</i> endocytosis ~50 ms near the AZ at 34 \u00B0C; <i>bulk</i> endocytosis after strong stimulation). <b>Hsc70 + auxilin</b> strip the coat; <b>synaptojanin</b> dephosphorylates PI(4,5)P<sub>2</sub>. In <b>kiss-and-run</b> the pore reseals without collapse (&lt;1 s).</p>
<p><b>Refilling:</b> a vacuolar H\u207A-ATPase (V-ATPase, V<sub>1</sub>V<sub>0</sub>, 3 H\u207A per ATP) acidifies the lumen (pH ~5.5) creating \u0394pH and \u0394\u03C8; vesicular transporters (VGLUT, VGAT, VMAT2, VAChT) use that proton-motive force to accumulate transmitter to ~100\u2013500 mM. Vesicle size (quantal size) depends on filling.</p>
<p class="eq">cycle: refill (~5\u201310 s) \u2192 pool \u2192 dock/prime (~1\u20135 s) \u2192 fuse (ms) \u2192 retrieve (~15 s) \u2192 uncoat (~2 s)</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Levetiracetam</b> (Keppra) binds the vesicle protein <b>SV2A</b>. <b>Reserpine</b> and <b>tetrabenazine</b> block VMAT (depleting monoamines; reserpine causes depression and parkinsonism, tetrabenazine treats chorea). <b>Vesamicol</b> blocks VAChT. <b>Bafilomycin</b> blocks the V-ATPase and empties vesicles. <b>Dynamin</b> mutations (DNM1, epileptic encephalopathy; DNM2, centronuclear myopathy and Charcot\u2013Marie\u2013Tooth), synaptojanin-1 (SYNJ1, early-onset parkinsonism), SV2A, <b>synapsin</b> (SYN1, X-linked epilepsy and autism) and amphiphysin (stiff-person syndrome autoantibodies) all disrupt the cycle. Alpha-synuclein modulates vesicle clustering.</div>`);
    // ---- scene helpers
    function drawVes(v, t) {
      const col = v.fill < 0.12 ? '#8a9aa8' : '#ffe066', dots = Math.round(9 * v.fill);
      if (v.st === 'fused' || v.st === 'toPit' || v.st === 'kr') {
        const open = v.st === 'kr' ? sm(1 - Math.abs(1 - v.t / 0.3)) : 1; g.save(); g.translate(v.x, Ym); g.fillStyle = 'rgba(111,183,208,.35)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, -3, VR * (v.st === 'kr' ? 0.9 : 1.15), v.st === 'kr' ? VR * 0.9 : 6, 0, Math.PI, TAU); g.fill(); g.stroke();
        if (v.st === 'kr') { g.fillStyle = col; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(Math.sin(v.t * 9 + i) * 4, -9 - i * 3, 1.8, 0, TAU); g.fill(); } }
        g.restore(); return;
      }
      if (v.st === 'pit') {
        g.strokeStyle = '#6fb7d0'; g.lineWidth = 2.4; const w = lerp(VR * 0.9, 3.5, sm(v.q * 1.2)); g.beginPath(); g.moveTo(v.x - w, Ym); g.quadraticCurveTo(v.x - w * 0.4, Ym - v.q * 8, v.x - 4, v.y + VR * 0.6); g.moveTo(v.x + w, Ym); g.quadraticCurveTo(v.x + w * 0.4, Ym - v.q * 8, v.x + 4, v.y + VR * 0.6); g.stroke();
      }
      draw.vesicle(g, v.x, v.y, VR, col, { dots, t });
      if ((v.st === 'pit') || (v.st === 'bud' && v.coat > 0.01)) { g.save(); g.globalAlpha = v.st === 'pit' ? clamp(v.q * 1.5, 0, 1) : v.coat; g.strokeStyle = '#e6eef2'; g.lineWidth = 2; g.setLineDash([4, 2.5]); g.beginPath(); g.arc(v.x, v.y, VR + 4.5, 0, TAU); g.stroke(); g.setLineDash([]); g.restore(); }
      if (v.st === 'pit' && v.q > 0.55) { g.strokeStyle = v.stuck ? '#ff6b6b' : '#c0ff7a'; g.lineWidth = 2.6; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(v.x - 6, Ym - 1 - i * 2.4 - v.q * 3); g.lineTo(v.x + 6, Ym - 1 - i * 2.4 - v.q * 3); g.stroke(); } }
    }
    function inset(t) {
      const X0 = 522, Y0 = 24, W0 = 192, H0 = 206, cx = X0 + 96, cy = Y0 + 124, R = 52, T = TRANSP[S.tr], act = S.baf ? 0 : 1;
      pill(g, X0, Y0, W0, H0, 'rgba(3,14,22,.95)', 'rgba(57,225,255,.45)');
      g.save(); g.beginPath(); g.arc(cx, cy, R - 3, 0, TAU); g.clip(); const gr = g.createRadialGradient(cx, cy, 5, cx, cy, R); gr.addColorStop(0, 'rgba(255,224,102,.20)'); gr.addColorStop(1, S.baf ? 'rgba(120,130,150,.2)' : 'rgba(255,110,150,.22)'); g.fillStyle = gr; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); g.restore();
      g.lineWidth = 6; g.strokeStyle = '#6fb7d0'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.lineWidth = 1.4; g.strokeStyle = '#2a4a5a'; g.beginPath(); g.arc(cx, cy, R - 4, 0, TAU); g.stroke();
      // V-ATPase at upper-left (angle ~ -135 deg), transporter at upper-right (-45 deg)
      const pv = [cx + Math.cos(-2.3) * R, cy + Math.sin(-2.3) * R], pt = [cx + Math.cos(-0.85) * R, cy + Math.sin(-0.85) * R];
      g.save(); g.translate(pv[0], pv[1]); g.rotate(-2.3 + Math.PI / 2); g.fillStyle = '#c07a50'; rr(g, -8, -7, 16, 14, 3); g.fill(); g.fillStyle = '#e09a6a'; g.beginPath(); g.arc(0, -19, 11, 0, TAU); g.fill(); g.strokeStyle = '#f5c8a0'; g.lineWidth = 1.4; g.stroke(); g.fillStyle = '#7a3e1e'; g.beginPath(); g.arc(0, -19, 3.5, 0, TAU); g.fill(); g.rotate(t * 5 * act); g.fillStyle = '#ffe0b0'; g.fillRect(-1, -5, 2, 5); g.restore();
      g.save(); g.translate(pt[0], pt[1]); g.rotate(-0.85 + Math.PI / 2); g.fillStyle = '#d4a24c'; rr(g, -9, -8, 18, 16, 4); g.fill(); g.strokeStyle = '#ffe9b0'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#6a4a14'; g.fillRect(-1.5, -8, 3, 16); g.restore();
      // moving particles
      const nH = 3, ph = (t * 0.9 * act) % 1;
      for (let i = 0; i < nH; i++) { const u = (ph + i / nH) % 1, ux = pv[0] + Math.cos(-2.3) * (28 - u * 52), uy = pv[1] + Math.sin(-2.3) * (28 - u * 52); if (act || i === 0) { g.globalAlpha = act ? 1 : 0.25; draw.ion(g, ux, uy, 'h', 3.6); g.globalAlpha = 1; } }
      const pvx = pv[0] + Math.cos(-2.3) * 34, pvy = pv[1] + Math.sin(-2.3) * 34, u2 = (t * 0.7) % 1;
      if (act) { draw.ion(g, pvx - 14 + u2 * 8, pvy - 12 - u2 * 12, 'adp', 3.4); draw.ion(g, pvx + 6, pvy - 22 + (1 - u2) * 4, 'atp', 3.8); } else { g.strokeStyle = '#ff5a6a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(pvx - 7, pvy - 7); g.lineTo(pvx + 7, pvy + 7); g.moveTo(pvx + 7, pvy - 7); g.lineTo(pvx - 7, pvy + 7); g.stroke(); }
      // transmitter in / H+ out
      for (let i = 0; i < 2; i++) { const u = ((t * 0.5 * act) + i / 2) % 1, dx = Math.cos(-0.85), dy = Math.sin(-0.85), x = pt[0] + dx * (34 - u * 56), y = pt[1] + dy * (34 - u * 56); if (act) draw.ion(g, x, y, T.sp, 4.2); else if (i === 0) { g.globalAlpha = 0.25; draw.ion(g, pt[0] + dx * 34, pt[1] + dy * 34, T.sp, 4.2); g.globalAlpha = 1; } }
      if (act && T.hOut) for (let i = 0; i < T.hOut; i++) { const u = ((t * 0.5) + 0.25 + i * 0.35) % 1, dx = Math.cos(-0.85), dy = Math.sin(-0.85); draw.ion(g, pt[0] + dx * (-22 + u * 56) + (i - (T.hOut - 1) / 2) * 7, pt[1] + dy * (-22 + u * 56), 'h', 3.2); }
      // contents
      const fillM = V.length ? V.filter(v => v.st !== 'load').reduce((a, v) => a + v.fill, 0) / Math.max(1, V.filter(v => v.st !== 'load').length) : 1, nd = Math.round(14 * fillM);
      for (let i = 0; i < nd; i++) { const a = i * 2.4 + t * 0.4, d = 34 * Math.sqrt((i + 0.5) / 14); draw.ion(g, cx + Math.cos(a) * d * 0.9, cy + 12 + Math.sin(a) * d * 0.8, T.sp, 3.4); }
      return { cx, cy, R, pv, pt, X0, Y0, W0 };
    }
    reset(); sTr.set('glu', true);
    const STP = (t, d, fn) => ({ t, d, enter() { reset(); sFreq.set(S.freq = 10, true); sPr.set(S.pr = 0.3, true); S.kr = 0; sKr.set(0, true); S.baf = false; tBaf.set(false, true); S.dyn = false; tDyn.set(false, true); S.syn = false; tSyn.set(false, true); S.stim = false; tStim.set(false, true); S.speed = 4; sSpd.set(4, true); hl = null; fn && fn(); } });
    ctx.steps([
      STP('1. Three pools of vesicles', 'The terminal at rest: <b>8 docked and primed</b> vesicles (RRP, yellow, on the active-zone membrane), a <b>recycling pool</b> of free vesicles just above them, and the larger <b>reserve pool</b> (top) tethered to each other and to actin by <b>synapsin</b> (grey tethers). Numbers here are scaled-down but proportions are realistic: RRP ~1\u20132 %, recycling ~10\u201320 %, reserve ~80 %.', () => { hl = 'pools'; }),
      STP('2. Filling the vesicle', 'The inset shows how a vesicle is filled. The <b>V-ATPase</b> (V<sub>1</sub>V<sub>0</sub> rotary pump, 3 H\u207A per ATP hydrolysed) acidifies the lumen to pH ~5.5 and builds \u0394\u03C8 (inside positive). A <b>vesicular transporter</b> then exploits the gradient: <b>VGLUT</b> loads glutamate mainly by \u0394\u03C8 (with Cl\u207B allosteric regulation); <b>VGAT</b>, <b>VMAT2</b> and <b>VAChT</b> exchange transmitter for 1\u20132 H\u207A and need \u0394pH. Use the transporter selector. Final concentration ~100\u2013500 mM. Bafilomycin A1 blocks the V-ATPase and the vesicle stays empty.', () => { hl = 'inset'; }),
      STP('3. Tethering and docking', 'Vesicles are captured at the <b>active zone</b> by Rab3/RIM, then physically docked in contact with the plasma membrane (a Munc18\u2013syntaxin and Munc13-dependent step; ELKS, bassoon/piccolo scaffold). In cryo-EM tomography docked vesicles are within ~5 nm of the membrane. Only ~8 slots per active zone are shown.', () => { hl = 'dock'; }),
      STP('4. Priming (RRP)', '<b>Munc13</b> (MUN domain, activated by Ca\u00B2\u207A/calmodulin and diacylglycerol via its C1 domain) catalyses the Munc18-templated assembly of SNAP-25, syntaxin-1 and VAMP2 into the partially zippered <b>trans-SNARE complex</b>; <b>complexin</b> and synaptotagmin-1 hold it ready. Primed vesicles form the <b>RRP</b>, released within ~1 ms of Ca\u00B2\u207A entry. Empty slots are refilled from the recycling pool in ~1\u20135 s (time constant of recovery from depression).', () => { hl = 'dock'; }),
      STP('5. Ca\u00B2\u207A-triggered fusion', 'Press <b>Single action potential</b>: each docked vesicle fuses with probability <i>Pr</i> (slider). The fused vesicle membrane (blue) becomes part of the plasma membrane; the amplitude plot shows quanta released (filling-weighted). Fusion adds membrane to the bouton surface that must be retrieved: it is a membrane <b>traffic cycle</b>, not just transmitter release.', () => { hl = 'dock'; setTimeout(() => doAP(), 400); }),
      STP('6. Endocytosis: clathrin and AP2', 'Fused membrane diffuses laterally to the <b>periactive zone</b> (edges of the AZ), where <b>AP2</b> binds PI(4,5)P<sub>2</sub> and vesicle cargo (synaptotagmin, SV2), recruiting <b>clathrin</b>, epsin, AP180 and endophilin to bend a coated pit (white dashed coat). Classical retrieval takes ~10\u201320 s after fusion (tens of seconds after a single AP in culture; faster at physiological temperature). The terminal is stimulated at 10 Hz here.', () => { S.stim = true; tStim.set(true, true); S.speed = 4; sSpd.set(4, true); hl = 'pit'; }),
      STP('7. Dynamin scission', 'At the neck, <b>dynamin</b> (a GTPase) polymerises into a helical collar (green rings) and, on GTP hydrolysis, constricts and <b>cuts</b> the vesicle free; endophilin and amphiphysin (BAR-domain proteins) recruit it. Press <b>Dynasore</b> (a dynamin inhibitor) to freeze the pits as collared, unreleased buds (red rings): without retrieval, the vesicle pool is slowly depleted and transmission fails during sustained activity (shibire flies, temperature-sensitive dynamin).', () => { S.stim = true; tStim.set(true, true); S.dyn = true; tDyn.set(true, true); hl = 'pit'; }),
      STP('8. Uncoating and refilling', 'After scission <b>Hsc70</b> with <b>auxilin</b> (and <b>synaptojanin</b>, which dephosphorylates PI(4,5)P<sub>2</sub>, removing AP2\u2019s anchor) uncoat the vesicle in ~2 s. It then re-acidifies and is refilled (a few seconds, see the filling plot) before rejoining the recycling pool. Empty or partially filled vesicles give small quantal sizes.', () => { S.stim = true; tStim.set(true, true); hl = 'inset'; }),
      STP('9. Kiss-and-run', 'The fusion pore can open briefly and <b>reseal</b> without the vesicle collapsing into the membrane (\u201Ckiss-and-run\u201D). It is fast (&lt;1 s) and keeps vesicle identity and some of its contents, but only part of the transmitter is released; its prevalence at central synapses is debated (versus ultrafast endocytosis). Kiss-and-run fraction is set to 0.6 here.', () => { S.stim = true; tStim.set(true, true); S.kr = 0.6; sKr.set(0.6, true); hl = 'dock'; }),
      STP('10. Pools under sustained stimulation', 'A 20 Hz train: first the RRP is emptied (release per AP drops within a few APs = <b>depression</b>), the recycling pool follows, then CaMKII/PKA phosphorylation of <b>synapsin</b> (readout) frees the reserve pool so release is sustained at a lower level. Watch the pools plot: reserve \u2192 recycling \u2192 RRP \u2192 fused \u2192 transit. Steady-state release is limited by the endocytic cycle time.', () => { S.stim = true; tStim.set(true, true); S.freq = 20; sFreq.set(20, true); S.speed = 5; sSpd.set(5, true); hl = 'pools'; }),
      STP('11. Poisoned cycle: synapsin knock-out and bafilomycin', 'Synapsin triple knock-out mice have fewer vesicles, a reduced reserve pool and enhanced depression. Here synapsin is knocked out and the terminal driven at 20 Hz: the pool is small and drains quickly. Compare with step 10. Turn on <b>Bafilomycin</b> as well: vesicles that cycle come back <i>empty</i> (grey) and the filling and release per AP fall.', () => { S.stim = true; tStim.set(true, true); S.freq = 20; sFreq.set(20, true); S.speed = 5; sSpd.set(5, true); S.syn = true; tSyn.set(true); hl = 'pools'; }),
      STP('12. Recovery', 'After the train stops (turn Stimulate off, or press Single AP at intervals), the RRP refills from the recycling pool within seconds and the reserve is gradually re-established as vesicles are re-tethered. Probe with a single AP: the response recovers with a time constant of a few seconds. This sets how often a synapse can be used at full strength.', () => { S.stim = true; tStim.set(true, true); S.freq = 20; sFreq.set(20, true); S.speed = 8; sSpd.set(8, true); setTimeout(() => { S.stim = false; tStim.set(false, true); }, 3500); hl = 'pools'; })
    ]);
    return {
      frame(dt, t) {
        dt = Math.max(0, dt || 0); ST.upd(); const W = ST.W; let d = dt * S.speed; const sub = Math.ceil(d / 0.1); for (let i = 0; i < sub; i++) step(d / sub); moveAgents(dt);
        flash = Math.max(0, flash - dt * 3);
        ST.on(g);
        // terminal
        g.fillStyle = 'rgba(255,176,74,.045)'; rr(g, 22, -30, 500, Ym + 30, 30); g.fill(); g.strokeStyle = 'rgba(111,183,208,.3)'; g.lineWidth = 1.5; g.stroke();
        // actin / synapsin mesh behind reserve
        if (!S.syn) { g.strokeStyle = 'rgba(160,185,200,.22)'; g.lineWidth = 1.1; for (let i = 0; i < homesR.length; i++) { const a = homesR[i]; if (!a.o) continue; for (const j of [i + 1, i + 10, i + 11]) { const b = homesR[j]; if (b && b.o && Math.abs(a.x - b.x) < 60) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } } } }
        draw.membrane(g, 22, Ym, 500, BM, { t, gaps: [] });
        draw.membrane(g, 22, Ym + BM + 40, 500, BM, { t, gaps: [] });
        g.fillStyle = 'rgba(90,216,255,.05)'; g.fillRect(22, Ym + BM, 500, 40);
        // regions
        V.forEach(v => { if (v.st !== 'dock' && v.st !== 'prime') drawVes(v, t); }); V.forEach(v => { if (v.st === 'dock' || v.st === 'prime') drawVes(v, t); });
        // glutamate release puff at AZ
        if (flash > 0.02) { g.save(); g.globalAlpha = flash * 0.6; g.fillStyle = '#ffe066'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(rr_(120, 440), Ym + BM + 6 + rr_(0, 28), 2.4, 0, TAU); g.fill(); } g.restore(); }
        // highlight ring
        const pulse = 0.5 + 0.5 * Math.sin(t * 4);
        if (hl === 'dock') { g.strokeStyle = 'rgba(57,225,255,' + (0.35 + 0.3 * pulse) + ')'; g.lineWidth = 2; g.setLineDash([5, 4]); rr(g, 104, Ym - 50, 346, 56, 10); g.stroke(); g.setLineDash([]); }
        if (hl === 'pit') { g.strokeStyle = 'rgba(57,225,255,' + (0.35 + 0.3 * pulse) + ')'; g.lineWidth = 2; g.setLineDash([5, 4]); [[36, 50], [456, 50]].forEach(a => { rr(g, a[0], Ym - 52, 54, 62, 10); g.stroke(); }); g.setLineDash([]); }
        const I = inset(t);
        if (hl === 'inset') { g.strokeStyle = 'rgba(57,225,255,' + (0.5 + 0.4 * pulse) + ')'; g.lineWidth = 2.4; rr(g, I.X0 - 3, I.Y0 - 3, I.W0 + 6, 212, 10); g.stroke(); }
        ST.off(g);
        ST.lab(g, 'Reserve pool (synapsin-tethered)', 30, 14, { align: 'left', size: 10.5, col: '#8ab4ff', mono: true, bg: true }); ST.lab(g, 'Recycling pool', 30, 150, { align: 'left', size: 10.5, col: '#7cffc9', mono: true });
        if (ST.W >= 480) ST.lab(g, 'RRP: docked + primed', 270, Ym - 42, { size: 10.5, col: '#ffe066', mono: true });
        ST.lab(g, 'clathrin pit', pitX[0] + 8, Ym - 58, { size: 10, col: '#e6eef2', bg: true }); ST.lab(g, 'AP2 + dynamin', pitX[1] - 14, Ym - 58, { size: 10, col: '#c0ff7a', bg: true });
        ST.lab(g, 'active zone (presynaptic membrane)', 30, Ym + BM + 10, { align: 'left', size: 10, col: '#7fb2c4' }); ST.lab(g, 'postsynaptic membrane', 30, Ym + BM + 40 + BM + 11, { align: 'left', size: 10, col: '#7fb2c4' });
        { const T = TRANSP[S.tr]; ST.lab(g, 'Vesicle loading', I.X0 + 96, 36, { size: 11, bold: true, col: '#39e1ff' }); ST.lab(g, 'V-ATPase', I.pv[0] - 38, I.pv[1] - 22, { size: 10, col: '#f0b080', bold: true, bg: true }); ST.lab(g, T.v, I.pt[0] + 38, I.pt[1] - 22, { size: 10, col: '#ffe0a0', bold: true, bg: true }); ST.lab(g, 'lumen pH ~5.5\n' + T.n, I.cx, I.cy + 28, { size: 9.5, col: '#ffd6e0', bg: false }); if (ST.W >= 480) ST.lab(g, T.drv, I.X0 + 96, I.Y0 + 192, { size: 9.5, col: '#9fc4d4' });
          const lg = [['#ffe066', 'filled vesicle'], ['#8a9aa8', 'empty vesicle'], ['#e6eef2', 'clathrin coat'], ['#c0ff7a', 'dynamin collar'], ['#6fb7d0', 'fused / membrane']]; if (ST.W >= 480) lg.forEach((a, i) => { ST.lab(g, '\u25CF', 530, 252 + i * 16, { align: 'left', size: 12, col: a[0] }); ST.lab(g, a[1], 546, 252 + i * 16, { align: 'left', size: 10.5, col: '#c4e8f4' }); }); }
        const c = st => V.filter(v => st.includes(v.st)).length;
        draw.label(g, 't = ' + tBio.toFixed(1) + ' s (biological)', ST.W - 8, 12, { size: 11, align: 'right', col: '#7fb2c4', mono: true });
        const rects = ST.grid(3), keys = pickP[Math.min(3, rects.length)]; keys.forEach((k, i) => plots[k].draw(g, rects[i].x, rects[i].y, rects[i].w, rects[i].h));
        rP.set(c('dock') + ' / ' + (c('rec') + c('prime')) + ' / ' + c('res')); rT.set((c('fused') + c('toPit') + c('pit') + c('bud') + c('load') + c('kr')) + ' vesicles (surface, pits, uncoating, filling)'); rA.set(lastRel.toFixed(2) + ' quanta (AP #' + apCount + ')'); rS.set(Math.round(phi * 100) + ' %');
      },
      resize() { ST.upd(); }
    };
  }
});

/* ================================================================
   3. Quantal release and short-term plasticity
   ================================================================ */
function lgam(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (let j = 0; j < 6; j++) s += c[j] / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function binomPmf(n, p, k) { if (p <= 0) return k === 0 ? 1 : 0; if (p >= 1) return k === n ? 1 : 0; return Math.exp(lgam(n + 1) - lgam(k + 1) - lgam(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p)); }
let PTAB = null;
function pTable() {
  if (PTAB) return PTAB; const grid = [0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 2.8, 4], v = [];
  for (const ca of grid) { let s = 0; for (const d of [0.5, 0.7, 0.9, 1.1]) { const o = simRelease({ ca, comp: 1, block: 0, d1: d, T: 4 }, [9, 9]); s += o.F1[o.n - 1] / 4; } v.push(s); }
  PTAB = { grid, v }; return PTAB;
}
const P_MUL = 2.2;
function pOfCa(ca) { const T = pTable(), G = T.grid; ca = clamp(ca, G[0], G[G.length - 1]); let i = 0; while (i < G.length - 2 && ca > G[i + 1]) i++; const f = Math.log(ca / G[i]) / Math.log(G[i + 1] / G[i]), lv = Math.log(T.v[i]) + f * (Math.log(T.v[i + 1]) - Math.log(T.v[i])); return clamp(Math.exp(lv) * P_MUL, 0, 0.97); }
function niceStep(range, n) { const raw = range / n, e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }
function panelFrame(g, r, title) { g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; rr(g, r.x, r.y, r.w, r.h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.lineWidth = 1; g.stroke(); g.restore(); ctxDraw.label(g, title, r.x + 8, r.y + 10, { size: 10.5, align: 'left', bold: true, col: '#c4e8f4' }); }
let ctxDraw = null;
function axes(g, r, o) { // o: x0,x1,y0,y1, xl, yl, logx, logy, xticks, yticks
  const small = r.w < 260, L = small ? 38 : 46, B = 24, T = 20, px = r.x + L, py = r.y + T, pw = r.w - L - 10, ph = r.h - T - B;
  const lx = o.logx ? Math.log10 : (v => v), ly = o.logy ? Math.log10 : (v => v);
  const X = v => px + (lx(v) - lx(o.x0)) / (lx(o.x1) - lx(o.x0)) * pw, Y = v => py + ph - (ly(v) - ly(o.y0)) / (ly(o.y1) - ly(o.y0)) * ph;
  g.save(); g.strokeStyle = 'rgba(57,225,255,.12)'; g.fillStyle = '#7fb2c4'; g.font = "10px 'Share Tech Mono',monospace"; g.lineWidth = 1;
  const ticks = (a, b, log) => { const t = []; if (log) { for (let e = Math.floor(Math.log10(a)); e <= Math.ceil(Math.log10(b)); e++) for (const m of [1, 2, 5]) { const v = m * Math.pow(10, e); if (v >= a * 0.999 && v <= b * 1.001) t.push(v); } } else { const st = niceStep(b - a, small ? 4 : 6); for (let v = Math.ceil(a / st) * st; v <= b + st * 1e-6; v += st) t.push(+v.toFixed(8)); } return t; };
  const xt = o.xticks || ticks(o.x0, o.x1, o.logx), yt = o.yticks || ticks(o.y0, o.y1, o.logy);
  g.beginPath(); xt.forEach(v => { const x = Math.round(X(v)) + 0.5; g.moveTo(x, py); g.lineTo(x, py + ph); }); yt.forEach(v => { const y = Math.round(Y(v)) + 0.5; g.moveTo(px, y); g.lineTo(px + pw, y); }); g.stroke();
  g.textAlign = 'right'; g.textBaseline = 'middle'; yt.forEach(v => { const y = Y(v); if (y > py - 2 && y < py + ph + 2) g.fillText((Math.abs(v) >= 1e6 || (Math.abs(v) < 0.001 && v !== 0) ? v.toExponential(0) : +v.toPrecision(3)).toString().replace('-', '\u2212'), px - 4, y); });
  g.textAlign = 'center'; g.textBaseline = 'top'; xt.forEach(v => { const x = X(v); if (x > px + 6 && x < px + pw - 6) g.fillText((+v.toPrecision(3)).toString(), x, py + ph + 3); });
  g.fillStyle = '#9ab'; g.textBaseline = 'bottom'; g.fillText(o.xl || '', px + pw / 2, r.y + r.h - 1); g.save(); g.translate(r.x + 9, py + ph / 2); g.rotate(-Math.PI / 2); g.textBaseline = 'top'; g.fillText(o.yl || '', 0, -2); g.restore();
  g.strokeStyle = 'rgba(57,225,255,.5)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + ph); g.lineTo(px + pw, py + ph); g.stroke(); g.restore();
  return { X, Y, px, py, pw, ph };
}
function layoutPanels(W, H, n) { // returns n rects
  const pad = 6, r = [];
  if (n <= 1) return [{ x: 6, y: 6, w: W - 12, h: H - 12 }];
  if (n === 2 || W < 640) { const hh = (H - 12 - pad * (n - 1)) / n; for (let i = 0; i < n; i++) r.push({ x: 6, y: 6 + i * (hh + pad), w: W - 12, h: hh }); return r; }
  const h1 = (H - 12 - pad) * 0.52, h2 = H - 12 - pad - h1, w2 = (W - 12 - pad) / 2; r.push({ x: 6, y: 6, w: w2, h: h1 }, { x: 6 + w2 + pad, y: 6, w: w2, h: h1 }, { x: 6, y: 6 + h1 + pad, w: W - 12, h: h2 }); return r;
}

CELL.register({
  id: 'quantal', group: 'Synaptic transmission', title: 'Quantal release and short-term plasticity', level: 'core',
  summary: 'Katz and del Castillo\u2019s quantal hypothesis with a live amplitude histogram and binomial (n, p, q) fit, variance\u2013mean analysis, the Ca\u00B2\u207A\u2013release power law from the synaptotagmin model, and paired-pulse facilitation and depression (Tsodyks\u2013Markram) with residual Ca\u00B2\u207A.',
  refs: ['Kandel 6e ch.12\u201313', 'Del Castillo & Katz 1954', 'Zucker & Regehr 2002 Annu Rev Physiol', 'Tsodyks & Markram 1997 PNAS', 'Clements & Silver 2000 TINS'],
  build(ctx) {
    const { g, ui, draw } = ctx; ctxDraw = draw;
    const S = { n: 5, ca: 2, q: 20, cv: 0.3, sd: 3, rate: 12, mode: 'quantal', minis: false, sweep: false, U: 0.5, tr: 800, tf: 20, isi: 50, nsp: 10, f: 20, hist: [], N: 0, N0: 0, sum: 0, sum2: 0, tri: 0 }, NB = 90;
    let acc = 0, sweeps = [], lastK = 0, binW = 1, xmax = 1, hist = new Array(NB).fill(0), vm = {}, caDir = 1, stp = null, tPlay = 0, playing = false, sweepT = 0, meanTrace = null, mt = 0;
    const p = () => pOfCa(S.ca), AMAX = 100, TD = 1.5, TR = 0.25;
    const pkNorm = (() => { const tp = Math.log(TD / TR) * TR * TD / (TD - TR); return Math.exp(-tp / TD) - Math.exp(-tp / TR); })();
    const wave = (t) => t < 0 ? 0 : (Math.exp(-t / TD) - Math.exp(-t / TR)) / pkNorm;
    function rangeSetup() { const m = S.n * p(), kmax = Math.min(S.n, Math.max(6, Math.ceil(m + 3.5 * Math.sqrt(m * (1 - p())) + 1))); xmax = (kmax + 0.6) * S.q; binW = (xmax + 4 * S.sd) / NB; }
    function clearHist() { hist.fill(0); S.N = 0; S.N0 = 0; S.sum = 0; S.sum2 = 0; sweeps = []; rangeSetup(); }
    function trial() {
      let k = 0, pp = S.minis ? 0 : p(); if (S.minis) { k = 1; } else for (let i = 0; i < S.n; i++) if (Math.random() < pp) k++;
      let a = S.sd * gauss(); for (let i = 0; i < k; i++) a += S.q * (1 + S.cv * gauss()); lastK = k;
      const b = Math.floor((a + 4 * S.sd) / binW); if (b >= 0 && b < NB) hist[b]++; S.N++; if (k === 0) S.N0++; S.sum += a; S.sum2 += a * a;
      sweeps.push({ a, k, t: sweepT }); if (sweeps.length > 12) sweeps.shift();
      const key = Math.round(S.ca * 20) / 20; const e = vm[key] || (vm[key] = { n: 0, s: 0, s2: 0, ca: key }); e.n++; e.s += a; e.s2 += a * a;
    }
    // ---- short-term plasticity (Tsodyks-Markram)
    function buildStp(times) {
      const A = [], X = [], Uu = []; let x = 1, u = 0, tl = null;
      for (const t of times) { if (tl != null) { const d = t - tl; x = 1 - (1 - x) * Math.exp(-d / S.tr); u = u * Math.exp(-d / S.tf); } const up = u + S.U * (1 - u); const R = up * x; A.push(AMAX * R); x -= R; u = up; X.push(x); Uu.push(u); tl = t; }
      return { times, A, Xa: X, Ua: Uu };
    }
    function stpAt(t) { // continuous u and x at time t
      let x = 1, u = 0, tl = null; for (let i = 0; i < stp.times.length; i++) { const ts = stp.times[i]; if (ts > t) break; if (tl != null) { const d = ts - tl; x = 1 - (1 - x) * Math.exp(-d / S.tr); u = u * Math.exp(-d / S.tf); } const up = u + S.U * (1 - u); x -= up * x; u = up; tl = ts; }
      if (tl == null) return { x: 1, u: 0 }; const d = t - tl; return { x: 1 - (1 - x) * Math.exp(-d / S.tr), u: u * Math.exp(-d / S.tf) };
    }
    function ppr(isi) { let x = 1 - S.U, u = S.U; x = 1 - (1 - x) * Math.exp(-isi / S.tr); u = u * Math.exp(-isi / S.tf); const up = u + S.U * (1 - u); return up * x / S.U; }
    function runStp(kind) { const ts = []; if (kind === 'pair') { ts.push(100, 100 + S.isi); } else { for (let i = 0; i < S.nsp; i++) ts.push(100 + i * 1000 / S.f); } stp = buildStp(ts); tPlay = 0; playing = true; S.last = kind; }
    // ---- controls
    const presets = { hippo: ['Hippocampal CA1 synapse (n = 5)', 5, 2, 20], cf: ['Single release site (n = 1)', 1, 2, 20], nmj: ['NMJ, low Ca\u00B2\u207A / high Mg\u00B2\u207A (n = 200)', 200, 0.4, 20], calyx: ['Large synapse, normal Ca\u00B2\u207A (n = 30)', 30, 2, 20] };
    const sPre = ui.select('Preparation', Object.keys(presets).map(k => [k, presets[k][0]]), 'hippo', v => { const q = presets[v]; S.n = q[1]; sN.set(q[1], true); S.ca = q[2]; sCa.set(q[2], true); clearHist(); });
    const sN = ui.slider('Release sites n', 1, 200, 1, S.n, v => { S.n = v; clearHist(); }, '');
    const sCa = ui.slider('[Ca\u00B2\u207A] outside', 0.25, 4, 0.05, S.ca, v => { S.ca = v; clearHist(); }, 'mM');
    const sQ = ui.slider('Quantal size q', 5, 40, 1, S.q, v => { S.q = v; clearHist(); }, 'pA');
    const tMini = ui.toggle('TTX: spontaneous miniatures only', false, v => { S.minis = v; clearHist(); });
    const tSw = ui.toggle('Auto-sweep [Ca\u00B2\u207A] (variance\u2013mean)', false, v => { S.sweep = v; });
    const sRate = ui.slider('Trials per second', 1, 60, 1, S.rate, v => S.rate = v, '/s');
    ui.button('Clear histogram', () => { clearHist(); vm = {}; });
    const sMode = ui.select('View', [['quantal', 'Quantal analysis'], ['stp', 'Short-term plasticity'], ['coop', 'Ca\u00B2\u207A cooperativity']], S.mode, v => { S.mode = v; });
    const sPres2 = ui.select('Synapse type (STP)', [['dep', 'Depressing (high Pr)'], ['fac', 'Facilitating (low Pr)'], ['mix', 'Mixed (Schaffer collateral)']], 'dep', v => { const m = { dep: [0.5, 800, 20], fac: [0.08, 150, 1000], mix: [0.25, 400, 250] }[v]; S.U = m[0]; S.tr = m[1]; S.tf = m[2]; sU.set(m[0], true); sTr.set(m[1], true); sTf.set(m[2], true); if (S.last) runStp(S.last); });
    const sU = ui.slider('Utilisation U (Pr of first spike)', 0.03, 0.9, 0.01, S.U, v => { S.U = v; if (S.last) runStp(S.last); }, '');
    const sTr = ui.slider('Recovery \u03C4 (depression)', 50, 5000, 10, S.tr, v => { S.tr = v; if (S.last) runStp(S.last); }, 'ms');
    const sTf = ui.slider('Residual Ca\u00B2\u207A \u03C4 (facilitation)', 10, 3000, 10, S.tf, v => { S.tf = v; if (S.last) runStp(S.last); }, 'ms');
    const sIsi = ui.slider('Paired-pulse interval', 10, 1000, 5, S.isi, v => { S.isi = v; if (S.last === 'pair') runStp('pair'); }, 'ms');
    const sF = ui.slider('Train frequency', 2, 100, 1, S.f, v => { S.f = v; if (S.last === 'train') runStp('train'); }, 'Hz');
    ui.button('Paired pulse', () => { S.mode = 'stp'; sMode.set('stp', true); runStp('pair'); });
    ui.button('Spike train', () => { S.mode = 'stp'; sMode.set('stp', true); runStp('train'); });
    const rM = ui.readout('Quantal content m = n\u00B7p'), rP = ui.readout('Release probability p'), rF = ui.readout('Failures'), rMf = ui.readout('m by method of failures'), rA = ui.readout('Mean amplitude'), rS = ui.readout('PPR (A2/A1)');
    ctx.text(`<p><b>Quantal release.</b> Fatt and Katz (1952) found spontaneous miniature end-plate potentials (mEPPs, ~0.5 mV at the frog NMJ) of nearly constant size; del Castillo and Katz (1954) showed that the evoked end-plate potential is a whole-number multiple of that unit, the <b>quantum</b> (one vesicle). Katz received the 1970 Nobel Prize.</p>
<p class="eq">mean response = n\u00B7p\u00B7q &nbsp;|&nbsp; P(k) = C(n,k) p<sup>k</sup> (1\u2212p)<sup>n\u2212k</sup> &nbsp;|&nbsp; Poisson (n large, p small): P(k) = m<sup>k</sup> e<sup>\u2212m</sup>/k!, m = np = ln(N/N<sub>0</sub>)</p>
<p><b>n</b> = number of release sites (docked vesicles), <b>p</b> = release probability per site per spike, <b>q</b> = postsynaptic response to one vesicle (mEPSC ~10\u201350 pA, \u03C3 \u2248 30 % plus recording noise). The histogram of EPSC amplitudes shows <i>peaks at 0, q, 2q, \u2026</i> when noise is small; the line is the predicted binomial mixture. <b>Variance\u2013mean analysis</b> (varying p with Ca\u00B2\u207A) gives \u03C3\u00B2 = q\u0112 \u2212 \u0112\u00B2/n, a parabola whose initial slope is q and which crosses zero at \u0112 = nq.</p>
<p><b>Ca\u00B2\u207A cooperativity.</b> Release \u221D [Ca\u00B2\u207A]<sub>o</sub><sup>~3\u20134</sup> because several Ca\u00B2\u207A (about five) must bind synaptotagmin (the curve here is computed from the kinetic model of the previous module, averaged over sites at different distances from the Ca\u00B2\u207A channels).</p>
<p><b>Short-term plasticity</b> (Tsodyks\u2013Markram): each spike releases a fraction u\u00B7x of available resources. <b>Depression</b>: x (the releasable pool) recovers with \u03C4<sub>rec</sub> (1\u201310 s). <b>Facilitation</b>: residual Ca\u00B2\u207A (u, decay 50\u2013300 ms; Syt7 and buffer saturation) raises p for the next spike. PPR &gt; 1 means facilitation; &lt; 1 depression. Longer forms: <b>augmentation</b> (\u03C4 ~7 s) and <b>post-tetanic potentiation</b> (30 s\u2013minutes).</p>
<div class="clin"><b>Clinical and pharmacology.</b> At the NMJ the quantal content is ~100\u2013300 (safety factor 3\u20134). <b>Lambert\u2013Eaton syndrome</b> (anti-Cav2.1 antibodies) lowers p (quantal content falls but mEPP size is normal) and shows <i>facilitation</i> with repeated stimulation or exercise; in <b>myasthenia gravis</b> (anti-AChR) the quantal <i>size</i> falls while content is normal and the response <i>decrements</i>. <b>Botulinum toxin</b> reduces n or p; low Ca\u00B2\u207A/high Mg\u00B2\u207A is used experimentally to expose quantal steps. 4-aminopyridine (dalfampridine) widens the AP and raises p. Short-term plasticity underlies gain control and temporal filtering; synaptopathies (Fragile X, Rett) often alter p and PPR.</div>`);
    // ---- steps
    const G = (t, d, fn) => ({ t, d, enter() { S.sweep = false; tSw.set(false, true); S.minis = false; tMini.set(false, true); fn && fn(); clearHist(); vm = {}; } });
    const setP = (k, n, ca) => { sPre.set(k, true); const q = presets[k]; S.n = n != null ? n : q[1]; sN.set(S.n, true); S.ca = ca != null ? ca : q[2]; sCa.set(S.ca, true); };
    ctx.steps([
      G('1. Miniatures: the quantum', 'Block spikes with TTX and record the postsynaptic cell: small, randomly timed events appear (miniature EPSCs, mEPPs at the NMJ). The amplitude distribution is a single bell curve centred on <b>q</b> (here 20 pA; \u03C3 \u2248 30 %). Katz proposed each is the effect of one vesicle (a \u201Cquantum\u201D, ~4000 transmitter molecules).', () => { S.mode = 'quantal'; sMode.set('quantal', true); S.minis = true; tMini.set(true, true); setP('hippo', 5, 2); }),
      G('2. Evoked release is quantal', 'Switch the spike back on: the evoked EPSC is <b>0, 1, 2, \u2026 quanta</b>. Here n = 5 sites each with p \u2248 0.3 (set by [Ca\u00B2\u207A]<sub>o</sub> = 2 mM through the kinetic model). The histogram builds peaks at multiples of q, including <b>failures</b> at 0 (the response is absent in ~17 % of trials). Overlaid sweeps show the discrete steps.', () => { S.mode = 'quantal'; sMode.set('quantal', true); setP('hippo', 5, 2); }),
      G('3. The binomial model (n, p, q)', 'Each of n independent sites releases with probability p: the number released k follows the binomial distribution. The white curve is the predicted amplitude histogram (a mixture of Gaussians at kq with width \u221A(\u03C3\u2080\u00B2 + k(CV\u00B7q)\u00B2)). Change n, [Ca\u00B2\u207A] and q: the histogram redraws and the readouts give m = np. With more noise the peaks blur, which is why true quantal analysis needs low-noise recordings.', () => { S.mode = 'quantal'; sMode.set('quantal', true); setP('hippo', 8, 1.5); S.rate = 30; sRate.set(30, true); }),
      G('4. Poisson limit at the NMJ', 'At the NMJ n is large (hundreds) and p small in low Ca\u00B2\u207A/high Mg\u00B2\u207A, so the binomial becomes <b>Poisson</b>: P(k) = m<sup>k</sup>e<sup>\u2212m</sup>/k!. The mean quantal content can then be estimated by the <b>method of failures</b>, m = ln(N/N<sub>0</sub>), and compared to mean EPP / mean mEPP (both readouts). In normal Ca\u00B2\u207A the NMJ releases ~100\u2013300 quanta per spike.', () => { S.mode = 'quantal'; sMode.set('quantal', true); setP('nmj', 200, 0.4); S.rate = 40; sRate.set(40, true); }),
      G('5. Variance\u2013mean analysis', 'Auto-sweeping [Ca\u00B2\u207A] changes p from low to high; each Ca\u00B2\u207A level contributes a (mean, variance) point (bottom). They fall on the parabola \u03C3\u00B2 = q\u0112 \u2212 \u0112\u00B2/n + \u03C3\u2080\u00B2(1 + CV\u00B2 term): initial slope gives q, the x-intercept at \u0112 = nq gives n, without resolving individual quanta. It is the standard way to estimate n, p and q at central synapses.', () => { S.mode = 'quantal'; sMode.set('quantal', true); setP('calyx', 10, 1); S.sweep = true; tSw.set(true, true); S.rate = 40; sRate.set(40, true); }),
      G('6. Ca\u00B2\u207A cooperativity', 'Release probability rises steeply with [Ca\u00B2\u207A]<sub>o</sub> (a straight line on a log\u2013log plot): a slope of ~3\u20134 was found experimentally at the squid synapse (Katz and Miledi) and NMJ (Dodge and Rahamimoff 1967, n \u2248 4); calyx of Held gives 4\u20135 for the intracellular Ca\u00B2\u207A dependence. Here it emerges from the five-site synaptotagmin model; the dashed line has slope 4. Saturation at high Ca\u00B2\u207A flattens the top.', () => { S.mode = 'coop'; sMode.set('coop', true); setP('hippo', 5, 2); }),
      G('7. Paired-pulse facilitation', 'A synapse with low initial Pr (U = 0.08, fast depression recovery, slow Ca\u00B2\u207A decay \u03C4<sub>f</sub> = 1 s): the first spike leaves <b>residual Ca\u00B2\u207A</b> (green curve, u) in the terminal, raising Pr for the second spike so the second EPSC is larger (PPR &gt; 1). Facilitation requires a high-affinity slow sensor (Syt7) and buffer saturation; mossy fibre\u2013CA3 synapses facilitate 5-10-fold.', () => { sPres2.set('fac', true); S.U = 0.08; S.tr = 150; S.tf = 1000; sU.set(0.08, true); sTr.set(150, true); sTf.set(1000, true); S.isi = 50; sIsi.set(50, true); S.mode = 'stp'; sMode.set('stp', true); runStp('pair'); }),
      G('8. Paired-pulse depression', 'A high-Pr synapse (U = 0.5): the first spike releases half of the available vesicles (x falls, orange curve) and the second finds fewer, so the second EPSC is smaller (PPR &lt; 1). Recovery follows \u03C4<sub>rec</sub> ~ 0.8 s (replenishment of the RRP from the recycling pool). Plot at bottom: PPR vs interval; PPR crosses 1 at long intervals.', () => { sPres2.set('dep', true); S.U = 0.5; S.tr = 800; S.tf = 20; sU.set(0.5, true); sTr.set(800, true); sTf.set(20, true); S.isi = 50; sIsi.set(50, true); S.mode = 'stp'; sMode.set('stp', true); runStp('pair'); }),
      G('9. Trains: depression to a steady state', 'A 20 Hz train: with U = 0.5 the EPSC falls to a steady state set by recovery per interval: A<sub>ss</sub> \u2248 U/(1 + U\u00B7\u03C4<sub>rec</sub>f) of the first. Such synapses act as high-pass filters / gain controllers (response \u221D change in input rate; Abbott et al. 1997). Try the facilitating preset: amplitude grows during the train and saturates.', () => { sPres2.set('dep', true); S.U = 0.5; S.tr = 800; S.tf = 20; sU.set(0.5, true); sTr.set(800, true); sTf.set(20, true); S.f = 20; sF.set(20, true); S.mode = 'stp'; sMode.set('stp', true); runStp('train'); }),
      G('10. Facilitating trains and augmentation', 'A facilitating synapse (U = 0.08, \u03C4<sub>f</sub> = 1 s) at 20 Hz builds up residual Ca\u00B2\u207A (green) from spike to spike, so EPSCs <b>grow</b> (low-pass / burst detection). In reality several processes coexist: facilitation (\u03C4 ~ 100\u2013300 ms), <b>augmentation</b> (\u03C4 ~ 7 s) and <b>post-tetanic potentiation</b> (PTP, tens of s to minutes, via PKC/Munc18-1 and Ca\u00B2\u207A-dependent priming).', () => { sPres2.set('fac', true); S.U = 0.08; S.tr = 150; S.tf = 1000; sU.set(0.08, true); sTr.set(150, true); sTf.set(1000, true); S.f = 20; sF.set(20, true); S.mode = 'stp'; sMode.set('stp', true); runStp('train'); }),
      G('11. Disease: reduced p versus reduced q', 'Quantal analysis tells <b>where</b> a synaptic problem lies. A presynaptic defect (Lambert\u2013Eaton: fewer open Cav2.1; botulinum toxin) lowers n or p: fewer quanta, normal mEPSC size, failures and facilitation. A postsynaptic defect (myasthenia gravis: fewer AChRs) lowers q: smaller mEPSC, normal content. Lower [Ca\u00B2\u207A] now to mimic a presynaptic block, then lower q to mimic a postsynaptic one.', () => { S.mode = 'quantal'; sMode.set('quantal', true); setP('calyx', 30, 0.8); S.rate = 30; sRate.set(30, true); })
    ]);
    rangeSetup(); stp = buildStp([100, 100 + S.isi]); S.last = null; playing = false; tPlay = 1e5; pTable();
    function drawSweeps(r) {
      panelFrame(g, r, 'Sites and evoked responses (last 12 sweeps, mean)'); const ns = Math.min(S.n, 36), top = r.y + 22, sw = Math.min(14, (r.w - 24) / ns);
      for (let i = 0; i < ns; i++) { const on = i < lastK * Math.min(1, ns / Math.max(1, S.n)) + 0 && !S.minis; const x = r.x + 12 + i * sw + sw / 2; g.fillStyle = on ? '#ffe066' : 'rgba(255,224,102,.18)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 1; g.beginPath(); g.arc(x, top + 6, Math.min(5.5, sw / 2 - 1), 0, TAU); g.fill(); g.stroke(); }
      draw.label(g, (S.n > 36 ? 'n = ' + S.n + ' sites (36 shown); ' : 'n = ' + S.n + ' sites; ') + 'last trial: k = ' + lastK + (S.minis ? ' (spontaneous mini)' : ''), r.x + 10, top + 22, { size: 10, align: 'left', col: '#c4e8f4' });
      const ar = { x: r.x, y: r.y + 52, w: r.w, h: r.h - 52 }, kk = Math.max(2, Math.round(xmax / S.q)), ax = axes(g, ar, { x0: 0, x1: 8, y0: -(xmax + S.q * 0.4), y1: S.q * 0.8, xl: 'time (ms)', yl: 'current (pA)' });
      sweeps.forEach((s, i) => { const al = 0.15 + 0.5 * (i + 1) / sweeps.length; g.strokeStyle = i === sweeps.length - 1 ? '#ffe066' : 'rgba(57,225,255,' + al * 0.7 + ')'; g.lineWidth = i === sweeps.length - 1 ? 1.8 : 1; g.beginPath(); for (let t = 0; t <= 8; t += 0.15) { const y = -s.a * wave(t - 1); const x = ax.X(t), yy = ax.Y(y); t ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); });
      if (S.N) { const m = S.sum / S.N; g.strokeStyle = '#ff9a6a'; g.lineWidth = 2; g.beginPath(); for (let t = 0; t <= 8; t += 0.15) { const x = ax.X(t), yy = ax.Y(-m * wave(t - 1)); t ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); draw.label(g, 'mean EPSC', ax.px + ax.pw - 4, ax.py + 8, { size: 10, align: 'right', col: '#ff9a6a' }); }
    }
    function drawHist(r) {
      panelFrame(g, r, (S.minis ? 'Miniature amplitude histogram' : 'Evoked amplitude histogram') + '  (N = ' + S.N + ')'); const ymax = Math.max(4, ...hist) * 1.2, ax = axes(g, r, { x0: -4 * S.sd, x1: xmax, y0: 0, y1: ymax, xl: 'amplitude (pA, inward current)', yl: 'count' });
      const bw = ax.pw / NB; g.fillStyle = 'rgba(255,224,102,.55)'; hist.forEach((c, i) => { if (c) { const y = ax.Y(c); g.fillRect(ax.px + i * bw + 0.5, y, Math.max(1, bw - 1), ax.py + ax.ph - y); } });
      if (S.N > 5) { // theory
        const pp = S.minis ? 0 : p(), tot = S.N; g.strokeStyle = '#ffffff'; g.lineWidth = 1.8; g.beginPath(); let first = true;
        for (let i = 0; i <= 160; i++) { const a = -4 * S.sd + (xmax + 4 * S.sd) * i / 160; let d = 0; if (S.minis) { const s = Math.sqrt(S.sd * S.sd + Math.pow(S.cv * S.q, 2)); d = Math.exp(-0.5 * Math.pow((a - S.q) / s, 2)) / (s * 2.5066); } else for (let k = 0; k <= Math.min(S.n, 40); k++) { const w = binomPmf(S.n, pp, k); if (w < 1e-5) continue; const s = Math.sqrt(S.sd * S.sd + k * Math.pow(S.cv * S.q, 2)); d += w * Math.exp(-0.5 * Math.pow((a - k * S.q) / s, 2)) / (s * 2.5066); }
          const y = ax.Y(d * tot * binW); first ? g.moveTo(ax.X(a), y) : g.lineTo(ax.X(a), y); first = false; } g.stroke();
        draw.label(g, 'binomial prediction', ax.px + ax.pw - 4, ax.py + 8, { size: 10, align: 'right', col: '#fff' });
      }
    }
    function drawVM(r) {
      panelFrame(g, r, 'Variance\u2013mean plot (points = data, line = theory)'); const nq = S.n * S.q, ax = axes(g, r, { x0: 0, x1: nq * 1.05, y0: 0, y1: Math.max(10, S.q * nq * 0.32), xl: 'mean amplitude (pA)', yl: 'variance (pA\u00B2)' });
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= 60; i++) { const I = nq * i / 60, v = I * S.q * (1 + S.cv * S.cv) - I * I / S.n + S.sd * S.sd; i ? g.lineTo(ax.X(I), ax.Y(v)) : g.moveTo(ax.X(I), ax.Y(v)); } g.stroke();
      for (const k in vm) { const e = vm[k]; if (e.n < 8) continue; const mu = e.s / e.n, v = e.s2 / e.n - mu * mu; if (ax.X(mu) < ax.px || ax.X(mu) > ax.px + ax.pw) continue; g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(ax.X(mu), clamp(ax.Y(v), ax.py, ax.py + ax.ph), 3.2, 0, TAU); g.fill(); }
    }
    function drawCoop(r) {
      panelFrame(g, r, 'Release probability vs [Ca\u00B2\u207A]\u2092 (log\u2013log) from the synaptotagmin model'); const T = pTable(), ax = axes(g, r, { x0: 0.2, x1: 5, y0: 0.0003, y1: 1.5, logx: true, logy: true, xl: '[Ca\u00B2\u207A] outside (mM)', yl: 'release probability p', xticks: [0.25, 0.5, 1, 2, 4], yticks: [0.001, 0.01, 0.1, 1] });
      const pts = []; for (let c = 0.25; c <= 4.01; c *= 1.12) pts.push([c, Math.max(0.00031, pOfCa(c))]);
      g.strokeStyle = '#7cffc9'; g.lineWidth = 2; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(ax.X(q[0]), ax.Y(q[1])) : g.moveTo(ax.X(q[0]), ax.Y(q[1]))); g.stroke();
      T.grid.forEach((c, i) => { g.fillStyle = '#7cffc9'; g.beginPath(); g.arc(ax.X(c), ax.Y(Math.max(0.00031, pOfCa(c))), 3, 0, TAU); g.fill(); });
      const p1 = pOfCa(0.5), p2 = pOfCa(1.5), slope = Math.log(p2 / p1) / Math.log(3), pm = pOfCa(1);
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(ax.X(0.4), ax.Y(pm * Math.pow(0.4, 4))); g.lineTo(ax.X(2.2), ax.Y(pm * Math.pow(2.2, 4))); g.stroke(); g.setLineDash([]);
      draw.label(g, 'dashed: slope 4', ax.px + 8, ax.py + 10, { size: 10, align: 'left', col: '#fff' }); draw.label(g, 'model slope 0.5\u20131.5 mM: ' + slope.toFixed(1), ax.px + 8, ax.py + 24, { size: 10, align: 'left', col: '#7cffc9' });
      const cp = [S.ca, Math.max(0.00031, p())]; g.strokeStyle = '#ffb04a'; g.lineWidth = 1.4; g.beginPath(); g.arc(ax.X(cp[0]), ax.Y(cp[1]), 6, 0, TAU); g.stroke(); draw.label(g, 'now: p = ' + p().toFixed(2), ax.X(cp[0]), ax.Y(cp[1]) - 14, { size: 10, col: '#ffb04a', bg: true });
    }
    function drawTrace(r) {
      const tmax = stp.times[stp.times.length - 1] + Math.max(250, S.last === 'train' ? 1000 / S.f : S.isi) * (S.last === 'pair' ? 2 : 1.6); panelFrame(g, r, 'Postsynaptic response (EPSC amplitude = u\u00B7x)'); const ax = axes(g, r, { x0: 0, x1: tmax, y0: -AMAX * 0.7, y1: AMAX * 0.12, xl: 'time (ms)', yl: 'EPSC (pA)' });
      g.strokeStyle = '#ffe066'; g.lineWidth = 1.8; g.beginPath(); let st = false; const TW = 8; for (let t = 0; t <= Math.min(tPlay, tmax); t += tmax / 500) { let y = 0; for (let i = 0; i < stp.times.length; i++) { const dt = (t - stp.times[i]) / 2.2; if (dt > 0 && dt < 14) y += stp.A[i] * (Math.exp(-dt / TD) - Math.exp(-dt / TR)) / pkNorm; } const x = ax.X(t), yy = ax.Y(-y); st ? g.lineTo(x, yy) : g.moveTo(x, yy); st = true; } g.stroke();
      stp.times.forEach((ts, i) => { if (ts <= tPlay) { g.strokeStyle = 'rgba(57,225,255,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ax.X(ts), ax.py); g.lineTo(ax.X(ts), ax.py + 8); g.stroke(); if (stp.times.length <= 3) draw.label(g, 'A' + (i + 1) + ' = ' + stp.A[i].toFixed(0) + ' pA', ax.X(ts) + 6, ax.py + 18 + i * 14, { size: 10.5, align: 'left', col: '#ffe066', bg: true }); } });
      if (stp.times.length > 3) { stp.A.forEach((a, i) => { if (stp.times[i] <= tPlay) { g.fillStyle = '#ffb04a'; g.beginPath(); g.arc(ax.X(stp.times[i]), ax.Y(-a), 2.6, 0, TAU); g.fill(); } }); draw.label(g, 'A' + stp.A.length + '/A1 = ' + (stp.A[stp.A.length - 1] / stp.A[0]).toFixed(2), ax.px + ax.pw - 4, ax.py + 10, { size: 10.5, align: 'right', col: '#ffb04a' }); }
      return tmax;
    }
    function drawState(r, tmax) {
      panelFrame(g, r, 'Release variables: residual Ca\u00B2\u207A (u) and vesicle availability (x)'); const ax = axes(g, r, { x0: 0, x1: tmax, y0: 0, y1: 1.05, xl: 'time (ms)', yl: 'fraction' });
      [['u', '#7cffc9', 'u: facilitation (residual Ca\u00B2\u207A)'], ['x', '#ff9a6a', 'x: available vesicles']].forEach((q, j) => { g.strokeStyle = q[1]; g.lineWidth = 2; g.beginPath(); let st = false; for (let t = 0; t <= Math.min(tPlay, tmax); t += tmax / 300) { const s = stpAt(t), v = s[q[0]], x = ax.X(t), y = ax.Y(v); st ? g.lineTo(x, y) : g.moveTo(x, y); st = true; } g.stroke(); draw.label(g, q[2], ax.px + 6, ax.py + 9 + j * 13, { size: 10, align: 'left', col: q[1] }); });
    }
    function drawPPR(r) {
      panelFrame(g, r, 'Paired-pulse ratio vs interval (this synapse)'); const ax = axes(g, r, { x0: 10, x1: 3000, y0: 0, y1: 3, logx: true, xl: 'interval (ms)', yl: 'PPR = A2/A1', xticks: [10, 30, 100, 300, 1000, 3000] });
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(ax.px, ax.Y(1)); g.lineTo(ax.px + ax.pw, ax.Y(1)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#39e1ff'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 60; i++) { const isi = 10 * Math.pow(300, i / 60), v = clamp(ppr(isi), 0, 3); i ? g.lineTo(ax.X(isi), ax.Y(v)) : g.moveTo(ax.X(isi), ax.Y(v)); } g.stroke();
      const pv = ppr(S.isi); g.fillStyle = '#ffb04a'; g.beginPath(); g.arc(ax.X(S.isi), ax.Y(clamp(pv, 0, 3)), 4, 0, TAU); g.fill(); draw.label(g, 'PPR(' + S.isi + ' ms) = ' + pv.toFixed(2), ax.X(S.isi), ax.Y(clamp(pv, 0, 3)) - 13, { size: 10, col: '#ffb04a', bg: true }); return pv;
    }
    return {
      frame(dt, t) {
        dt = Math.max(0, dt || 0); const W = ctx.W(), H = ctx.H(); sweepT += dt;
        if (S.mode === 'quantal' || S.mode === 'coop') { acc += dt * S.rate; let n = 0; while (acc >= 1 && n++ < 6) { acc -= 1; trial(); } if (acc > 6) acc = 0;
          if (S.sweep) { S.ca += caDir * dt * 0.45; if (S.ca > 3.4) caDir = -1; if (S.ca < 0.35) caDir = 1; S.ca = clamp(S.ca, 0.35, 3.4); sCa.set(Math.round(S.ca * 20) / 20, true); rangeSetup(); } }
        if (playing) { tPlay += dt * 450 * (S.last === 'pair' ? Math.min(2, 100 / Math.max(10, S.isi) + 0.5) : 1); const tmax = stp.times[stp.times.length - 1] + 1500; if (tPlay > tmax) { playing = false; tPlay = 1e5; } }
        let list = S.mode === 'quantal' ? ['sweeps', 'hist', 'vm'] : S.mode === 'stp' ? ['trace', 'state', 'ppr'] : ['coop', 'sweeps', 'hist'];
        if (W < 640) list = list.slice(0, 2); else if (H < 560) list = list.slice(0, 2); const R = layoutPanels(W, H, list.length); let tmax = 1;
        list.forEach((k, i) => { const r = R[i]; if (k === 'sweeps') drawSweeps(r); else if (k === 'hist') drawHist(r); else if (k === 'vm') drawVM(r); else if (k === 'coop') drawCoop(r); else if (k === 'trace') tmax = drawTrace(r); else if (k === 'state') { if (tmax === 1) tmax = stp.times[stp.times.length - 1] + Math.max(250, S.last === 'train' ? 1000 / S.f : S.isi) * (S.last === 'pair' ? 2 : 1.6); drawState(r, tmax); } else if (k === 'ppr') drawPPR(r); });
        const pp = S.minis ? 0 : p(); rP.set(pp.toFixed(3)); rM.set((S.n * pp).toFixed(2)); rF.set(S.N ? (100 * S.N0 / S.N).toFixed(1) + ' % (theory ' + (100 * Math.pow(1 - pp, S.n)).toFixed(1) + ' %)' : '\u2013');
        rMf.set(S.N0 > 0 ? Math.log(S.N / S.N0).toFixed(2) : '\u2013'); rA.set(S.N ? (S.sum / S.N).toFixed(1) + ' pA (theory ' + (S.minis ? S.q : S.n * pp * S.q).toFixed(1) + ')' : '\u2013'); rS.set(stp && stp.A.length > 1 ? (stp.A[1] / stp.A[0]).toFixed(2) : '\u2013');
      },
      resize() {}
    };
  }
});

function simNMJ(P) {
  // P: m (quanta), avail (0..1), ache (0..1), cur (uM curare), sux (0/1), mh (0/1), dan (0/1), gNa scale
  const dt = 0.005, T = 150, pre = P.sux ? 300 : 80, S = 10, M = Math.round(T / (dt * S)) + 1, trel = 5;
  const out = { n: M, dt: dt * S, V: new Float32Array(M), Ve: new Float32Array(M), A: new Float32Array(M), O: new Float32Array(M), c: new Float32Array(M), F: new Float32Array(M), d: new Float32Array(M), sr: new Float32Array(M), Tn: new Float32Array(M), jr: new Float32Array(M), js: new Float32Array(M) };
  const gL = 1.0, EL = -85, gNa = 100, ENa = 55, gK = 35, EK = -95, C = 1, Gmax = P.G || 4.2;
  const st = [{ V: -85, h: 1, n: 0.02 }, { V: -85, h: 1, n: 0.02 }]; // [0]=full, [1]=EPP-only (gNa=0)
  let hd = 1, A = 0, B = 0, O = 0, Dsn = 0, d = 0, c = 0.05, cSR = 1500, Tb = 0, Pb = 0, F = 0;
  const Tt = 120, kT = 0.03, kTo = 0.025, Pt = 1500, kP = 0.0006, kPo = 0.0004, vmax = P.mh ? 0.9 : 0.75, ryrOK = P.dan ? 0.15 : 1, sens = P.mh ? 0.045 : 0;
  const Kd = 35 * (1 + (P.cur || 0) / 0.4), kc = 4 * (0.12 + 0.88 * (P.ache == null ? 1 : P.ache)), ntot = Math.round((pre + T) / dt);
  let totSerca = 0;
  for (let i = 0; i < ntot; i++) {
    const t = i * dt - pre, ii = i - Math.round(pre / dt);
    const rel = t >= trel && t < trel + 0.4 ? (P.m || 0) * 2.5 / 0.4 * (P.noRel ? 0 : 1) : 0, As = P.sux ? 150 * (1 - Math.exp(-(t + pre) / 8)) : 0;
    A += dt * (rel - kc * A) * 1.0; if (A < 0) A = 0;
    const Aeff = A + As, Bin = Aeff * Aeff / (Aeff * Aeff + Kd * Kd); B += dt * 5 * (Bin - B); O += dt * (0.9 * B - O) / 0.4; Dsn += dt * (B * (1 - Dsn) / 400 - Dsn / 5000) * 0;
    const gep = Gmax * (P.avail == null ? 1 : P.avail) * (1 - Dsn) * O;
    for (let k = 0; k < 2; k++) {
      const s = st[k], V = s.V, minf = 1 / (1 + Math.exp(-(V + 42) / 6)), hinf = 1 / (1 + Math.exp((V + 62) / 6)), ninf = 1 / (1 + Math.exp(-(V + 35) / 9));
      const gn = k ? 0 : gNa * (P.gNaS == null ? 1 : P.gNaS);
      const I = gL * (V - EL) + gn * minf * minf * minf * s.h * (V - ENa) + gK * Math.pow(s.n, 4) * (V - EK) + gep * (V - 0);
      s.V += dt * (-I) / C; s.h += dt * (hinf - s.h) / 1.0; s.n += dt * (ninf - s.n) / 3;
    }
    const V = st[0].V, dinf = 1 / (1 + Math.exp(-(V + 20) / 7)); d += dt * (dinf - d) / 1.5; hd += dt * (1 / (1 + Math.exp((V + 48) / 5)) - hd) / (hd < 1 / (1 + Math.exp((V + 48) / 5)) ? 200 : 15);
    const dr = clampF(d * hd * ryrOK + sens * ryrOK, 0, 1), Jrel = 0.02 * dr * (cSR - c) * 1.0 + (P.mh ? 0.00012 * ryrOK * (cSR - c) : 0.00002 * (cSR - c));
    const Js = vmax * c * c / (c * c + 0.09) * 1.0, Jtn = kT * c * (Tt - Tb) - kTo * Tb, Jpv = kP * c * (Pt - Pb) * 0.2 - kPo * Pb * 0.2 * 4;
    c += dt * (Jrel - Js - Jtn - Jpv); if (c < 0.02) c = 0.02; Tb += dt * Jtn; Pb += dt * Jpv; cSR += dt * (-(Jrel - Js) * 0.12 + (1500 - cSR) * 0.0004);
    const fss = Math.pow(Tb / Tt, 2.5) / (Math.pow(Tb / Tt, 2.5) + Math.pow(0.35, 2.5)); F += dt * (fss - F) / (fss > F ? 12 : 30); totSerca += Js * dt;
    if (ii >= 0 && ii % S === 0) { const j = ii / S; if (j < M) { out.V[j] = st[0].V; out.Ve[j] = st[1].V; out.A[j] = A + As; out.O[j] = O; out.c[j] = c; out.F[j] = F; out.d[j] = d; out.sr[j] = cSR; out.Tn[j] = Tb; out.jr[j] = Jrel; out.js[j] = Js; } }
  }
  return out;
}
function clampF(v, a, b) { return v < a ? a : v > b ? b : v; }

CELL.register({
  id: 'nmj', group: 'Synaptic transmission', title: 'Neuromuscular junction and excitation\u2013contraction coupling', level: 'core',
  summary: 'From nerve spike to muscle force: ACh release, nicotinic receptors, acetylcholinesterase, the end-plate potential and its safety factor, muscle AP down T-tubules, DHPR\u2013RyR1 coupling, SR Ca\u00B2\u207A release, troponin/tropomyosin and the cross-bridge cycle, with myasthenia, Lambert\u2013Eaton, organophosphates, curare, succinylcholine and malignant hyperthermia.',
  refs: ['Kandel 6e ch.11, 36', 'Purves 6e ch.5, 15', 'Bear 4e ch.13', 'Engel et al. 2015 Lancet Neurol (CMS)', 'Franzini-Armstrong & Protasi 1997 Physiol Rev', 'Rayment et al. 1993 Science'],
  build(ctx) {
    const { g, ui, draw } = ctx, ST = mkStage(ctx, 720, 380), BM = 34;
    const S = { m: 120, avail: 100, ache: 100, cur: 0, sux: false, mh: false, dan: false, speed: 3, view: 'junction', preset: 'normal', win: 12, caMan: false, pca: 6, atp: true };
    let TR = null, tp = 0, playing = false, holdT = null, pushJ = 0, ach = [], chol = [], caP = [], thrV = -58, sf = 0, eppAmp = 0, rest = -85;
    const AZX = [170, 330, 490, 650], CRX = [[60, 110], [230, 270], [390, 430], [550, 590]], nT = [];
    const rects = {};
    const plots = {
      V: ctx.plot({ title: 'Muscle membrane potential (white dashed: EPP if Na\u207A channels blocked)', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 2 }, { key: 'Ve', label: 'EPP only', col: '#ffffff' }], yMin: -95, yMax: 65, yUnit: 'mV', win: 12, xUnit: 'ms', lines: [{ y: -58, label: 'AP threshold', col: '#ffb04a' }] }),
      A: ctx.plot({ title: 'ACh in the cleft and open nAChR fraction (\u00D7100 %)', series: [{ key: 'A', label: 'ACh \u00B5M', col: '#8affb0', w: 2 }, { key: 'O', label: 'open nAChR %', col: '#4ab0e0' }], yMin: 0, yMax: 350, yUnit: '\u00B5M / %', win: 12, xUnit: 'ms' }),
      c: ctx.plot({ title: 'Cytosolic free Ca\u00B2\u207A', series: [{ key: 'c', label: 'Ca\u00B2\u207A', col: '#7cffc9', w: 2 }], yMin: 0, yMax: 20, yUnit: '\u00B5M', win: 12, xUnit: 'ms' }),
      F: ctx.plot({ title: 'Force (fraction of maximum)', series: [{ key: 'F', label: 'force', col: '#ff9a6a', w: 2 }, { key: 'T', label: 'TnC Ca-bound', col: '#b48cff' }], yMin: 0, yMax: 1.05, yUnit: '', win: 12, xUnit: 'ms' })
    };
    function par() { return { m: S.m, avail: S.avail / 100, ache: S.ache / 100, cur: S.cur, sux: S.sux, mh: S.mh, dan: S.dan }; }
    function compute() {
      TR = simNMJ(par()); let mx = -999, mc = 0; for (let i = 0; i < TR.n - 1; i++) { mx = Math.max(mx, TR.Ve[i]); mc = Math.max(mc, TR.c[i]); } rest = TR.Ve[0]; eppAmp = mx - rest;
      sf = eppAmp / Math.max(5, thrV - rest); plots.c.set('yMax', Math.max(10, Math.ceil(mc / 5) * 5)); plotsClear(); pushJ = 0; const J = Math.floor(tp / TR.dt); catchUp(J);
    }
    function plotsClear() { for (const k in plots) plots[k].clear(); }
    function pushSample(j) { const t = j * TR.dt; plots.V.push(t, { V: TR.V[j], Ve: TR.Ve[j] }); plots.A.push(t, { A: TR.A[j], O: TR.O[j] * 100 }); plots.c.push(t, { c: TR.c[j] }); plots.F.push(t, { F: TR.F[j], T: TR.Tn[j] / 120 }); }
    function catchUp(J) { J = Math.min(TR.n - 2, J); for (let j = pushJ; j <= J; j++) pushSample(j); pushJ = Math.max(pushJ, J + 1); }
    function go(view, from, to, win, speed) { S.view = view; plots.V.set('win', win); plots.A.set('win', win); plots.c.set('win', win); plots.F.set('win', win); if (speed) { S.speed = speed; sSpd.set(speed, true); } plotsClear(); pushJ = 0; ach.length = 0; chol.length = 0; caP.length = 0; tp = from; catchUp(Math.floor(from / TR.dt)); holdT = to > from ? to : null; playing = to > from; }
    // threshold: first V where net current is inward (instantaneous Na activation, h = 1, n = rest)
    (function () { const gL = 1, EL = -85, gNa = 100, ENa = 55, gK = 35, EK = -95; for (let V = -85; V < 0; V += 0.5) { const m = 1 / (1 + Math.exp(-(V + 42) / 6)), n0 = 1 / (1 + Math.exp(-(-85 + 35) / 9)), I = gL * (V - EL) + gNa * m * m * m * (V - ENa) + gK * Math.pow(n0, 4) * (V - EK); if (I < 0) { thrV = V; break; } } })();
    // ---- controls
    const PRE = { normal: ['Normal', 120, 100, 100, 0, false, false, false], mg: ['Myasthenia gravis (anti-AChR)', 120, 30, 100, 0, false, false, false], lems: ['Lambert\u2013Eaton (anti-Cav2.1)', 20, 100, 100, 0, false, false, false], botu: ['Botulism (SNAP-25 cleaved)', 3, 100, 100, 0, false, false, false], op: ['Organophosphate / neostigmine (AChE inhibited)', 120, 100, 0, 0, false, false, false], cur: ['Tubocurarine (competitive block)', 120, 100, 100, 2, false, false, false], sux: ['Succinylcholine (depolarising block)', 120, 100, 100, 0, true, false, false], mh: ['Malignant hyperthermia (RyR1 + halothane)', 120, 100, 100, 0, false, true, false], dan: ['MH treated with dantrolene', 120, 100, 100, 0, false, true, true] };
    const sPre = ui.select('Condition', Object.keys(PRE).map(k => [k, PRE[k][0]]), 'normal', v => setPre(v));
    function setPre(v, silent) { const p = PRE[v]; S.preset = v; S.m = p[1]; S.avail = p[2]; S.ache = p[3]; S.cur = p[4]; S.sux = p[5]; S.mh = p[6]; S.dan = p[7]; sM.set(S.m, true); sAv.set(S.avail, true); sAc.set(S.ache, true); sCur.set(S.cur, true); tSux.set(S.sux, true); tMh.set(S.mh, true); tDan.set(S.dan, true); compute(); if (!silent) fire(); }
    const sM = ui.slider('Quanta released per AP', 0, 300, 1, S.m, v => { S.m = v; compute(); }, 'quanta');
    const sAv = ui.slider('Functional nAChR', 5, 100, 1, S.avail, v => { S.avail = v; compute(); }, '%');
    const sAc = ui.slider('Acetylcholinesterase activity', 0, 100, 1, S.ache, v => { S.ache = v; compute(); }, '%');
    const sCur = ui.slider('Tubocurarine', 0, 3, 0.05, S.cur, v => { S.cur = v; compute(); }, '\u00B5M');
    const tSux = ui.toggle('Succinylcholine on board', false, v => { S.sux = v; compute(); });
    const tMh = ui.toggle('RyR1 mutation + volatile anaesthetic', false, v => { S.mh = v; compute(); });
    const tDan = ui.toggle('Dantrolene', false, v => { S.dan = v; compute(); });
    ui.button('Fire motor neuron AP', () => fire());
    const sSpd = ui.slider('Slow motion', 0.2, 60, 0.2, S.speed, v => S.speed = v, 'ms/s');
    const sView = ui.select('Scene', [['junction', 'End-plate (synapse)'], ['ec', 'T-tubule / SR (E\u2013C coupling)'], ['xb', 'Sarcomere (cross-bridges)']], S.view, v => { S.view = v; if (v === 'junction') plots.V.set('win', 12); });
    const tAtp = ui.toggle('ATP available', true, v => { S.atp = v; });
    const sPca = ui.slider('Manual pCa (sarcomere)', 4.5, 8, 0.05, S.pca, v => { S.pca = v; S.caMan = true; }, '');
    const rE = ui.readout('EPP amplitude (Na\u207A blocked)'), rS = ui.readout('Safety factor'), rV = ui.readout('Muscle Vm'), rO = ui.readout('Open nAChR'), rC = ui.readout('Cytosolic Ca\u00B2\u207A'), rF = ui.readout('Force'), rQ = ui.readout('Result');
    function fire() { playing = true; holdT = null; tp = 0; S.caMan = false; plotsClear(); pushJ = 0; ach.length = 0; chol.length = 0; caP.length = 0; }
    ctx.text(`<p><b>The neuromuscular junction (NMJ)</b> is the best-studied chemical synapse. A motor axon branches into terminals whose active zones lie opposite the openings of <b>junctional folds</b> in the muscle membrane. About 100\u2013300 vesicles (quanta, ~5000 ACh each) fuse per AP. <b>nAChR</b> (muscle-type, \u03B1\u2081\u2082\u03B2\u03B4\u03B5 in adult, \u03B3 for \u03B5 in fetal; two ACh sites on the two \u03B1 subunits) are packed at ~10 000 \u00B5m\u207B\u00B2 on the fold crests (agrin\u2013LRP4\u2013MuSK\u2013rapsyn clustering), while <b>Nav1.4</b> sit in the fold depths. <b>AChE</b> (~10\u2074 ACh/s per enzyme) in the basal lamina hydrolyses ACh to acetate and choline (re-taken up by CHT, hemicholinium-sensitive) within ~1 ms.</p>
<p class="eq">EPP = I<sub>nAChR</sub>/(g<sub>rest</sub>+g<sub>ACh</sub>) \u00B7 (V \u2212 E<sub>rev</sub>); E<sub>rev</sub> \u2248 0 mV; safety factor = EPP amplitude / (V<sub>thr</sub> \u2212 V<sub>rest</sub>) \u2248 3\u20135 in vivo</p>
<p>The <b>end-plate potential</b> (~50 mV; mEPP 0.5 mV) exceeds threshold several-fold, so every nerve spike triggers a muscle AP (a 1:1 relay). The AP travels along the sarcolemma and into <b>T-tubules</b>, where <b>Cav1.1 (DHPR)</b> senses voltage and, in skeletal muscle, couples <i>mechanically</i> (no Ca\u00B2\u207A entry needed) to <b>RyR1</b> in the SR terminal cisternae, releasing Ca\u00B2\u207A (peak ~10\u201320 \u00B5M, a 100-fold rise). Ca\u00B2\u207A binds <b>troponin C</b>, moving troponin I and <b>tropomyosin</b> off the myosin-binding sites on actin. Myosin heads then cycle: ATP binding detaches the head, hydrolysis cocks it (ADP\u00B7P<sub>i</sub>), it binds actin, P<sub>i</sub> release produces the ~5 nm power stroke, ADP is released (rigor), and ATP rebinding repeats the cycle. <b>SERCA</b> (Ca\u00B2\u207A-ATPase) pumps Ca\u00B2\u207A back into the SR (with parvalbumin buffering), relaxing the fibre.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Myasthenia gravis</b>: anti-AChR (or MuSK/LRP4) antibodies remove receptors, the safety factor falls below 1 and weakness worsens with use (decrementing response); treated with pyridostigmine (AChE inhibitor), immunosuppression, thymectomy. <b>Lambert\u2013Eaton</b>: anti-Cav2.1 antibodies (small-cell lung cancer) cut quantal content; strength and the EPP <i>increase</i> with high-frequency stimulation; treat with 3,4-diaminopyridine. <b>Botulism</b>: flaccid paralysis. <b>Organophosphates and nerve agents</b> (sarin, parathion) inhibit AChE irreversibly: ACh accumulates, receptors desensitise, and depolarising block with fasciculations, then paralysis; treated with atropine (muscarinic signs) and pralidoxime. <b>Curare / rocuronium</b> compete with ACh (reversed by neostigmine); <b>succinylcholine</b> is a depolarising agonist, hydrolysed slowly by plasma cholinesterase (prolonged by BCHE variants): sustained depolarisation inactivates Nav1.4 and causes phase I block after brief fasciculations. <b>Malignant hyperthermia</b>: RyR1 (or CACNA1S) mutations plus volatile anaesthetics/succinylcholine cause uncontrolled Ca\u00B2\u207A release, rigidity, hyperthermia; dantrolene blocks RyR1. Other: congenital myasthenic syndromes (CHRNE, RAPSN, DOK7, COLQ), periodic paralysis (CACNA1S, SCN4A), central core disease (RYR1), muscular dystrophy.</div>`);
    // ---- steps
    const SP = (t, d, fn) => ({ t, d, enter() { if (!TR || S.preset !== 'normal' || S.cur || S.sux || S.mh) { sPre.set('normal', true); setPre('normal', true); } S.caMan = false; fn(); } });
    ctx.steps([
      SP('1. Nerve terminal and end-plate', 'Motor axon terminal over the muscle end-plate. Active zones (docked vesicles, Cav2.1) sit above the <b>openings of the junctional folds</b>; <b>nAChR</b> are densely packed on the crests; <b>Nav1.4</b> channels sit in the fold depths. Between the membranes lies the basal lamina (~50 nm cleft) containing <b>AChE</b> (green). The muscle fibre is at \u221285 mV (dominated by ClC-1 Cl\u207B and K\u207A conductance).', () => go('junction', 0, 4.2, 12, 3)),
      SP('2. ACh release', 'The AP arrives (t = 5 ms in the scheme) and opens Cav2.1; Ca\u00B2\u207A triggers fusion of many vesicles at once (here each drawn vesicle stands for ~30 quanta, the total is the quantal content <i>m</i>, about 120 in this preparation): ACh rises to a few hundred \u00B5M in the cleft within 0.2 ms. See the preceding modules for the SNARE and Ca\u00B2\u207A steps.', () => go('junction', 4.5, 5.5, 12, 1.2)),
      SP('3. nAChR opens', 'Two ACh molecules must bind (one on each \u03B1 subunit, K<sub>d</sub> ~30\u201350 \u00B5M, cooperative) to open the pentameric nAChR. The channel is non-selective: <b>Na\u207A in, K\u207A out</b> (E<sub>rev</sub> ~0 mV, ~30 pS, open time ~1 ms). Because the muscle sits at \u221285 mV, net Na\u207A influx depolarises it. About 10\u2075\u201310\u2076 channels open per junction; the readout shows the open fraction of receptors.', () => go('junction', 5.1, 6, 12, 1.2)),
      SP('4. The end-plate potential (EPP)', 'The summed receptor current produces the <b>EPP</b>: a ~50 mV depolarisation (dashed white: what the EPP would be if Nav channels were blocked, e.g. by \u03BC-conotoxin). It peaks at about \u221235 mV, far above the AP threshold (~\u221258 mV). <b>Safety factor</b> = EPP amplitude / (threshold \u2212 rest) (readout, ~2\u20135).', () => go('junction', 5, 9, 12, 2.5)),
      SP('5. Muscle action potential', 'When the EPP reaches threshold, Nav1.4 (fold depths) open regeneratively: the <b>muscle AP</b> (~+50 mV peak, 3\u20135 ms, conduction 3\u20135 m/s) spreads in both directions along the fibre and into the T-tubules. The Nav channels are triggered at the fold depths because that is where they are concentrated, giving a very low threshold.', () => go('junction', 5, 11, 12, 2.5)),
      SP('6. ACh clearance by AChE', 'ACh is cleared in ~1 ms by diffusion and by <b>AChE</b>: each enzyme turns over ~10\u2074 ACh/s (nearly diffusion-limited), producing acetate and choline (grey), which is taken back into the terminal by the high-affinity choline transporter (CHT) to make new ACh via ChAT. Reduce <i>Acetylcholinesterase activity</i> to see ACh persist and the EPP prolong, as with neostigmine or organophosphates.', () => go('junction', 5.3, 8, 12, 1.5)),
      SP('7. AP enters the T-tubule', 'The T-tubule is an invagination of the sarcolemma that carries the AP radially into the fibre, so that all sarcomeres are activated within a few ms. The tubule membrane carries Nav1.4 and <b>Cav1.1 (DHPR)</b> in groups of four (\u201Ctetrads\u201D) facing the SR terminal cisternae. The glow shows the AP front moving down the tubule.', () => go('ec', 4.8, 7.2, 12, 1.5)),
      SP('8. DHPR\u2013RyR1 coupling', 'Depolarisation moves the S4 voltage sensors of Cav1.1 (it is a Cav that mostly does not conduct in skeletal muscle). Through a direct <b>mechanical (conformational) link</b>, with STAC3 and junctophilin stabilising the triad, every other RyR1 tetramer is opened, even in Ca\u00B2\u207A-free medium; in cardiac muscle the link is instead Ca\u00B2\u207A-induced Ca\u00B2\u207A release.', () => go('ec', 5.5, 7.5, 12, 1)),
      SP('9. SR Ca\u00B2\u207A release', '<b>RyR1</b> (a ~2 MDa tetramer, \u201Cfoot\u201D protein) opens and Ca\u00B2\u207A (stored at ~1\u20135 mM in the SR, bound to calsequestrin) pours down its gradient: free cytosolic Ca\u00B2\u207A rises from ~50 nM to 10\u201320 \u00B5M within 2 ms (plot), then is buffered by troponin C, parvalbumin and ATP.', () => go('ec', 5.5, 12, 20, 2)),
      SP('10. Troponin and tropomyosin', 'Ca\u00B2\u207A binds the two regulatory sites of <b>troponin C</b> (cooperative, K<sub>d</sub> ~ 1\u20132 \u00B5M); troponin I releases actin and the <b>tropomyosin</b> strand rolls ~25\u00B0 into the groove, exposing the myosin-binding sites. The blue/purple curve is TnC occupancy. The force\u2013pCa curve (inset) is steep (Hill n ~ 3\u20135; pCa<sub>50</sub> ~ 6.0).', () => go('xb', 5.5, 22, 40, 8)),
      SP('11. Cross-bridge cycle', 'Each myosin head cycles: <b>ATP binds</b> and detaches from actin; <b>hydrolysis</b> (ADP\u00B7P<sub>i</sub>) cocks the lever arm; the head <b>attaches weakly</b>; <b>P<sub>i</sub> release</b> triggers the power stroke (~5 nm, ~3\u20134 pN), sliding actin; <b>ADP release</b> leaves the strong rigor state; ATP binds again. The sarcomere shortens as thin filaments slide past thick filaments (sliding-filament theory, Huxley 1954). The animation is slowed by ~100\u00D7. Remove ATP to see <b>rigor</b>.', () => go('xb', 12, 60, 70, 8)),
      SP('12. Relaxation: SERCA and parvalbumin', 'Relaxation needs Ca\u00B2\u207A removal: <b>SERCA1a</b> pumps 2 Ca\u00B2\u207A per ATP into the SR (the main ATP consumer; about 20 % of resting muscle heat), and parvalbumin buffers rapidly. Ca\u00B2\u207A falls (plot), troponin releases it, tropomyosin re-blocks actin and force falls over tens of ms. Note the total twitch lasts ~ 100 ms.', () => go('ec', 12, 120, 150, 20)),
      SP('13. Disease: myasthenia gravis', 'Antibodies destroy or block ~70 % of nAChR (the condition is set to 30 % functional receptors): the EPP shrinks below threshold, the safety factor falls under 1, there is no muscle AP and no contraction. Fatigue: with repeated stimulation the quantal content falls further (decrement). <b>Pyridostigmine</b> (AChE inhibitor) raises ACh dwell time and helps: try lowering AChE activity.', () => { sPre.set('mg', true); setPre('mg', true); go('junction', 4, 12, 12, 2.5); }),
      SP('14. Lambert\u2013Eaton, botulism, curare', 'Presynaptic failure (LEMS: ~15 % of quanta; botulism: 0\u20133 %) or competitive postsynaptic block (tubocurarine) all reduce the EPP; but quantal analysis separates them (previous module). Shown: Lambert\u2013Eaton. Choose other conditions with the selector. Rocuronium and vecuronium, used in anaesthesia, are curare-like; <b>sugammadex</b> reverses them by encapsulation.', () => { sPre.set('lems', true); setPre('lems', true); go('junction', 4, 12, 12, 2.5); }),
      SP('15. Organophosphates and succinylcholine', 'AChE inhibition leaves ACh in the cleft for much longer, prolonging the EPP (first excitation, fasciculations). With succinylcholine the muscle is held at about \u221235 mV: Nav1.4 are inactivated, so the EPP no longer triggers an AP (depolarising or phase I block) and the muscle is flaccid. Shown: succinylcholine; contrast with organophosphate poisoning.', () => { sPre.set('sux', true); setPre('sux', true); go('junction', 4, 14, 14, 2.5); }),
      SP('16. Malignant hyperthermia', 'Volatile anaesthetics (halothane, sevoflurane) or succinylcholine in a patient with an RyR1 gain-of-function mutation (or CACNA1S) open RyR1 at rest: Ca\u00B2\u207A leaks, SERCA works flat-out (ATP use, heat), sustained contraction produces rigidity, hypercarbia, acidosis and fever (~1\u00B0C per 5 min). <b>Dantrolene</b> binds RyR1 and stops it. Compare with and without dantrolene using the selector.', () => { sPre.set('mh', true); setPre('mh', true); go('ec', 0, 150, 150, 25); })
    ]);
    setPre('normal', true); S.view = 'junction'; tp = 3;
    // ---- scene pieces
    const ST1 = () => TR.n - 2;
    function junction(t, j) {
      const V = TR.V[j], O = TR.O[j], Aa = TR.A[j], act = V > -45, rel = tp > 5 && tp < 7.5, relT = clamp((tp - 5) / 1.5, 0, 1);
      g.fillStyle = 'rgba(255,176,74,.045)'; rr(g, 20, -40, 680, 164, 26); g.fill(); g.strokeStyle = 'rgba(111,183,208,.3)'; g.lineWidth = 1.5; g.stroke();
      [[90, 36], [250, 30], [410, 40], [570, 34], [690, 70], [40, 80]].forEach((p, i) => draw.vesicle(g, p[0], p[1], 18, '#8affb0', { dots: 7, t }));
      draw.membrane(g, 20, 124, 680, BM, { t, gaps: AZX.map(x => [x, 24]).concat(AZX.map(x => [x - 56, 21])) });
      AZX.forEach(x => { flipY(g, 141, () => draw.channel(g, x - 56, 141, 'cav', rel || (tp > 4.8 && tp < 6) ? 'open' : 'closed', t, { th: BM, scale: 0.8 })); });
      AZX.forEach((x, i) => { const sz = 17; if (!(tp > 5.1 + i * 0.03 && O >= 0)) { draw.vesicle(g, x, 124 - sz - 6, sz, '#8affb0', { dots: 9, t }); } else { const a = clamp((tp - 5.1) / 0.6, 0, 1); g.save(); g.translate(x, 124); g.scale(1 + 0.3 * a, 1 - 0.8 * a); g.strokeStyle = '#6fb7d0'; g.lineWidth = 3; g.fillStyle = 'rgba(138,255,176,' + 0.25 * (1 - a) + ')'; g.beginPath(); g.arc(0, -sz, sz, Math.PI / 2 + 0.5, Math.PI / 2 - 0.5 + TAU); g.fill(); g.stroke(); g.restore(); } });
      // basal lamina
      g.strokeStyle = 'rgba(200,220,230,.25)'; g.setLineDash([4, 4]); g.lineWidth = 1; g.strokeRect(24, 166, 672, 36); g.setLineDash([]);
      nT.forEach(a => { g.save(); g.translate(a[0], a[1]); g.strokeStyle = 'rgba(160,255,190,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 8); g.lineTo(0, -2); g.stroke(); [[-5, -6], [5, -6]].forEach(q => { g.fillStyle = TR && S.ache < 5 ? '#6a7a70' : '#6bd39a'; g.beginPath(); g.arc(q[0], q[1], 4.2, 0, TAU); g.fill(); }); g.restore(); });
      // post-synaptic: crests, folds, troughs
      const crests = [[20, 150], [210, 300], [370, 460], [530, 620], [690, 700]], tr0 = [[150, 210], [300, 370], [460, 530], [620, 690]];
      crests.forEach(c => draw.membrane(g, c[0], 208, c[1] - c[0], BM, { t }));
      tr0.forEach(c => draw.membrane(g, c[0] + 4, 274, c[1] - c[0] - 8, BM, { t }));
      g.strokeStyle = '#6fb7d0'; g.lineWidth = 5; g.lineCap = 'round'; [150, 210, 300, 370, 460, 530, 620, 690].forEach((x, i) => { g.beginPath(); g.moveTo(x - (i % 2 ? 0 : 0), 232); g.lineTo(x + (i % 2 ? -0 : 0) + (i % 2 ? -4 : 4) * 0, 282); g.stroke(); });
      if (V > -45) { g.save(); g.globalAlpha = clamp((V + 45) / 60, 0, 1) * 0.9; g.strokeStyle = '#39e1ff'; g.lineWidth = 3; [[20, 150], [210, 300], [370, 460], [530, 620]].forEach(c => { g.beginPath(); g.moveTo(c[0], 208); g.lineTo(c[1], 208); g.stroke(); }); tr0.forEach(c => { g.beginPath(); g.moveTo(c[0] + 4, 274); g.lineTo(c[1] - 4, 274); g.stroke(); }); g.restore(); }
      CRX.forEach((c, i) => c.forEach((x, k) => draw.channel(g, x, 225, 'nachr', O > 0.08 + 0.1 * ((i * 2 + k) % 4) ? 'open' : 'closed', t, { th: BM, scale: 0.78, ligand: Aa > 20 ? 1 : 0, bound: Aa > 20 ? 1 : 0 })));
      AZX.forEach(x => draw.channel(g, x, 291, 'nav', V > -45 && V < 30 ? 'open' : V >= 30 ? 'inactivated' : (TR.V[j] > -62 ? 'closed' : 'closed'), t, { th: BM, scale: 0.8 }));
      // ACh and choline particles
      const tgt = Math.min(46, Math.round(Aa / 7));
      while (ach.length < tgt) { const x = AZX[(Math.random() * 4) | 0]; ach.push({ x: x + rnd(-10, 10), y: 160, vx: rnd(-30, 30), vy: rnd(40, 120), a: 0 }); }
      while (ach.length > tgt) { const p = ach.splice((Math.random() * ach.length) | 0, 1)[0]; if (S.ache > 5 && p.y < 206 && chol.length < 40) chol.push({ x: p.x, y: p.y, life: 1.3 }); }
      const inFold = x => tr0.some(c => x > c[0] + 6 && x < c[1] - 6);
      ach.forEach(p => { p.a = Math.min(1, p.a + 0.1); p.vx += (Math.random() - 0.5) * 2600 * 0.016; p.vy += (Math.random() - 0.5) * 2600 * 0.016 + 4; p.vx *= 0.92; p.vy *= 0.92; p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.x = clamp(p.x, 30, 690); if (p.y < 162) { p.y = 162; p.vy = Math.abs(p.vy); } const lim = inFold(p.x) ? 268 : 204; if (p.y > lim) { p.y = lim; p.vy = -Math.abs(p.vy); } g.globalAlpha = p.a; draw.ion(g, p.x, p.y, 'ach', 3.6); }); g.globalAlpha = 1;
      for (let i = chol.length - 1; i >= 0; i--) { const p = chol[i]; p.life -= 0.016; p.y -= 30 * 0.016; if (p.life <= 0) { chol.splice(i, 1); continue; } g.globalAlpha = clamp(p.life, 0, 1); draw.ion(g, p.x, p.y, { col: '#9aa8b0', sym: 'Ch' }, 3.8); } g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,120,120,.04)'; g.fillRect(20, 308, 680, 60);
      for (let x = 60; x < 700; x += 110) { g.strokeStyle = 'rgba(255,150,150,.18)'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 322); g.lineTo(x + 70, 322); g.moveTo(x, 340); g.lineTo(x + 70, 340); g.stroke(); }
    }
    const lab = (txt, x, y, o) => ST.lab(g, txt, x, y, o);
    function junctionLabels() {
      if (ST.W > 480) lab('Motor nerve terminal', 110, 14, { align: 'left', col: '#ffb04a', mono: true, size: 10.5 }); lab('AChE (basal lamina)', 640, 163, { col: '#6bd39a', size: 10, bg: true }); lab('Cav2.1', AZX[0] - 56, 170, { col: '#7cffc9', size: 10, bold: true });
      lab('nAChR (crest)', 90, 253, { col: '#4ab0e0', size: 10, bold: true, bg: true }); lab('Nav1.4 (fold depth)', AZX[1], 318, { col: '#ff9a7a', size: 10, bold: true, bg: true }); lab('Active zone', AZX[0], 96, { col: '#8affb0', size: 10 });
      if (ST.W > 480) lab('Junctional fold', 255, 276, { col: '#9ab', size: 10 }); lab('Muscle fibre (sarcoplasm)', 40, 362, { align: 'left', col: '#ff9a9a', mono: true, size: 10.5 }); lab('muscle Vm ' + fmt(TR.V[Math.min(ST1(), Math.floor(tp / TR.dt))], 0) + ' mV', 690, 14, { align: 'right', col: '#39e1ff', mono: true, size: 11 });
    }
    function ec(t, j) {
      const V = TR.V[j], d = TR.d[j], c = TR.c[j], sr = TR.sr[j], front = clamp((tp - (tUp() - 0.3)) / 1.3, 0, 1), TX = 170, W2 = 30;
      // sarcolemma
      draw.membrane(g, 20, 30, 680, BM, { t, gaps: [[TX, W2 + 2]].concat([[70, 21], [300, 21], [480, 21]]) });
      [70, 300, 480].forEach(x => draw.channel(g, x, 47, 'nav', V > -45 && V < 30 ? 'open' : V >= 30 ? 'inactivated' : 'closed', t, { th: BM, scale: 0.8 }));
      g.fillStyle = 'rgba(90,216,255,.07)'; g.fillRect(TX - W2 + 3, 64, 2 * W2 - 6, 270);
      g.lineCap = 'round'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 5; g.beginPath(); g.moveTo(TX - W2, 64); g.lineTo(TX - W2, 330); g.moveTo(TX + W2, 64); g.lineTo(TX + W2, 330); g.stroke(); g.beginPath(); g.moveTo(TX - W2, 330); g.arc(TX, 330, W2, Math.PI, 0, true); g.stroke();
      if (front > 0) { g.save(); g.strokeStyle = 'rgba(57,225,255,' + clamp(0.9 * (V + 60) / 80, 0.1, 0.9) + ')'; g.lineWidth = 4; const yy = 64 + front * 266; g.beginPath(); g.moveTo(TX - W2, 64); g.lineTo(TX - W2, yy); g.moveTo(TX + W2, 64); g.lineTo(TX + W2, yy); g.stroke(); g.fillStyle = '#39e1ff'; g.beginPath(); g.arc(TX - W2, yy, 4, 0, TAU); g.arc(TX + W2, yy, 4, 0, TAU); g.fill(); g.restore(); }
      // SR cisternae
      const srA = clamp(sr / 1500, 0.3, 1);
      [[70, 125], [215, 270]].forEach((c0, side) => { g.fillStyle = 'rgba(124,255,201,.06)'; g.strokeStyle = 'rgba(124,255,201,.55)'; g.lineWidth = 2.2; rr(g, c0[0], 130, c0[1] - c0[0], 176, 12); g.fill(); g.stroke(); for (let i = 0; i < Math.round(16 * srA); i++) { const x = c0[0] + 8 + (i % 4) * 10 + Math.sin(i * 3 + t) * 1.5, y = 142 + Math.floor(i / 4) * 40 + (i % 3) * 8; draw.ion(g, x, y, 'ca', 3.4); } });
      // DHPR + RyR pairs
      const dr = clamp(d * (S.dan ? 0.15 : 1) + (S.mh ? 0.045 : 0), 0, 1);
      [172, 216, 260].forEach((y, i) => [-1, 1].forEach(sd => { const xw = TX + sd * W2;
        g.save(); g.translate(xw, y); g.rotate(sd < 0 ? Math.PI / 2 : -Math.PI / 2); draw.channel(g, 0, 0, 'cav', 'closed', t, { th: 14, scale: 0.55, s4: clamp(d * 1.1, 0, 1) }); g.restore();
        const rx = TX + sd * (W2 + 12), open = dr > 0.15 + 0.1 * i; g.fillStyle = open ? '#66e6b0' : '#c07a50'; g.strokeStyle = '#f5d0b0'; g.lineWidth = 1.2; rr(g, rx - 7, y - 12, 14, 24, 3); g.fill(); g.stroke();
        g.strokeStyle = open ? '#fff' : '#f5d0b0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(xw - sd * 8, y); g.lineTo(rx - sd * 6, y); g.stroke(); }));
      // Ca release and spread
      const tgt = Math.min(60, Math.round(c * 4));
      while (caP.length < tgt) { const sd = Math.random() < 0.5 ? -1 : 1, y = [172, 216, 260][(Math.random() * 3) | 0]; caP.push({ x: TX + sd * (W2 + 14), y, vx: sd * 30, vy: rnd(-30, 30), a: 0, tx: rnd(300, 690), ty: rnd(120, 320) }); }
      while (caP.length > tgt) caP.splice((Math.random() * caP.length) | 0, 1);
      caP.forEach(p => { p.a = Math.min(1, p.a + 0.1); p.vx += (p.tx - p.x) * 0.25 * 0.016 + (Math.random() - 0.5) * 1800 * 0.016; p.vy += (p.ty - p.y) * 0.25 * 0.016 + (Math.random() - 0.5) * 1800 * 0.016; p.vx *= 0.9; p.vy *= 0.9; p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.x = clamp(p.x, 12, 700); p.y = clamp(p.y, 90, 340); g.globalAlpha = p.a; draw.ion(g, p.x, p.y, 'ca', 3.8); }); g.globalAlpha = 1;
      // myofilaments and SERCA
      for (let r = 0; r < 5; r++) { const y = 120 + r * 48; g.strokeStyle = 'rgba(180,200,215,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(330, y); g.lineTo(700, y); g.stroke(); g.strokeStyle = 'rgba(255,150,150,.3)'; g.lineWidth = 7; g.beginPath(); g.moveTo(400, y + 24); g.lineTo(640, y + 24); g.stroke(); for (let x = 350; x < 700; x += 46) { const on = TR.Tn[j] / 120; g.fillStyle = on > 0.3 ? '#b48cff' : '#4a5a88'; g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.fill(); } }
      g.fillStyle = 'rgba(124,255,201,.06)'; g.strokeStyle = 'rgba(124,255,201,.55)'; g.lineWidth = 2; rr(g, 282, 110, 28, 230, 12); g.fill(); g.stroke();
      const js = TR.js[j]; for (let i = 0; i < 4; i++) { const y = 150 + i * 52, on = js > 0.1; g.fillStyle = '#e8c050'; g.strokeStyle = '#fff3b0'; g.lineWidth = 1; rr(g, 276, y - 12, 14, 24, 4); g.fill(); g.stroke(); if (on) { const u = (t * 1.5 + i * 0.25) % 1; draw.ion(g, 336 - u * 40, y, 'ca', 3.4); g.strokeStyle = '#7cffc9'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(318, y); g.lineTo(300, y); g.stroke(); } }
    }
    let tUpC = 0, tUpKey = ''; function tUp() { const k = JSON.stringify(par()); if (k !== tUpKey) { tUpKey = k; tUpC = 5; for (let i = 0; i < TR.n - 1; i++) if (TR.V[i] > -40) { tUpC = i * TR.dt; break; } } return tUpC; }
    function ecLabels() {
      lab('Sarcolemma', 330, 16, { align: 'left', col: '#7fb2c4', mono: true, size: 10.5 }); lab('T-tubule\n(lumen = extracellular)', 170, 345, { col: '#5ad8ff', size: 10 }); lab('Terminal cisterna (SR)\nCa\u00B2\u207A + calsequestrin', 97, 322, { col: '#7cffc9', size: 10 }); lab('Terminal cisterna', 243, 322, { col: '#7cffc9', size: 10 });
      lab('Cav1.1\n(DHPR)', 130, 118, { col: '#7cffc9', size: 10, bold: true, bg: true }); lab('RyR1', 224, 118, { col: '#f0b080', size: 10, bold: true, bg: true }); lab('SERCA', 296, 98, { col: '#ffe9a0', size: 10, bold: true, bg: true }); lab('thin filament (actin + troponin)', 520, 100, { col: '#b8c8d8', size: 10 }); lab('thick filament (myosin)', 520, 354, { col: '#ff9a9a', size: 10 });
      lab('Vm ' + fmt(TR.V[Math.min(ST1(), Math.floor(tp / TR.dt))], 0) + ' mV', 690, 12, { align: 'right', col: '#39e1ff', mono: true, size: 11 });
    }
    // ----- sarcomere
    const HN = 7, heads = [], sites = []; let shift = 0, bound = 0;
    for (let i = 0; i < HN; i++) heads.push({ st: 'atp', site: -1, ph: Math.random() });
    for (let j = 0; j < 14; j++) sites.push({ j, used: false });
    const hillOn = c => { const x = Math.pow(Math.max(c, 0.001), 3.5), K = Math.pow(1.0, 3.5); return x / (x + K); };
    let fOn = 0, tropPos = 0, nCaB = 0, xbAcc = 0;
    function xbStep(dt, c) {
      const tgt = hillOn(c); fOn += (tgt - fOn) * Math.min(1, dt * 12); tropPos += (fOn - tropPos) * Math.min(1, dt * 8);
      const sp = 0.18, d = dt * sp; let nb = 0;
      heads.forEach((h, i) => { const hx = 60 + i * 43, r = Math.random();
        if (h.st === 'atp') { if (r < 50 * d) h.st = 'cock'; }
        else if (h.st === 'cock') { if (r < 40 * d * fOn) { let best = -1, bd = 16; sites.forEach(s => { const sx = siteX(s.j); const dd = Math.abs(sx - hx); if (!s.used && dd < bd) { bd = dd; best = s.j; } }); if (best >= 0) { h.st = 'weak'; h.site = best; sites[best].used = true; } } }
        else if (h.st === 'weak') { if (r < 60 * d) h.st = 'pow'; else if (r < 20 * d + 60 * d && fOn < 0.2) release(h); }
        else if (h.st === 'pow') { if (r < 40 * d) h.st = 'rig'; if (Math.abs(siteX(h.site) - hx) > 20) release(h); }
        else if (h.st === 'rig') { if (S.atp && r < 100 * d) release(h); }
        if (h.st === 'pow') shift -= 2.2 * d * 60 / HN * 1.0; if (h.st === 'pow' || h.st === 'rig') nb++;
        if (h.st === 'pow' || h.st === 'rig' || h.st === 'weak') { /* attached */ } });
      shift = ((shift % 38) + 38) % 38; bound = nb; if (!S.atp) { heads.forEach(h => { if (h.st === 'atp' || h.st === 'cock') h.st = h.st; }); }
    }
    function release(h) { if (h.site >= 0) sites[h.site].used = false; h.site = -1; h.st = 'atp'; }
    function siteX(j) { return 30 + j * 38 + shift - 38; }
    function sarco(t, j) {
      const c = S.caMan ? Math.pow(10, 6 - S.pca) : TR.c[j]; xbStep(Math.min(0.05, ctx.dt || 0.016), c); nCaB = clamp(Math.round(fOn * 2 * 10) / 10, 0, 2);
      const yA = 150 + tropPos * 0, yM = 262;
      g.fillStyle = 'rgba(255,255,255,.02)'; g.fillRect(20, 90, 520, 260);
      // thin filament
      for (let k = 0; k < 14; k++) { const x = siteX(k); if (x < 12 || x > 548) continue; const op = fOn; g.fillStyle = sites[k].used ? '#ffb04a' : '#9ab4c8'; g.beginPath(); g.arc(x, yA + (k % 2 ? 4 : -4), 8, 0, TAU); g.fill(); g.strokeStyle = '#1a3040'; g.lineWidth = 1; g.stroke(); }
      // tropomyosin strand
      g.strokeStyle = '#ff7ab0'; g.lineWidth = 3; g.beginPath(); for (let x = 20; x <= 540; x += 8) { const y = yA + 11 - tropPos * 16 + Math.sin(x * 0.05) * 1.5; x === 20 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
      // troponin complexes every 2 sites
      for (let k = 0; k < 14; k += 2) { const x = siteX(k) + 19; if (x < 20 || x > 540) continue; g.fillStyle = '#4a7ac0'; g.beginPath(); g.arc(x, yA - 15 + tropPos * 3, 7, 0, TAU); g.fill(); g.strokeStyle = '#a8c8ff'; g.lineWidth = 1; g.stroke(); for (let q = 0; q < 2; q++) if (q < fOn * 2 + 0.2) draw.ion(g, x - 4 + q * 8, yA - 30 + tropPos * 3, 'ca', 3.2); g.fillStyle = tropPos > 0.5 ? '#ff6b6b' : '#c05050'; g.beginPath(); g.arc(x + 8, yA - 8 + tropPos * 3, 3, 0, TAU); g.fill(); }
      // thick filament
      g.fillStyle = 'rgba(255,150,150,.35)'; rr(g, 20, yM + 40, 520, 18, 9); g.fill(); g.strokeStyle = 'rgba(255,150,150,.7)'; g.lineWidth = 1.2; g.stroke();
      heads.forEach((h, i) => { const hx = 60 + i * 43, by = yM + 40; let tx = hx, ty = yM - 4, ang = 0, col = '#ff9a9a';
        if (h.st === 'atp') { tx = hx - 4; ty = yM + 6 + Math.sin(t * 3 + i) * 1.5; col = '#ff9a9a'; } else if (h.st === 'cock') { tx = hx + 7; ty = yM - 14 + Math.sin(t * 4 + i) * 1.5; col = '#ffd070'; } else { const sx = siteX(h.site); tx = sx; ty = yA + 16; col = h.st === 'weak' ? '#ffe090' : h.st === 'pow' ? '#ffb04a' : '#ff6b6b'; }
        g.strokeStyle = col; g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, by); g.quadraticCurveTo((hx + tx) / 2, (by + ty) / 2 + 10, tx, ty + 10); g.stroke(); g.fillStyle = col; g.beginPath(); g.ellipse(tx, ty + 5, 8, 6, 0, 0, TAU); g.fill(); g.strokeStyle = '#2a1018'; g.lineWidth = 1; g.stroke();
        const nm = { atp: 'ATP', cock: 'ADP\u00B7Pi', weak: 'ADP\u00B7Pi', pow: 'ADP', rig: S.atp ? 'rigor' : 'RIGOR' }[h.st]; if (ST.s > 0.6 || i % 2 === 0) { g.fillStyle = '#d8f6ff'; g.font = '9px Inter,sans-serif'; g.textAlign = 'center'; g.fillText(nm, hx, by + 33); } });
      // force-pCa inset
      const ix = 556, iy = 20, iw = 150, ih = 112; pill(g, ix, iy, iw, ih, 'rgba(3,14,22,.92)', 'rgba(57,225,255,.4)');
      g.strokeStyle = '#39e1ff'; g.lineWidth = 1.8; g.beginPath(); for (let k = 0; k <= 40; k++) { const pca = 8 - k * 3.5 / 40, cc = Math.pow(10, 6 - pca), f = hillOn(cc) , x = ix + 12 + (8 - pca) / 3.5 * (iw - 24), y = iy + ih - 22 - f * (ih - 40); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      const pcaNow = 6 - Math.log10(Math.max(c, 0.01)); const mx = ix + 12 + clamp((8 - pcaNow) / 3.5, 0, 1) * (iw - 24), my = iy + ih - 22 - fOn * (ih - 40); g.fillStyle = '#ffb04a'; g.beginPath(); g.arc(mx, my, 4.5, 0, TAU); g.fill();
      return { c, ix, iy, iw, ih, pcaNow };
    }
    function xbLabels(I) {
      lab('Thin filament: actin + tropomyosin (pink) + troponin (blue)', 30, 82, { align: 'left', col: '#b8d0ff', size: 10 }); lab('Thick filament: myosin heads', 30, 356, { align: 'left', col: '#ffb0b0', size: 10 }); lab('Force\u2013pCa', I.ix + 75, I.iy + 9, { col: '#39e1ff', size: 10, bold: true }); lab('pCa 8 \u2192 4.5', I.ix + 75, I.iy + 102, { col: '#9ab', size: 9.5 });
      lab('free Ca\u00B2\u207A ' + I.c.toFixed(2) + ' \u00B5M (pCa ' + I.pcaNow.toFixed(1) + ')\nattached heads ' + bound + '/' + HN + ' \u00B7 sites on ' + Math.round(fOn * 100) + ' %' + (S.atp ? '' : '  \u00B7 NO ATP: rigor'), 560, 160, { align: 'left', col: '#d8f6ff', size: 10.5, bg: true });
    }
    return {
      frame(dt, t) {
        dt = Math.max(0, dt || 0); ctx.dt = dt; ST.upd(); const W = ST.W;
        if (playing) { tp += dt * S.speed; const end = holdT != null ? holdT : TR.dt * (TR.n - 2); if (tp >= end) { tp = end; playing = false; } }
        const J = Math.min(TR.n - 2, Math.floor(tp / TR.dt)); for (let k = pushJ, n = 0; k <= J && n < 120; k++, n++) { pushSample(k); pushJ = k + 1; }
        if (!nT.length) for (let i = 0; i < 12; i++) nT.push([60 + i * 56 + (i % 2) * 10, 178 + (i % 3) * 8]);
        ST.on(g); const view = S.view;
        if (view === 'junction') junction(t, J); else if (view === 'ec') ec(t, J); let I = null; if (view === 'xb') I = sarco(t, J);
        ST.off(g);
        if (view === 'junction') junctionLabels(); else if (view === 'ec') ecLabels(); else xbLabels(I);
        draw.label(g, 't = ' + tp.toFixed(1) + ' ms', 8, 12, { size: 11, align: 'left', col: '#7fb2c4', mono: true });
        const order = view === 'junction' ? ['V', 'A', 'c', 'F'] : view === 'ec' ? ['V', 'c', 'F', 'A'] : ['c', 'F', 'V', 'A']; const R = ST.grid(4); order.slice(0, R.length).forEach((k, i) => plots[k].draw(g, R[i].x, R[i].y, R[i].w, R[i].h));
        rE.set(eppAmp.toFixed(0) + ' mV (peak ' + fmt(rest + eppAmp, 0) + ' mV)'); rS.set(sf.toFixed(1) + (sf < 1 ? '  (below 1: fails)' : '  (threshold at ' + fmt(thrV, 0) + ' mV)')); rV.set(fmt(TR.V[J], 0) + ' mV'); rO.set((TR.O[J] * 100).toFixed(0) + ' % of functional receptors'); rC.set(TR.c[J].toFixed(2) + ' \u00B5M'); rF.set((TR.F[J] * 100).toFixed(0) + ' % of max');
        let mxV = -999; for (let i = 0; i < TR.n - 1; i++) mxV = Math.max(mxV, TR.V[i]); rQ.set(S.sux ? 'Depolarised, Nav1.4 inactivated: flaccid (phase I block)' : S.mh ? (S.dan ? 'Dantrolene: RyR1 blocked, Ca\u00B2\u207A leak contained' : 'Ca\u00B2\u207A leak and contracture: rigidity, heat') : mxV > 0 ? 'Muscle AP fires: twitch (peak force ' + (Math.max.apply(null, Array.prototype.slice.call(TR.F, 0, TR.n - 1)) * 100).toFixed(0) + ' %)' : 'EPP below threshold: transmission fails');
      },
      resize() { ST.upd(); }
    };
  }
});
})();
