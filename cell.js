/* Cell lab framework: full-screen canvas-2D lessons on subcellular neuroscience.
   API: window.CELL.register({id, group, title, level, summary, refs, build(ctx){ return {frame(dt,t){}, dispose(){}, resize(w,h){}} }})
   See CELL_GUIDE.md for the module-writing guide. Modules live in cell-<topic>.js. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const TAU = Math.PI * 2;
const SPECIES = {
  na: ['#ffb04a', 'Na⁺'], k: ['#b48cff', 'K⁺'], ca: ['#7cffc9', 'Ca²⁺'], cl: ['#5ad8ff', 'Cl⁻'], mg: ['#e0e0e0', 'Mg²⁺'],
  glu: ['#ffe066', 'Glu'], gaba: ['#ff6bd8', 'GABA'], atp: ['#ffd24a', 'ATP'], h: ['#ff8a8a', 'H⁺'], camp: ['#ffa8d8', 'cAMP'],
  gly: ['#c0a8ff', 'Gly'], ach: ['#8affb0', 'ACh'], da: ['#ff9a6a', 'DA'], adp: ['#d9b13a', 'ADP'], pi: ['#ff7a7a', 'Pi'], gtp: ['#ffd24a', 'GTP']
};
const CELL = { mods: [], cur: null, dpr: 1, util: { clamp, lerp, smooth, TAU } };
window.CELL = CELL;

/* ---------------- utilities ---------------- */
CELL.util.rand = (a = 0, b = 1) => a + Math.random() * (b - a);
CELL.util.gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
CELL.util.poisson = lam => { if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * CELL.util.gauss())); const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; };
CELL.util.ease = smooth;
CELL.util.fmt = (v, d = 1) => (Math.abs(v) < 0.05 * Math.pow(10, -d + 1) ? 0 : v).toFixed(d).replace('-', '\u2212');
const niceTicks = (lo, hi, n) => {
  const span = hi - lo || 1, raw = span / Math.max(1, n), mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
  const st = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, out = [];
  for (let v = Math.ceil(lo / st) * st; v <= hi + st * 1e-6; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
  return { ticks: out, step: st };
};
const dec = st => st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(st) - 1e-9));
CELL.util.niceTicks = niceTicks;

/* ---------------- simulation helpers ---------------- */
const sim = {};
sim.rk4 = (f, y, t, dt) => {
  const n = y.length, add = (a, b, k) => a.map((v, i) => v + b[i] * k);
  const k1 = f(t, y), k2 = f(t + dt / 2, add(y, k1, dt / 2)), k3 = f(t + dt / 2, add(y, k2, dt / 2)), k4 = f(t + dt, add(y, k3, dt));
  const o = new Array(n); for (let i = 0; i < n; i++) o[i] = y[i] + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); return o;
};
sim.nernst = (z, cout, cin, T = 37) => 8.314462 * (T + 273.15) / (z * 96485.33) * Math.log(cout / cin) * 1000;
// GHK voltage equation for monovalent ions: ions = [{P, z:+1|-1, o, i}] (concentrations mM, P any units) -> mV
sim.ghk = (ions, T = 37) => {
  let num = 0, den = 0;
  ions.forEach(s => { if (s.z > 0) { num += s.P * s.o; den += s.P * s.i; } else { num += s.P * s.i; den += s.P * s.o; } });
  return 8.314462 * (T + 273.15) / 96485.33 * Math.log(num / den) * 1000;
};
// GHK current equation (any valence): returns flux-proportional current (P in arbitrary units, V in mV, conc in mM; outward positive)
sim.ghkI = (z, P, V, co, ci, T = 37) => {
  const F = 96485.33, R = 8.314462, Tk = T + 273.15, Vv = V / 1000, xi = z * F * Vv / (R * Tk);
  if (Math.abs(xi) < 1e-6) return P * z * F * (ci - co);
  return P * z * z * Vv * F * F / (R * Tk) * (ci - co * Math.exp(-xi)) / (1 - Math.exp(-xi));
};
// Hodgkin-Huxley squid giant axon, modern sign convention (rest -65 mV), 6.3 C reference, Q10 = 3
const HH = { gNa: 120, gK: 36, gL: 0.3, ENa: 50, EK: -77, EL: -54.387, Cm: 1, T0: 6.3, Q10: 3 };
const vtrap = (x, y) => Math.abs(x / y) < 1e-6 ? y * (1 - x / y / 2) : x / (1 - Math.exp(-x / y));
HH.rates = (V, T = 6.3) => {
  const phi = Math.pow(HH.Q10, (T - HH.T0) / 10);
  const an = 0.01 * vtrap(V + 55, 10) * phi, bn = 0.125 * Math.exp(-(V + 65) / 80) * phi;
  const am = 0.1 * vtrap(V + 40, 10) * phi, bm = 4 * Math.exp(-(V + 65) / 18) * phi;
  const ah = 0.07 * Math.exp(-(V + 65) / 20) * phi, bh = 1 / (1 + Math.exp(-(V + 35) / 10)) * phi;
  return { phi, an, bn, am, bm, ah, bh, ninf: an / (an + bn), minf: am / (am + bm), hinf: ah / (ah + bh), taun: 1 / (an + bn), taum: 1 / (am + bm), tauh: 1 / (ah + bh) };
};
HH.init = (V = -65, T = 6.3) => { const r = HH.rates(V, T); return [V, r.minf, r.hinf, r.ninf]; };
// opts: {ttx, tea, gNa, gK, ENa, EK, EL, gL} overrides. y = [V, m, h, n]; I in uA/cm2; time in ms
HH.currents = (y, opts = {}) => {
  const [V, m, h, n] = y, gNa = opts.ttx ? 0 : (opts.gNa ?? HH.gNa) * m * m * m * h, gK = opts.tea ? 0 : (opts.gK ?? HH.gK) * n * n * n * n, gL = opts.gL ?? HH.gL;
  const ENa = opts.ENa ?? HH.ENa, EK = opts.EK ?? HH.EK, EL = opts.EL ?? HH.EL;
  return { gNa, gK, gL, INa: gNa * (V - ENa), IK: gK * (V - EK), IL: gL * (V - EL), ENa, EK, EL };
};
HH.deriv = (y, I, T, opts = {}) => {
  const r = HH.rates(y[0], T), c = HH.currents(y, opts);
  return [(I - c.INa - c.IK - c.IL) / HH.Cm, r.am * (1 - y[1]) - r.bm * y[1], r.ah * (1 - y[2]) - r.bh * y[2], r.an * (1 - y[3]) - r.bn * y[3]];
};
// advance y in place by dt ms with constant current I (uA/cm2) at temperature T (C)
HH.step = (y, I, dt, T = 6.3, opts = {}) => {
  const phi = Math.pow(HH.Q10, (T - HH.T0) / 10), nsub = Math.max(1, Math.ceil(dt * phi / 0.02)), h = dt / nsub;
  let s = y; for (let i = 0; i < nsub; i++) s = sim.rk4((t, v) => HH.deriv(v, I, T, opts), s, 0, h);
  for (let i = 0; i < 4; i++) y[i] = s[i]; return y;
};
sim.hh = HH;
CELL.sim = sim;

