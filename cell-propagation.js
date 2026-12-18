/* cell-propagation.js: Cell lab modules 'cable', 'conduct', 'dendrite'. Shared compartmental engine (implicit tree solver). Units: mV, ms, pF, nS, pA, um. */
const CP = (function () {
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const NT = 2001, V0 = -100;
  /* gating tables (Hodgkin-Huxley squid kinetics, V absolute, rest -65), rates scaled by phi; exponential-Euler factors for step dt */
  function tables(phi, dt) {
    const T = { phi, dt, mi: new Float32Array(NT), mf: new Float32Array(NT), hi: new Float32Array(NT), hf: new Float32Array(NT), ni: new Float32Array(NT), nf: new Float32Array(NT) };
    for (let i = 0; i < NT; i++) {
      const V = V0 + i / 10, vm = V + 40, vn = V + 55;
      const am = Math.abs(vm) < 1e-6 ? 1 : 0.1 * vm / (1 - Math.exp(-vm / 10)), bm = 4 * Math.exp(-(V + 65) / 18);
      const ah = 0.07 * Math.exp(-(V + 65) / 20), bh = 1 / (1 + Math.exp(-(V + 35) / 10));
      const an = Math.abs(vn) < 1e-6 ? 0.1 : 0.01 * vn / (1 - Math.exp(-vn / 10)), bn = 0.125 * Math.exp(-(V + 65) / 80);
      T.mi[i] = am / (am + bm); T.mf[i] = 1 - Math.exp(-dt * phi * (am + bm));
      T.hi[i] = ah / (ah + bh); T.hf[i] = 1 - Math.exp(-dt * phi * (ah + bh));
      T.ni[i] = an / (an + bn); T.nf[i] = 1 - Math.exp(-dt * phi * (an + bn));
    }
    return T;
  }
  const ENA = 50, EK = -77, EH = -30, ECA = 120;
  function Net(n) {
    this.n = n; const F = () => new Float64Array(n);
    this.par = new Int32Array(n).fill(-1); this.C = F(); this.gp = F(); this.gl = F(); this.el = F(); this.gna = F(); this.gk = F(); this.gh = F(); this.gca = F();
    this.V = F().fill(-65); this.m = F(); this.h = F(); this.nn = F(); this.q = F(); this.cm = F(); this.cd = F(); this.inj = F(); this.gs = F(); this.gse = F();
    this.nh = new Uint8Array(n).fill(1); this.a = F(); this.r = F(); this.fq = 0; this.fc = 0; this.fd = 0; this.dtq = -1; this.tq = 50; this.tcd = 60;
  }
  Net.prototype.initGates = function (T) { for (let i = 0; i < this.n; i++) { const ix = clamp(Math.round((this.V[i] - V0) * 10), 0, NT - 1); this.m[i] = T.mi[ix]; this.h[i] = T.hi[ix]; this.nn[i] = T.ni[ix]; this.q[i] = 1 / (1 + Math.exp((this.V[i] + 82) / 8)); this.cm[i] = 1 / (1 + Math.exp(-(this.V[i] + 38) / 5)); this.cd[i] = 1 / (1 + Math.exp((this.V[i] + 55) / 6)); } };
  Net.prototype.step = function (dt, T) {
    const n = this.n, V = this.V, m = this.m, h = this.h, nn = this.nn, q = this.q, cm = this.cm, cd = this.cd, a = this.a, r = this.r, par = this.par, gp = this.gp;
    if (this.dtq !== dt) { this.dtq = dt; this.fq = 1 - Math.exp(-dt / this.tq); this.fc = 1 - Math.exp(-dt / 4); this.fd = 1 - Math.exp(-dt / this.tcd); }
    const idt = 1 / dt;
    for (let i = 0; i < n; i++) {
      const v = V[i], ix = clamp(((v - V0) * 10 + 0.5) | 0, 0, NT - 1);
      let g = this.gl[i] + this.gs[i], e = this.gl[i] * this.el[i] + this.gse[i] + this.inj[i];
      if (this.gna[i] > 0) { m[i] += (T.mi[ix] - m[i]) * T.mf[ix]; h[i] += (T.hi[ix] - h[i]) * T.hf[ix]; const hh = this.nh[i] === 2 ? h[i] * h[i] : h[i], gg = this.gna[i] * m[i] * m[i] * m[i] * hh; g += gg; e += gg * ENA; }
      if (this.gk[i] > 0) { nn[i] += (T.ni[ix] - nn[i]) * T.nf[ix]; const n2 = nn[i] * nn[i], gg = this.gk[i] * n2 * n2; g += gg; e += gg * EK; }
      if (this.gh[i] > 0) { q[i] += (1 / (1 + Math.exp((v + 82) / 8)) - q[i]) * this.fq; const gg = this.gh[i] * q[i]; g += gg; e += gg * EH; }
      if (this.gca[i] > 0) { cm[i] += (1 / (1 + Math.exp(-(v + 38) / 5)) - cm[i]) * this.fc; cd[i] += (1 / (1 + Math.exp((v + 55) / 6)) - cd[i]) * this.fd; const gg = this.gca[i] * cm[i] * cm[i] * cd[i]; g += gg; e += gg * ECA; }
      a[i] = this.C[i] * idt + g; r[i] = this.C[i] * idt * v + e;
    }
    for (let i = 1; i < n; i++) { const G = gp[i]; a[i] += G; a[par[i]] += G; }
    for (let i = n - 1; i >= 1; i--) { const G = gp[i], f = G / a[i], p = par[i]; a[p] -= f * G; r[p] += f * r[i]; }
    V[0] = r[0] / a[0];
    for (let i = 1; i < n; i++) V[i] = (r[i] + gp[i] * V[par[i]]) / a[i];
  };
  const Ri = 100; // ohm cm
  const area = (d, L) => Math.PI * d * L;             // um^2
  const Gax = (d1, L1, d2, L2) => { const R = 4 * Ri * 1e4 / Math.PI / 1e6 * (L1 / 2 / (d1 * d1) + L2 / 2 / (d2 * d2)); return 1000 / R; }; // nS, R in Mohm
  function setComp(net, i, par, d, L, o) {
    const A = area(d, L), s = 0.01 * A; o = o || {};
    net.par[i] = par; net.C[i] = s * (o.cm == null ? 1 : o.cm); net.gl[i] = s * (o.gl == null ? 0.3 : o.gl); net.el[i] = o.el == null ? -54.4 : o.el;
    net.gna[i] = s * (o.na || 0); net.gk[i] = s * (o.k || 0); net.gh[i] = s * (o.h || 0); net.gca[i] = s * (o.ca || 0); net.A = net.A || []; net.A[i] = A; net.d = net.d || []; net.d[i] = d; net.L = net.L || []; net.L[i] = L;
    if (par >= 0) net.gp[i] = Gax(d, L, net.d[par], net.L[par]);
  }
  /* uniform unmyelinated HH axon */
  function unmyel(d, nc, dx) {
    const net = new Net(nc); net.x = new Float64Array(nc);
    for (let i = 0; i < nc; i++) { setComp(net, i, i - 1, d, dx, { na: 120, k: 36 }); net.x[i] = (i + 0.5) * dx; }
    net.kind = 'u'; net.len = nc * dx; return net;
  }
  /* myelinated axon: node (1.5 um, HH) + 4 passive internodal sub-segments. opt {D, w:integrity per internode fn, naFrac, kvFrac, nNodes} */
  function myel(d, nInt, o) {
    o = o || {}; const D = d / 0.7, Lint = o.Lint || 100 * D, nodeL = 1.5, SUB = 4, Lsub = Lint / SUB, nc = 1 + nInt * (SUB + 1);
    const net = new Net(nc); net.x = new Float64Array(nc); net.node = []; net.intern = new Int32Array(nc).fill(-1); let k = 0, x = 0;
    const nodeO = { na: o.nodeNa || 120, k: o.nodeK == null ? 8 : o.nodeK, gl: o.nodeGl == null ? 0.3 : o.nodeGl };
    setComp(net, 0, -1, d, nodeL, nodeO); net.nh[0] = 2; net.x[0] = x + nodeL / 2; x += nodeL; net.node.push(0); k = 1;
    for (let j = 0; j < nInt; j++) {
      const w = o.w ? o.w(j) : 1, f = 1 / (1 + 40 * D * w), ex = 1 - w;
      for (let s = 0; s < SUB; s++) { setComp(net, k, k - 1, d, Lsub, { cm: f, gl: 0.3 * f, na: ex * (o.naFrac == null ? 0.25 : o.naFrac) * 120, k: ex * (o.kvFrac == null ? 0.5 : o.kvFrac) * 20 * (o.fap ? 0.15 : 1) }); net.intern[k] = j; net.x[k] = x + Lsub / 2; x += Lsub; k++; }
      setComp(net, k, k - 1, d, nodeL, nodeO); net.nh[k] = 2; net.x[k] = x + nodeL / 2; x += nodeL; net.node.push(k); k++;
    }
    net.kind = 'm'; net.len = x; net.D = D; net.Lint = Lint; return net;
  }
  /* choose each compartment's leak reversal so that it rests at Vrest with all its channels */
  function calibrate(net, T, Vr) {
    Vr = Vr == null ? -65 : Vr; const ix = clamp(Math.round((Vr - V0) * 10), 0, NT - 1);
    for (let i = 0; i < net.n; i++) {
      const m = T.mi[ix], h = T.hi[ix], n = T.ni[ix], q = 1 / (1 + Math.exp((Vr + 82) / 8)), cm = 1 / (1 + Math.exp(-(Vr + 38) / 5)), cd = 1 / (1 + Math.exp((Vr + 55) / 6));
      const I = net.gna[i] * m * m * m * (net.nh[i] === 2 ? h * h : h) * (Vr - ENA) + net.gk[i] * Math.pow(n, 4) * (Vr - EK) + net.gh[i] * q * (Vr - EH) + net.gca[i] * cm * cm * cd * (Vr - ECA);
      net.el[i] = Vr + I / net.gl[i];
    }
  }

  /* ---- pyramidal-like neuron (soma 0, AIS, axon, apical trunk + oblique + 2 tuft branches, 3 basal dendrites) ---- */
  function neuron(o) {
    o = o || {}; const aisNa = o.aisNa == null ? 1 : o.aisNa, dendNa = o.dendNa == null ? 1 : o.dendNa, hf = o.hf == null ? 1 : o.hf, caF = o.caF == null ? 1 : o.caF, kdF = o.kdF == null ? 1 : o.kdF, Rm = o.Rm || 12000;
    const cs = [], br = [];
    const add = (par, d, L, kind, bi) => { const i = cs.length; cs.push({ par, d, L, kind, bi, dist: par < 0 ? 0 : cs[par].dist + (cs[par].L + L) / 2 }); br[bi].idx.push(i); return i; };
    const nb = (name, kind) => { br.push({ name, kind, idx: [] }); return br.length - 1; };
    let b = nb('Soma', 'soma'); add(-1, 20, 20, 'soma', b);
    b = nb('AIS', 'ais'); let p = 0; for (let k = 0; k < 6; k++) p = add(p, 1.2, 8, 'ais', b);
    b = nb('Axon', 'axon'); for (let k = 0; k < 8; k++) p = add(p, 1.0, 40, 'axon', b);
    b = nb('Apical trunk', 'apical'); p = 0; const trunk = []; for (let k = 0; k < 12; k++) { p = add(p, 3 - k * 0.09, 50, 'apical', b); trunk.push(p); }
    b = nb('Oblique branch', 'oblique'); let q = trunk[4]; for (let k = 0; k < 5; k++) q = add(q, 0.9, 40, 'oblique', b);
    b = nb('Tuft branch A', 'tuft'); q = trunk[11]; for (let k = 0; k < 6; k++) q = add(q, 1.0 - k * 0.03, 40, 'tuft', b);
    b = nb('Tuft branch B', 'tuft'); q = trunk[11]; for (let k = 0; k < 6; k++) q = add(q, 1.0 - k * 0.03, 40, 'tuft', b);
    for (let j = 0; j < 3; j++) { b = nb('Basal dendrite ' + (j + 1), 'basal'); q = 0; for (let k = 0; k < 5; k++) q = add(q, 1.3 - k * 0.1, 40, 'basal', b); }
    const net = new Net(cs.length); net.cs = cs; net.br = br; net.dist = new Float64Array(cs.length); net.A = []; net.d = []; net.L = [];
    const gl = 1000 / Rm;
    cs.forEach((c, i) => {
      const dend = c.kind === 'apical' || c.kind === 'oblique' || c.kind === 'tuft' || c.kind === 'basal', sp = dend ? 1.7 : 1, dd = c.dist; net.dist[i] = dd;
      const op = { cm: sp, gl: gl * sp, na: 0, k: 0, h: 0, ca: 0 };
      if (c.kind === 'soma') { op.na = 400; op.k = 250; op.h = 0.12 * hf; }
      else if (c.kind === 'ais') { op.na = 3200 * aisNa; op.k = 300; }
      else if (c.kind === 'axon') { op.na = 400; op.k = 80; op.gl = 0.5; }
      else { op.na = 35 * dendNa; op.k = 4 * kdF; op.h = hf * (0.08 + 0.1 * (Math.exp(dd / 200) - 1)) * sp / 1.7; if (c.kind === 'tuft' || (c.kind === 'apical' && dd > 420)) op.ca = 0.9 * caF; if (c.kind === 'basal') op.h = hf * 0.08; }
      setComp(net, i, c.par, c.d, c.L, op);
    });
    net.kind = 'n'; return net;
  }
  /* synapse conductances: AMPA, NMDA (Jahr-Stevens Mg block), GABA-A. syn {c, type:'E'|'I', t0, w}. E: gA 0.5 nS, gN 0.6 nS */
  const dexp = (t, tr, td) => { if (t < 0) return 0; const tp = tr * td / (td - tr) * Math.log(td / tr), nrm = 1 / (Math.exp(-tp / td) - Math.exp(-tp / tr)); return nrm * (Math.exp(-t / td) - Math.exp(-t / tr)); };
  function applySyn(net, syns, t, o) {
    net.gs.fill(0); net.gse.fill(0); const mg = o.mg == null ? 1 : o.mg, ecl = o.ecl == null ? -70 : o.ecl, gA = o.gA || 0.5, gN = o.nmda === false ? 0 : (o.gN || 1.4), gG = o.gG || 3.0;
    for (let k = 0; k < syns.length; k++) {
      const s = syns[k], tt = t - s.t0; if (tt < 0 || tt > 400) continue; const i = s.c, v = net.V[i];
      if (s.type === 'E') {
        const a = gA * dexp(tt, 0.2, 2) * (s.w || 1); net.gs[i] += a; net.gse[i] += a * 0;
        if (gN > 0) { const bl = 1 / (1 + mg / 3.57 * Math.exp(-0.062 * v)), n = gN * dexp(tt, 2, 60) * bl * (s.w || 1); net.gs[i] += n; net.gse[i] += 0; }
      } else { const gg = gG * dexp(tt, 0.5, 8) * (s.w || 1); net.gs[i] += gg; net.gse[i] += gg * ecl; }
    }
  }
  function settle(net, T, dtS) { const Ts = tables(T.phi, dtS); for (let i = 0; i < net.n; i++) net.V[i] = -65; net.initGates(Ts); net.inj.fill(0); for (let k = 0; k < 400; k++) net.step(dtS, Ts); }
  return { Net, neuron, applySyn, tables, calibrate, unmyel, myel, settle, setComp, Gax, area, clamp, ENA, EK, EH, ECA, Ri };
})();
if (typeof module !== 'undefined') module.exports = CP;

