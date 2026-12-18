/* Cell lab: disease, energetics, endocrine, pharmacology and methods modules.
   Modules: excito, neurodegen, energy, neuroendo, pharm, methods. All sims run inside build(). */
(function () {
  'use strict';
  const CL = window.CELL, U = CL.util, clamp = U.clamp, lerp = U.lerp, smooth = U.smooth, rand = U.rand, fmt = U.fmt;
  const C = { na: '#ffb04a', k: '#b48cff', ca: '#7cffc9', cl: '#5ad8ff', mg: '#e0e0e0', glu: '#ffe066', gaba: '#ff6bd8', atp: '#ffd24a', acc: '#39e1ff', red: '#ff6b6b', dim: '#7fb2c4', ok: '#6be0a0' };
  const TAU = Math.PI * 2; let D = null;
  /* ---------- shared kit ---------- */
  // scene height + plot rects (priority ordered list of plot keys). Returns {W,H,sh,mob,rects:{key:{x,y,w,h}}}
  function lay(ctx, keys, frac) {
    const W = ctx.W(), H = ctx.H(), mob = W < 520; let sh = Math.round(H * (frac || (mob ? 0.56 : 0.5))); sh = clamp(sh, 190, 470);
    const avail = H - sh - 6, minH = mob ? 92 : 100, np = clamp(Math.floor(avail / (minH + 5)), 0, keys.length), rects = {};
    const each = np ? (avail - (np - 1) * 5) / np : 0; let yy = sh + 6;
    for (let i = 0; i < np; i++) { rects[keys[i]] = { x: 6, y: yy, w: W - 12, h: each }; yy += each + 5; }
    return { W, H, sh, mob, rects, key: W + 'x' + H };
  }
  const L_ = (g, s, x, y, o) => D.label(g, s, x, y, o);
  const rr = (g, x, y, w, h, r) => D.roundRect(g, x, y, w, h, r);
  const ion = (g, x, y, sp, r) => D.ion(g, x, y, sp, r);
  function panel(g, x, y, w, h, col, a) { g.save(); g.fillStyle = col || 'rgba(2,12,18,.55)'; rr(g, x, y, w, h, 8); g.fill(); g.strokeStyle = 'rgba(57,225,255,' + (a == null ? 0.2 : a) + ')'; g.lineWidth = 1; g.stroke(); g.restore(); }
  function bar(g, x, y, w, h, v, col, label, val) {
    g.save(); g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, x, y, w, h, h / 2); g.fill(); const f = clamp(v, 0, 1); if (f > 0.005) { g.fillStyle = col; rr(g, x, y, Math.max(h, w * f), h, h / 2); g.fill(); } g.restore();
    if (label) L_(g, label, x, y - 7, { size: 10, align: 'left', col: '#a8d4e4' }); if (val != null) L_(g, val, x + w, y - 7, { size: 10, align: 'right', col: col, mono: true });
  }
  // Brownian motion inside box [x0,y0,x1,y1]
  function brown(p, dt, b, sp) {
    p.vx += (Math.random() - 0.5) * 240 * dt; p.vy += (Math.random() - 0.5) * 240 * dt; const s = Math.hypot(p.vx, p.vy), m = sp || 40; if (s > m) { p.vx *= m / s; p.vy *= m / s; }
    p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < b[0]) { p.x = b[0]; p.vx = Math.abs(p.vx); } else if (p.x > b[2]) { p.x = b[2]; p.vx = -Math.abs(p.vx); } if (p.y < b[1]) { p.y = b[1]; p.vy = Math.abs(p.vy); } else if (p.y > b[3]) { p.y = b[3]; p.vy = -Math.abs(p.vy); }
  }
  function pool(n, sp, r) { const a = []; for (let i = 0; i < n; i++) a.push({ x: rand(0, 1), y: rand(0, 1), vx: rand(-20, 20), vy: rand(-20, 20), sp, r: r || 6, a: 0, i }); return a; }
  // generic movers along a path from (x0,y0)->(x1,y1)
  function Flows(max) { this.a = []; this.max = max || 80; }
  Flows.prototype.add = function (sp, x0, y0, x1, y1, dur) { if (this.a.length >= this.max) return; this.a.push({ sp, x0, y0, x1, y1, u: 0, dur: dur || 0.8 }); };
  Flows.prototype.step = function (dt, g, r) { for (let i = this.a.length - 1; i >= 0; i--) { const f = this.a[i]; f.u += dt / f.dur; if (f.u >= 1) { this.a[i] = this.a[this.a.length - 1]; this.a.pop(); continue; } const e = smooth(f.u); if (g) { g.globalAlpha = Math.min(1, f.u * 6, (1 - f.u) * 6); ion(g, lerp(f.x0, f.x1, e), lerp(f.y0, f.y1, e), f.sp, r || 5.5); g.globalAlpha = 1; } } };
  // log-x chart helper used by pharmacology (and generic xy charts)
  function chart(g, x, y, w, h, o) {
    const small = w < 300, Lm = small ? 38 : 46, Rm = 10, Tm = o.title ? 18 : 8, Bm = 28, px = x + Lm, py = y + Tm, pw = w - Lm - Rm, ph = h - Tm - Bm;
    g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; rr(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.lineWidth = 1; g.stroke();
    const X = v => px + (o.xlog ? (Math.log10(v) - Math.log10(o.x0)) / (Math.log10(o.x1) - Math.log10(o.x0)) : (v - o.x0) / (o.x1 - o.x0)) * pw, Y = v => py + ph - (v - o.y0) / (o.y1 - o.y0) * ph;
    g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    g.strokeStyle = 'rgba(57,225,255,.10)'; g.lineWidth = 1; g.beginPath();
    const yt = U.niceTicks(o.y0, o.y1, Math.max(2, ph / 34)).ticks; yt.forEach(v => { g.moveTo(px, Math.round(Y(v)) + 0.5); g.lineTo(px + pw, Math.round(Y(v)) + 0.5); });
    let xt = []; if (o.xlog) { for (let e = Math.ceil(Math.log10(o.x0)); e <= Math.floor(Math.log10(o.x1)); e++) xt.push(Math.pow(10, e)); } else xt = U.niceTicks(o.x0, o.x1, Math.max(2, pw / 70)).ticks;
    xt.forEach(v => { g.moveTo(Math.round(X(v)) + 0.5, py); g.lineTo(Math.round(X(v)) + 0.5, py + ph); }); g.stroke();
    (o.vlines || []).forEach(l => { const xx = X(l.x); g.strokeStyle = l.col; g.setLineDash(l.dash === false ? [] : [4, 4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(xx, py); g.lineTo(xx, py + ph); g.stroke(); g.setLineDash([]); });
    (o.hlines || []).forEach(l => { const yy = Y(l.y); g.strokeStyle = l.col; g.setLineDash([3, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(px, yy); g.lineTo(px + pw, yy); g.stroke(); g.setLineDash([]); });
    (o.curves || []).forEach(c => { g.strokeStyle = c.col; g.lineWidth = c.w || 2; g.globalAlpha = c.a == null ? 1 : c.a; g.setLineDash(c.dash || []); g.beginPath(); c.pts.forEach((p, i) => { const xx = X(p[0]), yy = Y(p[1]); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; });
    (o.dots || []).forEach(d => { g.fillStyle = d.col; g.beginPath(); g.arc(X(d.x), Y(d.y), d.r || 3.5, 0, TAU); g.fill(); });
    g.restore();
    g.strokeStyle = 'rgba(160,220,240,.5)'; g.beginPath(); g.moveTo(px + 0.5, py); g.lineTo(px + 0.5, py + ph + 0.5); g.lineTo(px + pw, py + ph + 0.5); g.stroke();
    g.fillStyle = '#8fc4d6'; g.font = '10px "Share Tech Mono",monospace'; g.textAlign = 'right'; g.textBaseline = 'middle';
    yt.forEach(v => { const yy = Y(v); if (yy > py - 2 && yy < py + ph + 2) g.fillText((Math.abs(v) < 1e-9 ? 0 : +v.toPrecision(3)).toString().replace('-', '\u2212'), px - 4, yy); });
    g.textAlign = 'center'; g.textBaseline = 'top'; xt.forEach(v => { const xx = X(v); if (xx > px + 4 && xx < px + pw - 4) g.fillText(o.xlog ? (v >= 1 ? v.toString() : v.toPrecision(1)) : (+v.toPrecision(3)).toString(), xx, py + ph + 4); });
    g.fillStyle = '#c4e8f4'; g.textAlign = 'center'; g.fillText(o.xlabel || '', px + pw / 2, py + ph + 15);
    if (o.ylabel) { g.save(); g.translate(x + 9, py + ph / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8fc4d6'; g.fillText(o.ylabel, 0, 0); g.restore(); }
    if (o.title) { g.fillStyle = '#d8f6ff'; g.font = '600 11px Inter,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(o.title, x + 8, y + 9); }
    let lx = px + pw - 4; g.font = '10px "Share Tech Mono",monospace'; g.textAlign = 'right'; g.textBaseline = 'middle';
    (o.legend || []).forEach((l, i) => { g.fillStyle = l.col; g.fillText(l.t, lx, py + 8 + i * 12); });
    g.restore(); return { X, Y, px, py, pw, ph };
  }
  // run a function repeatedly with a work budget; helper for seeking
  const pill = (g, s, x, y, col, a) => L_(g, s, x, y, { size: 10.5, col: col || '#d8f6ff', bold: true, bg: true, alpha: a == null ? 1 : a });
  window.CELLK = { lay, panel, bar, brown, pool, Flows, chart, C };
  const K = window.CELLK;

  /* =====================================================================
     1. EXCITOTOXICITY & ISCHAEMIA model (time in minutes; lumped single neuron + synaptic cleft)
     ===================================================================== */
  const sig = x => 1 / (1 + Math.exp(-x));
  function exNew() { return { A: 1, Na: 10, Ge: 1, Ca: 100, mc: 0, P: 0, R: 0, Cal: 0, D: 0, Cs: 0, t: 0, Vm: -73, nm: 0.003, jp: 6, ko: 3, ki: 140, nao: 145, ons: 0, nec: 0, apo: 0 }; }
  function exVm(m, gluNa) {
    const ko = clamp(3 + (m.Na - 10), 3, 90), ki = clamp(150 - m.Na, 60, 150), nao = clamp(145 - (m.Na - 10), 50, 145), pNa = 0.04 + 0.9 * gluNa;
    m.ko = ko; m.ki = ki; m.nao = nao; return 61.5 * Math.log10((ko + pNa * nao) / (ki + pNa * m.Na));
  }
  function exStep(m, dt, p) { // p: flow 0..1, mem (uM), tbo (EAAT block), csa, calI (calpain inhib), nnosI
    const act = m.A * m.A / (m.A * m.A + 0.0144) * 1.0144;
    const Vm = m.Vm, mgu = 1 / (1 + (1.0 / 3.57) * Math.exp(-0.062 * Vm));
    const ic50 = 1.0 * Math.exp((Vm + 70) / 40), blk = p.mem > 0 ? p.mem / (p.mem + ic50) : 0;
    const nmRaw = Math.pow(m.Ge, 1.3) / (Math.pow(m.Ge, 1.3) + Math.pow(10, 1.3)) * mgu, nm = nmRaw * (1 - blk) * (p.apv ? 0.03 : 1);
    const am = m.Ge / (m.Ge + 200), gluNa = 0.8 * nm + 0.2 * am;
    const V2 = exVm(m, gluNa); m.Vm = Vm + (V2 - Vm) * Math.min(1, dt / 0.004); const V = m.Vm;
    const dep = sig((V + 45) / 4);
    // Na balance (mM/min)
    const ENa = 61.5 * Math.log10(m.nao / Math.max(1, m.Na)), drive = clamp((ENa - V) / 144, 0, 1.6);
    const jp = 22.5 * act * m.Na / (m.Na + 15) * m.ko / (m.ko + 1.5); m.jp = jp;
    const activity = smooth((m.A - 0.3) / 0.4), infl = (2.4 + 3.6 * activity) * drive * (1 + 5 * dep + 12 * gluNa);
    m.Na = clamp(m.Na + (infl - jp) * dt, 5, 100);
    // glutamate (uM/min)
    const fwd = clamp(1 - (m.Na - 10) / 40, 0, 1) * (p.tbo ? 0.1 : 1), rel = 8 * (1 + 25 * sig((V + 45) / 5)), rev = (p.tbo ? 0 : 900) * sig((m.Na - 32) / 5) * sig((V + 55) / 8) * (1 - m.Ge / 700);
    m.Ge = clamp(m.Ge + (rel + rev - 8 * fwd * m.Ge) * dt, 0.05, 700);
    // calcium (nM/min), mitochondrial load, ROS, mPTP
    const kE = 50 * act * (1 - 0.6 * m.Cal), kM = 8 * (1 - m.mc) * (m.A > 0.02 ? 1 : 0.3);
    const cInfl = 1.5e5 * nm + 2500 * sig((V + 30) / 6) + 10 * dep;
    m.Ca = clamp(m.Ca + (cInfl - (kE + kM) * (m.Ca - 100)) * dt, 60, 15000);
    m.mc = clamp(m.mc + (0.35 * Math.max(m.Ca - 400, 0) / (Math.max(m.Ca - 400, 0) + 1500) * (1 - m.mc) - 0.12 * m.mc * (m.Ca < 400 ? 1 : 0)) * dt, 0, 1);
    const no = (p.nnosI ? 0.05 : 1) * m.Ca / (m.Ca + 1500); m.no = no;
    m.R = clamp(m.R + ((0.25 * no + 0.5 * m.P + 0.3 * m.mc - 0.6 * m.R) / 0.4) * dt, 0, 1);
    m.ons = clamp(2.2 * no * m.R, 0, 1);
    const thr = p.csa ? 1.1 : 0.72, target = sig((m.mc + 0.25 * m.R + 0.2 * m.ons - thr) / 0.04);
    m.P = clamp(m.P + ((target > m.P ? 3 : 0.04) * (target - m.P)) * dt, 0, 1);
    m.Cal = clamp(m.Cal + ((Math.pow(m.Ca, 2) / (Math.pow(m.Ca, 2) + 800 * 800)) * (p.calI ? 0.2 : 1) - m.Cal) / 0.4 * dt, 0, 1);
    // energy (fraction of normal)
    const prod = (p.flow + 0.07 * (1 - p.flow)) * (1 - 0.95 * m.P), use = 0.4 * m.A + 0.6 * jp / 6;
    m.A = clamp(m.A + (prod - use) / 1.2 * dt, 0, 1.2);
    // fate
    const apoRoute = smooth((m.A - 0.12) / 0.25); m.apo = m.P * apoRoute; m.nec = m.P * (1 - apoRoute);
    m.Cs = clamp(m.Cs + (m.apo - m.Cs) / 1.5 * dt, 0, 1);
    m.D = clamp(m.D + (0.5 * m.nec + 0.12 * m.Cs + 0.06 * m.Cal * m.ons + 0.04 * Math.max(0, (m.Ca - 1000) / 5000)) * dt, 0, 1);
    m.t += dt; m.nmOpen = nm; m.blk = blk;
    return m;
  }
  window.CELLK.exNew = exNew; window.CELLK.exStep = exStep;

  /* ---- excito module ---- */
  CL.register({
    id: 'excito', group: 'Disease mechanisms', title: 'Excitotoxicity and ischaemia', level: 'advanced',
    summary: 'Stroke cascade as a live model: ATP failure, pump failure, depolarisation, glutamate flood (including reversed EAATs), NMDAR Ca²⁺ overload, calpain, peroxynitrite, mPTP, apoptosis vs necrosis, the penumbra and spreading depolarisation.',
    refs: ['Kandel 6e ch.54', 'Choi 1988 Neuron', 'Lipton 1999 NEJM (memantine)', 'Dreier 2011 Nat Med (SD)', 'Bernardi 2015 (mPTP)'],
    build(ctx) {
      D = ctx.draw; const { ui } = ctx, S = { flow: 0, occ: false, mem: 0, speed: 0.8, tbo: false, apv: false, csa: false, calI: false, nnosI: false, bath: false, view: 'cell' };
      let m = exNew(), L = null, paused = false, hold = null, tmin = 0, sdOn = false, accel = 0;
      const plots = {
        atp: ctx.plot({ title: 'ATP and damage', series: [{ key: 'A', label: 'ATP', col: C.atp, w: 2.2 }, { key: 'D', label: 'Cell damage', col: C.red }, { key: 'P', label: 'mPTP open', col: '#ff9ad8' }], yMin: 0, yMax: 100, yUnit: '% of normal', xUnit: 'min', win: 14 }),
        ca: ctx.plot({ title: 'Cytosolic Ca²⁺ (log10 µM)', series: [{ key: 'Ca', label: 'log₁₀[Ca²⁺]ᵢ', col: C.ca, w: 2.2 }, { key: 'Glu', label: 'log₁₀[Glu]o µM', col: C.glu }], yMin: -1.2, yMax: 2.8, yUnit: 'log10 µM', xUnit: 'min', win: 14, lines: [{ y: -1, label: '100 nM rest', col: '#4a7a6a' }] }),
        vm: ctx.plot({ title: 'Membrane potential', series: [{ key: 'Vm', label: 'Vm', col: C.acc, w: 2.2 }], yMin: -90, yMax: 10, yUnit: 'mV', xUnit: 'min', win: 14, lines: [{ y: -70, label: 'rest', col: '#4a7a8a' }] }),
        tis: ctx.plot({ title: 'Tissue fate', series: [{ key: 'inf', label: 'Infarct %', col: '#ff5a6a', w: 2.2 }, { key: 'pen', label: 'Penumbra %', col: '#f0aa3c', w: 2.2 }], yMin: 0, yMax: 60, yUnit: '% of map', xUnit: 'min', win: 40 }),
        na: ctx.plot({ title: 'Na⁺ and K⁺ run-down', series: [{ key: 'Na', label: '[Na⁺]i mM', col: C.na }, { key: 'Ko', label: '[K⁺]o mM', col: C.k }], yMin: 0, yMax: 90, yUnit: 'mM', xUnit: 'min', win: 14 })
      };
      const order = ['atp', 'ca', 'vm', 'na'];
      const push = () => { if (S.view === 'tissue' && typeof tis !== 'undefined' && tis.f) plots.tis.push(tis.tt, { inf: tis.infarct * 100, pen: tis.pen * 100 }); const v = { A: m.A * 100, D: m.D * 100, P: m.P * 100, Ca: Math.log10(m.Ca / 1000), Glu: Math.log10(m.Ge), Vm: m.Vm, Na: m.Na, Ko: m.ko }; for (const k in plots) plots[k].push(m.t, v); };
      const prm = () => ({ flow: S.occ ? S.flow : 1, mem: S.mem, tbo: S.tbo, apv: S.apv, csa: S.csa, calI: S.calI, nnosI: S.nnosI });
      function sub(mins) { let left = mins, n = 0; while (left > 1e-9 && n++ < 400) { const h = Math.min(0.004, left); left -= h; const p = prm(); if (S.bath) m.Ge = Math.max(m.Ge, 100); exStep(m, h, p); accel += h; if (accel >= 0.03) { accel = 0; push(); } if (hold && hold(m)) { paused = true; tPause.set(true, true); hold = null; break; } } }
      function reset() { m = exNew(); for (const k in plots) plots[k].clear(); S.occ = false; hold = null; paused = false; tPause.set(false, true); accel = 0; push(); tis.reset(); }
      function seek(fn, tmax, o) { // fast-forward to the moment, then pause
        reset(); S.occ = !(o && o.noOcc); if (o && o.flow != null) { S.flow = o.flow; sFlow.set(o.flow * 100, true); } sub(0.5); if (!S.occ) { } if (S.occ) { } 
        let n = 0; while (m.t < tmax && !fn(m) && n++ < 40000) sub(0.01 > 0 ? 0.02 : 0.02); paused = true; tPause.set(true, true);
      }
      /* ---- tissue (penumbra / spreading depolarisation) ---- */
      const tis = (function () {
        const t = { nx: 20, ny: 10, f: null, v: null, dep: null, depOn: null, tt: 0, sdT: -1, sdS: [0, 0], reperf: false, auto: false, lastSd: -99, infarct: 0, pen: 0 };
        t.reset = function () { const n = t.nx * t.ny; t.f = new Float32Array(n); t.v = new Float32Array(n).fill(1); t.dep = new Float32Array(n); t.depOn = new Uint8Array(n); t.tt = 0; t.sdT = -1; t.reperf = false; t.occl = false; t.lastSd = -99; for (let i = 0; i < n; i++) t.f[i] = 1; t.stats(); };
        t.occlude = function (tm) { t.occl = true; t.t0 = t.tt; const cx = 6, cy = (t.ny - 1) / 2; for (let j = 0; j < t.ny; j++) for (let i = 0; i < t.nx; i++) { const d = Math.hypot((i - cx) / 1.0, (j - cy) / 0.75), fl = d < 2.6 ? 0.06 : 0.06 + 0.9 * smooth((d - 2.6) / 3.6); t.f[j * t.nx + i] = Math.min(1, fl); t.f0 = null; } t.f0 = Float32Array.from(t.f); };
        t.reperfuse = function () { t.reperf = true; };
        t.sd = function () { t.sdT = t.tt; t.sdS = [8.4, (t.ny - 1) / 2]; t.depOn.fill(0); t.lastSd = t.tt; };
        t.stats = function () { let inf = 0, pen = 0, n = t.nx * t.ny; for (let i = 0; i < n; i++) { if (t.v[i] < 0.35) inf++; else if (t.f[i] < 0.65 && t.f[i] > 0.15) pen++; } t.infarct = inf / n; t.pen = pen / n; };
        t.step = function (dm) {
          t.tt += dm; const nx = t.nx, ny = t.ny;
          if (t.reperf && t.f0) for (let i = 0; i < nx * ny; i++) t.f[i] = Math.min(1, t.f[i] + (1 - t.f[i]) * Math.min(1, dm * 1.5));
          if (t.auto && t.occl && t.tt - t.lastSd > 6) t.sd();
          const r = t.sdT >= 0 ? (t.tt - t.sdT) * 3.0 : -1;
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
            const k = j * nx + i, f = t.f[k]; let dp = 0;
            if (r >= 0) { const d = Math.hypot(i - t.sdS[0], (j - t.sdS[1]) * 1.0), band = f < 0.5 ? 7 : 3; if (r - d >= 0 && r - d <= band) { dp = 1; if (!t.depOn[k]) { t.depOn[k] = 1; if (f < 0.85 && t.occl) t.v[k] -= 0.5 * clamp((0.8 - f) / 0.5, 0, 1); } } }
            t.dep[k] += (dp - t.dep[k]) * Math.min(1, dm * 8);
            if (t.occl && f < 0.7) { const rate = f < 0.2 ? 0.12 : f < 0.4 ? 0.025 * (0.4 - f) / 0.2 + 0.004 : 0.003; t.v[k] = Math.max(0, t.v[k] - rate * dm * (t.reperf ? 0 : 1)); }
            if (t.v[k] < 0) t.v[k] = 0;
          }
          if (r > 25) t.sdT = -1; t.stats();
        };
        t.reset(); return t;
      })();

      /* ---- controls ---- */
      const sFlow = ui.slider('Blood flow during ischaemia', 0, 60, 1, 0, v => { S.flow = v / 100; }, '% of normal');
      const sMem = ui.slider('Memantine', 0, 10, 0.1, 0, v => { S.mem = v; }, 'µM');
      const sSpd = ui.slider('Time compression', 0.2, 3, 0.1, S.speed, v => S.speed = v, 'min/s');
      ui.button('Occlude artery', () => { S.occ = true; if (paused && !hold) { paused = false; tPause.set(false, true); } if (S.view === 'tissue') tis.occlude(); });
      ui.button('Reperfuse', () => { S.occ = false; tis.reperfuse(); if (paused) { paused = false; tPause.set(false, true); } });
      ui.button('Reset', () => { reset(); steps.go(0); });
      const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
      const selView = ui.select('View', [['cell', 'Single neuron and synapse'], ['tissue', 'Tissue: penumbra and spreading depolarisation']], S.view, v => { S.view = v; });
      ui.toggle('Spreading depolarisation wave', false, v => { tis.auto = v; if (v) tis.sd(); });
      ui.toggle('Glutamate bath 100 µM (normal ATP)', false, v => { S.bath = v; });
      ui.toggle('EAAT blocker (TBOA)', false, v => S.tbo = v);
      ui.toggle('NMDAR antagonist (APV)', false, v => S.apv = v);
      ui.toggle('Cyclosporin A (blocks mPTP)', false, v => S.csa = v);
      ui.toggle('Calpain inhibitor', false, v => S.calI = v);
      ui.toggle('nNOS inhibitor', false, v => S.nnosI = v);
      const r = { ph: ui.readout('Phase'), vm: ui.readout('Vm / ATP'), ion: ui.readout('[Na⁺]i / [K⁺]o'), glu: ui.readout('[Glu]o / [Ca²⁺]i'), fate: ui.readout('Cell fate'), tis: ui.readout('Tissue (infarct / penumbra)') };

      ctx.text(`<p><b>The ischaemic cascade</b> (Choi 1988; Kandel ch.54). The brain is ~2 % of body mass but uses ~20 % of O₂ and glucose, with almost no energy store: after arterial occlusion ATP falls by half within ~1–2 min.</p>
<p class="eq">Vm ≈ 61.5 log₁₀[(Kₒ + p<sub>Na</sub>Naₒ)/(Kᵢ + p<sub>Na</sub>Naᵢ)] &nbsp; (GHK, p<sub>Na</sub> = 0.04 + 0.9·gluNa)<br>d[Na]ᵢ/dt = I<sub>Na</sub>(1 + 5·Dep + 12·gluNa) − J<sub>pump</sub>(ATP)<br>NMDAR open = [Glu]<sup>1.3</sup>/([Glu]<sup>1.3</sup> + 10<sup>1.3</sup>) · 1/(1 + [Mg]e^(−0.062V)/3.57) · (1 − memantine block)</p>
<p><b>Sequence.</b> (1) ATP supply falls; Na⁺/K⁺-ATPase (≈ 50 % of neuronal ATP use) fails. (2) Na⁺ and Cl⁻ enter with water (cytotoxic oedema), K⁺ leaves ([K⁺]o 3 → &gt;40–60 mM) and the neuron depolarises (anoxic or terminal depolarisation, Vm ≈ −10 mV, 2–5 min). (3) Depolarisation triggers Ca²⁺-dependent vesicular glutamate release; the Na⁺ and K⁺ gradients also drive <b>EAATs in reverse</b>, the major glutamate source in ischaemia; uptake is lost. [Glu]o rises from ~1 µM to &gt;100 µM. (4) Glutamate relieves the Mg²⁺ block of NMDARs on the depolarised cell; Ca²⁺ floods in (also via AMPARs lacking GluA2, VGCCs, ASICs, TRPM7, reversed NCX). (5) Ca²⁺ activates <b>calpains</b> (cleave spectrin, NCX, ion channels), <b>nNOS</b> (coupled to the NMDAR through PSD-95; NO + O₂•⁻ → peroxynitrite ONOO⁻), phospholipases and endonucleases. (6) Mitochondria take up Ca²⁺ through the MCU; overload + ROS opens the <b>permeability transition pore</b> (cyclophilin D), collapsing ΔΨm, halting ATP synthesis and releasing cytochrome c. (7) Fate depends on residual ATP: with some ATP the apoptosome forms (cytochrome c, Apaf-1, caspase-9 → caspase-3: <b>apoptosis</b>, delayed hours to days); with ATP exhausted the cell swells and lyses: <b>necrosis</b>.</p>
<p><b>Penumbra.</b> Around the dense core (flow &lt; ~10–20 % of normal, minutes to infarction) lies tissue at ~20–40 % flow: electrically silent (EEG fails near 40 %, 20 mL/100 g/min) but ion homeostasis is preserved (fails below ~10–15 mL/100 g/min), so it is salvageable if flow is restored in hours. <b>Spreading depolarisation</b> (Leão; 2–5 mm/min) is a slow wave of near-complete depolarisation that propagates through grey matter; in the penumbra each passage costs extra ATP and expands the infarct.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Alteplase (tPA)</b> within 4.5 h and <b>thrombectomy</b> within 6–24 h salvage penumbra; no neuroprotectant has succeeded in phase III trials (NMDAR antagonists such as selfotel and MK-801 caused psychotomimetic effects and blocked physiological NMDAR signalling, and were given too late). <b>Memantine</b> (uncompetitive, voltage-dependent, fast off-rate open-channel blocker, IC₅₀ ≈ 1 µM) preferentially blocks sustained pathological activation and is used in moderate–severe Alzheimer's disease. <b>Nerinetide</b> (NR2B–PSD-95 interfering peptide) uncouples NMDAR from nNOS. <b>Riluzole</b> (ALS) reduces glutamate release. Excitotoxicity is also implicated in epilepsy (status), TBI, ALS and Huntington's disease. <b>Domoic acid</b> (shellfish poisoning) and <b>kainate</b> are exogenous excitotoxins; <b>neurolathyrism</b> (β-ODAP) another. Therapeutic hypothermia and spreading-depolarisation monitoring are used after cardiac arrest and subarachnoid haemorrhage.</div>`);

      const S0 = (o) => Object.assign(S, o);
      const steps = ctx.steps([
        { t: 'Normal: balanced synapse', d: 'A healthy glutamatergic synapse. [Na⁺]i ≈ 10 mM, [K⁺]o ≈ 3 mM, Vm ≈ −73 mV, ATP at 100 %. <b>Resting glutamate is ≈ 1 µM</b>: EAAT1/2 (GLAST, GLT-1) on astrocytes use the Na⁺ gradient (3 Na⁺ + 1 H⁺ in, 1 K⁺ out per glutamate) to keep it low. NMDARs are blocked by Mg²⁺ at rest. The pump (3 Na⁺ out, 2 K⁺ in per ATP) consumes ≈ half of the brain\'s ATP.', enter() { reset(); S.view = 'cell'; syncView(); } },
        { t: '1. Energy failure', d: 'Occlusion (flow → 0). With no O₂ and glucose, oxidative phosphorylation stops; anaerobic glycolysis yields only 2 ATP per glucose (vs ≈ 30), and tissue stores last seconds. <b>ATP falls to ~50 % within ≈ 1.2 min</b> and to &lt; 10 % by 3 min. Frozen when ATP &lt; 50 %.', enter() { S.view = 'cell'; syncView(); seek(x => x.A < 0.5, 8); } },
        { t: '2. Pump failure, ionic run-down', d: 'With ATP gone the Na⁺/K⁺-ATPase and PMCA slow: Na⁺ leaks in and K⁺ leaks out, but Vm changes only a few mV at first because the membrane is still K⁺ selective. Na⁺ entry is accompanied by Cl⁻ and water (cytotoxic oedema; extracellular space shrinks, concentrating glutamate and K⁺). Frozen as [Na⁺]i passes 14 mM.', enter() { S.view = 'cell'; syncView(); seek(x => x.Na > 14, 8); } },
        { t: '3. Anoxic depolarisation', d: 'When [K⁺]o and [Na⁺]i reach a threshold, a regenerative event (persistent Na⁺ current, NMDAR/AMPAR currents, TRP channels) drives Vm from −70 to ≈ <b>−10 mV</b> within seconds: the <b>terminal (anoxic) depolarisation</b>, ≈ 2–4 min after global ischaemia. The neuron is now electrically silent but flooded with ions. Frozen at Vm > −30 mV.', enter() { S.view = 'cell'; syncView(); seek(x => x.Vm > -30, 10); } },
        { t: '4. Glutamate flood', d: 'Depolarisation opens VGCCs and drives vesicular release, while <b>the EAATs run in reverse</b> (high [Na⁺]i, high [K⁺]o, depolarised Vm) and uptake fails. [Glu]o climbs from 1 µM to hundreds of µM. Reversed transport is the main source; block it with TBOA to see the effect. Frozen at [Glu]o > 100 µM.', enter() { S.view = 'cell'; syncView(); seek(x => x.Ge > 100, 10); } },
        { t: '5. NMDAR Ca²⁺ overload', d: 'High glutamate plus depolarisation (Mg²⁺ block relieved) opens NMDARs (GluN1/GluN2B extrasynaptic ones are most toxic), which pass Ca²⁺ (P<sub>Ca</sub>/P<sub>Na</sub> ≈ 10). [Ca²⁺]i rises from 100 nM into the <b>µM–10 µM</b> range; pumps (PMCA, SERCA, NCX) cannot cope because they need ATP or the Na⁺ gradient. Frozen at [Ca²⁺]i > 3 µM.', enter() { S.view = 'cell'; syncView(); seek(x => x.Ca > 3000, 10); } },
        { t: '6. Calpains and nNOS: peroxynitrite', d: '<b>Calpain</b> (Ca²⁺-activated protease; µ-calpain needs ≈ 3–50 µM) cleaves spectrin/fodrin, MAP2, tau, NCX3, Cav channels and p35→p25 (Cdk5 dysregulation). <b>nNOS</b>, tethered to the NMDAR by PSD-95, makes NO; NO + superoxide → <b>peroxynitrite</b>, which nitrates proteins and lipids and damages DNA (PARP-1 overactivation depletes NAD⁺, causing parthanatos). Frozen when ONOO⁻ > 50 % and calpain high.', enter() { S.view = 'cell'; syncView(); seek(x => x.ons > 0.5 && x.Cal > 0.8, 10); } },
        { t: '7. Mitochondrial permeability transition', d: 'The matrix takes up Ca²⁺ through the MCU. Overload, ROS, and low ATP/ADP trigger the <b>mPTP</b> (cyclophilin D–dependent; ATP synthase c-ring candidate): ΔΨm collapses, mitochondria swell, ATP synthesis reverses (F₁F₀ hydrolyses ATP), and cytochrome c and AIF leak out. Cyclosporin A (toggle) raises the threshold. Frozen as mPTP > 50 % open.', enter() { S.view = 'cell'; syncView(); seek(x => x.P > 0.5, 12); } },
        { t: '8. Cell fate: necrosis vs apoptosis', d: 'Fate depends on residual ATP. In the ischaemic core ATP is exhausted → <b>necrosis</b>: swelling, membrane rupture, DAMPs and inflammation. If some ATP remains (the penumbra, or excitotoxic insult with intact perfusion, try the 100 µM glutamate bath at normal flow) cytochrome c + dATP + Apaf-1 form the apoptosome → caspase-9 → <b>caspase-3</b>: apoptosis, hours to days later. Frozen when damage > 50 %.', enter() { S.view = 'cell'; syncView(); seek(x => x.D > 0.5, 14); } },
        { t: '9. The penumbra', d: 'Tissue map around the occlusion. <b>Core</b> (red): flow &lt; 10–20 %, ATP gone, infarcted within minutes to an hour. <b>Penumbra</b> (amber): flow 20–40 %, silent but viable, infarct grows slowly into it over hours unless flow is restored. Remote tissue (teal) is oligaemic but healthy. Press <i>Reperfuse</i> to rescue it.', enter() { reset(); S.view = 'tissue'; syncView(); tis.occlude(); } },
        { t: '10. Spreading depolarisation', d: 'A wave of depolarisation (Leão, 1944) spreads through grey matter at ≈ <b>3 mm/min</b>, lasting 1–2 min per site (DC shift ≈ −20 mV, silencing of EEG). In healthy tissue flow rises to meet the demand; in the penumbra, where flow cannot increase, each wave adds a metabolic load that kills vulnerable tissue (peri-infarct depolarisations, recorded in patients by ECoG strips). Watch the amber tissue convert to infarct with each wave.', enter() { reset(); S.view = 'tissue'; syncView(); tis.occlude(); tis.auto = true; tis.sd(); tis.tt += 0; } },
        { t: '11. Therapies: memantine and reperfusion', d: 'Memantine (5 µM here) blocks open NMDAR channels in a voltage-dependent manner, <b>delaying depolarisation and Ca²⁺ overload</b>. Better: reperfuse early. Compare time to depolarisation with and without memantine and with a partial residual flow of 15 %. Clinically only thrombolysis/thrombectomy rescue tissue; NMDAR antagonists failed in stroke trials.', enter() { reset(); S.view = 'cell'; syncView(); S.mem = 5; sMem.set(5, true); S.occ = true; } }
      ]);
      function syncView() { selView.set(S.view, true); }

      /* ---- scene ---- */
      const pg = pool(70, 36, 5.5), pn = pool(52, 34, 5.5), pc = pool(40, 30, 5.5), pk = pool(40, 30, 5.5), fl = new Flows(60);
      let pumpT = 0, pumpS = 0, spawn = 0;
      const PS = ['e1', 'e1p', 'e2p', 'e2'], PCG = [{ na: 3 }, { na: 3 }, { k: 2 }, { k: 2 }];
      function layout() {
        const q = lay(ctx, order, ctx.W() < 520 ? 0.66 : 0.52); q.sh = clamp(q.sh, 200, 470); L = q;
        const W = q.W, sh = q.sh; q.ym = Math.round(sh * (sh > 330 ? 0.44 : 0.4)); q.cleft = clamp(sh * 0.15, 36, 64); q.yb = q.ym - 17 - q.cleft; q.cyY0 = q.ym + 20; q.cyY1 = sh - 40;
        q.cx = { nmda: W * 0.17, ampa: W * 0.3, cav: W * 0.44, pump: W * 0.6 }; q.ax = W * 0.76; q.sc = W < 520 ? 0.82 : 1;
      }
      function scatter(a, x0, y0, x1, y1) { a.forEach(p => { if (p.x < 1.001 && p.y < 1.001) { p.x = rand(x0, x1); p.y = rand(y0, y1); } }); }
      function drawCell(g, dt, t) {
        const { W, sh, ym, yb, cleft, cyY0, cyY1, cx, ax, sc } = L, th = 34;
        // terminal
        if (yb > 40) { g.save(); g.fillStyle = 'rgba(111,183,208,.10)'; g.strokeStyle = 'rgba(111,183,208,.45)'; g.lineWidth = 1.5; rr(g, 8, 28, ax - 20, yb - 24, 14); g.fill(); g.stroke(); g.restore(); for (let i = 0; i < 6; i++) { const vx = 30 + i * (ax - 80) / 5, vy = yb - 14 - ((i * 7) % 13); D.vesicle(g, vx, vy, 7, '#ffe066', { dots: 3, t }); } L_(g, W < 520 ? 'Presynaptic terminal' : 'Presynaptic terminal (vesicular glutamate; Ca²⁺-dependent release)', 16, 40, { size: 10, align: 'left', col: '#a8d4e4', bg: true }); }
        else L_(g, 'Presynaptic ▲', 12, yb - 4, { size: 10, align: 'left', col: '#a8d4e4' });
        // astrocyte
        g.save(); g.fillStyle = 'rgba(180,120,60,.10)'; g.strokeStyle = 'rgba(255,176,74,.45)'; g.lineWidth = 1.5; rr(g, ax, Math.max(26, yb - 6), W - ax - 8, ym - Math.max(26, yb - 6) - 17 + 2, 12); g.fill(); g.stroke(); g.restore();
        L_(g, 'Astrocyte', ax + (W - ax) / 2 - 4, Math.max(26, yb - 6) + 12, { size: 10, col: '#ffcf8a' });
        const gy = yb + cleft / 2 + 2, fwd = m.Na < 25 && !S.tbo; // EAAT
        g.save(); g.translate(ax, gy); g.fillStyle = S.tbo ? '#7a4a5a' : (m.Ge > 30 && m.Na > 30 ? '#c04040' : '#d8903a'); rr(g, -6, -16, 12, 32, 5); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.2; g.stroke(); g.restore();
        const rev = m.Na > 30 && !S.tbo; D.arrow(g, rev ? ax + 18 : ax - 16, gy, rev ? ax - 18 : ax + 18, gy, rev ? '#ff6b6b' : '#ffe066', 2.5);
        L_(g, rev ? 'EAAT reversed' : S.tbo ? 'EAAT blocked' : 'EAAT (uptake)', ax - 2, gy + 24, { size: 9.5, col: rev ? '#ff8a8a' : '#ffcf8a', bold: true, bg: true });
        // membrane + channels
        const pump = PS[pumpS];
        D.membrane(g, 0, ym - 17, W, th, { t, gaps: [[cx.nmda, 24 * sc], [cx.ampa, 22 * sc], [cx.cav, 22 * sc], [cx.pump, 28 * sc]], shade: true, above: ym - 17 - 4, below: 4 });
        const nm = m.nmOpen || 0, am = m.Ge / (m.Ge + 200);
        const st = nm > 0.05 ? 'open' : (m.Ge > 4 ? 'blocked' : 'closed');
        D.channel(g, cx.nmda, ym, 'nmda', S.apv ? 'closed' : st, t, { th, scale: sc, mg: S.apv ? 1 : (nm > 0.05 ? 0 : (m.Vm < -50 ? 1 : 0.3)), bound: m.Ge > 4 });
        D.channel(g, cx.ampa, ym, 'ampa', am > 0.25 ? 'open' : (m.Ge > 4 ? 'desens' : 'closed'), t, { th, scale: sc });
        D.channel(g, cx.cav, ym, 'cav', m.Vm > -30 ? 'open' : 'closed', t, { th, scale: sc });
        D.channel(g, cx.pump, ym, 'pump', pump, t, { th, scale: sc, cargo: PCG[pumpS] });
        const ly = sh - 28; const lab = (s, x, c) => L_(g, s, x, ym + th / 2 + 14 > cyY0 ? ym + th / 2 + 12 : ym + th / 2 + 12, { size: 9.5, col: c, bold: true, bg: true });
        lab('NMDAR', cx.nmda, '#ffb0c8'); lab('AMPAR', cx.ampa, '#ffe0a0'); lab('Cav', cx.cav, '#8af0d0'); lab('Na⁺/K⁺ ATPase', cx.pump, '#f0d060');
        if (S.mem > 0.2) { g.save(); g.globalAlpha = clamp(m.blk * 1.5 + 0.3, 0, 1); L_(g, 'MEM', cx.nmda + 22, ym + 26, { size: 9.5, bold: true, col: '#ff6bd8', bg: true }); g.restore(); }
        // particles: glutamate / K in cleft, Na / Ca in cytoplasm
        const cb = [8, yb + 6, ax - 12, ym - 24], yb2 = [8, cyY0 + 12, W - 8, cyY1];
        if (!pg[0].init) { pg.concat(pn, pc, pk).forEach(p => { p.x = rand(10, W - 10); p.y = rand(20, 100); p.init = true; p.vis = 0; }); }
        const ms_ = W < 520 ? 0.5 : 1, ng = clamp(Math.round((3 + 14 * Math.log10(1 + m.Ge) * 0.9) * ms_), 0, 70), nk = clamp(Math.round((4 + (m.ko - 3) * 0.6) * ms_), 3, 40), nn = clamp(Math.round(m.Na * 0.65 * ms_), 3, 52), nc = clamp(Math.round((3 + 12 * Math.log10(Math.max(1, m.Ca / 100))) * ms_), 3, 40);
        const vis = (a, n, bnd, sp) => { for (let i = 0; i < a.length; i++) { const p = a[i], on = i < n; p.a += ((on ? 1 : 0) - p.a) * Math.min(1, dt * 4); if (p.a < 0.02) continue; if (p.x < bnd[0] || p.x > bnd[2] || p.y < bnd[1] || p.y > bnd[3]) { p.x = clamp(p.x, bnd[0], bnd[2]); p.y = clamp(p.y, bnd[1], bnd[3]); } brown(p, dt, bnd, 36); g.globalAlpha = p.a; ion(g, p.x, p.y, sp, p.r); } g.globalAlpha = 1; };
        vis(pg, ng, cb, 'glu'); vis(pk, nk, [8, yb + 6, ax - 12, ym - 24], 'k'); vis(pn, nn, yb2, 'na'); vis(pc, nc, yb2, 'ca');
        // flows through channels
        spawn += dt; const pa = m.A * m.A / (m.A * m.A + 0.0144);
        if (spawn > 0.07) { spawn = 0; if (Math.random() < nm * 1.4) { fl.add('ca', cx.nmda + rand(-3, 3), ym - 34, cx.nmda + rand(-6, 6), ym + 44, 0.7); } if (Math.random() < nm * 0.9) fl.add('na', cx.nmda + rand(-3, 3), ym - 30, cx.nmda + rand(-12, 12), ym + 40, 0.7); if (Math.random() < am * 0.5 * (m.Ge > 4 ? 1 : 0.1)) fl.add('na', cx.ampa, ym - 30, cx.ampa + rand(-10, 10), ym + 40, 0.7); if (Math.random() < clamp((m.Vm + 40) / 25, 0, 1) * 0.5) fl.add('ca', cx.cav, ym - 30, cx.cav + rand(-8, 8), ym + 40, 0.7); }
        pumpT += dt * (0.3 + 1.2 * pa); if (pumpT > 1.1) { pumpT = 0; pumpS = (pumpS + 1) % 4; if (pa > 0.15) { if (pumpS === 2) for (let i = 0; i < 3; i++) fl.add('na', cx.pump + (i - 1) * 4, ym, cx.pump + (i - 1) * 8, ym - 46, 0.9); if (pumpS === 0) for (let i = 0; i < 2; i++) fl.add('k', cx.pump + (i - 0.5) * 8, ym - 46, cx.pump + (i - 0.5) * 5, ym + 40, 0.9); } }
        fl.step(dt, g, 5.5);
        // mitochondrion
        const mx = W * 0.3, my = (cyY0 + cyY1) / 2 + 6, ms = sc * (1 + 0.28 * m.P), P = m.P;
        g.save(); g.translate(mx, my); g.scale(ms, ms); const col = P > 0.5 ? '#a8404f' : '#2f8a78'; g.fillStyle = col + '66'; g.strokeStyle = P > 0.5 ? '#ff8a9a' : '#6fe0c0'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 46, 21, 0, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 1.2; g.strokeStyle = col + 'cc'; g.beginPath(); for (let k = -3; k <= 3; k++) { g.moveTo(k * 11, -17 + Math.abs(k) * 1.4); g.quadraticCurveTo(k * 11 + 6, 0, k * 11, 17 - Math.abs(k) * 1.4); } g.stroke(); g.restore();
        for (let i = 0; i < Math.round(m.mc * 10); i++) ion(g, mx + Math.cos(i * 2.4 + t) * 30 * ms, my + Math.sin(i * 2.4 + t) * 10 * ms, 'ca', 4);
        const nat = Math.round(m.A * 6 * (1 - P)); for (let i = 0; i < nat; i++) ion(g, mx - 30 + i * 12, my - 30 * ms, 'atp', 4.2);
        L_(g, W < 520 ? (P > 0.5 ? 'Mito: mPTP open' : 'Mitochondrion') : P > 0.5 ? 'Mitochondrion: mPTP open, ΔΨm lost' : 'Mitochondrion (ATP, MCU Ca²⁺ uptake)', mx, my + 30 * ms + 10, { size: 9.5, col: P > 0.5 ? '#ff8a9a' : '#8ae0c8', bg: true, bold: true });
        // effector chips
        const chips = [['Calpain', m.Cal, '#ff9a4a'], ['nNOS→ONOO⁻', m.ons, '#ff6bd8'], ['mPTP', m.P, '#ff6b6b'], ['Caspase-3', m.Cs, '#b48cff'], ['Necrosis', m.nec * clamp(m.D * 2, 0, 1), '#ff4a5a']], n = chips.length, cw = (W - 16 - (n - 1) * 5) / n;
        chips.forEach((c, i) => { const x = 8 + i * (cw + 5), y = sh - 32, v = clamp(c[1], 0, 1); g.save(); g.fillStyle = 'rgba(4,16,24,.9)'; rr(g, x, y, cw, 24, 6); g.fill(); g.globalAlpha = 0.15 + 0.75 * v; g.fillStyle = c[2]; rr(g, x, y, cw, 24, 6); g.fill(); g.globalAlpha = 1; g.strokeStyle = v > 0.3 ? c[2] : 'rgba(120,180,200,.3)'; g.lineWidth = 1.2; rr(g, x, y, cw, 24, 6); g.stroke(); g.restore(); L_(g, c[0], x + cw / 2, y + 12, { size: W < 520 ? 9 : 10.5, bold: true, col: v > 0.45 ? '#0a1a22' : '#c4e8f4' }); });
        // top readouts
        L_(g, 'Vm ' + fmt(m.Vm, 0) + ' mV', 12, 14, { size: W < 520 ? 16 : 20, align: 'left', col: C.acc, mono: true, bold: true });
        const dead = m.D > 0.9; L_(g, 't ' + m.t.toFixed(1) + ' min  ·  flow ' + Math.round((S.occ ? S.flow : 1) * 100) + ' %' + (paused ? '  ·  paused' : ''), W - 10, 14, { size: 10.5, align: 'right', col: paused ? C.atp : C.dim, mono: true });
        L_(g, 'EXTRACELLULAR', 10, ym - 24 > 60 ? ym - 24 : yb + 10, { size: 9, align: 'left', col: C.cl, mono: true, alpha: 0.7 }); L_(g, 'CYTOPLASM', 10, ym + 28, { size: 9, align: 'left', col: C.na, mono: true, alpha: 0.7 });
        if (dead) L_(g, 'CELL DEAD', W / 2, ym + 4, { size: 14, bold: true, col: '#ff4a5a', bg: true });
      }
      function drawTissue(g, dt, t) {
        const { W, sh } = L, nx = tis.nx, ny = tis.ny, x0 = 10, y0 = 34, w = W - 20, h = sh - 70, cw = w / nx, ch = h / ny;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const k = j * nx + i, f = tis.f[k], v = tis.v[k]; let col;
          if (v < 0.35) col = 'rgb(200,50,60)'; else if (f < 0.65 && tis.occl) col = 'rgb(240,170,60)'; else if (f < 0.9 && tis.occl) col = 'rgb(120,200,150)'; else col = 'rgb(40,150,150)';
          g.fillStyle = col; g.globalAlpha = 0.35 + 0.5 * (v > 0.35 ? 1 : 0.7); g.fillRect(x0 + i * cw + 0.5, y0 + j * ch + 0.5, cw - 1, ch - 1); g.globalAlpha = 1;
          if (tis.dep[k] > 0.05) { g.fillStyle = 'rgba(210,240,255,' + (0.5 * tis.dep[k]).toFixed(2) + ')'; g.fillRect(x0 + i * cw + 0.5, y0 + j * ch + 0.5, cw - 1, ch - 1); }
        }
        g.strokeStyle = 'rgba(57,225,255,.35)'; g.strokeRect(x0, y0, w, h);
        if (tis.sdT >= 0) { const rr_ = Math.max(0.01, (tis.tt - tis.sdT) * 3.0); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(x0 + (tis.sdS[0] + 0.5) * cw, y0 + (tis.sdS[1] + 0.5) * ch, rr_ * cw, rr_ * ch, 0, 0, TAU); g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.stroke(); g.restore(); g.setLineDash([]); g.lineWidth = 1; }
        const ly = sh - 30, items = [['Normal', 'rgb(40,150,150)'], ['Oligaemic', 'rgb(120,200,150)'], ['Penumbra', 'rgb(240,170,60)'], ['Infarct', 'rgb(200,50,60)'], ['SD wave', '#d2f0ff']]; let lx = 12; items.forEach(it => { g.fillStyle = it[1]; g.fillRect(lx, ly, 12, 12); L_(g, it[0], lx + 16, ly + 6, { size: 10, align: 'left', col: '#c4e8f4' }); lx += 16 + it[0].length * 6.2 + 14; });
        L_(g, 'Cortical tissue map (1 tile ≈ 1 mm): occlusion at left', 12, 14, { size: 11, align: 'left', col: C.acc, bold: true });
        L_(g, 't ' + tis.tt.toFixed(1) + ' min' + (tis.occl ? '' : ' · no occlusion'), W - 10, 14, { size: 10.5, align: 'right', col: C.dim, mono: true });
        if (tis.occl) { const cxp = x0 + 6.5 * cw, cyp = y0 + 4.5 * ch; L_(g, 'CORE', cxp, cyp, { size: 10, bold: true, col: '#fff', bg: true }); }
      }
      function phaseText() {
        if (m.D > 0.9) return ['Cell dead: ' + (m.apo > m.nec ? 'apoptotic' : 'necrotic'), '#ff6b6b'];
        if (m.P > 0.5) return ['mPTP open: ΔΨm lost, cytochrome c release', '#ff9ad8'];
        if (m.Cal > 0.7) return ['Ca²⁺ overload: calpain, nNOS activation', C.ca];
        if (m.Ge > 100) return ['Glutamate flood (vesicular release + reversed EAAT)', C.glu];
        if (m.Vm > -30) return ['Anoxic depolarisation', '#ff9a4a'];
        if (m.Na > 14) return ['Ionic run-down: Na⁺ in, K⁺ out', C.na];
        if (m.A < 0.8) return ['Energy failure: ATP falling', C.atp];
        return ['Resting, balanced', C.ok];
      }
      layout();
      return {
        frame(dt, t) {
          if (L.key !== ctx.W() + 'x' + ctx.H()) layout(); const g = ctx.g;
          if (!paused) { const dm = dt * S.speed; if (S.view === 'cell') sub(dm); else { sub(dm); tis.step(dm); } }
          else if (S.view === 'tissue') { /* tissue frozen while paused */ }
          if (S.view === 'tissue' && paused) tis.step(0);
          if (S.view === 'cell') drawCell(g, dt, t); else drawTissue(g, dt, t);
          if (S.view === 'tissue') { const rc = L.rects.atp; if (rc) plots.tis.draw(g, rc.x, rc.y, rc.w, rc.h * 1.5); } else order.forEach(k => { const rc = L.rects[k]; if (rc) plots[k].draw(g, rc.x, rc.y, rc.w, rc.h); });
          const ph = phaseText(); r.ph.set(ph[0]); r.vm.set(fmt(m.Vm, 0) + ' mV / ' + Math.round(m.A * 100) + ' %'); r.ion.set(fmt(m.Na, 0) + ' / ' + fmt(m.ko, 0) + ' mM'); r.glu.set(fmt(m.Ge, m.Ge < 10 ? 1 : 0) + ' µM / ' + (m.Ca < 1000 ? Math.round(m.Ca) + ' nM' : fmt(m.Ca / 1000, 1) + ' µM'));
          r.fate.set(m.D > 0.5 ? (m.apo > m.nec ? 'apoptosis (caspase-3)' : 'necrosis') : m.P > 0.5 ? 'committed: ' + (m.apo > m.nec ? 'apoptosis' : 'necrosis') : 'viable'); r.tis.set(Math.round(tis.infarct * 100) + ' % / ' + Math.round(tis.pen * 100) + ' %');
        },
        resize() { layout(); }
      };
    }
  });

  /* =====================================================================
     2. NEURODEGENERATION: nucleation-elongation kinetics in a neuron network (time units per disease)
     ===================================================================== */
  const ND = {
    ad: { name: "Alzheimer's disease", sp: 'Aβ42', col: '#ff9a6a', reg: ['Entorhinal cortex', 'Hippocampus', 'Neocortex'], stage: ['Braak I–II', 'Braak III–IV', 'Braak V–VI'], target: 1, thr: 30, unit: 'years', ts: 1, sev: 0.5, risk: 'APOE ε4', body: 'Amyloid plaque', sevLab: v => 'PSEN1/APP mutation: Aβ42:Aβ40 ≈ ' + (0.08 + 0.35 * v).toFixed(2) },
    pd: { name: "Parkinson's disease", sp: 'α-synuclein', col: '#8ad0ff', reg: ['Dorsal motor nucleus X', 'Substantia nigra (SNc)', 'Neocortex'], stage: ['Braak 1–2', 'Braak 3–4', 'Braak 5–6'], target: 1, thr: 60, unit: 'years', ts: 1, sev: 0.5, risk: 'GBA / LRRK2', body: 'Lewy body', sevLab: v => v < 0.2 ? 'normal SNCA (2 copies)' : v < 0.5 ? 'SNCA triplication / risk variants' : 'SNCA A53T / duplication' },
    hd: { name: "Huntington's disease", sp: 'mutant huntingtin', col: '#c8a0ff', reg: ['Cortex (input)', 'Striatum (MSNs)', 'Globus pallidus'], stage: ['', 'Vonsattel 1–4', ''], target: 1, thr: 35, unit: 'years', ts: 1, sev: 0.5, risk: 'somatic CAG expansion', body: 'Nuclear inclusion', sevLab: v => 'CAG repeats = ' + Math.round(28 + 36 * v) + (28 + 36 * v >= 36 ? ' (pathogenic, ≥ 36)' : ' (normal)') },
    als: { name: 'ALS / FTD spectrum', sp: 'TDP-43 / SOD1', col: '#ffd080', reg: ['Motor cortex (UMN)', 'Brainstem', 'Spinal cord (LMN)'], stage: ['', '', ''], target: 2, thr: 50, unit: 'months', ts: 1, sev: 0.6, risk: 'C9orf72 expansion', body: 'Cytoplasmic aggregate', sevLab: v => v < 0.4 ? 'sporadic (TDP-43)' : v < 0.75 ? 'SOD1 A4V / TARDBP missense' : 'C9orf72 (GGGGCC)n expansion' },
    prion: { name: 'Prion disease (CJD)', sp: 'PrPSc', col: '#ff6b8a', reg: ['Lymphoid tissue / gut', 'Brainstem, thalamus', 'Cerebral cortex'], stage: ['peripheral', 'neuroinvasion', 'spongiform change'], target: 2, thr: 35, unit: 'months', ts: 8, sev: 0.2, risk: 'PRNP M129V / E200K', body: 'PrPSc amyloid', sevLab: v => v < 0.3 ? 'sporadic / acquired' : v < 0.6 ? 'PRNP E200K (familial)' : 'PRNP P102L (GSS)' }
  };
  const NDN = 36;
  function ndGraph() {
    const adj = Array.from({ length: NDN }, () => []), link = (a, b) => { if (a !== b && !adj[a].includes(b)) { adj[a].push(b); adj[b].push(a); } };
    for (let c = 0; c < 3; c++) for (let i = 0; i < 12; i++) { link(c * 12 + i, c * 12 + (i + 1) % 12); link(c * 12 + i, c * 12 + (i + 3) % 12); }
    for (let i = 0; i < 12; i++) { link(i, 12 + i); link(12 + i, 24 + i); link(i, 12 + (i + 5) % 12); link(12 + i, 24 + (i + 5) % 12); }
    return adj;
  }
  function ndNew() { const W = [1, 0.3, 0.1]; return Array.from({ length: NDN }, (_, i) => ({ m: 1, P: 0, M: 0, v: 1, dead: false, w: W[Math.floor(i / 12)], el: 0 })); }
  // p: {s, kc, kp, k2, kn, beta, kd, kdie, ts}; adj; dt in time units
  function ndStep(n, adj, p, dt) {
    const dP = ndStep.buf || (ndStep.buf = new Float64Array(NDN));
    for (let i = 0; i < NDN; i++) { const a = n[i]; if (a.dead) { dP[i] = 0; continue; } let sum = 0; const L = adj[i]; for (let k = 0; k < L.length; k++) { const b = n[L[k]]; if (!b.dead) sum += Math.tanh(b.M / 0.3); } dP[i] = p.beta * sum; }
    for (let i = 0; i < NDN; i++) {
      const a = n[i]; if (a.dead) continue;
      if (a.m > 0.05 && Math.random() < p.lam * a.w * a.m * a.m * dt * p.ts) a.P += 0.002;
      const nuc = 0, sec = p.k2 * a.m * a.m * a.M, el = 2 * p.kp * a.m * a.P; a.el = el;
      const dM = el + 2 * nuc + 2 * sec - p.kd * a.M, dm = p.s - p.kc * a.m - (el + 2 * nuc + 2 * sec);
      a.m = Math.max(0, a.m + dm * dt * p.ts); a.M = Math.max(0, a.M + dM * dt * p.ts); a.P = Math.max(0, a.P + (nuc + sec + dP[i] - p.kd * a.P) * dt * p.ts);
      a.v -= p.kdie * Math.pow(a.M / (a.M + 0.35), 3) * dt * p.ts; if (a.v < 0.2) { a.dead = true; a.v = 0; }
    }
  }
  window.CELLK.ndStep = ndStep; window.CELLK.ndNew = ndNew; window.CELLK.ndGraph = ndGraph;

  CL.register({
    id: 'neurodegen', group: 'Disease mechanisms', title: 'Neurodegeneration: misfolding and spread', level: 'advanced',
    summary: 'Pick Alzheimer\'s, Parkinson\'s, Huntington\'s, ALS or prion disease. A nucleation-elongation (plus secondary nucleation) kinetic model runs in each neuron of a 36-neuron network with prion-like seed transfer, so you can see the lag phase, spread along connections (Braak staging), neuron loss, and the effect of therapy.',
    refs: ['Kandel 6e ch.60', 'Knowles et al. 2014 Nat Rev Mol Cell Biol', 'Braak & Braak 1991', 'Prusiner 2012 Science', 'Hardy & Selkoe 2002 Science'],
    build(ctx) {
      D = ctx.draw; const { ui } = ctx;
      const S = { dis: 'ad', prod: 1, clear: 1, sev: 0.5, speed: 3, risk: false, aso: false, auto: false, focus: 0 };
      let nn = ndNew(), adj = ndGraph(), tt = 0, L = null, paused = false, hold = null, onset = null, pos = [], flows = new Flows(50), ph = 0, mFl = new Flows(40), clickSeed = 0;
      const dd = () => ND[S.dis];
      const par = () => {
        const d = dd(), sev = S.sev, p = { ts: d.ts, s: 0.2 * S.prod * (S.aso ? 0.3 : 1), kc: 0.2 * (S.clear > 1 ? 1 + (S.clear - 1) * 0.5 : 1) * (S.risk ? 0.7 : 1), kp: 1.5, k2: 0.03 * (S.risk ? 1.5 : 1), lam: 2e-5 * Math.pow(10, 3.5 * sev) * (S.risk ? 3 : 1), beta: 3e-4, kd: 0.02 * S.clear * (S.risk ? 0.6 : 1), kdie: 0.12 };
        if (S.dis === 'als') p.kdie = 0.18; return p;
      };
      const plots = {
        k: ctx.plot({ title: 'Aggregation kinetics (focus neuron)', series: [{ key: 'm', label: 'monomer', col: '#8ad0ff', w: 2 }, { key: 'M', label: 'aggregate mass', col: '#ff9a6a', w: 2.2 }, { key: 'P', label: 'seeds ×', col: '#ffe066' }], yMin: 0, yMax: 105, yUnit: '% of max', xUnit: 'years', win: 60 }),
        s: ctx.plot({ title: 'Neurons surviving by region', series: [{ key: 'r0', label: 'R1', col: '#7cffc9', w: 2 }, { key: 'r1', label: 'R2', col: '#ffb04a', w: 2 }, { key: 'r2', label: 'R3', col: '#b48cff', w: 2 }], yMin: 0, yMax: 100, yUnit: '% alive', xUnit: 'years', win: 60, lines: [] })
      };
      const hist = { n: 0 };
      function pushPlots() { const f = nn[S.focus]; plots.k.push(tt, { m: f.m * 100, M: Math.min(105, f.M / 2 * 100), P: Math.min(105, Math.sqrt(f.P / 0.2) * 100) }); const v = {}; for (let c = 0; c < 3; c++) { let a = 0; for (let i = 0; i < 12; i++) if (!nn[c * 12 + i].dead) a++; v['r' + c] = a / 12 * 100; } plots.s.push(tt, v); checkOnset(v); }
      function checkOnset(v) { const d = dd(); if (onset == null && 100 - v['r' + d.target] >= d.thr) onset = tt; }
      function setDisease(id, keep) {
        S.dis = id; const d = dd(); if (!keep) { S.sev = d.sev; sSev.set(d.sev * 100, true); } plots.k.set('xUnit', d.unit); plots.s.set('xUnit', d.unit); plots.s.set('lines', [{ y: 100 - d.thr, label: 'symptom threshold (' + d.thr + ' % loss)', col: '#ff8a8a' }]);
        plots.s.set('series', [{ key: 'r0', label: d.reg[0].split(' ')[0] + ' ' + (d.reg[0].split(' ')[1] || ''), col: '#7cffc9', w: 2 }, { key: 'r1', label: d.reg[1].split(' ')[0] + ' ' + (d.reg[1].split(' ')[1] || ''), col: '#ffb04a', w: 2 }, { key: 'r2', label: d.reg[2].split(' ')[0] + ' ' + (d.reg[2].split(' ')[1] || ''), col: '#b48cff', w: 2 }]);
        selDis.set(id, true); reset();
      }
      function reset(noSeed) { nn = ndNew(); tt = 0; onset = null; paused = false; hold = null; tPause.set(false, true); plots.k.clear(); plots.s.clear(); flows.a.length = 0; mFl.a.length = 0; pushPlots(); if (S.dis === 'prion' || noSeed === 'seed') seed(0); }
      function seed(i, amt) { nn[i].P += amt || 0.004; S.focus = i; }
      function advance(dt) { let left = dt, k = 0; const p = par(); while (left > 1e-9 && k++ < 200) { const h = Math.min(0.05, left); left -= h; ndStep(nn, adj, p, h); tt += h; ph += h; if (ph > 0.3) { ph = 0; pushPlots(); } if (hold && hold()) { paused = true; tPause.set(true, true); hold = null; break; } } }
      function seek(fn, tmax) { reset('seed'); let n = 0; const p = par(); while (tt < tmax && !fn() && n++ < 100000) { ndStep(nn, adj, p, 0.1); tt += 0.1; if (n % 3 === 0) pushPlots(); } paused = true; tPause.set(true, true); }
      const regAlive = c => { let a = 0; for (let i = 0; i < 12; i++) if (!nn[c * 12 + i].dead) a++; return a / 12; };
      const selDis = ui.select('Disease', [['ad', "Alzheimer's disease (Aβ, tau)"], ['pd', "Parkinson's disease (α-synuclein)"], ['hd', "Huntington's disease (polyQ)"], ['als', 'ALS (TDP-43, SOD1, C9orf72)'], ['prion', 'Prion disease (PrPSc)']], 'ad', v => setDisease(v));
      const sSev = ui.slider('Mutation / genetic risk severity', 0, 100, 1, 50, v => { S.sev = v / 100; });
      const sProd = ui.slider('Production (expression, processing)', 0.2, 2, 0.05, 1, v => S.prod = v, '×');
      const sCl = ui.slider('Proteostasis (autophagy, UPS) capacity', 0.2, 3, 0.05, 1, v => S.clear = v, '×');
      const sSpd = ui.slider('Time compression', 0.5, 15, 0.5, S.speed, v => S.speed = v, 'units/s');
      ui.button('Inoculate seed (focus neuron)', () => { seed(S.focus); });
      ui.button('Reset', () => { reset(); });
      const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
      ui.toggle('Risk allele present', false, v => S.risk = v);
      ui.toggle('Lower production (ASO / secretase inhibitor)', false, v => S.aso = v);
      const rD = ui.readout('Genotype'), rP = ui.readout('Region survival'), rO = ui.readout('Symptom onset'), rF = ui.readout('Focus neuron');
      ctx.onClick((x, y) => { let b = -1, bd = 18; pos.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) { S.focus = b; seed(b, 0.004); } });
      ctx.text(`<p><b>Common theme: a misfolded protein that templates its own conversion.</b> A soluble monomer (α-helix/random coil) converts to a β-sheet-rich fibril. <i>Primary nucleation</i> is slow and rate-limiting (the lag phase, years to decades); fibril ends then <i>elongate</i> by monomer addition and surfaces catalyse <i>secondary nucleation</i>, so growth is exponential and sigmoidal (like a ThT fluorescence curve).</p>
<p class="eq">dP/dt = k<sub>n</sub>m<sup>2</sup> + k<sub>2</sub>m<sup>2</sup>M + β·Σ tanh(M<sub>j</sub>/0.3) − k<sub>d</sub>P<br>dM/dt = 2k<sub>+</sub>mP + 2k<sub>n</sub>m<sup>2</sup> + 2k<sub>2</sub>m<sup>2</sup>M − k<sub>d</sub>M<br>dm/dt = s − k<sub>c</sub>m − dM/dt(formation)</p>
<p>m = monomer, P = number of fibril ends (seeds), M = aggregate mass; s = production, k<sub>c</sub> = monomer clearance, k<sub>d</sub> = aggregate clearance (autophagy, UPS, microglia). The β term transfers seeds along synaptic connections (trans-synaptic spread, exosomes, tunnelling nanotubes), which gives the stereotyped <b>Braak-like staging</b>. Click any neuron to inoculate it. Parameters are scaled so time is in years (AD, PD, HD) or months (ALS, prion).</p>
<p><b>Alzheimer's.</b> APP is cleaved either by α-secretase (ADAM10, inside the Aβ region: non-amyloidogenic) or by β-secretase (BACE1) then γ-secretase (presenilin-1/2, nicastrin, Aph-1, Pen-2) to release Aβ40/Aβ42. Mutations in APP, PSEN1, PSEN2 raise the Aβ42:40 ratio (early-onset familial AD); APOE ε4 (×3 heterozygous, ×8–12 homozygous) impairs clearance. Oligomers (not just plaques) are synaptotoxic; Aβ then drives tau hyperphosphorylation (GSK-3β, Cdk5), tau detaches from microtubules and forms paired-helical-filament tangles (3R/4R), which correlate with cognitive decline and spread from the entorhinal cortex to hippocampus to neocortex. Cholinergic loss (nucleus basalis) is the target of donepezil, rivastigmine, galantamine.</p>
<p><b>Parkinson's.</b> α-synuclein (SNCA; natively unfolded, presynaptic) forms fibrils in Lewy bodies and neurites. PINK1 accumulates on depolarised mitochondria and recruits the E3 ligase Parkin, which ubiquitinates outer-membrane proteins for mitophagy; LRRK2 gain-of-function kinase mutations (G2019S), GBA (glucocerebrosidase) and DJ-1 are other genes. Symptoms appear after ≥ 60 % of SNc dopamine neurons (and ≈ 80 % of striatal dopamine) are lost. <b>Huntington's.</b> A CAG repeat in exon 1 of HTT (&lt; 27 normal; ≥ 36–40 disease; anticipation through paternal expansion) encodes a polyglutamine tract; cleaved N-terminal fragments aggregate in nuclear inclusions; medium spiny neurons of the indirect pathway die first (chorea). <b>ALS.</b> SOD1 (toxic gain of function), TDP-43 and FUS (nuclear RNA-binding proteins that mislocalise to cytoplasm) and C9orf72 GGGGCC expansion (RNA foci, dipeptide repeats; the commonest genetic cause of ALS/FTD). <b>Prions.</b> PrP<sup>C</sup> (α-helical, GPI-anchored, PRNP) is converted by PrP<sup>Sc</sup> (β-sheet, protease-resistant) in a templated reaction; transmissible (kuru, vCJD, scrapie, BSE), inherited (E200K, P102L) or sporadic (M129V homozygosity).</p>
<div class="clin"><b>Clinical and pharmacology.</b> No therapy stops neurodegeneration. AD: <b>donepezil</b> (AChE inhibitor), <b>memantine</b> (NMDAR), and anti-amyloid antibodies (<b>lecanemab</b>, donanemab) that clear plaque and modestly slow decline (ARIA risk); BACE inhibitors failed. PD: <b>L-DOPA + carbidopa</b> (symptomatic; dyskinesias), MAO-B inhibitors, deep brain stimulation of STN; MPTP (via MPP⁺ uptake by DAT, complex I inhibition) is the toxin model. HD: tetrabenazine/valbenazine (VMAT2) for chorea; HTT-lowering antisense oligonucleotides tested. ALS: <b>riluzole</b> (glutamate release), edaravone, <b>tofersen</b> (SOD1 ASO). Try the therapy toggles: lowering production or raising clearance delays the lag phase, but once exponential growth and seed spread are under way, treatment must start early.</div>`);
      const stepTo = (dis, fn, tmax, o) => { setDisease(dis, o && o.keep); if (o && o.fn) o.fn(); seek(fn, tmax); };
      const steps = ctx.steps([
        { t: 'Proteostasis keeps a balance', d: 'A healthy neuron makes a soluble protein (say 1 unit), clears it (k<sub>c</sub>, by the ubiquitin-proteasome system and chaperone-mediated autophagy) and has no aggregates. Production and clearance balance. Aggregation requires an unlikely <b>primary nucleation</b> event (an unfolded monomer meeting others in the right orientation), so the neuron stays healthy for decades. Ageing, genetic risk and stress reduce clearance. Press Play at the bottom to watch.', enter() { setDisease('ad'); } },
        { t: 'AD: APP processing', d: 'APP is a single-pass membrane protein. <b>α-secretase</b> cuts inside Aβ (non-amyloidogenic, releasing sAPPα). <b>β-secretase (BACE1)</b> cuts at the N-terminus of Aβ, leaving a membrane-bound C99 stub; <b>γ-secretase</b> (presenilin) then cuts inside the membrane at variable positions, releasing Aβ40 (≈ 90 %) or the aggregation-prone <b>Aβ42</b> (≈ 10 %). PSEN1/2 or APP mutations raise Aβ42:40 (drag the severity slider).', enter() { setDisease('ad'); paused = false; } },
        { t: 'AD: lag phase and exponential growth', d: 'Aβ42 monomers nucleate slowly (lag phase, left of the curve), then fibrils elongate and <b>secondary nucleation on fibril surfaces</b> produces new seeds: growth accelerates to a plateau as monomer is depleted. This sigmoidal curve is what ThT fluorescence assays show in vitro. Frozen when the focus neuron holds 50 % of its maximal aggregate mass. Oligomers, rather than plaques, are the most synaptotoxic species.', enter() { setDisease('ad'); S.focus = 0; seek(() => nn[0].M > 0.9, 80); } },
        { t: 'AD: tau and spread (Braak)', d: 'Aβ oligomers promote tau hyperphosphorylation (GSK-3β, Cdk5, via NMDAR/Ca²⁺ and Fyn); tau leaves microtubules, mislocalises to dendrites and forms neurofibrillary tangles. Pathology spreads along connections: <b>entorhinal cortex → hippocampus → neocortex</b> (Braak I–II, III–IV, V–VI), because misfolded seeds cross synapses and template the next neuron. Frozen when the hippocampus has lost 15 % of its neurons.', enter() { setDisease('ad'); seek(() => regAlive(1) < 0.85, 120); } },
        { t: 'PD: α-synuclein and mitophagy', d: 'Natively unfolded α-synuclein (presynaptic, binds SNARE-associated vesicles) converts to β-sheet fibrils that fill <b>Lewy bodies</b>. In the production panel, damaged mitochondria lose membrane potential; <b>PINK1</b> accumulates on the outer membrane and recruits <b>Parkin</b>, which tags the organelle with ubiquitin for autophagosome engulfment (mitophagy). Loss-of-function PINK1/PARK2 (autosomal-recessive early-onset PD) or LRRK2 gain-of-function impairs this quality control.', enter() { setDisease('pd'); paused = false; } },
        { t: 'PD: threshold for symptoms', d: 'Dopamine neurons of the substantia nigra pars compacta are especially vulnerable (long, branched, unmyelinated axons, high Ca²⁺ pacemaking load, dopamine oxidation). Motor symptoms (bradykinesia, rigidity, rest tremor) only emerge once ≥ <b>60 %</b> of SNc neurons are lost, because compensation in the remaining cells hides the deficit. Braak stages 1–2 (brainstem, olfactory) precede nigral involvement (anosmia, REM sleep behaviour disorder, constipation come early). Frozen at the symptom threshold.', enter() { setDisease('pd'); seek(() => onset != null, 150); } },
        { t: 'HD: CAG repeat and polyglutamine', d: 'HTT exon 1 contains a CAG repeat encoding polyglutamine. Normal alleles have 6–26 repeats; ≥ 40 is fully penetrant, 36–39 reduced penetrance. <b>Longer repeats nucleate exponentially faster</b> (slider: severity maps to repeat number), so onset is earlier: 40 CAG gives onset ≈ 45 y, 60 CAG juvenile. Repeats expand in the male germline (anticipation) and in striatal neurons somatically. Aggregates form nuclear inclusions; GABAergic medium spiny neurons of the indirect pathway die first, causing chorea.', enter() { setDisease('hd'); paused = false; } },
        { t: 'ALS: SOD1, TDP-43, C9orf72', d: 'Motor neurons die in cortex, brainstem and spinal cord. <b>TDP-43</b> (nuclear RNA-binding protein) leaves the nucleus and forms phosphorylated cytoplasmic inclusions (&gt; 95 % of ALS). <b>SOD1</b> mutations (≈ 20 % of familial) cause toxic misfolding of a normally protective enzyme. <b>C9orf72</b> GGGGCC expansions give RNA foci, dipeptide repeat proteins and haploinsufficiency (ALS and frontotemporal dementia). Excitotoxicity and glial non-cell-autonomous toxicity add to the loss. Median survival is 2–4 years from onset (time axis in months).', enter() { setDisease('als'); paused = false; } },
        { t: 'Prion: templated conversion', d: 'PrP<sup>C</sup> (GPI-anchored, α-helical) meets PrP<sup>Sc</sup> (β-sheet, protease-resistant): the template converts it, producing exponential replication of an infectious protein with no nucleic acid. Infection from the periphery (lymphoid follicular dendritic cells) travels along nerves to the CNS (neuroinvasion), then spongiform change and rapid dementia (months). Time axis in months. Same kinetic model, much higher secondary rate.', enter() { setDisease('prion'); paused = false; } },
        { t: 'Therapy: when does it help?', d: 'The same network with lowered production (antisense, secretase inhibitor) and higher proteostasis. Compare onset times: reducing the monomer supply slows nucleation by m² (a 70 % cut reduces rate ≈ 10-fold), so early intervention in the lag phase is effective. After exponential growth and seed spread, removing monomer barely helps, which explains the failure of BACE inhibitors in symptomatic AD and why trials now target preclinical disease.', enter() { setDisease('ad'); S.aso = true; sProd.set(1, true); ctxToggles(); } }
      ]);
      function ctxToggles() { /* aso toggle button has its own state; leave visual state synced by user */ }

      /* ---- layout and drawing ---- */
      function layout() {
        const q = lay(ctx, ['k', 's'], ctx.W() < 520 ? 0.64 : 0.47), W = q.W, mob = W < 560, sh = q.sh;
        q.mp = mob ? { x: 6, y: 4, w: W - 12, h: Math.round(sh * 0.52) } : { x: 6, y: 4, w: Math.round(W * 0.56), h: sh - 8 };
        q.np = mob ? { x: 6, y: q.mp.h + 8, w: W - 12, h: sh - q.mp.h - 12 } : { x: q.mp.w + 12, y: 4, w: W - q.mp.w - 18, h: sh - 8 };
        q.nodes = []; const np = q.np; const cw = np.w / 3;
        for (let c = 0; c < 3; c++) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, rx = Math.min(cw * 0.42, 62), ry = Math.min((np.h - 56) * 0.46, 80); q.nodes.push({ x: np.x + cw * (c + 0.5) + Math.cos(a) * rx * (0.6 + 0.4 * ((i * 5) % 3) / 2), y: np.y + 24 + (np.h - 24) * 0.5 + Math.sin(a) * ry * (0.65 + 0.35 * ((i * 7) % 3) / 2) }); }
        L = q; pos = q.nodes;
      }
      layout(); setDisease('ad');
      const accent = () => dd().col;
      function drawProduction(g, p, dt, t) {
        const d = dd(), f = nn[S.focus], mono = f.m, agg = clamp(f.M / 1.5, 0, 1), pr = S.prod * (S.aso ? 0.3 : 1);
        panel(g, p.x, p.y, p.w, p.h); const stack = p.h > p.w * 0.75, hw = p.w * 0.5; L_(g, 'Production / processing', p.x + 8, p.y + 11, { size: 10.5, align: 'left', col: '#a8d4e4', bold: true });
        const x0 = p.x, y0 = p.y + 22, w = stack ? p.w - 6 : hw - 6, h = stack ? Math.round(p.h * 0.5) - 26 : p.h - 26;
        g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
        const u = (t * 0.25 * pr) % 1;
        if (S.dis === 'ad') {
          const my = y0 + h * 0.5;
          D.membrane(g, x0, my - 11, w, 22, { t, shade: false });
          const n = Math.max(2, Math.round(w / 70));
          for (let i = 0; i < n; i++) {
            const cx = x0 + (i + 0.5) * w / n, ph_ = (u + i / n) % 1, cut1 = ph_ > 0.25, cut2 = ph_ > 0.5, rel = ph_ > 0.62;
            // APP helix and ectodomain
            g.fillStyle = '#6bd0a0'; rr(g, cx - 4, my - 18, 8, 36, 3); g.fill();
            if (!cut1) { g.fillStyle = 'rgba(111,224,168,.45)'; g.beginPath(); g.ellipse(cx - 6, my - 30, 15, 9, 0, 0, TAU); g.fill(); } else { const dr = clamp((ph_ - 0.25) * 4, 0, 1); g.globalAlpha = 1 - dr; g.fillStyle = 'rgba(111,224,168,.45)'; g.beginPath(); g.ellipse(cx - 6 - dr * 18, my - 30 - dr * 12, 15, 9, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
            if (ph_ > 0.22 && ph_ < 0.36) L_(g, 'BACE1', cx + 14, my - 24, { size: 9, col: '#ff9a9a', bold: true });
            if (ph_ > 0.48 && ph_ < 0.62) L_(g, 'γ-sec', cx + 14, my + 22, { size: 9, col: '#ffd24a', bold: true });
            if (rel) { const dr = clamp((ph_ - 0.62) * 3, 0, 1); g.fillStyle = d.col; g.beginPath(); g.arc(cx + 2 + Math.sin(t * 2 + i) * 3, my - 20 - dr * 40, 3.6, 0, TAU); g.fill(); }
          }
          L_(g, 'α-secretase path: sAPPα + p3 (no Aβ)', x0 + 6, y0 + h - 8, { size: 9, align: 'left', col: '#8ae0b0' }); L_(g, 'APP → C99 (BACE1) → Aβ (γ-secretase)', x0 + 6, y0 + 8, { size: 9, align: 'left', col: d.col });
          // tau row
          const ty = y0 + h * 0.84, hp = clamp(f.M / 1.0, 0, 1); g.strokeStyle = '#8aa0b0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0 + 4, ty - 3); g.lineTo(x0 + w - 4, ty - 3); g.moveTo(x0 + 4, ty + 3); g.lineTo(x0 + w - 4, ty + 3); g.stroke();
          for (let i = 0; i < 8; i++) { const tx = x0 + 14 + i * (w - 28) / 7, off = hp > (i % 4) / 4 ? 8 + (i % 3) * 3 : 0; g.fillStyle = off ? '#ff6b6b' : '#ffe066'; g.fillRect(tx - 1.5, ty - 7 - off * 0.7, 3, 14); if (off) L_(g, 'P', tx, ty - 12 - off * 0.7, { size: 7, col: '#ff9a9a' }); }
          if (hp > 0.6) { g.fillStyle = 'rgba(255,107,107,.55)'; g.beginPath(); g.arc(x0 + w - 20, ty, 8 + hp * 3, 0, TAU); g.fill(); }
          L_(g, hp > 0.5 ? 'tau hyperphosphorylated → tangles' : 'tau on microtubule', x0 + 6, ty + 18, { size: 9, align: 'left', col: hp > 0.5 ? '#ff9a9a' : '#a8c4d4' });
        } else if (S.dis === 'pd') {
          const mx = x0 + w * 0.34, my = y0 + h * 0.46, e = clamp(S.clear * (1 - 0.8 * S.sev) * (S.risk ? 0.5 : 1), 0, 1.5), dmg = clamp(1 - e * 0.8, 0, 1);
          g.fillStyle = dmg > 0.5 ? 'rgba(168,64,79,.45)' : 'rgba(47,138,120,.5)'; g.strokeStyle = dmg > 0.5 ? '#ff8a9a' : '#6fe0c0'; g.lineWidth = 2; g.beginPath(); g.ellipse(mx, my, 34, 18, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); for (let k = -2; k <= 2; k++) { g.moveTo(mx + k * 10, my - 12); g.quadraticCurveTo(mx + k * 10 + 5, my, mx + k * 10, my + 12); } g.stroke();
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.4; g.fillStyle = '#ffe066'; g.beginPath(); g.arc(mx + Math.cos(a) * 37, my + Math.sin(a) * 21, 3.2, 0, TAU); g.fill(); }
          L_(g, 'PINK1 on outer membrane (ΔΨm loss)', Math.max(x0 + 95, mx), my - 30, { size: 9, col: '#ffe066' });
          const px = mx + 52 + 2 * Math.sin(t * 2); g.fillStyle = '#4a8ae0'; g.beginPath(); g.arc(px, my - 8, 8, 0, TAU); g.fill(); L_(g, 'Parkin', px, my - 8, { size: 8, col: '#fff', bold: true });
          for (let i = 0; i < 4; i++) { g.fillStyle = '#ff9ad8'; g.beginPath(); g.arc(mx + 30 + i * 9, my + 22, 2.6, 0, TAU); g.fill(); } L_(g, 'ubiquitin', mx + 46, my + 33, { size: 8, col: '#ff9ad8' });
          const ap = (u * 1.4) % 1; if (e > 0.35) { g.strokeStyle = 'rgba(138,208,255,' + (0.35 + 0.5 * ap) + ')'; g.lineWidth = 2.5; g.beginPath(); g.arc(mx, my, 40 - 6 * (1 - ap), 0, TAU * (0.3 + 0.7 * ap)); g.stroke(); }
          L_(g, e > 0.35 ? 'Mitophagy active (autophagosome)' : 'Mitophagy FAILS (LRRK2 / PINK1 loss)', x0 + w * 0.5, y0 + h - 12, { size: 9.5, col: e > 0.35 ? '#8ad0ff' : '#ff8a8a', bold: true });
          if (dmg > 0.5) for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,90,90,.8)'; g.beginPath(); g.arc(mx + Math.cos(i * 2.3 + t) * 22, my - 20 - ((t * 20 + i * 12) % 26), 2, 0, TAU); g.fill(); }
        } else if (S.dis === 'hd') {
          const nrep = Math.round(28 + 36 * S.sev), cols = Math.max(6, Math.floor((w - 12) / 12)), path = nrep >= 36;
          for (let i = 0; i < nrep; i++) { const c = i % cols, r = Math.floor(i / cols); g.fillStyle = i >= 22 && path ? '#ff6b9a' : i >= 22 ? '#ffcf70' : '#5a8aa8'; g.fillRect(x0 + 6 + c * 12, y0 + 6 + r * 11, 10, 8); }
          const ry = y0 + 6 + Math.ceil(nrep / cols) * 11 + 12; L_(g, 'CAG × ' + nrep + (path ? '  (≥ 36: pathogenic)' : '  (normal)'), x0 + 6, ry, { size: 10, align: 'left', col: path ? '#ff9ab8' : '#a8d4e4', bold: true });
          const by = Math.min(y0 + h - 18, ry + 22); g.strokeStyle = '#9ab8c8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + 6, by); g.lineTo(x0 + 30, by); g.stroke(); g.strokeStyle = path ? '#ff6b9a' : '#ffcf70'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0 + 30, by); g.lineTo(x0 + 30 + Math.min(w - 70, (nrep - 20) * 4), by); g.stroke(); g.strokeStyle = '#9ab8c8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + 30 + Math.min(w - 70, (nrep - 20) * 4), by); g.lineTo(x0 + w - 6, by); g.stroke();
          L_(g, 'HTT exon 1: Q-tract', x0 + 6, by + 12, { size: 9, align: 'left', col: '#a8c4d4' });
        } else if (S.dis === 'als') {
          const nx = x0 + w * 0.5, ny = y0 + h * 0.42, nuc = clamp(1 - agg * 0.75, 0.2, 1); g.fillStyle = 'rgba(70,110,170,.25)'; g.strokeStyle = 'rgba(138,200,255,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(nx, ny, w * 0.3, h * 0.3, 0, 0, TAU); g.fill(); g.stroke(); L_(g, 'Nucleus', nx, ny - h * 0.3 + 10, { size: 9, col: '#8ac8ff' });
          for (let i = 0; i < 14; i++) { const inN = i / 14 < nuc, a = i * 2.4 + t * 0.3; const rx = inN ? w * 0.2 : w * 0.42, ry = inN ? h * 0.16 : h * 0.44; g.fillStyle = inN ? '#ffd080' : '#ff8a5a'; g.beginPath(); g.arc(nx + Math.cos(a) * rx * (0.5 + 0.5 * ((i * 3) % 4) / 3), ny + Math.sin(a) * ry * (0.5 + 0.5 * ((i * 5) % 4) / 3) + (inN ? 0 : h * 0.18), 3.6, 0, TAU); g.fill(); }
          L_(g, 'TDP-43: ' + Math.round(nuc * 100) + ' % nuclear', x0 + 6, y0 + h - 22, { size: 9.5, align: 'left', col: '#ffd080', bold: true }); L_(g, S.sev > 0.75 ? 'C9orf72 repeat RNA foci + DPRs' : S.sev > 0.4 ? 'SOD1 misfolded dimers' : 'cytoplasmic pTDP-43 inclusions', x0 + 6, y0 + h - 8, { size: 9, align: 'left', col: '#a8c4d4' });
        } else {
          const my = y0 + h * 0.55; D.membrane(g, x0, my - 10, w, 20, { t, shade: false });
          const n = Math.max(3, Math.round(w / 34)); for (let i = 0; i < n; i++) { const cx = x0 + (i + 0.5) * w / n, conv = (agg * 1.1 + u * 0.2 + i * 0.07) % 1 < agg * 0.9; g.fillStyle = conv ? '#ff6b8a' : '#6bd0a0'; g.fillRect(cx - 1.5, my - 10, 3, 14); g.strokeStyle = conv ? '#ff6b8a' : '#6bd0a0'; g.lineWidth = 2; g.beginPath(); if (conv) { g.moveTo(cx - 8, my - 30); g.lineTo(cx, my - 20); g.lineTo(cx + 8, my - 30); g.moveTo(cx - 8, my - 38); g.lineTo(cx, my - 28); g.lineTo(cx + 8, my - 38); } else { for (let k = 0; k < 16; k++) g.lineTo(cx + Math.sin(k * 0.9) * 7, my - 18 - k * 1.2); } g.stroke(); }
          L_(g, 'GPI-anchored PrPC (green, helical) → PrPSc (red, β-sheet)', x0 + 6, y0 + 8, { size: 9, align: 'left', col: '#a8d4e4' }); L_(g, 'template-directed conversion at the membrane', x0 + 6, y0 + h - 8, { size: 9, align: 'left', col: '#ff9ab0' });
        }
        g.restore();
        // aggregation panel (right half)
        const ax = stack ? p.x : p.x + hw, ay = stack ? p.y + Math.round(p.h * 0.5) + 14 : p.y + 22, aw = stack ? p.w - 6 : p.w - hw - 6, ah = stack ? p.h - Math.round(p.h * 0.5) - 20 : p.h - 26;
        L_(g, 'Aggregation (' + d.sp + ')', ax + (stack ? 8 : 4), ay - (stack ? 3 : 11), { size: 10.5, align: 'left', col: d.col, bold: true });
        g.save(); g.beginPath(); g.rect(ax, ay, aw, ah); g.clip();
        // monomers
        const nm = Math.round(clamp(mono, 0, 1) * 26);
        if (!mono_pool[0].init) mono_pool.forEach(q => { q.x = rand(0, 1); q.y = rand(0, 1); q.init = true; });
        const bx = [ax + 6, ay + ah * 0.12, ax + aw * 0.42, ay + ah * 0.82];
        for (let i = 0; i < mono_pool.length; i++) { const q = mono_pool[i]; q.a += ((i < nm ? 1 : 0) - q.a) * Math.min(1, dt * 3); if (q.a < 0.03) continue; if (q.x < 2) { q.x = rand(bx[0], bx[2]); q.y = rand(bx[1], bx[3]); } brown(q, dt, bx, 30); g.globalAlpha = q.a; g.fillStyle = d.col; g.beginPath(); g.arc(q.x, q.y, 3.3, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.globalAlpha = q.a * 0.5; g.lineWidth = 0.8; g.stroke(); } g.globalAlpha = 1;
        L_(g, 'monomers ' + Math.round(mono * 100) + ' %', bx[0] + 2, ay + ah - 2, { size: 9, align: 'left', col: '#a8c4d4' });
        // fibrils from seed point
        const sx = ax + aw * 0.72, sy = ay + ah * 0.5, nf = Math.round(clamp(2 + 3 * Math.log10(1 + f.P * 400), 0, 8) * (f.P > 1e-4 ? 1 : 0)), len = clamp(f.M * 16 / Math.max(1, nf * 0.6), 0, 14);
        for (let k = 0; k < nf; k++) { const a = k / Math.max(1, nf) * TAU + 0.4; g.strokeStyle = d.col; g.lineWidth = 2; g.beginPath(); for (let j = 0; j <= len; j++) { const rr_ = 6 + j * 5, ang = a + Math.sin(j * 0.7) * 0.06 * (j > 2 ? 1 : 0); const x = sx + Math.cos(ang) * rr_ * 1.0, y = sy + Math.sin(ang) * rr_ * 0.9; if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); const tipx = sx + Math.cos(a) * (6 + len * 5), tipy = sy + Math.sin(a) * (6 + len * 5) * 0.9; if (f.el > 0.001 && Math.random() < 0.08) mFl.add({ col: d.col, sym: '' }, rand(bx[0], bx[2]), rand(bx[1], bx[3]), tipx, tipy, 0.9); }
        g.globalAlpha = 1; mFl.step(dt, g, 3.4);
        if (agg > 0.35) { g.fillStyle = 'rgba(255,255,255,.07)'; g.strokeStyle = d.col; g.globalAlpha = 0.6; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 10 + agg * 22, 0, TAU); g.fill(); g.stroke(); g.globalAlpha = 1; L_(g, d.body, sx, sy + 16 + agg * 22 > ay + ah - 6 ? ay + ah - 8 : sy + 16 + agg * 22, { size: 9.5, col: d.col, bold: true, bg: true }); }
        else if (nf) L_(g, f.M > 0.05 ? 'fibrils elongating' : 'oligomer seeds', sx, sy + 28, { size: 9, col: d.col });
        g.restore();
        L_(g, 'focus neuron ' + (S.focus + 1) + ' (' + d.reg[Math.floor(S.focus / 12)] + ')', p.x + p.w - 8, p.y + p.h - 8, { size: 9, align: 'right', col: '#7fb2c4', bg: false });
      }
      const mono_pool = pool(30, 28, 3);
      function drawNetwork(g, p, dt, t) {
        const d = dd(); panel(g, p.x, p.y, p.w, p.h); L_(g, 'Network spread (click a neuron to inoculate)', p.x + 8, p.y + 11, { size: 10, align: 'left', col: '#a8d4e4', bold: true });
        for (let c = 0; c < 3; c++) { const cx = p.x + p.w / 3 * (c + 0.5); L_(g, d.reg[c], cx, p.y + p.h - 18, { size: p.w < 330 ? 8.5 : 9.5, col: '#c4e8f4', bold: true, bg: true }); if (d.stage[c]) L_(g, d.stage[c], cx, p.y + p.h - 6, { size: 8.5, col: '#7fb2c4' }); }
        g.lineWidth = 1; for (let i = 0; i < NDN; i++) for (const j of adj[i]) if (j > i) { const a = nn[i], b = nn[j], aa = (a.dead || b.dead) ? 0.05 : 0.14; g.strokeStyle = 'rgba(110,190,220,' + aa + ')'; g.beginPath(); g.moveTo(pos[i].x, pos[i].y); g.lineTo(pos[j].x, pos[j].y); g.stroke(); }
        if (!paused && Math.random() < 0.8) { for (let k = 0; k < 3; k++) { const i = (Math.random() * NDN) | 0, a = nn[i]; if (a.dead || a.M < 0.1) continue; const j = adj[i][(Math.random() * adj[i].length) | 0]; if (nn[j].dead) continue; if (Math.random() < Math.tanh(a.M / 0.3)) flows.add({ col: d.col, sym: '' }, pos[i].x, pos[i].y, pos[j].x, pos[j].y, 0.9); } }
        for (let i = 0; i < NDN; i++) { const a = nn[i], x = pos[i].x, y = pos[i].y, load = a.M / (a.M + 0.35), pr = Math.max(0, Math.min(1, a.P * 40)); if (a.dead) { g.strokeStyle = 'rgba(160,160,170,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); continue; }
          const rch = lerp(60, 255, load), gch = lerp(220, 90, load), bch = lerp(200, 70, load); g.fillStyle = 'rgb(' + Math.round(rch) + ',' + Math.round(gch) + ',' + Math.round(bch) + ')'; g.beginPath(); g.arc(x, y, 5 + load * 2.5, 0, TAU); g.fill(); if (pr > 0.05 && load < 0.2) { g.strokeStyle = d.col; g.globalAlpha = 0.4 + 0.4 * Math.sin(t * 4 + i); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 8, 0, TAU); g.stroke(); g.globalAlpha = 1; }
          if (i === S.focus) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.stroke(); } }
        flows.step(dt, g, 3.2);
      }
      return {
        frame(dt, t) {
          if (L.key !== ctx.W() + 'x' + ctx.H()) layout(); const g = ctx.g;
          if (!paused) advance(dt * S.speed);
          drawProduction(g, L.mp, dt, t); drawNetwork(g, L.np, dt, t);
          ['k', 's'].forEach(k => { const rc = L.rects[k]; if (rc) plots[k].draw(g, rc.x, rc.y, rc.w, rc.h); });
          const d = dd(), v = [0, 1, 2].map(c => Math.round(regAlive(c) * 100));
          rD.set(d.sevLab(S.sev) + (S.risk ? ' + ' + d.risk : '')); rP.set(v.join(' % / ') + ' %'); rO.set(onset != null ? 'at t = ' + onset.toFixed(1) + ' ' + d.unit : 'not yet (' + d.thr + ' % loss in ' + d.reg[d.target] + ')'); rF.set('monomer ' + Math.round(nn[S.focus].m * 100) + ' %, aggregate ' + nn[S.focus].M.toFixed(2) + (nn[S.focus].dead ? ' (dead)' : ''));
          L_(g, 't = ' + tt.toFixed(1) + ' ' + d.unit + (paused ? ' · paused' : ''), L.W - 10, L.sh + 0, { size: 10, align: 'right', col: C.dim, mono: true });
        },
        resize() { layout(); }
      };
    }
  });


  /* =====================================================================
     3. NEURONAL ENERGETICS model (time in seconds)
     ===================================================================== */
  function enNew() { return { atp: 0.97, L: 0.3, f: 1, sg: 0, v: 1, q: 1, mc: 0.1, ca: 0.1, jox: 1, jgl: 0.1, bold: 0, r: 4, cmro: 1, D: 1, t: 0, lact: 0, glc: 0, hbr: 1 }; }
  function enStep(m, dt, p) { // p: rate (Hz), glc (rel), art (arterial O2 sat rel), mct (1/0), mcu, nvc (0..1), oligo, ketone, cn
    const r = p.rate; m.r = r;
    const D = 0.2 + 0.8 * r / 4; m.D = D;
    const u = Math.max(0, (r - 4) / 4);
    // calcium and mitochondrial Ca
    const caIn = 0.12 * r, buf = p.mcu ? 1 : 0;
    m.ca += ((0.1 + 0.025 * r / (1 + 0.6 * buf * m.mc * 3)) - m.ca) * Math.min(1, dt / 0.3);
    m.mc += (buf * Math.max(0, m.ca - 0.12) * 1.2 - m.mc * 0.15) * dt; m.mc = clamp(m.mc, 0, 1.5);
    // lactate shuttle
    const astro = 0.5 * (r / 4) * (p.glc / (p.glc + 0.5)) * 1.5;
    m.L += (astro - m.L * (0.9 * (p.mct ? 1 : 0.05) + 0.25)) * dt * 0.5; m.L = Math.max(0, m.L);
    const Gf = p.glc / (p.glc + 0.5), Lf = p.mct ? m.L / (m.L + 0.5) : m.L / (m.L + 4), Kf = p.ketone ? 0.35 : 0;
    // oxygen availability: arterial sat x flow
    const ff = m.f * (p.fb == null ? 1 : p.fb), O2 = p.art * ff / (ff + 0.35) * 1.35; const sO2 = O2 / (O2 + 0.1);
    const fuel = Gf * 0.8 + 0.5 * Lf + Kf; const sF = fuel / (fuel + 0.15);
    m.jgl = 0.15 * Gf * (1 + 6 * (1 - m.atp)) * (p.oligo ? 1.2 : 1) * (1.0 + 0.3 * (p.mct ? 0 : 0));
    m.jox = (p.oligo ? 0.03 : 1.0) * (1 + 6 * (1 - m.atp)) * sO2 * sF * (1 + 0.25 * m.mc) * 0.99;
    const prod = m.jgl + m.jox, use = D * m.atp / (m.atp + 0.1) * 1.1;
    m.atp = clamp(m.atp + (prod - use) / 1.0 * dt, 0, 1.2);
    // vascular
    const eps = 0.85 * p.nvc, ds = eps * u - 0.65 * m.sg - 0.38 * (m.f - 1); m.sg += ds * dt; m.f = Math.max(0.2, m.f + m.sg * dt);
    // balloon with explicit CMRO2
    const tau0 = 1.0, alpha = 0.32, cm = m.jox / m.jox0;
    const fout = Math.pow(m.v, 1 / alpha); m.v += (m.f - fout) / tau0 * dt; m.q += (cm - fout * m.q / m.v) / tau0 * dt; m.cmro = cm;
    const E0 = 0.34, k1 = 3.9, k2 = 0.61, k3 = 0.5; m.bold = 0.03 * (k1 * (1 - m.q) + k2 * (1 - m.q / m.v) + k3 * (1 - m.v)) * 100;
    m.hbr = m.q / m.v; m.t += dt; m.lact = m.L; m.glc = Gf;
    return m;
  }
  window.CELLK.enNew = enNew; window.CELLK.enStep = enStep;


  CL.register({
    id: 'energy', group: 'Cell physiology and methods', title: 'Neuronal energetics and neurovascular coupling', level: 'advanced',
    summary: 'The ATP budget of a neuron: where it goes, how glycolysis, oxidative phosphorylation and the astrocyte-neuron lactate shuttle supply it, how activity drives blood flow (neurovascular coupling), why BOLD fMRI rises, and how mitochondria buffer Ca²⁺.',
    refs: ['Attwell & Laughlin 2001 JCBFM', 'Harris, Jolivet & Attwell 2012 Neuron', 'Pellerin & Magistretti 1994 PNAS', 'Buxton et al. 1998 (balloon model)', 'Kandel 6e ch.58'],
    build(ctx) {
      D = ctx.draw; const { ui } = ctx;
      const S = { dr: 1, dur: 12, glc: 1, art: 1, fb: 1, speed: 2, mct: true, mcu: true, nvc: true, oligo: false, ketone: false };
      let m = enNew(), paused = false, stimEnd = -1, stimStart = -1, L = null, fl = new Flows(70), acc = { g: 0, gn: 0, l: 0, o: 0, a: 0, glu: 0 }, rbc = [];
      const base = { rate: 4, glc: 1, art: 1, mct: 1, mcu: 1, nvc: 1, oligo: 0, ketone: 0, fb: 1 };
      const W0 = {}; (function warm() { const w = enNew(); w.jox0 = 1; for (let i = 0; i < 2000; i++) enStep(w, 0.02, base); W0.jox0 = w.jox; W0.atp = w.atp; W0.L = w.L; W0.mc = w.mc; })();
      const plots = {
        act: ctx.plot({ title: 'Firing rate and ATP use', series: [{ key: 'r', label: 'rate Hz', col: '#7cffc9', w: 2 }, { key: 'D', label: 'ATP use ×', col: C.atp, w: 2 }], yMin: 0, yMax: 12, yUnit: 'Hz | ×baseline', xUnit: 's', win: 60 }),
        atp: ctx.plot({ title: 'ATP pool, lactate, glycolytic share', series: [{ key: 'atp', label: 'ATP %', col: C.atp, w: 2.2 }, { key: 'L', label: 'ECS lactate %', col: '#ff9ad8' }, { key: 'jg', label: 'glycolytic share %', col: '#ffb04a' }], yMin: 0, yMax: 200, yUnit: '%', xUnit: 's', win: 60 }),
        hemo: ctx.plot({ title: 'Haemodynamics (% change)', series: [{ key: 'f', label: 'CBF', col: '#ff6b6b', w: 2.2 }, { key: 'c', label: 'CMRO₂', col: '#b48cff', w: 2.2 }], yMin: -30, yMax: 80, yUnit: '% change', xUnit: 's', win: 60, lines: [{ y: 0, label: '', col: '#4a7a8a' }] }),
        bold: ctx.plot({ title: 'BOLD signal', series: [{ key: 'b', label: 'BOLD', col: '#39e1ff', w: 2.2 }, { key: 'h', label: 'deoxyHb ×', col: '#8a6aff' }], yMin: -3, yMax: 5, yUnit: '% signal', xUnit: 's', win: 60, lines: [{ y: 0, label: '', col: '#4a7a8a' }] })
      };
      const order = ['hemo', 'atp', 'bold', 'act'];
      const P = () => ({ rate: 4 + (m.t >= stimStart && m.t < stimEnd ? S.dr : 0), glc: S.glc, art: S.art, fb: S.fb, mct: S.mct ? 1 : 0, mcu: S.mcu ? 1 : 0, nvc: S.nvc ? 1 : 0, oligo: S.oligo ? 1 : 0, ketone: S.ketone ? 1 : 0 });
      function push() { plots.act.push(m.t, { r: m.r, D: m.D }); plots.atp.push(m.t, { atp: m.atp * 100, L: m.L / W0.L * 100, jg: m.jgl / (m.jgl + m.jox) * 100 }); plots.hemo.push(m.t, { f: (m.f - 1) * 100, c: (m.cmro - 1) * 100 }); plots.bold.push(m.t, { b: m.bold, h: m.hbr }); }
      function reset() { m = enNew(); m.jox0 = W0.jox0; m.atp = W0.atp; m.L = W0.L; m.mc = W0.mc; m.jox = W0.jox0; stimStart = stimEnd = -1; for (const k in plots) plots[k].clear(); paused = false; tPause.set(false, true); acc = { g: 0, gn: 0, l: 0, o: 0, a: 0, glu: 0 }; push(); }
      function stim() { stimStart = m.t + 2; stimEnd = stimStart + S.dur; }
      let pa = 0; function advance(sec) { let left = sec; while (left > 1e-9) { const h = Math.min(0.02, left); left -= h; enStep(m, h, P()); pa += h; if (pa >= 0.1) { pa = 0; push(); } } }
      function scenario(cfg, T, doStim) { reset(); cfg(); if (doStim) stim(); let g = 0; advance(1e-6); while (m.t < T && g++ < 50000) advance(0.1); paused = true; tPause.set(true, true); }
      const sDr = ui.slider('Stimulus: mean ΔFiring', 0, 6, 0.1, S.dr, v => S.dr = v, 'Hz');
      const sDur = ui.slider('Stimulus duration', 4, 30, 1, S.dur, v => S.dur = v, 's');
      const sGlc = ui.slider('Blood glucose', 0.15, 1.5, 0.05, 1, v => S.glc = v, '× 5.5 mM');
      const sArt = ui.slider('Arterial O₂ supply', 0.1, 1, 0.05, 1, v => S.art = v, '× normal');
      const sFb = ui.slider('Resting blood flow', 0.2, 1, 0.05, 1, v => S.fb = v, '× normal');
      const sSp = ui.slider('Time compression', 0.5, 6, 0.5, S.speed, v => S.speed = v, 's/s');
      ui.button('Stimulate', () => { stim(); if (paused) { paused = false; tPause.set(false, true); } });
      ui.button('Reset', () => { reset(); steps.go(0); });
      const tPause = ui.toggle('Pause', false, v => paused = v);
      const tMct = ui.toggle('Lactate shuttle ON (MCT1/2/4)', true, v => S.mct = v);
      const tMcu = ui.toggle('Mitochondrial Ca²⁺ uptake (MCU)', true, v => S.mcu = v);
      const tNvc = ui.toggle('Neurovascular coupling ON', true, v => S.nvc = v);
      const tOl = ui.toggle('Oligomycin (ATP synthase block)', false, v => S.oligo = v);
      const tKt = ui.toggle('Ketone bodies (fasting)', false, v => S.ketone = v);
      const r = { atp: ui.readout('ATP pool'), j: ui.readout('Glycolysis / OXPHOS'), h: ui.readout('CBF / CMRO₂ / BOLD'), u: ui.readout('ATP use per neuron') };
      ctx.text(`<p><b>The cost of thinking.</b> The brain is ≈ 2 % of body mass but uses ≈ 20 % of resting O₂ and glucose (≈ 20 W, 5.5 mM blood glucose). Most of it is spent on signalling: in rodent cortex ≈ <b>50 % postsynaptic receptors and their ion movements, ≈ 21 % action potentials, ≈ 9 % presynaptic (vesicle cycling, Ca²⁺ pumping), ≈ 20 % resting potential maintenance</b> (Harris et al. 2012; Attwell & Laughlin 2001: ≈ 4.7 × 10⁹ ATP/s per cortical neuron at 4 Hz, ≈ 10⁸–10⁹ ATP per AP). The Na⁺/K⁺-ATPase alone consumes ≈ half. Because the Na⁺ that enters during signalling must be pumped out (3 Na⁺ per ATP), activity costs are set by the charge carried.</p>
<p class="eq">Glucose → 2 ATP (glycolysis) + ≈ 30–32 ATP (oxidative phosphorylation) &nbsp;|&nbsp; dATP/dt = (J<sub>gly</sub> + J<sub>ox</sub> − Demand)/τ<br>Demand = 0.2 + 0.8·(rate/4 Hz)<br>BOLD = V<sub>0</sub>[k<sub>1</sub>(1−q) + k<sub>2</sub>(1−q/v) + k<sub>3</sub>(1−v)], dq/dt = [CMRO₂ − f<sub>out</sub>(v)q/v]/τ</p>
<p><b>Astrocyte-neuron lactate shuttle</b> (ANLS, Pellerin and Magistretti 1994): glutamate uptake into astrocytes (EAATs, 3 Na⁺ per glutamate) activates the astrocytic Na⁺/K⁺-ATPase, stimulates glycolysis, and lactate leaves through MCT1/4 to enter neurons through MCT2, where LDH1 converts it to pyruvate for the mitochondria (the extent to which neurons rely on this versus their own glucose is debated). Glucose enters through GLUT1 (endothelium, astrocytes) and GLUT3 (neurons, high affinity). <b>Mitochondria</b> buffer Ca²⁺ via the MCU: this shapes cytosolic Ca²⁺ at synapses and stimulates matrix dehydrogenases (PDH, IDH, αKGDH), matching ATP production to demand, but overload triggers the mPTP.</p>
<p><b>Neurovascular coupling.</b> Synaptic activity (glutamate acting on neuronal NMDARs and astrocyte mGluR5 → Ca²⁺ → COX-1/2 and PLA2 → prostaglandin E₂, EETs; nNOS interneurons → NO; K⁺ through Kir) dilates arterioles and pericyte-covered capillaries. Flow rises by ≈ 30–50 % but CMRO₂ rises only ≈ 5–20 %: oxygen is over-delivered, capillary and venous deoxyhaemoglobin falls, and the T2* MRI signal rises by a few percent (<b>BOLD</b>). An early <b>initial dip</b> sometimes reflects the O₂ consumption preceding the flow response; a post-stimulus undershoot reflects slow venous recovery.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Energy failure underlies <b>stroke</b> (see excitotoxicity module) and <b>hypoglycaemic coma</b>; <b>ketone bodies</b> (β-hydroxybutyrate through MCT1) fuel the brain in fasting and are exploited in the ketogenic diet for refractory epilepsy; GLUT1 deficiency syndrome (SLC2A1) causes seizures and microcephaly. <b>Mitochondrial disease</b> (MELAS: m.3243A&gt;G tRNA; Leigh syndrome; Leber hereditary optic neuropathy, complex I) preferentially affects high-demand tissues. <b>Cyanide and CO</b> inhibit complex IV; <b>oligomycin</b> blocks ATP synthase; <b>rotenone</b>/MPTP (complex I) model Parkinson's. Neurovascular coupling is impaired in Alzheimer's disease, small-vessel disease and diabetes; FDG-PET maps glucose use (declines in AD), while fMRI BOLD depends on coupling, so BOLD changes must be interpreted carefully in ageing and in drug studies (e.g. vasoactive agents, caffeine).</div>`);
      const steps = ctx.steps([
        { t: 'The brain is expensive', d: 'At 2 % of body mass the brain uses ≈ 20 % of oxygen and glucose (≈ 20 W, ≈ 120 g glucose/day), and has almost no reserves: ≈ 1 mM glucose and a few seconds of ATP. Blood flow (≈ 50 mL/100 g/min) must therefore track demand continuously. Resting state is simulated: demand = 1 (≈ 4.7 × 10⁹ ATP/s per cortical neuron at 4 Hz).', enter() { reset(); } },
        { t: 'Where the ATP goes', d: 'The budget bar splits the demand: <b>postsynaptic currents ≈ 50 %</b>, <b>action potentials ≈ 21 %</b>, <b>resting potential ≈ 20 %</b>, <b>presynaptic ≈ 9 %</b>. Drag the stimulus slider and press Stimulate: signalling costs scale with firing (3 Na⁺ pumped per ATP), the resting cost does not. Note that action potentials alone would cost ≈ 21 % because most of the Na⁺ influx is not spent in the spike itself.', enter() { S.dr = 2; sDr.set(2, true); scenario(() => {}, 14, true); } },
        { t: 'Making ATP: glycolysis vs oxidative phosphorylation', d: 'Glycolysis (cytosol) makes 2 ATP per glucose; the TCA cycle and respiratory chain (inner mitochondrial membrane, F₁F₀ ATP synthase driven by the proton motive force) make ≈ 30–32. Neurons are mostly oxidative (≈ 90 % of ATP here). Oligomycin blocks ATP synthase: OXPHOS fails and glycolysis speeds up (PFK stimulated by falling ATP) but cannot match demand: ATP falls to ~25 %.', enter() { S.oligo = true; tOl.set(true, true); scenario(() => { S.oligo = true; }, 12, false); } },
        { t: 'Astrocyte-neuron lactate shuttle', d: 'Synaptic glutamate is taken up by astrocytes with 3 Na⁺, raising [Na⁺]i and driving glycolysis; lactate exits through MCT1/4 and enters neurons through MCT2 (green-pink dots), fuelling OXPHOS. Stimulate: extracellular lactate (pink trace) rises with activity. Block the shuttle (toggle): lactate accumulates and is not used. The contribution of lactate vs glucose to neuronal oxidation remains debated.', enter() { S.oligo = false; tOl.set(false, true); S.mct = true; tMct.set(true, true); S.dr = 2.5; sDr.set(2.5, true); scenario(() => {}, 22, true); } },
        { t: 'Neurovascular coupling', d: 'Active synapses release glutamate, astrocyte endfeet release prostaglandins/EETs and interneurons release NO; arterioles and capillary pericytes relax and <b>CBF rises ≈ 30–50 %</b> within 1–2 s, peaking at 4–6 s. The red cells in the capillary speed up. Block COX/NOS (toggle) and the flow response disappears while demand is unchanged.', enter() { S.oligo = false; S.mct = true; S.dr = 0.8; sDr.set(0.8, true); scenario(() => {}, 16, true); } },
        { t: 'Flow over-supplies: the BOLD signal', d: 'CBF rises ≈ 40–50 % while CMRO₂ rises only ≈ 10–15 %, so more oxygenated blood arrives than is extracted: deoxyhaemoglobin (paramagnetic) falls, the T2* signal rises (<b>BOLD +1–3 % at 3 T</b>). A brief initial dip may precede the rise because O₂ is consumed before flow responds, and an undershoot follows. BOLD therefore measures haemodynamics, not neuronal firing directly.', enter() { S.dr = 0.8; sDr.set(0.8, true); scenario(() => {}, 20, true); } },
        { t: 'Uncoupling: no neurovascular response', d: 'With coupling blocked (COX inhibitors, NO synthase inhibition, or pathology) demand still rises but flow does not: the capillary reddish colour darkens, deoxyHb rises and BOLD <b>falls</b> (negative response), ATP dips. This is relevant to ageing, small-vessel disease and Alzheimer\'s disease, where coupling is impaired.', enter() { S.nvc = false; tNvc.set(false, true); S.dr = 1.5; sDr.set(1.5, true); scenario(() => { S.nvc = false; }, 20, true); } },
        { t: 'Mitochondrial Ca²⁺ buffering', d: 'Each burst raises cytosolic Ca²⁺; the <b>MCU</b> (driven by ΔΨm ≈ −150 mV) takes some up (mint dots in the mitochondrion), blunting the cytosolic transient and activating PDH, IDH3 and αKGDH, so ATP production rises with workload. Without the MCU (Ru360 / MCU knockout) cytosolic Ca²⁺ transients are larger but oxidative boost is lost. Mitochondrial Ca²⁺ overload instead opens the permeability transition pore (see excitotoxicity).', enter() { S.mcu = true; tMcu.set(true, true); S.nvc = true; tNvc.set(true, true); S.dr = 3; sDr.set(3, true); scenario(() => {}, 18, true); } },
        { t: 'Hypoxia and low flow', d: 'Reduce arterial O₂ or resting blood flow: oxidative production falls, glycolysis compensates (2 ATP/glucose, a poor trade), ATP drops, and below ≈ 30 % of normal Na⁺/K⁺-ATPase fails, which leads into the ischaemic cascade. Frozen at 20 % of normal flow and 60 % arterial O₂ with a stimulus.', enter() { S.dr = 1; sDr.set(1, true); S.fb = 0.35; sFb.set(0.35, true); S.art = 0.6; sArt.set(0.6, true); scenario(() => { S.fb = 0.35; S.art = 0.6; }, 20, true); S.fb = 0.35; } },
        { t: 'Hypoglycaemia and ketones', d: 'At 20 % of normal glucose the neuron is fuel-limited: ATP falls (confusion, seizures, coma below ≈ 2 mM blood glucose). During fasting, the liver makes β-hydroxybutyrate (ketone body), which crosses the BBB via MCT1 and supplies acetyl-CoA directly to OXPHOS: toggle Ketone bodies to restore ATP. This is the rationale for the ketogenic diet.', enter() { S.fb = 1; sFb.set(1, true); S.art = 1; sArt.set(1, true); S.glc = 0.2; sGlc.set(0.2, true); S.ketone = true; tKt.set(true, true); scenario(() => { S.glc = 0.2; S.ketone = true; }, 20, true); } }
      ]);

      /* ---- scene ---- */
      function layout() { const q = lay(ctx, order, ctx.W() < 520 ? 0.62 : 0.5); L = q; }
      layout();
      const GL = { col: '#ffe0a0', sym: 'G' }, LAC = { col: '#ff9ad8', sym: 'Lac' }, O2 = { col: '#8ad0ff', sym: 'O₂' }, GLU = 'glu';
      function drawScene(g, dt, t) {
        const { W, sh } = L, mob = W < 520, capY = 14, capH = mob ? 22 : 30, capY1 = capY + capH, py = capY1 + 8, avail = sh - py - 34;
        // capillary with RBCs
        g.save(); g.fillStyle = 'rgba(120,20,30,.25)'; g.strokeStyle = 'rgba(255,120,120,.5)'; g.lineWidth = 1.5; rr(g, 6, capY, W - 12, capH, capH / 2); g.fill(); g.stroke(); g.restore();
        const deox = clamp(0.3 + (m.hbr - 1) * 3, 0, 1), rc = 'rgb(' + Math.round(lerp(240, 120, deox)) + ',' + Math.round(lerp(60, 50, deox)) + ',' + Math.round(lerp(70, 170, deox)) + ')';
        const sp = 24 + 40 * m.f; while (rbc.length < Math.round(W / 46)) rbc.push(rbc.length * 46 + 10);
        for (let i = 0; i < rbc.length; i++) { rbc[i] += sp * dt; if (rbc[i] > W - 12) rbc[i] -= W - 12 + 30; const x = rbc[i]; if (x < 12) continue; g.fillStyle = rc; g.beginPath(); g.ellipse(x, capY + capH / 2, 11, capH * 0.3, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke(); }
        L_(g, 'Capillary: CBF ' + fmt((m.f - 1) * 100, 0) + ' %   deoxyHb ' + m.hbr.toFixed(2) + '×', 12, capY + capH / 2, { size: 10, align: 'left', col: '#ffd0d0', bg: true });
        // astrocyte and neuron
        const ax = W * 0.22, ay = py + avail * 0.5, arx = W * 0.19, ary = avail * 0.42, nx = W * 0.68, ny = py + avail * 0.55, nrx = W * 0.27, nry = avail * 0.44;
        g.save(); g.fillStyle = 'rgba(255,176,74,.10)'; g.strokeStyle = 'rgba(255,176,74,.55)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(ax, ay, arx, ary, 0, 0, TAU); g.fill(); g.stroke(); rr(g, ax - 22, capY1 - 2, 44, py - capY1 + 12, 6); g.fill(); g.stroke(); g.fillStyle = 'rgba(111,183,208,.10)'; g.strokeStyle = 'rgba(111,183,208,.6)'; g.beginPath(); g.ellipse(nx, ny, nrx, nry, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
        L_(g, 'Astrocyte', ax, ay - ary + 10, { size: 10, col: '#ffcf8a', bold: true }); L_(g, 'GLUT1 · glycolysis → lactate', ax, ay + 4, { size: mob ? 8.5 : 9.5, col: '#ffe6bd' }); L_(g, 'Neuron', nx, ny - nry + 10, { size: 10, col: '#a8e0f0', bold: true });
        // mitochondrion
        const mx = nx - nrx * 0.22, my = ny + nry * 0.12, mw = mob ? 34 : 46, mh = mob ? 14 : 19; g.save(); g.fillStyle = 'rgba(47,138,120,.55)'; g.strokeStyle = '#6fe0c0'; g.lineWidth = 2; g.beginPath(); g.ellipse(mx, my, mw, mh, 0, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 1; g.beginPath(); for (let k = -2; k <= 2; k++) { g.moveTo(mx + k * mw / 3, my - mh * 0.7); g.quadraticCurveTo(mx + k * mw / 3 + 4, my, mx + k * mw / 3, my + mh * 0.7); } g.stroke(); g.restore();
        for (let i = 0; i < Math.round(m.mc * 8); i++) ion(g, mx + Math.cos(i * 2.2 + t) * mw * 0.7, my + Math.sin(i * 2.4 + t) * mh * 0.6, 'ca', 3.6);
        L_(g, 'Mitochondrion: OXPHOS', mx, my + mh + 11, { size: 9.5, col: '#8ae0c8', bold: true, bg: true });
        // pumps on neuron membrane
        for (let k = 0; k < 3; k++) { const a = -0.3 + k * 0.5, px = nx + Math.cos(a + 0.1) * nrx, py2 = ny + Math.sin(a + 0.1) * nry; g.fillStyle = '#e0c040'; rr(g, px - 6, py2 - 6, 12, 12, 3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke(); }
        L_(g, 'Na⁺/K⁺ pumps', nx + nrx * 0.95, ny - nry * 0.35, { size: 9, col: '#f0d060', align: 'right', bg: true });
        // synapse
        const sx = W * 0.45, sy = py + avail * 0.3; g.save(); g.fillStyle = 'rgba(255,224,102,.14)'; g.strokeStyle = '#ffe066'; g.lineWidth = 1.5; rr(g, sx - 16, sy - 14, 32, 20, 8); g.fill(); g.stroke(); g.restore(); L_(g, 'synapse', sx, sy - 22, { size: 9, col: '#ffe066' });
        // flows (spawn ~ fluxes)
        const base_ = 60; // visual events per second at baseline flux 1
        const spawn = (key, rate, f) => { acc[key] += rate * dt; let n = 0; while (acc[key] >= 1 && n++ < 3) { acc[key] -= 1; f(); } if (acc[key] > 3) acc[key] = 0; };
        const Gf = S.glc / (S.glc + 0.5);
        spawn('g', 1.6 * (0.4 + m.r / 8) * Gf * (S.fb * 0.5 + 0.5), () => fl.add(GL, ax + rand(-8, 8), capY1 + 2, ax + rand(-14, 14), ay - ary * 0.35, 1.1));
        spawn('gn', 2.2 * m.jgl / 0.11 * Gf, () => fl.add(GL, nx + nrx * 0.45 + rand(-10, 10), capY1 + 2, nx + nrx * 0.3 + rand(-10, 10), ny - nry * 0.3, 1.2));
        spawn('l', (S.mct ? 3.0 : 0) * m.L / 0.4 * 0.6, () => fl.add(LAC, ax + arx * 0.8, ay + rand(-14, 14), nx - nrx * 0.85, ny + rand(-14, 14), 1.4));
        spawn('o', 3.2 * m.jox / m.jox0 * S.art, () => fl.add(O2, mx + rand(-30, 30), capY1 + 2, mx + rand(-10, 10), my - mh, 1.4));
        spawn('a', 2.5 * (m.jox + m.jgl) * 3, () => { const k = (Math.random() * 3) | 0, a = -0.3 + k * 0.5; fl.add('atp', mx + rand(-12, 12), my - 4, nx + Math.cos(a + 0.1) * nrx * 0.88, ny + Math.sin(a + 0.1) * nry * 0.88, 1.2); });
        spawn('glu', 1.2 * m.r, () => { fl.add(GLU, sx + rand(-6, 6), sy + 6, nx - nrx * 0.5 + rand(-8, 8), ny - nry * 0.6, 0.9); if (Math.random() < 0.55) fl.add(GLU, sx - 8, sy + 6, ax + arx * 0.7, ay - ary * 0.3, 0.9); });
        fl.step(dt, g, 5.5);
        // legend
        const lg = [[GL.col, 'glucose'], ['#ff9ad8', 'lactate'], ['#8ad0ff', 'O₂'], ['#ffd24a', 'ATP'], ['#ffe066', 'glutamate'], ['#7cffc9', 'Ca²⁺']]; let lx = 10; const ly = sh - 42; lg.forEach(l => { g.fillStyle = l[0]; g.beginPath(); g.arc(lx + 4, ly, 4, 0, TAU); g.fill(); L_(g, l[1], lx + 11, ly, { size: 9.5, align: 'left', col: '#c4e8f4' }); lx += 18 + l[1].length * 6; });
        // ATP budget bar
        const f = m.r / 4, segs = [['postsyn.', 50 * f, '#ff9a6a'], ['AP', 21 * f, '#7cffc9'], ['presyn.', 9 * f, '#ffe066'], ['resting', 20, '#8aa0b0']], tot = segs.reduce((a, s) => a + s[1], 0), bw = W - 20, by = sh - 22; let bx = 10;
        segs.forEach(s => { const w = s[1] / Math.max(100, tot) * bw; g.fillStyle = s[2]; g.globalAlpha = 0.85; g.fillRect(bx, by, w - 1, 14); g.globalAlpha = 1; if (w > 38) L_(g, s[0] + ' ' + Math.round(s[1]), bx + w / 2, by + 7, { size: 9, bold: true, col: '#0a1a22' }); bx += w; });
        L_(g, 'ATP budget (% of baseline use)', 10, by - 6, { size: 9, align: 'left', col: '#a8d4e4' });
        if (m.t >= stimStart && m.t < stimEnd) L_(g, 'STIMULUS ON', W - 10, capY + capH + 14, { size: 10.5, align: 'right', col: '#7cffc9', bold: true });
        L_(g, 't ' + m.t.toFixed(0) + ' s' + (paused ? ' · paused' : ''), W - 10, capY + capH + (mob ? 26 : 30), { size: 10, align: 'right', col: C.dim, mono: true });
      }
      return {
        frame(dt, t) {
          if (L.key !== ctx.W() + 'x' + ctx.H()) layout(); const g = ctx.g;
          if (!paused) advance(dt * S.speed);
          drawScene(g, dt, t); order.forEach(k => { const rc = L.rects[k]; if (rc) plots[k].draw(g, rc.x, rc.y, rc.w, rc.h); });
          r.atp.set(Math.round(m.atp * 100) + ' %'); r.j.set(Math.round(m.jgl / (m.jgl + m.jox) * 100) + ' % / ' + Math.round(m.jox / (m.jgl + m.jox) * 100) + ' %'); r.h.set(fmt((m.f - 1) * 100, 0) + ' % / ' + fmt((m.cmro - 1) * 100, 0) + ' % / ' + fmt(m.bold, 1) + ' %'); r.u.set((4.7 * m.D).toFixed(1) + ' × 10⁹ ATP/s');
        },
        resize() { layout(); }
      };
    }
  });


  /* =====================================================================
     4. NEUROENDOCRINE: HPA axis, steroid receptors, circadian clock
     ===================================================================== */
  function PF(max) { this.a = []; this.max = max || 80; }
  PF.prototype.add = function (sp, pts, dur) { if (this.a.length >= this.max) return; let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; } this.a.push({ sp, pts, seg, L, u: 0, dur: dur || 2 }); };
  PF.prototype.step = function (dt, g, r) {
    for (let i = this.a.length - 1; i >= 0; i--) {
      const f = this.a[i]; f.u += dt / f.dur; if (f.u >= 1) { this.a[i] = this.a[this.a.length - 1]; this.a.pop(); continue; }
      let s = f.u * f.L, k = 0; while (k < f.seg.length - 1 && s > f.seg[k]) { s -= f.seg[k]; k++; } const q = f.seg[k] ? s / f.seg[k] : 0, p0 = f.pts[k], p1 = f.pts[k + 1];
      g.globalAlpha = Math.min(1, f.u * 8, (1 - f.u) * 8); ion(g, lerp(p0[0], p1[0], q), lerp(p0[1], p1[1], q), f.sp, r || 6); g.globalAlpha = 1;
    }
  };
  function hpaStep(s, dt, p, tc) {
    const circ = 1 + 0.95 * Math.cos(TAU * (tc - 7) / 24), gr = p.gr, Feff = (s.F + 60 * p.dex) * gr, Fsl = (s.Fs + 60 * p.dex) * gr;
    s.CRH += (circ * (1 + 10 * p.stress) / (1 + Math.pow(Fsl / 1.8, 2)) - 6 * s.CRH) * dt;
    s.ACTH += (16 * s.CRH / (1 + Math.pow(Feff / 1.6, 3)) - 3 * s.ACTH) * dt;
    s.Ad += (s.ACTH - s.Ad) / 0.3 * dt;
    s.F += (p.adr * 1.9 * s.Ad + p.tumour * 1.6 - 0.462 * s.F) * dt;
    s.Fs += (s.F - s.Fs) / 1.0 * dt;
  }
  // circadian TTFL: M (Per/Cry mRNA) -> P1 (cytoplasmic PER/CRY) -> P2 (CK1-phosphorylated) -> P3 (complex) -> P4 (nuclear, represses CLOCK:BMAL1)
  const CK_TS = 0.794;
  function clkStep(s, dt, p) {
    const M = s[0], P1 = s[1], P2 = s[2], P3 = s[3], P4 = s[4], ck = p.ck, ts = CK_TS * dt;
    s[0] += (p.v * (1 + p.light) / (1 + Math.pow(P4 / 1, 4)) - 0.4 * M) * ts; s[1] += (0.5 * M - 0.5 * P1) * ts; s[2] += (0.5 * P1 - 0.5 * ck * P2) * ts; s[3] += (0.5 * ck * P2 - 0.5 * ck * P3) * ts; s[4] += (0.5 * ck * P3 - 0.5 * ck * P4) * ts;
  }
  window.CELLK.hpaStep = hpaStep; window.CELLK.clkStep = clkStep;

  CL.register({
    id: 'neuroendo', group: 'Cell physiology and methods', title: 'Neuroendocrine signalling and the circadian clock', level: 'advanced',
    summary: 'Hypothalamic magnocellular vs parvocellular systems, a live HPA axis with fast and slow glucocorticoid feedback, steroid receptor mechanisms (genomic and rapid), and a CLOCK/BMAL1–PER/CRY delayed-negative-feedback oscillator with light entrainment.',
    refs: ['Kandel 6e ch.49, 50', 'Purves 6e ch.21', 'Herman et al. 2016 Compr Physiol (HPA)', 'Takahashi 2017 Nat Rev Genet (clock)', 'de Kloet et al. 2005 (MR/GR)'],
    build(ctx) {
      D = ctx.draw; const { ui } = ctx;
      const S = { view: 'hpa', speed: 2, osm: 285, dex: false, mife: false, chronic: false, tumour: false, addison: false, suck: false, H: 30, hspd: 6, ck: 1, ld: true, hours: 12, speedC: 10, bmalKO: false, lightG: 1.5, shift: 0 };
      // ---- HPA state ----
      let hs = { CRH: 0.11, ACTH: 0.44, Ad: 0.44, F: 0.96, Fs: 1.2 }, ht = 0, tClock0 = 6, stressUntil = -1, stressFrom = -1, hacc = 0;
      // ---- steroid state ----
      let rs = { Rc: 1, RHc: 0, RHn: 0, m: 0, pr: 0, t: 0, Hc: 30 }, sacc = 0;
      // ---- clock state ----
      let cs = [0.3, 0.2, 0.2, 0.2, 0.3], ct = 0, cacc = 0, lightPulse = -1, lastCross = null, periodEst = null, prevM = 0, act = [], meanM = 3, shiftH = 0;
      for (let i = 0; i < 400 / 0.02; i++) clkStep(cs, 0.02, { ck: 1, v: 8, light: 0 }); ct = 0;
      let paused = false, L = null, pf = new PF(90), acc2 = { crh: 0, acth: 0, f: 0, adh: 0, ot: 0, o: 0 }, hold = null;
      const P = {
        crh: ctx.plot({ title: 'CRH and ACTH (relative)', series: [{ key: 'CRH', label: 'CRH ×', col: '#ff9a6a', w: 2 }, { key: 'ACTH', label: 'ACTH ×', col: '#ffd24a', w: 2 }], yMin: 0, yMax: 2.5, yUnit: 'relative', xUnit: 'h', win: 36 }),
        cort: ctx.plot({ title: 'Cortisol (free + bound, µg/dL)', series: [{ key: 'F', label: 'cortisol', col: '#7cffc9', w: 2.4 }], yMin: 0, yMax: 40, yUnit: 'µg/dL', xUnit: 'h', win: 36, lines: [{ y: 15, label: 'morning peak', col: '#4a8a7a' }, { y: 3, label: 'night trough', col: '#4a8a7a' }] }),
        gr: ctx.plot({ title: 'GR distribution after hormone', series: [{ key: 'Rc', label: 'free cytosolic GR (HSP90)', col: '#8ad0ff', w: 2 }, { key: 'RHc', label: 'hormone-bound, cytosol', col: '#ffd24a', w: 2 }, { key: 'RHn', label: 'nuclear GR dimer', col: '#7cffc9', w: 2.4 }], yMin: 0, yMax: 100, yUnit: '% of receptors', xUnit: 'min', win: 240 }),
        gene: ctx.plot({ title: 'Target gene: mRNA and protein', series: [{ key: 'm', label: 'mRNA', col: '#ff9ad8', w: 2.2 }, { key: 'pr', label: 'protein', col: '#ffb04a', w: 2.2 }], yMin: 0, yMax: 105, yUnit: '% of max', xUnit: 'min', win: 240 }),
        clk: ctx.plot({ title: 'Clock genes and light', series: [{ key: 'M', label: 'Per/Cry mRNA', col: '#ff9ad8', w: 2.2 }, { key: 'P4', label: 'nuclear PER:CRY', col: '#8ad0ff', w: 2.2 }, { key: 'Lt', label: 'light', col: '#ffe066', w: 1.4 }], yMin: 0, yMax: 110, yUnit: '% of peak', xUnit: 'h', win: 72 })
      };
      const hpaP = () => ({ gr: (S.mife ? 0.2 : 1) * (S.chronic ? 0.5 : 1), dex: S.dex ? 1 : 0, adr: S.addison ? 0.1 : 1, tumour: S.tumour ? 1 : 0, stress: (ht >= stressFrom && ht < stressUntil) ? 1 : 0 });
      function hpaPush() { const tc = tClock0 + ht; P.crh.push(ht, { CRH: hs.CRH, ACTH: hs.ACTH }); P.cort.push(ht, { F: hs.F * 9 }); }
      function hpaAdv(h) { let left = h; while (left > 1e-9) { const d = Math.min(0.004, left); left -= d; hpaStep(hs, d, hpaP(), tClock0 + ht); ht += d; hacc += d; if (hacc > 0.05) { hacc = 0; hpaPush(); if (hold && hold()) { paused = true; tPause.set(true, true); hold = null; return; } } } }
      function hpaReset(c0) { hs = { CRH: 0.11, ACTH: 0.44, Ad: 0.44, F: 0.96, Fs: 1.2 }; tClock0 = c0 == null ? 6 : c0; ht = 0; stressFrom = stressUntil = -1; P.crh.clear(); P.cort.clear(); for (let i = 0; i < 24 / 0.004; i++) hpaStep(hs, 0.004, { gr: 1, dex: 0, adr: 1, tumour: 0, stress: 0 }, tClock0 - 24 + i * 0.004); hpaPush(); hold = null; paused = false; tPause.set(false, true); }
      function steroidReset() { rs = { Rc: 1, RHc: 0, RHn: 0, m: 0, pr: 0, t: 0 }; P.gr.clear(); P.gene.clear(); steroidPush(); }
      function steroidPush() { P.gr.push(rs.t, { Rc: rs.Rc * 100, RHc: rs.RHc * 100, RHn: rs.RHn * 100 }); P.gene.push(rs.t, { m: rs.m * 100, pr: rs.pr * 100 }); }
      function steroidAdv(mn) { let left = mn; while (left > 1e-9) { const d = Math.min(0.05, left); left -= d; const H = S.H, kon = 0.2, koff = 1.0; const a = kon * H * rs.Rc - koff * rs.RHc, b = 0.12 * rs.RHc, c = 0.02 * rs.RHn; rs.Rc += (-a + c) * d; rs.RHc += (a - b) * d; rs.RHn += (b - c) * d; rs.m += (rs.RHn * 1.0 / 60 - rs.m / 60 * 0.5) * 0 + ((rs.RHn - 0.0) * (1 / 40) * (1 - rs.m) - rs.m / 60) * d; rs.pr += (rs.m / 90 * (1 - rs.pr) - rs.pr / 150) * d; rs.t += d; sacc += d; if (sacc > 1) { sacc = 0; steroidPush(); } } }
      function clockReset(keepP) { cs = [0.3, 0.2, 0.2, 0.2, 0.3]; for (let i = 0; i < 300 / 0.02; i++) clkStep(cs, 0.02, { ck: S.ck, v: 8, light: 0 }); ct = 0; act = []; P.clk.clear(); shiftH = 0; lightPulse = -1; lastCross = null; periodEst = null; prevM = cs[0]; clockPush(); }
      const lightAt = t => lightPulse >= 0 && t >= lightPulse && t < lightPulse + 1 ? 1 : (S.ld ? (((t - shiftH) % 24 + 24) % 24 >= 6 && ((t - shiftH) % 24 + 24) % 24 < 18 ? 1 : 0) : 0);
      const clkParams = () => ({ ck: S.ck, v: S.bmalKO ? 0.5 : 8, light: S.lightG * lightAt(ct) });
      const maxM = () => 6.7 * (S.bmalKO ? 0.1 : 1) + 0.0001;
      function clockPush() { P.clk.push(ct, { M: cs[0] / 7 * 100, P4: cs[4] / 4 * 100, Lt: lightAt(ct) * 100 }); const d = Math.floor(ct / 24), b = Math.floor(((ct % 24) / 24) * 48); if (!act[d]) act[d] = new Float32Array(48); act[d][b] = Math.max(act[d][b], cs[0] / 7); }
      function clockAdv(h) { let left = h; while (left > 1e-9) { const d = Math.min(0.05, left); left -= d; clkStep(cs, d, clkParams()); ct += d; cacc += d; if (prevM < 3 && cs[0] >= 3) { if (lastCross != null && ct - lastCross > 6) periodEst = ct - lastCross; lastCross = ct; } prevM = cs[0]; if (cacc > 0.2) { cacc = 0; clockPush(); } } }
      /* ---- controls ---- */
      const selV = ui.select('Scene', [['hpa', 'Hypothalamus, pituitary and HPA axis'], ['steroid', 'Steroid hormone receptors'], ['clock', 'Circadian molecular clock']], S.view, v => { S.view = v; });
      const sSp = ui.slider('Time compression (HPA)', 0.2, 8, 0.2, S.speed, v => S.speed = v, 'h/s');
      ui.button('Stress pulse (30 min)', () => { stressFrom = ht + 0.05; stressUntil = ht + 0.55; S.view = 'hpa'; selV.set('hpa', true); if (paused) { paused = false; tPause.set(false, true); } });
      ui.button('Reset', () => { hpaReset(); steroidReset(); clockReset(); steps.go(0); });
      const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
      const sOsm = ui.slider('Plasma osmolality', 275, 310, 1, S.osm, v => S.osm = v, 'mOsm/kg');
      ui.toggle('Suckling (oxytocin reflex)', false, v => S.suck = v);
      ui.toggle('Dexamethasone', false, v => S.dex = v); ui.toggle('Mifepristone (GR antagonist)', false, v => S.mife = v); ui.toggle('Chronic stress (GR resistance)', false, v => S.chronic = v);
      ui.toggle('Cushing: cortisol-secreting tumour', false, v => S.tumour = v); ui.toggle('Addison: adrenal insufficiency', false, v => S.addison = v);
      ui.heading('Steroid receptor');
      const sH = ui.slider('Free cortisol', 0.1, 1000, 0.1, 30, v => S.H = v, 'nM');
      ui.button('Add hormone (restart time course)', () => { steroidReset(); S.view = 'steroid'; selV.set('steroid', true); });
      ui.button('Washout (H = 0)', () => { S.H = 0; sH.set(0.1, true); });
      const sHs = ui.slider('Time compression (receptor)', 1, 30, 1, S.hspd, v => S.hspd = v, 'min/s');
      ui.heading('Circadian clock');
      const sCk = ui.slider('CK1δ/ε activity (period)', 0.6, 1.7, 0.05, 1, v => { S.ck = v; }, '×');
      const sSc = ui.slider('Time compression (clock)', 1, 48, 1, S.speedC, v => S.speedC = v, 'h/s');
      const tLd = ui.toggle('Light-dark cycle (12:12)', true, v => { S.ld = v; });
      ui.button('1 h light pulse now', () => { lightPulse = ct; S.view = 'clock'; selV.set('clock', true); });
      ui.button('Jet lag: shift cycle +8 h', () => { shiftH += 8; S.view = 'clock'; selV.set('clock', true); });
      ui.toggle('Bmal1 knockout', false, v => S.bmalKO = v);
      const rr1 = { c: ui.readout('Cortisol / ACTH'), adh: ui.readout('ADH / oxytocin'), gr: ui.readout('GR / MR occupancy'), per: ui.readout('Clock period τ'), ph: ui.readout('Time (clock)') };
      ctx.text(`<p><b>Two kinds of hypothalamic neuroendocrine cell.</b> <b>Magnocellular</b> neurons of the supraoptic (SON) and paraventricular (PVN) nuclei have large somata and long axons running through the pituitary stalk to the <b>posterior pituitary</b>, where oxytocin and vasopressin (ADH) (with their carrier neurophysins, released from Herring bodies and terminals) enter the systemic circulation directly. <b>Parvocellular</b> neurons release small releasing/inhibiting hormones (CRH, TRH, GnRH, GHRH, somatostatin, dopamine) from terminals in the <b>median eminence</b> into the hypophyseal portal system, which carries them to cells of the <b>anterior pituitary</b> (corticotropes, thyrotropes, gonadotropes, somatotropes, lactotropes).</p>
<p><b>HPA axis.</b> Stress and the circadian drive → PVN CRH (and AVP) → portal blood → corticotrope CRH-R1 (Gs → cAMP) → POMC cleavage → ACTH (t½ ≈ 10–15 min) → adrenal zona fasciculata MC2R → <b>cortisol</b> (peak 30–40 min after stress; t½ ≈ 60–90 min; ≈ 90 % bound to CBG). Cortisol feeds back at the pituitary (fast, non-genomic and genomic GR) and hypothalamus/hippocampus (slow, genomic; hippocampal GR/MR drive GABAergic inhibition of the PVN).</p>
<p class="eq">dCRH/dt = drive(t)(1 + 10·stress) / (1 + (F<sub>slow</sub>·g/1.8)²) − 6·CRH<br>dACTH/dt = 16·CRH / (1 + (F·g/1.6)³) − 3·ACTH, dF/dt = 1.9·Adrenal − 0.46·F<br>drive(t) = 1 + 0.95 cos[2π(t − 7 h)/24] &nbsp; (g = GR feedback gain)</p>
<p><b>Steroid receptors.</b> Lipophilic steroids cross the membrane. Unliganded GR sits in the cytoplasm with HSP90, HSP70 and FKBP51; ligand binding exchanges FKBP51 for FKBP52, HSP90 dissociates, the receptor homodimerises, uses dynein and importin-α/β to cross the nuclear pore, binds glucocorticoid response elements (GRE; palindromic half-sites AGAACA) and recruits co-activators (SRC, p300) or tethers to NF-κB/AP-1 to repress. mRNA appears in ≈ 30–60 min, protein in hours. <b>MR</b> (K<sub>d</sub> ≈ 0.5 nM) is almost always occupied; <b>GR</b> (K<sub>d</sub> ≈ 5 nM) is occupied only at the circadian peak and in stress. Rapid effects (seconds–minutes) arise from membrane-associated receptors and GPCRs (for example GPER, mGR) acting through kinases and Ca²⁺, e.g. increased glutamate release probability.</p>
<p><b>Circadian clock.</b> In the SCN (≈ 20,000 neurons, retinohypothalamic input from melanopsin ipRGCs at 480 nm, glutamate/PACAP → NMDAR → Ca²⁺ → CREB → <i>Per1/2</i> induction) and in nearly every cell: CLOCK:BMAL1 drives E-box transcription of <i>Per1–3, Cry1/2</i> and <i>Rev-erb</i>; PER:CRY accumulate over hours (delay from translation, CK1δ/ε phosphorylation, complex formation and nuclear entry), enter the nucleus and repress CLOCK:BMAL1: a delayed negative feedback loop with a ≈ 24 h period. CK1δ/ε phosphorylation sets PER stability: the hamster <i>tau</i> mutation (CK1ε, ≈ 20 h) and human PER2 S662G (familial advanced sleep phase) shorten the period.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Cushing's</b> (excess cortisol: tumour, ACTH-secreting adenoma) and <b>Addison's disease</b> (adrenal failure, high ACTH, hyperpigmentation from POMC/MSH). The <b>dexamethasone suppression test</b> distinguishes them: a normal axis is suppressed by dex. <b>Mifepristone</b> antagonises GR (used in Cushing's). <b>Hydrocortisone</b>, prednisolone and dexamethasone are anti-inflammatory and immunosuppressive; chronic use suppresses the axis (adrenal atrophy, withdrawal crisis). Depression is associated with GR resistance and non-suppression of cortisol. <b>Diabetes insipidus</b>: central (ADH deficiency) or nephrogenic (V2/AQP2); desmopressin; SIADH. <b>Oxytocin</b> induces labour and milk let-down. <b>Melatonin</b> (pineal, MT1/MT2) and light therapy treat jet lag and delayed sleep phase; shift work disrupts the clock; Per/Cry variants cause advanced/delayed sleep phase syndromes.</div>`);
      const goH = (fn, tmax, c0, pre) => { hpaReset(c0); if (pre) pre(); let g = 0; while (ht < tmax && g++ < 100000 && !(fn && fn())) hpaAdv(0.05); paused = true; tPause.set(true, true); };
      const steps = ctx.steps([
        { t: 'Two neuroendocrine systems', d: 'The hypothalamus (top) contains two kinds of neuroendocrine neurons. <b>Magnocellular</b> cells of the SON and PVN (right) send long axons down the stalk to the <b>posterior pituitary</b>. <b>Parvocellular</b> cells (left) release hormones at the <b>median eminence</b> into the portal capillaries that supply the <b>anterior pituitary</b>. Dots show hormone flow. The adrenal cortex (right) closes the loop.', enter() { S.view = 'hpa'; selV.set('hpa', true); hpaReset(); } },
        { t: 'Magnocellular: vasopressin and oxytocin', d: 'Osmoreceptors (SFO, OVLT) detect rising plasma osmolality (set 300 mOsm/kg). Magnocellular neurons fire in bursts; Ca²⁺-dependent release at the posterior pituitary terminals sends <b>ADH (vasopressin)</b> into the systemic blood: V2 receptors in the collecting duct insert AQP2 and concentrate urine (ADH ≈ 1 pg/mL at 285 rising to &gt; 5 at 295). <b>Oxytocin</b> (suckling → positive-feedback Ferguson/milk-ejection reflex; uterine contraction). Peptides are made as prohormones with neurophysin and transported in vesicles.', enter() { S.view = 'hpa'; selV.set('hpa', true); S.osm = 300; sOsm.set(300, true); S.suck = true; } },
        { t: 'Parvocellular: releasing hormones via the portal system', d: 'CRH (41 aa, orange dots) is released at the median eminence into the hypophyseal portal vessels and reaches corticotropes within seconds at high concentration; it acts through CRH-R1 (Gs, cAMP), stimulating POMC transcription and release of <b>ACTH</b> (and β-endorphin, α-MSH from the same precursor). Other releasing hormones (TRH, GnRH pulses, GHRH, somatostatin, dopamine inhibiting prolactin) use the same portal route; the portal system means tiny peptide quantities are enough.', enter() { S.view = 'hpa'; selV.set('hpa', true); S.osm = 285; sOsm.set(285, true); S.suck = false; hpaReset(); } },
        { t: 'The stress response', d: 'A 30 min stress (press Stress pulse): CRH rises first, ACTH peaks within ≈ 15 min, cortisol peaks at ≈ 35–40 min (≈ 2× baseline) and declines with t½ ≈ 90 min. Cortisol mobilises glucose, suppresses inflammation and alters memory and mood. Frozen at the cortisol peak.', enter() { goH(() => ht > 1.9, 9, 6, () => { stressFrom = 0.5; stressUntil = 1.0; }); } },
        { t: 'Negative feedback: fast and slow', d: 'Cortisol acts on <b>pituitary GR</b> (fast, within minutes, rate-sensitive; non-genomic and early genomic) and on <b>hypothalamic and hippocampal GR/MR</b> (slower, genomic, hours). Together they shut CRH and ACTH down after the stress and keep the axis stable. Compare with <b>dexamethasone</b> (potent synthetic GR agonist, 1 mg overnight): ACTH and cortisol are suppressed in a normal axis. Here dex is on and a stress pulse fails to raise cortisol.', enter() { S.dex = true; goH(null, 9, 6, () => { stressFrom = 0.5; stressUntil = 1.0; }); } },
        { t: 'The circadian cortisol rhythm', d: 'Cortisol follows an SCN-driven rhythm: lowest around midnight (≈ 3 µg/dL), rising from 03:00 to peak ≈ 30 min after waking (≈ 15–20 µg/dL), falling through the day; the cortisol awakening response adds ≈ 50 % within 30 min of waking. Here the full 36 h cycle is simulated from 06:00. Pulses of 1–2 h (ultradian) occur in vivo.', enter() { S.dex = false; goH(null, 34, 6); } },
        { t: 'Pathology: Cushing, Addison, mifepristone, chronic stress', d: '<b>Cushing</b> (autonomous cortisol): cortisol high, ACTH suppressed. <b>Addison</b> (primary adrenal failure): cortisol low, ACTH very high (feedback released). <b>Mifepristone</b> blocks GR feedback: ACTH and cortisol rise. <b>Chronic stress / depression</b>: GR resistance (fewer hippocampal GR) blunts feedback and raises basal cortisol. Frozen with the tumour on (cortisol-secreting adenoma).', enter() { S.dex = false; S.tumour = true; goH(null, 30, 6); } },
        { t: 'Steroid receptor: the genomic pathway', d: 'Cortisol (blue-green) diffuses through the membrane and binds cytoplasmic GR held by HSP90/FKBP51. HSP90 leaves, the receptor dimerises and is carried through a nuclear pore to <b>GREs</b>; transcription of target genes (<i>FKBP5</i>, <i>SGK1</i>, <i>PER1</i>, <i>Annexin-1</i>) produces mRNA after ≈ 30–60 min and protein after hours: effects on this scale are slow but long-lasting. Press Add hormone to watch the time course (minutes). The step runs 100 min.', enter() { S.view = 'steroid'; selV.set('steroid', true); S.H = 30; sH.set(30, true); steroidReset(); steroidAdv(100); } },
        { t: 'MR vs GR: occupancy', d: 'The occupancy chart (bottom) uses free hormone concentration. <b>MR</b> (K<sub>d</sub> ≈ 0.5 nM) is > 80 % occupied even at the night nadir (free cortisol ≈ 1–2 nM) and mediates tonic effects. <b>GR</b> (K<sub>d</sub> ≈ 5 nM, lower affinity) is only partly occupied at rest and nearly saturated at the morning peak and with stress (free cortisol 20–100 nM). Hence MR sets the tone of the axis and GR terminates stress responses.', enter() { S.view = 'steroid'; selV.set('steroid', true); S.H = 20; sH.set(20, true); steroidReset(); steroidAdv(20); } },
        { t: 'Rapid, non-genomic actions', d: 'Within seconds–minutes steroids act at the plasma membrane through membrane-associated GR/MR and GPCRs (e.g. GPER for oestrogen), activating cAMP/PKA, MAPK and Ca²⁺ signalling; in hippocampus corticosterone rapidly increases presynaptic glutamate release probability via MR (the red membrane receptor shown), and endocannabinoid release in PVN mediates the fast feedback. These effects complement the slow genomic pathway.', enter() { S.view = 'steroid'; selV.set('steroid', true); S.H = 100; sH.set(100, true); steroidReset(); steroidAdv(1); } },
        { t: 'The molecular clock', d: 'CLOCK:BMAL1 activates E-box genes (<i>Per</i>, <i>Cry</i>): Per/Cry <b>mRNA</b> (pink) peaks first; PER/CRY protein (translation) is phosphorylated by <b>CK1δ/ε</b>, forms complexes and enters the nucleus (blue) ≈ 6–8 h after the mRNA peak, where it represses CLOCK:BMAL1, closing the delayed negative feedback loop. Delay (lag chain of 4 steps) and steep repression (Hill coefficient 4) give sustained ≈ 24 h oscillations. Frozen after 2 simulated days.', enter() { S.view = 'clock'; selV.set('clock', true); S.ck = 1; sCk.set(1, true); S.ld = false; tLd.set(false, true); S.bmalKO = false; clockReset(); clockAdv(60); } },
        { t: 'CK1 and tau mutants', d: 'CK1δ/ε phosphorylate PER and mark it for β-TrCP-mediated degradation. Faster PER turnover (here CK1 activity 1.45×) shortens the period to ≈ 19–20 h (hamster <i>tau</i>; human PER2 S662G / CK1δ T44A families with advanced sleep phase). Slower turnover lengthens it. Watch the actogram drift (free-running in constant darkness).', enter() { S.view = 'clock'; selV.set('clock', true); S.ck = 1.45; sCk.set(1.45, true); S.ld = false; tLd.set(false, true); clockReset(); clockAdv(120); } },
        { t: 'Light entrainment and jet lag', d: 'Light via ipRGC → SCN induces <i>Per1/2</i> and resets the clock: a 12:12 light-dark cycle entrains the 24 h clock (and a non-24 h tau) so the Per/Cry mRNA peak is locked to a fixed time of day (yellow bars in the actogram). Light early in the subjective night delays, late in the night advances the clock (phase response curve). After an 8 h eastward shift, the clock takes several days to re-entrain: <b>jet lag</b>. Here the loop with the shifted cycle is shown after 6 days.', enter() { S.view = 'clock'; selV.set('clock', true); S.ck = 1; sCk.set(1, true); S.ld = true; tLd.set(true, true); clockReset(); clockAdv(24 * 5); shiftH = 8; clockAdv(24 * 6); } }
      ]);
      function peakDone() { return hs.F * 9 > 0 && hs.ACTH < 0.8 && hs.F > 2.5 && hs.F < hs.Fs * 5; }
      hpaReset(); steroidReset(); clockReset();
      /* ---- drawing ---- */
      function layout() { const q = lay(ctx, S.view === 'hpa' ? ['cort', 'crh'] : S.view === 'steroid' ? ['gr', 'gene'] : ['clk', 'act'], ctx.W() < 520 ? 0.6 : 0.52); L = q; }
      layout(); let lastView = S.view;
      const SP = { CRH: { col: '#ff9a6a', sym: 'CRH' }, ACTH: { col: '#ffd24a', sym: 'A' }, F: { col: '#7cffc9', sym: 'F' }, ADH: { col: '#ff6bd8', sym: 'AD' }, OT: { col: '#b48cff', sym: 'OT' } };
      function spawn(key, rate, dt, f) { acc2[key] += rate * dt; let n = 0; while (acc2[key] >= 1 && n++ < 2) { acc2[key] -= 1; f(); } if (acc2[key] > 2) acc2[key] = 0; }
      function drawHPA(g, dt, t) {
        const { W, sh } = L, mob = W < 520, x = f => W * f; const sc = mob ? 0.85 : 1;
        const hy0 = 16, hy1 = Math.round(sh * 0.27), pitY = Math.round(sh * 0.55), pitH = Math.round(sh * 0.17);
        // hypothalamus
        g.save(); g.fillStyle = 'rgba(111,183,208,.10)'; g.strokeStyle = 'rgba(111,183,208,.6)'; g.lineWidth = 1.5; rr(g, x(0.05), hy0, x(0.56) - x(0.05), hy1 - hy0, 14); g.fill(); g.stroke(); g.restore();
        L_(g, 'HYPOTHALAMUS', x(0.05) + 8, hy0 + 8, { size: 9, align: 'left', col: C.acc, mono: true });
        const pcx = x(0.15), pcy = (hy0 + hy1) / 2 + 6, mcx = x(0.43);
        for (let i = 0; i < 3; i++) { g.fillStyle = '#ffb08a'; g.beginPath(); g.arc(pcx - 14 + i * 14, pcy + (i % 2) * 8 - 4, 6 * sc, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); }
        for (let i = 0; i < 2; i++) { g.fillStyle = '#e090d8'; g.beginPath(); g.arc(mcx - 12 + i * 24, pcy + (i % 2) * 6 - 4, 10 * sc, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); }
        L_(g, 'Parvocellular (CRH)', pcx, hy1 - 6, { size: mob ? 8.5 : 9.5, col: '#ffd0b0', bold: true, bg: true }); L_(g, 'Magnocellular (OT/ADH)', mcx, hy1 - 6, { size: mob ? 8.5 : 9.5, col: '#f0c0f0', bold: true, bg: true });
        // stalk / vessels
        const meY = hy1 + 14, apx = x(0.17), anteriorY = pitY + pitH * 0.4; g.strokeStyle = 'rgba(255,120,120,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(apx, meY); g.lineTo(apx, pitY + 4); g.stroke();
        L_(g, 'median eminence', apx + 4, meY + 2, { size: 8.5, align: 'left', col: '#ffb0b0' }); L_(g, 'portal vessels', apx + 6, (meY + pitY) / 2 + 4, { size: 8.5, align: 'left', col: '#ffb0b0' });
        g.strokeStyle = 'rgba(224,144,216,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(mcx, pcy + 14); g.lineTo(mcx, pitY + 4); g.stroke(); L_(g, 'axons in stalk', mcx + 5, (hy1 + pitY) / 2 + 6, { size: 8.5, align: 'left', col: '#e0b0e0' });
        // pituitary
        g.save(); g.fillStyle = 'rgba(255,208,74,.12)'; g.strokeStyle = '#ffd24a'; g.lineWidth = 1.5; rr(g, x(0.05), pitY, x(0.28) - x(0.05), pitH, 10); g.fill(); g.stroke(); g.fillStyle = 'rgba(224,144,216,.14)'; g.strokeStyle = '#e090d8'; rr(g, x(0.36), pitY, x(0.52) - x(0.36), pitH, 10); g.fill(); g.stroke(); g.restore();
        L_(g, mob ? 'Anterior pit.' : 'Anterior pituitary', x(0.165), pitY + pitH / 2 - 6, { size: mob ? 8.5 : 9.5, col: '#ffe08a', bold: true }); L_(g, 'corticotropes (POMC)', x(0.165), pitY + pitH / 2 + 7, { size: 8.5, col: '#ffe9b0' });
        L_(g, mob ? 'Post. pit.' : 'Posterior pituitary', x(0.44), pitY + pitH / 2 - 6, { size: mob ? 8.5 : 9.5, col: '#f0c0f0', bold: true }); L_(g, 'terminals', x(0.44), pitY + pitH / 2 + 7, { size: 8.5, col: '#f0d0f0' });
        // adrenal
        const ax = x(0.80), ay = pitY + pitH / 2; g.save(); g.fillStyle = 'rgba(124,255,201,.10)'; g.strokeStyle = '#7cffc9'; g.lineWidth = 2; g.beginPath(); g.ellipse(ax, ay, W * 0.11, pitH * 0.62, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,176,74,.35)'; g.beginPath(); g.ellipse(ax, ay, W * 0.05, pitH * 0.3, 0, 0, TAU); g.fill(); g.restore();
        L_(g, 'Adrenal cortex', ax, ay - pitH * 0.78, { size: mob ? 8.5 : 9.5, col: '#a8ffe0', bold: true }); L_(g, 'zona fasciculata (MC2R)', ax, ay + pitH * 0.78, { size: 8.5, col: '#a8ffe0' });
        // blood path ACTH
        const bloodY = pitY + pitH + 12; g.strokeStyle = 'rgba(255,120,120,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x(0.2), pitY + pitH); g.lineTo(x(0.2), bloodY); g.lineTo(ax - W * 0.06, bloodY); g.lineTo(ax - W * 0.06, ay + pitH * 0.5); g.moveTo(x(0.2), bloodY); g.stroke(); L_(g, 'systemic blood: ACTH →', (x(0.2) + ax) / 2, bloodY - 8, { size: 8.5, col: '#ffd0a0' });
        // feedback path
        const fbTop = 28; g.strokeStyle = 'rgba(124,255,201,.5)'; g.lineWidth = 1.6; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(ax, ay - pitH * 0.62); g.lineTo(ax, fbTop); g.lineTo(x(0.56), fbTop); g.moveTo(ax, ay + pitH * 0.62); g.lineTo(ax, sh - 30); g.lineTo(x(0.165), sh - 30); g.lineTo(x(0.165), pitY + pitH + 2); g.stroke(); g.setLineDash([]);
        g.strokeStyle = '#7cffc9'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x(0.56) + 2, fbTop - 6); g.lineTo(x(0.56) + 2, fbTop + 6); g.moveTo(x(0.165) - 6, pitY + pitH + 3); g.lineTo(x(0.165) + 6, pitY + pitH + 3); g.stroke();
        L_(g, 'GR/MR feedback: hypothalamus and hippocampus (slow)', (ax + x(0.56)) / 2, fbTop - 8, { size: mob ? 8 : 9, col: '#8ae0c0' }); L_(g, 'fast feedback: pituitary GR', (ax + x(0.165)) / 2, sh - 38, { size: mob ? 8 : 9, col: '#8ae0c0' });
        L_(g, '→ metabolism, immune, brain', ax, ay + pitH * 1.1, { size: 8.5, col: '#a8c4d4' });
        // flows
        const crhR = hs.CRH * 40, actR = hs.ACTH * 14, fR = hs.F * 6, osmN = clamp((S.osm - 282) / 3, 0, 8), adhR = 0.8 + osmN * 2.5, otR = S.suck ? 8 : 0.4;
        spawn('crh', crhR, dt, () => pf.add(SP.CRH, [[apx, meY], [apx, pitY + 6]], 1.4)); spawn('acth', actR, dt, () => pf.add(SP.ACTH, [[x(0.2), pitY + pitH], [x(0.2), bloodY], [ax - W * 0.06, bloodY], [ax - W * 0.06, ay + pitH * 0.5]], 3.2));
        spawn('f', fR, dt, () => { pf.add(SP.F, [[ax, ay - pitH * 0.62], [ax, fbTop], [x(0.56), fbTop]], 4); }); spawn('o', fR * 0.7, dt, () => pf.add(SP.F, [[ax, ay + pitH * 0.62], [ax, sh - 30], [x(0.165), sh - 30], [x(0.165), pitY + pitH + 4]], 5));
        spawn('adh', adhR, dt, () => pf.add(SP.ADH, [[mcx - 4, pcy + 12], [mcx - 4, pitY + 6], [x(0.43), pitY + pitH - 6]], 2.4)); spawn('ot', otR, dt, () => pf.add(SP.OT, [[mcx + 4, pcy + 12], [mcx + 4, pitY + 6], [x(0.47), pitY + pitH - 6]], 2.4));
        pf.step(dt, g, 7);
        const legend = [['CRH', '#ff9a6a'], ['ACTH', '#ffd24a'], ['cortisol', '#7cffc9'], ['ADH', '#ff6bd8'], ['oxytocin', '#b48cff']]; let lx = 10; legend.forEach(l => { g.fillStyle = l[1]; g.beginPath(); g.arc(lx + 4, sh - 10, 4, 0, TAU); g.fill(); L_(g, l[0], lx + 11, sh - 10, { size: 9.5, align: 'left', col: '#c4e8f4' }); lx += 22 + l[0].length * 6; });
        const tc = ((tClock0 + ht) % 24 + 24) % 24, hh = Math.floor(tc), mm = Math.floor((tc - hh) * 60);
        L_(g, 'Clock time ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (ht >= stressFrom && ht < stressUntil ? ' · STRESS' : ''), W - 8, 12, { size: 11, align: 'right', col: ht >= stressFrom && ht < stressUntil ? '#ff8a8a' : C.dim, mono: true, bold: true });
        L_(g, 'Plot x-axis: hours from 06:00 start', W - 8, 26, { size: 8.5, align: 'right', col: '#5a8a9a' });
      }
      // steroid scene
      const rcpt = pool(16, 14, 7); let rcpInit = false, rsTarget = [];
      function drawSteroid(g, dt, t) {
        const { W, sh } = L, mob = W < 520, ym = Math.round(sh * 0.2), nx = W * 0.5, ny = ym + (sh - ym) * 0.6, nrx = W * 0.33, nry = (sh - ym) * 0.3;
        // extracellular hormone dots
        const nH = clamp(Math.round(Math.log10(1 + S.H) * 5), 0, 16);
        if (!hdots) { hdots = Array.from({ length: 16 }, () => ({ x: Math.random() * W, y: rand(18, ym - 22), vx: rand(-20, 20), vy: rand(-20, 20), a: 0 })); }
        hdots.forEach((p, i) => { p.a += ((i < nH ? 1 : 0) - p.a) * Math.min(1, dt * 3); if (p.a < 0.03) return; brown(p, dt, [8, 18, W - 8, ym - 24], 30); g.globalAlpha = p.a; ion(g, p.x, p.y, { col: '#7cffc9', sym: 'F' }, 6.5); g.globalAlpha = 1; });
        // membrane and membrane receptor
        const gx = W * 0.84; D.membrane(g, 0, ym - 14, W, 28, { t, gaps: [[gx, 22]], shade: true, above: 4, below: 4 });
        const mAct = S.H / (S.H + 50); D.channel(g, gx, ym, 'gpcr', 'inactive', t, { th: 28, scale: mob ? 0.8 : 0.95, act: mAct, diss: mAct > 0.4 ? 1 : 0, bound: mAct > 0.1, ligand: { col: '#7cffc9', sym: 'F' } });
        L_(g, 'membrane receptor (GPCR / mGR): seconds', gx, ym - 28, { size: mob ? 8 : 9, col: '#ff9a9a', bold: true, bg: true }); L_(g, mAct > 0.35 ? 'cAMP / MAPK / Ca²⁺' : '', gx, ym + 40, { size: 8.5, col: '#ffd24a', bg: true });
        L_(g, 'EXTRACELLULAR', 8, ym - 24, { size: 8.5, align: 'left', col: C.cl, mono: true, alpha: 0.8 }); L_(g, 'CYTOPLASM', 8, ym + 24, { size: 8.5, align: 'left', col: C.na, mono: true, alpha: 0.8 });
        // lipophilic diffusion arrows (passive)
        for (let i = 0; i < Math.min(5, Math.round(nH / 2)); i++) { const px = W * (0.18 + 0.12 * i), ph = (t * 0.7 + i * 0.37) % 1; g.globalAlpha = Math.sin(ph * Math.PI); ion(g, px, ym - 24 + ph * 56, { col: '#7cffc9', sym: 'F' }, 5.5); g.globalAlpha = 1; }
        L_(g, 'passive diffusion through bilayer', W * 0.3, ym + 36, { size: 8.5, col: '#8ae0c0', bg: true });
        // nucleus with pores
        g.save(); g.fillStyle = 'rgba(70,110,170,.18)'; g.strokeStyle = 'rgba(138,200,255,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(nx, ny, nrx, nry, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
        for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 0.32, px = nx + Math.cos(a) * nrx, py = ny + Math.sin(a) * nry; g.fillStyle = '#ffe08a'; g.fillRect(px - 5, py - 3, 10, 6); }
        L_(g, 'nuclear pores', nx, ny - nry - 8, { size: 8.5, col: '#ffe08a' }); L_(g, 'NUCLEUS', nx + nrx - 10, ny + nry - 10, { size: 9, align: 'right', col: '#8ac8ff', mono: true });
        // DNA with GRE and gene
        const dy = ny + nry * 0.35; g.strokeStyle = '#8aa8c8'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 60; i++) { const xx = nx - nrx * 0.7 + i / 60 * nrx * 1.4, yy = dy + Math.sin(i * 0.9) * 4; if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke();
        g.fillStyle = '#ff9ad8'; g.fillRect(nx - nrx * 0.35, dy - 9, 28, 8); L_(g, 'GRE', nx - nrx * 0.35 + 14, dy - 15, { size: 8.5, col: '#ff9ad8', bold: true }); g.fillStyle = '#ffb04a'; g.fillRect(nx + nrx * 0.05, dy - 9, nrx * 0.4, 8); L_(g, 'FKBP5 / SGK1 / PER1', nx + nrx * 0.25, dy - 15, { size: 8.5, col: '#ffb04a' });
        // receptors
        const N = rcpt.length, nRc = Math.round(rs.Rc * N), nRHc = Math.round(rs.RHc * N); const states = i => i < nRc ? 0 : i < nRc + nRHc ? 1 : 2;
        rcpt.forEach((p, i) => {
          const st = states(i); if (!rcpInit) { p.x = rand(W * 0.1, W * 0.9); p.y = rand(ym + 30, ym + (sh - ym) * 0.28); }
          let tx, ty; if (st === 0 || st === 1) { tx = p.x; ty = p.y; } else { tx = nx - nrx * 0.3 + (i % 8) * nrx * 0.09 + 6; ty = dy - 2; }
          if (st < 2) { if (p.vx === undefined) p.vx = 0; brown(p, dt, [10, ym + 30, W - 10, ym + (sh - ym) * 0.3], 14); } else { p.x += (tx - p.x) * Math.min(1, dt * 2); p.y += (ty - p.y) * Math.min(1, dt * 2); }
          drawGR(g, p.x, p.y, st, i, t);
        });
        rcpInit = true;
        // transcripts and protein
        const nm = Math.round(rs.m * 10), npr = Math.round(rs.pr * 8); for (let i = 0; i < nm; i++) { g.fillStyle = '#ff9ad8'; g.fillRect(nx - nrx * 0.2 + i * 10, dy - 30 - ((t * 20 + i * 8) % 18), 7, 3); } L_(g, nm ? 'mRNA' : '', nx + nrx * 0.6, dy - 34, { size: 8.5, col: '#ff9ad8' });
        for (let i = 0; i < npr; i++) ion(g, W * 0.18 + i * 22, ny + nry * 0.6 + (i % 2) * 14, { col: '#ffb04a', sym: 'P' }, 6); L_(g, npr ? 'new protein (hours)' : '', W * 0.12, ny + nry * 0.6 - 18, { size: 8.5, align: 'left', col: '#ffb04a' });
        L_(g, 'GR = green; HSP90 = pink; hormone (F) = mint', 10, sh - 10, { size: 9, align: 'left', col: '#a8c4d4' });
        L_(g, 't = ' + rs.t.toFixed(0) + ' min  ·  free cortisol ' + (S.H < 10 ? S.H.toFixed(1) : Math.round(S.H)) + ' nM', W - 8, sh - 10, { size: 10, align: 'right', col: C.dim, mono: true });
      }
      let hdots = null;
      function drawGR(g, x, y, st, i, t) {
        g.save(); g.translate(x, y); g.fillStyle = '#4ac870'; g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.stroke();
        if (st === 0) { g.fillStyle = '#ff7ab8'; g.beginPath(); g.arc(-8, -4, 3.6, 0, TAU); g.arc(8, -4, 3.6, 0, TAU); g.fill(); }
        else if (st === 1) { g.fillStyle = '#7cffc9'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); g.fillStyle = '#ff7ab8'; g.globalAlpha = 0.6; g.beginPath(); g.arc(-12, -8 - (t * 6) % 6, 3, 0, TAU); g.fill(); g.globalAlpha = 1; }
        else { g.fillStyle = '#4ac870'; g.beginPath(); g.arc(9, 0, 7, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#7cffc9'; g.beginPath(); g.arc(0, 0, 2.5, 0, TAU); g.arc(9, 0, 2.5, 0, TAU); g.fill(); }
        g.restore();
      }
      // actogram
      function drawAct(g, r) {
        panel(g, r.x, r.y, r.w, r.h); const x0 = r.x + 34, y0 = r.y + 20, w = r.w - 44, h = r.h - 38, rows = 14, nd = Math.floor(ct / 24) + 1, first = Math.max(0, nd - rows), rh = h / rows;
        L_(g, 'Actogram: Per/Cry mRNA (bright) by clock time; one row = one day (grey = dark)', r.x + 8, r.y + 10, { size: 9.5, align: 'left', col: '#d8f6ff', bold: true });
        for (let d = first; d < nd; d++) { const yy = y0 + (d - first) * rh; for (let b = 0; b < 48; b++) { const dark = S.ld && (() => { const hh = ((b + 0.5) / 2 - (d >= 0 ? (shiftAt(d)) : 0) + 48) % 24; return hh < 6 || hh >= 18; })(); g.fillStyle = dark ? 'rgba(40,50,90,.55)' : 'rgba(255,224,102,.10)'; g.fillRect(x0 + b / 48 * w, yy, w / 48 + 0.5, rh - 0.5); const v = act[d] ? act[d][b] : 0; if (v > 0.4) { g.fillStyle = 'rgba(255,154,216,' + clamp((v - 0.3) * 1.6, 0, 1).toFixed(2) + ')'; g.fillRect(x0 + b / 48 * w, yy + 1, w / 48 + 0.5, rh - 2); } } if ((d - first) % 2 === 0 || rh > 12) L_(g, String(d + 1), x0 - 4, yy + rh / 2, { size: 8, align: 'right', col: '#7fb2c4' }); }
        for (let hh = 0; hh <= 24; hh += 6) L_(g, String(hh), x0 + hh / 24 * w, y0 + h + 7, { size: 8.5, col: '#8fc4d6' }); L_(g, 'hour of day', x0 + w / 2, y0 + h + 15 > r.y + r.h - 2 ? r.y + r.h - 4 : y0 + h + 15, { size: 8, col: '#6a96a6' });
      }
      const shiftLog = []; function shiftAt(d) { return d >= 0 ? shiftLogFor(d) : 0; } function shiftLogFor(d) { let s = 0; for (const e of shiftLog) if (e.day <= d) s = e.s; return s; }
      let lastShift = 0;
      function drawClock(g, dt, t) {
        const { W, sh } = L, mob = W < 520, split = mob ? W : W * 0.62; panel(g, 6, 4, split - 8, sh - 8);
        // loop diagram
        const cx = (6 + split - 8) / 2 + 3, cy = sh * 0.52, rx = (split - 30) / 2, ry = sh * 0.38, mx = M => clamp(M, 0, 1);
        g.save(); g.strokeStyle = 'rgba(255,176,74,.4)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.stroke(); g.fillStyle = 'rgba(70,110,170,.16)'; g.strokeStyle = 'rgba(138,200,255,.7)'; g.beginPath(); g.ellipse(cx, cy - ry * 0.33, rx * 0.72, ry * 0.42, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
        L_(g, 'NUCLEUS', cx - rx * 0.6, cy - ry * 0.68, { size: 8.5, col: '#8ac8ff', mono: true }); L_(g, 'CYTOPLASM', cx - rx * 0.6, cy + ry * 0.9, { size: 8.5, col: '#ffb04a', mono: true });
        const nodes = { cb: [cx - rx * 0.28, cy - ry * 0.4, 'CLOCK:BMAL1', '#7cffc9'], M: [cx + rx * 0.34, cy - ry * 0.4, 'Per/Cry mRNA', '#ff9ad8'], P1: [cx + rx * 0.5, cy + ry * 0.38, 'PER/CRY', '#ffd24a'], P2: [cx, cy + ry * 0.62, 'P-PER (CK1δ/ε)', '#ff8a5a'], P3: [cx - rx * 0.5, cy + ry * 0.38, 'PER:CRY complex', '#b48cff'], P4: [cx - rx * 0.3, cy - ry * 0.05, 'nuclear PER:CRY', '#8ad0ff'] };
        const val = { cb: 1 - clamp(cs[4] / 4, 0, 1), M: cs[0] / 7, P1: cs[1] / 4, P2: cs[2] / 4, P3: cs[3] / 4, P4: cs[4] / 4 };
        const arrow = (a, b, col, lw, dash) => { g.save(); g.strokeStyle = col; g.lineWidth = lw || 1.5; if (dash) g.setLineDash([4, 3]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); const an = Math.atan2(b[1] - a[1], b[0] - a[0]); g.fillStyle = col; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - 7 * Math.cos(an - 0.45), b[1] - 7 * Math.sin(an - 0.45)); g.lineTo(b[0] - 7 * Math.cos(an + 0.45), b[1] - 7 * Math.sin(an + 0.45)); g.closePath(); g.fill(); g.restore(); };
        const sh_ = (p, q, d) => { const dx = q[0] - p[0], dy = q[1] - p[1], L2 = Math.hypot(dx, dy); return [p[0] + dx / L2 * d, p[1] + dy / L2 * d]; };
        const link = (k1, k2, col) => { const a = nodes[k1], b = nodes[k2]; arrow(sh_(a, b, 20), sh_(b, a, 22), col, 2); };
        link('cb', 'M', '#ff9ad8'); link('M', 'P1', '#ffd24a'); link('P1', 'P2', '#ff8a5a'); link('P2', 'P3', '#b48cff'); link('P3', 'P4', '#8ad0ff');
        // repression (T-bar) P4 -> CB
        const a = sh_(nodes.P4, nodes.cb, 16), b = sh_(nodes.cb, nodes.P4, 18); g.strokeStyle = '#ff6b6b'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); const px = -(b[1] - a[1]), py = b[0] - a[0], pl = Math.hypot(px, py); g.beginPath(); g.moveTo(b[0] - px / pl * 8, b[1] - py / pl * 8); g.lineTo(b[0] + px / pl * 8, b[1] + py / pl * 8); g.stroke(); L_(g, 'represses', (a[0] + b[0]) / 2 + 24, (a[1] + b[1]) / 2, { size: 8.5, col: '#ff8a8a', bg: true });
        Object.keys(nodes).forEach(k => { const n = nodes[k], v = clamp(val[k], 0, 1); g.fillStyle = 'rgba(4,16,24,.9)'; g.beginPath(); g.arc(n[0], n[1], 17, 0, TAU); g.fill(); g.globalAlpha = 0.25 + 0.75 * v; g.fillStyle = n[3]; g.beginPath(); g.arc(n[0], n[1], 17, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = n[3]; g.lineWidth = 1.5; g.beginPath(); g.arc(n[0], n[1], 17, 0, TAU); g.stroke(); L_(g, n[2], n[0], n[1] + 28, { size: mob ? 8 : 9, col: '#d8f6ff', bold: true, bg: true }); });
        // light input
        const lg = lightAt(ct); L_(g, lg ? 'light → CREB → Per1 ↑' : 'darkness', nodes.M[0] + 6, nodes.M[1] - 30, { size: 9, col: lg ? '#ffe066' : '#6a8a9a', bold: true, bg: true }); if (lg) arrow([nodes.M[0] + 10, nodes.M[1] - 22], [nodes.M[0] + 4, nodes.M[1] - 17], '#ffe066', 2);
        L_(g, 'delayed negative feedback (≈ 24 h)', cx, 14, { size: 10, col: C.acc, bold: true });
        // clock face (right panel)
        const fx = mob ? W - 46 : split + (W - split) / 2 - 2, fy = mob ? 36 : sh * 0.32, fr = mob ? 30 : Math.min((W - split) * 0.3, 70);
        if (!mob) panel(g, split, 4, W - split - 6, sh - 8);
        const dayH = ((ct % 24) + 24) % 24; g.save(); g.translate(fx, fy); for (let h = 0; h < 24; h++) { const a0 = -Math.PI / 2 + h / 24 * TAU, a1 = -Math.PI / 2 + (h + 1) / 24 * TAU, isDay = S.ld ? (((h - shiftH % 24) + 48) % 24 >= 6 && ((h - shiftH % 24) + 48) % 24 < 18) : false; g.fillStyle = S.ld ? (isDay ? 'rgba(255,224,102,.45)' : 'rgba(40,50,110,.7)') : 'rgba(30,40,60,.7)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, fr, a0, a1); g.closePath(); g.fill(); }
        g.strokeStyle = 'rgba(160,220,240,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, fr, 0, TAU); g.stroke();
        const ang = h => -Math.PI / 2 + h / 24 * TAU; g.strokeStyle = '#ffe066'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ang(dayH)) * fr, Math.sin(ang(dayH)) * fr); g.stroke();
        const phaseH = (() => { const per = periodEst || 24; return ((lastCross != null ? ((lastCross % 24) + 24) % 24 : 0)); })(); g.strokeStyle = '#ff9ad8'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ang(phaseH)) * fr * 0.78, Math.sin(ang(phaseH)) * fr * 0.78); g.stroke(); g.restore();
        L_(g, mob ? 'yellow: day; pink: mRNA rise' : 'Clock face: yellow = external time, pink = Per/Cry mRNA rising phase', fx, fy + fr + 12, { size: 8.5, col: '#c4e8f4', bg: true });
        if (!mob) { const ry2 = fy + fr + 32, chain = [['Retina: ipRGC (melanopsin, 480 nm)', '#ffe066'], ['↓ RHT: glutamate, PACAP', '#ffd24a'], ['SCN: master clock (≈ 20 000 neurons)', '#8ad0ff'], ['↓ pineal: melatonin (night)', '#b48cff'], ['↓ cortisol, temperature, sleep', '#7cffc9']]; chain.forEach((c, i) => L_(g, c[0], fx, ry2 + i * 16, { size: 9, col: c[1], bold: i % 2 === 0 })); }
        L_(g, 'day ' + (ct / 24).toFixed(1) + (S.ld ? '  ·  LD 12:12' : '  ·  constant dark') + (shiftH ? '  ·  shifted ' + shiftH + ' h' : ''), 12, sh - 10, { size: 9.5, align: 'left', col: C.dim, mono: true });
      }
      function frameAll(g, dt, t) {
        if (S.view !== lastView) { lastView = S.view; layout(); }
        if (S.view === 'hpa') { drawHPA(g, dt, t); const rc = L.rects.cort, r2 = L.rects.crh; if (rc) P.cort.draw(g, rc.x, rc.y, rc.w, rc.h); if (r2) P.crh.draw(g, r2.x, r2.y, r2.w, r2.h); }
        else if (S.view === 'steroid') { drawSteroid(g, dt, t); const r1 = L.rects.gr, r2 = L.rects.gene; if (r1) P.gr.draw(g, r1.x, r1.y, r1.w, r1.h); if (r2) { const oc = { x: r2.x, y: r2.y, w: r2.w, h: r2.h }; P.gene.draw(g, oc.x, oc.y, oc.w, oc.h); } }
        else { drawClock(g, dt, t); const r1 = L.rects.clk, r2 = L.rects.act; if (r1) P.clk.draw(g, r1.x, r1.y, r1.w, r1.h); if (r2) drawAct(g, r2); }
      }
      return {
        frame(dt, t) {
          if (L.key !== ctx.W() + 'x' + ctx.H()) layout(); const g = ctx.g;
          if (!paused) { if (S.view === 'hpa') hpaAdv(dt * S.speed); else if (S.view === 'steroid') steroidAdv(dt * S.hspd); else clockAdv(dt * S.speedC); }
          if (shiftH !== lastShift) { shiftLog.push({ day: Math.floor(ct / 24), s: shiftH }); lastShift = shiftH; }
          frameAll(g, dt, t);
          const F = hs.F * 9, adh = 0.4 + 0.45 * Math.max(0, S.osm - 280) * (S.osm > 295 ? 1.5 : 1); rr1.c.set(F.toFixed(1) + ' µg/dL / ' + Math.round(hs.ACTH * 60) + ' pg/mL'); rr1.adh.set(adh.toFixed(1) + ' pg/mL / ' + (S.suck ? 'pulsatile (burst)' : 'low')); const gro = S.H / (S.H + 5) * 100, mro = S.H / (S.H + 0.5) * 100; rr1.gr.set(Math.round(gro) + ' % / ' + Math.round(mro) + ' %');
          rr1.per.set(periodEst ? (periodEst).toFixed(1) + ' h (modelled)' : 'measuring…'); const tc = ((tClock0 + ht) % 24 + 24) % 24; rr1.ph.set(S.view === 'clock' ? 'day ' + (ct / 24).toFixed(1) : String(Math.floor(tc)).padStart(2, '0') + ':' + String(Math.floor((tc % 1) * 60)).padStart(2, '0'));
        },
        resize() { layout(); }
      };
    }
  });


  /* =====================================================================
     5. PHARMACOLOGY PRINCIPLES (two-state receptor model, operational transducer, PK/tolerance, BBB)
     ===================================================================== */
  const PH = { Ka: 100, rA: 1000, L: 0.05 };
  // fraction of receptors active (two-state model, Hill slope nH). a, b in nM.
  function phAct(a, b, mode, o) {
    const nH = o.nH, Ka = PH.Ka, KaS = PH.Ka / PH.rA, Kb = o.Kb, L = o.L;
    let Kaa = Ka, KaaS = KaS, bf = 0, Rf = 1, Bt = 0, Bts = 0;
    const occ = b / (b + Kb);
    if (mode === 'comp') { Bt = 1 / Kb; Bts = 1 / Kb; }
    else if (mode === 'partial') { Bt = 1 / Kb; Bts = o.rB / Kb; }
    else if (mode === 'inverse') { Bt = 1 / Kb; Bts = 0.1 / Kb; }
    else if (mode === 'noncomp') { Rf = 1 - occ; }
    else if (mode === 'pam') { Kaa = Ka / (1 + 9 * occ); KaaS = KaS / (1 + 9 * occ); }
    else if (mode === 'nam') { Kaa = Ka * (1 + 9 * occ); KaaS = KaS * (1 + 9 * occ); }
    const x = Math.pow(a / Kaa, nH), xs = Math.pow(a / KaaS, nH), bb = b * Bt, bbs = b * Bts;
    const act = L * (1 + xs + bbs) / ((1 + x + bb) + L * (1 + xs + bbs));
    return { act, Rf };
  }
  function phE(a, b, mode, o) { const r = phAct(a, b, mode, o), g = o.g, norm = x => g * x / (1 + (g - 1) * x), top = o.L * PH.rA / (1 + o.L * PH.rA), base = o.L / (1 + o.L); return (norm(r.act * r.Rf) - 0) / norm(top) * 100; }
  function phCurve(b, mode, o, n) { const pts = []; for (let i = 0; i <= n; i++) { const a = Math.pow(10, -3 + 7 * i / n); pts.push([a, phE(a, b, mode, o)]); } return pts; }
  function phEC50(pts) { let mx = 0; pts.forEach(p => mx = Math.max(mx, p[1])); const bs = pts[0][1], half = bs + (mx - bs) / 2; for (let i = 1; i < pts.length; i++) if ((pts[i - 1][1] - half) * (pts[i][1] - half) <= 0) { const t = (half - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1] || 1); return [Math.pow(10, Math.log10(pts[i - 1][0]) + t * (Math.log10(pts[i][0]) - Math.log10(pts[i - 1][0]))), mx]; } return [NaN, mx]; }
  window.CELLK.phE = phE;

  CL.register({
    id: 'pharm', group: 'Cell physiology and methods', title: 'Pharmacology: dose-response, receptors and CNS drugs', level: 'core',
    summary: 'A two-state receptor model drives live dose-response curves for agonists, partial agonists, competitive and non-competitive antagonists, inverse agonists and allosteric modulators (Hill slope, receptor reserve), plus therapeutic index, blood-brain barrier penetration, and tolerance from receptor down-regulation.',
    refs: ['Kandel 6e ch.4', 'Bear 4e ch.4', 'Kenakin A Pharmacology Primer', 'Black & Leff 1983 (operational model)', 'Pardridge 2012 JCBFM (BBB)'],
    build(ctx) {
      D = ctx.draw; const { ui } = ctx;
      const S = { mode: 'none', b: 100, Kb: 10, rB: 8, nH: 1, g: 1, L: 0.05, conc: 100, panel: 'dr', ti: 10, logP: 2.2, mw: 300, pgp: false, half: 8, dose: 1, tau: 24, kint: 0.02, rec: 0.01, speed: 12, tol: true };
      let L = null, T = 0, ph = 0, recs = [], fl = new Flows(60), pk = { c: 0, R: 1, E: 0, t: 0 }, bbbDots = null;
      const opt = () => ({ nH: S.nH, Kb: S.Kb, rB: S.rB, g: S.g, L: S.L });
      const Kp = () => { const s1 = 1 / (1 + Math.exp(-(S.logP - 1) * 1.4)), s2 = 1 / (1 + Math.exp((S.mw - 450) / 50)); return 0.02 + 1.2 * s1 * s2 * (S.pgp ? 0.15 : 1); };
      const dPlot = ctx.plot({ title: 'Repeated dosing: plasma, effect, receptors', series: [{ key: 'c', label: 'brain conc / EC50', col: '#ffd24a', w: 2 }, { key: 'E', label: 'effect %', col: '#39e1ff', w: 2.2 }, { key: 'R', label: 'receptors %', col: '#ff6bd8', w: 2 }], yMin: 0, yMax: 140, yUnit: '% | ×EC50×10', xUnit: 'h', win: 240 });
      const ec = () => phEC50(phCurve(0, 'none', opt(), 140))[0];
      function pkReset() { pk = { c: 0, R: 1, E: 0, t: 0 }; dPlot.clear(); }
      function pkAdv(h) { let left = h; while (left > 1e-9) { const d = Math.min(0.05, left); left -= d; const dosing = (pk.t % S.tau) < d; if (dosing) pk.c += S.dose * ec() * 3; pk.c *= Math.exp(-Math.LN2 / S.half * d); const a = pk.c * Kp(), act = phAct(a, 0, 'none', opt()).act, occ = a / (a + PH.Ka * 0.5); pk.R += (S.rec * (1 - pk.R) - (S.tol ? S.kint * 4 * pk.R * occ : 0)) * d * 10; pk.R = clamp(pk.R, 0.05, 1); const g = S.g, top = S.L * PH.rA / (1 + S.L * PH.rA); pk.E = (g * act * pk.R / (1 + (g - 1) * act * pk.R)) / (g * top / (1 + (g - 1) * top)) * 100; pk.t += d; ph += d; if (ph > 0.5) { ph = 0; dPlot.push(pk.t, { c: Math.min(140, pk.c * Kp() / ec() * 10), E: pk.E, R: pk.R * 100 }); } } }
      /* controls */
      const selP = ui.select('Chart', [['dr', 'Dose-response (log concentration)'], ['ti', 'Therapeutic index and BBB'], ['tol', 'Repeated dosing and tolerance']], S.panel, v => S.panel = v);
      const selM = ui.select('Second ligand (B)', [['none', 'none (agonist alone)'], ['partial', 'partial agonist'], ['comp', 'competitive antagonist'], ['noncomp', 'non-competitive (insurmountable) antagonist'], ['inverse', 'inverse agonist'], ['pam', 'positive allosteric modulator (PAM)'], ['nam', 'negative allosteric modulator (NAM)']], S.mode, v => S.mode = v);
      const sB = ui.slider('Concentration of B', 0.1, 10000, 0.1, 100, v => S.b = v, 'nM');
      const sKb = ui.slider('K<sub>d</sub> of B', 1, 1000, 1, 10, v => S.Kb = v, 'nM'); sKb.el.setAttribute('aria-label', 'Kd of B');
      const sA = ui.slider('Agonist concentration (scene)', 0.001, 10000, 0.001, 100, v => S.conc = v, 'nM');
      const sN = ui.slider('Hill slope n<sub>H</sub>', 0.5, 3, 0.1, 1, v => S.nH = v); const sG = ui.slider('Receptor reserve (transducer gain)', 1, 30, 0.5, 1, v => S.g = v, '×');
      const sL = ui.slider('Constitutive activity L = [R*]/[R]', 0, 0.5, 0.01, 0.05, v => S.L = v);
      const sTI = ui.slider('TD50 / ED50 (toxicity margin)', 1.5, 100, 0.5, 10, v => S.ti = v, '×');
      const sLP = ui.slider('Lipophilicity logP', -2, 6, 0.1, 2.2, v => S.logP = v), sMW = ui.slider('Molecular weight', 100, 800, 10, 300, v => S.mw = v, 'Da');
      ui.toggle('P-glycoprotein substrate', false, v => S.pgp = v);
      const sHL = ui.slider('Half-life', 2, 48, 1, 8, v => S.half = v, 'h'), sDi = ui.slider('Dose size', 0.1, 3, 0.1, 1, v => S.dose = v, '× EC50×3'), sTau = ui.slider('Dosing interval', 4, 48, 2, 24, v => S.tau = v, 'h');
      ui.toggle('Receptor down-regulation (tolerance)', true, v => S.tol = v); const sSp = ui.slider('Time compression', 2, 60, 2, S.speed, v => S.speed = v, 'h/s');
      ui.button('Reset dosing', () => pkReset());
      const r = { ec: ui.readout('EC50 / Emax'), sh: ui.readout('Shift vs agonist alone'), ti: ui.readout('Therapeutic index'), kp: ui.readout('Brain / plasma (Kp)'), act: ui.readout('Receptors active') };
      ctx.text(`<p><b>Two-state receptor model.</b> A receptor equilibrates between inactive (R) and active (R*) states, L = [R*]/[R]. A ligand binds both states with affinities K and K*; its <b>efficacy</b> is the ratio K/K*:</p>
<p class="eq">active = L(1 + a/K*<sub>A</sub> + b/K*<sub>B</sub>) / [(1 + a/K<sub>A</sub> + b/K<sub>B</sub>) + L(1 + a/K*<sub>A</sub> + b/K*<sub>B</sub>)]<br>E = Em · g·act/(1+(g−1)act) &nbsp; (g = transducer gain: receptor reserve)</p>
<p><b>Full agonist</b>: K/K* ≫ 1 (here 1000). <b>Partial agonist</b>: ratio ≈ 8, lower maximum even at full occupancy. <b>Neutral (competitive) antagonist</b>: K = K*: no effect alone, shifts the agonist curve to the <b>right</b> with the maximum unchanged (surmountable; Schild slope 1, shift = 1 + [B]/K<sub>B</sub>). <b>Non-competitive / insurmountable</b>: removes functional receptors (or binds allosterically with no shared site): the maximum <b>falls</b>. <b>Inverse agonist</b> (K* &gt; K): stabilises R, reducing constitutive activity below baseline (benzodiazepine inverse agonists cause anxiety/seizures). <b>PAM/NAM</b>: bind an allosteric site and change agonist affinity/efficacy (benzodiazepines at GABA-A, positive modulators of AMPA, cinacalcet at CaSR). The Hill equation E = Em·cⁿ/(EC50ⁿ + cⁿ) describes the sigmoid; n ≈ 1 for simple binding, &gt; 1 with cooperativity (e.g. ≈ 2 for GABA-A, 4 for ChR2). With <b>receptor reserve</b> (spare receptors) EC50 &lt; K<sub>d</sub> and a partial agonist can look like a full agonist.</p>
<p><b>Therapeutic index</b> = TD50/ED50 (or LD50/ED50): widely separated curves are safe (benzodiazepines), overlapping ones are dangerous (lithium TI ≈ 2–3, digoxin, phenytoin, opioid + alcohol). <b>BBB penetration</b>: tight-junction endothelium with astrocyte end-feet, efflux pumps (P-gp/ABCB1, BCRP) and selective transporters (LAT1 carries L-DOPA, GLUT1, MCT1); passive entry favours MW &lt; 450 Da, logP ≈ 1–4, few H-bond donors, no charge. <b>Tolerance</b> arises from pharmacokinetic (enzyme induction), receptor desensitisation (β-arrestin, GRK phosphorylation), internalisation and down-regulation, and neuroadaptation; repeated agonist dosing lowers effective receptor number and shifts the dose-response curve down/right.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Partial agonists: <b>buprenorphine</b> (μ-opioid; ceiling on respiratory depression), <b>varenicline</b> (α4β2 nAChR), <b>aripiprazole</b> (D2). Competitive antagonists: <b>naloxone</b> (μ; surmountable, reversal needs enough drug), <b>atropine</b>, <b>flumazenil</b> (benzodiazepine site, with weak partial/inverse properties), <b>curare</b>. Non-competitive: <b>ketamine, memantine, MK-801</b> (NMDAR channel block), <b>picrotoxin</b>. Inverse agonists: β-carbolines at GABA-A, some antihistamines (H1), pimavanserin (5-HT2A). PAMs: benzodiazepines, barbiturates, zolpidem (GABA-A), perampanel (NAM at AMPAR). <b>Tolerance</b>: opioids, benzodiazepines, nicotine; <b>withdrawal</b> from upregulated opposing systems on drug removal; <b>supersensitivity</b> after chronic antagonist (denervation, antipsychotic D2 upregulation, tardive dyskinesia). Pharmacokinetics: first-order elimination, steady state after ≈ 4–5 half-lives, first-pass metabolism, CYP450 induction/inhibition (carbamazepine, grapefruit).</div>`);
      const steps = ctx.steps([
        { t: 'Binding and activation', d: 'Receptors (green GPCR-like proteins) flip between inactive and active conformations; ligand dots amber (agonist) bind and stabilise the active state. With the full agonist alone, response rises along a sigmoid in log concentration. EC50 ≈ K<sub>A</sub>/(1 + K<sub>A</sub>/K*<sub>A</sub>·L)... in practice ≈ 10 nM here because of high efficacy. Slide the agonist concentration to see receptors recruited.', enter() { S.panel = 'dr'; selP.set('dr', true); S.mode = 'none'; selM.set('none', true); S.nH = 1; sN.set(1, true); S.g = 1; sG.set(1, true); } },
        { t: 'Hill slope', d: 'The Hill coefficient steepens the curve: n = 1 spans about 81-fold concentration from 10 % to 90 % response, n = 2 spans 9-fold, n = 3 spans about 4.3-fold. Cooperative receptors (e.g. several agonist molecules per GABA-A or NMDA channel) act as sharp switches. Slope 2 shown.', enter() { S.nH = 2; sN.set(2, true); S.mode = 'none'; selM.set('none', true); } },
        { t: 'Partial agonist', d: 'Partial agonist B (efficacy ratio 8) at saturating concentration activates only a fraction of receptors, plotted with the full agonist. Alone it acts as an agonist with a lower ceiling; with a full agonist present it competes and acts as an antagonist, lowering the maximum to its own ceiling (buprenorphine, aripiprazole, varenicline). Here B is present at 1 µM alongside the agonist.', enter() { S.nH = 1; sN.set(1, true); S.mode = 'partial'; selM.set('partial', true); S.b = 1000; sB.set(1000, true); S.g = 1; sG.set(1, true); } },
        { t: 'Competitive antagonist', d: 'A neutral antagonist (K = K*) has no activity of its own; it competes for the same site, so the agonist curve shifts <b>rightwards, parallel, with unchanged maximum</b>. Dose ratio = 1 + [B]/K<sub>B</sub> (Schild). With 100 nM B and K<sub>B</sub> = 10 nM, the curve moves 11-fold. Overcome by more agonist (surmountable).', enter() { S.mode = 'comp'; selM.set('comp', true); S.b = 100; sB.set(100, true); S.Kb = 10; sKb.set(10, true); S.nH = 1; sN.set(1, true); } },
        { t: 'Non-competitive antagonist', d: 'Open-channel blockers (ketamine, memantine), irreversibly bound or allosteric antagonists remove functional receptors: the maximum falls and cannot be overcome by agonist (insurmountable). The curve may also shift right if reserve is lost.', enter() { S.mode = 'noncomp'; selM.set('noncomp', true); S.b = 30; sB.set(30, true); } },
        { t: 'Inverse agonist', d: 'In systems with constitutive activity (L raised to 0.3 here) an inverse agonist binds preferentially to the inactive state and <b>lowers activity below baseline</b>; a neutral antagonist would only block agonists. Relevant for receptors with high basal activity (GABA-A β-carboline inverse agonists, cannabinoid CB1, H1 antihistamines).', enter() { S.L = 0.3; sL.set(0.3, true); S.mode = 'inverse'; selM.set('inverse', true); S.b = 1000; sB.set(1000, true); } },
        { t: 'Allosteric modulators (PAM/NAM)', d: 'A PAM binds a distinct site, increases agonist affinity (here 10-fold) with little effect alone, giving a leftward shift of the curve: benzodiazepines at GABA-A (increase channel opening frequency), zolpidem. A NAM shifts the curve right with a ceiling. Their effect depends on endogenous agonist presence, giving spatial and temporal selectivity.', enter() { S.L = 0.05; sL.set(0.05, true); S.mode = 'pam'; selM.set('pam', true); S.b = 1000; sB.set(1000, true); S.Kb = 10; sKb.set(10, true); } },
        { t: 'Receptor reserve', d: 'With high transducer gain (spare receptors), only a few percent of receptors need to be occupied for a full response: EC50 moves to the left of K<sub>d</sub> and a partial agonist can reach full effect. Gain 10 is shown with the partial agonist, so the antagonist-like ceiling disappears. This is why irreversible blockade of receptors reduces the maximum only once the reserve is used up.', enter() { S.mode = 'partial'; selM.set('partial', true); S.b = 1000; sB.set(1000, true); S.g = 10; sG.set(10, true); } },
        { t: 'Therapeutic index', d: 'Effect and toxicity are separate dose-response curves; the index = TD50/ED50. A margin of 10 allows reliable dosing; at 2–3 (lithium, digoxin, theophylline) levels must be monitored. Dashed lines mark ED50 and TD50; the gap between them (on a log axis) is the safety margin.', enter() { S.panel = 'ti'; selP.set('ti', true); S.mode = 'none'; selM.set('none', true); S.g = 1; sG.set(1, true); } },
        { t: 'Crossing the blood-brain barrier', d: 'Tight junctions, low pinocytosis and efflux pumps keep most polar molecules out. A drug with logP ≈ 2 and MW 300 reaches Kp ≈ 1; a polar, large molecule (MW 600, logP −1) or a P-gp substrate (toggle) is largely excluded: CNS effect needs much higher plasma dose. L-DOPA uses LAT1; peripheral decarboxylase inhibitors (carbidopa, which does not cross) spare it. Loperamide (P-gp substrate) has no central opioid effects.', enter() { S.panel = 'ti'; selP.set('ti', true); S.pgp = true; S.logP = 0; sLP.set(0, true); S.mw = 500; sMW.set(500, true); } },
        { t: 'Tolerance', d: 'Repeated agonist doses (yellow) occupy receptors; internalisation and down-regulation reduce receptor number (pink) and effect (blue) falls with each dose even though drug level is unchanged: <b>tolerance</b>. Stopping the drug leaves a depleted system: withdrawal. Receptors recover with a time constant of days. Toggle down-regulation to compare.', enter() { S.panel = 'tol'; selP.set('tol', true); S.mode = 'none'; selM.set('none', true); S.pgp = false; S.logP = 2.2; sLP.set(2.2, true); S.mw = 300; sMW.set(300, true); S.tol = true; pkReset(); } }
      ]);
      pkReset();
      /* scene */
      function layout() { const q = lay(ctx, ['c'], ctx.W() < 520 ? 0.5 : 0.46); q.cr = { x: 6, y: q.sh + 6, w: q.W - 12, h: q.H - q.sh - 12 }; L = q; if (!recs.length) for (let i = 0; i < 5; i++) recs.push({ act: 0, tgt: 0, tt: 0 }); }
      layout();
      const AG = { col: '#ffd24a', sym: 'A' }, BL = { col: '#ff6b6b', sym: 'B' };
      function drawScene(g, dt, t) {
        const { W, sh } = L, mob = W < 520, leftW = mob ? W * 0.42 : W * 0.4;
        // BBB schematic (left)
        panel(g, 4, 4, leftW - 6, sh - 8); const bx = 4, bw = leftW - 6, wallY = sh * 0.5; L_(g, 'Blood-brain barrier', bx + 8, 14, { size: 10, align: 'left', col: '#a8d4e4', bold: true });
        g.fillStyle = 'rgba(180,40,50,.14)'; g.fillRect(bx + 2, 26, bw - 4, wallY - 26 - 10); L_(g, 'blood (plasma)', bx + 8, 38, { size: 9, align: 'left', col: '#ffb0b0' }); L_(g, 'brain', bx + 8, sh - 16, { size: 9, align: 'left', col: '#a8e0f0' });
        g.fillStyle = 'rgba(111,183,208,.35)'; for (let i = 0; i < 5; i++) { rr(g, bx + 8 + i * (bw - 16) / 5, wallY - 10, (bw - 16) / 5 - 4, 20, 6); g.fill(); } g.fillStyle = '#ff6b6b'; for (let i = 1; i < 5; i++) g.fillRect(bx + 8 + i * (bw - 16) / 5 - 4, wallY - 9, 4, 18);
        L_(g, 'tight junctions', bx + bw - 6, wallY + 17, { size: 8, align: 'right', col: '#ff9a9a' }); const pgx = bx + bw * 0.5; g.fillStyle = S.pgp ? '#e0c040' : 'rgba(224,192,64,.25)'; rr(g, pgx - 5, wallY - 12, 10, 24, 3); g.fill(); L_(g, 'P-gp', pgx, wallY - 18, { size: 8.5, col: '#f0d060' });
        const kp = Kp(), nPl = 10, nBr = clamp(Math.round(nPl * kp * 0.8), 0, 12);
        if (!bbbDots) bbbDots = { pl: pool(12, 'a', 5), br: pool(12, 'a', 5) };
        bbbDots.pl.forEach((p, i) => { if (!p.i0) { p.i0 = 1; p.x = rand(bx + 10, bx + bw - 10); p.y = rand(44, wallY - 18); } if (i < nPl) { brown(p, dt, [bx + 10, 44, bx + bw - 10, wallY - 18], 28); ion(g, p.x, p.y, AG, 5.5); } });
        bbbDots.br.forEach((p, i) => { if (!p.i0) { p.i0 = 1; p.x = rand(bx + 10, bx + bw - 10); p.y = rand(wallY + 20, sh - 26); } if (i < nBr) { brown(p, dt, [bx + 10, wallY + 20, bx + bw - 10, sh - 26], 28); ion(g, p.x, p.y, AG, 5.5); } });
        L_(g, 'Kp ' + kp.toFixed(2), bx + bw - 8, 14, { size: 10, align: 'right', col: kp > 0.4 ? '#7cffc9' : '#ff9a9a', mono: true, bold: true });
        // receptor patch (right)
        const rx0 = leftW + 4, rw = W - rx0 - 6, my = sh * 0.56; panel(g, rx0, 4, rw, sh - 8); L_(g, 'Receptor patch', rx0 + 8, 14, { size: 10, align: 'left', col: '#a8d4e4', bold: true });
        const n = mob ? 3 : 5, xs = []; for (let i = 0; i < n; i++) xs.push(rx0 + rw * (i + 0.5) / n);
        D.membrane(g, rx0 + 2, my - 14, rw - 4, 28, { t, gaps: xs.map(x => [x, 22]), shade: false });
        const rA = phAct(S.conc, S.mode === 'none' ? 0 : S.b, S.mode, opt()), tgt = rA.act * rA.Rf; ph += 0; recs.forEach((r_, i) => { if (!r_.tt || t > r_.tt) { r_.tt = t + 0.35 + Math.random() * 0.5; r_.tgt = Math.random() < tgt ? 1 : 0; if (i >= Math.round(n * rA.Rf + 0.001) && S.mode === 'noncomp') r_.tgt = 0; } r_.act += (r_.tgt - r_.act) * Math.min(1, dt * 6); });
        for (let i = 0; i < n; i++) D.channel(g, xs[i], my, 'gpcr', 'inactive', t, { th: 28, scale: mob ? 0.62 : 0.8, act: recs[i].act, diss: recs[i].act, bound: recs[i].act > 0.3, ligand: AG, alpha: (S.mode === 'noncomp' && i >= Math.round(n * rA.Rf + 0.001)) ? 0.3 : 1 });
        // ligand dots
        const nA = clamp(Math.round(Math.log10(1 + S.conc) * 3.2), 0, 14), nB = S.mode === 'none' ? 0 : clamp(Math.round(Math.log10(1 + S.b) * 2.2), 0, 10);
        if (!ligs) ligs = { a: pool(14, 'a', 5), b: pool(10, 'b', 5) };
        ligs.a.forEach((p, i) => { if (!p.i0) { p.i0 = 1; p.x = rand(rx0 + 10, rx0 + rw - 10); p.y = rand(30, my - 30); } if (i < nA) { brown(p, dt, [rx0 + 10, 28, rx0 + rw - 10, my - 34], 30); ion(g, p.x, p.y, AG, 5.5); } });
        ligs.b.forEach((p, i) => { if (!p.i0) { p.i0 = 1; p.x = rand(rx0 + 10, rx0 + rw - 10); p.y = rand(30, my - 30); } if (i < nB) { brown(p, dt, [rx0 + 10, 28, rx0 + rw - 10, my - 34], 30); ion(g, p.x, p.y, BL, 5.5); } });
        L_(g, 'A = agonist', rx0 + 8, sh - 24, { size: 9.5, align: 'left', col: '#ffd24a' }); L_(g, 'B = ' + ({ none: '—', partial: 'partial agonist', comp: 'competitive antagonist', noncomp: 'non-comp. antagonist', inverse: 'inverse agonist', pam: 'PAM', nam: 'NAM' })[S.mode], rx0 + 8, sh - 10, { size: 9.5, align: 'left', col: '#ff8a8a' });
        L_(g, Math.round(tgt * 100) + ' % active', rx0 + rw - 8, sh - 10, { size: 10.5, align: 'right', col: C.acc, mono: true, bold: true });
      }
      let ligs = null;
      function drawChart(g, r_) {
        if (S.panel === 'tol') { dPlot.draw(g, r_.x, r_.y, r_.w, r_.h); return; }
        const o = opt(), ref = phCurve(0, 'none', o, 140), cur = phCurve(S.mode === 'none' ? 0 : S.b, S.mode, o, 140), e0 = phEC50(ref), e1 = phEC50(cur);
        if (S.panel === 'dr') {
          const a = S.conc, dots = [{ x: a, y: phE(a, S.mode === 'none' ? 0 : S.b, S.mode, o), col: '#fff', r: 4.5 }];
          chart(g, r_.x, r_.y, r_.w, r_.h, { title: 'Dose-response (' + ({ none: 'agonist alone', partial: '+ partial agonist', comp: '+ competitive antagonist', noncomp: '+ non-competitive', inverse: '+ inverse agonist', pam: '+ PAM', nam: '+ NAM' })[S.mode] + ')', x0: 1e-3, x1: 1e4, xlog: true, y0: -20, y1: 110, xlabel: 'agonist concentration (nM, log scale)', ylabel: '% max response', curves: [{ pts: ref, col: '#6a96a6', dash: [5, 4], w: 1.6 }, { pts: cur, col: '#39e1ff', w: 2.6 }], vlines: [{ x: a, col: 'rgba(255,255,255,.35)' }, ...(isFinite(e1[0]) ? [{ x: e1[0], col: '#ffb04a' }] : [])], hlines: [{ y: 0, col: '#4a7a8a' }, { y: 100, col: '#4a7a8a' }], dots, legend: [{ t: '--- agonist alone', col: '#8ab' }, { t: '— current', col: '#39e1ff' }, { t: '| EC50', col: '#ffb04a' }] });
        } else {
          const ed50 = e0[0], td50 = ed50 * S.ti, tox = []; for (let i = 0; i <= 140; i++) { const a = Math.pow(10, -3 + 7 * i / 140); tox.push([a, 100 * Math.pow(a, 2) / (Math.pow(a, 2) + Math.pow(td50, 2))]); }
          const effB = phCurve(0, 'none', o, 140).map(p => [p[0] * Kp(), p[1]]);
          const lo = Math.max(1e-3, ed50 * 3 / Kp() * Kp()), plasmaToBrain = Kp();
          const eff = phCurve(0, 'none', o, 140).map(p => [p[0] / plasmaToBrain, p[1]]), toxP = tox.map(p => [p[0] / plasmaToBrain, p[1]]);
          chart(g, r_.x, r_.y, r_.w, r_.h, { title: 'Therapeutic index (plasma dose)', x0: 1e-3, x1: 1e5, xlog: true, y0: 0, y1: 105, xlabel: 'plasma concentration (nM, log scale)', ylabel: '% of population', curves: [{ pts: eff, col: '#7cffc9', w: 2.6 }, { pts: toxP, col: '#ff6b6b', w: 2.6 }], vlines: [{ x: ed50 / plasmaToBrain, col: '#7cffc9' }, { x: td50 / plasmaToBrain, col: '#ff6b6b' }], legend: [{ t: '— effect (ED50 ' + fmtc(ed50 / plasmaToBrain) + ' nM)', col: '#7cffc9' }, { t: '— toxicity (TD50 ' + fmtc(td50 / plasmaToBrain) + ' nM)', col: '#ff6b6b' }, { t: 'TI = ' + S.ti.toFixed(1), col: '#fff' }] });
        }
      }
      const fmtc = v => v >= 1000 ? (v / 1000).toFixed(1) + ' µM' : v >= 1 ? v.toFixed(1) : v.toFixed(2);
      return {
        frame(dt, t) {
          if (L.key !== ctx.W() + 'x' + ctx.H()) layout(); const g = ctx.g; if (S.panel === 'tol') pkAdv(dt * S.speed); else if (S.panel !== 'tol') { /* idle */ }
          drawScene(g, dt, t); drawChart(g, L.cr);
          const o = opt(), ref = phEC50(phCurve(0, 'none', o, 140)), cur = phEC50(phCurve(S.mode === 'none' ? 0 : S.b, S.mode, o, 140));
          r.ec.set(fmtc(cur[0]) + ' nM / ' + Math.round(cur[1]) + ' %'); r.sh.set(isFinite(cur[0]) ? '×' + (cur[0] / ref[0]).toFixed(1) + ' EC50, Emax ' + Math.round(cur[1]) + ' %' : 'no half-max'); r.ti.set((S.ti).toFixed(1) + (S.ti < 3 ? ' (narrow)' : S.ti > 20 ? ' (wide)' : ' (moderate)')); r.kp.set(Kp().toFixed(2)); const ra = phAct(S.conc, S.mode === 'none' ? 0 : S.b, S.mode, o); r.act.set(Math.round(ra.act * ra.Rf * 100) + ' %');
        },
        resize() { layout(); }
      };
    }
  });


  /* =====================================================================
     6. METHODS: patch clamp, voltage/current clamp, single channels, GCaMP, optogenetics, chemogenetics
     ===================================================================== */
  CL.register({
    id: 'methods', group: 'Cell physiology and methods', title: 'Methods: patch clamp, imaging, opto- and chemogenetics', level: 'core',
    summary: 'Patch-clamp configurations (cell-attached, whole-cell, inside-out, outside-out), a simulated whole-cell voltage-clamp experiment with leak subtraction and I-V curve, current clamp, stochastic single-channel recordings with ensemble averaging, GCaMP calcium imaging, ChR2/NpHR optogenetics and DREADD chemogenetics.',
    refs: ['Hamill et al. 1981 Pflügers Arch', 'Sakmann & Neher 1995 Single-Channel Recording', 'Chen et al. 2013 Nature (GCaMP6)', 'Boyden et al. 2005 Nat Neurosci', 'Roth 2016 Neuron (DREADDs)', 'Kandel 6e ch.2, 5'],
    build(ctx) {
      D = ctx.draw; const { ui, sim } = ctx, HH = sim.hh;
      const S = { view: 'patch', cfg: 'cell', ttx: false, tea: false, ls: true, vh: -70, dur: 12, vmin: -60, vmax: 60, vstep: 10, speed: 3, temp: 12, cclamp: false, N: 1, vS: -70, gam: 30, po: 0.4, rate: 4, ind: '6f', tool: 'chr2', hz: 10, pw: 5, inten: 1, cno: 0, sel: 0 };
      let L = null, paused = false, fl = new Flows(60), tCfg = 0, cfgPrev = 'cell', cfgT = 1;
      /* ================= patch configs ================= */
      const CFG = {
        cell: { name: 'Cell-attached', t: 'Gigaseal on an intact cell. Cytoplasm and native Vm are undisturbed, the cytoplasmic face is not accessible. Records single channels in the patch; ideal for resting spiking (loose patch) and unperturbed second messengers.', acc: 'pipette = extracellular face' },
        whole: { name: 'Whole-cell', t: 'Brief suction (or voltage zap) ruptures the patch. The pipette solution dialyses the cytoplasm; access resistance 5–20 MΩ; records the whole-cell current (voltage clamp) or Vm (current clamp). Washout of soluble factors (ATP, GTP) limits recordings; perforated patch (amphotericin, gramicidin) avoids it.', acc: 'pipette = cytoplasm (dialysed)' },
        inside: { name: 'Inside-out', t: 'Withdraw the pipette from a cell-attached patch: a membrane patch with its cytoplasmic face now in the bath. Apply Ca²⁺, cAMP, cGMP, ATP, G proteins, to the intracellular face (kinetics of Kca, CNG, KATP, HCN).', acc: 'bath = cytoplasmic side' },
        outside: { name: 'Outside-out', t: 'Pull away from the whole-cell configuration; the membrane reseals with the extracellular face outward. Fast agonist application (piezo theta tube, 100 µs) to study ligand-gated receptor kinetics: AMPA/NMDA/GABA-A deactivation and desensitisation.', acc: 'bath = extracellular side' }
      };
      /* ================= clamp experiment ================= */
      const Aarea = 1; // pA per µA/cm² (≈ 100 µm² cell)
      let sweeps = [], runIdx = -1, runT = 0, ivPts = [], ivNa = [], ivK = [], mode = 'vc';
      function clampSweep(Vc, vh, dur, T, ttx, tea) {
        const o = { ttx, tea }, y = HH.init(vh, T); for (let i = 0; i < 400; i++) { const r = HH.rates(vh, T), dt = 0.05; y[1] += (r.am * (1 - y[1]) - r.bm * y[1]) * dt; y[2] += (r.ah * (1 - y[2]) - r.bh * y[2]) * dt; y[3] += (r.an * (1 - y[3]) - r.bn * y[3]) * dt; }
        const pts = [], pre = 2, tot = pre + dur + 2, dt = 0.02; let pk = 0, ss = 0;
        for (let t = 0; t < tot; t += dt) { const V = (t >= pre && t < pre + dur) ? Vc : vh; y[0] = V; const r = HH.rates(V, T); y[1] += (r.am * (1 - y[1]) - r.bm * y[1]) * dt; y[2] += (r.ah * (1 - y[2]) - r.bh * y[2]) * dt; y[3] += (r.an * (1 - y[3]) - r.bn * y[3]) * dt; const c = HH.currents(y, o);
          const ion_ = (c.INa + c.IK) * Aarea; // pA, ionic (leak-subtracted)
          const lk = c.IL * Aarea * 0 + 0.012 * (V - vh) * 1000 / 1000 * 40; // linear leak g=0.5 nS ... (pA)
          const cap = (t >= pre && t < pre + dur) ? (Vc - vh) * 100 * Math.exp(-(t - pre) / 0.2) / 10 : (t >= pre + dur ? -(Vc - vh) * 100 * Math.exp(-(t - pre - dur) / 0.2) / 10 : 0);
          pts.push([t, ion_, ion_ + lk + cap]); if (t >= pre && t < pre + dur) { if (ion_ < pk) pk = ion_; } if (t >= pre + dur - 1 && t < pre + dur) ss = ion_; }
        // downsample
        const ds = pts.filter((p, i) => i % 3 === 0); return { Vc, pts: ds, pk: tea ? 0 : (ttx ? 0 : pk), ss };
      }
      function computeAll() { sweeps = []; ivNa = []; ivK = []; for (let V = S.vmin; V <= S.vmax + 0.1; V += S.vstep) { const sw = clampSweep(V, S.vh, S.dur, S.temp, S.ttx, S.tea); sweeps.push(sw); ivNa.push([V, sw.pk]); ivK.push([V, sw.ss]); } }
      function ccSweeps() { sweeps = []; for (let I = -10; I <= 50; I += 10) { const y = HH.init(-65, S.temp); for (let i = 0; i < 200; i++) HH.step(y, 0, 0.5, S.temp); const pts = []; for (let t = 0; t < 40; t += 0.05) { HH.step(y, (t >= 5 && t < 30) ? I : 0, 0.05, S.temp, { ttx: S.ttx, tea: S.tea }); if (Math.round(t / 0.05) % 3 === 0) pts.push([t, y[0], y[0]]); } sweeps.push({ Vc: I, pts }); } }
      function startRun() { if (S.cclamp) { ccSweeps(); mode = 'cc'; } else { computeAll(); mode = 'vc'; } runIdx = 0; runT = 0; ivPts = []; }
      /* ================= single channel ================= */
      let ch = [], sc = { t: 0, buf: [], hist: new Float32Array(80), dwO: new Float32Array(24), dwC: new Float32Array(24), curO: 0, curC: 0, last: 0, ens: null, n: 0 };
      const scPlot = ctx.plot({ title: 'Single-channel recording', series: [{ key: 'i', label: 'current', col: '#39e1ff', w: 1.8 }], yMin: -8, yMax: 2, yUnit: 'pA', xUnit: 'ms', win: 80 });
      function scInit() { ch = []; for (let i = 0; i < S.N; i++) ch.push({ o: 0, dw: 0 }); sc.hist.fill(0); sc.dwO.fill(0); sc.dwC.fill(0); sc.t = 0; scPlot.clear(); sc.last = 0; }
      function scAdv(ms) { let left = ms; const kc = 0.5, po = clamp(S.po, 0.01, 0.99), ko = kc * po / (1 - po), ui_ = S.gam * (S.vS - 0) / 1000; while (left > 1e-9) { const d = Math.min(0.05, left); left -= d; let n = 0; ch.forEach(c => { if (c.o) { if (Math.random() < kc * d) { c.o = 0; if (ch.length === 1) { sc.dwO[Math.min(23, Math.floor(c.dw / 0.5))]++; } c.dw = 0; } else c.dw += d; } else { if (Math.random() < ko * d) { c.o = 1; if (ch.length === 1) sc.dwC[Math.min(23, Math.floor(c.dw / 0.5 / (kc / ko > 1 ? 1 : 1)))]++; c.dw = 0; } else c.dw += d; } n += c.o; }); const I = n * ui_ + U.gauss() * 0.12; sc.t += d; sc.last = I; sc.cnt = n; const b = clamp(Math.floor((I - (-10)) / 12 * 80), 0, 79); sc.hist[b]++; sc.acc = (sc.acc || 0) + d; if (sc.acc > 0.2) { sc.acc = 0; scPlot.push(sc.t, { i: I }); } } }
      function ensemble() { // Nav-like C1-C2-O-I channel, step to 0 mV from -80 at t=2 ms
        const NS = 200, T = 10, dt = 0.05, nb = Math.floor(T / dt), avg = new Float32Array(nb), ex = []; const a = 2.4, b = 0.2, ki = 1.1, kr = 0.02, gi = 1.5; // ms^-1
        for (let s = 0; s < NS; s++) { let st = 0; const tr = new Float32Array(nb); for (let k = 0; k < nb; k++) { const t = k * dt; if (t >= 2) { const r = Math.random(); if (st === 0) { if (r < a * dt) st = 1; } else if (st === 1) { if (r < a * dt) st = 2; else if (r < (a + b) * dt) st = 0; } else if (st === 2) { if (r < ki * dt) st = 3; else if (r < (ki + b * 2) * dt) st = 1; } else if (st === 3) { if (r < kr * dt) st = 0; } } tr[k] = st === 2 ? -1 : 0; avg[k] += tr[k] / NS; } if (s < 3) ex.push(tr); }
        sc.ens = { avg, ex, nb, dt, NS };
      }
      /* ================= GCaMP ================= */
      const IND = { '6f': { Kd: 0.375, n: 2.3, ton: 0.05, toff: 0.2, fm: 5, name: 'GCaMP6f' }, '6s': { Kd: 0.29, n: 2.9, ton: 0.2, toff: 1.6, fm: 6, name: 'GCaMP6s' }, '8f': { Kd: 0.33, n: 2.6, ton: 0.03, toff: 0.12, fm: 7, name: 'jGCaMP8f' } };
      let cells = [], gt = 0, gacc = 0; for (let i = 0; i < 6; i++) cells.push({ ca: 0.05, s: 0, r: 0, spk: 0, rate: 0.5 });
      const gPlot = ctx.plot({ title: 'Cell 1: ΔF/F (fluorescence) vs spikes', series: [{ key: 'f', label: 'ΔF/F %', col: '#7cffc9', w: 2.2 }, { key: 'c', label: '[Ca²⁺]i ×100 nM', col: '#ffb04a', w: 1.4 }, { key: 'sp', label: 'spikes', col: '#ffffff', w: 1.2 }], yMin: 0, yMax: 600, yUnit: 'ΔF/F %', xUnit: 's', win: 20 });
      const gPlot2 = ctx.plot({ title: 'Cell 2 and 3 (different rates)', series: [{ key: 'f2', label: 'cell 2', col: '#39e1ff', w: 2 }, { key: 'f3', label: 'cell 3', col: '#ff9ad8', w: 2 }], yMin: 0, yMax: 600, yUnit: 'ΔF/F %', xUnit: 's', win: 20 });
      function gStep(d) { const I = IND[S.ind]; cells.forEach((c, i) => { const rate = S.rate * [1, 0.4, 2, 0.7, 1.4, 0.2][i]; c.spk = 0; const nsp = Math.random() < rate * d ? 1 : 0; if (nsp) { c.ca += 0.25 + Math.random() * 0.1; c.spk = 1; c.lastSp = gt; } c.ca += (0.05 - c.ca) / 0.4 * d; const si = Math.pow(Math.max(0, c.ca), I.n) / (Math.pow(Math.max(0, c.ca), I.n) + Math.pow(I.Kd, I.n)); c.s += (si - c.s) / (si > c.s ? I.ton : I.toff) * d; c.f = c.s * I.fm * 100; }); gt += d; gacc += d; if (gacc > 0.04) { gacc = 0; gPlot.push(gt, { f: cells[0].f, c: cells[0].ca * 100, sp: cells[0].spk ? 500 : 0 }); gPlot2.push(gt, { f2: cells[1].f, f3: cells[2].f }); } }
      /* ================= opto / chemo ================= */
      const oPlot = ctx.plot({ title: 'Membrane potential and light', series: [{ key: 'V', label: 'Vm', col: '#39e1ff', w: 1.6 }, { key: 'lt', label: 'light', col: '#8ab4ff', w: 1.4 }], yMin: -95, yMax: 40, yUnit: 'mV', xUnit: 'ms', win: 400 });
      const cPlot = ctx.plot({ title: 'Chemogenetic effect on firing', series: [{ key: 'r', label: 'rate Hz', col: '#39e1ff', w: 2.2 }, { key: 'c', label: 'CNO µM ×10', col: '#ffe066', w: 1.6 }, { key: 'g', label: 'receptor effect', col: '#ff9ad8' }], yMin: 0, yMax: 25, yUnit: 'Hz', xUnit: 'min', win: 120 });
      let on = { V: -70, g: 0, d: 1, p: 0, t: 0, ref: 0, spikes: 0, lastLight: 0, acc: 0, nsp: 0, win: [] }, chm = { t: 0, cno: 0, g: 0, cnoOn: false, dose: 0 }, oacc = 0, lightOn = false, trainT = 0;
      const lightF = t => { const per = 1000 / S.hz; return (t % per) < S.pw && t >= 20 && S.inten > 0; };
      function oStep(d) { // ms
        let I = 0; const lt = lightF(on.t) ? S.inten : 0;
        if (S.tool === 'chr2') { const tgt = lt * 1; on.g += (tgt - on.g) * (1 - Math.exp(-d / (tgt > on.g ? 1.2 : 10))); on.d += ((lt > 0.2 ? 0.45 : 1) - on.d) * (1 - Math.exp(-d / (lt > 0.2 ? 40 : 1500))); I = -on.g * on.d * 14 * (on.V - 0) / 60; }
        else if (S.tool === 'nphr') { const tgt = lt; on.g += (tgt - on.g) * (1 - Math.exp(-d / (tgt > on.g ? 12 : 40))); I = on.g * 14; }
        const noise = U.gauss() * 1.4, Ibg = 21.5; on.V += d * ((-(on.V + 70) + Ibg - (I > 0 ? I : 0) * 1.4 - (I < 0 ? -I : 0) * 0 + (I < 0 ? -I : 0) * 1.6 + noise) / 20);
        on.spk = false; if (on.ref > 0) { on.ref -= d; on.V = Math.min(on.V, -60); } else if (on.V > -50) { on.V = 30; on.ref = 2.5; on.spk = true; on.nsp++; on.win.push(on.t); }
        on.t += d; on.acc += d; if (on.acc > 1) { on.acc = 0; oPlot.push(on.t, { V: on.V > 5 ? 30 : on.V, lt: lt ? -92 + 6 : -92 }); } if (on.spk) oPlot.push(on.t, { V: 30, lt: lt ? -86 : -92 });
      }
      const dreadd = () => { const eff = chm.g; const isQ = S.tool === 'hm3d'; const Idc = 21.5 + (isQ ? 14 : -10) * eff; const Vinf = -70 + Idc - (isQ ? 0 : 0), tref = 2.5, tau = 20; const x = (Vinf + 50) / (Vinf + 65 || 1); if (Vinf <= -50) return 0; return 1000 / (tref + tau * Math.log((Vinf + 65) / (Vinf + 50))); };
      function cStep(dm) { // minutes
        chm.t += dm; const k = chm.cnoOn ? 1 : 0; chm.cno += ((chm.cnoOn ? S.cno : 0) - chm.cno) * (1 - Math.exp(-dm / 2)) * 0 + ((chm.cnoOn ? S.cno : 0) - chm.cno) * (1 - Math.exp(-dm / (chm.cnoOn ? 3 : 55)));
        const occ = chm.cno / (chm.cno + 0.2); chm.g += (occ - chm.g) * (1 - Math.exp(-dm / (occ > chm.g ? 4 : 20))); cacc = (cacc || 0) + dm; if (cacc > 0.5) { cacc = 0; cPlot.push(chm.t, { r: dreadd(), c: chm.cno * 10, g: chm.g * 20 }); }
      }
      let cacc = 0;
      /* ================= controls ================= */
      const selV = ui.select('Technique', [['patch', 'Patch-clamp configurations'], ['clamp', 'Voltage / current clamp experiment'], ['single', 'Single-channel recording'], ['gcamp', 'Calcium imaging (GCaMP)'], ['opto', 'Optogenetics'], ['chemo', 'Chemogenetics (DREADDs)']], S.view, v => { S.view = v; layout(); });
      const selC = ui.select('Patch configuration', [['cell', 'Cell-attached'], ['whole', 'Whole-cell'], ['inside', 'Inside-out'], ['outside', 'Outside-out']], S.cfg, v => { cfgPrev = S.cfg; S.cfg = v; cfgT = 0; });
      ui.heading('Clamp experiment');
      ui.button('Run protocol', () => { startRun(); S.view = 'clamp'; selV.set('clamp', true); });
      const tCc = ui.toggle('Current clamp (inject current instead)', false, v => { S.cclamp = v; startRun(); });
      const tLs = ui.toggle('Leak subtraction (P/N)', true, v => S.ls = v);
      const tTtx = ui.toggle('TTX (block Nav)', false, v => { S.ttx = v; startRun(); }), tTea = ui.toggle('TEA (block Kv)', false, v => { S.tea = v; startRun(); });
      const sVh = ui.slider('Holding potential', -100, -50, 5, -70, v => { S.vh = v; startRun(); }, 'mV'), sVs = ui.slider('Step increment', 5, 20, 5, 10, v => { S.vstep = v; startRun(); }, 'mV'), sT = ui.slider('Temperature', 6.3, 30, 0.5, 12, v => { S.temp = v; startRun(); }, '°C');
      ui.heading('Single channel');
      const sN = ui.slider('Channels in patch (N)', 1, 4, 1, 1, v => { S.N = v; scInit(); }), sPo = ui.slider('Open probability Po (agonist conc.)', 0.02, 0.95, 0.01, 0.4, v => S.po = v), sGm = ui.slider('Unitary conductance', 5, 100, 1, 30, v => S.gam = v, 'pS'), sV2 = ui.slider('Holding potential', -100, 40, 5, -70, v => S.vS = v, 'mV');
      ui.button('Ensemble average (200 Nav sweeps)', () => { ensemble(); S.view = 'single'; selV.set('single', true); });
      ui.heading('Imaging and light');
      const selI = ui.select('Indicator', [['6f', 'GCaMP6f (fast)'], ['6s', 'GCaMP6s (slow, sensitive)'], ['8f', 'jGCaMP8f']], S.ind, v => S.ind = v), sR = ui.slider('Mean firing rate', 0.2, 20, 0.2, 4, v => S.rate = v, 'Hz');
      const selT = ui.select('Tool', [['chr2', 'ChR2 (blue 470 nm, cation channel)'], ['nphr', 'NpHR / halorhodopsin (yellow 590 nm, Cl⁻ pump)'], ['hm3d', 'hM3Dq DREADD (Gq, CNO)'], ['hm4d', 'hM4Di DREADD (Gi, CNO)']], S.tool, v => { S.tool = v; if (v.startsWith('hm')) { S.view = 'chemo'; selV.set('chemo', true); } else if (S.view === 'chemo') { S.view = 'opto'; selV.set('opto', true); } });
      const sHz = ui.slider('Light pulse frequency', 1, 60, 1, 10, v => S.hz = v, 'Hz'), sPw = ui.slider('Pulse width', 1, 50, 1, 5, v => S.pw = v, 'ms'), sIn = ui.slider('Light intensity', 0, 1, 0.05, 1, v => S.inten = v, '× max'), sCno = ui.slider('CNO / clozapine dose', 0, 5, 0.1, 1, v => S.cno = v, 'µM');
      ui.button('Give CNO', () => { chm.cnoOn = true; }); ui.button('Washout', () => { chm.cnoOn = false; });
      const sSp = ui.slider('Time compression', 1, 30, 1, 5, v => S.speed = v, '×'); const tPause = ui.toggle('Pause', false, v => paused = v);
      const r = { a: ui.readout('Measured'), b: ui.readout('Detail') };
      ctx.text(`<p><b>Patch clamp</b> (Neher and Sakmann, Nobel 1991). A fire-polished glass pipette (tip ≈ 1 µm, 3–7 MΩ) forms a <b>gigaseal</b> (&gt; 1 GΩ) with the membrane; the high seal resistance reduces noise and lets pA currents through a few channels be resolved. Four configurations: <b>cell-attached</b> (intact cell), <b>whole-cell</b> (rupture: the entire cell's current), <b>inside-out</b> (cytoplasmic face to bath), <b>outside-out</b> (extracellular face to bath).</p>
<p><b>Voltage clamp</b> holds Vm with feedback so that the current needed equals the membrane current (Cole, Hodgkin and Huxley): the capacitive current is a brief transient (τ = R<sub>s</sub>C<sub>m</sub> ≈ 10 MΩ × 20 pF = 0.2 ms), ionic currents follow the gating kinetics. Linear leak and capacitive currents are removed by the <b>P/N protocol</b> (N scaled sub-threshold pulses, e.g. P/4, summed and subtracted). Plotting the peak inward (Nav) and steady outward (Kv) currents against the step potential gives the <b>I-V curve</b>: Na⁺ current peaks near −10 to 0 mV and reverses at E<sub>Na</sub> (+50 mV); K⁺ current is outward above E<sub>K</sub> (−77 mV). TTX removes the early inward current and TEA the late outward current (pharmacological separation). Conductance G = I/(V − E<sub>rev</sub>); activation curve G/G<sub>max</sub> is a Boltzmann with V½ ≈ −30 mV. <b>Current clamp</b> injects current and records Vm: action potentials, input resistance, f-I curves. Series resistance error V<sub>err</sub> = I·R<sub>s</sub> is a major limitation (compensate 70–80 %).</p>
<p><b>Single-channel recording</b>: openings are rectangular with amplitude i = γ(V − E<sub>rev</sub>) (γ ≈ 5–100 pS); open/closed dwell times are exponentially distributed (kinetic states); ensemble averaging of many sweeps reproduces the macroscopic current I(t) = N·Po(t)·i (Nav: fast opening, then inactivation). With N channels in the patch, levels are integer multiples of i (binomial). <b>Calcium imaging</b>: GCaMP (cpGFP–calmodulin–M13) fluoresces upon Ca²⁺ binding (Hill n ≈ 2.3–2.9, K<sub>d</sub> ≈ 0.3 µM); ΔF/F = (F − F<sub>0</sub>)/F<sub>0</sub>; GCaMP6f has t½ decay ≈ 140 ms (resolves bursts); 6s is more sensitive but slower (≈ 1.1 s) and blurs spike timing; a spike gives ≈ 20–25 % ΔF/F (6f), a single spike is detectable in many preparations; imaged by two-photon microscopy (920 nm). <b>Optogenetics</b>: ChR2 (Chlamydomonas channelrhodopsin, retinal-bound, ≈ 470 nm) opens a non-selective cation pore in ≈ 1 ms, depolarising and driving spikes with ms precision up to ≈ 40 Hz (desensitisation limits sustained current); NpHR (Natronomonas halorhodopsin, 590 nm) pumps Cl⁻ inward and hyperpolarises; Arch pumps H⁺ out. Cell types are targeted with Cre-lox, promoters and AAV serotypes; stimulus delivered by optic fibre. <b>Chemogenetics</b>: DREADDs (designer receptors exclusively activated by designer drugs) are mutated muscarinic receptors; hM3Dq (Gq) depolarises, hM4Di (Gi, GIRK activation, presynaptic silencing) inhibits, with CNO (or clozapine, which CNO is converted to; or deschloroclozapine) acting over minutes to hours: slower than opsins but non-invasive.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Patch clamp of patient-derived neurons and heterologous cells defines channelopathies (e.g. gain-of-function SCN9A erythromelalgia, KCNQ2 epilepsy, CFTR) and screens drugs (automated planar patch, e.g. hERG safety testing for QT prolongation). Pharmacological blockers separate currents: <b>TTX</b> (Nav), <b>TEA</b> and <b>4-AP</b> (Kv), <b>APV/AP5</b> (NMDAR), <b>CNQX/NBQX</b> (AMPAR), <b>picrotoxin/bicuculline</b> (GABA-A), <b>atropine</b> (muscarinic), <b>tubocurarine</b> (nAChR), <b>forskolin</b> (adenylyl cyclase activator), <b>nimodipine</b> (L-type Ca²⁺). Optogenetics is in clinical trials for retinitis pigmentosa (ChrimsonR); chemogenetics and closed-loop stimulation are being explored in epilepsy, Parkinson's disease and pain. Calcium indicators and voltage sensors (ASAP, Voltron) are used in disease models; fibre photometry measures population signals in behaving animals.</div>`);
      const goView = (v, extra) => { S.view = v; selV.set(v, true); layout(); if (extra) extra(); };
      const steps = ctx.steps([
        { t: 'Cell-attached patch', d: 'A pipette (blue outline) is pressed against the cell and suction forms a <b>gigaseal</b>: the glass-membrane seal of &gt; 1 GΩ isolates the patch electrically, so the picoampere current through its few channels can be measured. The cell is otherwise intact (cell-attached): cytoplasm and resting potential are undisturbed, but the intracellular face of the patch cannot be controlled.', enter() { goView('patch'); S.cfg = 'cell'; selC.set('cell', true); cfgPrev = 'cell'; cfgT = 1; } },
        { t: 'Whole-cell: rupture the patch', d: 'Further suction ruptures the membrane under the pipette. The pipette solution (140 mM K-gluconate etc.) is now continuous with the cytoplasm: access resistance R<sub>s</sub> (5–20 MΩ) and total cell capacitance (≈ 20 pF) set the clamp speed. Now the <b>whole-cell current</b> from all channels is recorded, in voltage clamp or current clamp. Cytoplasm is dialysed (washout) over minutes.', enter() { goView('patch'); selC.set('whole', false); } },
        { t: 'Inside-out: excise a patch', d: 'From the cell-attached state, withdraw the pipette: a small membrane patch tears free with its <b>cytoplasmic face now in the bath</b> (cell moves away). You can apply intracellular ligands (Ca²⁺, cAMP, cGMP, ATP, PIP₂) directly to the patch: Kca, CNG, HCN, KATP and G-protein-gated channels are studied this way.', enter() { goView('patch'); selC.set('cell', false); setTimeout(() => selC.set('inside', false), 50); } },
        { t: 'Outside-out: reseal outward', d: 'From whole-cell, pull the pipette away slowly: the membrane stretches into a thread that pinches off and reseals as a patch with its <b>extracellular face outward</b>. Rapid agonist (glutamate, GABA, ACh) application with a piezo-driven theta tube resolves receptor activation, deactivation and desensitisation in the 100 µs–ms range.', enter() { goView('patch'); selC.set('whole', false); setTimeout(() => selC.set('outside', false), 50); } },
        { t: 'Voltage-clamp experiment', d: 'Whole-cell voltage clamp: from a holding potential of −70 mV, 12 ms steps to −60 … +60 mV in 10 mV increments are applied (blue traces, colour = step potential). Each sweep gives a fast inward Na⁺ current (down) that inactivates and a slower, sustained outward K⁺ current (up). The brief transient at the start/end of the step is the capacitive charging current. Ionic current scaled to a 100 µm² cell. Running protocol.', enter() { goView('clamp'); S.cclamp = false; tCc.set(false, true); S.ttx = false; tTtx.set(false, true); S.tea = false; tTea.set(false, true); S.ls = false; tLs.set(false, true); startRun(); runIdx = 99; runT = 99; } },
        { t: 'Leak and capacitance subtraction (P/N)', d: 'Raw records contain capacitive transients (τ = R<sub>s</sub>C<sub>m</sub> ≈ 0.2 ms) and a linear leak current through non-voltage-gated channels and the seal. In the <b>P/N protocol</b> N small sub-threshold pulses (each 1/N of the test step, from a hyperpolarised level where voltage-gated channels stay closed) are summed and subtracted from the test trace, leaving only the voltage-gated ionic current. Toggle P/N off and on to compare the traces.', enter() { goView('clamp'); S.ls = true; tLs.set(true, true); S.cclamp = false; tCc.set(false, true); S.ttx = false; tTtx.set(false, true); S.tea = false; tTea.set(false, true); startRun(); runIdx = 99; runT = 99; } },
        { t: 'The I-V curve and pharmacology', d: 'Plot the <b>peak inward current</b> (Na⁺, orange) and the <b>steady outward current</b> (K⁺, violet) against step voltage: Nav threshold ≈ −45 mV, maximum inward ≈ −10 to 0 mV, then the current declines (reduced driving force) and reverses near E<sub>Na</sub> (+50 mV); K⁺ current rises roughly linearly above E<sub>K</sub> (−77 mV). Add <b>TTX</b> to remove the inward current (shown now) or <b>TEA</b> to remove the outward one: pharmacological separation of Na⁺ and K⁺ currents (Hodgkin and Huxley used ion substitution).', enter() { goView('clamp'); S.ttx = true; tTtx.set(true, true); S.tea = false; tTea.set(false, true); S.ls = true; tLs.set(true, true); S.cclamp = false; tCc.set(false, true); startRun(); runIdx = 99; runT = 99; } },
        { t: 'Current clamp', d: 'In current clamp the amplifier injects chosen current steps (here −10 to +50 µA/cm² for 25 ms) and records Vm: a hyperpolarising step gives the passive RC response (input resistance = ΔV/ΔI, membrane time constant), sub-threshold depolarisations are graded, and above threshold action potentials fire, with more spikes (higher frequency) for larger currents (f-I curve). Neuronal intrinsic properties (rheobase, adaptation, sag by Ih) are measured this way.', enter() { goView('clamp'); S.ttx = false; tTtx.set(false, true); S.tea = false; tTea.set(false, true); S.cclamp = true; tCc.set(true, true); startRun(); runIdx = 99; runT = 99; } },
        { t: 'Single-channel recording', d: 'A patch with one channel shows rectangular current pulses: the amplitude i = γ(V − E<sub>rev</sub>) (30 pS at −70 mV gives −2.1 pA), the open duration is exponentially distributed (mean 2 ms), and the frequency of openings rises with agonist concentration (Po). The all-points histogram (left lower) shows two peaks (closed, open). Increase N to 2–4: multiple levels appear and the histogram shows superposition (binomial). Noise: thermal and amplifier.', enter() { goView('single'); S.N = 1; sN.set(1, true); S.po = 0.4; sPo.set(0.4, true); scInit(); } },
        { t: 'Ensemble average = macroscopic current', d: 'A Nav-like channel (C → C → O → I) records stepping from −80 to 0 mV; each sweep is a stochastic single-channel record (grey, mostly one brief opening); the ensemble mean of 200 sweeps (cyan) reconstructs the macroscopic transient inward current I(t) = N·i·Po(t): fast activation, then inactivation. This was the demonstration (Sigworth and Sine 1987) that single-channel kinetics explain whole-cell currents.', enter() { goView('single'); ensemble(); } },
        { t: 'Calcium imaging with GCaMP', d: 'In a two-photon field of view, neurons expressing GCaMP brighten when spikes raise [Ca²⁺]i. Each spike gives a rapid Ca²⁺ step (+250 nM, decaying with τ ≈ 0.4 s); the indicator binds Ca²⁺ with Hill n ≈ 2.5, K<sub>d</sub> ≈ 0.3 µM, so ΔF/F is non-linear and low-pass filtered: GCaMP6f decays in ≈ 0.2 s, GCaMP6s in ≈ 1.6 s (blurs bursts). Click a cell? Compare cells with different mean rates (cell 3 fires fastest). Use the Indicator selector.', enter() { goView('gcamp'); S.ind = '6f'; selI.set('6f', true); gt = 0; gPlot.clear(); gPlot2.clear(); } },
        { t: 'Optogenetics: ChR2', d: 'ChR2 absorbs blue light (≈ 470 nm), retinal isomerises and the channel opens within ≈ 1 ms: a non-selective cation current (Na⁺ in, E<sub>rev</sub> ≈ 0 mV) depolarises the cell. A 5 ms pulse at 10 Hz evokes one spike per pulse; at higher frequencies (&gt; 40 Hz) the current desensitises (photocurrent drops to ≈ 45 %) and fidelity falls. Raise the pulse rate and width to explore.', enter() { goView('opto'); S.tool = 'chr2'; selT.set('chr2', true); S.hz = 10; sHz.set(10, true); S.pw = 5; sPw.set(5, true); S.inten = 1; sIn.set(1, true); on = { V: -70, g: 0, d: 1, p: 0, t: 0, ref: 0, spikes: 0, acc: 0, nsp: 0, win: [] }; oPlot.clear(); } },
        { t: 'Optogenetic silencing: NpHR', d: 'Halorhodopsin (NpHR) absorbs yellow light (≈ 590 nm) and pumps Cl⁻ <b>into</b> the cell (one Cl⁻ per photon): an outward current of tens of pA, hyperpolarising and silencing spikes while the light is on (here a 10 Hz pulse train of long pulses). Because it is a pump (not a channel), silencing needs continuous light and large photocurrents; Arch (H⁺ out) and anion channelrhodopsins (GtACR) are alternatives.', enter() { goView('opto'); S.tool = 'nphr'; selT.set('nphr', true); S.hz = 2; sHz.set(2, true); S.pw = 50; sPw.set(50, true); S.inten = 1; on = { V: -70, g: 0, d: 1, p: 0, t: 0, ref: 0, spikes: 0, acc: 0, nsp: 0, win: [] }; oPlot.clear(); } },
        { t: 'Chemogenetics: DREADDs', d: 'hM3Dq (Gq → PLC, closes KCNQ, opens TRPC) <b>excites</b> neurons; hM4Di (Gi → GIRK, silences presynaptic release) <b>inhibits</b>. The designer ligand CNO (converted in part to clozapine) acts over minutes (t ≈ 3–4 min onset) and lasts ≈ 1–2 h: slower than opsins but needs no implanted light source. Press Give CNO (hM3Dq: rate ↑; switch the Tool to hM4Di: rate ↓), then Washout.', enter() { S.tool = 'hm3d'; selT.set('hm3d', true); goView('chemo'); chm = { t: 0, cno: 0, g: 0, cnoOn: true, dose: 0 }; S.cno = 1; sCno.set(1, true); cPlot.clear(); } }
      ]);
      scInit(); startRun(); runIdx = 99; runT = 99;
      /* ================= layout/draw ================= */
      function layout() { const q = lay(ctx, ['c'], ctx.W() < 520 ? 0.5 : (S.view === 'clamp' ? 0.34 : 0.46)); q.cr = { x: 6, y: q.sh + 6, w: q.W - 12, h: q.H - q.sh - 12 }; L = q; }
      layout();
      function pipette(g, cx, tipY, topY, w, alpha) { g.save(); g.strokeStyle = 'rgba(160,220,255,' + (0.9 * alpha) + ')'; g.lineWidth = 2; g.fillStyle = 'rgba(80,140,200,' + 0.10 * alpha + ')'; g.beginPath(); g.moveTo(cx - w, topY); g.lineTo(cx - w * 0.28, tipY - 20); g.lineTo(cx - w * 0.2, tipY); g.lineTo(cx + w * 0.2, tipY); g.lineTo(cx + w * 0.28, tipY - 20); g.lineTo(cx + w, topY); g.fill(); g.stroke(); g.restore(); }
      function drawPatch(g, dt, t) {
        const { W, sh } = L, mob = W < 520, cx = W * (mob ? 0.5 : 0.34), tipY = sh * 0.52, topY = 14, pw = mob ? 38 : 50;
        const cfg = S.cfg, ex = cfg === 'inside' || cfg === 'outside', cellDy = ex ? sh * 0.34 : 0, whole = cfg === 'whole', tAnim = cfgT = Math.min(1, cfgT + dt * 0.8);
        const cdy = ex ? lerp(cfgPrev === 'inside' || cfgPrev === 'outside' ? sh * 0.34 : 0, cellDy, tAnim) : lerp(cfgPrev === 'inside' || cfgPrev === 'outside' ? sh * 0.34 : 0, 0, tAnim);
        // bath
        g.fillStyle = 'rgba(40,80,120,.12)'; g.fillRect(4, tipY - 24, W - 8, sh - tipY + 20); L_(g, 'bath (' + (cfg === 'inside' ? 'intracellular-like solution' : 'extracellular solution') + ')', W - 10, tipY - 14, { size: 9.5, align: 'right', col: '#7fb2c4' });
        // cell
        g.save(); g.globalAlpha = ex ? 1 - 0.55 * tAnim : 1; g.fillStyle = 'rgba(255,176,74,.10)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, tipY + sh * 0.22 + cdy, W * (mob ? 0.34 : 0.22), sh * 0.22, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
        g.save(); g.globalAlpha = ex ? 1 - 0.55 * tAnim : 1; L_(g, ex ? 'cell (patch removed)' : 'cell: cytoplasm', cx, tipY + sh * 0.22 + cdy, { size: 10, col: '#ffcf8a' }); g.restore();
        // gap in cell membrane at whole-cell
        if (whole) { g.fillStyle = '#04141c'; g.fillRect(cx - pw * 0.19, tipY - 3, pw * 0.38, 7); }
        pipette(g, cx, tipY, topY, pw, 1);
        // pipette solution label
        L_(g, cfg === 'whole' ? 'pipette solution = cytoplasm' : cfg === 'inside' ? 'pipette: extracellular solution' : cfg === 'outside' ? 'pipette: intracellular solution' : 'pipette: extracellular solution', cx, topY + 22, { size: 9.5, col: '#cfe8ff', bg: true });
        L_(g, 'Ag/AgCl electrode → amplifier', cx, topY + 8, { size: 9, col: '#8ab4ff' });
        // patch + channels at tip
        if (!whole) { const flip = cfg === 'outside'; D.membrane(g, cx - pw * 0.2, tipY - 4, pw * 0.4, 12, { t, shade: false }); const ssc = 0.62; D.channel(g, cx, tipY + 2, flip ? 'nmda' : 'kv', 'open', t, { th: 12 / ssc, scale: ssc * 0.9, alpha: 1 }); const dir = cfg === 'outside' ? 1 : 1; for (let i = 0; i < 2; i++) { const u = (t * 0.9 + i * 0.5) % 1; g.globalAlpha = Math.sin(u * Math.PI); ion(g, cx, tipY - 22 + u * 40 * (flip ? 1 : 1), flip ? 'na' : 'k', 4.5); g.globalAlpha = 1; } }
        else { for (let i = 0; i < 6; i++) { const u = (t * 0.5 + i / 6) % 1; g.globalAlpha = Math.sin(u * Math.PI); ion(g, cx - 14 + (i % 3) * 14, tipY - 24 + u * 70, i % 2 ? 'k' : 'na', 4.5); g.globalAlpha = 1; } L_(g, 'whole-cell: all channels + dialysis', cx, tipY + sh * 0.22 + cdy * 0, { size: 9.5, col: '#ffd24a', bg: true }); }
        // right panel text
        if (!mob) { const c = CFG[cfg], px = W * 0.62, pw2 = W - px - 8; panel(g, px, 8, pw2, sh - 16); L_(g, c.name, px + 10, 22, { size: 13, align: 'left', col: C.acc, bold: true }); wrapText(g, c.t, px + 10, 42, pw2 - 20, 15, 11, '#d8f6ff'); L_(g, c.acc, px + 10, sh - 20, { size: 10, align: 'left', col: C.atp, mono: true }); }
        else L_(g, CFG[cfg].name + ': ' + CFG[cfg].acc, 10, sh - 10, { size: 10, align: 'left', col: C.atp, bold: true, bg: true });
        const dots = ['cell-attached', 'whole-cell', 'inside-out', 'outside-out']; r.a.set(CFG[cfg].name); r.b.set(CFG[cfg].acc);
      }
      function wrapText(g, text, x, y, w, lh, size, col) { g.save(); g.font = size + 'px Inter,sans-serif'; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'top'; const words = text.split(' '); let line = ''; words.forEach(wd => { const tt = line + wd + ' '; if (g.measureText(tt).width > w && line) { g.fillText(line, x, y); line = wd + ' '; y += lh; } else line = tt; }); g.fillText(line, x, y); g.restore(); }
      function drawClampScene(g, dt, t) {
        const { W, sh } = L, mob = W < 520, cx = W * 0.2, ty = sh * 0.45; pipette(g, cx, ty, 10, 24, 1); g.fillStyle = 'rgba(255,176,74,.10)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, ty + sh * 0.28, mob ? 52 : 66, sh * 0.27, 0, 0, TAU); g.fill(); g.stroke(); L_(g, 'whole-cell', cx, ty + sh * 0.28, { size: 10, col: '#ffcf8a' });
        const sw = sweeps[Math.min(runIdx, sweeps.length - 1)]; const Vc = sw ? sw.Vc : 0; L_(g, mode === 'vc' ? 'Vcmd: ' + S.vh + ' → ' + fmt(Vc, 0) + ' mV' : 'Icmd = ' + (sw ? sw.Vc : 0) + ' µA/cm²', cx + 36, 18, { size: 11, align: 'left', col: C.acc, mono: true, bold: true });
        const cur = sw && sw.pts[Math.min(sw.pts.length - 1, Math.floor(runT / 0.06 * 0.35))];
        if (mode === 'vc' && sw) { const I = cur ? cur[1] : 0; const n = clamp(Math.abs(I) / 400, 0, 1); for (let i = 0; i < 6; i++) { const u = (t * 0.8 + i / 6) % 1; g.globalAlpha = n * Math.sin(u * Math.PI); ion(g, cx - 20 + (i % 3) * 20, ty + 10 + (I < 0 ? u : 1 - u) * 50, I < 0 ? 'na' : 'k', 5); g.globalAlpha = 1; } }
        const x0 = W * 0.4; if (!mob) { wrapText(g, mode === 'vc' ? 'Whole-cell voltage clamp. Holding ' + S.vh + ' mV; stepping from ' + S.vmin + ' to ' + S.vmax + ' mV. Series resistance Rs ≈ 10 MΩ, Cm ≈ 20 pF (τ ≈ 0.2 ms). Ionic currents scaled to a 100 µm² cell (1 pA per µA/cm²).' : 'Whole-cell current clamp: 25 ms current steps from rest (−65 mV). Rheobase ≈ 10–20 µA/cm² at this temperature; more current → higher spike frequency.', x0, 14, W - x0 - 10, 16, 11.5, '#c4e8f4'); L_(g, (S.ls && mode === 'vc' ? 'P/N leak-subtracted' : mode === 'vc' ? 'raw (capacitive + leak)' : '') + (S.ttx ? '  ·  TTX' : '') + (S.tea ? '  ·  TEA' : ''), x0, sh - 14, { size: 11, align: 'left', col: C.atp, bold: true }); }
        else L_(g, (S.ttx ? 'TTX ' : '') + (S.tea ? 'TEA ' : '') + (S.ls ? 'P/N' : 'raw'), W - 10, 12, { size: 10, align: 'right', col: C.atp });
        r.a.set(mode === 'vc' ? 'Vc ' + fmt(Vc, 0) + ' mV' : 'I ' + Vc + ' µA/cm²'); const pk = sweeps.reduce((a, s) => Math.min(a, s.pk || 0), 0); r.b.set(mode === 'vc' ? 'peak INa ' + Math.round(pk) + ' pA' : sweeps.length + ' sweeps');
      }
      function drawClampChart(g, rc) {
        const done = Math.min(runIdx, sweeps.length - 1), nsw = sweeps.length; if (!nsw) return;
        const vc = mode === 'vc', y0 = vc ? -3000 : -90, y1 = vc ? 1500 : 50; const hA = Math.round(rc.h * (vc ? 0.54 : 1));
        const col = i => { const f = i / Math.max(1, nsw - 1); return 'hsl(' + Math.round(200 - f * 160) + ',90%,62%)'; };
        const curves = []; for (let i = 0; i <= Math.min(done, nsw - 1); i++) { const sw = sweeps[i], idx = vc ? (S.ls ? 1 : 2) : 1, full = i < done || runIdx > 50; let pts = sw.pts.map(p => [p[0], p[idx]]); if (!full) { const k = Math.floor(pts.length * clamp(runT / 1.0, 0, 1)); pts = pts.slice(0, Math.max(2, k)); } curves.push({ pts, col: col(i), w: 1.5 }); }
        // y range tuning
        let mx = 1, mn = -1; sweeps.forEach(s => s.pts.forEach(p => { const v = vc ? (S.ls ? p[1] : p[2]) : p[1]; if (v > mx) mx = v; if (v < mn) mn = v; })); const pad = (mx - mn) * 0.08;
        chart(g, rc.x, rc.y, rc.w, hA - 4, { title: vc ? (S.ls ? 'Leak-subtracted ionic current (pA)' : 'Raw current with capacitive transients (pA)') : 'Membrane potential responses (mV)', x0: 0, x1: sweeps[0].pts[sweeps[0].pts.length - 1][0], y0: vc ? mn - pad : -90, y1: vc ? mx + pad : 50, xlabel: 'time (ms)', ylabel: vc ? 'I (pA)' : 'Vm (mV)', curves, legend: vc ? [{ t: 'colour = step ' + S.vmin + '→' + S.vmax + ' mV', col: '#c4e8f4' }] : [{ t: 'colour = current step', col: '#c4e8f4' }] });
        if (vc) { const ry = rc.y + hA + 2, rh = rc.h - hA - 2; const n = Math.min(runIdx + 1, nsw), aNa = ivNa.slice(0, n).map(p => [p[0], p[1]]), aK = ivK.slice(0, n).map(p => [p[0], p[1]]); chart(g, rc.x, ry, rc.w, rh, { title: 'I-V curve: peak INa (orange) and steady IK (violet)', x0: S.vmin - 5, x1: S.vmax + 5, y0: Math.min(-100, ...ivNa.map(p => p[1])) * 1.1, y1: Math.max(100, ...ivK.map(p => p[1])) * 1.1, xlabel: 'step potential (mV)', ylabel: 'I (pA)', curves: [{ pts: aNa.length > 1 ? aNa : [[0, 0], [0, 0]], col: '#ffb04a', w: 2 }, { pts: aK.length > 1 ? aK : [[0, 0], [0, 0]], col: '#b48cff', w: 2 }], dots: aNa.map(p => ({ x: p[0], y: p[1], col: '#ffb04a', r: 3 })).concat(aK.map(p => ({ x: p[0], y: p[1], col: '#b48cff', r: 3 }))), hlines: [{ y: 0, col: '#4a7a8a' }], vlines: [{ x: 50, col: '#ffb04a' }, { x: -77, col: '#b48cff' }], legend: [{ t: 'E_Na +50', col: '#ffb04a' }, { t: 'E_K −77', col: '#b48cff' }] }); }
      }
      function drawSingle(g, dt, t, rc) {
        const { W, sh } = L; // scene: patch with channels
        const cx = W * 0.25, tipY = sh * 0.42; pipette(g, cx, tipY, 10, 32, 1); D.membrane(g, cx - 14, tipY - 4, 28, 12, { t, shade: false }); const open = sc.cnt || 0; for (let i = 0; i < ch.length; i++) D.channel(g, cx - 8 + i * 8 - (ch.length - 1) * 4, tipY + 2, 'kv', ch[i].o ? 'open' : 'closed', t, { th: 20, scale: 0.4 }); if (open) for (let i = 0; i < 2; i++) { const u = (t * 2 + i * 0.5) % 1; g.globalAlpha = Math.sin(u * Math.PI); ion(g, cx, tipY - 18 + u * 36, 'na', 4); g.globalAlpha = 1; }
        L_(g, 'N = ' + ch.length + ' channel' + (ch.length > 1 ? 's' : '') + ', open: ' + open, cx, tipY + 40, { size: 10.5, col: C.acc, bold: true }); L_(g, 'i = γ·V = ' + fmt(S.gam * S.vS / 1000, 2) + ' pA', cx, tipY + 56, { size: 10, col: '#c4e8f4', mono: true });
        const hx = W * 0.5, hw = W - hx - 8, hy = 8, hh = sh - 16; const mxh = Math.max(1, ...sc.hist); const pts = []; for (let i = 0; i < 80; i++) pts.push([-10 + (i + 0.5) / 80 * 12, sc.hist[i] / mxh * 100]);
        chart(g, hx, hy, hw, hh, { title: sc.ens ? 'Ensemble average vs single sweeps' : 'All-points amplitude histogram', x0: sc.ens ? 0 : -10, x1: sc.ens ? 10 : 2, y0: sc.ens ? -1.1 : 0, y1: sc.ens ? 0.3 : 110, xlabel: sc.ens ? 'time (ms)' : 'current (pA)', ylabel: sc.ens ? 'I (units of i)' : 'count (%)', curves: sc.ens ? [...sc.ens.ex.map((tr, k) => ({ pts: Array.from(tr).map((v, i) => [i * sc.ens.dt, v - 0.0 + k * 0.0]).filter((_, i) => i % 2 === 0), col: 'rgba(160,180,200,.5)', w: 1 })), { pts: Array.from(sc.ens.avg).map((v, i) => [i * sc.ens.dt, v]).filter((_, i) => i % 2 === 0), col: '#39e1ff', w: 2.6 }] : [{ pts, col: '#ffb04a', w: 2 }], legend: sc.ens ? [{ t: '200 sweeps, Nav-like: step at 2 ms', col: '#8fd' }] : [{ t: 'peaks at 0, −i, −2i…', col: '#ffb04a' }] });
        r.a.set(ch.length + ' ch, Po ' + S.po.toFixed(2) + ', i ' + fmt(S.gam * S.vS / 1000, 2) + ' pA'); r.b.set(ch.length === 1 ? 'mean open ' + (1 / 0.5).toFixed(1) + ' ms, mean shut ' + (1 / (0.5 * S.po / (1 - S.po))).toFixed(1) + ' ms' : 'binomial levels');
      }
      function drawGcamp(g, dt, t) {
        const { W, sh } = L, mob = W < 520, fx = 8, fy = 22, fw = mob ? W - 16 : W * 0.55, fh = sh - 34; g.fillStyle = '#02080c'; g.fillRect(fx, fy, fw, fh); g.strokeStyle = 'rgba(57,225,255,.4)'; g.strokeRect(fx, fy, fw, fh); L_(g, 'Two-photon field of view (920 nm), ' + IND[S.ind].name, fx + 4, fy - 9, { size: 10, align: 'left', col: C.acc, bold: true });
        const pos = [[0.2, 0.3], [0.55, 0.22], [0.82, 0.38], [0.3, 0.68], [0.62, 0.74], [0.85, 0.75]]; cells.forEach((c, i) => { const px = fx + pos[i][0] * fw, py = fy + pos[i][1] * fh, br = clamp(0.1 + c.f / 400, 0.1, 1); const gr = g.createRadialGradient(px, py, 2, px, py, 24 + br * 14); gr.addColorStop(0, 'rgba(' + Math.round(80 + 120 * br) + ',255,' + Math.round(120 + 60 * br) + ',' + (0.35 + 0.65 * br) + ')'); gr.addColorStop(1, 'rgba(60,200,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(px, py, 38, 0, TAU); g.fill(); g.strokeStyle = i === 0 ? '#fff' : 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath(); g.arc(px, py, 12, 0, TAU); g.stroke(); L_(g, String(i + 1), px, py, { size: 9.5, col: '#031', bold: true }); if (c.spk) { g.strokeStyle = '#fff'; g.beginPath(); g.arc(px, py, 18, 0, TAU); g.stroke(); } });
        const sy = fy + ((t * 3) % 1) * fh; g.fillStyle = 'rgba(255,60,60,.3)'; g.fillRect(fx, sy, fw, 2); L_(g, 'scan line', fx + fw - 4, sy - 6, { size: 8.5, align: 'right', col: '#ff9a9a' });
        if (!mob) { const px = fx + fw + 10, pw = W - px - 8; panel(g, px, 8, pw, sh - 16); const I = IND[S.ind]; L_(g, I.name, px + 8, 22, { size: 12, align: 'left', col: C.acc, bold: true }); wrapText(g, 'K<sub>d</sub> ' + I.Kd + ' µM, Hill n ' + I.n + '. Decay τ ≈ ' + I.toff + ' s, rise τ ≈ ' + I.ton + ' s. Max ΔF/F ≈ ' + I.fm * 100 + ' %. Each spike adds ≈ 250 nM Ca²⁺ (τ 0.4 s). Fluorescence is a non-linear, low-pass filtered report of spiking, not a direct measure.', px + 8, 40, pw - 16, 15, 11, '#d8f6ff'.replace('<sub>', '').replace('</sub>', '')); }
        r.a.set('cell 1 ΔF/F ' + Math.round(cells[0].f) + ' %'); r.b.set('[Ca²⁺]i ' + Math.round(cells[0].ca * 1000) + ' nM');
      }
      function drawOpto(g, dt, t) {
        const { W, sh } = L, mob = W < 520, cx = W * 0.3, cy = sh * 0.62, lt = lightF(on.t); const chr = S.tool === 'chr2';
        // fibre and beam
        g.fillStyle = '#444c58'; g.fillRect(cx - 4, 6, 8, 18); L_(g, 'optic fibre', cx + 12, 14, { size: 9, align: 'left', col: '#8aa0b0' }); if (lt) { const bc = chr ? '70,130,255' : '255,200,40', gr = g.createLinearGradient(0, 24, 0, cy - 30); gr.addColorStop(0, 'rgba(' + bc + ',.55)'); gr.addColorStop(1, 'rgba(' + bc + ',.05)'); g.fillStyle = gr; g.beginPath(); g.moveTo(cx - 5, 24); g.lineTo(cx + 5, 24); g.lineTo(cx + 55, cy - 20); g.lineTo(cx - 55, cy - 20); g.fill(); L_(g, chr ? '470 nm' : '590 nm', cx + 40, 44, { size: 10, col: chr ? '#8ab4ff' : '#ffd24a', bold: true }); }
        g.fillStyle = 'rgba(111,183,208,.12)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, mob ? 60 : 78, sh * 0.2, 0, 0, TAU); g.fill(); g.stroke(); L_(g, 'neuron', cx, cy, { size: 10.5, col: '#a8e0f0' });
        if (chr) { D.channel(g, cx - 30, cy - sh * 0.2, 'nachr', lt ? 'open' : 'closed', t, { th: 12, scale: 0.5, open: on.g }); L_(g, 'ChR2', cx - 30, cy - sh * 0.2 - 22, { size: 10, col: '#8ab4ff', bold: true, bg: true }); if (on.g > 0.2) for (let i = 0; i < 3; i++) { const u = (t * 2.5 + i / 3) % 1; g.globalAlpha = Math.sin(u * Math.PI); ion(g, cx - 30, cy - sh * 0.2 - 16 + u * 36, 'na', 4.5); g.globalAlpha = 1; } }
        else { g.fillStyle = '#e0a040'; rr(g, cx - 38, cy - sh * 0.2 - 8, 16, 16, 4); g.fill(); L_(g, 'NpHR pump', cx - 30, cy - sh * 0.2 - 22, { size: 10, col: '#ffd24a', bold: true, bg: true }); if (on.g > 0.2) for (let i = 0; i < 3; i++) { const u = (t * 1.5 + i / 3) % 1; g.globalAlpha = Math.sin(u * Math.PI); ion(g, cx - 30, cy - sh * 0.2 - 16 + u * 36, 'cl', 4.5); g.globalAlpha = 1; } }
        L_(g, 'Vm ' + fmt(on.V > 5 ? 30 : on.V, 0) + ' mV', cx, cy + sh * 0.26, { size: 12, col: C.acc, mono: true, bold: true });
        if (!mob) { const px = W * 0.58, pw = W - px - 8; panel(g, px, 8, pw, sh - 16); L_(g, chr ? 'Channelrhodopsin-2' : 'Halorhodopsin (NpHR)', px + 8, 22, { size: 12, align: 'left', col: C.acc, bold: true }); wrapText(g, chr ? 'Blue light isomerises all-trans retinal (13-cis → open pore in ≈ 1 ms). Non-selective cation current, E_rev ≈ 0 mV, τ_off ≈ 10 ms; peak-to-steady-state photocurrent drops ≈ 55 % (desensitisation). Reliable spiking to ≈ 40 Hz; variants: ChETA (fast), ChRmine (red-shifted), SSFO (step function).' : 'Yellow light drives inward Cl⁻ pumping (≈ 1 Cl⁻ per photon), outward current ≈ 30–100 pA with strong light. Silences spiking during illumination; requires continuous light and can shift E_Cl. Alternatives: Arch/ArchT (H⁺ out), GtACR1/2 (anion channels), eNpHR3.0 (improved trafficking).', px + 8, 40, pw - 16, 15, 11, '#d8f6ff'); }
        const rate = on.win.filter(x => x > on.t - 1000).length; r.a.set(rate + ' spikes/s (last 1 s)'); r.b.set(S.tool === 'chr2' ? 'photocurrent ' + Math.round(on.g * on.d * 100) + ' % (desens ' + Math.round(on.d * 100) + ' %)' : 'pump current ' + Math.round(on.g * 100) + ' %');
      }
      function drawChemo(g, dt, t) {
        const { W, sh } = L, mob = W < 520, cx = W * 0.3, cy = sh * 0.6, q = S.tool === 'hm3d', occ = chm.g;
        g.fillStyle = 'rgba(111,183,208,.12)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, mob ? 62 : 80, sh * 0.2, 0, 0, TAU); g.fill(); g.stroke(); D.channel(g, cx, cy - sh * 0.2, 'gpcr', 'inactive', t, { th: 12, scale: 0.55, act: occ, diss: occ, bound: occ > 0.1, ligand: { col: '#ffe066', sym: 'C' } }); L_(g, q ? 'hM3Dq (Gq)' : 'hM4Di (Gi)', cx, cy - sh * 0.2 - 26, { size: 10, col: '#ffe066', bold: true, bg: true });
        const nC = clamp(Math.round(chm.cno * 6), 0, 12); if (!cd) cd = pool(12, 'c', 5); cd.forEach((p, i) => { if (!p.i0) { p.i0 = 1; p.x = rand(10, W - 10); p.y = rand(10, cy - sh * 0.3); } if (i < nC) { brown(p, dt, [10, 12, W * 0.55, cy - sh * 0.3], 30); ion(g, p.x, p.y, { col: '#ffe066', sym: 'C' }, 5.5); } });
        L_(g, q ? 'Gq → PLC → KCNQ closed, TRPC open → depolarised, firing ↑' : 'Gi → GIRK open, cAMP ↓ → hyperpolarised, firing ↓', cx, cy + sh * 0.26, { size: 10, col: q ? '#ffb04a' : '#8ad0ff', bold: true, bg: true });
        if (!mob) { const px = W * 0.58, pw = W - px - 8; panel(g, px, 8, pw, sh - 16); L_(g, 'DREADDs', px + 8, 22, { size: 12, align: 'left', col: C.acc, bold: true }); wrapText(g, 'Mutated human muscarinic receptors (M3 Y149C/A239G; M4) no longer respond to acetylcholine but are activated by clozapine-N-oxide (CNO, converted to clozapine) or deschloroclozapine. Onset 3–10 min, effect lasting 1–6 h (CNO half-life ≈ 1–2 h). Reversible, non-invasive, but slow and with off-target clozapine effects.', px + 8, 40, pw - 16, 15, 11, '#d8f6ff'); }
        r.a.set('rate ' + dreadd().toFixed(1) + ' Hz'); r.b.set('CNO ' + chm.cno.toFixed(2) + ' µM, receptor ' + Math.round(chm.g * 100) + ' %');
      }
      let cd = null;
      return {
        frame(dt, t) {
          if (L.key !== ctx.W() + 'x' + ctx.H()) layout(); const g = ctx.g, v = S.view;
          if (!paused) {
            if (v === 'clamp' && runIdx < 50) { runT += dt * 2.2; if (runT >= 1) { runT = 0; runIdx++; if (runIdx >= sweeps.length) runIdx = 99; } }
            if (v === 'single') scAdv(dt * 12 * S.speed); if (v === 'gcamp') gStep(dt * S.speed / 3); if (v === 'opto') { let ms = dt * 20 * S.speed, n = 0; while (ms > 1e-9 && n++ < 400) { const d = Math.min(0.1, ms); ms -= d; oStep(d); } } if (v === 'chemo') cStep(dt * S.speed * 0.8);
          }
          const rc = L.cr;
          if (v === 'patch') { drawPatch(g, dt, t); const aa = rc.h > 40; }
          else if (v === 'clamp') { drawClampScene(g, dt, t); drawClampChart(g, rc); }
          else if (v === 'single') { drawSingle(g, dt, t, rc); scPlot.draw(g, rc.x, rc.y, rc.w, rc.h); }
          else if (v === 'gcamp') { drawGcamp(g, dt, t); const h2 = (rc.h - 5) / 2; gPlot.draw(g, rc.x, rc.y, rc.w, h2); gPlot2.draw(g, rc.x, rc.y + h2 + 5, rc.w, h2); }
          else if (v === 'opto') { drawOpto(g, dt, t); oPlot.draw(g, rc.x, rc.y, rc.w, rc.h); }
          else { drawChemo(g, dt, t); cPlot.draw(g, rc.x, rc.y, rc.w, rc.h); }
          if (v === 'patch' && rc.h > 60) { const lines = ['Configuration → what is accessible:', '• cell-attached: extracellular face (in pipette), native cytoplasm', '• whole-cell: cytoplasm dialysed by pipette; whole-cell currents', '• inside-out: cytoplasmic face to bath (apply Ca²⁺, cAMP, ATP)', '• outside-out: extracellular face to bath (fast agonist application)']; panel(g, rc.x, rc.y, rc.w, rc.h); lines.forEach((l, i) => L_(g, l, rc.x + 10, rc.y + 14 + i * 17, { size: i ? 11 : 11.5, align: 'left', col: i ? '#c4e8f4' : C.acc, bold: !i })); }
        },
        resize() { layout(); }
      };
    }
  });

/*@@MORE@@*/
})();