/* ---------------- drawing helpers ---------------- */
const draw = {};
const sprites = {};
const rr = (g, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
draw.roundRect = rr;
draw.ion = (g, x, y, species, r = 8) => {
  const sp = typeof species === 'string' ? (SPECIES[species] || ['#fff', species]) : species, col = sp.col || sp[0], sym = String(sp.sym ?? sp[1] ?? ""), d = CELL.dpr;
  const key = col + sym + Math.round(r * d * 2);
  let s = sprites[key];
  if (!s) {
    const R = r * 2.4, sz = Math.ceil(R * 2 * d), c = document.createElement('canvas'); c.width = c.height = sz; const q = c.getContext('2d'); q.scale(d, d);
    const cx = sz / d / 2, gr = q.createRadialGradient(cx, cx, r * 0.4, cx, cx, R); gr.addColorStop(0, col + '88'); gr.addColorStop(1, col + '00'); q.fillStyle = gr; q.fillRect(0, 0, sz / d, sz / d);
    const b = q.createRadialGradient(cx - r * 0.3, cx - r * 0.3, r * 0.1, cx, cx, r); b.addColorStop(0, '#ffffff'); b.addColorStop(0.35, col); b.addColorStop(1, col + 'cc');
    q.fillStyle = b; q.beginPath(); q.arc(cx, cx, r, 0, TAU); q.fill(); q.lineWidth = 1; q.strokeStyle = 'rgba(255,255,255,.55)'; q.stroke();
    if (r >= 5.5 && sym.trim()) { q.fillStyle = '#04141c'; q.textAlign = 'center'; q.textBaseline = 'middle'; const fs = Math.max(6, r * (sym.length > 3 ? 0.62 : sym.length > 2 ? 0.8 : 0.95)); q.font = '600 ' + fs + 'px Inter,system-ui,sans-serif'; q.fillText(sym, cx, cx + 0.5); }
    s = sprites[key] = { c, w: sz / d };
  }
  g.drawImage(s.c, x - s.w / 2, y - s.w / 2, s.w, s.w);
};
draw.ionColor = sp => (SPECIES[sp] || ['#fff'])[0];
draw.ionSymbol = sp => (SPECIES[sp] || [0, sp])[1];
draw.arrow = (g, x1, y1, x2, y2, col = '#39e1ff', lw = 2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), hl = 6 + lw * 1.5; g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 - Math.cos(a) * hl * 0.7, y2 - Math.sin(a) * hl * 0.7); g.stroke();
  g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - Math.cos(a - 0.4) * hl, y2 - Math.sin(a - 0.4) * hl); g.lineTo(x2 - Math.cos(a + 0.4) * hl, y2 - Math.sin(a + 0.4) * hl); g.closePath(); g.fill(); g.restore();
};
// opts: {size, col, align, baseline, bg (pill), mono, bold, alpha, lh}
draw.label = (g, text, x, y, o = {}) => {
  const size = o.size || 12, lines = String(text).split('\n'), lh = o.lh || size * 1.25; g.save();
  g.font = (o.bold ? '600 ' : '500 ') + size + 'px ' + (o.mono ? "'Share Tech Mono',ui-monospace,monospace" : 'Inter,system-ui,sans-serif');
  g.textAlign = o.align || 'center'; g.textBaseline = o.baseline || 'middle'; if (o.alpha != null) g.globalAlpha = o.alpha;
  const y0 = y - (lines.length - 1) * lh / 2;
  if (o.bg) { let w = 0; lines.forEach(l => w = Math.max(w, g.measureText(l).width)); const bx = o.align === 'left' ? x - 5 : o.align === 'right' ? x - w - 5 : x - w / 2 - 5; g.fillStyle = typeof o.bg === 'string' ? o.bg : 'rgba(2,12,18,.78)'; rr(g, bx, y0 - lh / 2 - 2, w + 10, lines.length * lh + 4, 5); g.fill(); }
  g.fillStyle = o.col || '#d8f6ff'; lines.forEach((l, i) => g.fillText(l, x, y0 + i * lh)); g.restore();
};
draw.vesicle = (g, x, y, r, fill = '#ffe066', o = {}) => {
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = (o.fillAlpha != null ? fill + Math.round(o.fillAlpha * 255).toString(16).padStart(2, '0') : fill + '40'); g.fill();
  g.lineWidth = Math.max(2, r * 0.18); g.strokeStyle = '#6fb7d0'; g.stroke(); g.lineWidth = 1; g.strokeStyle = '#2a4a5a'; g.beginPath(); g.arc(x, y, r - g.lineWidth * 2.2, 0, TAU); g.stroke();
  if (o.dots) { const n = o.dots; for (let i = 0; i < n; i++) { const a = i * 2.4 + (o.t || 0) * 0.6, d = r * 0.5 * Math.sqrt((i + 0.5) / n); g.fillStyle = fill; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(1.4, r * 0.11), 0, TAU); g.fill(); } }
  g.restore();
};
// Phospholipid bilayer. (x,y) top-left, w wide, h total thickness. opts {t, gaps:[[cx, halfWidth],...], shade, above, below, labels, spacing}
draw.membrane = (g, x, y, w, h, o = {}) => {
  const t = o.t || 0, sp = o.spacing || 9, hr = Math.min(4.4, h / 7), n = Math.floor(w / sp), gaps = o.gaps || [];
  g.save();
  if (o.shade) {
    const a = o.above || 160, b = o.below || 160; let gr = g.createLinearGradient(0, y - a, 0, y); gr.addColorStop(0, 'rgba(57,225,255,0)'); gr.addColorStop(1, 'rgba(57,225,255,.07)'); g.fillStyle = gr; g.fillRect(x, y - a, w, a);
    gr = g.createLinearGradient(0, y + h, 0, y + h + b); gr.addColorStop(0, 'rgba(255,176,74,.07)'); gr.addColorStop(1, 'rgba(255,176,74,0)'); g.fillStyle = gr; g.fillRect(x, y + h, w, b);
  }
  g.fillStyle = 'rgba(42,74,90,.28)'; g.fillRect(x, y + hr * 1.6, w, h - hr * 3.2);
  const skip = cx => { for (let k = 0; k < gaps.length; k++) if (Math.abs(cx - gaps[k][0]) < gaps[k][1]) return true; return false; };
  g.lineWidth = 1.3; g.strokeStyle = '#3f6f84'; g.lineCap = 'round'; g.beginPath();
  const pts = [];
  for (let i = 0; i < n; i++) {
    const cx = x + sp * (i + 0.5); if (skip(cx)) continue;
    const dx = Math.sin(t * 1.2 + i * 2.3) * 0.5, dy = Math.sin(t * 1.5 + i * 1.9) * 0.7, dy2 = Math.sin(t * 1.4 + i * 3.1) * 0.7;
    const hy1 = y + hr + dy, hy2 = y + h - hr + dy2;
    pts.push([cx + dx, hy1, cx - dx, hy2]);
    g.moveTo(cx + dx - 1.6, hy1 + hr); g.quadraticCurveTo(cx + dx - 2.4, y + h * 0.3, cx - 1.6, y + h / 2 - 0.5);
    g.moveTo(cx + dx + 1.6, hy1 + hr); g.quadraticCurveTo(cx + dx + 2.4, y + h * 0.3, cx + 1.6, y + h / 2 - 0.5);
    g.moveTo(cx - dx - 1.6, hy2 - hr); g.quadraticCurveTo(cx - dx - 2.4, y + h * 0.7, cx - 1.6, y + h / 2 + 0.5);
    g.moveTo(cx - dx + 1.6, hy2 - hr); g.quadraticCurveTo(cx - dx + 2.4, y + h * 0.7, cx + 1.6, y + h / 2 + 0.5);
  }
  g.stroke(); g.fillStyle = '#6fb7d0'; g.strokeStyle = '#a8e0f2'; g.lineWidth = 0.8;
  g.beginPath(); pts.forEach(p => { g.moveTo(p[0] + hr, p[1]); g.arc(p[0], p[1], hr, 0, TAU); g.moveTo(p[2] + hr, p[3]); g.arc(p[2], p[3], hr, 0, TAU); }); g.fill(); g.stroke();
  if (o.labels) { draw.label(g, 'EXTRACELLULAR', x + 10, y - 14, { size: 10, align: 'left', col: '#5ad8ff', mono: true, alpha: 0.8 }); draw.label(g, 'CYTOPLASM', x + 10, y + h + 14, { size: 10, align: 'left', col: '#ffb04a', mono: true, alpha: 0.8 }); }
  g.restore();
};