/* ---------- shared drawing helpers (local) ---------- */
const PC = {
  mix(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; },
  /* voltage colour ramp: f 0..1 -> dark teal, cyan, white-gold */
  ramp(f) { f = f < 0 ? 0 : f > 1 ? 1 : f; const A = [14, 52, 70], B = [57, 225, 255], C = [255, 236, 150]; const c = f < 0.55 ? PC.mix(A, B, f / 0.55) : PC.mix(B, C, (f - 0.55) / 0.45); return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; },
  dots(g, pts, t, n, speed, col, r) { // moving dots along polyline pts
    let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l; }
    g.fillStyle = col; for (let k = 0; k < n; k++) { let d = (((t * speed + k / n) % 1) + 1) % 1 * tot, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const f = d / (seg[i] || 1); g.beginPath(); g.arc(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, r || 2.4, 0, 6.2832); g.fill(); }
  },
  resistor(g, x1, y, x2, col) { const n = 6, dx = (x2 - x1 - 16) / n; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + 8, y); for (let i = 0; i < n; i++) g.lineTo(x1 + 8 + dx * (i + 0.5), y + (i % 2 ? 7 : -7)); g.lineTo(x2 - 8, y); g.lineTo(x2, y); g.stroke(); },
  capV(g, x, y1, y2, col) { const m = (y1 + y2) / 2; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, m - 4); g.moveTo(x - 11, m - 4); g.lineTo(x + 11, m - 4); g.moveTo(x - 11, m + 4); g.lineTo(x + 11, m + 4); g.moveTo(x, m + 4); g.lineTo(x, y2); g.stroke(); }
};

/* =====================================================================================
   MODULE 1: passive and cable properties
   ===================================================================================== */
CELL.register({
  id: 'cable', group: 'Propagation and integration', title: 'Passive and cable properties', level: 'core',
  summary: 'The membrane as an RC circuit (τ = RmCm), then a compartment model of a cable: how voltage decays with distance (λ), input resistance, and how diameter and myelin change λ.',
  refs: ['Kandel 6e ch.9', 'Purves 6e ch.3', 'Rall 1977', 'Johnston & Wu, Foundations of Cellular Neurophysiology ch.4'],
  build(ctx) {
    const { g, ui, draw, util } = ctx, fmt = util.fmt, clamp = util.clamp;
    const S = { cable: false, Rm: 10, d: 2, Ri: 100, myel: false, I: 20, width: 40, speed: 20, len: 3000, auto: true };
    const N = 60; let net = null, tms = 0, ltT = 0, tab = null, dtS = 0.1, Vss0 = 0, ssDone = 0, I = 0, V1 = 0, Vrc = 0, Ic = 0, Ir = 0, geo = {};
    const nowTab = CP.tables(1, 0.1);
    const plots = {
      v: ctx.plot({ title: 'Membrane potential change', series: [{ key: 'a', label: 'x₁', col: '#39e1ff', w: 2.2 }, { key: 'b', label: 'x₂', col: '#ffb04a', w: 2.2 }, { key: 'c', label: 'x₃', col: '#b48cff', w: 2.2 }], yUnit: 'mV', xUnit: 'ms', win: 100 }),
      i: ctx.plot({ title: 'Currents', series: [{ key: 'ic', label: 'I_C capacitive', col: '#7cffc9' }, { key: 'ir', label: 'I_R ionic', col: '#ffd24a' }], yUnit: 'pA', xUnit: 'ms', win: 100 })
    };
    const eff = () => { const k = S.myel ? 50 : 1; return { Rm: S.Rm * 1000 * k, Cm: 1 / k }; };           // ohm cm2, uF/cm2
    const tau = () => { const e = eff(); return S.cable ? e.Rm * e.Cm * 1e-3 : S.Rm * 1; };               // ms
    const lam = () => { const e = eff(); return Math.sqrt(e.Rm * (S.d * 1e-4) / (4 * S.Ri)) * 1e4; };       // um
    const rin = () => { const l = lam(), L = S.len / l, e = eff(); const rinf = 2 / Math.PI * Math.sqrt(e.Rm * S.Ri) * Math.pow(S.d * 1e-4, -1.5); return { rinf, L, fin: rinf / Math.tanh(L) }; };  // ohm
    const Rrc = () => S.Rm * 1e3 / 1e-5, Crc = 10; // ohm, pF (1000 um2 patch)
    function build() {
      const e = eff(), dx = S.len / N; net = new CP.Net(N);
      for (let i = 0; i < N; i++) CP.setComp(net, i, i - 1, S.d, dx, { cm: e.Cm, gl: 1000 / e.Rm, na: 0, k: 0, el: -65 });
      for (let i = 1; i < N; i++) net.gp[i] = CP.Gax(S.d, dx, S.d, dx) * (100 / S.Ri);
      net.V.fill(-65); dtS = 0.25; tab = nowTab;
      tms = 0; ltT = 0; Vss0 = 0; ssDone = 0; V1 = 0; Vrc = 0; Ic = Ir = 0; period(); clearPlots();
    }
    function period() { const p = S.width + 5 * Math.max(tau(), S.cable ? tau() : tau()); geo.period = Math.max(30, p); plots.v.set('win', geo.period); plots.i.set('win', geo.period); }
    function clearPlots() { plots.v.clear(); plots.i.clear(); plots.v.set('lines', S.cable ? [] : [{ y: Vinf() * 0.632, label: '63 % of V∞ at t = τ', col: '#ff6bd8' }]); }
    const Vinf = () => Rrc() * S.I * 1e-12 * 1e3;      // mV
    function advance(ms) {
      let left = ms, n = 0;
      while (left > 1e-7 && n++ < 4000) {
        const h = Math.max(0.01, Math.min(S.cable ? dtS : 0.2, tau() / 40, S.width / 8, left)); left -= h;
        const on = ltT < S.width; I = on ? S.I : 0;
        if (S.cable) { net.inj.fill(0); net.inj[0] = I; net.step(h, tab); if (on) { Vss0 = net.V[0] + 65; } }
        else { const Vi = I * 1e-12 * Rrc() * 1e3, f = 1 - Math.exp(-h / S.Rm); const pv = Vrc; Vrc += (Vi - Vrc) * f; Ic = Crc * (Vrc - pv) / h; Ir = Vrc * 1e-3 / Rrc() * 1e12; }
        tms += h; ltT += h; if (ltT >= geo.period) { ltT -= geo.period; }
        if (S.cable) { const a = net.V[0] + 65, b = net.V[geo.i2] + 65, c = net.V[geo.i3] + 65; plots.v.push(ltT <= h + 1e-9 ? tms : tms, { a, b, c }); }
        else plots.v.push(tms, { a: Vrc }), plots.i.push(tms, { ic: Ic, ir: Ir });
      }
    }
    /* ---- controls ---- */
    const tCable = ui.toggle('Cable (off: single RC patch)', S.cable, v => { S.cable = v; build(); });
    const sRm = ui.slider('Rm (membrane resistivity)', 1, 100, 1, S.Rm, v => { S.Rm = v; build(); }, 'kΩ·cm²');
    const sI = ui.slider('Injected current', 1, 400, 1, S.I, v => { S.I = v; clearPlots(); }, 'pA');
    const sW = ui.slider('Pulse width', 1, 300, 1, S.width, v => { S.width = v; period(); }, 'ms');
    const sD = ui.slider('Diameter d', 0.5, 20, 0.5, S.d, v => { S.d = v; build(); }, 'µm');
    const sRi = ui.slider('Axial resistivity Ri', 50, 300, 10, S.Ri, v => { S.Ri = v; build(); }, 'Ω·cm');
    const tMy = ui.toggle('Myelin (Rm ×50, Cm ÷50)', S.myel, v => { S.myel = v; S.I = clamp(Math.round(S.I * (v ? 0.14 : 7)), 1, 400); sI.set(S.I, true); build(); });
    const sSp = ui.slider('Slow motion', 2, 100, 1, S.speed, v => S.speed = v, 'ms/s');
    const rTau = ui.readout('τ = RmCm'), rLam = ui.readout('λ'), rL = ui.readout('Electrotonic length L = l/λ'), rRin = ui.readout('Rin theory / sim'), rV = ui.readout('V(x₂), V(x₃) vs V(0)');
    ctx.text(`<p><b>Passive membrane.</b> A patch of membrane is a capacitor (lipid bilayer, C<sub>m</sub> ≈ 1 µF/cm²) in parallel with a resistor (open leak channels, R<sub>m</sub> ≈ 10⁴–10⁵ Ω·cm²). A current step I charges it exponentially:</p>
<p class="eq">V(t) = I·R<sub>in</sub> (1 − e<sup>−t/τ</sup>),  τ = R<sub>m</sub>C<sub>m</sub> ≈ 1–20 ms</p>
<p>The membrane reaches 63 % of its final value after one τ, and 95 % after 3τ. Early on the current is almost all <i>capacitive</i> (I<sub>C</sub> = C dV/dt); at steady state it is all <i>ionic</i> (I<sub>R</sub> = V/R). τ is independent of the size of the patch, but R<sub>in</sub> = R<sub>m</sub>/area is not.</p>
<p><b>Cable equation.</b> A neurite is a leaky cylinder: current injected at one point flows down the cytoplasm (R<sub>i</sub> ≈ 70–200 Ω·cm) and leaks out through R<sub>m</sub>. In steady state</p>
<p class="eq">λ = √(r<sub>m</sub>/r<sub>i</sub>) = √(R<sub>m</sub>d / 4R<sub>i</sub>),   V(x) = V₀ e<sup>−x/λ</sup>   (semi-infinite cable)</p>
<p>V falls to 37 % at one λ. Because λ ∝ √d, fat axons conduct passive signals farther. Myelin multiplies R<sub>m</sub> and divides C<sub>m</sub> by the number of wraps, so λ rises ~√50 ≈ 7× while τ = R<sub>m</sub>C<sub>m</sub> is unchanged. Input resistance of a semi-infinite cable is R<sub>∞</sub> = (2/π)√(R<sub>m</sub>R<sub>i</sub>) d<sup>−3/2</sup>; a sealed finite cable gives R<sub>∞</sub> coth(L), with L = l/λ.</p>
<p>Transient signals decay faster than steady ones and spread more slowly (the membrane capacitance filters high frequencies), which is why fast synaptic inputs on distal dendrites are small and slow when they reach the soma. Rall's 3/2 power rule (Σd<sub>daughter</sub><sup>3/2</sup> = d<sub>parent</sub><sup>3/2</sup>) lets a branched tree be collapsed into an equivalent cylinder.</p>
<p><i>Model:</i> 60 compartments, backward-Euler solution of C<sub>m</sub>∂V/∂t = (d/4R<sub>i</sub>)∂²V/∂x² − V/R<sub>m</sub> + injected current; axon length 3 mm, sealed ends.</p>
<div class="clin"><b>Clinical.</b> Demyelination (multiple sclerosis, Guillain–Barré, CMT1A from PMP22 duplication) lowers R<sub>m</sub> and raises C<sub>m</sub> of the internode, so λ shrinks and the passive current reaching the next node of Ranvier is too small: conduction slows then blocks. Axon swelling or compression (carpal tunnel) and hypothermia/hyperthermia change R<sub>m</sub>, R<sub>i</sub> and channel kinetics. Clinically, nerve conduction studies measure velocity, amplitude and temporal dispersion; the length constant explains why tiny unmyelinated C fibres (d < 1 µm) are slow (~1 m/s) and why peripheral nerves are insulated.</div>`);
    const geoSet = () => { const dx = S.len / N, l = lam(); geo.i2 = clamp(Math.round(Math.min(l, S.len * 0.45) / dx), 1, N - 2); geo.i3 = clamp(Math.round(Math.min(2 * l, S.len * 0.85) / dx), geo.i2 + 1, N - 1); };
    build(); geoSet();
    const setAll = (o) => { Object.assign(S, o); if (o.cable != null) tCable.set(o.cable, true); if (o.Rm != null) sRm.set(o.Rm, true); if (o.I != null) sI.set(o.I, true); if (o.width != null) sW.set(o.width, true); if (o.d != null) sD.set(o.d, true); if (o.myel != null) tMy.set(o.myel, true); if (o.Ri != null) sRi.set(o.Ri, true); build(); geoSet(); };
    ctx.steps([
      { t: 'The membrane is an RC circuit', d: 'A patch of membrane (here 1000 µm², like a small soma) has capacitance <b>C = Cm × area = 1 µF/cm² × 10⁻⁵ cm² = 10 pF</b> (the lipid bilayer separating charge) and resistance <b>R = Rm / area = 10⁴ Ω·cm² / 10⁻⁵ cm² = 1 GΩ</b> (open leak channels). A 20 pA current step splits between the two branches of the circuit shown.', enter() { setAll({ cable: false, Rm: 10, I: 20, width: 60, myel: false }); } },
      { t: 'Charging: τ = R·C', d: 'Charge first flows onto the capacitor (<b>I<sub>C</sub> = C dV/dt</b>), then, as V rises, more leaks out through R. V(t) = I·R(1 − e<sup>−t/τ</sup>) with <b>τ = RmCm = 1 GΩ × 10 pF = 10 ms</b>. The dashed pink line marks 63 % of V∞ = 20 mV: the trace crosses it exactly one τ after the step starts. After 3τ (30 ms) it has reached 95 %.', enter() { setAll({ cable: false, Rm: 10, I: 20, width: 60 }); } },
      { t: 'Slow membranes integrate for longer', d: 'Raise Rm to 30 kΩ·cm² (fewer open channels): both R<sub>in</sub> and τ triple (V∞ = 60 mV, τ = 30 ms). Neurons with high R<sub>m</sub> (e.g. cells at rest with few open K⁺ channels, or after Kir closure) integrate EPSPs over a longer window. Note that making the patch bigger would lower R<sub>in</sub> and raise C by the same factor, leaving τ unchanged.', enter() { setAll({ cable: false, Rm: 30, I: 20, width: 150 }); } },
      { t: 'Capacitive vs resistive current', d: 'In the lower plot the green capacitive current is largest at the step (the capacitor behaves as a short circuit, I<sub>C</sub> = I) and decays to zero, while the yellow resistive (ionic) current rises to the full 20 pA. At the end of the pulse I<sub>C</sub> reverses as the capacitor discharges through R. Voltage cannot change instantaneously because charge must move on or off C.', enter() { setAll({ cable: false, Rm: 10, I: 20, width: 60 }); } },
      { t: 'From a patch to a cable', d: 'Real neurites are long thin cylinders. Current injected at x = 0 (left electrode) must flow along the cytoplasm (<b>axial resistance r<sub>i</sub> = 4R<sub>i</sub>/πd²</b>) while leaking out through the membrane (r<sub>m</sub> = R<sub>m</sub>/πd) all along the way. Here a 2 µm diameter, 3 mm long neurite is divided into 60 compartments; colour shows ΔV, the arrows show leak current. Distal recording points x₂ and x₃ are marked.', enter() { setAll({ cable: true, Rm: 10, d: 2, Ri: 100, I: 100, width: 80, myel: false }); } },
      { t: 'Steady state: V(x) = V₀e^(−x/λ)', d: 'After a few τ the profile (cyan dots) matches the theoretical curve: ΔV falls to <b>37 % at x = λ</b> (λ = √(RmD/4Ri) = 707 µm for these values) and to 14 % at 2λ. Because the cable is finite and sealed at the far end the profile flattens slightly (cosh solution, shown in white); the dashed curve is the semi-infinite e<sup>−x/λ</sup>. A synapse more than ~λ from the soma contributes passively very little.', enter() { setAll({ cable: true, Rm: 10, d: 2, Ri: 100, I: 100, width: 150, myel: false }); } },
      { t: 'Input resistance', d: 'R<sub>in</sub> = V₀ / I. For this cable the simulated value (steady-state V at the electrode divided by the current) matches the analytic <b>R<sub>∞</sub> coth(L)</b>. Thin dendrites have very high R<sub>in</sub> (R<sub>∞</sub> ∝ d<sup>−3/2</sup>, here ≈ 225 MΩ before the finite-length correction), so a single synapse produces a large local EPSP. Compare with the 1 GΩ patch: cables leak, so R<sub>in</sub> is lower than for an isolated sphere of the same membrane area.', enter() { setAll({ cable: true, Rm: 10, d: 2, Ri: 100, I: 100, width: 150, myel: false }); } },
      { t: 'Diameter: λ ∝ √d', d: 'Raise d from 2 to 8 µm: λ doubles (707 → 1414 µm) because axial resistance falls with d² while membrane area (leak) rises only with d. R<sub>in</sub> falls ~8× (d<sup>−3/2</sup>), so the same current gives a smaller but much flatter profile. This is why large-diameter axons (squid giant axon 500 µm) conduct fast and why proximal thick dendrites are electrotonically compact.', enter() { setAll({ cable: true, Rm: 10, d: 8, Ri: 100, I: 400, width: 150, myel: false }); } },
      { t: 'Myelin: λ rises, τ stays', d: 'The myelin sheath (many membranes in series) multiplies R<sub>m</sub> and divides C<sub>m</sub> by ≈ 50 here. λ ∝ √R<sub>m</sub> increases ≈ 7× (to ~5 mm for d = 2 µm, longer than the whole 3 mm segment, so the cable is almost isopotential), while <b>τ = RmCm is unchanged</b>. In real axons the nodes of Ranvier interrupt the myelin every 0.2–2 mm, where active Na⁺ channels regenerate the signal.', enter() { setAll({ cable: true, Rm: 10, d: 2, Ri: 100, I: 14, width: 150, myel: true }); } },
      { t: 'Dendritic filtering of fast inputs', d: 'A brief current pulse (1 ms, like a synaptic current) injected at x = 0 of a thin (1 µm) dendrite arrives at x₂ and x₃ <b>delayed, smaller and more spread out</b>: the cable acts as a low-pass filter because membrane capacitance at each point shunts fast currents. The cyan trace (at the electrode) peaks within a ms; the distal traces peak later. Distal EPSPs therefore sum over a wider time window but contribute less at the soma.', enter() { setAll({ cable: true, Rm: 10, d: 1, Ri: 100, I: 400, width: 1, myel: false }); } },
      { t: 'Your turn', d: 'Explore: change Rm, d, R<sub>i</sub> and turn myelin on and off, then read λ, τ, L and R<sub>in</sub> in the readouts. Try making λ ≪ l (thin, leaky) vs λ ≫ l (fat, or myelinated). Which parameters change τ? (Only R<sub>m</sub> and C<sub>m</sub>.) Which change λ? (R<sub>m</sub>, d, R<sub>i</sub>.)', enter() { setAll({ cable: true, Rm: 10, d: 2, Ri: 100, I: 100, width: 80, myel: false }); } }
    ]);
    /* ---- drawing ---- */
    const COLS = ['#39e1ff', '#ffb04a', '#b48cff'];
    function drawRC(W, h0, t) {
      const cx = W / 2, top = 40, bot = h0 - 18, L = Math.max(30, cx - Math.min(230, W * 0.42)), R = cx + Math.min(230, W * 0.42);
      const v = clamp(Vrc / Math.max(1e-6, Vinf()), 0, 1), cOn = Math.abs(Ic) / Math.max(1, S.I), rOn = Math.abs(Ir) / Math.max(1, S.I);
      g.lineWidth = 2; g.strokeStyle = '#6fb7d0'; g.beginPath(); g.moveTo(L, top); g.lineTo(R, top); g.moveTo(L, bot); g.lineTo(R, bot); g.stroke();
      // current source
      g.beginPath(); g.arc(L, (top + bot) / 2, 17, 0, 6.2832); g.strokeStyle = '#ffd24a'; g.stroke(); g.beginPath(); g.moveTo(L, (top + bot) / 2 + 9); g.lineTo(L, (top + bot) / 2 - 9); g.lineTo(L - 5, (top + bot) / 2 - 3); g.moveTo(L, (top + bot) / 2 - 9); g.lineTo(L + 5, (top + bot) / 2 - 3); g.stroke();
      g.beginPath(); g.moveTo(L, top); g.lineTo(L, (top + bot) / 2 - 17); g.moveTo(L, (top + bot) / 2 + 17); g.lineTo(L, bot); g.stroke();
      draw.label(g, 'I = ' + S.I + ' pA' + (I > 0 ? '' : '  (off)'), L - 8, (top + bot) / 2 + 30, { size: 11, col: '#ffd24a', mono: true, align: 'left', bg: true });
      const xc = cx - (R - L) * 0.16, xr = cx + (R - L) * 0.16;
      g.beginPath(); g.moveTo(xc, top); g.lineTo(xc, top); g.stroke(); g.beginPath(); g.moveTo(xc - 6, top); g.lineTo(xr + 6, top); g.stroke();
      PC.capV(g, xc, top, bot, '#7cffc9'); g.save(); g.translate(xr, (top + bot) / 2); g.rotate(Math.PI / 2); PC.resistor(g, -(bot - top) / 2, 0, (bot - top) / 2, '#ffd24a'); g.restore();
      draw.label(g, 'Cm = 10 pF', xc - 18, (top + bot) / 2, { size: 11, col: '#7cffc9', align: 'right', mono: true, bg: true });
      draw.label(g, 'Rm = ' + fmt(Rrc() / 1e9, 2) + ' GΩ', xr + 18, (top + bot) / 2, { size: 11, col: '#ffd24a', align: 'left', mono: true, bg: true });
      if (I > 0 || cOn > 0.02 || rOn > 0.02) { PC.dots(g, [[L, (top + bot) / 2 - 17], [L, top], [xc, top], [xc, (top + bot) / 2 - 8]], t, 5, 0.5, '#ffd24a', 2.6); PC.dots(g, [[xc, top], [xr, top], [xr, bot]], t, Math.round(1 + rOn * 6), 0.4 + rOn * 0.5, '#ffd24a', 2.4); PC.dots(g, [[xc, top + 20], [xc, (top + bot) / 2 - 8]], t, Math.round(1 + cOn * 6), 0.4 + cOn * 0.5, '#7cffc9', 2.6); }
      // membrane charge illustration
      const my = bot + 2, mw = Math.min(150, W * 0.3); const q = Math.round(2 + v * 6);
      draw.label(g, 'Vm = ' + fmt(Vrc, 1) + ' mV   (V∞ = ' + fmt(Vinf(), 1) + ' mV,  τ = ' + fmt(S.Rm, 0) + ' ms)', cx, 18, { size: W < 520 ? 12 : 14, col: '#39e1ff', mono: true, bold: true });
      g.save(); g.globalAlpha = 0.9; g.strokeStyle = '#6fb7d0'; g.fillStyle = '#6fb7d0'; for (let k = 0; k < q; k++) { const px = xc - 12 + (k + 0.5) / q * 24; g.beginPath(); g.arc(px, top + 12, 2, 0, 6.2832); g.fill(); } g.restore();
    }
    function drawCable(W, h0, t) {
      const x0 = 46, x1 = W - 22, yc = h0 * 0.52, th = clamp(7 + Math.log2(S.d + 1) * 4, 8, 28), dx = (x1 - x0) / N, vmax = Math.max(0.3, Vss0 * 1.05, ...[0]);
      const lam_ = lam(), L = S.len / lam_;
      // outer sheath if myelin
      if (S.myel) { g.fillStyle = 'rgba(233,226,196,.35)'; g.strokeStyle = 'rgba(255,248,210,.8)'; g.lineWidth = 1; draw.roundRect(g, x0 - 4, yc - th / 2 - 7, x1 - x0 + 8, th + 14, 8); g.fill(); g.stroke(); }
      for (let i = 0; i < N; i++) { const f = (net.V[i] + 65) / vmax; g.fillStyle = PC.ramp(f); g.fillRect(x0 + i * dx, yc - th / 2, dx + 0.6, th); }
      g.strokeStyle = 'rgba(160,230,250,.6)'; g.lineWidth = 1.2; g.strokeRect(x0, yc - th / 2, x1 - x0, th);
      // leak arrows (current out through membrane)
      for (let i = 2; i < N; i += 3) { const f = clamp((net.V[i] + 65) / vmax, 0, 1); if (f < 0.05) continue; const ax = x0 + (i + 0.5) * dx, a = 5 + 15 * f, ph = (t * 1.2 + i * 0.17) % 1; g.globalAlpha = 0.35 + 0.65 * f; g.strokeStyle = '#ffd24a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ax, yc + th / 2 + 1); g.lineTo(ax, yc + th / 2 + 1 + a); g.stroke(); g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(ax - 3, yc + th / 2 + a - 3); g.lineTo(ax + 3, yc + th / 2 + a - 3); g.lineTo(ax, yc + th / 2 + a + 3); g.fill(); g.globalAlpha = 1; }
      // axial current dots
      if (I > 0) PC.dots(g, [[x0, yc], [x0 + (x1 - x0) * Math.min(1, 2.5 * lam_ / S.len), yc]], t, 6, 0.6, '#ffd24a', 2.2);
      // electrode
      g.strokeStyle = I > 0 ? '#ffd24a' : '#4a6a78'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 - 30, yc - th / 2 - 44); g.lineTo(x0 + 1, yc - th / 2 - 1); g.stroke();
      draw.label(g, I > 0 ? 'I = ' + S.I + ' pA' : 'I = 0', x0 - 30, yc - th / 2 - 52, { size: 11, col: I > 0 ? '#ffd24a' : '#7fb2c4', mono: true, align: 'left' });
      // lambda ruler
      const px = l => x0 + l / S.len * (x1 - x0); const ry = yc - th / 2 - 22;
      g.strokeStyle = '#e0f4ff'; g.lineWidth = 1; for (let k = 1; k <= 3; k++) { const lx = k * lam_; if (lx > S.len) break; g.beginPath(); g.moveTo(px(lx), ry - 4); g.lineTo(px(lx), ry + 14); g.stroke(); draw.label(g, k + 'λ', px(lx), ry - 10, { size: 10, col: '#e0f4ff', mono: true }); }
      g.beginPath(); g.moveTo(x0, ry + 5); g.lineTo(x1, ry + 5); g.globalAlpha = 0.3; g.stroke(); g.globalAlpha = 1;
      // probes
      [0, geo.i2, geo.i3].forEach((i, k) => { const px_ = x0 + (i + 0.5) * dx; g.fillStyle = COLS[k]; g.beginPath(); g.arc(px_, yc + th / 2 + 38, 5, 0, 6.2832); g.fill(); g.strokeStyle = COLS[k]; g.beginPath(); g.moveTo(px_, yc + th / 2 + 32); g.lineTo(px_, yc + th / 2 + 6); g.stroke(); draw.label(g, 'x' + ['₁', '₂', '₃'][k] + (k ? '=' + Math.round(i * S.len / N) + ' µm' : '=0'), px_, yc + th / 2 + 52, { size: 10, col: COLS[k], mono: true, align: k === 2 && W < 520 ? 'right' : k === 0 ? 'left' : 'center' }); });
      draw.label(g, 'λ = ' + Math.round(lam_) + ' µm   τ = ' + fmt(tau(), 1) + ' ms   L = ' + fmt(L, 2) + '   d = ' + S.d + ' µm' + (S.myel ? '  (myelinated)' : ''), W / 2, 14, { size: W < 520 ? 10.5 : 12, col: '#39e1ff', mono: true, bold: true });
    }
    function drawProfile(x, y, w, h) {
      g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; draw.roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.stroke();
      const lam_ = lam(), L = S.len / lam_, R = rin(), pad = { l: 46, r: 10, t: 22, b: 22 }, px = x + pad.l, py = y + pad.t, pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
      const V0 = Math.max(0.2, S.I * 1e-12 * R.fin * 1e3), ymax = V0 * 1.12, X = u => px + u / L * pw, Y = v => py + ph - clamp(v / ymax, 0, 1.05) * ph;
      g.fillStyle = '#d8f6ff'; g.font = '600 11px Inter,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Steady-state spread along the cable', x + 8, y + 10);
      g.strokeStyle = 'rgba(57,225,255,.10)'; g.beginPath(); for (let k = 0; k <= 4; k++) { const yy = py + ph * k / 4; g.moveTo(px, yy); g.lineTo(px + pw, yy); } g.stroke();
      g.strokeStyle = 'rgba(160,220,240,.5)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + ph); g.lineTo(px + pw, py + ph); g.stroke();
      g.fillStyle = '#8fc4d6'; g.font = '10px "Share Tech Mono",monospace'; g.textAlign = 'right'; for (let k = 0; k <= 2; k++) g.fillText((ymax * (1 - k / 2)).toFixed(ymax < 1 ? 2 : 1), px - 4, py + ph * k / 2 + (k === 2 ? -1 : 0));
      g.save(); g.translate(x + 9, py + ph / 2); g.rotate(-1.5708); g.textAlign = 'center'; g.fillText('ΔV (mV)', 0, 0); g.restore();
      g.textAlign = 'center'; const nt = Math.floor(L); for (let k = 0; k <= nt; k++) { g.fillText(k + 'λ', X(k), py + ph + 10); } if (L - nt > 0.25) g.fillText(L.toFixed(2) + 'λ', X(L) - 14, py + ph + 10); g.textAlign = 'right'; g.fillText('x / λ', x + w - 6, py + ph + 10);
      // semi-infinite exp and finite cosh
      g.setLineDash([4, 4]); g.strokeStyle = '#ffb04a'; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k <= 60; k++) { const u = L * k / 60, v = V0 * Math.exp(-u); k ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v)); } g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; g.beginPath(); for (let k = 0; k <= 60; k++) { const u = L * k / 60, v = V0 * Math.cosh(L - u) / Math.cosh(L); k ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v)); } g.stroke();
      // 1/e marker
      if (L > 1) { g.strokeStyle = '#ff6bd8'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(1), py + ph); g.lineTo(X(1), Y(V0 / Math.E)); g.lineTo(px, Y(V0 / Math.E)); g.stroke(); g.setLineDash([]); draw.label(g, '37 % at λ', X(1) + 4, Y(V0 / Math.E) - 8, { size: 10, col: '#ff6bd8', mono: true, align: 'left', bg: true }); }
      // sim points
      g.fillStyle = '#39e1ff'; for (let i = 0; i < N; i += 2) { const u = (i + 0.5) * (S.len / N) / lam_; g.beginPath(); g.arc(X(u), Y(net.V[i] + 65), 2.6, 0, 6.2832); g.fill(); }
      let lx = px + pw - 6; const leg = [['simulated', '#39e1ff'], ['cosh (sealed end)', '#fff'], ['e^(−x/λ)', '#ffb04a']]; g.font = '10px "Share Tech Mono",monospace'; g.textAlign = 'right'; for (let k = leg.length - 1; k >= 0; k--) { const tw = g.measureText(leg[k][0]).width; g.fillStyle = '#c4e8f4'; g.fillText(leg[k][0], lx, y + 10); g.fillStyle = leg[k][1]; g.fillRect(lx - tw - 12, y + 8, 8, 3); lx -= tw + 22; if (lx < x + 190) break; }
      g.restore();
    }
    return {
      frame(dt, t) {
        const W = ctx.W(), H = ctx.H(); geoSet();
        advance(Math.min(dt * S.speed, 6));
        const sceneH = clamp(Math.round(H * (S.cable ? 0.3 : 0.34)), 110, 230), rest = H - sceneH - 12;
        if (S.cable) { drawCable(W, sceneH, t); const ph = clamp(rest * 0.4, 70, 260); drawProfile(8, sceneH + 4, W - 16, ph); plots.v.draw(g, 8, sceneH + ph + 10, W - 16, H - sceneH - ph - 14); }
        else { drawRC(W, sceneH, t); const hh = (rest - 6); plots.v.draw(g, 8, sceneH + 4, W - 16, hh * 0.58); plots.i.draw(g, 8, sceneH + 10 + hh * 0.58, W - 16, hh * 0.42 - 2); }
        const R = rin(); rTau.set(fmt(tau(), 1) + ' ms'); rLam.set(S.cable ? Math.round(lam()) + ' µm' : 'n/a (single patch)'); rL.set(S.cable ? fmt(R.L, 2) : 'n/a');
        if (S.cable) { rRin.set(fmt(R.fin / 1e6, 0) + ' / ' + (Vss0 > 0 ? fmt(Vss0 * 1e-3 / (S.I * 1e-12) / 1e6, 0) : '…') + ' MΩ'); const v0 = Math.max(1e-6, net.V[0] + 65); rV.set(fmt((net.V[geo.i2] + 65) / v0 * 100, 0) + ' %, ' + fmt((net.V[geo.i3] + 65) / v0 * 100, 0) + ' %'); }
        else { rRin.set(fmt(Rrc() / 1e6, 0) + ' MΩ (patch)'); rV.set('n/a'); }
      }
    };
  }
});