// generic pore-type channel drawn about the local origin (membrane centre line), th = bilayer thickness
function poreChannel(g, t, c) {
  const th = c.th, gx = c.gap / 2, lw = c.lw, y0 = -th / 2 - c.eo, y1 = th / 2 + c.ei, ves = c.ves || 0;
  for (const sg of [-1, 1]) {
    g.save(); g.scale(sg, 1);
    const xo = gx + lw, gr = g.createLinearGradient(gx, 0, xo, 0); gr.addColorStop(0, c.col + 'ff'); gr.addColorStop(1, c.col + 'bb');
    g.beginPath(); g.moveTo(gx + ves, y0); g.lineTo(xo, y0 + 2); g.quadraticCurveTo(xo + 1.5, y0 + 2, xo + 1.5, y0 + 6); g.lineTo(xo + 1.5, y1 - 4); g.quadraticCurveTo(xo + 1.5, y1, xo - 2, y1); g.lineTo(gx + 1, y1);
    g.lineTo(gx, th / 2 - 6); g.lineTo(gx, th / 2 - 22); g.lineTo(gx - (c.filter === false ? 0 : 2), -th / 2 + 12); g.lineTo(gx - (c.filter === false ? 0 : 2), -th / 2 + 5); g.lineTo(gx + ves * 0.5, -th / 2 - 2); g.closePath();
    g.fillStyle = gr; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineJoin = 'round'; g.stroke();
    // alpha-helix hint
    g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.18)'; g.beginPath(); for (let k = 0; k < 4; k++) { const yy = -th / 2 + 4 + k * (th - 8) / 3; g.moveTo(gx + 3, yy); g.lineTo(xo - 2, yy + 2.5); } g.stroke();
    if (c.sensors) {
      const sx = xo - 5.5, sy = lerp(5, -6, c.s4), sh = 15;
      g.fillStyle = '#ffe9a0'; rr(g, sx - 2.4, sy - sh / 2, 4.8, sh, 2); g.fill(); g.strokeStyle = '#8a6a10'; g.lineWidth = 0.7; g.stroke();
      g.strokeStyle = '#6a4a00'; g.lineWidth = 1; g.beginPath(); for (let k = -1; k <= 1; k++) { g.moveTo(sx - 1.4, sy + k * 4.2); g.lineTo(sx + 1.4, sy + k * 4.2); g.moveTo(sx, sy + k * 4.2 - 1.4); g.lineTo(sx, sy + k * 4.2 + 1.4); } g.stroke();
    }
    g.restore();
  }
  // activation gate bars at the cytoplasmic mouth
  if (c.gate != null) {
    const len = gx * (1 - clamp(c.gate, 0, 1)) + 1.2; g.fillStyle = '#f4f8ff'; g.strokeStyle = '#1a3040'; g.lineWidth = 0.8;
    for (const sg of [-1, 1]) { g.beginPath(); rr(g, sg > 0 ? gx - len : -gx, th / 2 - 5.5, len, 3.4, 1.4); g.fill(); g.stroke(); }
  }
  // selectivity filter marks
  if (c.sel) { g.fillStyle = c.sel; for (const sg of [-1, 1]) { g.beginPath(); g.arc(sg * (gx - 0.5), -th / 2 + 8.5, 1.6, 0, TAU); g.fill(); } }
  // inactivation ball and chain
  if (c.ball != null) {
    const p = clamp(c.ball, 0, 1), ax = gx + lw * 0.55, ay = y1, fx = gx + lw + 11 + Math.sin(t * 2.1) * 3, fy = y1 + 17 + Math.cos(t * 1.7) * 2.2, px = 0, py = th / 2 + 4.5;
    const bx = lerp(fx, px, smooth(p)), by = lerp(fy, py, smooth(p));
    g.strokeStyle = '#ffd0a0'; g.lineWidth = 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(lerp(ax + 14, ax + 2, p), y1 + 20 + 4 * (1 - p), bx, by); g.stroke();
    const bg = g.createRadialGradient(bx - 1.5, by - 1.5, 0.5, bx, by, 6); bg.addColorStop(0, '#fff3dc'); bg.addColorStop(1, '#e8a060'); g.fillStyle = bg; g.beginPath(); g.arc(bx, by, 5.2, 0, TAU); g.fill(); g.lineWidth = 0.8; g.strokeStyle = '#7a4a20'; g.stroke();
  }
  // polyamine / Mg block
  if (c.block) { g.globalAlpha = clamp(c.block, 0, 1); draw.ion(g, 0, th / 2 - 8, c.blockSp || 'mg', 5); g.globalAlpha = 1; }
  // cytoplasmic domains
  if (c.cyto === 'ring') {
    g.fillStyle = c.col + '88'; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.2; rr(g, -gx - lw - 6, y1 + 1, 2 * (gx + lw) + 12, 20, 9); g.fill(); g.stroke();
    g.fillStyle = 'rgba(4,20,30,.85)'; rr(g, -gx - lw + 4, y1 + 5, 2 * (gx + lw) - 8, 12, 5); g.fill();
    g.fillStyle = '#ff9a9a'; g.font = '600 7px Inter,sans-serif'; g.textAlign = 'center'; g.fillText('Ca bowl', 0, y1 + 12.5);
    const n = c.ca || 0; for (let i = 0; i < n; i++) draw.ion(g, -gx - lw + 3 + i * 8.5, y1 + 24 + Math.sin(t * 3 + i) * 1.5, 'ca', 4.2);
  } else if (c.cyto === 'cnbd') {
    for (const sg of [-1, 1]) { g.fillStyle = c.col + '99'; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(sg * (gx + lw * 0.7), y1 + 8, lw * 0.62, 8, 0, 0, TAU); g.fill(); g.stroke(); }
    if (c.camp) { draw.ion(g, gx + lw * 0.7, y1 + 8, 'camp', 5); draw.ion(g, -gx - lw * 0.7, y1 + 8, 'camp', 5); }
  }
}
function ligandGated(g, t, c) {
  const th = c.th, open = c.open, gap = lerp(2.4, 10, open), gx = gap / 2, lw = c.lw, bound = c.bound;
  const topY = -th / 2 - 24;
  for (const sg of [-1, 1]) {
    g.save(); g.scale(sg, 1);
    const xo = gx + lw, gr = g.createLinearGradient(gx, 0, xo, 0); gr.addColorStop(0, c.col + 'ff'); gr.addColorStop(1, c.col + 'aa');
    g.beginPath(); g.moveTo(gx + 3, topY + 4); g.lineTo(xo + 4, topY + 4); g.quadraticCurveTo(xo + 8, topY + 8, xo + 3, -th / 2 + 4); g.lineTo(xo + 1, th / 2 - 2); g.quadraticCurveTo(xo + 1, th / 2 + 8, xo - 3, th / 2 + 9); g.lineTo(gx + 1, th / 2 + 9);
    g.lineTo(gx, th / 2 - 4); g.lineTo(gx, -th / 2 + 4); g.lineTo(gx + 4, topY + 18); g.closePath(); g.fillStyle = gr; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineJoin = 'round'; g.stroke();
    // ligand-binding clamshell
    const cx = xo + 1, cy = topY - 2, r = 8.5, ca = bound ? 0.2 : 0.75; g.lineWidth = 4.5; g.strokeStyle = bound ? c.col : c.col + 'aa'; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2 + ca - 0.2, Math.PI * 1.5 - ca - 0.2 - 0.3); g.stroke();
    g.restore();
  }
  if (bound) { const sp = c.ligand; draw.ion(g, -(gx + lw + 1), topY - 2, sp, 5.6); draw.ion(g, gx + lw + 1, topY - 2, sp, 5.6); if (c.gly) { draw.ion(g, -(gx + lw) + 8, topY + 8, 'gly', 4.2); draw.ion(g, gx + lw - 8, topY + 8, 'gly', 4.2); } }
  if (c.mg) { g.globalAlpha = c.mg; draw.ion(g, 0, -th / 2 + 9, 'mg', 5.2); g.globalAlpha = 1; }
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '600 8px Inter,sans-serif'; g.textAlign = 'center'; g.fillText('', 0, 0);
}
function gpcr(g, t, c) {
  const th = c.th, act = c.act, n = 7, step = 7.4, x0 = -step * 3;
  for (let i = 0; i < n; i++) {
    g.save(); const hx = x0 + i * step, tilt = i === 5 ? act * 0.5 : i === 4 ? act * 0.12 : 0; g.translate(hx, -th / 2 - 3); g.rotate(tilt);
    const gr = g.createLinearGradient(-3, 0, 3, 0); gr.addColorStop(0, '#8be07a'); gr.addColorStop(1, '#3f9a3a'); g.fillStyle = gr; rr(g, -3.1, 0, 6.2, th + 6, 3); g.fill(); g.lineWidth = 0.9; g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke();
    g.restore();
  }
  g.strokeStyle = '#69c85a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, -th / 2 - 3); for (let i = 0; i < n - 1; i++) { const a = x0 + i * step, b = a + step; if (i % 2 === 0) g.quadraticCurveTo((a + b) / 2, -th / 2 - 15, b, -th / 2 - 3); else g.moveTo(b, -th / 2 - 3); } g.stroke();
  g.beginPath(); for (let i = 1; i < n - 1; i += 2) { const a = x0 + i * step, b = a + step; g.moveTo(a, th / 2 + 3); g.quadraticCurveTo((a + b) / 2, th / 2 + 12, b, th / 2 + 3); } g.stroke();
  if (c.bound) draw.ion(g, 0, -th / 2 - 4, c.ligand || 'da', 5.5);
  // heterotrimeric G protein
  const d = c.diss, ay = th / 2 + 19;
  const ax = lerp(-12, -34, d), ayy = ay + d * 8, bx = lerp(14, 40, d), by = ay + d * 2;
  g.strokeStyle = '#8aa8b8'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(ax - 4, ayy - 9); g.quadraticCurveTo(ax - 9 - d * 4, th / 2 + 4, ax - 6 - d * 4, th / 2 - 1); g.moveTo(bx + 4, by - 8); g.quadraticCurveTo(bx + 8, th / 2 + 5, bx + 5, th / 2 - 1); g.stroke();
  g.fillStyle = '#e6a84a'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.2; g.beginPath(); g.arc(ax, ayy, 11, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#4a8ae0'; g.beginPath(); g.ellipse(bx, by, 12, 8.5, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#04141c'; g.font = '700 11px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('α', ax, ayy + 0.5); g.fillText('βγ', bx, by + 0.5);
  g.fillStyle = act > 0.5 ? '#ffd24a' : '#9ab8c8'; g.font = '600 8px Inter,sans-serif'; g.fillText(act > 0.5 ? 'GTP' : 'GDP', ax, ayy + 17);
}
function pumpBody(g, t, c) {
  const th = c.th, o = clamp(c.open, -1, 1), inw = Math.max(0, -o), outw = Math.max(0, o), w = c.w, col = c.col;
  const top = -th / 2 - 9, bot = th / 2 + (c.domains ? 12 : 8);
  const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, col + 'dd'); gr.addColorStop(0.5, col + 'ff'); gr.addColorStop(1, col + 'cc');
  g.beginPath(); g.moveTo(-w + 4, top + 4); g.quadraticCurveTo(-w, top, -w + 6, top); g.lineTo(w - 6, top); g.quadraticCurveTo(w, top, w - 4, top + 4); g.lineTo(w, th / 2 - 2); g.lineTo(w - 3, bot); g.lineTo(-w + 3, bot); g.lineTo(-w, th / 2 - 2); g.closePath();
  g.fillStyle = gr; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineJoin = 'round'; g.stroke();
  // central cavity
  const cw = 5.5, apex = 2;
  g.fillStyle = 'rgba(3,16,24,.92)'; g.beginPath();
  g.moveTo(-cw * 0.7, -th * 0.12); g.lineTo(cw * 0.7, -th * 0.12);
  g.lineTo(lerp(cw * 0.7, cw * 2.1, outw), lerp(-th * 0.12, top - 0.5, outw)); g.lineTo(lerp(-cw * 0.7, -cw * 2.1, outw), lerp(-th * 0.12, top - 0.5, outw)); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-cw * 0.7, th * 0.12); g.lineTo(cw * 0.7, th * 0.12);
  g.lineTo(lerp(cw * 0.7, cw * 2.3, inw), lerp(th * 0.12, bot + 0.5, inw)); g.lineTo(lerp(-cw * 0.7, -cw * 2.3, inw), lerp(th * 0.12, bot + 0.5, inw)); g.closePath(); g.fill();
  g.fillRect(-cw * 0.7, -th * 0.12 - apex, cw * 1.4, th * 0.24 + apex * 2);
  if (c.domains) {
    g.fillStyle = col + 'aa'; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(-w * 0.55, bot + 5, w * 0.42, 7, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.ellipse(w * 0.55, bot + 5, w * 0.42, 7, 0, 0, TAU); g.fill(); g.stroke();
    draw.label(g, 'N', -w * 0.55, bot + 5, { size: 8, col: '#1a2a10', bold: true }); draw.label(g, 'P', w * 0.55, bot + 5, { size: 8, col: '#1a2a10', bold: true });
    if (c.phos) draw.ion(g, w * 0.55, bot + 5, 'pi', 4.2);
  }
  const cargo = c.cargo; if (cargo) {
    const slots = [[-3.5, -2], [3.5, -2], [0, 4], [0, -7], [0, 9]]; let i = 0;
    (cargo.na || 0) > 0 && [0, 1, 2].slice(0, cargo.na).forEach(k => { const s = slots[k]; draw.ion(g, s[0], s[1], 'na', 3.7); i++; });
    (cargo.k || 0) > 0 && [0, 1].slice(0, cargo.k).forEach(k => { const s = [[-3, 0], [3, 0]][k]; draw.ion(g, s[0], s[1], 'k', 3.7); });
    (cargo.ca || 0) > 0 && draw.ion(g, 0, 0, 'ca', 4);
  }
}
CELL.PUMP_W = 24;