/* =====================================================================================
   MODULE 2: propagation and myelin (multi-compartment Hodgkin-Huxley axons)
   ===================================================================================== */
CELL.register({
  id: 'conduct', group: 'Propagation and integration', title: 'Propagation and myelin', level: 'core',
  summary: 'Two live multi-compartment Hodgkin–Huxley axons race: unmyelinated (continuous) vs myelinated (saltatory), with measured conduction velocity. Explore the molecular anatomy of the node of Ranvier, the fibre classes, and demyelination, conduction block, 4-aminopyridine and the Uhthoff phenomenon.',
  refs: ['Kandel 6e ch.10', 'Purves 6e ch.3', 'Hodgkin & Huxley 1952', 'Rasband & Peles 2016 (node of Ranvier)', 'Waxman 2006 (axon–glia, demyelination)'],
  build(ctx) {
    const { g, ui, draw, util } = ctx, fmt = util.fmt, clamp = util.clamp;
    const S = { view: 'race', d: 2, T: 37, speed: 0.6, w: 1, np: 4, fap: false, repeat: true, ramp: false, hl: 'all' };
    const H = 0.005, LTARGET = 4000;
    let axs = [], tms = 0, idle = 0, dirty = true, running = false, nfire = 0, pushN = 0, tabRun = null;
    const COL = { u: '#ffb04a', m: '#39e1ff', p: '#ff6b8a' };
    const plots = { a: ctx.plot({ title: '', series: [{ key: 'p', label: 'proximal', col: '#39e1ff', w: 2 }, { key: 'd', label: 'distal', col: '#ffb04a', w: 2 }], yMin: -85, yMax: 55, yUnit: 'mV', xUnit: 'ms', win: 12, lines: [{ y: 0, label: '0 mV', col: '#6a8a98' }] }), b: ctx.plot({ title: '', series: [{ key: 'p', label: 'proximal', col: '#39e1ff', w: 2 }, { key: 'd', label: 'distal', col: '#ffb04a', w: 2 }], yMin: -85, yMax: 55, yUnit: 'mV', xUnit: 'ms', win: 12, lines: [{ y: 0, label: '0 mV', col: '#6a8a98' }] }) };
    const phiOf = T => Math.pow(2.2, (T - 6.3) / 10);
    function mkAxon(kind) {
      const d = S.d; let net, w = null, np = S.np;
      if (kind === 'u') net = CP.unmyel(d, 100, 40);
      else {
        const D = d / 0.7, Lint = 100 * D, nI = clamp(Math.round(LTARGET / (Lint + 1.5)), 4, 60);
        np = clamp(S.np, 1, Math.max(1, nI - 3)); const j0 = Math.max(1, Math.floor((nI - np) / 2 + 0.5));
        const plaque = kind === 'p';
        net = CP.myel(d, nI, { nodeNa: 4000, nodeK: 8, nodeGl: 10, naFrac: 0.02, kvFrac: 2, fap: S.fap, w: j => (plaque && j >= j0 && j < j0 + np) ? S.w : 1 });
        net.j0 = j0; net.np = plaque ? np : 0;
        // internode extents for drawing
        net.seg = []; for (let j = 0; j < nI; j++) net.seg.push({ a: 1e9, b: -1, w: (plaque && j >= j0 && j < j0 + np) ? S.w : 1 });
        for (let k = 0; k < net.n; k++) { const j = net.intern[k]; if (j >= 0) { const s = net.seg[j]; s.a = Math.min(s.a, net.x[k] - net.L[k] / 2); s.b = Math.max(s.b, net.x[k] + net.L[k] / 2); } }
      }
      const T = { phi: phiOf(S.T) }; CP.calibrate(net, CP.tables(T.phi, 0.5), -65); CP.settle(net, T, 0.5); net.initGates(tabRun);
      // probes at ~15 % and ~85 % of the length
      const pick = f => { const tx = f * net.len; let best = 0, bd = 1e12; const cand = net.node || null; if (cand) { for (const i of cand) { const q = Math.abs(net.x[i] - tx); if (q < bd) { bd = q; best = i; } } } else best = Math.round(f * (net.n - 1)); return best; };
      const p1 = pick(0.15), p2 = pick(0.85);
      return { kind, net, p1, p2, t1: null, t2: null, vpk2: -99, pv1: -65, pv2: -65, rest: { V: Float64Array.from(net.V), m: Float64Array.from(net.m), h: Float64Array.from(net.h), n: Float64Array.from(net.nn) }, I0: net.A[0] * 0.01 * 300, np };
    }
    function rebuild() {
      const phi = phiOf(S.T); tabRun = CP.tables(phi, H);
      axs = S.view === 'block' ? [mkAxon('m'), mkAxon('p')] : [mkAxon('u'), mkAxon('m')];
      dirty = false; fire(true);
    }
    function reset(ax) { const n = ax.net; n.V.set(ax.rest.V); n.m.set(ax.rest.m); n.h.set(ax.rest.h); n.nn.set(ax.rest.n); n.inj.fill(0); ax.t1 = ax.t2 = null; ax.vpk2 = -99; ax.pv1 = ax.pv2 = -65; }
    function winSet() { const vu = 0.5 * Math.pow(S.d, 0.55); const win = S.view === 'block' ? 6 : clamp(1.25 * 4 / vu + 1, 4, 24); plots.a.set('win', win); plots.b.set('win', win); }
    function fire(quiet) { if (S.ramp && !quiet) { S.T += 1.5; if (S.T > 41) S.T = 24; sT.set(S.T, true); dirty = true; } tms = 0; idle = 0; running = true; nfire++; axs.forEach(reset); plots.a.clear(); plots.b.clear(); winSet(); }
    function advance(ms) {
      let left = ms, n = 0;
      while (left > 1e-7 && n++ < 6000 && running) {
        left -= H; const stim = tms < 0.4;
        for (let a = 0; a < axs.length; a++) {
          const ax = axs[a], net = ax.net; net.inj[0] = stim ? ax.I0 : 0; net.step(H, tabRun);
          const v1 = net.V[ax.p1], v2 = net.V[ax.p2];
          if (ax.t1 == null && ax.pv1 < 0 && v1 >= 0) ax.t1 = tms + H * (-ax.pv1) / (v1 - ax.pv1 + 1e-9);
          if (ax.t2 == null && ax.pv2 < 0 && v2 >= 0) ax.t2 = tms + H * (-ax.pv2) / (v2 - ax.pv2 + 1e-9);
          if (v2 > ax.vpk2) ax.vpk2 = v2; ax.pv1 = v1; ax.pv2 = v2;
        }
        tms += H; pushN++;
        if (pushN % 2 === 0) { const pl = [plots.a, plots.b]; for (let a = 0; a < axs.length; a++) pl[a].push(tms, { p: axs[a].net.V[axs[a].p1], d: axs[a].net.V[axs[a].p2] }); }
        const vu = 0.5 * Math.pow(S.d, 0.55), tmax = S.view === 'block' ? 6 : clamp(4 / vu * 1.5 + 2, 6, 20); if (tms > 1.5 && axs.every(a => a.t2 != null) || tms > tmax) { running = false; idle = 0; break; }
      }
    }
    const velo = ax => { if (ax.t1 == null || ax.t2 == null) return null; return (ax.net.x[ax.p2] - ax.net.x[ax.p1]) / (ax.t2 - ax.t1) / 1000; };

    /* ---- controls ---- */
    const sView = ui.select('View', [['race', 'Unmyelinated vs myelinated'], ['block', 'Demyelination and block'], ['node', 'Node of Ranvier (molecular)'], ['classes', 'Fibre classes']], S.view, v => { S.view = v; dirty = true; });
    ui.button('Stimulate', () => { if (dirty) rebuild(); else fire(); });
    const tRep = ui.toggle('Repeat automatically', S.repeat, v => S.repeat = v);
    const sD = ui.slider('Axon diameter d', 0.5, 8, 0.25, S.d, v => { S.d = v; dirty = true; }, 'µm');
    const sT = ui.slider('Temperature', 20, 42, 0.5, S.T, v => { S.T = v; dirty = true; }, '°C');
    const sSp = ui.slider('Slow motion', 0.1, 10, 0.1, S.speed, v => S.speed = v, 'ms/s');
    ui.heading('Demyelinating plaque');
    const sW = ui.slider('Myelin remaining in plaque', 0, 100, 5, 100, v => { S.w = v / 100; dirty = true; }, '%');
    const sNp = ui.slider('Plaque length', 1, 6, 1, S.np, v => { S.np = v; dirty = true; }, 'internodes');
    const t4 = ui.toggle('4-aminopyridine (block Kv1)', S.fap, v => { S.fap = v; dirty = true; });
    const tRamp = ui.toggle('Warm +1.5 °C each stimulus (Uhthoff)', S.ramp, v => { S.ramp = v; });
    const rA = ui.readout('Unmyelinated / control'), rB = ui.readout('Myelinated / plaque'), rC = ui.readout('Rule of thumb'), rD = ui.readout('Total axon length');
    ctx.text(`<p><b>Model.</b> Each axon is a chain of electrically coupled compartments solved implicitly (backward Euler, Δt = 5 µs): C<sub>m</sub> dV<sub>i</sub>/dt = G<sub>ax</sub>(V<sub>i−1</sub>−V<sub>i</sub>) + G<sub>ax</sub>(V<sub>i+1</sub>−V<sub>i</sub>) − I<sub>Na</sub> − I<sub>K</sub> − I<sub>L</sub>, with Hodgkin–Huxley kinetics (Q<sub>10</sub> = 2.2 for gating), R<sub>i</sub> = 100 Ω·cm and the same stimulus and length (≈ 4 mm) for every axon. The AP is the leading edge of a wave: Na⁺ entering at one site depolarises the next by <i>local-circuit current</i>.</p>
<p><b>Unmyelinated axons</b> conduct continuously; v ∝ √d (squid giant axon, d = 500 µm: ≈ 25 m/s; C fibre, d &lt; 1 µm: 0.5–2 m/s). <b>Myelinated axons</b> have Na⁺ channels clustered (≈ 1000–2000/µm²) in a 1 µm node of Ranvier every 0.2–2 mm; compact myelin (50–100+ membranes) lowers C<sub>m</sub> ~50-fold and raises R<sub>m</sub>, so the node's current charges the next node's small capacitance almost instantly: <b>saltatory conduction</b>, v ≈ 6 × fibre diameter (µm) m/s (up to 120 m/s), with only the nodes spending ATP on ion pumping, and a safety factor ≈ 5 (current available at the node ÷ current needed).</p>
<p><b>Demyelination:</b> in the plaque (red) the internodal membrane is leaky and high-capacitance, Nav is sparse, and Kv1 channels normally hidden under the paranode are exposed and oppose depolarisation. The safety factor falls below 1: conduction slows, then <b>blocks</b>. Raising temperature shortens the AP (faster Nav inactivation, faster Kv) so less charge reaches the next node (Uhthoff phenomenon). 4-aminopyridine blocks Kv1 and restores conduction.</p>
<div class="clin"><b>Clinical.</b> <b>Multiple sclerosis</b> (CNS oligodendrocyte myelin attacked by T cells; plaques; visual-evoked potentials delayed; Uhthoff's phenomenon: symptoms worsen with heat or exercise) is treated with <b>dalfampridine (4-AP, fampridine)</b> to improve walking. <b>Guillain–Barré syndrome</b> (AIDP: autoimmune PNS demyelination; AMAN/anti-GM1 attacks nodes), <b>CMT1A</b> (PMP22 duplication), <b>CMT1B</b> (MPZ/P0), <b>anti-neurofascin/contactin antibodies</b> (paranodopathy), nerve conduction studies (velocity, conduction block, temporal dispersion), <b>local anaesthetics</b> block small unmyelinated C and thin Aδ fibres first, <b>TTX</b> blocks all Nav1.6 nodes. Fibre classification: Aα 70–120 m/s (proprioception, α-motor), Aβ 30–70 (touch), Aγ, Aδ 5–30 (fast pain, cold), B 3–15 (preganglionic autonomic), C 0.5–2 m/s (slow pain, postganglionic).</div>`);
    /* ---- steps ---- */
    const go = (o) => { Object.assign(S, o); if (o.view) sView.set(o.view, true); if (o.d != null) sD.set(o.d, true); if (o.T != null) sT.set(o.T, true); if (o.w != null) sW.set(Math.round(o.w * 100), true); if (o.np != null) sNp.set(o.np, true); if (o.fap != null) t4.set(o.fap, true); if (o.ramp != null) tRamp.set(o.ramp, true); if (o.speed != null) sSp.set(o.speed, true); dirty = true; };
    const base = { w: 1, fap: false, ramp: false, np: 4, T: 37, speed: 0.6 }, bl = { speed: 0.5 };
    ctx.steps([
      { t: 'Local-circuit conduction', d: 'Watch the <b>unmyelinated axon (top)</b>: Na⁺ entering where the AP is, flows forward inside the axon (yellow arrows of the local circuit) and depolarises the next stretch of membrane to threshold; behind it, inactivated Nav channels and open Kv make the membrane refractory, so the wave only moves forward. Conduction velocity is measured between two probes: for this 2 µm axon only about <b>0.8 m/s</b>, a C-fibre-like speed. Red-to-gold colour = membrane potential.', enter() { go(Object.assign({}, base, { view: 'race', d: 2 })); } },
      { t: 'Bigger axons conduct faster (v ∝ √d)', d: 'Raising d lowers the axial resistance (∝ 1/d²) faster than it raises membrane capacitance and leak (∝ d), so the space constant λ ∝ √d and v ∝ √d for a unmyelinated axon. Here d = 8 µm gives about twice the velocity of 2 µm. Reaching 25 m/s unmyelinated needs a squid giant axon of 0.5 mm: an enormous volume of cytoplasm, hence the invention of myelin.', enter() { go(Object.assign({}, base, { view: 'race', d: 8 })); } },
      { t: 'What myelin does to the cable', d: 'Compact myelin (here ≈ 25–60 lamellae depending on d) wraps the axon in dozens of membranes in series: <b>C<sub>m</sub> falls ≈ 50-fold</b> and R<sub>m</sub> rises. Less charge is needed to depolarise an internode, and the passive λ becomes long (see the Cable lesson). It also cuts the Na⁺/K⁺ pumping cost: only the nodes (≈ 0.05 % of the length) admit Na⁺ during an AP, saving ~100× ATP per spike.', enter() { go(Object.assign({}, base, { view: 'race', d: 2 })); } },
      { t: 'Saltatory conduction', d: 'In the <b>myelinated axon (bottom)</b> the AP jumps from node to node: the large Na⁺ current at one node (Nav1.6, ≈ 20 pS channels at 1000–2000 per µm²) charges the next node’s membrane within microseconds through the low-capacitance internode. Same stimulus, same 4 mm length, but conduction is ~15× faster (≈ <b>13 m/s</b>, close to 6 × outer diameter of 2.9 µm = 17 m/s). The distal trace arrives within a fraction of a millisecond.', enter() { go(Object.assign({}, base, { view: 'race', d: 2, speed: 0.15 })); } },
      { t: 'Node of Ranvier: molecular organisation', d: 'The node (≈ 1 µm) is a molecular machine. <b>Nav1.6</b> (SCN8A; Nav1.2 earlier in development) is anchored by <b>ankyrin-G</b> linked to a <b>βIV-spectrin</b>/actin ring, with the cell adhesion molecules <b>neurofascin-186 and NrCAM</b> (and gliomedin from Schwann microvilli in PNS, versican/brevican/ tenascin-R and perinodal astrocyte contacts in CNS). KCNQ2/3 (Kv7) channels sit here too and stabilise the resting potential. Na⁺ ions pour in at the node when it fires.', enter() { go({ view: 'node', hl: 'node' }); S.hl = 'node'; } },
      { t: 'Paranode and juxtaparanode', d: '<b>Paranode:</b> the glial terminal loops attach to the axolemma by a septate-like junction of axonal <b>Caspr (CNTNAP1) + contactin</b> with glial <b>neurofascin-155</b>; it is the fence that keeps Nav at the node and K⁺ channels away. <b>Juxtaparanode:</b> <b>Kv1.1/Kv1.2</b> (KCNA1/2) with <b>Caspr2 (CNTNAP2) and TAG-1</b> sit under the compact myelin where they are hidden from the AP and stabilise internodal resting potential; when myelin is lost they become exposed. Antibodies to NF155 or contactin cause paranodopathy.', enter() { go({ view: 'node', hl: 'para' }); S.hl = 'para'; } },
      { t: 'Fibre classes', d: 'Diameter and myelination determine velocity (log–log). <b>Aα</b> (12–20 µm, 70–120 m/s; α-motor neurons, Ia/Ib afferents), <b>Aβ</b> (5–12 µm, 30–70 m/s; touch, group II), <b>Aγ</b> (3–6 µm, 15–30 m/s; γ-motor), <b>Aδ</b> (1–5 µm, 5–30 m/s; fast pain, cold; group III), <b>B</b> (1–3 µm, 3–15 m/s; preganglionic autonomic) and unmyelinated <b>C</b> (0.2–1.5 µm, 0.5–2 m/s; slow pain, warm, postganglionic; group IV). The white and orange curves are the simulated axon speeds as a function of d; the dots are your current axons.', enter() { go(Object.assign({}, base, { view: 'classes', d: 2 })); } },
      { t: 'Safety factor', d: 'Each node delivers several-fold more current than the next node needs to reach threshold: the <b>safety factor ≈ 5–7</b> in healthy myelinated fibres. That reserve lets conduction survive cooling, repetitive firing and mild lesions. Try lowering the temperature to 20 °C: velocity falls (slower gating) but conduction continues; try diameter 0.5 µm and compare with thick fibres.', enter() { go(Object.assign({}, base, { view: 'race', d: 2, T: 37 })); } },
      { t: 'Demyelination: slowing', d: 'A plaque of 4 demyelinated internodes (red) in a 4 mm axon: with 60 % of the myelin remaining in the plaque, each internode has higher C<sub>m</sub> and leak, takes longer to charge, and the AP reaches the distal probe later than in the healthy control above. Slowed and dispersed conduction is detected as prolonged latency (e.g. delayed visual evoked potentials in optic neuritis).', enter() { go(Object.assign({}, base, { view: 'block', d: 2, w: 0.6, np: 4 })); } },
      { t: 'Demyelination: conduction block', d: 'With only 35 % of the myelin left, the Nav density in the bare segment is too low (≈ 2 % of the nodal value), the internodal capacitance and leak are large, and Kv1 channels (previously covered) now oppose depolarisation: the current from the last intact node is <b>insufficient to reach the next node: conduction block</b>. The distal electrode records nothing: the signal never arrives, giving negative symptoms (weakness, sensory loss, visual loss).', enter() { go(Object.assign({}, base, { view: 'block', d: 2, w: 0.35, np: 4 })); } },
      { t: '4-aminopyridine rescue', d: '<b>4-AP (fampridine, dalfampridine)</b> blocks the exposed Kv1 channels in the plaque (the toggle removes ~85 % of the exposed Kv1 conductance there), so the small inward Na⁺ current is no longer shunted by K⁺ efflux. Same plaque as in the previous step: conduction is restored, though slower than in the healthy axon. Dalfampridine improves walking speed in some MS patients; the narrow therapeutic window reflects seizure risk (it also blocks neuronal Kv1/Kv3 channels).', enter() { go(Object.assign({}, base, { view: 'block', d: 2, w: 0.35, np: 4, fap: true })); } },
      { t: 'Heat: the Uhthoff phenomenon', d: 'Demyelinated fibres operate near their safety factor. Raising temperature accelerates Nav inactivation and Kv activation (Q<sub>10</sub> ≈ 2–3), shortening the AP so less charge crosses to the next node: conduction in marginal fibres <b>fails at higher temperature</b>. Each stimulus is now 1.5 °C warmer (24 → 41 °C): conduction survives in the cold, then blocks. This explains why MS symptoms worsen with fever, hot baths or exercise (Uhthoff, 1890) and improve with cooling.', enter() { go(Object.assign({}, base, { view: 'block', d: 2, w: 0.35, np: 4, T: 24, ramp: true, speed: 0.4 })); } }
    ]);
    /* ---- drawing ---- */
    const cpx = (vx, vy) => [vx, vy];
    function drawRow(ax, X, Y, Wd, Hd, title, col, t, vv, other) {
      const net = ax.net, isM = net.kind === 'm', x0 = X + 14, x1 = X + Wd - 14, sc = (x1 - x0) / net.len, yc = Y + Hd / 2, th = clamp(8 + Math.log2(S.d + 1) * 3.2, 9, 22);
      draw.label(g, title, X + 6, Y + 8, { size: Wd < 520 ? 11 : 12.5, align: 'left', col, bold: true });
      const v = vv, txt = v == null ? (ax.vpk2 < 0 && !running && ax.t1 != null ? 'CONDUCTION BLOCK' : running || ax.t1 == null ? '…' : '…') : 'v = ' + fmt(v, v < 10 ? 2 : 1) + ' m/s';
      const blocked = !running && ax.t1 != null && ax.t2 == null, status = blocked ? 'CONDUCTION BLOCK' : v != null ? 'v = ' + fmt(v, v < 10 ? 2 : 1) + ' m/s' : (running ? 'conducting…' : '');
      draw.label(g, status, X + Wd - 6, Y + 8, { size: Wd < 520 ? 11 : 13, align: 'right', col: blocked ? '#ff6b6b' : '#e8fff2', mono: true, bold: true });
      // sheath
      if (isM) {
        for (let j = 0; j < net.seg.length; j++) { const s = net.seg[j], a = x0 + s.a * sc, b = x0 + s.b * sc, wv = s.w, plq = wv < 0.999; const hh = th + 11 * (0.25 + 0.75 * wv);
          g.fillStyle = plq ? 'rgba(255,107,138,' + (0.12 + 0.3 * wv) + ')' : 'rgba(236,228,190,.42)'; g.strokeStyle = plq ? 'rgba(255,107,138,.8)' : 'rgba(255,248,210,.75)'; g.lineWidth = 1;
          draw.roundRect(g, a + 1, yc - hh / 2 - 5, Math.max(2, b - a - 2), hh + 10, Math.min(6, (b - a) / 3)); g.fill(); g.stroke(); }
      }
      // membrane potential colouring
      for (let i = 0; i < net.n; i++) { const w_ = Math.max(isM && net.node.indexOf(i) >= 0 ? 4 : 1, net.L[i] * sc), cx = x0 + net.x[i] * sc; g.fillStyle = PC.ramp((net.V[i] + 80) / 120); g.fillRect(cx - w_ / 2, yc - th / 2, w_ + 0.5, th); }
      g.strokeStyle = 'rgba(160,230,250,.55)'; g.lineWidth = 1; g.strokeRect(x0, yc - th / 2, x1 - x0, th);
      if (isM) { g.fillStyle = '#ffb04a'; for (let k = 0; k < net.node.length; k++) { const cx = x0 + net.x[net.node[k]] * sc; g.fillRect(cx - 1.5, yc - th / 2 - 3, 3, 3); g.fillRect(cx - 1.5, yc + th / 2, 3, 3); } }
      // Na+ ions entering where m^3h is large; local-circuit arrows ahead of the active site
      let cnt = 0, pk = -1, pv = -70; for (let i = 0; i < net.n; i++) { if (net.V[i] > pv) { pv = net.V[i]; pk = i; } }
      for (let i = 0; i < net.n && cnt < 14; i++) { if (net.gna[i] <= 0) continue; const a = net.m[i] * net.m[i] * net.m[i] * net.h[i]; if (a < 0.1 || net.V[i] > 38) continue; cnt++; const cx = x0 + net.x[i] * sc, ph = (t * 3 + i * 0.37) % 1; draw.ion(g, cx, yc - th / 2 - 14 + ph * 16, 'na', 5); }
      if (pk >= 0 && pv > -30) { const cx = x0 + net.x[pk] * sc; const ex = Math.min(x1, cx + 120 * Math.min(1, sc * 400)); PC.dots(g, [[cx, yc], [Math.min(x1, cx + 60 + (isM ? 140 : 40)), yc]], t, 4, 0.9, '#ffe066', 2); g.save(); g.globalAlpha = 0.28; const gr = g.createRadialGradient(cx, yc, 2, cx, yc, 26); gr.addColorStop(0, '#ffd24a'); gr.addColorStop(1, 'rgba(255,210,74,0)'); g.fillStyle = gr; g.fillRect(cx - 26, yc - 26, 52, 52); g.restore(); }
      // probe markers
      [[ax.p1, 'p'], [ax.p2, 'd']].forEach(([i, k]) => { const cx = x0 + net.x[i] * sc; g.strokeStyle = k === 'p' ? '#39e1ff' : '#ffb04a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, yc + th / 2 + 4); g.lineTo(cx, yc + th / 2 + 14); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(cx, yc + th / 2 + 16, 3, 0, 6.2832); g.fill(); });
      if (net.np > 0) { const a = x0 + net.seg[net.j0].a * sc, b = x0 + net.seg[net.j0 + net.np - 1].b * sc; draw.label(g, 'demyelinated plaque (' + net.np + ' internodes, ' + Math.round(S.w * 100) + ' % myelin)' + (S.fap ? ' + 4-AP' : ''), (a + b) / 2, yc - th / 2 - 22, { size: 10.5, col: '#ff8aa4', bg: true }); }
    }
    function pad(W, H) { return { x: 8, w: W - 16 }; }
    function drawNode(W, Hh, t) {
      const vx0 = 130, vwc = 540, vy0 = 95, vhc = 400, vw = 800, s = Math.min(W / vwc, Hh / vhc), ox = (W - vwc * s) / 2 - vx0 * s, oy = (Hh - vhc * s) / 2 - vy0 * s;
      const fs = Math.max(10.5, 9.5 * s) / s, hl = S.hl, ph = ((t % 3.2) / 3.2);
      const act = ph < 0.45 ? Math.sin(ph / 0.45 * Math.PI) : 0;
      g.save(); g.translate(ox, oy); g.scale(s, s);
      const yT = 250, yB = 312, nx0 = 360, nx1 = 440, px0 = 295, px1 = 505, jx0 = 185, jx1 = 615;
      // region highlights
      const reg = (a, b, c, k) => { const on = hl === 'all' || hl === k; g.fillStyle = on ? c + '2a' : c + '0a'; g.fillRect(a, 150, b - a, 270); g.strokeStyle = on ? c + 'cc' : c + '33'; g.lineWidth = on ? 2 : 1; g.setLineDash([5, 4]); g.strokeRect(a, 150, b - a, 270); g.setLineDash([]); };
      reg(nx0, nx1, '#ffb04a', 'node'); reg(px0, nx0, '#7cffc9', 'para'); reg(nx1, px1, '#7cffc9', 'para'); reg(jx0, px0, '#b48cff', 'juxta'); reg(px1, jx1, '#b48cff', 'juxta');
      const lab = (txt, x, y, col, a) => draw.label(g, txt, x, y, { size: fs, col, bold: true, bg: true, align: a || 'center' });
      // axoplasm
      g.fillStyle = '#0a2a3a'; g.fillRect(0, yT, vw, yB - yT);
      // myelin sheath: compact (cream) lamellae ending in paranodal loops
      const lam = (side) => { const dir = side < 0 ? -1 : 1; for (let i = 0; i < 8; i++) { const yy = dir < 0 ? yT - 4 - i * 5.5 : yB + 4 + i * 5.5, endL = nx0 - 4 - (7 - i) * 9 * 0.0 - (i > 0 ? 0 : 0), eL = nx0 - 6 - i * 9.5, eR = nx1 + 6 + i * 9.5;
          g.strokeStyle = i % 2 ? 'rgba(255,238,190,.9)' : 'rgba(210,190,140,.85)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, yy); g.lineTo(eL, yy); g.moveTo(vw, yy); g.lineTo(eR, yy); g.stroke();
          g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(eL, yy, 3.6, 0, 6.2832); g.arc(eR, yy, 3.6, 0, 6.2832); g.fill();
          if (i < 3) { const jy = dir < 0 ? yT - 1 : yB + 1; g.strokeStyle = '#7cffc9'; g.lineWidth = 1.6; for (let kx = 0; kx < 5; kx++) { for (const [a, b] of [[eL - 3, eL - 3 - 0], [eR + 3, eR + 3]]) { const px = a - (a < 400 ? kx * 9 : -kx * 9); } } } }
        // paranodal junction ladders (Caspr/contactin on axolemma, NF155 on glial loop)
        g.strokeStyle = '#7cffc9'; g.lineWidth = 1.6; for (let k = 0; k < 7; k++) { for (const xx of [nx0 - 8 - k * 8, nx1 + 8 + k * 8]) { const y0 = dir < 0 ? yT : yB; g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y0 + dir * 7); g.stroke(); } } };
      lam(-1); lam(1);
      // axolemma
      g.strokeStyle = '#6fb7d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, yT); g.lineTo(vw, yT); g.moveTo(0, yB); g.lineTo(vw, yB); g.stroke();
      // cytoskeletal scaffold at node: ankyrin-G + beta-IV spectrin
      g.strokeStyle = '#ff8a6a'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { const x = nx0 + 12 + k * 19; for (const [y0, dir] of [[yT, 1], [yB, -1]]) { g.beginPath(); g.moveTo(x, y0 + dir * 2); g.lineTo(x, y0 + dir * 9); g.stroke(); g.fillStyle = '#ff8a6a'; g.beginPath(); g.arc(x, y0 + dir * 11, 3.4, 0, 6.2832); g.fill(); } }
      g.strokeStyle = '#ffa0d0'; g.lineWidth = 2; for (const [y0, dir] of [[yT, 1], [yB, -1]]) { g.beginPath(); g.moveTo(nx0 + 6, y0 + dir * 22); for (let k = 0; k < 16; k++) g.lineTo(nx0 + 6 + k * (68 / 15), y0 + dir * (22 + (k % 2 ? 4 : -4))); g.stroke(); }
      g.strokeStyle = '#8fb8c8'; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(0, 280); g.lineTo(vw, 280); g.stroke(); g.setLineDash([]);
      // channels: Nav at node (top & bottom), Kv1 at juxtaparanodes (top & bottom), Kv7 small at node
      const chan = (x, kind, st, flip, sc2, th2) => { g.save(); g.translate(x, flip ? yB : yT); if (flip) g.scale(1, -1); g.translate(-x, -(flip ? 0 : 0) - 0); g.restore(); };
      for (const [flip, y0] of [[false, yT], [true, yB]]) {
        g.save(); if (flip) { g.translate(0, yT + yB); g.scale(1, -1); }
        [376, 400, 424].forEach((x, k) => draw.channel(g, x, yT + 0, 'nav', act > 0.3 ? 'open' : 'closed', t, { th: 6, scale: 0.62, s4: act, gate: act > 0.3 ? 1 : 0, plug: 0 }));
        [222, 252].forEach(x => draw.channel(g, x, yT, 'kv', 'closed', t, { th: 6, scale: 0.62, gate: 0 }));
        [548, 578].forEach(x => draw.channel(g, x, yT, 'kv', 'closed', t, { th: 6, scale: 0.62, gate: 0 }));
        g.restore();
      }
      // adhesion molecules at node (NF186 / NrCAM) and gliomedin microvilli on top
      g.strokeStyle = '#e0b0ff'; g.lineWidth = 2; for (const x of [368, 412, 432]) { g.beginPath(); g.moveTo(x, yT - 3); g.lineTo(x, yT - 16); g.moveTo(x - 4, yT - 20); g.lineTo(x, yT - 16); g.lineTo(x + 4, yT - 20); g.stroke(); }
      // Na+ influx animation and local-circuit
      if (act > 0.02) {
        for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) { const u = ((ph / 0.45) * 2 + q / 3 + k * 0.11) % 1, x = [376, 400, 424][k] + (q - 1) * 3, y = yT - 52 + u * 100; g.globalAlpha = act; draw.ion(g, x, y, 'na', 7); g.globalAlpha = act; draw.ion(g, x, 600 - y, 'na', 7); }
        g.globalAlpha = act; PC.dots(g, [[440, 280], [740, 280]], t, 8, 0.7, '#ffe066', 3); PC.dots(g, [[360, 280], [60, 280]], t, 4, -0.5, '#ffe066', 2.4); g.globalAlpha = 1;
        g.globalAlpha = act * 0.9; draw.label(g, 'local-circuit current →', 600, 268, { size: fs, col: '#ffe066', mono: true, bg: true }); g.globalAlpha = 1;
      }
      // labels
      const L2 = (txt, x, y, col, x2, y2) => { g.strokeStyle = col + 'aa'; g.lineWidth = 1; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y + (y > 280 ? -8 : 8)); g.stroke(); draw.label(g, txt, x, y, { size: fs, col, bold: true, bg: true, align: 'center' }); };
      L2('Nav1.6 (SCN8A)', 400, 112, '#ffb04a', 400, yT - 3);
      L2('Neurofascin-186 / NrCAM', 548, 150, '#e0b0ff', 432, yT - 20);
      L2('Caspr + contactin (axon)', 232, 112, '#7cffc9', 330, yT);
      L2('Neurofascin-155 (glia)', 566, 112, '#7cffc9', 480, yT - 22);
      L2('Paranodal loops', 262, 150, '#ffd98a', 330, yT - 32);
      L2('Ankyrin-G', 318, 440, '#ff8a6a', 392, yB - 11);
      L2('βIV-spectrin / actin', 498, 440, '#ffa0d0', 430, yB - 24);
      L2('Kv1.1 / Kv1.2', 215, 440, '#b48cff', 237, yB - 3);
      L2('Caspr2 + TAG-1', 590, 440, '#b48cff', 563, yB - 3);
      lab('compact myelin (MBP, PLP, P0)', 250, 205, '#ffe9b0', 'center');
      const wide = s > 0.9; lab('NODE', 400, 472, '#ffb04a'); lab('PARANODE', 330, 472, '#7cffc9'); lab('PARANODE', 470, 472, '#7cffc9'); lab(wide ? 'JUXTAPARANODE' : 'JUXTA', 240, 472, '#b48cff'); lab(wide ? 'JUXTAPARANODE' : 'JUXTA', 560, 472, '#b48cff'); lab('INTERNODE', 150, 340, '#bfe6f2', 'left'); lab('INTERNODE', 650, 340, '#bfe6f2', 'right');
      draw.label(g, 'AXON (cytoplasm)', 138, 296, { size: fs, col: '#ffb04a', mono: true, align: 'left', alpha: 0.8 }); draw.label(g, 'EXTRACELLULAR', 138, 166, { size: fs, col: '#5ad8ff', mono: true, align: 'left', alpha: 0.8 });
      g.restore();
    }
    // fibre classes
    const CLS = [['C', 0.2, 1.5, 0.5, 2, '#ffb04a', 'slow pain, warm, postganglionic'], ['B', 1, 3, 3, 15, '#7cffc9', 'preganglionic autonomic'], ['Aδ', 1, 5, 5, 30, '#ff6bd8', 'fast pain, cold'], ['Aγ', 3, 6, 15, 30, '#5ad8ff', 'γ-motor'], ['Aβ', 5, 12, 30, 70, '#b48cff', 'touch, pressure'], ['Aα', 12, 20, 70, 120, '#ffe066', 'proprioception, α-motor']];
    function drawClasses(W, Hh, t) {
      const x = 8, y = 8, w = W - 16, h = Hh - 16, L = { l: 46, r: 12, t: 28, b: 30 }, px = x + L.l, py = y + L.t, pw = w - L.l - L.r, ph = h - L.t - L.b;
      const lx = v => px + (Math.log10(v) - Math.log10(0.2)) / (Math.log10(25) - Math.log10(0.2)) * pw, ly = v => py + ph - (Math.log10(v) - Math.log10(0.3)) / (Math.log10(150) - Math.log10(0.3)) * ph;
      g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; draw.roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.stroke();
      g.fillStyle = '#d8f6ff'; g.font = '600 12px Inter,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Conduction velocity vs fibre diameter (log–log)', x + 10, y + 14);
      g.font = '10px "Share Tech Mono",monospace'; g.fillStyle = '#8fc4d6'; g.strokeStyle = 'rgba(57,225,255,.12)'; g.textAlign = 'right';
      [0.3, 1, 3, 10, 30, 100].forEach(v => { g.beginPath(); g.moveTo(px, ly(v)); g.lineTo(px + pw, ly(v)); g.stroke(); g.fillText(v, px - 4, ly(v)); }); g.textAlign = 'center';
      [0.2, 0.5, 1, 2, 5, 10, 20].forEach(v => { g.beginPath(); g.moveTo(lx(v), py); g.lineTo(lx(v), py + ph); g.stroke(); g.fillText(v, lx(v), py + ph + 10); });
      g.textAlign = 'right'; g.fillText('fibre diameter (µm)', px + pw, py + ph + 22); g.save(); g.translate(x + 10, py + ph / 2); g.rotate(-1.5708); g.textAlign = 'center'; g.fillText('velocity (m/s)', 0, 0); g.restore();
      g.strokeStyle = 'rgba(160,220,240,.5)'; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + ph); g.lineTo(px + pw, py + ph); g.stroke();
      // classes
      CLS.forEach((c, i) => { const a = lx(c[1]), b = lx(c[2]), t0 = ly(c[4]), b0 = ly(c[3]); g.fillStyle = c[5] + '30'; g.strokeStyle = c[5] + 'cc'; g.lineWidth = 1.4; draw.roundRect(g, a, t0, b - a, b0 - t0, 4); g.fill(); g.stroke(); draw.label(g, c[0], a + 4, t0 + 9, { size: 12, col: c[5], bold: true, align: 'left' }); });
      // theory curves
      g.lineWidth = 1.6; g.setLineDash([5, 4]); g.strokeStyle = '#ffffff'; g.beginPath(); for (let k = 0; k <= 40; k++) { const D = 0.7 * Math.pow(25 / 0.7, k / 40) * 1; const v = 6 * D, dd = D; if (v > 150) break; k ? g.lineTo(lx(dd), ly(v)) : g.moveTo(lx(dd), ly(v)); } g.stroke();
      g.strokeStyle = '#ffb04a'; g.beginPath(); for (let k = 0; k <= 40; k++) { const dd = 0.2 * Math.pow(25 / 0.2, k / 40), v = 0.5 * Math.pow(dd, 0.55); if (k) g.lineTo(lx(dd), ly(v)); else g.moveTo(lx(dd), ly(v)); } g.stroke(); g.setLineDash([]);
      draw.label(g, 'myelinated: v ≈ 6·D', lx(8), ly(50) + 2, { size: 10.5, col: '#ffffff', mono: true, bg: true, align: 'right' }); draw.label(g, 'unmyelinated: v ∝ √d', lx(5), ly(1.1), { size: 10.5, col: '#ffb04a', mono: true, bg: true, align: 'left' });
      // simulated points
      axs.forEach(ax => { const v = velo(ax); if (v == null || v <= 0) return; const dd = ax.kind === 'm' || ax.kind === 'p' ? S.d / 0.7 : S.d; g.fillStyle = ax.kind === 'u' ? '#ffb04a' : '#39e1ff'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(lx(dd), ly(v), 6, 0, 6.2832); g.fill(); g.stroke(); draw.label(g, (ax.kind === 'u' ? 'sim unmyelinated ' : 'sim myelinated ') + fmt(v, 1) + ' m/s', lx(dd) + 10, ly(v) + (ax.kind === 'u' ? -4 : 6), { size: 10.5, col: g.fillStyle, mono: true, bg: true, align: 'left' }); });
      g.restore();
    }
    rebuild();
    return {
      frame(dt, t) {
        const W = ctx.W(), Hh = ctx.H();
        if (dirty) rebuild();
        if (running) advance(Math.min(dt, 0.05) * S.speed * (S.view === 'classes' || S.view === 'node' ? 40 : 1)); else if (S.repeat) { idle += dt; if (idle > 1.4) fire(); }
        const hv = S.view;
        if (hv === 'node') { drawNode(W, Hh, t); }
        else if (hv === 'classes') { const ph = Math.round(Hh * 0.74); drawClasses(W, ph, t); const bw = Hh - ph - 10; g.save(); g.fillStyle = 'rgba(2,10,16,.0)'; g.restore(); CLS.forEach((c, i) => { const cols = W < 520 ? 2 : 3, cw = (W - 16) / cols, rx = 8 + (i % cols) * cw, ry = ph + 10 + Math.floor(i / cols) * Math.max(16, Math.min(22, bw / Math.ceil(6 / cols))); draw.label(g, c[0] + '  ' + c[1] + '–' + c[2] + ' µm  ' + c[3] + '–' + c[4] + ' m/s', rx, ry + 8, { size: 10, col: c[5], mono: true, align: 'left' }); }); }
        else {
          const bh = (Hh - 8) / 2, hasP = true;
          for (let a = 0; a < 2; a++) { const ax = axs[a], top = 4 + a * bh, ah = Math.min(112, bh * 0.45), tit = ax.kind === 'u' ? 'Unmyelinated axon (d = ' + S.d + ' µm)' : ax.kind === 'm' ? (S.view === 'block' ? 'Healthy myelinated control (d = ' + S.d + ' µm)' : 'Myelinated axon (d = ' + S.d + ' µm, D ≈ ' + fmt(S.d / 0.7, 1) + ' µm)') : 'Axon with demyelinated plaque'; 
            drawRow(ax, 8, top, W - 16, ah, tit, ax.kind === 'u' ? COL.u : ax.kind === 'm' ? COL.m : COL.p, t, velo(ax));
            (a ? plots.b : plots.a).draw(g, 8, top + ah + 2, W - 16, bh - ah - 6); }
        }
        const ua = axs[0], ub = axs[1], v0 = velo(ua), v1 = velo(ub), st = ax => { const v = velo(ax); return v != null ? fmt(v, v < 10 ? 2 : 1) + ' m/s' : (!running && ax.t1 != null ? 'BLOCK' : '…'); };
        rA.set(st(ua)); rB.set(st(ub)); rC.set('6 × D(µm) ≈ ' + fmt(6 * S.d / 0.7, 0) + ' m/s (myel.)'); rD.set(fmt(axs[0].net.len / 1000, 1) + ' / ' + fmt(axs[1].net.len / 1000, 1) + ' mm  ·  T = ' + fmt(S.T, 1) + ' °C');
      }
    };
  }
});