const KINDS = {
  nav: { col: '#d9664a', lw: 13, gap: 9, eo: 9, ei: 9, ves: 3, sensors: true, ball: true, gate: true },
  kv: { col: '#8a74e0', lw: 13, gap: 9, eo: 9, ei: 9, ves: 2, sensors: true, gate: true, sel: '#e8d8ff' },
  kir: { col: '#a888ff', lw: 10, gap: 8, eo: 8, ei: 8, ves: 2, always: true },
  cav: { col: '#2fc4a0', lw: 14, gap: 9, eo: 9, ei: 9, ves: 3, sensors: true, gate: true, sel: '#ff7a7a' },
  hcn: { col: '#d49a4a', lw: 13, gap: 9, eo: 9, ei: 9, ves: 2, sensors: true, gate: true, cyto: 'cnbd', inv: true },
  kca: { col: '#8f8be0', lw: 13, gap: 9, eo: 9, ei: 9, ves: 2, gate: true, cyto: 'ring', sel: '#e8d8ff' }
};
const LIG = { ampa: ['#d4a24c', 'glu', 0], nmda: ['#e07a9a', 'glu', 1], gabaa: ['#d65ac0', 'gaba', 0], glyr: ['#9a8af0', 'gly', 0], nachr: ['#4ab0e0', 'ach', 0] };
const STATE_DEF = {
  closed: { gate: 0, s4: 0, plug: 0 }, open: { gate: 1, s4: 1, plug: 0 }, inactivated: { gate: 1, s4: 1, plug: 1 }, deactivated: { gate: 0, s4: 0, plug: 1 }
};
/* channel(g, x, y, kind, state, t, opts): (x,y) centre of the bilayer. opts {th (bilayer thickness, default 34), scale, gate/open 0..1, s4 0..1, plug 0..1, bound, camp, ca, block, mg, gly, diss, act, ligand, cargo, phos, alpha}
   kinds: nav kv kir cav hcn kca (voltage/Ca gated), ampa nmda gabaa glyr nachr (ligand gated), gpcr, pump (Na/K ATPase), ncx. */
draw.channel = (g, x, y, kind, state, t = 0, o = {}) => {
  const th = o.th || 34, sc = o.scale || 1; g.save(); g.translate(x, y); g.scale(sc, sc); if (o.alpha != null) g.globalAlpha = o.alpha;
  if (KINDS[kind]) {
    const k = KINDS[kind], sd = STATE_DEF[state] || STATE_DEF.closed;
    let gate = o.gate ?? o.open ?? (k.always ? 1 : sd.gate), s4 = o.s4 ?? sd.s4, plug = o.plug ?? sd.plug;
    if (k.inv) { if (o.gate == null && o.open == null) gate = state === 'open' ? 1 : 0; if (o.s4 == null) s4 = 1 - gate; }
    if (kind === 'kca') { s4 = 0; if (o.gate == null && o.open == null) gate = state === 'open' ? 1 : 0; }
    poreChannel(g, t, { ...k, th, gate: k.gate ? gate : null, s4, ball: k.ball ? plug : null, sensors: k.sensors && kind !== 'kca', block: o.block, ca: o.ca, camp: o.camp, cyto: k.cyto });
  } else if (LIG[kind]) {
    const L = LIG[kind], st = state || 'closed', open = o.open ?? (st === 'open' || st === 'blocked' ? 1 : 0), bound = o.bound ?? (st !== 'closed');
    ligandGated(g, t, { th, col: L[0], ligand: L[1], lw: 12, open, bound, mg: o.mg ?? (kind === 'nmda' && st === 'blocked' ? 1 : 0), gly: o.gly ?? (kind === 'nmda' && bound) });
  } else if (kind === 'gpcr') {
    const st = state || 'inactive', act = o.act ?? (st === 'inactive' ? 0 : 1), diss = o.diss ?? (st === 'diss' ? 1 : 0);
    gpcr(g, t, { th, act, diss, bound: o.bound ?? (st !== 'inactive'), ligand: o.ligand });
  } else if (kind === 'pump' || kind === 'ncx') {
    const m = { e1: -1, e1p: 0, e2p: 1, e2: 0, in: -1, out: 1 };
    pumpBody(g, t, { th, col: kind === 'pump' ? '#e0c040' : '#e0885a', w: kind === 'pump' ? 24 : 19, open: o.open ?? (m[state] ?? 0), domains: kind === 'pump', phos: o.phos ?? (state === 'e1p' || state === 'e2p'), cargo: o.cargo });
  }
  g.restore();
};

/* ---------------- oscilloscope plot ---------------- */
// opts {series:[{key,label,col}], win (x-span), xUnit, yUnit, yMin, yMax (omit to autoscale), title, lines:[{y,label,col}], decimals}
CELL.plot = opts => {
  const o = Object.assign({ win: 20, xUnit: 'ms', yUnit: '', series: [] }, opts), buf = []; let lo = null, hi = null, tNow = 0, tStart = null;
  const api = {
    push(t, vals) { if (tStart == null) tStart = t; tNow = t; buf.push({ t, v: vals }); const cut = t - o.win * 1.02; let i = 0; while (i < buf.length - 1 && buf[i + 1].t < cut) i++; if (i > 0) buf.splice(0, i); },
    clear() { buf.length = 0; lo = hi = null; tStart = null; },
    set(k, v) { o[k] = v; },
    draw(g, x, y, w, h) {
      const small = w < 260 || h < 110, L = small ? 36 : 46, R = 8, Tp = o.title ? 17 : 8, B = 18, px = x + L, py = y + Tp, pw = w - L - R, ph = h - Tp - B;
      g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; rr(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.lineWidth = 1; g.stroke();
      const t0 = tStart == null ? tNow - o.win : Math.max(tStart, tNow - o.win), t1 = t0 + o.win;
      let ymin = o.yMin, ymax = o.yMax;
      if (ymin == null || ymax == null) {
        let a = Infinity, b = -Infinity; for (const p of buf) for (const s of o.series) { const v = p.v[s.key]; if (v == null || isNaN(v)) continue; if (v < a) a = v; if (v > b) b = v; }
        if (o.yMin != null) a = o.yMin; if (o.yMax != null) b = o.yMax;
        if (!isFinite(a)) { a = 0; b = 1; } if (b - a < 1e-9) { a -= 0.5; b += 0.5; } const pad = (b - a) * 0.1; a -= pad; b += pad;
        if (lo == null) { lo = a; hi = b; } else { lo = a < lo ? a : lerp(lo, a, 0.02); hi = b > hi ? b : lerp(hi, b, 0.02); }
        ymin = o.yMin ?? lo; ymax = o.yMax ?? hi;
      }
      const X = t => px + (t - t0) / o.win * pw, Y = v => py + ph - (v - ymin) / (ymax - ymin) * ph;
      g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
      g.lineWidth = 1; const yt = niceTicks(ymin, ymax, Math.max(2, ph / 34)), xt = niceTicks(t0, t1, Math.max(2, pw / 70));
      g.strokeStyle = 'rgba(57,225,255,.10)'; g.beginPath(); yt.ticks.forEach(v => { g.moveTo(px, Math.round(Y(v)) + 0.5); g.lineTo(px + pw, Math.round(Y(v)) + 0.5); }); xt.ticks.forEach(v => { g.moveTo(Math.round(X(v)) + 0.5, py); g.lineTo(Math.round(X(v)) + 0.5, py + ph); }); g.stroke();
      (o.lines || []).forEach(l => { const yy = Y(l.y); g.strokeStyle = l.col || 'rgba(255,255,255,.4)'; g.setLineDash([4, 4]); g.globalAlpha = 0.7; g.beginPath(); g.moveTo(px, yy); g.lineTo(px + pw, yy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; if (l.label) draw.label(g, l.label, px + pw - 3, yy - 6 < py + 5 ? yy + 7 : yy - 6, { size: 9, align: 'right', col: l.col || '#9ab', mono: true }); });
      const step = Math.max(1, Math.floor(buf.length / (pw * 1.3)));
      o.series.forEach(s => {
        g.strokeStyle = s.col; g.lineWidth = s.w || 1.8; g.lineJoin = 'round'; g.shadowColor = s.col; g.shadowBlur = 0; g.beginPath(); let st = false;
        for (let i = 0; i < buf.length; i += step) { const v = buf[i].v[s.key]; if (v == null || isNaN(v)) { st = false; continue; } const xx = X(buf[i].t), yy = Y(v); if (!st) { g.moveTo(xx, yy); st = true; } else g.lineTo(xx, yy); }
        g.stroke();
      });
      g.restore();
      g.strokeStyle = 'rgba(160,220,240,.5)'; g.beginPath(); g.moveTo(px + 0.5, py); g.lineTo(px + 0.5, py + ph + 0.5); g.lineTo(px + pw, py + ph + 0.5); g.stroke();
      const d = o.decimals != null ? o.decimals : dec(yt.step), xd = dec(xt.step);
      g.fillStyle = '#8fc4d6'; g.font = '10px "Share Tech Mono",monospace'; g.textAlign = 'right'; g.textBaseline = 'middle';
      yt.ticks.forEach(v => { const yy = Y(v); if (yy > py - 2 && yy < py + ph + 2) g.fillText(v.toFixed(d).replace('-', '\u2212'), px - 4, yy); });
      g.textAlign = 'center'; g.textBaseline = 'top'; xt.ticks.forEach(v => { const xx = X(v); if (xx > px + 8 && xx < px + pw - 8) g.fillText(v.toFixed(xd), xx, py + ph + 4); });
      g.textAlign = 'right'; g.fillText(o.xUnit, px + pw, py + ph + 4 + (small ? 0 : 0));
      if (o.yUnit) { g.save(); g.translate(x + 9, py + ph / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8fc4d6'; g.fillText(o.yUnit, 0, 0); g.restore(); }
      // legend with live values
      const last = buf[buf.length - 1]; let lx = px + 6;
      if (o.title) { g.fillStyle = '#d8f6ff'; g.font = '600 11px Inter,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(o.title, x + 8, y + 9); lx = x + 14 + g.measureText(o.title).width + 8; }
      g.font = '10px "Share Tech Mono",monospace'; g.textBaseline = 'middle'; g.textAlign = 'left';
      o.series.forEach(s => { if (!s.label) return; const v = last && last.v[s.key], txt = s.label + (v != null && !isNaN(v) ? ' ' + v.toFixed(Math.max(0, d + 1 > 3 ? 3 : d + (Math.abs(v) < 10 ? 1 : 0))).replace('-', '\u2212') : ''); const ww = g.measureText(txt).width + 14; if (lx + ww > x + w - 6) return; g.fillStyle = s.col; g.fillRect(lx, y + 6, 8, 3); g.fillStyle = '#c4e8f4'; g.fillText(txt, lx + 11, y + 9); lx += ww + 6; });
      g.restore();
    }
  };
  return api;
};

/* ---------------- DOM / CSS ---------------- */
const css = `
#cell{position:fixed;inset:0;z-index:7;display:flex;flex-direction:column;background:radial-gradient(ellipse at 50% 30%,#06202d 0,#02080e 75%);color:var(--ink,#d8f6ff);font:14px/1.5 Inter,system-ui,sans-serif}
#cell[hidden]{display:none}
.cl-h{display:flex;align-items:center;gap:12px;padding:8px 14px;border-bottom:1px solid rgba(57,225,255,.25);background:rgba(3,14,22,.9);min-height:54px}
.cl-h .cl-t{flex:1;min-width:0}.cl-h small{display:block;font:11px var(--mono,monospace);color:#39e1ff;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cl-h h2{margin:0;font:600 18px/1.2 Inter,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff}
.cl-b{background:rgba(57,225,255,.06);border:1px solid rgba(57,225,255,.28);color:#c4eefa;height:34px;padding:0 12px;cursor:pointer;font:500 12.5px Inter,sans-serif;border-radius:4px;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.cl-b:hover{border-color:#39e1ff;color:#fff}.cl-b:focus-visible{outline:2px solid #39e1ff;outline-offset:1px}
.cl-b[aria-pressed=true]{background:rgba(57,225,255,.22);border-color:#39e1ff;color:#fff;box-shadow:0 0 12px rgba(57,225,255,.3) inset}
#clX{width:38px;padding:0;justify-content:center;font-size:20px}
#clMods{display:none}
.cl-body{flex:1;min-height:0;display:grid;grid-template-columns:236px minmax(0,1fr) 372px}
.cl-list{border-right:1px solid rgba(57,225,255,.18);display:flex;flex-direction:column;min-height:0;background:rgba(2,10,16,.6)}
.cl-list input{margin:10px;height:34px;background:rgba(57,225,255,.05);border:1px solid rgba(57,225,255,.28);color:#fff;padding:0 10px;font:13px Inter,sans-serif;border-radius:4px}
.cl-list input:focus{outline:none;border-color:#39e1ff}
#clItems{overflow:auto;flex:1;padding:0 8px 16px;scrollbar-width:thin;scrollbar-color:#0e6f8c transparent}
.cl-g{font:11px var(--mono,monospace);color:#39e1ff;letter-spacing:.08em;text-transform:uppercase;margin:14px 4px 4px}
.cl-i{display:flex;align-items:center;gap:6px;width:100%;text-align:left;background:none;border:0;border-left:2px solid transparent;color:#bfe6f2;padding:6px 8px;cursor:pointer;font:13px/1.3 Inter,sans-serif;border-radius:0 4px 4px 0}
.cl-i:hover{background:rgba(57,225,255,.08);color:#fff}.cl-i[aria-current=true]{background:rgba(57,225,255,.14);border-left-color:#39e1ff;color:#fff}
.cl-i .tk{margin-left:auto;color:#7cffc9;font-size:12px;opacity:0}.cl-i.done .tk{opacity:1}.cl-i .adv{font:9px var(--mono,monospace);color:#ffb04a;border:1px solid #ffb04a66;padding:0 3px;border-radius:3px}
.cl-stage{position:relative;min-width:0;min-height:0;overflow:hidden}
.cl-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.cl-panel{border-left:1px solid rgba(57,225,255,.18);overflow:auto;padding:14px 16px 24px;background:rgba(2,10,16,.72);scrollbar-width:thin;scrollbar-color:#0e6f8c transparent;min-height:0}
.cl-panel h3{margin:0 0 6px;font:11px var(--mono,monospace);color:#39e1ff;letter-spacing:.1em;text-transform:uppercase;font-weight:400}
.cl-panel #clStW,.cl-panel #clCtlW,.cl-panel #clTxW{margin-top:18px}
.cl-sum{margin:0 0 4px;color:#d8f6ff}.cl-refs{font:11px var(--mono,monospace);color:#7fb2c4}
.cl-row{display:flex;align-items:center;gap:10px;margin:6px 0;font-size:12.5px;color:#bfe6f2}
.cl-row>span{flex:0 0 auto;min-width:92px}.cl-row .v{flex:0 0 auto;min-width:64px;text-align:right;font:12px var(--mono,monospace);color:#39e1ff}
.cl-row input[type=range]{flex:1;min-width:60px;accent-color:#39e1ff;height:24px}
.cl-row select{flex:1;height:32px;background:#06202c;color:#d8f6ff;border:1px solid rgba(57,225,255,.28);border-radius:4px;padding:0 6px;font:12.5px Inter,sans-serif}
.cl-row.ro .v{flex:1;text-align:left;min-width:0}
.cl-btns{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.cl-steps .ctl{display:flex;gap:6px;align-items:center;margin-bottom:6px}.cl-steps .ctl .n{margin-left:auto;font:12px var(--mono,monospace);color:#7fb2c4}
.cl-bar{height:3px;background:rgba(57,225,255,.15);margin:4px 0 8px;border-radius:2px;overflow:hidden}.cl-bar i{display:block;height:100%;width:0;background:#39e1ff;box-shadow:0 0 8px #39e1ff}
.cl-steps ol{list-style:none;margin:0;padding:0}
.cl-steps li{border-left:2px solid rgba(57,225,255,.2);padding:5px 0 5px 10px;margin:2px 0;cursor:pointer;color:#8fb8c8;font-size:13px}
.cl-steps li:hover{color:#fff}.cl-steps li.on{border-left-color:#39e1ff;color:#fff;background:linear-gradient(90deg,rgba(57,225,255,.1),transparent)}
.cl-steps li .d{display:none;margin-top:4px;color:#cfeaf4;font-size:13px;cursor:default}.cl-steps li.on .d{display:block}
.cl-steps li b{font-weight:600}.cl-steps li .k{font:11px var(--mono,monospace);color:#39e1ff;margin-right:6px}
.cl-text{font-size:13px;color:#cfeaf4}.cl-text p{margin:0 0 8px}.cl-text b,.cl-sum b{color:#fff}.cl-text .clin{border-left:3px solid #ffb04a;padding:4px 0 4px 10px;margin:8px 0;background:rgba(255,176,74,.07)}.cl-text .eq{font:12px var(--mono,monospace);color:#39e1ff}
.cl-text .clin b:first-child{color:#ffb04a}
#clDrawerBk{display:none}
@media (max-width:900px){
 .cl-body{display:flex;flex-direction:column}
 .cl-stage{flex:0 0 46vh;min-height:250px;max-height:60vh}
 .cl-panel{flex:1;border-left:0;border-top:1px solid rgba(57,225,255,.25);padding:12px 14px 40px}
 #clMods{display:inline-flex}
 .cl-list{position:absolute;z-index:3;left:0;top:54px;bottom:0;width:min(84vw,320px);transform:translateX(-102%);transition:transform .25s;background:rgba(2,10,16,.98);box-shadow:8px 0 30px rgba(0,0,0,.6)}
 #cell.lopen .cl-list{transform:none}
 .cl-h h2{font-size:15px}
 .cl-b{height:40px}.cl-row input[type=range]{height:32px}
}`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
const root = document.createElement('div'); root.id = 'cell'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Cell lab');
root.innerHTML = `<header class="cl-h"><button class="cl-b" id="clMods" type="button" aria-label="Modules">&#9776;</button><div class="cl-t"><small id="clGrp"></small><h2 id="clTitle"></h2></div><button class="cl-b" id="clX" type="button" aria-label="Close Cell lab">&times;</button></header>
<div class="cl-body"><nav class="cl-list" aria-label="Cell lab modules"><input id="clQ" type="search" placeholder="Search modules" aria-label="Search modules" autocomplete="off"><div id="clItems"></div></nav>
<main class="cl-stage" id="clStage"></main>
<aside class="cl-panel" id="clPanel"><p class="cl-sum" id="clSum"></p><div class="cl-refs" id="clRefs"></div><div id="clStW" class="cl-steps"><h3>Walk-through</h3><div id="clSt"></div></div><div id="clCtlW"><h3>Controls</h3><div id="clCtl"></div></div><div id="clTxW"><h3>Notes</h3><div class="cl-text" id="clTx"></div></div></aside></div>`;
document.body.appendChild(root);

/* ---------------- state ---------------- */
let done = {}; try { done = JSON.parse(localStorage.getItem('cerebra-cell-done') || '{}') || {}; } catch (e) {}
const markDone = id => { if (done[id]) return; done[id] = 1; try { localStorage.setItem('cerebra-cell-done', JSON.stringify(done)); } catch (e) {} renderLists(); };
let rafId = 0, cur = null, last = 0, T = 0, openedAt = 0, canvas = null, g = null, cw = 0, ch = 0, bgGrad = null, bgKey = '', stepsCtl = null, errored = false, active = false;
const stage = $('clStage'), ctlEl = $('clCtl');
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function renderLists() {
  const q = ($('clQ').value || '').toLowerCase().trim(), groups = [], map = {};
  CELL.mods.forEach(m => { if (!map[m.group]) { map[m.group] = []; groups.push(m.group); } map[m.group].push(m); });
  const html = gs => gs.map(gr => { const ms = map[gr].filter(m => !q || (m.title + ' ' + gr + ' ' + (m.summary || '')).toLowerCase().includes(q)); if (!ms.length) return ''; return '<div class="cl-g">' + esc(gr) + '</div>' + ms.map(m => `<button type="button" class="cl-i${done[m.id] ? ' done' : ''}" data-id="${m.id}" aria-current="${cur && cur.mod.id === m.id}">${esc(m.title)}${m.level === 'advanced' ? '<span class="adv">ADV</span>' : ''}<span class="tk" aria-hidden="true">✓</span></button>`).join(''); }).join('');
  $('clItems').innerHTML = html(groups) || '<p style="color:#7fb2c4;padding:8px">No modules match.</p>';
  const cl = $('celllist'); if (cl) {
    const tot = CELL.mods.length, dn = CELL.mods.filter(m => done[m.id]).length;
    cl.innerHTML = (tot ? `<p class="intro" style="margin-top:10px">${dn} of ${tot} modules visited.</p>` : '<p class="intro">Modules are loading…</p>') + groups.map(gr => '<h5>' + esc(gr) + '</h5><div class="cl-side">' + map[gr].map(m => `<button type="button" class="cl-sb${done[m.id] ? ' done' : ''}" data-id="${m.id}"><span>${esc(m.title)}${m.level === 'advanced' ? ' <em>ADV</em>' : ''}</span><i>✓</i></button>`).join('') + '</div>').join('');
  }
}
{ const s2 = document.createElement('style'); s2.textContent = `.cl-sb{display:flex;width:100%;align-items:center;text-align:left;background:rgba(57,225,255,.04);border:1px solid rgba(57,225,255,.18);color:#c4eefa;padding:7px 10px;margin:3px 0;cursor:pointer;font:500 12.5px/1.3 Inter,sans-serif;border-radius:4px}.cl-sb:hover{border-color:#39e1ff;color:#fff}.cl-sb i{margin-left:auto;font-style:normal;color:#7cffc9;opacity:0}.cl-sb.done i{opacity:1}.cl-sb em{font:9px var(--mono,monospace);color:#ffb04a;font-style:normal;border:1px solid #ffb04a66;padding:0 3px;border-radius:3px}#cellOpen{margin:8px 0 0}`; document.head.appendChild(s2); }
let rlT = 0; const rlSoon = () => { clearTimeout(rlT); rlT = setTimeout(renderLists, 30); };

CELL.register = m => {
  if (!m || !m.id || typeof m.build !== 'function') { console.error('CELL.register: bad module', m); return; }
  m.group = m.group || 'Other'; const i = CELL.mods.findIndex(x => x.id === m.id); if (i >= 0) CELL.mods[i] = m; else CELL.mods.push(m);
  rlSoon();
};

/* ---------------- canvas ---------------- */
function sizeCanvas() {
  if (!canvas) return; const r = stage.getBoundingClientRect(), d = CELL.dpr = Math.min(window.devicePixelRatio || 1, 2);
  cw = Math.max(50, Math.round(r.width)); ch = Math.max(50, Math.round(r.height));
  const pw = Math.round(cw * d), ph = Math.round(ch * d); if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; bgKey = ''; if (cur && cur.inst && cur.inst.resize) try { cur.inst.resize(cw, ch); } catch (e) { console.error(e); } }
}
if (window.ResizeObserver) new ResizeObserver(() => active && sizeCanvas()).observe(stage); addEventListener('resize', () => active && sizeCanvas());

/* ---------------- UI factory ---------------- */
function makeUI() {
  const row = (label, cls) => { const r = document.createElement('div'); r.className = 'cl-row' + (cls ? ' ' + cls : ''); const s = document.createElement('span'); s.textContent = label; r.appendChild(s); ctlEl.appendChild(r); return r; };
  return {
    heading(text) { const h = document.createElement('div'); h.className = 'cl-g'; h.style.margin = '12px 0 2px'; h.textContent = text; ctlEl.appendChild(h); },
    slider(label, min, max, step, value, onChange, unit = '') {
      const r = row(label), inp = document.createElement('input'), v = document.createElement('span'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = value; inp.setAttribute('aria-label', label); v.className = 'v';
      const d = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9)), show = () => { v.textContent = (+inp.value).toFixed(d).replace('-', '\u2212') + (unit ? ' ' + unit : ''); };
      inp.addEventListener('input', () => { show(); onChange && onChange(+inp.value); }); r.appendChild(inp); r.appendChild(v); show();
      return { set(x, silent) { inp.value = x; show(); if (!silent) onChange && onChange(+inp.value); }, get: () => +inp.value, el: inp };
    },
    toggle(label, on, fn) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cl-b'; b.textContent = label; b.setAttribute('aria-pressed', !!on);
      let w = ctlEl.lastElementChild; if (!w || !w.classList.contains('cl-btns')) { w = document.createElement('div'); w.className = 'cl-btns'; ctlEl.appendChild(w); } w.appendChild(b);
      const set = (x, silent) => { b.setAttribute('aria-pressed', !!x); if (!silent) fn && fn(!!x); }; b.addEventListener('click', () => set(b.getAttribute('aria-pressed') !== 'true'));
      return { set, get: () => b.getAttribute('aria-pressed') === 'true', el: b };
    },
    button(label, fn) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cl-b'; b.textContent = label;
      let w = ctlEl.lastElementChild; if (!w || !w.classList.contains('cl-btns')) { w = document.createElement('div'); w.className = 'cl-btns'; ctlEl.appendChild(w); } w.appendChild(b);
      b.addEventListener('click', () => fn && fn()); return { el: b, label: x => { b.textContent = x; } };
    },
    select(label, options, value, fn) {
      const r = row(label), s = document.createElement('select'); s.setAttribute('aria-label', label);
      options.forEach(o => { const op = document.createElement('option'); const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; op.value = v; op.textContent = l; s.appendChild(op); }); s.value = value; r.appendChild(s);
      s.addEventListener('change', () => fn && fn(s.value)); return { set(x, silent) { s.value = x; if (!silent) fn && fn(s.value); }, get: () => s.value, el: s };
    },
    readout(label) { const r = row(label, 'ro'), v = document.createElement('span'); v.className = 'v'; r.appendChild(v); return { set(t) { v.textContent = t; }, setHTML(h) { v.innerHTML = h; } }; }
  };
}

/* ---------------- steps player ---------------- */
function makeSteps(list, modId) {
  const box = $('clSt'); box.innerHTML = ''; let i = -1, playing = false, acc = 0; const DUR = 8;
  const ctl = document.createElement('div'); ctl.className = 'ctl'; ctl.innerHTML = '<button class="cl-b" type="button" data-a="prev">Prev</button><button class="cl-b" type="button" data-a="play" aria-pressed="false">Play</button><button class="cl-b" type="button" data-a="next">Next</button><span class="n"></span>';
  const bar = document.createElement('div'); bar.className = 'cl-bar'; bar.innerHTML = '<i></i>'; const ol = document.createElement('ol'); box.append(ctl, bar, ol);
  const lis = list.map((s, k) => { const li = document.createElement('li'); li.innerHTML = `<span class="k">${k + 1}</span><b>${s.t}</b><div class="d">${s.d || ''}</div>`; li.addEventListener('click', e => { if (e.target.closest('.d') && li.classList.contains('on')) return; api.go(k); }); ol.appendChild(li); return li; });
  const play = ctl.querySelector('[data-a=play]'), num = ctl.querySelector('.n');
  const api = {
    go(k) { k = clamp(k, 0, list.length - 1); if (k === i) return; i = k; acc = 0; lis.forEach((l, j) => l.classList.toggle('on', j === i)); num.textContent = (i + 1) + ' / ' + list.length; try { list[i].enter && list[i].enter.call(list[i], i); } catch (e) { console.error(e); }
      if (i === list.length - 1 && modId) markDone(modId); const li = lis[i]; if (li.scrollIntoView && !(window.matchMedia && matchMedia('(max-width:900px)').matches)) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
    next() { if (i < list.length - 1) api.go(i + 1); else { api.play(false); } }, prev() { api.go(i - 1); },
    play(on) { playing = on == null ? !playing : !!on; play.setAttribute('aria-pressed', playing); play.textContent = playing ? 'Pause' : 'Play'; acc = 0; if (playing && i >= list.length - 1) { i = -1; api.go(0); } },
    get index() { return i; }, get playing() { return playing; }, length: list.length,
    tick(dt) { if (!playing) return; acc += dt; bar.firstChild.style.width = Math.min(100, acc / DUR * 100) + '%'; if (acc >= DUR) { if (i >= list.length - 1) api.play(false); else api.go(i + 1); } }
  };
  ctl.addEventListener('click', e => { const a = e.target.closest('button'); if (!a) return; const k = a.dataset.a; if (k === 'prev') api.prev(); else if (k === 'next') { api.play(false); api.next(); } else api.play(); });
  $('clStW').style.display = ''; api.go(0); return api;
}

/* ---------------- open / close ---------------- */
function disposeCur() {
  if (!cur) return; try { cur.inst && cur.inst.dispose && cur.inst.dispose(); } catch (e) { console.error(e); }
  cur.cleanups.forEach(f => { try { f(); } catch (e) {} }); cur = null; stepsCtl = null; CELL.cur = null;
}
function openMod(id) {
  const mod = CELL.mods.find(m => m.id === id) || (!id ? CELL.mods[0] : null); if (!mod) return false;
  if (cur && cur.mod === mod && active) return true;
  disposeCur(); errored = false;
  if (!active) { active = true; root.hidden = false; if (window.CB && CB.pauseRender) CB.pauseRender(true); const sd = $('side'); if (sd) sd.classList.remove('open'); }
  // fresh canvas so module listeners vanish
  if (canvas) canvas.remove(); canvas = document.createElement('canvas'); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', mod.title + ' animation'); stage.appendChild(canvas); g = canvas.getContext('2d'); sizeCanvas();
  ctlEl.innerHTML = ''; $('clTx').innerHTML = ''; $('clSt').innerHTML = ''; $('clStW').style.display = 'none';
  $('clGrp').textContent = mod.group + (mod.level === 'advanced' ? ' · advanced' : ''); $('clTitle').textContent = mod.title; $('clSum').textContent = mod.summary || '';
  $('clRefs').textContent = (mod.refs && mod.refs.length) ? 'Refs: ' + mod.refs.join(' · ') : ''; root.classList.remove('lopen');
  const pointer = { x: -1, y: -1, down: false, inside: false }, clicks = [], cleanups = [];
  const pm = e => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.inside = true; };
  canvas.addEventListener('pointermove', pm); canvas.addEventListener('pointerdown', e => { pm(e); pointer.down = true; clicks.forEach(f => f(pointer.x, pointer.y, e)); }); canvas.addEventListener('pointerup', () => pointer.down = false); canvas.addEventListener('pointerleave', () => { pointer.inside = false; pointer.down = false; });
  cur = { mod, inst: null, cleanups, tick: null }; CELL.cur = cur; T = 0; last = performance.now(); openedAt = last;
  const ui = makeUI();
  const ctx = {
    canvas, get g() { return g; }, W: () => cw, H: () => ch, ui, sim, draw, util: CELL.util, pointer, dpr: () => CELL.dpr, mod,
    onClick: f => clicks.push(f), onCleanup: f => cleanups.push(f),
    text: html => { $('clTx').innerHTML = html; },
    steps: list => { stepsCtl = makeSteps(list, mod.id); return stepsCtl; },
    plot: o => CELL.plot(o), done: () => markDone(mod.id)
  };
  try { cur.inst = mod.build(ctx) || {}; } catch (e) { console.error('Cell module ' + mod.id, e); $('clTx').innerHTML = '<p>This module failed to load: ' + esc(e.message) + '</p>'; cur.inst = {}; errored = true; }
  $('clTx').closest('#clTxW').style.display = $('clTx').innerHTML ? '' : 'none'; $('clCtlW').style.display = ctlEl.children.length ? '' : 'none';
  try { localStorage.setItem('cerebra-cell-last', mod.id); } catch (e) {}
  if (location.hash !== '#cell-' + mod.id) history.replaceState(null, '', '#cell-' + mod.id);
  renderLists(); $('clPanel').scrollTop = 0; if (!rafId) rafId = requestAnimationFrame(loop);
  setTimeout(() => { if (cur && cur.mod === mod) { const cb = $('clItems').querySelector('[aria-current=true]'); cb && cb.scrollIntoView && cb.scrollIntoView({ block: 'nearest' }); } }, 50);
  return true;
}
CELL.open = id => { if (!id) { try { id = localStorage.getItem('cerebra-cell-last'); } catch (e) {} } if (!CELL.mods.length) return false; return openMod(CELL.mods.some(m => m.id === id) ? id : CELL.mods[0].id); };
CELL.isOpen = () => active;
CELL.close = fromHash => {
  if (!active) return; active = false; disposeCur(); root.hidden = true; if (rafId) cancelAnimationFrame(rafId); rafId = 0;
  if (canvas) { canvas.remove(); canvas = null; } if (window.CB && CB.pauseRender) CB.pauseRender(false);
  if (!fromHash && /^#cell-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  renderLists();
};

function loop(now) {
  rafId = active ? requestAnimationFrame(loop) : 0; if (!active || document.hidden) { last = now; return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  if (!cur || !g) return; const d = CELL.dpr; g.setTransform(d, 0, 0, d, 0, 0);
  const key = cw + 'x' + ch; if (key !== bgKey) { bgKey = key; bgGrad = g.createRadialGradient(cw / 2, ch * 0.45, 10, cw / 2, ch * 0.45, Math.max(cw, ch) * 0.75); bgGrad.addColorStop(0, '#07202d'); bgGrad.addColorStop(1, '#020a10'); }
  g.fillStyle = bgGrad; g.fillRect(0, 0, cw, ch);
  if (stepsCtl) stepsCtl.tick(dt);
  if (!errored && cur.inst.frame) { try { g.save(); cur.inst.frame(dt, T); g.restore(); } catch (e) { console.error('Cell module ' + cur.mod.id + ' frame', e); errored = true; draw.label(g, 'Module error: ' + e.message, 12, 20, { align: 'left', col: '#ff8a8a' }); } }
  if (!done[cur.mod.id] && now - openedAt > 40000) markDone(cur.mod.id);
}

/* ---------------- events ---------------- */
root.addEventListener('click', e => { const b = e.target.closest('.cl-i'); if (b) { openMod(b.dataset.id); } });
$('clQ').addEventListener('input', renderLists);
$('clX').addEventListener('click', () => CELL.close());
$('clMods').addEventListener('click', () => root.classList.toggle('lopen'));
stage.addEventListener('click', () => root.classList.remove('lopen'));
addEventListener('keydown', e => {
  if (!active) return; const tg = e.target, tag = tg && tg.tagName, typing = tag === 'INPUT' && tg.type !== 'range' || tag === 'TEXTAREA';
  if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (root.classList.contains('lopen')) root.classList.remove('lopen'); else CELL.close(); return; }
  if (!typing && stepsCtl && tag !== 'SELECT' && !(tag === 'INPUT' && tg.type === 'range')) {
    if (e.key === 'ArrowRight') { e.preventDefault(); stepsCtl.play(false); stepsCtl.next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); stepsCtl.play(false); stepsCtl.prev(); }
    else if (e.key === ' ' && tag !== 'BUTTON') { e.preventDefault(); stepsCtl.play(); }
  }
  if (!typing) e.stopImmediatePropagation();
}, true);
addEventListener('keyup', e => { if (active && e.target.tagName !== 'INPUT') e.stopImmediatePropagation(); }, true);
$('celllist') || 0;
document.addEventListener('click', e => { const b = e.target.closest('.cl-sb'); if (b) CELL.open(b.dataset.id); });
const ob = $('cellOpen'); ob && ob.addEventListener('click', () => CELL.open());
const od = $('cellDock'); od && od.addEventListener('click', () => active ? CELL.close() : CELL.open());
renderLists();
// deep link at load (route() in brain.js also handles later hash changes)
CELL.deepLink = () => { const h = location.hash.slice(1); if (h.startsWith('cell-')) CELL.open(h.slice(5)); };
})();