/* =====================================================================================
   MODULE 3: dendritic integration (59-compartment active neuron, interactive synapse placement)
   ===================================================================================== */
CELL.register({
  id: 'dendrite', group: 'Propagation and integration', title: 'Dendritic integration', level: 'advanced',
  summary: 'A 59-compartment conductance-based pyramidal neuron: click dendrites to place excitatory (AMPA+NMDA) and inhibitory (GABA-A) synapses, then watch spatial and temporal summation, shunting inhibition, AIS spike initiation, backpropagating APs, NMDA and Ca²⁺ dendritic spikes and the HCN (Ih) gradient.',
  refs: ['Kandel 6e ch.13, ch.25', 'Stuart, Spruston & Häusser, Dendrites (3e)', 'London & Häusser 2005', 'Major, Larkum & Schiller 2013', 'Larkum, Zhu & Sakmann 1999 (BAC firing)'],
  build(ctx) {
    const { g, ui, draw, util } = ctx, fmt = util.fmt, clamp = util.clamp;
    const S = { mode: 'E', timing: 'preset', stagger: 1, aisNa: 1, dendNa: 0.35, caF: 1, hf: 1, nmda: true, ecl: -70, mg: 1, speed: 30, repeat: true, probe: 0, show: true };
    const PHI = 1.8, H = 0.025, WIN = 160, NMAX = 40;
    let net = null, pnet = null, tab = CP.tables(PHI, H), tabP = CP.tables(PHI, 0.05), rest = null, prest = null, tms = 0, idle = 0, running = true, syns = [], dirty = true, dtN = 0, pushN = 0;
    let tFirst = null, nspk = 0, vprev = -65, run = { bap: false, inj: 0, injStart: 5, injEnd: 85 }, probeJobs = [], res = { solo: [], sum: null, comb: null, combE: null, done: true }, ro = {}, probeMemo = '';
    const plot = ctx.plot({ title: 'Membrane potential', series: [{ key: 's', label: 'soma', col: '#39e1ff', w: 2.2 }, { key: 'p', label: 'probe', col: '#ffb04a', w: 2 }, { key: 'a', label: 'AIS', col: '#ff6bd8', w: 1.4 }], yMin: -90, yMax: 50, yUnit: 'mV', xUnit: 'ms', win: WIN, lines: [{ y: -65, label: 'rest', col: '#6a8a98' }, { y: -55, label: 'threshold', col: '#ff6b6b' }] });
    const mkNet = (suppress) => { const n = CP.neuron({ aisNa: S.aisNa, dendNa: S.dendNa, caF: S.caF, hf: S.hf }); if (suppress) for (let i = 0; i < n.n; i++) { const k = n.cs[i].kind; if (k === 'soma' || k === 'ais' || k === 'axon') n.gna[i] = 0; } CP.calibrate(n, CP.tables(PHI, 0.5), -65); CP.settle(n, { phi: PHI }, 0.5); n.initGates(suppress ? tabP : tab); return n; };
    const snap = n => ({ V: Float64Array.from(n.V), m: Float64Array.from(n.m), h: Float64Array.from(n.h), nn: Float64Array.from(n.nn), q: Float64Array.from(n.q), cm: Float64Array.from(n.cm), cd: Float64Array.from(n.cd) });
    const restore = (n, r) => { n.V.set(r.V); n.m.set(r.m); n.h.set(r.h); n.nn.set(r.nn); n.q.set(r.q); n.cm.set(r.cm); n.cd.set(r.cd); n.inj.fill(0); };
    function rebuild() { net = mkNet(false); pnet = mkNet(true); rest = snap(net); prest = snap(pnet); dirty = false; if (S.probe >= net.n) S.probe = 0; fire(); }
    const synOpts = () => ({ mg: S.mg, ecl: S.ecl, nmda: S.nmda });
    /* ---------- synapse timing ---------- */
    function applyTiming() {
      if (S.timing === 'preset') return; const L = syns.slice().sort((a, b) => net.dist[a.c] - net.dist[b.c]);
      L.forEach((s, i) => { s.off = S.timing === 'sync' ? 0 : S.timing === 'out' ? i * S.stagger : S.timing === 'in' ? (L.length - 1 - i) * S.stagger : Math.random() * 20; });
    }
    function fire(o) {
      if (!net) return; restore(net, rest); applyTiming(); tms = 0; idle = 0; running = true; nspk = 0; tFirst.fill(-1); vprev = -65; plot.clear(); run = Object.assign({ bap: false, inj: 0, injStart: 5, injEnd: 85 }, o || {});
      probeJobs = []; res = { solo: [], sum: null, comb: null, combE: null, combAll: null, done: false };
      const E = syns.filter(s => s.type === 'E');
      probeJobs.push({ k: 'all', list: syns.slice() }); if (syns.some(s => s.type === 'I')) probeJobs.push({ k: 'e', list: E.slice() });
      E.slice(0, 26).forEach(s => probeJobs.push({ k: 'solo', list: [s] })); if (!syns.length) res.done = true;
    }
    tFirst = new Float32Array(120);
    function runProbe(job) {
      restore(pnet, prest); const l = job.list.map(s => ({ c: s.c, type: s.type, t0: 2 + s.off, w: 1 })), o = synOpts(); let pk = -99; const v0 = pnet.V[0];
      for (let t = 0; t < 70; t += 0.05) { CP.applySyn(pnet, l, t, o); pnet.step(0.05, tabP); if (pnet.V[0] > pk) pk = pnet.V[0]; }
      return pk - v0;
    }
    function pumpProbes() {
      let n = 0; while (probeJobs.length && n++ < 3) { const j = probeJobs.shift(), v = runProbe(j); if (j.k === 'all') res.combAll = v; else if (j.k === 'e') res.combE = v; else res.solo.push(v); }
      if (!probeJobs.length && !res.done) { res.done = true; res.sum = res.solo.reduce((a, b) => a + b, 0); const hasI = syns.some(s => s.type === 'I'); if (!hasI) res.combE = res.combAll; }
    }
    function advance(ms) {
      let left = ms, n = 0; const so = synOpts();
      while (left > 1e-7 && n++ < 3000 && running) {
        left -= H; if (S.mg !== undefined) { }
        CP.applySyn(net, syns.map ? synT : syns, tms, so);
        net.inj.fill(0); if (run.bap && tms >= 5 && tms < 6.5) net.inj[0] = 1500; if (run.inj && tms >= run.injStart && tms < run.injEnd) net.inj[0] = run.inj;
        net.step(H, tab); tms += H; pushN++;
        const v = net.V[0]; if (vprev < 0 && v >= 0) nspk++; vprev = v;
        for (let i = 0; i < net.n; i++) if (tFirst[i] < 0 && net.V[i] > -20 && tms > 1) tFirst[i] = tms;
        if (pushN % 4 === 0) plot.push(tms, { s: net.V[0], p: net.V[S.probe], a: net.V[3] });
        if (tms >= WIN) { running = false; idle = 0; }
      }
    }
    let synT = [];
    const rebuildSynT = () => { synT = syns.map(s => ({ c: s.c, type: s.type, t0: 5 + s.off, w: 1 })); };
    /* ---------- layout (virtual coordinates) ---------- */
    const VW = 340, VH = 560, VX0 = 130; let Pos = null;
    function polyPt(pts, f) { let tot = 0; const sl = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); sl.push(l); tot += l; } let d = f * tot, i = 0; while (i < sl.length - 1 && d > sl[i]) { d -= sl[i]; i++; } const u = d / (sl[i] || 1); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; }
    function layoutNeuron() {
      const n = net; Pos = { x: new Float64Array(n.n), y: new Float64Array(n.n), ax: new Float64Array(n.n), ay: new Float64Array(n.n) };
      const brIdx = nm => n.br.find(b => b.name === nm).idx;
      const place = (idx, pts) => idx.forEach((ci, k) => { const a = polyPt(pts, k / idx.length), b = polyPt(pts, (k + 1) / idx.length), m = polyPt(pts, (k + 0.5) / idx.length); Pos.x[ci] = m[0]; Pos.y[ci] = m[1]; Pos.ax[ci] = a[0]; Pos.ay[ci] = a[1]; Pos.bx = Pos.bx || new Float64Array(n.n); Pos.by = Pos.by || new Float64Array(n.n); Pos.bx[ci] = b[0]; Pos.by[ci] = b[1]; });
      place(brIdx('AIS'), [[300, 347], [300, 396]]); place(brIdx('Axon'), [[300, 396], [326, 450], [306, 545]]);
      const tr = brIdx('Apical trunk'); place(tr, [[300, 313], [296, 200], [300, 118]]);
      const o0 = [Pos.x[tr[4]], Pos.y[tr[4]]]; place(brIdx('Oblique branch'), [o0, [360, 212], [428, 190]]);
      place(brIdx('Tuft branch A'), [[300, 118], [250, 70], [192, 30]]); place(brIdx('Tuft branch B'), [[300, 118], [350, 70], [410, 30]]);
      place(brIdx('Basal dendrite 1'), [[288, 338], [232, 388], [152, 420]]); place(brIdx('Basal dendrite 2'), [[296, 344], [254, 440], [218, 522]]); place(brIdx('Basal dendrite 3'), [[312, 340], [380, 376], [458, 402]]);
      Pos.x[0] = 300; Pos.y[0] = 330;
    }
    /* ---------- controls ---------- */
    const sMode = ui.select('Click a dendrite to…', [['E', 'place excitatory synapse'], ['I', 'place inhibitory synapse'], ['P', 'move recording probe'], ['X', 'erase synapses']], S.mode, v => S.mode = v);
    ui.button('Fire synapses', () => { syns.length ? (S.timing === 'preset' ? 0 : 0, fire()) : 0; rebuildSynT(); fire(); });
    ui.button('Clear synapses', () => { syns = []; rebuildSynT(); fire(); });
    ui.button('Soma AP (bAP test)', () => { rebuildSynT(); fire({ bap: true }); });
    ui.button('Soma step −1000 pA (sag)', () => { rebuildSynT(); fire({ inj: -1000 }); });
    const sTim = ui.select('Timing of synapses', [['preset', 'as set by lesson'], ['sync', 'synchronous'], ['in', 'sequence: distal → proximal'], ['out', 'sequence: proximal → distal'], ['rand', 'random within 20 ms']], S.timing, v => { S.timing = v; rebuildSynT0(); });
    const sStag = ui.slider('Stagger between synapses', 0, 6, 0.25, S.stagger, v => { S.stagger = v; rebuildSynT0(); }, 'ms');
    function rebuildSynT0() { if (!net) return; applyTiming(); rebuildSynT(); }
    ui.heading('Channels and drugs');
    const tN = ui.toggle('NMDA receptors (off = APV)', S.nmda, v => { S.nmda = v; });
    const sAis = ui.slider('AIS Nav1.6 density', 0, 1.6, 0.05, S.aisNa, v => { S.aisNa = v; dirty = true; }, '×');
    const sDn = ui.slider('Dendritic Nav density', 0, 1.2, 0.05, S.dendNa, v => { S.dendNa = v; dirty = true; }, '×');
    const sCa = ui.slider('Dendritic Ca²⁺ channels', 0, 3, 0.1, S.caF, v => { S.caF = v; dirty = true; }, '×');
    const sHf = ui.slider('HCN (Ih) density', 0, 3, 0.1, S.hf, v => { S.hf = v; dirty = true; }, '×');
    const sEcl = ui.slider('E(Cl⁻)', -85, -50, 1, S.ecl, v => S.ecl = v, 'mV');
    const sMg = ui.slider('Extracellular Mg²⁺', 0, 2, 0.05, S.mg, v => S.mg = v, 'mM');
    const sSp = ui.slider('Slow motion', 5, 200, 5, S.speed, v => S.speed = v, 'ms/s');
    const tRep = ui.toggle('Repeat automatically', S.repeat, v => S.repeat = v), tShow = ui.toggle('Show channel distribution', S.show, v => S.show = v);
    const rSyn = ui.readout('Synapses (E / I)'), rV = ui.readout('Vm soma / probe'), rE = ui.readout('EPSP at soma: Σ solo → combined'), rI = ui.readout('With inhibition'), rS = ui.readout('Spikes / first to cross 0 mV'), rP = ui.readout('Probe site');
    ctx.text(`<p><b>Model.</b> A reconstructed-style layer-5 pyramidal cell: soma (20 µm), 6-compartment AIS, axon, 600 µm apical trunk with oblique branch and two tuft branches, three basal dendrites, 59 compartments with Hodgkin–Huxley-type Nav and Kv, a high-voltage Ca²⁺ channel in the distal apical tuft, and HCN (Ih) increasing exponentially with distance. The passive cable equation (see <i>Passive and cable properties</i>) is solved implicitly on the branching tree (Hines algorithm, Δt = 25 µs). Synapses are conductance changes: AMPA (τ<sub>r</sub> 0.2, τ<sub>d</sub> 2 ms, E = 0 mV), NMDA (τ<sub>r</sub> 2, τ<sub>d</sub> 60 ms, E = 0, Mg²⁺ block B(V) = 1/(1 + [Mg²⁺]/3.57·e<sup>−0.062V</sup>)), GABA<sub>A</sub> (τ<sub>r</sub> 0.5, τ<sub>d</sub> 8 ms, E<sub>Cl</sub> −70 mV). Each model synapse stands for a small cluster of release sites. Kinetics are scaled (φ = 1.8) so the somatic spike lasts ≈ 1 ms.</p>
<p><b>Concepts.</b> (1) <i>Cable filtering:</i> EPSPs shrink and slow with distance (a 20 mV local EPSP may be &lt; 1 mV at the soma). (2) <i>Summation:</i> synapses on different branches add roughly linearly; clustered inputs on one thin branch add <i>sublinearly</i> (driving-force reduction) unless NMDA receptors and voltage-gated channels turn them <i>supralinear</i> (NMDA spike, plateau of 50–100 ms). (3) <i>Inhibition:</i> GABA<sub>A</sub> synapses open Cl⁻ conductance; if placed on the path between an excitatory input and the soma they <i>shunt</i> the current (on-the-path inhibition, divisive), even if E<sub>Cl</sub> is slightly depolarised relative to rest. (4) <i>The AIS</i> (high Nav1.6 and Nav1.2 density, low threshold, ≈ 20–60 µm from the soma) is where the spike starts; it propagates into the axon (orthodromic) and back into the soma/dendrites (backpropagating AP, bAP, attenuated by the sparse dendritic Nav and Kv4.2 A-type K⁺ current). (5) <i>Coincidence:</i> a bAP arriving with distal input boosts a dendritic Ca²⁺ spike and causes burst firing (BAC firing). (6) <i>HCN channels</i> (Ih, E<sub>rev</sub> ≈ −30 mV, activated by hyperpolarisation, cAMP-sensitive) are most dense in distal apical dendrites: they lower input resistance, speed up decay of EPSPs and equalise temporal summation; a hyperpolarising current step shows a depolarising <i>sag</i>.</p>
<p><b>Using it.</b> Choose a mode, click on a dendrite to place synapses (red/yellow = excitatory, pink = inhibitory; tap again in Erase mode to remove), then press <b>Fire synapses</b>. The cyan trace is the soma, orange the probe (click “move recording probe”), pink the AIS. “Σ solo → combined” compares the sum of each synapse alone with all together (spike-free simulation).</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>NMDA receptor antagonists</b> (APV in the lab; ketamine, memantine clinically) remove NMDA spikes and plasticity; <b>benzodiazepines, barbiturates, zolpidem</b> increase GABA<sub>A</sub> inhibition (shunting); <b>ZD7288 and ivabradine</b> block HCN (ivabradine mainly HCN4 in the sinoatrial node); <b>lamotrigine</b> enhances dendritic Ih (HCN1) while also blocking Nav; <b>SCN1A</b> (Nav1.1 in interneurons) loss causes Dravet syndrome; <b>SCN2A/SCN8A</b> gain-of-function lead to early epileptic encephalopathy; <b>KCND2</b> (Kv4.2) loss and <b>HCN1</b> mutations cause dendritic hyperexcitability and epilepsy; fragile X (FMR1) and Alzheimer’s disease (Aβ oligomers) are linked to abnormal spines and dendritic integration; local anaesthetics block axonal and AIS Nav; schizophrenia models implicate NMDA hypofunction on interneurons.</div>`);
    rebuild(); layoutNeuron(); rebuildSynT();
    /* ---------- lesson helpers ---------- */
    const B = nm => net.br.find(b => b.name === nm).idx;
    const setUI = o => { Object.assign(S, o); if (o.nmda != null) tN.set(o.nmda, true); if (o.aisNa != null) sAis.set(o.aisNa, true); if (o.dendNa != null) sDn.set(o.dendNa, true); if (o.caF != null) sCa.set(o.caF, true); if (o.hf != null) sHf.set(o.hf, true); if (o.ecl != null) sEcl.set(o.ecl, true); if (o.mg != null) sMg.set(o.mg, true); if (o.timing != null) sTim.set(o.timing, true); if (o.speed != null) sSp.set(o.speed, true); };
    const BASE = { nmda: true, aisNa: 1, dendNa: 0.35, caF: 1, hf: 1, ecl: -70, mg: 1, timing: 'preset', speed: 30 };
    function lesson(o, list, probe, runO) { setUI(Object.assign({}, BASE, o)); syns = list.map(s => ({ c: s[0], type: s[1] || 'E', off: s[2] || 0 })); S.probe = probe; if (dirty) { net = null; rebuild(); } rebuildSynT(); fire(runO); }
    const cl = (idx, ks, off0, dOff, type) => ks.map((k, i) => [idx[k], type || 'E', (off0 || 0) + i * (dOff || 0)]);
    ctx.steps([
      { t: 'The neuron as a computer', d: 'Inputs arrive on <b>dendrites</b> (tuft, apical trunk, oblique and basal branches, thousands of spines each), are filtered by the passive and active properties of the tree, and summed. The <b>axon initial segment (AIS, pink)</b>, ≈ 30 µm from the soma and packed with Nav1.6/1.2, decides whether a spike is fired. The colour of the cell shows Vm (dark = rest, gold = spike). Orange dots show Nav density, violet dots HCN density, mint dots Ca²⁺ channels: <b>Nav is dense in the AIS, Ih rises toward the distal tuft</b>.', enter() { lesson({}, [], B('Tuft branch A')[5]); } },
      { t: 'Distal EPSPs are attenuated', d: 'One excitatory synapse at the far end of the tuft (≈ 830 µm from the soma). Locally the EPSP is large (orange, ≈ 8 mV, fast), but the cable filters it: at the soma (cyan) it is smaller by &gt; 20-fold and slower (steady-state attenuation e<sup>−x/λ</sup>, plus the capacitive low-pass filtering seen in the Cable lesson). Passive summation of distal inputs alone would never fire the cell, which is why dendrites have active conductances.', enter() { lesson({}, [[B('Tuft branch A')[5], 'E', 0]], B('Tuft branch A')[5]); } },
      { t: 'Temporal summation', d: 'Three EPSPs at the same basal site, 4 ms apart. Because the membrane time constant (τ ≈ 10–12 ms) is longer than the interval, each EPSP rides on the decaying tail of the previous one: <b>temporal summation</b>. Larger τ (more Rm, fewer open channels such as Ih) widens the integration window. Increase HCN density (Ih shortens EPSPs) and see the summation shrink.', enter() { const b = B('Basal dendrite 1'); lesson({}, [[b[3], 'E', 0], [b[3], 'E', 4], [b[3], 'E', 8]], b[3]); } },
      { t: 'Spatial summation across branches', d: 'Three synchronous EPSPs on three <b>different</b> basal dendrites. Each is local to its branch (low shared depolarisation, little reduction in driving force), so the somatic EPSP is close to the <b>linear sum</b> of the three solo EPSPs (see the readout, ratio ≈ 1). Different branches act as semi-independent integration units.', enter() { lesson({}, [[B('Basal dendrite 1')[4], 'E', 0], [B('Basal dendrite 2')[4], 'E', 0], [B('Basal dendrite 3')[4], 'E', 0]], 0); } },
      { t: 'Sublinear summation on one branch', d: 'Six synapses clustered on one thin basal branch, NMDA receptors blocked (APV). The branch has high input resistance, so each EPSP is big locally; as the local Vm approaches the AMPA reversal potential (0 mV) the <b>driving force falls</b> and synaptic currents saturate: the combined EPSP is <b>smaller than the sum</b> of the six solo EPSPs. Adding inputs on the same branch yields diminishing returns unless active channels help.', enter() { const b = B('Basal dendrite 1'); lesson({ nmda: false }, cl(b, [2, 3, 4, 2, 3, 4], 0, 0.2), b[3]); } },
      { t: 'Shunting (on-the-path) inhibition', d: 'Four excitatory synapses at the end of a basal dendrite plus one GABA<sub>A</sub> synapse (pink) <i>between</i> them and the soma. GABA<sub>A</sub> opens Cl<sup>−</sup> channels (≈ 3 nS), a <b>shunt</b>: current from the excitatory site leaks out before reaching the soma, so the EPSP is divisively reduced (readout “With inhibition”). Even with E<sub>Cl</sub> = −62 mV (slightly depolarising relative to Vrest −65 mV), the inhibitory effect remains; E<sub>Cl</sub> of −55 mV or above (immature neurons, low KCC2) would be excitatory below threshold. Move the E<sub>Cl</sub> slider.', enter() { const b = B('Basal dendrite 1'); lesson({}, [[b[4], 'E', 0], [b[4], 'E', 0.1], [b[4], 'E', 0.2], [b[4], 'E', 0.3], [b[2], 'I', 0]], b[4]); } },
      { t: 'The AIS starts the spike', d: 'Twenty synchronous inputs spread over the basal tree depolarise the soma and AIS. The <b>first compartment to cross 0 mV is in the AIS</b> (readout “first to cross”), 0.1–0.3 ms before the soma: its Nav channels (≈ 30–50× the somatic density, with Nav1.6 and a hyperpolarised activation V<sub>½</sub>) give the lowest threshold. The spike then runs down the axon and back into the soma and dendrites. Reduce the <i>AIS Nav1.6 density</i> to 0.3 × to see the cell need a stronger input or fail to fire (e.g. SCN8A loss, AIS plasticity after activity).', enter() { const all = [].concat(B('Basal dendrite 1'), B('Basal dendrite 2'), B('Basal dendrite 3')); lesson({}, Array.from({ length: 20 }, (_, i) => [all[(i * 2 + 1) % all.length], 'E', 0]), 3); } },
      { t: 'Backpropagating action potential', d: 'A somatic spike (here evoked by a 1.5 ms current pulse) invades the apical dendrite, but <b>declines with distance</b>: ≈ +30 mV at the soma, ≈ 0 mV at 135 µm and roughly −40 mV at 580 µm (compare probe and soma). Sparse dendritic Nav (≈ 10–20 mS/cm²) and Kv4.2 A-type K⁺ channels limit it. The bAP signals the output to dendritic synapses (for spike-timing-dependent plasticity: it relieves the Mg²⁺ block of NMDARs) and opens dendritic Ca²⁺ channels. Raise the <i>dendritic Nav density</i> to see better invasion (and eventual dendritic spikes).', enter() { lesson({}, [], B('Apical trunk')[11], { bap: true }); } },
      { t: 'NMDA spikes in a thin branch', d: 'Eight clustered inputs on the oblique branch: the AMPA depolarisation relieves the Mg²⁺ block of <b>NMDA receptors</b> (Ca²⁺-permeable), whose glutamate-gated current (τ<sub>d</sub> ≈ 60 ms) grows regeneratively: a local <b>NMDA spike</b>, a plateau of tens of ms of ≈ −30 mV, much larger than with APV (toggle the NMDA switch). Branches become <b>supralinear</b> coincidence detectors (“two-layer neuron”, Poirazi 2003; Schiller 2000); the plateau also lets Ca²⁺ enter and induces plasticity. Little of it reaches the soma passively.', enter() { const b = B('Oblique branch'); lesson({}, Array.from({ length: 8 }, (_, i) => [b[1 + (i % 4)], 'E', i * 0.2]), b[3]); } },
      { t: 'Dendritic Ca²⁺ spikes and BAC firing', d: 'Five synapses on the apical tuft (weak alone, producing only a ≈ 12 mV local EPSP) arrive 3 ms after a backpropagating AP (soma pulse). The bAP and the EPSP coincide in the tuft: voltage-gated Ca²⁺ channels (L-/T-/R-type) open, giving a <b>Ca²⁺ plateau</b> in the orange trace, ≈ 15 mV above the response to either input alone (try toggling: bAP alone and tuft input alone are both much smaller). In layer-5 neurons this <b>backpropagation-activated Ca²⁺ spike (BAC firing; Larkum 1999)</b> signals coincidence of top-down (tuft) input and local firing and can trigger a burst. Set Ca²⁺ channels to 0 × to abolish it.', enter() { const b = B('Tuft branch A'); lesson({}, cl(b, [1, 2, 3, 4, 5], 3, 0.2), b[3], { bap: true }); } },
      { t: 'HCN channels and the Ih sag', d: 'A −1000 pA current step at the soma hyperpolarises the cell; as <b>HCN channels</b> (Ih, E<sub>rev</sub> ≈ −30 mV) activate with a slow time constant (≈ 50 ms) the voltage <b>sags back</b> toward rest, and at the end of the step there is a rebound depolarisation. HCN density rises ≈ 60-fold along the apical dendrite (violet dots grow toward the tuft); it lowers distal input resistance, speeds EPSP decay and makes temporal summation location-independent. Set HCN density to 0 (ZD7288) to remove the sag; cAMP (e.g. via noradrenaline α2 or dopamine D1 receptors, PKA) shifts HCN activation.', enter() { lesson({}, [], B('Apical trunk')[8], { inj: -1000 }); } },
      { t: 'Your turn', d: 'Build your own experiment. Select a mode (E, I, probe, erase), click dendrites to place synapses, choose a timing (synchronous or sequences) and press <b>Fire</b>. Try: a distal→proximal sequence versus proximal→distal at 1–3 ms stagger (direction selectivity as in retinal starburst cells arises from this kind of cable and active-conductance asymmetry); blocking Ih, APV, raising Mg²⁺ to 2 mM; adding inhibition near the soma versus on the dendrite; setting dendritic Nav to 0.', enter() { lesson({}, [], 0); } }
    ]);
    /* ---------- interaction ---------- */
    let sx = 1, ox = 0, oy = 0;
    function nearest(px, py) { let best = -1, bd = 1e9; for (let i = 0; i < net.n; i++) { const x = ox + (Pos.x[i] - VX0) * sx, y = oy + Pos.y[i] * sx, d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = i; } } return bd < Math.max(26, 18 * sx * 1.6) ? best : -1; }
    ctx.onClick((x, y) => {
      if (!net || y > sceneBottom) return; const c = nearest(x, y); if (c < 0) return;
      if (S.mode === 'P') S.probe = c;
      else if (S.mode === 'X') syns = syns.filter(s => s.c !== c);
      else if (syns.length < NMAX) { syns.push({ c, type: S.mode, off: 0 }); }
      if (S.timing === 'preset' && S.mode !== 'P' && S.mode !== 'X') S.timing = 'sync', sTim.set('sync', true); rebuildSynT0(); fire(run);
    });
    let sceneBottom = 1e9;
    /* ---------- drawing ---------- */
    const dc = d => PC.ramp((d + 80) / 120);
    function drawScene(W, Hs, t) {
      sx = Math.min(W / VW, Hs / VH); ox = (W - VW * sx) / 2; oy = (Hs - VH * sx) / 2; const th = (d) => Math.max(1.6, d * 1.5 * Math.max(0.6, sx));
      g.lineCap = 'round';
      // tree
      for (let i = 1; i < net.n; i++) { const k = net.cs[i].kind, w = th(net.d[i]) * (k === 'ais' ? 1.5 : 1); g.strokeStyle = 'rgba(8,24,34,.9)'; g.lineWidth = w + 3; g.beginPath(); g.moveTo(ox + (Pos.ax[i] - VX0) * sx, oy + Pos.ay[i] * sx); g.lineTo(ox + (Pos.bx[i] - VX0) * sx, oy + Pos.by[i] * sx); g.stroke(); g.strokeStyle = dc(net.V[i]); g.lineWidth = w; g.stroke(); }
      // soma
      const sxp = ox + (300 - VX0) * sx, syp = oy + 330 * sx, sr = 17 * sx; g.fillStyle = dc(net.V[0]); g.strokeStyle = '#8fd8f0'; g.lineWidth = 1.5; g.beginPath(); g.arc(sxp, syp, sr, 0, 6.2832); g.fill(); g.stroke();
      // channel distribution
      if (S.show) for (let i = 1; i < net.n; i++) { const x = ox + (Pos.x[i] - VX0) * sx, y = oy + Pos.y[i] * sx, a = net.cs[i].kind; if (net.gna[i] > 0) { const dd = net.gna[i] / (0.01 * net.A[i]); const r = clamp(Math.sqrt(dd / 3200) * 4.2 * sx + 0.5, 0.7, 4.2 * sx + 0.5); g.fillStyle = '#ffb04a'; g.globalAlpha = a === 'axon' ? 0.45 : 0.9; g.beginPath(); g.arc(x - (6 * sx + 1), y, r, 0, 6.2832); g.fill(); }
        if (net.gh[i] > 0) { const dd = net.gh[i] / (0.01 * net.A[i]); const r = clamp(Math.sqrt(dd / 4) * 3.6 * sx, 0.5, 3.8 * sx); g.fillStyle = '#b48cff'; g.globalAlpha = 0.9; g.beginPath(); g.arc(x + 6 * sx + 1, y, r, 0, 6.2832); g.fill(); }
        if (net.gca[i] > 0) { g.fillStyle = '#7cffc9'; g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y + 6 * sx + 1, 2 * sx + 0.8, 0, 6.2832); g.fill(); } g.globalAlpha = 1; }
      // labels
      const lab = (txt, vx, vy, col, al) => draw.label(g, txt, ox + (vx - VX0) * sx, oy + vy * sx, { size: Math.max(10, 11 * sx), col, bold: true, bg: true, align: al || 'center' });
      lab('Distal tuft', 300, 10, '#c4e8f4'); lab('Apical trunk', 330, 205, '#c4e8f4', 'left'); lab('Oblique', 438, 175, '#c4e8f4', 'left'); lab('Basal dendrites', 168, 462, '#c4e8f4'); lab('Soma', 340, 332, '#ffffff', 'left'); lab('AIS (Nav1.6)', 332, 372, '#ff6bd8', 'left'); lab('Axon', 340, 470, '#c4e8f4', 'left');
      // AIS highlight ring
      g.strokeStyle = '#ff6bd8'; g.setLineDash([3, 3]); g.lineWidth = 1.3; g.beginPath(); g.arc(ox + (300 - VX0) * sx, oy + 372 * sx, 22 * sx, 0, 6.2832); g.stroke(); g.setLineDash([]);
      // synapses
      for (let k = 0; k < syns.length; k++) { const s = syns[k], i = s.c, x = ox + (Pos.x[i] - VX0) * sx, y = oy + Pos.y[i] * sx, ex = s.type === 'E', ang = (i * 2.399) % 6.2832, rr = 11 * sx + 4, bx = x + Math.cos(ang) * rr, by = y + Math.sin(ang) * rr, act = tms - 5 - s.off, on = act > 0 && act < 14;
        g.strokeStyle = ex ? '#ffe066' : '#ff6bd8'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke();
        g.fillStyle = on ? (ex ? '#fff6b0' : '#ffb0ec') : (ex ? '#c89a14' : '#b5388f'); g.beginPath(); g.arc(bx, by, 4.2 * Math.max(0.8, sx) + (on ? 2 * Math.sin(act * 1.2) : 0), 0, 6.2832); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke();
        if (on && act < 6) draw.ion(g, bx + (x - bx) * act / 6, by + (y - by) * act / 6, ex ? 'glu' : 'gaba', 3.4); }
      // probe marker
      const pi = S.probe, px = ox + (Pos.x[pi] - VX0) * sx, py = oy + Pos.y[pi] * sx; g.strokeStyle = '#ffb04a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py - 14); g.lineTo(px - 6, py - 22); g.lineTo(px + 6, py - 22); g.closePath(); g.fillStyle = '#ffb04a'; g.fill();
      // legend
      const lx = 10, ly = 12; draw.label(g, 'Vm colour: −80 mV', lx, ly, { size: 10, col: '#7fb2c4', mono: true, align: 'left' }); const gr = g.createLinearGradient(lx + 118, 0, lx + 200, 0); gr.addColorStop(0, PC.ramp(0)); gr.addColorStop(0.5, PC.ramp(0.55)); gr.addColorStop(1, PC.ramp(1)); g.fillStyle = gr; g.fillRect(lx + 108, ly - 4, 70, 8); draw.label(g, '+40', lx + 184, ly, { size: 10, col: '#7fb2c4', mono: true, align: 'left' });
      const lg = [['#ffb04a', 'Nav density'], ['#b48cff', 'HCN (Ih)'], ['#7cffc9', 'Ca²⁺ channel'], ['#ffe066', 'excitatory synapse'], ['#ff6bd8', 'inhibitory synapse']]; lg.forEach((e, i) => { g.fillStyle = e[0]; g.beginPath(); g.arc(lx + 5, ly + 24 + i * 16, 4, 0, 6.2832); g.fill(); draw.label(g, e[1], lx + 14, ly + 24 + i * 16, { size: 10, col: '#c4e8f4', mono: true, align: 'left' }); });
      draw.label(g, 't ' + fmt(tms, 1) + ' ms', W - 8, 12, { size: 11, col: '#7fb2c4', mono: true, align: 'right' }); draw.label(g, 'Soma ' + fmt(net.V[0], 1) + ' mV', W - 8, 28, { size: 12, col: '#39e1ff', mono: true, bold: true, align: 'right' });
      draw.label(g, 'probe ' + fmt(net.V[S.probe], 1) + ' mV', W - 8, 44, { size: 11, col: '#ffb04a', mono: true, bold: true, align: 'right' });
      const hint = S.mode === 'E' ? 'tap a dendrite to add an EXCITATORY synapse' : S.mode === 'I' ? 'tap a dendrite to add an INHIBITORY synapse' : S.mode === 'P' ? 'tap to move the recording probe' : 'tap a site to erase its synapses'; draw.label(g, hint, W / 2, Hs - 8, { size: 10.5, col: '#9fd8ee', mono: true, bg: true });
    }
    return {
      frame(dt, t) {
        const W = ctx.W(), Hh = ctx.H();
        if (dirty) { rebuild(); }
        if (running) advance(Math.min(dt, 0.05) * S.speed); else if (S.repeat) { idle += dt; if (idle > 1.3) fire(run); }
        pumpProbes();
        const ph = clamp(Math.round(Hh * (Hh < 600 ? 0.34 : 0.28)), 120, 260), Hs = Hh - ph - 6; sceneBottom = Hs;
        drawScene(W, Hs, t); plot.draw(g, 8, Hs + 2, W - 16, ph);
        const nE = syns.filter(s => s.type === 'E').length, nI = syns.length - nE; rSyn.set(nE + ' / ' + nI); rV.set(fmt(net.V[0], 1) + ' / ' + fmt(net.V[S.probe], 1) + ' mV'); rP.set(net.cs[S.probe].kind + ', ' + Math.round(net.dist[S.probe]) + ' µm from soma');
        if (res.done && res.combAll != null) { const sum = res.sum || 0, cE = res.combE != null ? res.combE : res.combAll; const ratio = sum > 0.01 ? cE / sum : null; rE.set(fmt(sum, 2) + ' → ' + fmt(cE, 2) + ' mV' + (ratio != null ? ' (' + fmt(ratio * 100, 0) + ' %' + (ratio > 1.12 ? ', supralinear' : ratio < 0.88 ? ', sublinear' : ', ≈ linear') + ')' : '')); rI.set(syns.some(s => s.type === 'I') ? fmt(res.combAll, 2) + ' mV (' + fmt(cE > 0.01 ? (res.combAll - cE) / cE * 100 : 0, 0) + ' % vs E alone)' : 'no inhibitory synapse'); } else { rE.set(probeJobs.length ? 'computing…' : '—'); rI.set('—'); }
        let best = -1, bt = 1e9; for (let i = 0; i < net.n; i++) if (tFirst[i] > 0 && tFirst[i] < bt) { bt = tFirst[i]; best = i; }
        rS.set(nspk + (best >= 0 ? '  ·  ' + net.cs[best].kind + ' @ ' + fmt(bt, 1) + ' ms' : ''));
      }
    };
  }
});
