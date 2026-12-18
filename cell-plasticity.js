/* cell-plasticity.js : Cell lab modules  ltp (LTP & LTD), transport (axonal transport & cytoskeleton), develop (neurodevelopment), genes (activity-dependent gene expression & epigenetics) */
(function () {
  const TAU = Math.PI * 2;
  const Hh = (c, k, n) => { const a = Math.pow(Math.max(c, 0), n); return a / (a + Math.pow(k, n)); };
  /* ---------- local drawing helpers (factory so they can use the ctx) ---------- */
  function mkH(ctx) {
    const { g, draw, util } = ctx, clamp = util.clamp, lerp = util.lerp;
    const H = {};
    H.panel = (x, y, w, h) => { g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; draw.roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.lineWidth = 1; g.stroke(); g.restore(); };
    /* axes(rect, {xmin,xmax,ymin,ymax,xt:[ticks],yt:[ticks],xl,yl,title,xfmt,log}) -> {X,Y,px,py,pw,ph} */
    H.axes = (x, y, w, h, o) => {
      H.panel(x, y, w, h);
      const small = w < 260 || h < 110, L = small ? 36 : 46, R = 10, T = o.title ? 18 : 8, B = o.xl && h >= 100 ? 31 : 20, px = x + L, py = y + T, pw = w - L - R, ph = h - T - B;
      const X = v => px + (v - o.xmin) / (o.xmax - o.xmin) * pw, Y = v => py + ph - (v - o.ymin) / (o.ymax - o.ymin) * ph;
      g.save(); g.lineWidth = 1; g.strokeStyle = 'rgba(57,225,255,.10)'; g.beginPath();
      (o.yt || []).forEach(v => { const yy = Math.round(Y(v)) + .5; g.moveTo(px, yy); g.lineTo(px + pw, yy); }); (o.xt || []).forEach(v => { const xx = Math.round(X(v)) + .5; g.moveTo(xx, py); g.lineTo(xx, py + ph); }); g.stroke();
      g.strokeStyle = 'rgba(160,220,240,.5)'; g.beginPath(); g.moveTo(px + .5, py); g.lineTo(px + .5, py + ph + .5); g.lineTo(px + pw, py + ph + .5); g.stroke();
      g.fillStyle = '#8fc4d6'; g.font = '10px "Share Tech Mono",monospace'; g.textAlign = 'right'; g.textBaseline = 'middle';
      (o.yt || []).forEach(v => { const yy = Y(v); if (yy > py - 3 && yy < py + ph + 3) g.fillText((o.yfmt ? o.yfmt(v) : String(v)).replace('-', '\u2212'), px - 4, yy); });
      g.textAlign = 'center'; g.textBaseline = 'top';
      (o.xt || []).forEach((v, i) => { const xx = X(v); if (xx > px - 2 && xx < px + pw + 2) g.fillText(o.xfmt ? o.xfmt(v) : String(v), xx, py + ph + 4); });
      if (o.xl) { g.fillStyle = '#6fa0b4'; if (B > 20) { g.textAlign = 'center'; g.fillText(o.xl, px + pw / 2, py + ph + 17); } else { g.textAlign = 'right'; g.fillText(o.xl, px + pw, py + ph + 4); } }
      if (o.yl) { g.save(); g.translate(x + 9, py + ph / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8fc4d6'; g.fillText(o.yl, 0, 0); g.restore(); }
      if (o.title) { g.fillStyle = '#d8f6ff'; g.font = '600 11px Inter,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(o.title, x + 8, y + 9); }
      g.restore(); return { X, Y, px, py, pw, ph };
    };
    H.line = (pts, X, Y, col, lw, dash) => { g.save(); g.strokeStyle = col; g.lineWidth = lw || 1.8; g.lineJoin = 'round'; if (dash) g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => { const xx = X(p[0]), yy = Y(p[1]); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }); g.stroke(); g.restore(); };
    H.hline = (A, v, col, lab, right) => { const yy = A.Y(v); g.save(); g.strokeStyle = col; g.globalAlpha = .7; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(A.px, yy); g.lineTo(A.px + A.pw, yy); g.stroke(); g.restore(); if (lab) draw.label(g, lab, right ? A.px + A.pw - 3 : A.px + 4, yy - 6, { size: 9, align: right ? 'right' : 'left', col, mono: true }); };
    H.vline = (A, v, col, lab) => { const xx = A.X(v); g.save(); g.strokeStyle = col; g.globalAlpha = .7; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(xx, A.py); g.lineTo(xx, A.py + A.ph); g.stroke(); g.restore(); if (lab) draw.label(g, lab, xx + 3, A.py + 8, { size: 9, align: 'left', col, mono: true }); };
    H.dot = (x, y, r, col) => { g.save(); g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); g.restore(); };
    H.blob = (x, y, r, col, a) => { g.save(); g.globalAlpha = a == null ? 1 : a; g.fillStyle = col; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); g.restore(); };
    H.pills = (items, x, y, align) => { let yy = y; items.forEach(it => { draw.label(g, it[0], x, yy, { size: 10, align: align || 'left', col: it[1], bold: true, bg: true }); yy += 15; }); };
    H.legend = (items, x, y, W) => { /* items [[colour,text]] laid left to right wrapping inside W */ let xx = x, yy = y; g.save(); g.font = '10px Inter,sans-serif'; items.forEach(it => { const ww = g.measureText(it[1]).width + 18; if (xx + ww > x + W) { xx = x; yy += 14; } g.fillStyle = it[0]; g.beginPath(); g.arc(xx + 4, yy, 3.5, 0, TAU); g.fill(); g.fillStyle = '#b8d8e4'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(it[1], xx + 11, yy); xx += ww + 4; }); g.restore(); return yy; };
    H.wrap = (txt, x, y, w, lh, col, size) => { g.save(); g.font = (size || 11) + 'px Inter,sans-serif'; g.fillStyle = col || '#b8d8e4'; g.textAlign = 'left'; g.textBaseline = 'top'; const words = txt.split(' '); let line = '', yy = y; words.forEach(wd => { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w && line) { g.fillText(line, x, yy); yy += lh; line = wd; } else line = t; }); if (line) g.fillText(line, x, yy); g.restore(); return yy + lh; };
    H.pathPt = (pts, u) => { const n = pts.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };
    return H;
  }
  /* =========================================================== 1. LTP / LTD =========================================================== */
  const LM = (() => {
    const P = { Mg: 1, Ain: 0.2, tauCa: 40, tauN: 60, tauM: 12, G: 7, bapA: 70, bapTau: 14, kp: 1.1e-4, kd: 1.6e-5, wmax: 2.1, wmin: 0.35, thD: 0.23, thP: 0.7, k1: 1.2e-3, k2: 2.5e-3, kof: 2.2e-5, tauE: 5.4e6 };
    const B = (V, Mg) => 1 / (1 + Mg / 3.57 * Math.exp(-0.062 * V));
    const mk = () => ({ t: 0, Ca: 0.05, N: 0, A: 0, Vd: 0, bap: 0, K: 0, Pp: 0, w: 1, wl: 0, cAMP: 0, creb: 0, prp: 0, camax: 0, tpost: -1e9, nsp: 0, V: -70, Bv: 0.04, Hp: 0, Hd: 0 });
    /* o: {apv, kn93, fk, coop, hold, spk, mg, thP, thD, forsk, aniso, dhpg, fmr1} ; dt in ms (<=20 fast path, >20 slow quasi-static path) */
    function step(s, o, dt) {
      const th = o.thP || P.thP, td = o.thD || P.thD, kin = o.kn93 ? 0 : 1, ph = o.fk ? 0 : 1, W = s.w + s.wl;
      if (dt <= 20) {
        s.A *= Math.exp(-dt / 3); s.N *= Math.exp(-dt / P.tauN); s.bap *= Math.exp(-dt / P.bapTau);
        s.Vd += dt * (-s.Vd + P.G * (o.coop || 1) * s.A * W) / P.tauM;
        if (o.spk && s.Vd > 14 && s.t - s.tpost > 12) { s.bap = P.bapA; s.tpost = s.t; s.nsp++; }
        s.V = -70 + s.Vd + s.bap + (o.hold || 0); s.Bv = B(s.V, o.mg != null ? o.mg : P.Mg);
        const D = (130 - s.V) / 200;
        s.Ca += dt * (-(s.Ca - 0.05) / P.tauCa + P.Ain * s.N * s.Bv * D * (o.apv ? 0 : 1) + 0.012 * s.bap / P.bapA);
      } else { s.A = s.N = s.bap = s.Vd = 0; s.Ca = 0.05; s.V = -70 + (o.hold || 0); s.Bv = B(s.V, o.mg != null ? o.mg : P.Mg); }
      s.t += dt; if (s.Ca > s.camax) s.camax = s.Ca;
      s.Hp = Hh(s.Ca, th, 8); s.Hd = Hh(s.Ca, td, 3); s.Pp = s.Hd * (1 - 0.85 * s.Hp) * ph;
      s.K += dt * ((1 - s.K) * kin * s.Hp * (P.k1 + P.k2 * s.K) - s.K * P.kof * (1 + 6 * s.Pp)); s.K = Math.max(0, Math.min(1, s.K));
      s.w += dt * (P.kp * s.K * (P.wmax - s.w) - (o.fk ? 0 : P.kd * s.Hd * (1 - s.Hp) * (s.w - P.wmin)) * (1 - 0.9 * s.K) - (s.w - 1) / P.tauE);
      if (o.dhpg) s.w -= dt * (s.w - P.wmin) * 3e-6 * (o.aniso ? 0 : 1) * (o.fmr1 ? 2 : 1);
      s.cAMP += dt * ((Hh(s.Ca, 1.0, 3) * 2e-4 + (o.forsk ? 5e-6 : 0)) * (1 - s.cAMP) - s.cAMP / 1.5e6);
      s.creb += dt * (Hh(s.cAMP, 0.25, 3) - s.creb) / 6e5; s.prp += dt * (s.creb * (o.aniso ? 0 : 1) - s.prp) / 1.8e6;
      s.tag = Math.max(0, Math.min(1, (s.w - 1.1) / 0.5)); s.wl = Math.min(1, s.wl + dt * 0.8 * s.prp * s.tag / 1.2e6); if (!o.pkm) s.wl *= 1; if (s.w < 0.3) s.w = 0.3;
      return s;
    }
    /* run a pulse list headlessly (used for frequency-response and STDP curves); evs [[t,'pre'|'post']] sorted */
    function run(evs, o, T, dt) { const s = mk(); let k = 0; for (let t = 0; t < T; t += dt) { while (k < evs.length && evs[k][0] <= t) { if (evs[k][1] === 'pre') { s.A = Math.min(1, s.A + 1); s.N = Math.min(1, s.N + 0.7); } else s.bap = P.bapA; k++; } step(s, o, dt); } return s; }
    return { P, B, mk, step, run };
  })();

  CELL.register({
    id: 'ltp', group: 'Synaptic plasticity', title: 'LTP and LTD at the Schaffer synapse', level: 'core',
    summary: 'A Ca\u00b2\u207a-driven kinetic model of one CA1 spine: NMDAR coincidence detection, CaMKII vs calcineurin, AMPAR insertion/removal, BCM curve, STDP window, early/late phase and Aplysia sensitisation.',
    refs: ['Kandel 6e ch.65', 'Bear 4e ch.25', 'Bliss & L\u00f8mo 1973', 'Lisman, Yasuda & Raghavachari 2012', 'Dudek & Bear 1992', 'Bi & Poo 1998', 'Shouval et al. 2002'],
    build(ctx) {
      const { g, ui, draw, util } = ctx, H = mkH(ctx), fmt = util.fmt, clamp = util.clamp, lerp = util.lerp, rnd = util.rand, P = LM.P;
      const S = { speed: 0.3, coop: 8, hold: 0, mg: 1, thSlide: 1, freq: 20, npulse: 300, dt: 10, view: 'time', scene: 'ca1' };
      const D = { apv: false, kn93: false, fk: false, forsk: false, aniso: false, dhpg: false, spk: true, fmr1: false };
      let budget = 0, mx = 0, mxP = 0, lastRel = -1, lastPush = 0, stepsC = null, tNow = 0, apScript = null, apT = 0, s = LM.mk(), ev = [], evi = 0, paused = false, hold = null, pushT = 0, caMaxWin = 0, acc = 0, visT = 0, relQ = 0, protoName = '', protoEnd = 0, stdpMark = null, w0 = 1;
      const tl = []; let tlLast = -1;
      const oo = () => ({ apv: D.apv, kn93: D.kn93, fk: D.fk, coop: S.coop, hold: S.hold, spk: D.spk, mg: S.mg, thP: P.thP * S.thSlide, thD: P.thD * S.thSlide, forsk: D.forsk, aniso: D.aniso, dhpg: D.dhpg, fmr1: D.fmr1 });
      /* ---------- plots ---------- */
      const pCa = ctx.plot({ title: 'Spine [Ca\u00b2\u207a]', series: [{ key: 'ca', label: '[Ca]', col: '#7cffc9', w: 2 }], yMin: 0, yUnit: '\u00b5M', xUnit: 's', win: 3, lines: [{ y: P.thD, label: '\u03b8d (LTD)', col: '#ff6bd8' }, { y: P.thP, label: '\u03b8p (LTP)', col: '#ffe066' }] });
      const pK = ctx.plot({ title: 'Enzymes', series: [{ key: 'k', label: 'CaMKII-P', col: '#9aff6a', w: 2 }, { key: 'p', label: 'CaN/PP1', col: '#ff6bd8', w: 1.6 }], yMin: 0, yMax: 1, yUnit: 'activity', xUnit: 's', win: 3 });
      const resetPlots = win => { pCa.clear(); pK.clear(); pCa.set('win', win); pK.set('win', win); pushT = 0; caMaxWin = 0; pCa.push(s.t / 1000, { ca: s.Ca }); };
      const setThLines = () => { pCa.set('lines', [{ y: P.thD * S.thSlide, label: '\u03b8d (LTD)', col: '#ff6bd8' }, { y: P.thP * S.thSlide, label: '\u03b8p (LTP)', col: '#ffe066' }]); };
      /* ---------- scheduling ---------- */
      const sched = list => { const t0 = s.t + 40; list.forEach(e => ev.push([t0 + e[0], e[1]])); ev.sort((a, b) => a[0] - b[0]); };
      const tr = (n, f, t0, type) => { const a = []; for (let i = 0; i < n; i++) a.push([t0 + i * 1000 / f, type || 'pre']); return a; };
      function protocol(name, o) {
        o = o || {}; protoName = name; stdpMark = null; w0 = s.w + s.wl; let L = [], win = 3, dur = 0;
        if (name === 'single') { L = [[0, 'pre']]; win = 0.6; dur = 400; }
        else if (name === 'hfs') { L = tr(100, 100, 0); win = 3; dur = 1000; }
        else if (name === 'tbs') { for (let b = 0; b < 5; b++) L = L.concat(tr(4, 100, b * 200)); win = 2; dur = 1000; }
        else if (name === 'lfs') { L = tr(900, 1, 0); win = 920; dur = 900000; }
        else if (name === 'pair') { L = tr(60, 1, 0); win = 70; dur = 60000; }
        else if (name === 'stdp') { const d = S.dt; for (let i = 0; i < 60; i++) { L.push([i * 200, 'pre']); L.push([i * 200 + d, 'post']); } win = 14; dur = 12000; }
        else if (name === 'custom') { L = tr(S.npulse, S.freq, 0); dur = S.npulse / S.freq * 1000; win = dur / 1000 + 1; }
        L.sort((a, b) => a[0] - b[0]); sched(L); protoEnd = s.t + 40 + dur; resetPlots(Math.max(win, 0.6));
        if (o.speed != null) { S.speed = o.speed; sSpeed.set(o.speed, true); }
        paused = false; tPause.set(false, true);
      }
      /* ---------- slow skips ---------- */
      function skip(sec) { for (let i = 0; i < sec; i++) { LM.step(s, oo(), 1000); if (i % Math.max(1, Math.floor(sec / 240)) === 0) tlPush(); } tlPush(true); }
      function tlPush(force) {
        const t = s.t / 1000, lx = Math.log10(1 + t); if (!force && lx - tlLast < 0.012 && !(tl.length && Math.abs(tl[tl.length - 1].w - (s.w + s.wl)) > 0.02)) return;
        tlLast = lx; tl.push({ t, w: s.w + s.wl, c: s.cAMP, cr: s.creb, pr: s.prp, tg: s.tag || 0 }); if (tl.length > 900) tl.splice(1, 1);
      }
      function resetAll() { lastPush = -1e9; s = LM.mk(); ev = []; evi = 0; tl.length = 0; tlLast = -1; stdpMark = null; protoName = ''; hold = null; pCa.clear(); pK.clear(); pCa.push(0, { ca: 0.05 }); tlPush(true); paused = false; tPause.set(false, true); visual.reset(); }
      /* ---------- precomputed curves ---------- */
      const cur = { bcm: null, bcmKey: '', freq: null, freqKey: '', fi: 0, stdp: null, stdpKey: '', si: 0 };
      function bcmCurve() {
        const key = [S.thSlide, D.kn93, D.fk, S.mg].join(); if (cur.bcmKey === key) return cur.bcm; cur.bcmKey = key; const o = oo(), pts = [];
        for (let ca = 0.02; ca <= 2.001; ca += 0.02) {
          const q = LM.mk(); q.Ca = ca; for (let i = 0; i < 4000; i++) { q.Ca = ca; const Hp = Hh(ca, o.thP, 8), Hd = Hh(ca, o.thD, 3), Pp = Hd * (1 - 0.85 * Hp) * (o.fk ? 0 : 1); q.K += 100 * ((1 - q.K) * (o.kn93 ? 0 : 1) * Hp * (P.k1 + P.k2 * q.K) - q.K * P.kof * (1 + 6 * Pp)); q.K = clamp(q.K, 0, 1); }
          const Hp = Hh(ca, o.thP, 8), Hd = Hh(ca, o.thD, 3), r = P.kp * q.K * (P.wmax - 1) - (o.fk ? 0 : P.kd * Hd * (1 - Hp) * (1 - P.wmin)) * (1 - 0.9 * q.K); pts.push([ca, r * 60000]);
        } return cur.bcm = pts;
      }
      const FR = [0.5, 1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 100];
      function freqStep() { /* compute one frequency point per frame */
        const key = [S.coop, S.thSlide, D.kn93, D.fk, D.apv, S.mg, D.spk].join(); if (cur.freqKey !== key) { cur.freqKey = key; cur.freq = []; cur.fi = 0; }
        if (cur.fi >= FR.length) return; const f = FR[cur.fi], e = tr(900, f, 100), o = oo(); o.hold = 0; const q = LM.run(e, o, 900 / f * 1000 + 300, 2); cur.freq.push([f, (q.w - 1) * 100]); cur.fi++;
      }
      function stdpStep() {
        const key = [D.kn93, D.fk, D.apv, S.mg, S.thSlide].join(); if (cur.stdpKey !== key) { cur.stdpKey = key; cur.stdp = []; cur.si = 0; }
        const ds = []; for (let d = -100; d <= 100; d += 5) ds.push(d); if (cur.si >= ds.length) return;
        for (let k = 0; k < 7 && cur.si < ds.length; k++, cur.si++) { const d = ds[cur.si], e = []; for (let i = 0; i < 60; i++) { e.push([i * 200 + 100, 'pre']); e.push([i * 200 + 100 + d, 'post']); } e.sort((a, b) => a[0] - b[0]); const o = oo(); o.hold = 0; o.coop = 1; o.spk = false; const q = LM.run(e, o, 12300, 1); cur.stdp.push([d, (q.w - 1) * 100]); }
        if (cur.si >= ds.length) { const e = []; for (let i = 0; i < 60; i++) e.push([i * 200 + 100, 'pre']); const o = oo(); o.hold = 0; o.coop = 1; o.spk = false; cur.stdpBase = (LM.run(e, o, 12300, 1).w - 1) * 100; }
      }
      /* ---------- Aplysia sub-model ---------- */
      const Ap = { ser: 0, camp: 0, pka: 0, avail: 1, ap: 1, ca: 1, epsp: 6, trial: 0, ap_t: -9, rel: 0 };
      const pE = ctx.plot({ title: 'Sensory\u2192motor EPSP', series: [{ key: 'e', label: 'EPSP', col: '#ffe066', w: 2 }], yMin: 0, yMax: 20, yUnit: 'mV', xUnit: 'trial #', win: 14, decimals: 0 });
      function apTouch() { Ap.ap = 1 + 1.1 * Ap.pka; Ap.ca = Ap.avail * Math.pow(Ap.ap, 0.9); Ap.epsp = 6 * Math.pow(Ap.ca, 1.5); Ap.avail *= 0.8; Ap.trial++; Ap.rel = 1; pE.push(Ap.trial, { e: Ap.epsp }); visual.aplRelease(); }
      function apStep(dt) { const k = dt; Ap.ser *= Math.exp(-k / 6); Ap.camp += k * (Hh(Ap.ser, 0.15, 2) * 0.6 * (1 - Ap.camp) - 0.06 * Ap.camp); Ap.pka = Hh(Ap.camp, 0.3, 2); Ap.avail += (1 - Ap.avail) * (1 - Math.exp(-k / 30)); Ap.rel *= Math.exp(-k * 4); }
      /* ---------- controls ---------- */
      ui.heading('Stimulation protocol');
      ui.button('HFS 100 Hz \u00d7 1 s', () => protocol('hfs', { speed: 0.25 })); ui.button('Theta burst', () => protocol('tbs', { speed: 0.3 }));
      ui.button('LFS 1 Hz (15 min)', () => protocol('lfs', { speed: 60 })); ui.button('Pairing 1 Hz + depol.', () => { S.hold = 50; sHold.set(50, true); protocol('pair', { speed: 12 }); });
      ui.button('Single test pulse', () => protocol('single', { speed: 0.2 })); ui.button('Reset synapse', () => { resetAll(); stepsC && stepsC.go(0); });
      const sCoop = ui.slider('Co-active inputs (cooperativity)', 1, 30, 1, S.coop, v => S.coop = v, 'fibres');
      const sHold = ui.slider('Postsynaptic depolarisation (clamp)', 0, 60, 1, S.hold, v => S.hold = v, 'mV above rest');
      const sMg = ui.slider('[Mg\u00b2\u207a]o', 0, 2, 0.05, S.mg, v => S.mg = v, 'mM');
      const sSpeed = ui.slider('Time-lapse speed', 0.05, 120, 0.05, S.speed, v => S.speed = v, '\u00d7 real');
      const sTh = ui.slider('Sliding threshold \u03b8M (BCM)', 0.5, 1.6, 0.05, 1, v => { S.thSlide = v; setThLines(); }, '\u00d7');
      ui.heading('Pharmacology and mutants');
      const tApv = ui.toggle('D-AP5 (NMDAR block)', false, v => D.apv = v); const tKn = ui.toggle('KN-93 (CaMKII inhibitor)', false, v => D.kn93 = v), tFk = ui.toggle('FK506 (calcineurin inhibitor)', false, v => D.fk = v);
      const tAni = ui.toggle('Anisomycin (protein synthesis)', false, v => D.aniso = v), tFor = ui.toggle('Forskolin (adenylyl cyclase, cAMP)', false, v => D.forsk = v);
      const tDh = ui.toggle('DHPG (mGluR5 agonist)', false, v => D.dhpg = v); ui.toggle('Fmr1 KO (exaggerated mGluR-LTD)', false, v => D.fmr1 = v); ui.toggle('Postsynaptic spikes (bAP)', true, v => D.spk = v);
      ui.button('ZIP (PKM\u03b6 inhibitor)', () => { s.wl *= 0.4; });
      ui.heading('Time skip (late phase)');
      ui.button('+1 min', () => { skip(60); }); ui.button('+10 min', () => { skip(600); }); ui.button('+1 h', () => { skip(3600); }); ui.button('+8 h', () => { skip(28800); });
      ui.heading('STDP and custom trains');
      const sDt = ui.slider('Spike timing \u0394t (post \u2212 pre)', -100, 100, 1, S.dt, v => S.dt = v, 'ms');
      ui.button('Run STDP pairing (60 \u00d7 5 Hz)', () => { protocol('stdp', { speed: 3 }); });
      const sF = ui.slider('Train frequency', 0.5, 100, 0.5, S.freq, v => S.freq = v, 'Hz'), sN = ui.slider('Pulses', 10, 900, 10, S.npulse, v => S.npulse = v, '');
      ui.button('Run custom train', () => { protocol('custom', { speed: S.freq * S.npulse < 1500 ? 0.5 : 20 }); });
      const sView = ui.select('Lower panels', [['time', 'Time courses'], ['bcm', 'BCM curve + frequency'], ['stdp', 'STDP window'], ['late', 'Late-phase signalling']], S.view, v => S.view = v);
      const sScene = ui.select('Scene', [['ca1', 'CA1 spine (Schaffer synapse)'], ['apl', 'Aplysia sensory\u2013motor synapse']], S.scene, v => { S.scene = v; });
      ui.button('Aplysia: tail shock (5-HT)', () => { S.scene = 'apl'; sScene.set('apl', true); Ap.ser = 1; }); ui.button('Aplysia: siphon touch', () => { S.scene = 'apl'; sScene.set('apl', true); apTouch(); });
      const tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
      const rW = ui.readout('Synaptic weight'), rCa = ui.readout('Spine [Ca\u00b2\u207a]'), rV = ui.readout('Dendritic Vm / NMDAR unblock'), rK = ui.readout('CaMKII T286-P subunits'), rT = ui.readout('Protocol time'), rL = ui.readout('Late phase (cAMP / CREB-P / PRP)');
      /* ---------- scene geometry and visuals ---------- */
      let LY = null;
      function lay() {
        const W = ctx.W(), Hh_ = ctx.H(), sceneH = Math.round(Hh_ * (Hh_ >= 700 ? 0.52 : Hh_ >= 460 ? 0.54 : 0.6)), sc = clamp(Math.min(sceneH / 340, W / 470), 0.5, 1.5);
        LY = { W, H: Hh_, sceneH, sc, cx: W / 2, key: W + 'x' + Hh_, yPost: sceneH * 0.3 + 6, big: W >= 560 };
        LY.yPre = LY.yPost - 14 * sc; LY.shaft = sceneH - 30 * sc;
      }
      const V = { glu: [], ca: [], traffic: [], ves: [], nShown: 5, bapF: 0, tPrev: 0 };
      const vesInit = () => { V.ves = []; for (let i = 0; i < 6; i++) V.ves.push({ x: (i - 2.5) * 0.19, y: 0.5 + (i % 2) * 0.28, st: 0, u: 0, a: 1 }); };
      const visual = {
        reset() { V.glu.length = 0; V.ca.length = 0; V.traffic.length = 0; V.nShown = 5; V.bapF = 0; vesInit(); },
        release() { if (!LY) return; const v = V.ves.find(q => q.st === 0); if (v) { v.st = 1; v.u = 0; } },
        aplRelease() { const v = V.ves.find(q => q.st === 0); if (v) { v.st = 1; v.u = 0; } }
      };
      vesInit();
      const slotsX = [-52, -44, -36, -28, -20, -12, -4, 4, 12, 20, 28, 36, 44, 52], NM = new Set([2, 6, 11]);
      const aSlotOrder = [7, 5, 8, 4, 9, 3, 10, 1, 12, 0, 13].filter(i => !NM.has(i)); // fill centre-out (AMPAR slots only)
      function headGeom(Wt) { const sc = LY.sc, f = clamp(1 + 0.3 * (Wt - 1), 0.8, 1.45), a = 94 * sc * f, b = 60 * sc * f, cx = LY.cx; let yTop = LY.yPost; const maxB = (LY.shaft - 16 * sc - yTop) / 2; const bb = Math.min(b, maxB); return { a, b: bb, cx, hc: yTop + bb, top: yTop, f }; }
      const ey = (G, x) => { const u = clamp((x - G.cx) / G.a, -0.999, 0.999); return G.hc - G.b * Math.sqrt(1 - u * u); };
      const ePt = (G, phi) => [G.cx + G.a * Math.cos(phi), G.hc + G.b * Math.sin(phi)];
      function recAMPA(x, y, ang, open, sc, t) {
        g.save(); g.translate(x, y); g.rotate(ang); g.scale(sc, sc);
        g.fillStyle = open > 0.3 ? '#bfe0ff' : '#7fa8e8'; g.strokeStyle = '#d8ecff'; g.lineWidth = 0.8;
        g.beginPath(); g.ellipse(0, -11, 5.2, 4.6, 0, 0, TAU); g.fill(); g.stroke(); draw.roundRect(g, -3.4, -7, 6.8, 15, 1.5); g.fill(); g.stroke();
        g.fillStyle = '#4a6a98'; g.fillRect(-2, 7, 4, 4); if (open > 0.2) { g.fillStyle = 'rgba(255,176,74,' + (0.35 + 0.5 * open) + ')'; g.fillRect(-1, -9, 2, 18); } g.restore();
      }
      function recNMDA(x, y, ang, open, B, sc, t) {
        g.save(); g.translate(x, y); g.rotate(ang); g.scale(sc, sc);
        g.fillStyle = open > 0.05 ? '#ffc2a0' : '#d8855e'; g.strokeStyle = '#ffe0cc'; g.lineWidth = 0.8;
        g.beginPath(); g.ellipse(-3.4, -12, 3.6, 5, 0, 0, TAU); g.ellipse(3.4, -12, 3.6, 5, 0, 0, TAU); g.fill(); g.stroke(); draw.roundRect(g, -5.2, -7, 10.4, 15, 1.5); g.fill(); g.stroke();
        g.fillStyle = '#8a4a2a'; g.fillRect(-4, 7, 8, 5); g.fillStyle = 'rgba(124,255,201,' + (0.2 + 0.7 * clamp(open * 3, 0, 1)) + ')'; if (open > 0.02) g.fillRect(-1.2, -9, 2.4, 18);
        g.restore();
        const my = lerp(-2, -26, clamp(B * 1.6, 0, 1));
        draw.ion(g, x - my * Math.sin(ang) * sc, y + my * Math.cos(ang) * sc, 'mg', 3.8 * sc);
      }
      function sceneCA1(t, dt) {
        const { cx, sc, yPost, yPre, sceneH, W } = LY, Wt = s.w + s.wl, G = headGeom(Wt), o = oo();
        // --- dendritic shaft + neck
        g.save(); g.fillStyle = 'rgba(24,52,70,.9)'; g.strokeStyle = '#4a8aa8'; g.lineWidth = 1.5; draw.roundRect(g, -10, LY.shaft, W + 20, sceneH - LY.shaft + 14, 10); g.fill(); g.stroke();
        draw.label(g, 'Dendritic shaft (CA1 pyramidal neuron)', 10, sceneH - 9 * sc, { size: 10, align: 'left', col: '#7fb2c4' });
        const nw = 8.5 * sc; g.fillStyle = 'rgba(18,44,60,.95)'; g.beginPath(); g.moveTo(cx - nw, G.hc + G.b * 0.9); g.lineTo(cx - nw * 0.8, LY.shaft + 2); g.lineTo(cx + nw * 0.8, LY.shaft + 2); g.lineTo(cx + nw, G.hc + G.b * 0.9); g.fill(); g.strokeStyle = '#6fb7d0'; g.lineWidth = 2 * sc; g.beginPath(); g.moveTo(cx - nw, G.hc + G.b * 0.9); g.lineTo(cx - nw * 0.8, LY.shaft + 2); g.moveTo(cx + nw, G.hc + G.b * 0.9); g.lineTo(cx + nw * 0.8, LY.shaft + 2); g.stroke(); g.restore();
        // --- head
        g.save(); const gr = g.createRadialGradient(cx, G.hc, 4, cx, G.hc, G.a); gr.addColorStop(0, 'rgba(34,80,104,.95)'); gr.addColorStop(1, 'rgba(14,40,58,.97)'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, G.hc, G.a, G.b, 0, 0, TAU); g.fill(); g.strokeStyle = '#6fb7d0'; g.lineWidth = 3 * sc; g.stroke();
        // actin
        g.strokeStyle = 'rgba(255,176,74,' + (0.18 + 0.35 * clamp((Wt - 0.8) / 1.2, 0, 1)) + ')'; g.lineWidth = 1.2 * sc; g.beginPath(); for (let i = 0; i < 9; i++) { const ph = (i / 9) * Math.PI + 0.2; g.moveTo(cx + Math.cos(ph) * G.a * 0.25, G.hc + G.b * 0.1 + Math.sin(ph) * G.b * 0.2); g.lineTo(cx + Math.cos(ph) * G.a * 0.8, G.hc + G.b * 0.15 + Math.sin(ph) * G.b * 0.72); } g.stroke(); g.restore();
        // --- terminal
        g.save(); g.fillStyle = 'rgba(52,30,66,.92)'; g.strokeStyle = '#a78bd0'; g.lineWidth = 2.5 * sc; draw.roundRect(g, cx - 125 * sc, -10, 250 * sc, yPre + 10, 16 * sc); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,140,60,.55)'; for (let i = -2; i <= 2; i++) g.fillRect(cx + i * 22 * sc - 2 * sc, yPre - 9 * sc, 4 * sc, 9 * sc); // active zone dense projections
        g.restore();
        // presynaptic Cav + vesicles
        V.ves.forEach((v, i) => {
          const vx = cx + v.x * 250 * sc * 0.9, vy = lerp(yPre - 10 * sc - v.y * 28 * sc, yPre - 1, clamp(v.u, 0, 1));
          if (v.st === 1) { v.u += dt * 6; if (v.u >= 1) { v.st = 2; v.tm = 0; for (let k = 0; k < 3 && V.glu.length < 70; k++) V.glu.push({ x: vx + rnd(-8, 8) * sc, y: yPre + 2, vx: rnd(-30, 30), vy: rnd(15, 45), l: rnd(0.7, 1.1), a: 0 }); } }
          else if (v.st === 2) { v.tm += dt; v.a = clamp(1 - v.tm * 2.2, 0, 1); if (v.tm > 1.1) { v.st = 0; v.u = 0; v.a = 0; v.fade = 0; } }
          else if (v.st === 0) { v.a = Math.min(1, v.a + dt * 2); }
          if (v.a > 0.02) draw.vesicle(g, vx, vy, 7.5 * sc, 'rgba(255,224,102,' + (0.35 * v.a) + ')', { dots: 3, t });
        });
        // glutamate
        for (let i = V.glu.length - 1; i >= 0; i--) { const q = V.glu[i]; q.l -= dt; q.vx += rnd(-90, 90) * dt; q.vy += rnd(-90, 90) * dt; q.vx = clamp(q.vx, -60, 60); q.vy = clamp(q.vy, -40, 70); q.x += q.vx * dt; q.y += q.vy * dt; const y0 = yPre + 3 * sc, y1 = yPost - 3 * sc; if (q.y < y0) { q.y = y0; q.vy = Math.abs(q.vy); } if (q.y > y1) { q.y = y1; q.vy = -Math.abs(q.vy); } q.x = clamp(q.x, cx - 60 * sc, cx + 60 * sc); q.a = clamp(q.l * 3, 0, 1); if (q.l <= 0) { V.glu.splice(i, 1); continue; } g.globalAlpha = q.a; draw.ion(g, q.x, q.y, 'glu', 4.2 * sc); g.globalAlpha = 1; }
        // --- receptors (AMPAR count follows model weight via traffic)
        const target = clamp(Math.round(Wt * 5), 2, 11);
        if (V.traffic.length < 4) { if (V.nShown < target) { const slot = aSlotOrder.find((si, k) => k >= V.nShown); V.traffic.push({ k: 'in', u: 0, slot }); } else if (V.nShown > target) { const slot = aSlotOrder[V.nShown - 1]; V.nShown--; V.traffic.push({ k: 'out', u: 0, slot }); } }
        const aOpen = clamp(s.A * 1.2, 0, 1), nOpen = clamp(s.N * s.Bv * 2.2, 0, 1) * (D.apv ? 0 : 1);
        const present = new Set(aSlotOrder.slice(0, V.nShown));
        slotsX.forEach((dx, i) => {
          const x = cx + dx * sc * (G.a / (94 * sc)), y = ey(G, x), y2 = ey(G, x + 1), y1 = ey(G, x - 1), ang = Math.atan2(y2 - y1, 2);
          if (NM.has(i)) recNMDA(x, y, ang, nOpen, s.Bv, sc, t); else if (present.has(i)) recAMPA(x, y, ang, aOpen, sc, t);
        });
        // PSD scaffold
        g.save(); g.strokeStyle = 'rgba(214,120,70,.85)'; g.lineWidth = 5 * sc; g.beginPath(); for (let k = -56; k <= 56; k += 4) { const x = cx + k * sc * (G.a / (94 * sc)), y = ey(G, x) + 11 * sc; k === -56 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); g.restore();
        // traffic dots
        const exo = ePt(G, -0.62), pit = ePt(G, -Math.PI + 0.62), endo = [cx + 0.36 * G.a, G.hc + 0.52 * G.b];
        for (let i = V.traffic.length - 1; i >= 0; i--) {
          const q = V.traffic[i]; q.u += dt * 0.7; const sx = cx + slotsX[q.slot] * sc * (G.a / (94 * sc)), sp = [sx, ey(G, sx) + 14 * sc]; let pts;
          if (q.k === 'in') pts = [endo, [exo[0] - 4 * sc, exo[1] + 7 * sc], [exo[0] - 2 * sc, exo[1] + 12 * sc], [lerp(exo[0], sx, 0.5), ey(G, lerp(exo[0], sx, 0.5)) + 13 * sc], sp]; else pts = [sp, [lerp(pit[0], sx, 0.5), ey(G, lerp(pit[0], sx, 0.5)) + 13 * sc], [pit[0] + 3 * sc, pit[1] + 12 * sc], [pit[0] + 4 * sc, pit[1] + 22 * sc], [cx - 0.5 * G.a, G.hc + 0.15 * G.b]];
          const p = H.pathPt(pts, q.u); H.blob(p[0], p[1], 4 * sc, '#8fb8ff'); if (q.u >= 1) { if (q.k === 'in') V.nShown++; V.traffic.splice(i, 1); }
        }
        // endosome and clathrin pit
        draw.vesicle(g, endo[0], endo[1], 10 * sc, 'rgba(90,130,170,.55)', { dots: 4, t }); if (LY.big) draw.label(g, 'Rab11 recycling\nendosome', endo[0] + 14 * sc, endo[1] + 18 * sc, { size: 9, col: '#9ad0ff', align: 'left' });
        g.save(); g.strokeStyle = '#ffd24a'; g.lineWidth = 2 * sc; g.beginPath(); g.arc(pit[0], pit[1] + 8 * sc, 6 * sc, 0.1, Math.PI - 0.1); g.stroke(); g.restore(); if (LY.big) draw.label(g, 'clathrin / AP2\n(endocytic zone)', pit[0] - 8 * sc, pit[1] - 16 * sc, { size: 9, col: '#ffd24a', align: 'right' });
        // --- CaMKII holoenzyme
        const kx = cx - 0.46 * G.a, ky = G.hc + 0.12 * G.b, nAct = Math.round(s.K * 12), r1 = 11 * sc;
        for (let ring = 1; ring >= 0; ring--) for (let i = 0; i < 6; i++) { const ang = i / 6 * TAU + ring * 0.5, idx = ring * 6 + i, on = idx < nAct; H.blob(kx + Math.cos(ang) * r1 + ring * 4 * sc, ky + Math.sin(ang) * r1 * 0.8 + ring * 4 * sc, 4.6 * sc, on ? '#9aff6a' : '#5f7f92', ring ? 0.7 : 1); }
        H.blob(kx + 2 * sc, ky + 2 * sc, 3.5 * sc, '#35566a'); draw.label(g, 'CaMKII\u03b1 ' + nAct + '/12 P', kx, ky + 24 * sc, { size: 9.5, col: '#9aff6a', bold: true, bg: true });
        if (s.K > 0.1) { g.save(); g.strokeStyle = 'rgba(154,255,106,.7)'; g.setLineDash([3, 3]); g.lineWidth = 1.2; const n2 = slotsX[2] * sc * (G.a / (94 * sc)); g.beginPath(); g.moveTo(kx, ky - r1 - 5 * sc); g.lineTo(cx + n2, ey(G, cx + n2) + 14 * sc); g.stroke(); g.restore(); if (LY.big) draw.label(g, 'binds GluN2B', kx + 6 * sc, ky - r1 - 14 * sc, { size: 9, col: '#9aff6a', align: 'left' }); }
        // --- calcineurin / PP1
        const px_ = cx + 0.47 * G.a, py_ = G.hc + 0.1 * G.b; g.save(); g.globalAlpha = 0.3 + 0.7 * s.Pp; g.fillStyle = '#ff6bd8'; draw.roundRect(g, px_ - 12 * sc, py_ - 7 * sc, 24 * sc, 14 * sc, 5 * sc); g.fill(); g.strokeStyle = '#ffd0f0'; g.lineWidth = 1; g.stroke(); g.restore(); draw.label(g, 'CaN / PP1', px_, py_ + 17 * sc, { size: 9.5, col: '#ff9ae6', bold: true, bg: true });
        // --- Ca2+ ions
        const nCa = clamp(Math.round(10 * Math.log2(1 + (s.Ca - 0.05) * 5)), 0, 44);
        while (V.ca.length < nCa) { const sx = cx + slotsX[[2, 6, 11][V.ca.length % 3]] * sc * (G.a / (94 * sc)); V.ca.push({ x: sx, y: ey(G, sx) + 10 * sc, vx: rnd(-20, 20), vy: rnd(10, 40) }); }
        while (V.ca.length > nCa) V.ca.splice((Math.random() * V.ca.length) | 0, 1);
        V.ca.forEach(q => { q.vx += rnd(-120, 120) * dt; q.vy += rnd(-120, 120) * dt; q.vx = clamp(q.vx, -45, 45); q.vy = clamp(q.vy, -45, 45); q.x += q.vx * dt; q.y += q.vy * dt; const ux = (q.x - cx) / (G.a - 8 * sc), uy = (q.y - G.hc) / (G.b - 8 * sc); if (ux * ux + uy * uy > 1) { q.x -= q.vx * dt * 2; q.y -= q.vy * dt * 2; q.vx *= -1; q.vy *= -1; } draw.ion(g, q.x, q.y, 'ca', 4.6 * sc); });
        // --- labels, legend and readouts
        if (LY.big) { draw.label(g, 'CA3 axon terminal (presynaptic)', 8, 14, { size: 10.5, col: '#c9b4ee', align: 'left', bold: true }); draw.label(g, 'synaptic cleft', cx + 130 * sc, (yPre + yPost) / 2, { size: 9, col: '#8fb8c8', align: 'left' }); draw.label(g, 'CA1 spine head', cx + G.a + 8, G.hc, { size: 10.5, col: '#7fd0f0', align: 'left', bold: true }); draw.label(g, 'PSD (PSD-95, SynGAP, Homer)', cx + G.a + 8, G.hc + 15, { size: 9, col: '#d68a5a', align: 'left' }); draw.label(g, 'actin (F-actin / cofilin)', cx + G.a + 8, G.hc + 29, { size: 9, col: '#ffb04a', align: 'left' }); }
        const lg = [['#8fb8ff', 'AMPAR'], ['#e8956a', 'NMDAR'], ['#e0e0e0', 'Mg\u00b2\u207a'], ['#7cffc9', 'Ca\u00b2\u207a'], ['#ffe066', 'glutamate'], ['#9aff6a', 'CaMKII-P'], ['#ff6bd8', 'calcineurin']];
        H.legend(lg, 8, sceneH - 54 * sc - (LY.big ? 0 : 6), W - 16);
        const wp = (s.w + s.wl) * 100; draw.label(g, 'Synaptic strength ' + fmt(wp, 0) + ' %', W - 10, 14, { size: W < 520 ? 14 : 17, align: 'right', col: wp > 105 ? '#7cffc9' : wp < 95 ? '#ff6bd8' : '#39e1ff', mono: true, bold: true });
        draw.label(g, 'Vm(dend) ' + fmt(s.V, 0) + ' mV   [Ca] ' + fmt(s.Ca, 2) + ' \u00b5M' + (paused ? '   paused' : ''), W - 10, 34, { size: 10.5, align: 'right', col: '#9ad8ee', mono: true });
        const pl = []; if (D.apv) pl.push(['D-AP5 on', '#ff8a8a']); if (D.kn93) pl.push(['KN-93 on', '#ff8a8a']); if (D.fk) pl.push(['FK506 on', '#ff8a8a']); if (D.aniso) pl.push(['anisomycin on', '#ff8a8a']); if (D.forsk) pl.push(['forskolin on', '#ffd24a']); if (D.dhpg) pl.push(['DHPG on', '#ffd24a']); if (S.mg < 0.2) pl.push(['low Mg\u00b2\u207a', '#ffd24a']); if (S.hold > 0) pl.push(['clamp +' + S.hold + ' mV', '#ffd24a']);
        H.pills(pl, W - 10, 54, 'right');
        if (s.bap > 8) { g.save(); g.globalAlpha = clamp(s.bap / P.bapA, 0, 1) * 0.5; g.fillStyle = '#ffd24a'; g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, G.hc, G.a + 6, G.b + 6, 0, 0, TAU); g.stroke(); g.restore(); draw.label(g, 'back-propagating AP', cx, G.hc - G.b - 8 * sc, { size: 9.5, col: '#ffd24a', bold: true, bg: true }); }
        if (D.dhpg) { const gp = ePt(G, -2.55), rb = ePt(G, -2.1); H.blob(gp[0], gp[1], 5 * sc, '#c690ff'); draw.label(g, 'mGluR5', gp[0] - 10, gp[1] - 12 * sc, { size: 9, col: '#c690ff', align: 'right', bg: true }); for (let i = 0; i < 4; i++) H.blob(cx - 0.2 * G.a + i * 6 * sc, G.hc + 0.5 * G.b + Math.sin(t * 3 + i) * 2, 2.5 * sc, '#ffb04a'); draw.label(g, 'FMRP-mRNA \u2192 Arc (local translation)', cx, G.hc + 0.75 * G.b, { size: 9, col: '#ffb04a', bg: true }); }
      }
      /* ---------- Aplysia scene ---------- */
      const aPart = { ser: [], camp: [], ca: [] };
      function sceneApl(t, dt) {
        const { W, sceneH, sc } = LY, cx = W / 2, ym = sceneH * 0.4, big = W >= 560;
        apStep(dt);
        if (apScript) { apT += dt; while (apScript.length && apScript[0][0] <= apT) { apScript.shift()[1](); } }
        // terminal and motor neuron
        g.save(); g.fillStyle = 'rgba(52,30,66,.9)'; g.strokeStyle = '#a78bd0'; g.lineWidth = 2; draw.roundRect(g, 8, -10, W - 16, ym + 10, 14); g.fill(); g.stroke();
        const my = ym + 80 * sc; g.fillStyle = 'rgba(20,48,66,.95)'; g.strokeStyle = '#4a8aa8'; draw.roundRect(g, 8, my, W - 16, sceneH - my + 10, 10); g.fill(); g.stroke(); g.restore();
        draw.label(g, 'Sensory neuron terminal (siphon mechanoreceptor)', 14, 14, { size: 10.5, align: 'left', col: '#c9b4ee', bold: true });
        draw.label(g, 'Gill motor neuron (L7), AMPAR-like glutamate receptors', 14, my + 14, { size: 10.5, align: 'left', col: '#7fd0f0', bold: true });
        // membrane with flipped channels (cytoplasm up, cleft down)
        const xs = [W * 0.2, W * 0.5, W * 0.8];
        g.save(); g.translate(0, 2 * ym); g.scale(1, -1); draw.membrane(g, 0, ym - 17, W, 34, { t, gaps: xs.map(x => [x, 24]) });
        draw.channel(g, xs[0], ym, 'gpcr', 'inactive', t, { th: 34, scale: 0.9, act: clamp(Ap.ser * 1.5, 0, 1), diss: clamp(Ap.camp * 1.3, 0, 1), bound: Ap.ser > 0.12 });
        draw.channel(g, xs[1], ym, 'kv', 'open', t, { th: 34, scale: 0.9, gate: 1 - 0.9 * Ap.pka, s4: 0.2 });
        draw.channel(g, xs[2], ym, 'cav', 'closed', t, { th: 34, scale: 0.9, gate: clamp(Ap.rel * 1.4, 0, 1), s4: clamp(Ap.rel * 1.4, 0, 1) }); g.restore();
        draw.label(g, '5-HT receptor\n(Gs-coupled)', xs[0], ym + 52, { size: 10, col: '#ff9ad0', bold: true, bg: true }); draw.label(g, 'S-type K\u207a channel\n(closes when phosphorylated)', xs[1], ym + 52, { size: 10, col: '#b8a4ff', bold: true, bg: true }); draw.label(g, 'Cav (N/L-type)', xs[2], ym + 52, { size: 10, col: '#7cffc9', bold: true, bg: true });
        // cytoplasm cascade
        const cyY = ym - 52;
        draw.label(g, 'Gs \u2192 AC \u2192 cAMP \u2192 PKA', xs[0], cyY - 28, { size: 10, col: '#ffd24a', bold: true, bg: true });
        H.blob(xs[1] - 36, cyY, 9, '#ffd24a', 0.25 + 0.75 * Ap.pka); draw.label(g, 'PKA', xs[1] - 36, cyY, { size: 9, col: '#2a1a00', bold: true }); g.save(); g.strokeStyle = '#ffd24a'; g.globalAlpha = Ap.pka; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(xs[1] - 28, cyY + 7); g.lineTo(xs[1] - 6, ym - 34); g.stroke(); g.restore();
        const nc = Math.round(Ap.camp * 16); while (aPart.camp.length < nc) aPart.camp.push({ x: xs[0] + rnd(-60, 120), y: cyY + rnd(-18, 20), vx: rnd(-20, 20), vy: rnd(-20, 20) }); while (aPart.camp.length > nc) aPart.camp.pop();
        aPart.camp.forEach(q => { q.vx += rnd(-80, 80) * dt; q.vy += rnd(-80, 80) * dt; q.x = clamp(q.x + clamp(q.vx, -30, 30) * dt, 24, W - 24); q.y = clamp(q.y + clamp(q.vy, -30, 30) * dt, cyY - 24, ym - 24); draw.ion(g, q.x, q.y, 'camp', 5.5); });
        // vesicles in terminal
        V.ves.forEach((v, i) => { if (v.st === 1) { v.u += dt * 5; if (v.u >= 1) { v.st = 2; v.tm = 0; } } else if (v.st === 2) { v.tm += dt; v.a = clamp(1 - v.tm * 2, 0, 1); if (v.tm > 1) { v.st = 0; v.u = 0; v.a = 0; } } else v.a = Math.min(1, v.a + dt * 2); const vx = W * 0.35 + (i * 0.1 - 0.25) * W * 0.6 + W * 0.15, vy = lerp(ym - 30 - (i % 2) * 22, ym - 24, clamp(v.u, 0, 1)); if (v.a > 0.02) draw.vesicle(g, vx, vy, 8, 'rgba(255,224,102,' + 0.35 * v.a + ')', { dots: 3, t }); });
        // 5-HT in the cleft
        const ns = Math.round(Ap.ser * 14); while (aPart.ser.length < ns) aPart.ser.push({ x: W - 70 + rnd(-20, 20), y: ym + 52 + rnd(-20, 20), vx: rnd(-40, -10), vy: rnd(-10, 10) }); while (aPart.ser.length > ns) aPart.ser.pop();
        aPart.ser.forEach(q => { q.vx += rnd(-80, 80) * dt - 4 * dt; q.vy += rnd(-80, 80) * dt; q.x = clamp(q.x + clamp(q.vx, -45, 45) * dt, 20, W - 20); q.y = clamp(q.y + clamp(q.vy, -30, 30) * dt, ym + 24, my - 12); draw.ion(g, q.x, q.y, { col: '#ff9ad0', sym: '5HT' }, 6); });
        g.save(); g.fillStyle = 'rgba(80,40,70,.9)'; g.strokeStyle = '#ff9ad0'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(W - 40, ym + 70 * sc + 6, 34, 14, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); draw.label(g, 'facilitatory\ninterneuron', W - 40, ym + 70 * sc + 6, { size: 9, col: '#ffc8e6', bold: true });
        // Ca2+ influx
        if (Ap.rel > 0.2 && aPart.ca.length < 24) for (let i = 0; i < Math.round(Ap.ca * 3); i++) aPart.ca.push({ u: -i * 0.12, x: xs[2] + rnd(-8, 8) });
        for (let i = aPart.ca.length - 1; i >= 0; i--) { const q = aPart.ca[i]; q.u += dt * 1.6; if (q.u > 1) { aPart.ca.splice(i, 1); continue; } if (q.u < 0) continue; draw.ion(g, q.x, lerp(ym + 40, ym - 40, q.u), 'ca', 5); }
        // AP inset
        const ix = 14, iy = my + 28, iw = Math.min(200, W * 0.4), ih = 52;
        if (big) { const y0 = iy; H.panel(ix, y0, iw, ih + 14); draw.label(g, 'presynaptic AP width', ix + 6, y0 + 8, { size: 9, align: 'left', col: '#9ad8ee' }); const apc = (wid, col, dash) => { g.save(); g.strokeStyle = col; g.lineWidth = 1.8; if (dash) g.setLineDash([3, 3]); g.beginPath(); for (let k = 0; k <= 60; k++) { const u = k / 60, v = Math.exp(-Math.pow((u - 0.3) / (0.07 * wid), 2)) * (u > 0.3 ? 0.55 + 0.45 * Math.exp(-(u - 0.3) * 5 / wid) : 1) * Math.min(1, u * 8); const xx = ix + 8 + u * (iw - 16), yy = y0 + ih + 4 - v * (ih - 20); k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore(); }; apc(1, '#6a8a98', true); apc(Ap.ap, '#ffd24a'); draw.label(g, fmt(Ap.ap, 2) + '\u00d7', ix + iw - 6, y0 + 8, { size: 10, align: 'right', col: '#ffd24a', mono: true }); }
        for (let i = -2; i <= 2; i++) recAMPA(W * 0.62 + i * 24, my + 2, 0, clamp(Ap.rel * 1.2, 0, 1), 1, t); draw.label(g, 'AMPA-type receptors', W * 0.62, my + 30, { size: 9.5, col: '#8fb8ff', bg: true });
        draw.label(g, 'EPSP ' + fmt(Ap.epsp, 1) + ' mV (trial ' + Ap.trial + ')', W - 10, 14, { size: W < 520 ? 13 : 16, align: 'right', col: '#ffe066', mono: true, bold: true });
        draw.label(g, '[5-HT] ' + fmt(Ap.ser * 100, 0) + '%  cAMP ' + fmt(Ap.camp * 100, 0) + '%  PKA ' + fmt(Ap.pka * 100, 0) + '%', W - 10, 34, { size: 10.5, align: 'right', col: '#ff9ad0', mono: true });
        H.legend([['#ff9ad0', '5-HT'], ['#ffd24a', 'cAMP / PKA'], ['#7cffc9', 'Ca\u00b2\u207a'], ['#ffe066', 'glutamate vesicles'], ['#b48cff', 'K\u207a channel']], 8, sceneH - 10, W - 16);
      }
      /* ---------- custom lower panels ---------- */
      const LX = [1, 10, 60, 600, 3600, 28800], LXL = ['1 s', '10 s', '1 min', '10 min', '1 h', '8 h'], lg10 = v => Math.log10(1 + v);
      function drawTL(x, y, w, h, late) {
        const A = H.axes(x, y, w, h, { xmin: 0, xmax: lg10(28800), ymin: late ? 0 : 0, ymax: late ? 1.05 : 260, xt: LX.map(lg10), yt: late ? [0, 0.5, 1] : [0, 50, 100, 150, 200], xfmt: v => { const i = LX.findIndex(q => Math.abs(lg10(q) - v) < 1e-6); return LXL[i] || ''; }, yfmt: v => late ? v.toFixed(1) : v.toFixed(0), xl: 'log time', yl: late ? 'level (0\u20131)' : 'weight (%)', title: late ? 'Late-phase signalling' : 'Synaptic weight over time' });
        if (!late) H.hline(A, 100, '#6a8a98', 'baseline 100%', true);
        const P2 = (k, f) => tl.map(p => [lg10(p.t), f(p)]);
        if (tl.length > 1) {
          if (!late) { H.line(P2('e', p => 100 * (p.w - 0)), A.X, A.Y, '#ffb04a', 1.3, [4, 3]); H.line(P2('t', p => 100 * p.w), A.X, A.Y, '#39e1ff', 2.2); }
          else { H.line(P2('c', p => p.c), A.X, A.Y, '#ffb04a', 1.8); H.line(P2('cr', p => p.cr), A.X, A.Y, '#39e1ff', 1.8); H.line(P2('pr', p => p.pr), A.X, A.Y, '#b48cff', 1.8); H.line(P2('tg', p => p.tg), A.X, A.Y, '#7cffc9', 1.5, [4, 3]); }
        }
        const l = tl[tl.length - 1], items = late ? [['#ffb04a', 'cAMP/PKA'], ['#39e1ff', 'pCREB'], ['#b48cff', 'PRPs (Arc, BDNF, PKM\u03b6)'], ['#7cffc9', 'synaptic tag']] : [['#39e1ff', 'total weight'], ['#ffb04a', 'early (CaMKII) part']];
        H.legend(items, A.px + 6, A.py + 8, A.pw - 8); if (l && !late) H.dot(A.X(lg10(l.t)), A.Y(100 * l.w), 3.5, '#39e1ff');
      }
      function drawBCM(x, y, w, h) {
        const pts = bcmCurve(), th = S.thSlide, mx = Math.max(...pts.map(p => Math.abs(p[1]))), c = mx * 0.03, f = v => Math.sign(v) * Math.log10(1 + Math.abs(v) / c), top = f(mx) * 1.08;
        const A = H.axes(x, y, w, h, { xmin: 0, xmax: 2, ymin: -top * 0.5, ymax: top, xt: [0, 0.5, 1, 1.5, 2], yt: [], xfmt: v => v.toFixed(1), xl: '[Ca\u00b2\u207a] in spine (\u00b5M)', yl: '\u0394w rate (log-scaled)', title: 'BCM-like \u03c6(Ca): LTD below \u03b8p, LTP above' });
        H.hline(A, 0, '#6a8a98'); H.vline(A, P.thD * th, '#ff6bd8', '\u03b8d'); H.vline(A, P.thP * th, '#ffe066', '\u03b8p');
        for (let i = 1; i < pts.length; i++) { const v = (pts[i][1] + pts[i - 1][1]) / 2; H.line([[pts[i - 1][0], f(pts[i - 1][1])], [pts[i][0], f(pts[i][1])]], A.X, A.Y, v >= 0 ? '#ffe066' : '#ff6bd8', 2.4); }
        draw.label(g, 'LTP', A.X(1.7), A.Y(top * 0.7), { size: 11, col: '#ffe066', bold: true }); draw.label(g, 'LTD', A.X(P.thD * th * 1.5), A.Y(-top * 0.3), { size: 11, col: '#ff6bd8', bold: true });
        let k = 0; while (k < pts.length - 1 && pts[k][0] < s.Ca) k++; H.dot(A.X(clamp(s.Ca, 0, 2)), A.Y(f(pts[k][1])), 4, '#7cffc9');
      }
      function drawFreq(x, y, w, h) {
        freqStep(); const pts = cur.freq || [], A = H.axes(x, y, w, h, { xmin: Math.log10(0.5), xmax: 2, ymin: -80, ymax: 160, xt: [0.5, 1, 2, 5, 10, 20, 50, 100].map(Math.log10), yt: [-50, 0, 50, 100, 150], xfmt: v => { const q = Math.pow(10, v); return q < 1 ? q.toFixed(1) : q.toFixed(0); }, xl: 'stimulation frequency (Hz), 900 pulses', yl: '\u0394w (%)', title: 'Frequency\u2013response curve (Dudek & Bear 1992)' });
        H.hline(A, 0, '#6a8a98'); if (pts.length > 1) H.line(pts.map(p => [Math.log10(p[0]), clamp(p[1], -80, 160)]), A.X, A.Y, '#39e1ff', 2.2); pts.forEach(p => H.dot(A.X(Math.log10(p[0])), A.Y(clamp(p[1], -80, 160)), 2.8, p[1] >= 0 ? '#ffe066' : '#ff6bd8'));
        if (cur.fi < FR.length) draw.label(g, 'computing ' + cur.fi + '/' + FR.length + ' ...', A.px + A.pw - 4, A.py + 10, { size: 9.5, align: 'right', col: '#ffd24a', mono: true });
        draw.label(g, 'LTD', A.X(Math.log10(1.4)), A.Y(-55), { size: 11, col: '#ff6bd8', bold: true }); draw.label(g, 'LTP', A.X(Math.log10(40)), A.Y(115), { size: 11, col: '#ffe066', bold: true });
      }
      function drawSTDP(x, y, w, h) {
        stdpStep(); const base = cur.stdpBase || 0, pts = (cur.stdp || []).map(p => [p[0], p[1] - base]), A = H.axes(x, y, w, h, { xmin: -100, xmax: 100, ymin: -40, ymax: 100, xt: [-100, -50, 0, 50, 100], yt: [-25, 0, 25, 50, 75], xl: '\u0394t = t_post \u2212 t_pre (ms)', yl: '\u0394w vs unpaired (%)', title: 'STDP window (60 pairings at 5 Hz)' });
        H.hline(A, 0, '#6a8a98'); H.vline(A, 0, '#6a8a98'); if (pts.length > 1) H.line(pts.map(p => [p[0], clamp(p[1], -40, 100)]), A.X, A.Y, '#39e1ff', 2.2);
        draw.label(g, 'post before pre', A.X(-58), A.Y(-28), { size: 10, col: '#ff6bd8' }); draw.label(g, 'pre before post', A.X(48), A.Y(80), { size: 10, col: '#ffe066' });
        H.vline(A, S.dt, '#ffd24a', '\u0394t'); if (stdpMark != null) H.dot(A.X(stdpMark[0]), A.Y(clamp(stdpMark[1] - (cur.stdpBase || 0), -40, 100)), 5, '#ffd24a');
        if (cur.si < 41) draw.label(g, 'computing ...', A.px + A.pw - 4, A.py + 10, { size: 9.5, align: 'right', col: '#ffd24a', mono: true });
      }
      function drawAplInfo(x, y, w, h) {
        H.panel(x, y, w, h); const rows = [['5-HT (facilitatory input)', Ap.ser, '#ff9ad0'], ['cAMP', Ap.camp, '#ffd24a'], ['PKA activity', Ap.pka, '#ffd24a'], ['S-type K\u207a channels closed', Ap.pka * 0.9, '#b48cff'], ['Cav availability (habituation)', Ap.avail, '#7cffc9'], ['EPSP / 20 mV', clamp(Ap.epsp / 20, 0, 1), '#ffe066']];
        const rh = Math.min(22, (h - 12) / rows.length); rows.forEach((r, i) => { const yy = y + 8 + i * rh; draw.label(g, r[0], x + 10, yy + rh / 2, { size: 10, align: 'left', col: '#b8d8e4' }); const bx = x + Math.min(190, w * 0.5), bw = w - (bx - x) - 14; g.fillStyle = 'rgba(57,225,255,.1)'; g.fillRect(bx, yy + 3, bw, rh - 7); g.fillStyle = r[2]; g.fillRect(bx, yy + 3, bw * clamp(r[1], 0, 1), rh - 7); });
      }
      /* ---------- fast-forward and hold helpers ---------- */
      function ff(ms) { const o = curOpts(); let n = 0; while (ms > 0 && n++ < 200000) { while (evi < ev.length && ev[evi][0] <= s.t) { const e = ev[evi++]; if (e[1] === 'pre') { s.A = Math.min(1, s.A + 1); s.N = Math.min(1, s.N + 0.7); } else { s.bap = P.bapA; s.tpost = s.t; s.nsp++; } } LM.step(s, o, 1); ms -= 1; if (s.t % 2 < 1) { pCa.push(s.t / 1000, { ca: s.Ca }); pK.push(s.t / 1000, { k: s.K, p: s.Pp }); } if (s.t % 20 < 1) tlPush(); } budget = 0; mx = s.Ca; }
      function curOpts() { const o = oo(); if (protoName === 'stdp') { o.coop = 1; o.spk = false; o.hold = 0; } return o; }
      
      /* ---------- text ---------- */
      ctx.text(`<p><b>The model.</b> A single CA1 spine receives a CA3 Schaffer collateral input. Glutamate opens AMPARs (EPSP, \u03c4 \u2248 3 ms) and NMDARs (\u03c4 \u2248 60\u2013300 ms, GluN2A faster than GluN2B). NMDARs only conduct Ca\u00b2\u207a when Mg\u00b2\u207a is expelled by depolarisation, so they detect <i>coincidence</i> of presynaptic glutamate and postsynaptic depolarisation:</p>
<p class="eq">B(V) = 1 / (1 + [Mg\u00b2\u207a]<sub>o</sub>/3.57 mM \u00b7 e<sup>\u22120.062 V</sup>)   (4 % at \u221270 mV, 36 % at \u221230 mV)</p>
<p class="eq">d[Ca]/dt = \u2212([Ca]\u22120.05)/\u03c4<sub>Ca</sub> + g<sub>N</sub>\u00b7s<sub>N</sub>\u00b7B(V)\u00b7(E<sub>Ca</sub>\u2212V) + I<sub>VGCC</sub></p>
<p><b>Ca\u00b2\u207a magnitude and time course decide the sign.</b> Calcineurin (PP2B) and PP1 have high Ca\u00b2\u207a/CaM affinity (\u2248 0.2 \u00b5M here) and are recruited by modest, prolonged rises: they dephosphorylate GluA1 S845 and Inhibitor-1, triggering clathrin/AP2- and dynamin-dependent AMPAR endocytosis (LTD; PICK1, GRIP). CaMKII needs larger, sharper rises (\u2248 0.7 \u00b5M and above, steep Hill n \u2248 8 here) to bind Ca\u00b2\u207a/CaM; adjacent subunits then autophosphorylate at <b>T286</b>, giving Ca\u00b2\u207a-independent (autonomous) activity that outlasts the signal (Lisman&rsquo;s molecular memory switch). Active CaMKII binds GluN2B at the PSD, phosphorylates GluA1 S831 (\u2191 single-channel conductance) and TARP stargazin (\u2191 PSD-95 trapping); exocytosis from Rab11 recycling endosomes inserts GluA1/2 receptors at the spine surface, which then diffuse laterally into PSD-95 slots. The spine head enlarges 2\u20133\u00d7 through actin polymerisation (cofilin phosphorylation by LIMK, Arp2/3).</p>
<p class="eq">dw/dt = k<sub>p</sub>\u00b7K(w<sub>max</sub>\u2212w) \u2212 k<sub>d</sub>\u00b7P(Ca)\u00b7(1\u2212\u03a9<sub>p</sub>)(w\u2212w<sub>min</sub>)    K = CaMKII autonomy, P = CaN/PP1</p>
<p><b>Frequency, timing and thresholds.</b> LFS (1 Hz \u00d7 900) produces small Ca\u00b2\u207a events \u2192 LTD; HFS (100 Hz \u00d7 1 s) or theta burst summates EPSPs, relieves Mg\u00b2\u207a block and drives Ca\u00b2\u207a to several \u00b5M \u2192 LTP; the crossover \u03b8<sub>M</sub> slides with prior activity (BCM). In STDP the bAP arrives while NMDARs still bind glutamate (pre\u2192post, \u0394t \u2248 +5\u2013+40 ms) giving supralinear Ca\u00b2\u207a; post\u2192pre pairings give a smaller, delayed Ca\u00b2\u207a signal in the LTD range (the LTD lobe of Bi &amp; Poo 1998 is not reproduced by this reduced model).</p>
<p><b>Early vs late phase.</b> E-LTP (1\u20133 h) is kinase-based and protein-synthesis independent. Repeated trains/neuromodulators raise cAMP (Ca\u00b2\u207a-stimulated AC1/AC8, \u03b2-adrenergic, D1) \u2192 PKA \u2192 MAPK \u2192 CREB (Ser133) \u2192 immediate-early genes and PRPs (Arc, BDNF, Homer1a, local translation via CPEB/mTOR); a synaptic tag (Frey &amp; Morris) lets only the activated spine capture them (L-LTP, &gt; 3 h; blocked by anisomycin, actinomycin D). PKM\u03b6 (constitutive PKC isoform) was proposed as the maintenance molecule; ZIP reverses LTP and memory, but ZIP still acts in PKM\u03b6 knock-out mice, so its role is contested.</p>
<p><b>mGluR-LTD</b> (DHPG, paired-pulse LFS) needs Gq/PLC/IP3 and rapid local translation (Arc, STEP) and is exaggerated in <i>Fmr1</i> knock-out mice because FMRP normally represses that translation. <b>Aplysia</b> (Kandel): tail shock \u2192 facilitatory interneurons release 5-HT \u2192 Gs/cAMP/PKA closes S-type K\u207a channels, broadening the sensory neuron AP so more Ca\u00b2\u207a enters and more transmitter is released (short-term sensitisation); repeated spaced exposure drives PKA/MAPK to the nucleus, CREB-1 activation and CREB-2 relief, and growth of new varicosities (long-term facilitation). Habituation is depression from reduced Cav availability and vesicle depletion.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>D-AP5</b> (NMDAR) and <b>KN-93/AIP</b> (CaMKII) block LTP induction; <b>FK506</b> (tacrolimus) and cyclosporin block calcineurin; <b>anisomycin</b> blocks L-LTP and long-term memory consolidation. <b>Ketamine, memantine and PCP</b> are open-channel NMDAR blockers; memantine is licensed in Alzheimer&rsquo;s disease. Soluble A\u03b2 oligomers impair LTP and favour LTD (calcineurin, GluA1 loss, spine shrinkage). Fragile X (FMR1 loss) shows exaggerated mGluR-LTD; <i>SYNGAP1</i> (RasGAP in PSD) and <i>GRIN2A/GRIN2B</i> variants cause intellectual disability, autism and epilepsy; anti-NMDAR encephalitis (autoantibodies to GluN1) removes receptors and causes psychosis and memory loss. Lithium and chronic stress alter LTP/LTD balance; stress-level glucocorticoids favour LTD in hippocampus.</div>`);
      /* ---------- narrated steps ---------- */
      const go = (o) => { if (o.reset !== false) resetAll(); if (o.view) { S.view = o.view; sView.set(o.view, true); } if (o.scene) { S.scene = o.scene; sScene.set(o.scene, true); } };
      const setHold = v => { S.hold = v; sHold.set(v, true); };
      const setD = (k, h, v) => { D[k] = v; h.set(v, true); };
      const setCoop = v => { S.coop = v; sCoop.set(v, true); };
      function clean() { setHold(0); setCoop(8); S.mg = 1; sMg.set(1, true); S.thSlide = 1; sTh.set(1, true); setThLines(); setD('apv', tApv, false); setD('kn93', tKn, false); setD('fk', tFk, false); setD('aniso', tAni, false); setD('forsk', tFor, false); setD('dhpg', tDh, false); D.spk = true; }
      stepsC = ctx.steps([
        { t: 'The Schaffer collateral synapse', d: 'CA3 pyramidal axons (Schaffer collaterals) synapse on CA1 dendritic spines; Bliss and L\u00f8mo (1973) found that a 100 Hz tetanus on the perforant path produced a potentiation lasting hours in vivo. Here one spine is modelled: presynaptic terminal (top, <b>CA3</b>), cleft, and a <b>CA1 spine head</b> with a PSD of ~5 AMPARs and 3 NMDARs (a real spine has 10\u2013100 AMPARs). The spine neck (\u2248 0.1 \u00b5m) isolates Ca\u00b2\u207a so each spine learns independently: <b>input specificity</b>. Use the protocol buttons or the numbered steps.', enter() { clean(); go({ view: 'time', scene: 'ca1' }); } },
        { t: 'Basal transmission: AMPAR vs NMDAR', d: 'One vesicle releases ~2000\u20134000 glutamate molecules (release probability ~0.2\u20130.5). <b>AMPARs</b> (GluA1/GluA2, Na\u207a/K\u207a, rapid \u03c4 \u2248 3 ms) generate the EPSP. At rest (\u221270 mV, 1 mM Mg\u00b2\u207a) the <b>NMDAR pore is plugged by Mg\u00b2\u207a</b> (only ~4 % unblocked): glutamate and glycine/D-serine are bound but the channel passes little current, so Ca\u00b2\u207a entry is small (peak ~0.2 \u00b5M). Watch the grey Mg\u00b2\u207a ions sitting in the NMDAR pores after the test pulse.', enter() { clean(); go({ view: 'time' }); protocol('single', { speed: 0.12 }); } },
        { t: 'Coincidence detection', d: 'Now clamp the postsynaptic cell +45 mV above rest (or let a back-propagating AP arrive): depolarisation <b>expels Mg\u00b2\u207a</b> (B(V) rises from 4 % to ~60 %), glutamate-bound NMDARs open and <b>Ca\u00b2\u207a floods into the spine</b> (mint ions; Ca\u00b2\u207a\u2192 \u2248 1 \u00b5M here). NMDARs need <b>both</b> presynaptic glutamate <i>and</i> postsynaptic depolarisation: Hebb\u2019s rule at the molecular level. This gives <b>associativity</b> (a weak input is potentiated if paired with a strong one) and <b>cooperativity</b> (a threshold number of co-active fibres is needed for LTP: raise the co-active inputs slider). D-AP5 abolishes it.', enter() { clean(); go({ view: 'time' }); setHold(45); protocol('single', { speed: 0.12 }); } },
        { t: 'Ca\u00b2\u207a amplitude sets the sign', d: 'Switch to the BCM-like curve: the net plasticity drive \u03c6(Ca) is <b>zero</b> at resting Ca\u00b2\u207a (50 nM), <b>negative (LTD)</b> between \u03b8d \u2248 0.23 \u00b5M and \u03b8p \u2248 0.7 \u00b5M (calcineurin/PP1 win) and <b>positive (LTP)</b> above \u03b8p (CaMKII wins; steep, n \u2248 8). The green dot is the live spine Ca\u00b2\u207a. The right panel (computed in the background) is the experimental frequency\u2013response curve: 900 pulses at each frequency give LTD at 1\u20135 Hz and LTP above ~10\u201320 Hz (Dudek &amp; Bear 1992). Slide \u03b8M to see the BCM sliding threshold: prior high activity raises \u03b8M, so the same input yields LTD.', enter() { clean(); go({ view: 'bcm' }); protocol('custom', { speed: 1 }); } },
        { t: 'HFS: CaMKII activation', d: '100 pulses at 100 Hz. EPSPs summate (co-active fibres are recruited), depolarising the dendrite so postsynaptic spikes and bAPs fire; each presynaptic pulse then finds Mg\u00b2\u207a-free NMDARs and Ca\u00b2\u207a accumulates to several \u00b5M (green trace crosses \u03b8p). Ca\u00b2\u207a\u2013calmodulin binds <b>CaMKII\u03b1</b>, a 12-subunit holoenzyme (two stacked hexameric rings, drawn as 12 discs): subunits activated by Ca\u00b2\u207a/CaM transphosphorylate their neighbours on <b>T286</b> (lime discs). Paused when ~2 subunits are phosphorylated.', enter() { clean(); go({ view: 'time' }); protocol('hfs', { speed: 0.2 }); hold = q => q.K > 0.16; } },
        { t: 'The molecular memory switch', d: 'T286 autophosphorylation makes CaMKII <b>autonomous</b> (~30\u201380 % of maximal activity without Ca\u00b2\u207a) and traps calmodulin (CaM trapping, \u03c4 off \u2248 1 s \u2192 minutes). Ca\u00b2\u207a falls back to ~50 nM within ~100 ms of the last pulse, yet <b>CaMKII-P stays high</b> for tens of seconds to minutes (lime trace) and the holoenzyme docks on <b>GluN2B</b> (dashed line, T286-P strengthens binding), positioned at the PSD. Subunit exchange between holoenzymes and PP1 dephosphorylation (saturable) set the lifetime; Lisman proposed the switch is bistable and could store memory for years (protein turnover challenges this).', enter() { clean(); go({ view: 'time' }); protocol('hfs', { speed: 1 }); ff(1250); paused = true; tPause.set(true, true); } },
        { t: 'Expression: AMPAR insertion and spine growth', d: 'Autonomous CaMKII phosphorylates GluA1 <b>S831</b> (conductance \u2191 ~2\u00d7) and stargazin/TARPs; PKA phosphorylates <b>S845</b> (open probability \u2191, surface insertion). Vesicles from <b>Rab11 recycling endosomes</b> (SNARE, complexin, myosin Vb) fuse at perisynaptic sites; AMPARs then <b>diffuse laterally</b> (D \u2248 0.1 \u00b5m\u00b2/s) and are trapped by TARP\u2013PSD-95 slots (blue dots travelling along the membrane). Receptor number rises ~2\u00d7 and the head swells (actin polymerisation, cofilin/LIMK, Arp2/3), so the EPSC grows to ~200 %. Silent synapses (NMDAR-only) are unsilenced. Press Play/unpause to watch it over ~20 s of real time.', enter() { clean(); go({ view: 'time' }); protocol('hfs', { speed: 6 }); ff(1100); } },
        { t: 'LFS: calcineurin and LTD', d: '900 pulses at 1 Hz (compressed here 60\u00d7): each EPSP admits a small, brief Ca\u00b2\u207a rise (~0.2 \u00b5M peaks, pink trace between \u03b8d and \u03b8p). It is too small to recruit CaMKII but enough, accumulating, for <b>calcineurin\u2192Inhibitor-1\u2192PP1</b>: dephosphorylate GluA1 <b>S845</b> and other targets, triggering <b>clathrin/AP2/dynamin</b>-mediated endocytosis of AMPARs (blue dots leave the PSD towards the endocytic zone; PICK1, GRIP/ABP, NSF involved) and spine shrinkage. Weight falls to ~60\u201370 % over 15 min. Enable FK506 or KN-93 and repeat to dissect the pathways.', enter() { clean(); go({ view: 'time' }); setCoop(2); protocol('lfs', { speed: 60 }); } },
        { t: 'STDP: spike timing', d: 'Pair a presynaptic stimulus with a postsynaptic spike at \u0394t (60 pairs at 5 Hz). When the bAP follows the EPSP by 0\u201340 ms, NMDARs still bind glutamate and the bAP relieves Mg\u00b2\u207a block: <b>supralinear Ca\u00b2\u207a</b> \u2192 LTP. When the spike precedes the EPSP the Mg\u00b2\u207a block is gone before glutamate arrives, so Ca\u00b2\u207a is small and late: in real neurons this gives LTD (Bi &amp; Poo 1998: LTP at +10 ms, LTD at \u221210 to \u221240 ms; endocannabinoid, mGluR and GluN2B contributions), but this reduced Ca-only model reproduces only the LTP lobe and a weak late tail, so read the post-before-pre side qualitatively. Change \u0394t with the slider and press Run STDP; the gold dot lands on the window computed from the same model.', enter() { clean(); go({ view: 'stdp' }); S.dt = 10; sDt.set(10, true); protocol('stdp', { speed: 3 }); } },
        { t: 'Early to late phase: cAMP, PKA, CREB', d: 'A strong induction (here theta burst) also raises <b>cAMP</b> (Ca\u00b2\u207a-stimulated AC1/AC8, dopamine D1/\u03b2-adrenergic). PKA inhibits PP1 (via Inhibitor-1) and, with MAPK/ERK and CaMKIV, <b>phosphorylates CREB at Ser133</b> (CBP recruitment) \u2192 transcription of c-fos, Arc, BDNF, Zif268; new mRNAs/proteins (PRPs) are captured by the <b>synaptic tag</b> (Frey &amp; Morris 1997) so only the stimulated spine consolidates. Use the time skip buttons (+1 h, +8 h): without consolidation the early component decays (\u03c4 \u2248 90 min); with it the late component persists. Compare <b>anisomycin</b> and <b>forskolin</b>.', enter() { clean(); go({ view: 'late' }); protocol('tbs', { speed: 0.3 }); ff(1250); paused = false; tPause.set(false, true); } },
        { t: 'Maintenance: PKM\u03b6 and the ZIP debate', d: 'PKM\u03b6 is a constitutively active atypical PKC isoform made by local translation after LTP; Sacktor proposed that it sustains LTP/memory by keeping AMPARs (GluA2) at the PSD via NSF/GluA2 interaction. ZIP (a pseudosubstrate peptide) erased LTP and old memories. However PKM\u03b6 knock-out mice have normal LTP and memory (Lee 2013; Volk 2013), and ZIP still works in them (off-target, PKC\u03b9/\u03bb). Press <b>ZIP</b> in the controls to cut the late component by 60 % and see the weight fall: a model of what the original experiments claimed. The interpretation remains unsettled; PKC\u03b9/\u03bb may compensate.', enter() { clean(); go({ view: 'late' }); protocol('tbs', { speed: 0.5 }); ff(1250); skip(7200); } },
        { t: 'mGluR-LTD', d: 'Group I mGluRs (mGluR1/5; Gq \u2192 PLC \u2192 IP3/DAG) activated by DHPG or paired-pulse LFS induce an NMDAR-independent LTD that needs <b>rapid local protein synthesis</b> (mTOR/ERK \u2192 Arc, STEP, MAP1B) and AMPAR endocytosis. FMRP normally represses that translation; in <b>Fmr1 knock-out</b> (fragile X) mGluR-LTD is exaggerated and protein-synthesis independent (mGluR theory of fragile X). The model applies DHPG then skips 10 min; compare with anisomycin and Fmr1 KO.', enter() { clean(); go({ view: 'time' }); setD('dhpg', tDh, true); skip(600); } },
        { t: 'Aplysia: sensitisation (historical)', d: 'Kandel&rsquo;s gill-withdrawal reflex: <b>habituation</b> (repeated siphon touches, fewer Cav channels available and vesicles depleted \u2192 EPSP falls). Then a <b>tail shock</b> activates facilitatory interneurons that release <b>5-HT</b> onto the sensory terminal: Gs \u2192 adenylyl cyclase \u2192 cAMP \u2192 <b>PKA</b> closes S-type K\u207a channels, broadening the presynaptic AP; more Ca\u00b2\u207a enters through Cav and the EPSP in the motor neuron rises 2\u20133\u00d7 (short-term facilitation, minutes). Five spaced 5-HT pulses (long-term facilitation, &gt;24 h) recruit PKA/MAPK to the nucleus: CREB-1 activation, CREB-2 repression lifted, C/EBP and new sensory-neuron varicosities.', enter() { clean(); go({ scene: 'apl' }); Ap.ser = 0; Ap.camp = 0; Ap.pka = 0; Ap.avail = 1; Ap.trial = 0; Ap.epsp = 6; pE.clear(); apT = 0; apScript = [[0.6, apTouch], [2.6, apTouch], [4.6, apTouch], [6.6, apTouch], [8, () => { Ap.ser = 1; }], [12, apTouch], [14, apTouch]]; } }
      ]);
      resetAll();
      /* ---------- frame ---------- */
      return {
        frame(dt, t) {
          tNow = t; if (!LY || LY.key !== ctx.W() + 'x' + ctx.H()) lay();
          if (S.scene === 'ca1') {
            if (!paused) {
              budget = Math.min(budget + dt * 1000 * S.speed, 9000); const h = S.speed > 30 ? 2 : 1, o = curOpts(), pe = S.speed > 8 ? S.speed * 40 : Math.max(1, S.speed * 4); let n = 0;
              while (budget >= h && n++ < 9000) {
                while (evi < ev.length && ev[evi][0] <= s.t) { const e = ev[evi++]; if (e[1] === 'pre') { s.A = Math.min(1, s.A + 1); s.N = Math.min(1, s.N + 0.7); if (t - lastRel > 0.1) { lastRel = t; visual.release(); } } else { s.bap = P.bapA; s.tpost = s.t; s.nsp++; } }
                LM.step(s, o, h); budget -= h; if (s.Ca > mx) mx = s.Ca; if (s.Pp > mxP) mxP = s.Pp;
                if (s.t - lastPush >= pe) { lastPush = s.t; pCa.push(s.t / 1000, { ca: mx }); pK.push(s.t / 1000, { k: s.K, p: mxP }); mx = s.Ca; mxP = s.Pp; tlPush(); }
                if (hold && hold(s)) { paused = true; tPause.set(true, true); hold = null; break; }
              }
              if (protoName === 'stdp' && !stdpMark && evi >= ev.length && s.t > protoEnd + 400) stdpMark = [S.dt, (s.w + s.wl - w0) * 100];
            }
            sceneCA1(t, dt);
          } else sceneApl(t, dt);
          // lower panels
          const { W, H: Ht, sceneH } = LY, avail = Ht - sceneH - 8; let items = S.scene === 'apl' ? ['E', 'aplinfo'] : S.view === 'time' ? ['Ca', 'K', 'tl'] : S.view === 'bcm' ? ['bcm', 'freq', 'Ca'] : S.view === 'stdp' ? ['stdp', 'Ca', 'tl'] : ['late', 'tl', 'Ca'];
          const n = clamp(Math.floor(avail / (Ht >= 700 ? 118 : 84)), 1, items.length); items = items.slice(0, n); const ph = (avail - (n - 1) * 6) / n; let yy = sceneH + 4;
          if (W >= 900 && n >= 2 && Ht < 700) { /* wide but short: two columns */ }
          items.forEach(k => { const x = 6, w = W - 12; if (k === 'Ca') pCa.draw(g, x, yy, w, ph); else if (k === 'K') pK.draw(g, x, yy, w, ph); else if (k === 'E') pE.draw(g, x, yy, w, ph); else if (k === 'tl') drawTL(x, yy, w, ph, false); else if (k === 'late') drawTL(x, yy, w, ph, true); else if (k === 'bcm') drawBCM(x, yy, w, ph); else if (k === 'freq') drawFreq(x, yy, w, ph); else if (k === 'stdp') drawSTDP(x, yy, w, ph); else if (k === 'aplinfo') drawAplInfo(x, yy, w, ph); yy += ph + 6; });
          rW.set(fmt((s.w + s.wl) * 100, 0) + ' %'); rCa.set(fmt(s.Ca, 2) + ' \u00b5M (peak ' + fmt(s.camax, 2) + ')'); rV.set(fmt(s.V, 0) + ' mV / ' + fmt(s.Bv * 100, 0) + ' %'); rK.set(Math.round(s.K * 12) + ' / 12'); rT.set(fmt(s.t / 1000, s.t < 60000 ? 1 : 0) + ' s  (' + (protoName || 'idle') + ')'); rL.set(fmt(s.cAMP, 2) + ' / ' + fmt(s.creb, 2) + ' / ' + fmt(s.prp, 2));
        },
        resize() { lay(); }
      };
    }
  });

  /* =========================================================== 2. Axonal transport and cytoskeleton =========================================================== */
  CELL.register({
    id: 'transport', group: 'Cell biology of neurons', title: 'Axonal transport and the cytoskeleton', level: 'core',
    summary: 'Single-molecule stochastic kinesin-1 and dynein stepping (8 nm per ATP, force\u2013velocity), cargo traffic on polarised microtubules, fast vs slow transport pulse\u2013chase, neurofilaments, tau and Wallerian degeneration.',
    refs: ['Kandel 6e ch.4', 'Purves 6e ch.1', 'Svoboda & Block 1994', 'Vale 2003 Cell', 'Hirokawa et al. 2010', 'Coleman & Hoke 2020 (Wallerian)'],
    build(ctx) {
      const { g, ui, draw, util } = ctx, H = mkH(ctx), fmt = util.fmt, clamp = util.clamp, lerp = util.lerp, rnd = util.rand, TAUx = TAU;
      const S = { view: 'step', motor: 'kin', speed: 0.08, atp: 1000, load: 0, tau: 0, dynMut: false, kifMut: false, toxin: false, days: 0, play: false, daysPerS: 2, nfp: 0.5, dend: false, hrs: 0, wlds: false, axo: false };
      let tNow = 0, cam = 0, simT = 0, pos = 0, stepsN = 0, nextEv = 0, lastStep = 0, attached = true, reatt = 0, runStart = 0, runs = [], pend = 0, anim = 1, headPos = [-8, 8], lead = 1, kT = 4.1, stateName = '', stepsC = null, backs = 0;
      const MOT = { kin: { name: 'Kinesin-1 (KIF5)', k0: 100, Km: 50, Fs: 6, th: 0.12, dir: 1, pd: 0.008, col: '#7cb8ff' }, dyn: { name: 'Dynein\u2013dynactin\u2013BICD2', k0: 60, Km: 100, Fs: 3, th: 0.12, dir: -1, pd: 0.004, col: '#ff9a6a' } };
      const rates = () => { const m = MOT[S.motor], k0 = m.k0 * (S.motor === 'dyn' && S.dynMut ? 0.4 : 1), x = m.Fs * 8 / kT, atpf = S.atp / (S.atp + m.Km), F = S.load; return { kf: k0 * atpf * Math.exp(-m.th * F * 8 / kT), kb: k0 * Math.exp(-x) * Math.exp((1 - m.th) * F * 8 / kT), m }; };
      const expo = r => -Math.log(1 - Math.random()) / Math.max(r, 1e-6);
      function stepMotor() {
        const r = rates(), m = r.m; if (!attached) return; const fwd = Math.random() < r.kf / (r.kf + r.kb);
        const d = fwd ? 1 : -1; stepsN += d; if (!fwd) backs++; pos += m.dir * d * 8; lastStep = simT; pend++;
        if (anim >= 1) { anim = 0; } if (fwd) { lead = 1 - lead; }
        if (fwd && Math.random() < m.pd + 0.05 * S.tau + (S.kifMut && S.motor === 'kin' ? 0.01 : 0)) { attached = false; reatt = simT + 0.4 + Math.random() * 0.4; runs.push(Math.abs(pos - runStart)); if (runs.length > 40) runs.shift(); }
      }
      function advanceSim(dt) {
        simT += dt * S.speed; let n = 0;
        while (n++ < 600) { if (!attached) { if (simT >= reatt) { attached = true; runStart = pos; nextEv = simT; } else break; } if (simT < nextEv) break; stepMotor(); const r = rates(); nextEv += expo(r.kf + r.kb); }
        if (!attached || n >= 600) { /* skip */ }
      }
      const pPos = ctx.plot({ title: 'Motor position along the microtubule', series: [{ key: 'x', label: 'x', col: '#39e1ff', w: 2 }], yUnit: 'nm', xUnit: 's', win: 0.6 });
      const pFlux = ctx.plot({ title: 'Cargo arrivals at the terminal / soma', series: [{ key: 'a', label: 'anterograde', col: '#7cb8ff', w: 2 }, { key: 'r', label: 'retrograde', col: '#ff9a6a', w: 2 }], yMin: 0, yUnit: 'events / 5 s', xUnit: 's', win: 120, decimals: 0 });
      let pushAcc = 0;
      /* ---------- controls ---------- */
      ui.heading('View');
      const sView = ui.select('Scene', [['step', 'Single motor: stepping'], ['axon', 'Axon traffic'], ['chase', 'Fast vs slow (pulse\u2013chase)'], ['xsec', 'Cytoskeleton cross-section'], ['wall', 'Wallerian degeneration']], S.view, v => { S.view = v; });
      ui.heading('Motor');
      const sMot = ui.select('Motor protein', [['kin', 'Kinesin-1 (anterograde, +end)'], ['dyn', 'Dynein\u2013dynactin (retrograde, \u2212end)']], S.motor, v => { S.motor = v; pos = 0; cam = 0; stepsN = 0; backs = 0; runs = []; headPos = [-8, 8]; lead = 1; pPos.clear(); nextEv = simT; });
      const sATP = ui.slider('[ATP]', 1, 3000, 1, S.atp, v => S.atp = v, '\u00b5M');
      const sLoad = ui.slider('Opposing load (optical trap)', 0, 8, 0.1, S.load, v => S.load = v, 'pN');
      const sSpeed = ui.slider('Slow motion', 0.01, 1, 0.01, S.speed, v => S.speed = v, '\u00d7 real');
      ui.heading('Axon traffic and disease');
      const sTau = ui.slider('Tau coverage / hyperphosphorylation', 0, 1, 0.05, S.tau, v => S.tau = v, '');
      const tDyn = ui.toggle('Dynein mutation (DYNC1H1)', false, v => S.dynMut = v), tKif = ui.toggle('KIF5A mutation (ALS/HSP)', false, v => S.kifMut = v), tTox = ui.toggle('Rabies / tetanus toxin at terminal', false, v => S.toxin = v);
      ui.heading('Pulse\u2013chase and degeneration');
      const sDays = ui.slider('Time after radiolabel pulse', 0, 60, 0.1, S.days, v => { S.days = v; }, 'days');
      const tPlay = ui.toggle('Auto-advance time', false, v => S.play = v);
      const sNF = ui.slider('Neurofilament phosphorylation (sidearms)', 0, 1, 0.05, S.nfp, v => S.nfp = v, '');
      const tDen = ui.toggle('Dendrite (MAP2, mixed polarity)', false, v => S.dend = v);
      const sHrs = ui.slider('Time after axotomy', 0, 72, 0.5, S.hrs, v => S.hrs = v, 'h'); const tWld = ui.toggle('WldS / NMNAT overexpression', false, v => S.wlds = v);
      const rV = ui.readout('Velocity'), rS = ui.readout('Steps / back-steps'), rR = ui.readout('Mean run length'), rX = ui.readout('Rate k_f / k_b'), rE = ui.readout('ATP used (net)');
      /* ---------- geometry ---------- */
      let L = null; const lay = () => { const W = ctx.W(), Ht = ctx.H(), sceneH = Math.round(Ht * (Ht >= 700 ? 0.6 : Ht >= 460 ? 0.58 : 0.64)); L = { W, H: Ht, sceneH, key: W + 'x' + Ht, big: W >= 560 }; };
      /* ---------- A: single motor ---------- */
      function drawStep(t, dt) {
        const { W, sceneH } = L, m = MOT[S.motor], r = rates(), px = Math.max(26, Math.min(48, W / 17)), k = px / 8, cx = W / 2, ly = sceneH * 0.66, dir = m.dir; 
        cam += (pos - cam) * Math.min(1, dt * 12); const nmx = nm => cx + (nm - cam) * k + px * 0.5;
        const n0 = Math.floor((cam - cx / k) / 8) - 1, n1 = Math.ceil((cam + (W - cx) / k) / 8) + 1;
        g.save(); g.fillStyle = 'rgba(40,90,120,.35)'; draw.roundRect(g, 0, ly - 20, W, 54, 8); g.fill(); g.restore();
        for (let i = n0; i <= n1; i++) { const x = cx + (i * 8 - cam) * k; H.blob(x + px * 0.25, ly, px * 0.24, '#4a86b8'); H.blob(x + px * 0.75, ly, px * 0.24, '#2e5f8c'); }
        draw.label(g, '\u2212 end (soma)', 8, ly + 40, { size: 10, align: 'left', col: '#7fb2c4', mono: true }); draw.label(g, '+ end (terminal) \u2192', W - 8, ly + 40, { size: 10, align: 'right', col: '#7fb2c4', mono: true }); draw.label(g, '\u03b1\u03b2-tubulin dimer = 8 nm', cx, ly + 40, { size: 10, col: '#9ac4da', mono: true });
        anim = Math.min(1, anim + dt * 9); const e = anim * anim * (3 - 2 * anim), yHead = ly - px * 0.62;
        let hxL = nmx(pos + dir * 4), hxT = nmx(pos - dir * 4), swing = 0, yL = yHead;
        if (anim < 1 && attached) { hxL = lerp(hxL - dir * 16 * k, hxL, e); swing = Math.sin(Math.PI * anim); yL = yHead - swing * 30; }
        const hh = [{ x: hxL, y: yL }, { x: hxT, y: yHead }];
        // stalk, cargo
        const cargoY = sceneH * 0.24, midX = (hxL + hxT) / 2;
        g.save(); g.strokeStyle = m.col; g.lineWidth = 3; g.beginPath(); g.moveTo(hxL, yL - px * 0.25); g.lineTo(midX, yHead - px * 0.75); g.lineTo(hxT, yHead - px * 0.25); g.moveTo(midX, yHead - px * 0.75); g.lineTo(midX, cargoY + 46); g.stroke(); g.restore();
        draw.vesicle(g, midX + (attached ? 0 : 20 * Math.sin(t * 4)), cargoY + (attached ? 0 : -16 + 8 * Math.sin(t * 3)), 44, 'rgba(255,224,102,.22)', { dots: 5, t });
        draw.label(g, S.motor === 'kin' ? 'cargo vesicle (KLC / adaptor)' : 'cargo (BICD2 / dynactin)', midX, cargoY, { size: 10, col: '#ffe9a0', bg: true });
        if (S.load > 0.05) { const len = 26 + S.load * 9; draw.arrow(g, midX - dir * 2, cargoY - 46, midX - dir * (2 + len * 1.5), cargoY - 46, '#ff6b6b', 3); draw.label(g, 'F = ' + fmt(S.load, 1) + ' pN', midX - dir * (len * 0.9), cargoY - 58, { size: 11, col: '#ff8a8a', bold: true, mono: true, bg: true }); }
        // heads drawn
        const dyn = S.motor === 'dyn';
        hh.forEach((h, i) => { const isLead = i === 0, col = !attached ? '#8a98a0' : (isLead ? (stage() === 'ATP' ? '#ffd24a' : '#7cb8ff') : '#9a9ab0'); H.blob(h.x, h.y, px * (dyn ? 0.46 : 0.4), col); draw.label(g, isLead ? (stage() === 'ATP' ? 'ATP' : 'apo') : 'ADP\u00b7Pi', h.x, h.y, { size: 9, col: '#0a1a24', bold: true }); });
        if (dyn) { g.save(); g.strokeStyle = 'rgba(255,154,106,.6)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(midX + 22 + i * 9, cargoY + 54 + Math.sin(i) * 4, 4, 0, TAU); g.stroke(); } g.restore(); draw.label(g, 'dynactin (Arp1 filament)', midX + 70, cargoY + 72, { size: 9, col: '#ff9a6a', bg: true }); draw.label(g, 'Lis1 / dynein heavy chain, AAA+ ring', hxL, yHead - px * 0.72, { size: 9, col: '#ffb090', bg: true }); }
        // ATP in, ADP+Pi out
        const dw = clamp(1 - Math.exp(-(simT - lastStep) * Math.max(r.kf, 1) * 0.9), 0, 1);
        draw.ion(g, lerp(hxL + dir * 60, hxL + dir * 8, dw), lerp(yHead - 60, yL - 6, dw), 'atp', 7); draw.label(g, '[ATP] ' + fmt(S.atp, 0) + ' \u00b5M', hxL + dir * 60, yHead - 74, { size: 9.5, col: '#ffd24a', mono: true, bg: true });
        if (anim < 1) { draw.ion(g, hxT - dir * 10 * anim, yHead - 40 * anim, 'adp', 6); draw.ion(g, hxT - dir * 24 * anim, yHead - 52 * anim, 'pi', 5); }
        draw.label(g, stateText(), 10, 16, { size: L.big ? 12 : 9.5, align: 'left', bold: true, col: attached ? m.col : '#ff8a8a' });
        draw.label(g, m.name + '   x = ' + fmt(pos, 0) + ' nm   (' + Math.abs(stepsN) + ' net steps)', 10, 34, { size: 10.5, align: 'left', col: '#9ad8ee', mono: true });
        if (L.big) draw.label(g, 'step = 8 nm \u00b7 1 ATP', W - 10, 16, { size: 11, align: 'right', col: '#ffd24a', mono: true }); H.legend([['#ffd24a', 'ATP'], ['#9a9ab0', 'ADP\u00b7Pi head (weak binding)'], ['#7cb8ff', 'apo head (strong binding)'], ['#ff6b6b', 'load']], 8, sceneH - 10, W - 16);
      }
      const stage = () => (simT - lastStep) * rates().kf > 0.7 ? 'ATP' : 'apo';
      const stateText = () => !attached ? 'Detached: diffusing near the microtubule, will rebind' : anim < 1 ? 'Rear head swings forward (power stroke / neck-linker docking)' : stage() === 'ATP' ? 'ATP bound to the leading head: neck linker docks, rear head releases' : 'Waiting for ATP: both heads bound, front head nucleotide-free';
      /* ---------- B: axon traffic ---------- */
      const cargos = []; const CK = { svp: { c: '#ffe066', r: 7, dir: 1, v: 1.0, n: 'SVP (KIF1A)' }, mito: { c: '#ff9a5a', r: 11, dir: 1, v: 0.55, n: 'mitochondrion (Miro/Milton)' }, rna: { c: '#c8c8d8', r: 5, dir: 1, v: 0.8, n: 'mRNA granule' }, endo: { c: '#b48cff', r: 7, dir: -1, v: 1.0, n: 'BDNF\u2013TrkB endosome' }, lyso: { c: '#6fd0ff', r: 8, dir: -1, v: 0.7, n: 'autophagosome' }, tox: { c: '#ff4a5a', r: 6, dir: -1, v: 0.9, n: 'rabies / TeNT' } };
      let cnt = { a: 0, r: 0 }, cntWin = { a: 0, r: 0 }, cwT = 0;
      function addCargo(kind, x) { const k = CK[kind]; cargos.push({ kind, x: x != null ? x : Math.random(), lane: (Math.random() * 4) | 0, pause: 0, ph: Math.random() * 6, dead: 0 }); }
      function initCargos() { cargos.length = 0; ['svp', 'svp', 'svp', 'mito', 'mito', 'rna', 'rna', 'endo', 'endo', 'endo', 'lyso', 'lyso'].forEach(k => addCargo(k)); }
      initCargos();
      function drawAxon(t, dt) {
        const { W, sceneH } = L, x0 = 70, x1 = W - 60, ay = sceneH * 0.5, half = Math.min(100, sceneH * 0.3), tl = S.speed * 100, pxPerUm = 7,  lanes = [-0.6, -0.2, 0.2, 0.6].map(f => ay + f * half), tipX = x1 + 20;
        // soma and terminal
        g.save(); g.fillStyle = 'rgba(30,60,86,.95)'; g.strokeStyle = '#4a8aa8'; g.lineWidth = 2; g.beginPath(); g.ellipse(20, ay, 52, half + 26, 0, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x0 - 10, ay - half); g.lineTo(x1, ay - half); g.arc(x1, ay, half, -Math.PI / 2, Math.PI / 2); g.lineTo(x0 - 10, ay + half); g.closePath(); g.fillStyle = 'rgba(22,48,68,.92)'; g.fill(); g.stroke(); g.restore();
        H.blob(14, ay, 22, '#3a5a8a', 0.9); draw.label(g, 'soma\n(nucleus)', 14, ay, { size: 9, col: '#cfe6ff' }); draw.label(g, 'axon terminal', x1 + 2, ay - half - 14, { size: 10, col: '#c9b4ee', bold: true, bg: true });
        // microtubule tracks with polarity
        lanes.forEach(y => { g.save(); g.strokeStyle = 'rgba(80,170,230,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.strokeStyle = 'rgba(160,220,255,.25)'; g.lineWidth = 1; g.setLineDash([2, 8]); g.beginPath(); g.moveTo(x0, y + 3); g.lineTo(x1, y + 3); g.stroke(); g.restore(); });
        draw.label(g, '\u2212', x0 - 2, lanes[0] - 9, { size: 13, col: '#ff9a6a', bold: true }); draw.label(g, '+', x1 + 2, lanes[0] - 9, { size: 13, col: '#7cb8ff', bold: true });
        // tau decorations and tangles
        const tauN = 26; g.save(); g.strokeStyle = S.tau > 0.5 ? 'rgba(255,120,120,.9)' : 'rgba(150,255,170,.55)'; g.lineWidth = 1; for (let i = 0; i < tauN; i++) { const x = x0 + 14 + i * (x1 - x0 - 28) / tauN, y = lanes[i % 4], k = i * 7.3; if (S.tau > 0.5 && i % 3 === 0) { H.blob(x, y + Math.sin(k) * 6, 3 + 6 * S.tau, '#a04040', 0.8); } else { g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + Math.sin(k) * 3, y - 9 * (1 - S.tau * 0.6)); g.stroke(); } } g.restore();
        // slow neurofilaments (not to scale)
        for (let i = 0; i < 5; i++) { const y = ay + (i - 2) * half * 0.4 + 4, off = ((t * 4 + i * 37) % (x1 - x0 - 40)); g.save(); g.strokeStyle = 'rgba(190,190,210,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + 6 + off, y); g.lineTo(x0 + 6 + off + 28, y); g.stroke(); g.restore(); }
        draw.label(g, 'neurofilaments (slow component, not to scale)', (x0 + x1) / 2, ay + half + 14, { size: 9.5, col: '#a8a8c0', bg: true });
        // toxin
        if (S.toxin && Math.random() < dt * 0.6 && cargos.filter(c => c.kind === 'tox').length < 6) addCargo('tox', 0.98);
        if (!S.toxin) for (let i = cargos.length - 1; i >= 0; i--) if (cargos[i].kind === 'tox') cargos.splice(i, 1);
        // cargo update
        cwT += dt * tl; if (cwT > 5) { cwT = 0; pFlux.push(tNow, { a: cntWin.a, r: cntWin.r }); cntWin = { a: 0, r: 0 }; }
        cargos.forEach(c => {
          const k = CK[c.kind], dirn = k.dir; let v = k.v * 1.0 * tl * pxPerUm / (x1 - x0); // fraction of axon per second
          if (dirn < 0 && S.dynMut) v *= 0.35; if (dirn > 0 && S.kifMut) v *= 0.55; v *= (1 - 0.8 * S.tau * (c.kind === 'mito' ? 1 : 0.7));
          c.pause -= dt; if (c.pause <= 0 && Math.random() < dt * (0.5 + 4 * S.tau)) c.pause = (0.4 + Math.random() * 1.2) * (1 + 4 * S.tau); const run = c.pause <= 0;
          if (run) c.x += dirn * v * dt; c.ph += dt;
          if (c.x > 1.02) { if (S.tau > 0.6 && Math.random() < 0.5) { c.x = 0.02; } else { cnt.a++; cntWin.a++; c.x = 0.02; } } if (c.x < -0.02) { cnt.r++; cntWin.r++; c.x = 1 - 0.02; if (c.kind === 'tox') c.dead = 1; }
        });
        for (let i = cargos.length - 1; i >= 0; i--) if (cargos[i].dead) cargos.splice(i, 1);
        cargos.forEach(c => {
          const k = CK[c.kind], x = x0 + c.x * (x1 - x0), y = lanes[c.lane] + (c.pause > 0 ? -2 : 0), m = k.dir > 0 ? '#7cb8ff' : '#ff9a6a'; if (x < x0 - 4 || x > x1 + 4) return;
          g.save(); g.strokeStyle = m; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 3 + Math.sin(c.ph * 6) * 2, y - k.r * 0.7); g.moveTo(x + 3, y); g.lineTo(x + 3 - Math.sin(c.ph * 6) * 2, y - k.r * 0.7); g.stroke(); g.restore();
          if (c.kind === 'mito') { g.save(); g.fillStyle = 'rgba(255,154,90,.6)'; g.strokeStyle = '#ffc89a'; g.beginPath(); g.ellipse(x, y - k.r - 2, k.r * 1.5, k.r * 0.8, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,230,200,.7)'; g.beginPath(); for (let q = -1; q <= 1; q++) { g.moveTo(x + q * 5, y - k.r - 7); g.lineTo(x + q * 5, y - k.r + 3); } g.stroke(); g.restore(); }
          else draw.vesicle(g, x, y - k.r - 2, k.r, k.c + '55', { dots: c.kind === 'svp' ? 3 : 1, t });
        });
        H.legend([['#ffe066', 'SVP (KIF1A/kinesin-3)'], ['#ff9a5a', 'mitochondria (Miro/Milton)'], ['#c8c8d8', 'mRNA granule'], ['#b48cff', 'signalling endosome (BDNF-TrkB)'], ['#6fd0ff', 'autophagosome'], ['#ff4a5a', 'toxin / virus'], ['#7cb8ff', 'kinesin'], ['#ff9a6a', 'dynein']], 8, sceneH - 38, W - 16);
        draw.label(g, 'running at ' + fmt(tl, 0) + '\u00d7 real time \u00b7 real cargo speed \u2248 1 \u00b5m/s \u00b7 scale ' + fmt(pxPerUm * 10, 0) + ' px = 10 \u00b5m', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', mono: true });
        draw.label(g, 'tracks: plus ends point to the terminal (axon: uniformly +distal)', 10, 30, { size: 10, align: 'left', col: '#7fb2c4' });
        g.fillStyle = '#9ad8ee'; g.fillRect(10, 40, pxPerUm * 10, 3);
      }
      /* ---------- C: fast vs slow pulse-chase ---------- */
      const LN = [{ n: 'Fast anterograde (organelles, SVPs): 200\u2013400 mm/day', v: 260, c: '#7cb8ff', dir: 1, w: 0.05 }, { n: 'Fast retrograde (endosomes, lysosomes): ~150 mm/day', v: 150, c: '#ff9a6a', dir: -1, w: 0.05 }, { n: 'Slow component b (actin, clathrin, enolase): 2\u20138 mm/day', v: 5, c: '#7cffc9', dir: 1, w: 0.3 }, { n: 'Slow component a (neurofilaments, tubulin): 0.2\u20131 mm/day', v: 0.5, c: '#ffd24a', dir: 1, w: 0.4 }, { n: 'Regenerating axon tip: 1\u20133 mm/day', v: 2, c: '#ff6bd8', dir: 1, w: 0.1 }];
      function drawChase(t, dt) {
        const { W, sceneH } = L, x0 = 14, x1 = W - 14, lw = x1 - x0, lh = Math.min(44, (sceneH - 60) / LN.length), d = S.days; let y = 34;
        draw.label(g, 'Radiolabel pulse into the soma at day 0 (Droz & Leblond, 1963): where is the wave front at day ' + fmt(d, 1) + '?', 10, 14, { size: 11, align: 'left', col: '#9ad8ee', bold: true });
        LN.forEach(ln => {
          const dist = Math.min(1000, ln.v * d), fr = dist / 1000; draw.label(g, ln.n, x0, y, { size: W < 560 ? 9 : 10.5, align: 'left', col: ln.c, bold: true }); const by = y + 14, bh = lh * 0.42;
          g.save(); g.fillStyle = 'rgba(20,50,70,.8)'; draw.roundRect(g, x0, by, lw, bh, 4); g.fill(); const wd = Math.max(6, lw * ln.w * Math.min(1, 0.2 + d / 30)), fx = ln.dir > 0 ? x0 + fr * lw : x1 - fr * lw, a = fx - (ln.dir > 0 ? wd : -wd); const gr = g.createLinearGradient(a, 0, fx, 0); gr.addColorStop(0, ln.c + '00'); gr.addColorStop(1, ln.c); g.fillStyle = gr; g.fillRect(Math.min(a, fx), by, Math.abs(fx - a), bh); g.restore(); H.dot(fx, by + bh / 2, 4.5, ln.c);
          draw.label(g, fmt(dist, dist < 10 ? 1 : 0) + ' mm', fx + (ln.dir > 0 ? (fr > 0.85 ? -8 : 8) : (fr > 0.85 ? 8 : -8)), by + bh + 8, { size: 9.5, mono: true, col: ln.c, align: ln.dir > 0 ? (fr > 0.85 ? 'right' : 'left') : (fr > 0.85 ? 'left' : 'right') }); y += lh + 8;
        });
        draw.label(g, 'soma (0 mm)', x0, sceneH - 12, { size: 9.5, align: 'left', col: '#7fb2c4', mono: true }); draw.label(g, '1000 mm (sciatic nerve to the foot)', x1, sceneH - 12, { size: 9.5, align: 'right', col: '#7fb2c4', mono: true });
        if (S.play) { S.days = Math.min(60, S.days + dt * S.daysPerS); sDays.set(S.days, true); if (S.days >= 60) { S.play = false; tPlay.set(false, true); } }
      }
      function drawChasePlot(x, y, w, h) {
        const A = H.axes(x, y, w, h, { xmin: -1, xmax: 1.8, ymin: -1, ymax: 3.2, xt: [-1, 0, 1], yt: [-1, 0, 1, 2, 3], xfmt: v => fmt(Math.pow(10, v), v < 0 ? 1 : 0), yfmt: v => fmt(Math.pow(10, v), v < 0 ? 1 : 0), xl: 'days after pulse (log)', yl: 'distance (mm, log)', title: 'Front position = v \u00b7 t: three orders of magnitude' });
        LN.forEach(ln => { const pts = []; for (let lx = -1; lx <= 1.8; lx += 0.1) { const dst = ln.v * Math.pow(10, lx); if (dst > 1000) { pts.push([lx, 3]); break; } pts.push([lx, Math.log10(dst)]); } H.line(pts, A.X, A.Y, ln.c, 2); const d = Math.max(S.days, 0.1); const ds = Math.min(1000, ln.v * d); H.dot(A.X(Math.log10(d)), A.Y(Math.log10(Math.max(ds, 0.1))), 3.5, ln.c); });
        H.hline(A, 3, '#6a8a98', '1 m', true);
      }
      /* ---------- D: cross-section ---------- */
      const pts = []; { let seed = 7; const rd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let tries = 0; while (pts.length < 90 && tries++ < 5000) { const r = Math.sqrt(rd()) * 0.92, a = rd() * TAU, p = [r * Math.cos(a), r * Math.sin(a)]; if (pts.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.085)) pts.push(p); } }
      function drawXsec(t, dt) {
        const { W, sceneH } = L, cx = W * (L.big ? 0.42 : 0.5), cy = sceneH * 0.5, nf = S.nfp, rNm = S.dend ? 600 : 250 + 450 * nf, kk = clamp(sceneH * 0.44 / rNm, 0.1, 0.5), R = rNm * kk;
        // membrane and cortical actin / spectrin
        g.save(); g.fillStyle = 'rgba(22,52,72,.95)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,176,74,.55)'; g.lineWidth = Math.max(1, 7 * kk); g.setLineDash([Math.max(2, 7 * kk) * 3, Math.max(2, 7 * kk) * 2]); g.beginPath(); g.arc(cx, cy, R - 7 * kk * 1.8, 0, TAU); g.stroke(); g.restore();
        const nMT = S.dend ? 9 : 12, nNF = S.dend ? 8 : 6 + Math.round(70 * nf), arms = clamp(0.25 + nf, 0.25, 1.25);
        const place = i => [cx + pts[i][0] * (R - 20 * kk), cy + pts[i][1] * (R - 20 * kk)];
        // tau cross-bridges (axon 20 nm) / MAP2 arms (dendrite 65 nm)
        g.save(); g.strokeStyle = S.dend ? 'rgba(120,200,255,.7)' : 'rgba(150,255,170,.6)'; g.lineWidth = Math.max(1, 1.6 * kk * 3); for (let i = 0; i < nMT; i++) for (let j = i + 1; j < nMT; j++) { const a = place(i), b = place(j), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < (S.dend ? 160 : 90) * kk * 1.8) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } } g.restore();
        // neurofilaments with sidearms
        for (let i = nMT; i < nMT + nNF && i < pts.length; i++) { const p = place(i); g.save(); g.strokeStyle = 'rgba(210,210,230,' + (0.25 + 0.4 * nf) + ')'; g.lineWidth = 1; for (let s2 = 0; s2 < 6; s2++) { const a = s2 / 6 * TAU + i; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(a) * 24 * kk * arms * 2, p[1] + Math.sin(a) * 24 * kk * arms * 2); g.stroke(); } g.restore(); H.blob(p[0], p[1], Math.max(1.6, 5 * kk), '#d0d0e8'); }
        // microtubules (13 protofilaments ring)
        for (let i = 0; i < nMT; i++) { const p = place(i), r = Math.max(3, 12.5 * kk * 1.5); g.save(); g.strokeStyle = '#59a6e0'; g.lineWidth = Math.max(1.5, 4 * kk); g.fillStyle = 'rgba(8,30,50,.8)'; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#9ad0ff'; for (let q = 0; q < 13; q++) { const a = q / 13 * TAU; g.beginPath(); g.arc(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, Math.max(.8, r * 0.1), 0, TAU); g.fill(); } g.restore(); if (S.dend) draw.label(g, i % 2 ? '+' : '\u2212', p[0], p[1], { size: 9, col: i % 2 ? '#7cb8ff' : '#ff9a6a', bold: true }); }
        // mitochondrion and ER
        g.save(); g.fillStyle = 'rgba(255,154,90,.55)'; g.strokeStyle = '#ffc89a'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx + R * 0.5, cy - R * 0.45, R * 0.18, R * 0.11, 0.6, 0, TAU); g.fill(); g.stroke(); g.restore();
        // size annotations
        const dUm = rNm * 2 / 1000; draw.label(g, S.dend ? 'dendrite ~ ' + fmt(dUm, 1) + ' \u00b5m \u00b7 mixed MT polarity' : 'axon \u2300 ' + fmt(dUm, 2) + ' \u00b5m (NF count sets calibre)', cx, cy + R + 16, { size: 11, col: '#9ad8ee', bold: true, bg: true });
        const lx = L.big ? Math.min(W - 330, cx + R + 20) : 10, ly0 = L.big ? 40 : sceneH - 100; const items = [['#59a6e0', 'microtubule 25 nm (13 protofilaments), \u03b1/\u03b2-tubulin'], ['#d0d0e8', 'neurofilament 10 nm (NF-L, NF-M, NF-H); sidearms = tail domains'], ['#ffb04a', 'cortical actin 7 nm / spectrin periodic skeleton (~190 nm)'], [S.dend ? '#78c8ff' : '#96ffaa', S.dend ? 'MAP2 (long arms, ~65 nm spacing)' : 'tau (cross-bridges, ~20 nm spacing)'], ['#ff9a5a', 'mitochondrion']];
        if (L.big) { let yy = ly0; items.forEach(it => { H.dot(lx, yy, 4, it[0]); draw.label(g, it[1], lx + 10, yy, { size: 10, align: 'left', col: '#b8d8e4' }); yy += 20; }); draw.label(g, 'NF number: ' + nNF + '   MT number: ' + nMT, lx, yy + 6, { size: 10.5, align: 'left', col: '#ffd24a', mono: true }); }
        else H.legend(items.map(i => [i[0], i[1].split(' ')[0] + ' ' + i[1].split(' ')[1]]), 8, sceneH - 12, W - 16);
        draw.label(g, S.dend ? 'DENDRITE' : 'AXON (cross-section, TEM-like)', 10, 14, { size: 11, align: 'left', col: S.dend ? '#7fd0f0' : '#c9b4ee', bold: true });
      }
      function drawCaliberPlot(x, y, w, h) {
        const A = H.axes(x, y, w, h, { xmin: 0, xmax: 2, ymin: 0, ymax: 14, xt: [0, 0.5, 1, 1.5, 2], yt: [0, 5, 10], xl: 'axon diameter (\u00b5m)', yl: 'velocity (m/s)', title: 'Conduction velocity vs calibre' });
        const my = [], un = []; for (let d = 0.1; d <= 2; d += 0.1) { my.push([d, 6 * d * 1.4]); un.push([d, 1.7 * Math.sqrt(d)]); } H.line(my.filter(p => p[1] < 14), A.X, A.Y, '#7cb8ff', 2); H.line(un, A.X, A.Y, '#ffb04a', 2);
        draw.label(g, 'myelinated (\u2248 6 \u00d7 total diameter)', A.X(0.15), A.Y(12.6), { size: 9.5, align: 'left', col: '#7cb8ff' }); draw.label(g, 'unmyelinated (\u221d \u221ad)', A.X(1.1), A.Y(3.2), { size: 9.5, align: 'left', col: '#ffb04a' });
        const d = (S.dend ? 1.2 : (250 + 450 * S.nfp) * 2 / 1000); H.vline(A, clamp(d, 0, 2), '#ffd24a', fmt(d, 2) + ' \u00b5m');
      }
      /* ---------- E: Wallerian degeneration ---------- */
      const WA = (h, wl) => { const tn = wl ? 18 : 1.6, nm = Math.exp(-h / tn), nad = 0.08 + 0.92 * nm, sarm = clamp((0.6 - nad) / 0.6, 0, 1) * (wl ? 0.35 : 1), frag = wl ? clamp((h - 60) / 12, 0, 1) : clamp((h - 22) / 8, 0, 1); return { nm, nad, sarm, frag }; };
      function drawWall(t, dt) {
        const { W, sceneH } = L, h = S.hrs, w = WA(h, S.wlds), x0 = 20, x1 = W - 20, ay = sceneH * 0.34, cut = W * 0.42, hf = 14;
        draw.label(g, 'Axon transected at the dashed line; the distal stump is cut off from soma-synthesised NMNAT2 (t\u00bd \u2248 1\u20132 h)', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', bold: true });
        g.save(); g.strokeStyle = '#a78bd0'; g.lineWidth = hf; g.lineCap = 'round'; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(x0, ay); g.lineTo(cut - 6, ay); g.stroke(); g.restore();
        // distal stump: beads as fragmentation increases
        g.save(); const nb = 12; for (let i = 0; i < nb; i++) { const xa = cut + 6 + i * (x1 - cut - 12) / nb, xb = cut + 6 + (i + 1) * (x1 - cut - 12) / nb, gap = w.frag * 7, bead = 1 + (0.6 * w.frag); g.fillStyle = w.frag > 0.05 ? 'rgba(167,139,208,' + (0.85 - 0.5 * w.frag) + ')' : 'rgba(167,139,208,.85)'; draw.roundRect(g, xa + gap, ay - hf / 2 * bead, Math.max(2, xb - xa - 2 * gap), hf * bead, 6); g.fill(); } g.restore();
        g.save(); g.strokeStyle = '#ff6b6b'; g.setLineDash([5, 4]); g.lineWidth = 2; g.beginPath(); g.moveTo(cut, ay - 34); g.lineTo(cut, ay + 34); g.stroke(); g.restore();
        draw.label(g, 'proximal (to soma)', x0, ay - 28, { size: 10, align: 'left', col: '#c9b4ee' }); draw.label(g, 'distal stump', x1, ay - 28, { size: 10, align: 'right', col: '#c9b4ee' });
        draw.label(g, w.frag > 0.6 ? 'fragmented, phagocytosed by Schwann cells / macrophages' : w.frag > 0.05 ? 'beading and granular disintegration' : h < 1 ? 'intact' : 'intact (latent phase)', (cut + x1) / 2, ay + 32, { size: 10.5, col: w.frag > 0.05 ? '#ff8a8a' : '#9ad8ee', bold: true, bg: true });
        // bars
        const rows = [['NMNAT2 (survival factor)', w.nm, '#39e1ff'], ['NAD\u207a level', w.nad, '#7cffc9'], ['SARM1 activation (NADase)', w.sarm, '#ff6b6b'], ['Ca\u00b2\u207a influx and calpain', clamp(w.frag * 1.2 + w.sarm * 0.3, 0, 1), '#ffb04a'], ['Axon integrity', 1 - w.frag, '#b48cff']]; let yy = ay + 62;
        const rh = Math.min(24, (sceneH - yy - 30) / rows.length); rows.forEach(r => { draw.label(g, r[0], 10, yy + rh / 2, { size: 10.5, align: 'left', col: '#b8d8e4' }); const bx = Math.min(210, W * 0.45), bw = W - bx - 16; g.fillStyle = 'rgba(57,225,255,.1)'; g.fillRect(bx, yy + 3, bw, rh - 6); g.fillStyle = r[2]; g.fillRect(bx, yy + 3, bw * clamp(r[1], 0, 1), rh - 6); yy += rh; });
        draw.label(g, 'time after axotomy: ' + fmt(h, 1) + ' h' + (S.wlds ? '   (WldS: NMNAT1 chimera delays degeneration ~10-fold)' : ''), 10, sceneH - 12, { size: 10.5, align: 'left', col: '#ffd24a', mono: true });
      }
      function drawWallPlot(x, y, w, h) {
        const A = H.axes(x, y, w, h, { xmin: 0, xmax: 72, ymin: 0, ymax: 1.05, xt: [0, 12, 24, 36, 48, 60, 72], yt: [0, 0.5, 1], xl: 'hours after axotomy', yl: 'level', title: 'NMNAT2 \u2192 NAD\u207a \u2192 SARM1 \u2192 fragmentation' });
        [['nm', '#39e1ff'], ['nad', '#7cffc9'], ['sarm', '#ff6b6b'], ['frag', '#b48cff']].forEach(q => { const p = []; for (let hr = 0; hr <= 72; hr += 1) p.push([hr, WA(hr, S.wlds)[q[0]]]); H.line(p, A.X, A.Y, q[1], 1.8, q[0] === 'frag' ? [4, 3] : null); }); H.vline(A, S.hrs, '#ffd24a');
        H.legend([['#39e1ff', 'NMNAT2'], ['#7cffc9', 'NAD\u207a'], ['#ff6b6b', 'SARM1 active'], ['#b48cff', 'fragmentation']], A.px + 6, A.py + 8, A.pw - 8);
      }
      function drawFV(x, y, w, h) {
        const m = MOT[S.motor], A = H.axes(x, y, w, h, { xmin: 0, xmax: 8, ymin: -50, ymax: 900, xt: [0, 2, 4, 6, 8], yt: [0, 200, 400, 600, 800], xl: 'opposing load (pN)', yl: 'velocity (nm/s)', title: 'Force\u2013velocity: ' + m.name });
        const save = S.load, pts = []; for (let F = 0; F <= 8.001; F += 0.2) { S.load = F; const r = rates(); pts.push([F, (r.kf - r.kb) * 8]); } S.load = save; H.line(pts, A.X, A.Y, m.col, 2.2); H.hline(A, 0, '#6a8a98'); H.vline(A, m.Fs, '#ff8a8a', 'stall ~' + m.Fs + ' pN'); const r = rates(); H.dot(A.X(S.load), A.Y(clamp((r.kf - r.kb) * 8, -50, 900)), 4.5, '#ffd24a');
      }
      /* ---------- text, steps, frame ---------- */
      ctx.text(`<p><b>Why transport?</b> A motor neuron axon can be 1 m long and holds &gt; 99 % of the cell volume, but proteins, lipids and mRNA are made mainly in the soma. Organelles and proteins ride on <b>microtubules</b> (25 nm tubes of \u03b1/\u03b2-tubulin heterodimers, 8 nm repeat, 13 protofilaments). In axons all microtubules have their <b>plus end distal</b>, so <b>kinesins</b> (KIF5/kinesin-1, KIF1A) move anterograde and <b>cytoplasmic dynein\u20131 with dynactin and an adaptor</b> (BICD2, HOOK, NDEL1) moves retrograde. Dendrites have mixed polarity and MAP2 instead of tau.</p>
<p><b>Kinesin-1 stepping (stochastic simulation).</b> Two heads walk hand-over-hand: each step is 8 nm of centre-of-mass movement (a 16 nm head swing) and hydrolyses one ATP. The simulation draws exponential dwell times:</p>
<p class="eq">k<sub>f</sub> = k<sub>0</sub>[ATP]/([ATP]+K<sub>m</sub>) \u00b7 e<sup>\u2212\u03b8F\u03b4/kT</sup>,  k<sub>b</sub> = k<sub>0</sub> e<sup>\u2212F<sub>s</sub>\u03b4/kT</sup> e<sup>(1\u2212\u03b8)F\u03b4/kT</sup>,  v = \u03b4 (k<sub>f</sub> \u2212 k<sub>b</sub>)</p>
<p>with k<sub>0</sub> \u2248 100 s\u207b\u00b9, K<sub>m</sub> \u2248 50 \u00b5M, \u03b4 = 8 nm, kT = 4.1 pN nm and stall force F<sub>s</sub> \u2248 6 pN (Svoboda &amp; Block 1994): v \u2248 800 nm/s at saturating ATP, falling steeply near stall. Dynein\u2013dynactin\u2013BICD2 is slower to stall (\u2248 3 pN here, simplified: real dynein takes variable 8\u201332 nm steps). The probability of detaching per step sets the <b>run length</b> (\u2248 1 \u00b5m for kinesin-1 in vitro; tau decorating the lattice shortens it).</p>
<p><b>Fast and slow transport.</b> Fast anterograde (membrane organelles, SVPs, mitochondria) \u2248 1\u20135 \u00b5m/s \u2248 100\u2013400 mm/day; fast retrograde (endosomes, lysosomes, signalling endosomes carrying NGF\u2013TrkA / BDNF\u2013TrkB) \u2248 1 \u00b5m/s. <b>Slow transport</b> moves cytoskeletal proteins as stop-and-go cargo: slow component a (neurofilaments, tubulin) 0.2\u20131 mm/day, slow component b (actin, clathrin, glycolytic enzymes, CaMKII) 2\u20138 mm/day; the average rate is low because cargo spends most of the time paused. Regenerating axons advance at the slow-component rate (\u2248 1\u20133 mm/day).</p>
<p><b>Cytoskeleton.</b> Microtubules (dynamic instability, GTP cap), actin (7 nm; growth cones, spines, a periodic ~190 nm spectrin\u2013actin skeleton in axons), neurofilaments (10 nm intermediate filaments, NF-L/M/H; their phosphorylated sidearms set spacing and axon calibre, which in turn sets conduction velocity). The axon initial segment (ankyrin-G, \u03b2IV-spectrin) acts as a diffusion and transport filter. PSD scaffolds: PSD-95, Homer, Shank, SynGAP; presynaptic active zone: bassoon, piccolo, RIM, Munc13.</p>
<p><b>Wallerian degeneration.</b> After axotomy the distal stump loses the short-lived survival factor NMNAT2 (t\u00bd 1\u20132 h), NAD\u207a falls, <b>SARM1</b> (a TIR-domain NADase) is activated, Ca\u00b2\u207a enters, calpains act and the axon fragments after ~24 h (rodent; longer in humans). WldS (an NMNAT1 fusion) delays this ~10-fold.</p>
<div class="clin"><b>Clinical.</b> <b>Tau</b> (MAPT) hyperphosphorylation detaches it from microtubules and forms neurofibrillary tangles in Alzheimer disease and tauopathies, impairing transport (axonal swellings, synapse loss). <b>KIF5A</b> mutations cause hereditary spastic paraplegia (SPG10) and ALS; <b>KIF1A</b> mutations cause hereditary spastic paraplegia and NESCIS; <b>DYNC1H1</b> mutations cause Charcot-Marie-Tooth 2O and spinal muscular atrophy with lower-extremity predominance; <b>KIF1B\u03b2/MFN2</b> and <b>GDAP1</b> cause CMT2. Rabies virus, herpes simplex/varicella zoster and <b>tetanus toxin</b> hijack dynein (retrograde) to reach the CNS; tetanus toxin acts on inhibitory interneurons (spastic paralysis) whereas botulinum toxin stays at the neuromuscular junction (flaccid paralysis). <b>Vincristine and paclitaxel</b> disrupt microtubules and cause peripheral neuropathy; <b>colchicine</b> blocks fast transport. Huntingtin, SOD1 and TDP-43 pathology also impair transport.</div>`);
      const goV = v => { S.view = v; sView.set(v, true); };
      stepsC = ctx.steps([
        { t: 'The neuronal cytoskeleton', d: 'Cross-section of an axon (TEM-like): <b>microtubules</b> (25 nm, ring of 13 protofilaments; plus end distal), <b>neurofilaments</b> (10 nm; 10\u201370 per section; NF-H/M tails radiate as sidearms), <b>actin</b> cortex (7 nm filaments; periodic spectrin rings every ~190 nm), tau bridges (~20 nm spacing) and mitochondria. The number of neurofilaments sets calibre; toggle <i>Dendrite</i> to see sparse MAP2-bridged microtubules of mixed polarity.', enter() { goV('xsec'); S.dend = false; tDen.set(false, true); } },
        { t: 'Neurofilaments set calibre and speed', d: 'Raising neurofilament phosphorylation (KSP repeats in NF-M/NF-H tails) pushes sidearms apart and recruits more neurofilaments: the axon swells from ~0.5 to ~1.4 \u00b5m. Conduction velocity scales ~\u221d diameter in myelinated axons (\u2248 6 m/s per \u00b5m total fibre diameter) and \u221d \u221ad in unmyelinated ones (lower plot): wide axons conduct faster. Neurofilament accumulations occur in ALS and CMT2E (NEFL).', enter() { goV('xsec'); S.dend = false; tDen.set(false, true); S.nfp = 0.9; sNF.set(0.9, true); } },
        { t: 'Polarity and the highway system', d: 'Axon with four microtubule tracks: minus ends toward the soma (\u2212), plus ends toward the terminal (+). <b>Kinesin-1/3 (blue legs)</b> carry synaptic-vesicle precursors (KIF1A), mitochondria (Miro/Milton adaptors) and mRNA granules outward; <b>dynein (orange legs)</b> carries BDNF\u2013TrkB signalling endosomes and autophagosomes inward at ~1 \u00b5m/s. Movement is saltatory (run, pause, run). The animation runs at the stated multiple of real time.', enter() { goV('axon'); S.tau = 0; sTau.set(0, true); S.dynMut = false; tDyn.set(false, true); S.kifMut = false; tKif.set(false, true); S.toxin = false; tTox.set(false, true); S.speed = 0.08; sSpeed.set(0.08, true); } },
        { t: 'Kinesin-1 walks hand-over-hand', d: 'Zoom in 10\u2075\u00d7: a kinesin-1 dimer on one protofilament. <b>Both heads bound</b>: the front head is nucleotide-free (strong binding), the rear head holds ADP\u00b7Pi. ATP binds the front head \u2192 <b>neck-linker docks</b> and throws the rear head forward by 16 nm (net 8 nm); the new rear head hydrolyses ATP and releases Pi, so the heads alternate. One ATP per 8 nm step. Each dwell time is exponentially distributed (stochastic stepping, plot).', enter() { goV('step'); S.motor = 'kin'; sMot.set('kin', true); S.atp = 1000; sATP.set(1000, true); S.load = 0; sLoad.set(0, true); pos = 0; cam = 0; stepsN = 0; runs = []; pPos.clear(); S.speed = 0.08; sSpeed.set(0.08, true); } },
        { t: 'ATP and load set the speed', d: 'At 1 mM ATP kinesin steps ~100 times per second (v \u2248 0.8 \u00b5m/s); reduce [ATP] below K<sub>m</sub> \u2248 50 \u00b5M and dwell times lengthen (Michaelis\u2013Menten). Apply an opposing optical-trap load: velocity is nearly constant to ~4 pN, then collapses; at the <b>stall force \u2248 6 pN</b> forward and backward steps balance (lower plot, force\u2013velocity curve). Set a load of 5.5 pN to see back-steps appear.', enter() { goV('step'); S.motor = 'kin'; sMot.set('kin', true); S.atp = 40; sATP.set(40, true); S.load = 5.5; sLoad.set(5.5, true); S.speed = 0.5; sSpeed.set(0.5, true); pos = 0; cam = 0; stepsN = 0; pPos.clear(); } },
        { t: 'Dynein\u2013dynactin goes the other way', d: 'Cytoplasmic dynein-1 is a huge AAA+ motor (~1.4 MDa dimer). It is autoinhibited alone and becomes <b>processive only when bound to dynactin and an adaptor</b> (BICD2, HOOK3, Ninein-like), which also recruit Lis1/NDEL1. It steps toward the <b>minus end</b>, ~8 nm steps (variable 8\u201324 nm in practice), stall \u2248 3 pN per complex. Teams of motors carry large cargo; DYNC1H1 mutations (try the toggle in the axon view) slow retrograde flux and cause neuropathy.', enter() { goV('step'); S.motor = 'dyn'; sMot.set('dyn', true); S.atp = 1000; sATP.set(1000, true); S.load = 0; sLoad.set(0, true); pos = 0; cam = 0; stepsN = 0; pPos.clear(); S.speed = 0.08; sSpeed.set(0.08, true); } },
        { t: 'Fast versus slow transport', d: 'Pulse\u2013chase autoradiography (Droz &amp; Leblond; Lasek): inject <sup>3</sup>H-leucine near the soma and track the wave front. <b>Fast</b> organelle transport reaches a 1 m axon in ~4 days; <b>slow component b</b> (2\u20138 mm/day) takes months; <b>slow component a</b> (neurofilaments, tubulin; 0.2\u20131 mm/day) takes years. Slow transport is the same motors but with long pauses (stop-and-go). Press Auto-advance and watch the lanes; the lower plot is log\u2013log.', enter() { goV('chase'); S.days = 0; sDays.set(0, true); S.play = true; tPlay.set(true, true); S.daysPerS = 3; } },
        { t: 'Tau and traffic jams', d: 'Tau normally binds the microtubule lattice (green ticks) at the tubulin groove and stabilises it. In Alzheimer disease tau becomes <b>hyperphosphorylated</b> (GSK3\u03b2, CDK5, MARK), detaches, and aggregates into tangles (red blobs). Free tau on the lattice is an obstacle that detaches kinesin (shorter runs, here +5 %/step per unit coverage); cargo pauses grow, mitochondria and SVPs fail to reach synapses, and axonal swellings form. Slide tau up and watch the anterograde arrivals fall in the flux plot.', enter() { goV('axon'); S.tau = 0.8; sTau.set(0.8, true); S.speed = 0.08; sSpeed.set(0.08, true); } },
        { t: 'Disease mutations and hijackers', d: 'KIF5A (HSP/ALS) and DYNC1H1 (CMT2O, SMA-LED) mutations slow anterograde or retrograde flux. <b>Rabies virus and tetanus toxin</b> bind receptors at the terminal (NCAM/p75/nAChR; polysialogangliosides/SV2) and are carried retrograde in signalling-endosome-like carriers (red) to the soma and then transsynaptically into the CNS. Toggle the toxin and mutations and read the flux plot.', enter() { goV('axon'); S.tau = 0; sTau.set(0, true); S.toxin = true; tTox.set(true, true); S.dynMut = true; tDyn.set(true, true); } },
        { t: 'Wallerian degeneration', d: 'Cut the axon: the distal stump keeps conducting for ~1 day, then dies by an <b>active programme</b>. Without axonal transport of <b>NMNAT2</b> (t\u00bd 1\u20132 h) NAD\u207a collapses, <b>SARM1</b> (TIR-domain NADase) is activated, producing cADPR, Ca\u00b2\u207a influx and calpain activation, and the stump fragments at ~24 h (mouse). The slow-Wallerian mutant <b>WldS</b> (NMNAT1 fusion) or loss of SARM1 preserves axons ~10-fold longer. Drag the time slider. Regrowth then proceeds at 1\u20133 mm/day.', enter() { goV('wall'); S.hrs = 0; sHrs.set(0, true); S.wlds = false; tWld.set(false, true); } }
      ]);
      return {
        frame(dt, t) {
          tNow = t; if (!L || L.key !== ctx.W() + 'x' + ctx.H()) lay(); const { W, H: Ht, sceneH } = L;
          advanceSim(dt); pushAcc += dt; if (pushAcc > 0.02) { pushAcc = 0; pPos.push(simT, { x: pos }); }
          pPos.set('win', clamp(240 / Math.max(Math.abs(rates().kf - rates().kb) * 8, 20), 0.15, 8));
          if (S.view === 'step') drawStep(t, dt); else if (S.view === 'axon') drawAxon(t, dt); else if (S.view === 'chase') drawChase(t, dt); else if (S.view === 'xsec') drawXsec(t, dt); else drawWall(t, dt);
          const y = sceneH + 4, h = Ht - y - 4;
          if (S.view === 'step') { const w1 = W >= 760 ? W * 0.55 : W - 12; if (W >= 760) { pPos.draw(g, 6, y, w1 - 6, h); drawFV(w1 + 2, y, W - w1 - 8, h); } else if (h > 200) { pPos.draw(g, 6, y, W - 12, h / 2 - 3); drawFV(6, y + h / 2 + 3, W - 12, h / 2 - 3); } else pPos.draw(g, 6, y, W - 12, h); }
          else if (S.view === 'axon') pFlux.draw(g, 6, y, W - 12, h); else if (S.view === 'chase') drawChasePlot(6, y, W - 12, h); else if (S.view === 'xsec') drawCaliberPlot(6, y, W - 12, h); else drawWallPlot(6, y, W - 12, h);
          const r = rates(); rV.set(fmt((r.kf - r.kb) * 8, 0) + ' nm/s'); rS.set(Math.abs(stepsN) + ' / ' + backs); const mr = runs.length ? runs.reduce((a, b) => a + b, 0) / runs.length / 1000 : null; rR.set(mr == null ? 'n/a (no detachment yet) ' : fmt(mr, 2) + ' \u00b5m (' + runs.length + ' runs)'); rX.set(fmt(r.kf, 1) + ' / ' + fmt(r.kb, 2) + ' s\u207b\u00b9'); rE.set(Math.abs(stepsN) + ' ATP');
        }, resize() { lay(); }
      };
    }
  });

  /* =========================================================== 3. Neurodevelopment =========================================================== */
  CELL.register({
    id: 'develop', group: 'Cell biology of neurons', title: 'Neurodevelopment: guidance, trophic support, wiring', level: 'core',
    summary: 'Growth-cone chemotaxis simulation, midline crossing (netrin/DCC, Slit/Robo), ephrin/Eph topographic maps, neurotrophin-dependent survival, activity-dependent refinement and neurexin\u2013neuroligin synaptogenesis.',
    refs: ['Kandel 6e ch.52-55', 'Purves 6e ch.22-23', 'Bear 4e ch.23', 'Sperry 1963', 'Levi-Montalcini 1987', 'Song & Poo 1998', 'Cheng et al. 1995 (ephrin-A)'],
    build(ctx) {
      const { g, ui, draw, util } = ctx, H = mkH(ctx), fmt = util.fmt, clamp = util.clamp, lerp = util.lerp, rnd = util.rand;
      const S = { view: 'cone', speed: 1, grad: 0.5, camp: 0.8, unc5: false, sema: false, kd: 0.5, slitKO: false, robo3KO: false, dccKO: false, epha: 1, steep: 1, blockAct: false, ephKI: false, ngf: 0.5, antiNGF: false, baxKO: false, p75: false, corr: 0, ttx: false, mature: 0 };
      let tNow = 0, stepsC = null, L = null;
      const lay = () => { const W = ctx.W(), Ht = ctx.H(); L = { W, H: Ht, sceneH: Math.round(Ht * (Ht >= 700 ? 0.58 : Ht >= 460 ? 0.58 : 0.62)), key: W + 'x' + Ht, big: W >= 560 }; };
      /* ---------- controls ---------- */
      const sView = ui.select('Scene', [['cone', 'Growth cone chemotaxis'], ['mid', 'Midline crossing (commissural axons)'], ['map', 'Ephrin/Eph retinotectal map'], ['ngf', 'Neurotrophin survival (NGF)'], ['ref', 'Activity-dependent refinement'], ['syn', 'Synaptogenesis']], S.view, v => { S.view = v; });
      ui.heading('Growth cone and midline');
      const sGrad = ui.slider('Gradient steepness (1/\u03bb)', 0.1, 1, 0.05, S.grad, v => S.grad = v, '');
      const sCamp = ui.slider('cAMP / cGMP ratio (netrin switch)', 0, 1, 0.05, S.camp, v => S.camp = v, '');
      const tUnc = ui.toggle('UNC5 co-expressed (repulsion)', false, v => { S.unc5 = v; resetCone(); }), tSema = ui.toggle('Semaphorin-3A source', false, v => { S.sema = v; resetCone(); });
      const tDcc = ui.toggle('DCC knock-out', false, v => { S.dccKO = v; resetMid(); }), tRobo3 = ui.toggle('Robo3 knock-out', false, v => { S.robo3KO = v; resetMid(); }), tSlit = ui.toggle('Slit1/2 knock-out', false, v => { S.slitKO = v; resetMid(); });
      ui.button('Restart axons', () => { resetCone(); resetMid(); });
      ui.heading('Topographic map');
      const sEph = ui.slider('EphA receptor level (retina)', 0.3, 2, 0.05, S.epha, v => S.epha = v, '\u00d7'), sSteep = ui.slider('Ephrin-A gradient steepness', 0.4, 2, 0.05, S.steep, v => S.steep = v, '\u00d7');
      const tKI = ui.toggle('Isl2-EphA3 knock-in (half the RGCs)', false, v => S.ephKI = v), tBlock = ui.toggle('Block retinal waves (TTX)', false, v => { S.blockAct = v; S.ttx = v; });
      ui.heading('Neurotrophins');
      const sNGF = ui.slider('Target NGF supply', 0.1, 1, 0.02, S.ngf, v => S.ngf = v, 'rel.');
      const tAnti = ui.toggle('Anti-NGF antiserum', false, v => S.antiNGF = v), tBax = ui.toggle('Bax knock-out', false, v => S.baxKO = v), tP75 = ui.toggle('proNGF / p75NTR death signal', false, v => S.p75 = v);
      ui.button('Restart neuron pool', () => resetNGF());
      ui.heading('Refinement and synapses');
      const sCorr = ui.slider('Between-eye activity correlation', 0, 1, 0.05, S.corr, v => S.corr = v, '');
      ui.button('Restart refinement', () => resetRef());
      const sMat = ui.slider('Synapse maturation', 0, 1, 0.01, S.mature, v => S.mature = v, '');
      ui.heading('Speed');
      const sSpd = ui.slider('Simulation speed', 0.2, 6, 0.1, S.speed, v => S.speed = v, '\u00d7');
      const rA = ui.readout('Readout 1'), rB = ui.readout('Readout 2'), rC = ui.readout('Readout 3');
      /* ---------- 1. growth cone ---------- */
      const cone = { x: 0, y: 0, th: 0, trail: [], old: [], t: 0, done: 0, asym: 0, dist: 0 };
      const srcPos = () => ({ x: L.W * 0.82, y: L.sceneH * 0.2 }), semaPos = () => ({ x: L.W * 0.2, y: L.sceneH * 0.62 });
      const lam = () => 60 + 260 * (1 - S.grad);
      const conc = (x, y) => { const s = srcPos(); return Math.exp(-Math.hypot(x - s.x, y - s.y) / lam()); };
      const semaC = (x, y) => { const s = semaPos(); return Math.exp(-Math.hypot(x - s.x, y - s.y) / 120); };
      const pCone = ctx.plot({ title: 'Receptor occupancy asymmetry across the cone', series: [{ key: 'a', label: '\u0394occ', col: '#39e1ff', w: 2 }, { key: 'h', label: 'heading/100', col: '#ffb04a', w: 1.5 }], yUnit: '% / deg\u00b7', xUnit: 's', win: 30, yMin: -40, yMax: 60, decimals: 0 });
      function resetCone() { if (!L) return; if (cone.trail.length > 10) cone.old.push(cone.trail.slice()); if (cone.old.length > 3) cone.old.shift(); cone.x = L.W * 0.14; cone.y = L.sceneH * 0.82; cone.th = -0.2; cone.trail = [[cone.x, cone.y]]; cone.done = 0; cone.t = 0; pCone.clear(); pCone.push(0, { a: 0, h: 0 }); }
      function stepCone(dt) {
        if (cone.done) { cone.done += dt; if (cone.done > 2.5) resetCone(); return; }
        const sgn = (S.camp - 0.5) * 2 > 0 ? 1 : -1, sg = S.unc5 ? -1 : sgn, strength = Math.abs(S.camp - 0.5) * 2, kd = 0.15 + 0.7 * S.kd; let sum = 0, asym = 0, m = 0, occ = [];
        for (let i = 0; i < 9; i++) { const a = cone.th + (i - 4) * 0.35, tx = cone.x + Math.cos(a) * 20, ty = cone.y + Math.sin(a) * 20, c = conc(tx, ty) * (S.dccKO ? 0 : 1), o = c / (c + kd); occ.push([a, o, c]); m += o; } m /= 9;
        occ.forEach(([a, o]) => { sum += (o - m) * Math.sin(a - cone.th) * (S.dccKO ? 0 : 1); });
        const semaTerm = S.sema ? (() => { let s2 = 0, mm = 0; const v = []; for (let i = 0; i < 9; i++) { const a = cone.th + (i - 4) * 0.35, o = semaC(cone.x + Math.cos(a) * 20, cone.y + Math.sin(a) * 20); v.push([a, o]); mm += o; } mm /= 9; v.forEach(([a, o]) => { s2 -= (o - mm) * Math.sin(a - cone.th); }); return s2; })() : 0;
        cone.th += dt * (sg * (0.3 + strength) * sum * 40 + semaTerm * 30 + rnd(-0.4, 0.4)) * S.speed;
        const v = 36 * S.speed; cone.x += Math.cos(cone.th) * v * dt; cone.y += Math.sin(cone.th) * v * dt; cone.x = clamp(cone.x, 6, L.W - 6); cone.y = clamp(cone.y, 6, L.sceneH - 6);
        asym = (occ[8][1] - occ[0][1]) * 100; cone.asym = asym; cone.t += dt * S.speed; if (Math.random() < 0.3) cone.trail.push([cone.x, cone.y]); if (cone.trail.length > 600) cone.trail.shift();
        pCone.push(cone.t, { a: asym * sg, h: cone.th * 57.3 / 100 }); const s = srcPos(); cone.dist = Math.hypot(cone.x - s.x, cone.y - s.y); if (cone.dist < 22) cone.done = 0.01;
      }
      function drawCone(t) {
        const { W, sceneH } = L, s = srcPos(), sm = semaPos();
        const gr = g.createRadialGradient(s.x, s.y, 4, s.x, s.y, lam() * 2.2); gr.addColorStop(0, 'rgba(57,225,255,.38)'); gr.addColorStop(1, 'rgba(57,225,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, sceneH);
        if (S.sema) { const g2 = g.createRadialGradient(sm.x, sm.y, 4, sm.x, sm.y, 240); g2.addColorStop(0, 'rgba(255,90,90,.34)'); g2.addColorStop(1, 'rgba(255,90,90,0)'); g.fillStyle = g2; g.fillRect(0, 0, W, sceneH); H.blob(sm.x, sm.y, 11, '#ff6b6b'); draw.label(g, 'semaphorin-3A\n(repulsive, neuropilin/plexin)', sm.x, sm.y + 26, { size: 10, col: '#ff9a9a', bg: true }); }
        H.blob(s.x, s.y, 14, '#39e1ff'); draw.label(g, 'netrin-1 source\n(floor plate)', s.x, s.y + 28, { size: 10.5, col: '#9ae8ff', bold: true, bg: true });
        for (let i = 0; i < 60; i++) { const a = i * 2.4, r = ((i * 37) % 100) / 100 * lam() * 2; const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r; if (x > 0 && x < W && y > 0 && y < sceneH) { g.globalAlpha = 0.5 * Math.exp(-r / lam()); H.blob(x, y, 2.4, '#7cb8ff'); } } g.globalAlpha = 1;
        const tr = (pts, col, a) => { if (pts.length < 2) return; g.save(); g.strokeStyle = col; g.globalAlpha = a; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore(); };
        cone.old.forEach(o => tr(o, '#8a74c8', 0.25)); tr(cone.trail, '#c9b4ee', 0.9);
        // growth cone: lamellipodium + filopodia
        g.save(); g.translate(cone.x, cone.y); g.rotate(cone.th); g.fillStyle = 'rgba(201,180,238,.45)'; g.strokeStyle = '#c9b4ee'; g.beginPath(); g.ellipse(6, 0, 12, 14, 0, 0, TAU); g.fill(); g.stroke();
        for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.35, len = 20 + 4 * Math.sin(t * 5 + i * 1.7); const c = conc(cone.x + Math.cos(cone.th + a) * 20, cone.y + Math.sin(cone.th + a) * 20); g.strokeStyle = 'rgba(255,176,74,.9)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8 * Math.cos(a), 8 * Math.sin(a)); g.lineTo(len * Math.cos(a), len * Math.sin(a)); g.stroke(); H.blob(len * Math.cos(a), len * Math.sin(a), 2 + 3 * c / (c + 0.3 + 0.7 * S.kd) * (S.dccKO ? 0 : 1), '#39e1ff'); }
        g.restore();
        draw.label(g, 'growth cone: actin filopodia sample the gradient (DCC occupancy dots)', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', bold: true });
        const sgn = S.unc5 ? -1 : (S.camp > 0.5 ? 1 : -1); draw.label(g, sgn > 0 ? 'response: ATTRACTION (DCC homodimer, high cAMP)' : 'response: REPULSION (' + (S.unc5 ? 'DCC\u2013UNC5' : 'low cAMP/cGMP') + ')', 10, 30, { size: 11, align: 'left', col: sgn > 0 ? '#7cffc9' : '#ff8a8a', bold: true });
        H.legend([['#39e1ff', 'netrin-1 / DCC occupancy'], ['#ff6b6b', 'semaphorin-3A'], ['#ffb04a', 'filopodia (F-actin)'], ['#c9b4ee', 'axon trace']], 8, sceneH - 10, W - 16);
        rA.set(fmt(cone.asym, 1) + ' % occupancy difference'); rB.set('distance to source ' + fmt(cone.dist, 0) + ' px'); rC.set('\u03bb = ' + fmt(lam(), 0) + ' px (gradient length)');
      }
      /* ---------- 2. midline crossing ---------- */
      let ax = [];
      function resetMid() { if (!L) return; ax = []; for (let i = 0; i < 6; i++) ax.push({ x: L.W * (0.2 + 0.05 * i) + (i % 2) * 3, y: 24, th: Math.PI / 2 + rnd(-0.1, 0.1), crossed: false, side: -1, trail: [], off: i * 0.9, state: 'grow', robo: 0.05 }); }
      const pMid = ctx.plot({ title: 'Robo responsiveness of axon #1', series: [{ key: 'r', label: 'Robo1/2 sensitivity to Slit', col: '#ff9a6a', w: 2 }, { key: 'n', label: 'netrin attraction', col: '#39e1ff', w: 2 }], yMin: 0, yMax: 1.05, yUnit: 'rel.', xUnit: 's', win: 30, decimals: 1 });
      let midT = 0;
      function stepMid(dt) {
        const mx = L.W / 2, fy = L.sceneH * 0.88; midT += dt * S.speed;
        ax.forEach((a, i) => {
          if (a.state === 'done') return; const dx = mx - a.x, dy = fy - a.y; const dist = Math.hypot(dx, dy); let th = a.th;
          // netrin attraction toward floor plate (needs DCC); Robo3 (precrossing) silences Slit; Robo1/2 upregulated after crossing
          const net = S.dccKO ? 0 : 1, post = a.crossed ? 1 : 0, robo = S.robo3KO ? 1 : (a.crossed ? 1 : 0.05), slit = S.slitKO ? 0 : Math.exp(-Math.abs(a.x - mx) / 70);
          a.robo = robo; let tx = (dx / dist) * net * (a.crossed ? 0 : 1), ty = (dy / dist) * net * (a.crossed ? 0 : 1);
          // Slit repels from the midline in proportion to Robo
          const side = a.x < mx ? -1 : 1; tx += -(a.crossed || S.robo3KO ? 1 : 0.05) * robo * slit * (-side) * 0 + robo * slit * side * 1.6;
          if (!a.crossed && Math.abs(a.x - mx) < 8 && a.y > fy - 14 && !S.robo3KO) { a.crossed = true; a.side = a.x < mx ? 1 : -1; }
          if (a.crossed) { ty = -0.55; tx = (a.side > 0 ? 1 : -1) * 0.9 + (S.slitKO ? (mx - a.x) / 100 : 0); }
          if (!a.crossed && S.dccKO) { ty = 0.35; tx = 0.0; }
          const want = Math.atan2(ty + 0.0001, tx); let d = want - th; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; a.th += clamp(d, -3 * dt, 3 * dt) * 3 * S.speed + rnd(-0.05, 0.05);
          const v = 32 * S.speed; a.x += Math.cos(a.th) * v * dt; a.y += Math.sin(a.th) * v * dt; a.y = clamp(a.y, 10, L.sceneH - 8); a.x = clamp(a.x, 6, L.W - 6); if (Math.random() < 0.35) a.trail.push([a.x, a.y]);
          if (S.robo3KO && a.y > fy - 4) { a.y = fy - 4; } if (a.crossed && a.y < L.sceneH * 0.45) a.state = 'done';
          if (i === 0) pMid.push(midT, { r: robo * (S.slitKO ? 0 : 1), n: S.dccKO ? 0 : a.crossed ? 0.1 : clamp(0.3 + a.y / L.sceneH, 0, 1) });
        });
        if (ax.every(a => a.state === 'done') && midT > 3) { midT = 0; resetMid(); }
      }
      function drawMid(t) {
        const { W, sceneH } = L, mx = W / 2, fy = sceneH * 0.88; const gr = g.createLinearGradient(0, sceneH, 0, 0); gr.addColorStop(0, 'rgba(57,225,255,.35)'); gr.addColorStop(0.6, 'rgba(57,225,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, sceneH);
        const sg = g.createLinearGradient(mx - 100, 0, mx + 100, 0); sg.addColorStop(0, 'rgba(255,154,106,0)'); sg.addColorStop(0.5, S.slitKO ? 'rgba(255,154,106,0)' : 'rgba(255,154,106,.28)'); sg.addColorStop(1, 'rgba(255,154,106,0)'); g.fillStyle = sg; g.fillRect(mx - 100, 0, 200, sceneH);
        g.save(); g.strokeStyle = 'rgba(160,220,255,.4)'; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, sceneH); g.stroke(); g.restore(); draw.label(g, 'midline', mx + 4, 12, { size: 10, align: 'left', col: '#a0dcff', mono: true });
        g.fillStyle = '#39e1ff'; draw.roundRect(g, mx - 34, fy - 4, 68, 16, 6); g.fill(); draw.label(g, 'floor plate: netrin-1, Shh', mx, fy + 22, { size: 10.5, col: '#9ae8ff', bold: true, bg: true });
        draw.label(g, 'dorsal (roof plate, BMP)', 10, 14, { size: 10, align: 'left', col: '#c9b4ee' }); draw.label(g, 'ventral', 10, sceneH - 28, { size: 10, align: 'left', col: '#7fb2c4' });
        if (L.big) draw.label(g, 'Slit (floor plate / midline glia)', mx + 108, sceneH * 0.5, { size: 10, align: 'left', col: '#ff9a6a', bg: true });
        ax.forEach((a, i) => { if (a.trail.length > 1) { g.save(); g.strokeStyle = a.crossed ? '#7cffc9' : '#c9b4ee'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); a.trail.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore(); } H.blob(a.x, a.y, 5, a.crossed ? '#7cffc9' : '#c9b4ee'); if (i === 0 && L.big) draw.label(g, a.crossed ? 'Robo1/2 UP (Robo3 off): repelled by Slit, cannot re-cross' : S.robo3KO ? 'Robo3 absent: Slit repels at midline' : 'Robo3.1 high: Slit ignored, DCC attracted to netrin', a.x + 10, a.y - 10, { size: 9.5, align: 'left', col: '#ffd24a', bg: true }); });
        H.legend([['#c9b4ee', 'pre-crossing commissural axon'], ['#7cffc9', 'post-crossing (contralateral)'], ['#39e1ff', 'netrin-1'], ['#ff9a6a', 'Slit']], 8, sceneH - 10, W - 16);
        const crossedN = ax.filter(a => a.crossed).length; rA.set(crossedN + ' / 6 axons crossed'); rB.set(S.robo3KO ? 'Robo3\u2212/\u2212: no crossing (horizontal gaze palsy with scoliosis, ROBO3)' : S.slitKO ? 'Slit\u2212/\u2212: axons stall/re-cross at midline' : S.dccKO ? 'DCC\u2212/\u2212: axons fail to reach the midline (agenesis of corpus callosum, congenital mirror movements)' : 'normal commissural pathfinding'); rC.set('t = ' + fmt(midT, 1) + ' s');
      }
      /* ---------- 3. ephrin/Eph map ---------- */
      const nR = 16;
      const mapPos = (r, ki) => clamp(0.5 - (Math.log(S.epha * (ki ? 2 : 1)) + r) / (2 * S.steep), 0, 1);
      function drawMap(t) {
        const { W, sceneH } = L, rx = W * 0.2, ry = sceneH * 0.45, rr = Math.min(W * 0.14, sceneH * 0.3), tx0 = W * 0.52, tx1 = W * 0.94, ty = sceneH * 0.32, th = sceneH * 0.5;
        // retina
        g.save(); g.fillStyle = 'rgba(40,70,100,.7)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; g.beginPath(); g.arc(rx, ry, rr, 0, TAU); g.fill(); g.stroke(); g.restore(); draw.label(g, 'retina', rx, ry - rr - 12, { size: 11, bold: true, col: '#9ad8ee' }); draw.label(g, 'nasal', rx - rr + 4, ry + rr + 10, { size: 10, col: '#7fb2c4' }); draw.label(g, 'temporal', rx + rr - 4, ry + rr + 10, { size: 10, col: '#ffb04a' });
        // tectum: ephrin-A gradient (posterior high)
        const gr = g.createLinearGradient(tx0, 0, tx1, 0); gr.addColorStop(0, 'rgba(255,176,74,.05)'); gr.addColorStop(1, 'rgba(255,176,74,' + clamp(0.5 * S.steep, 0.2, 0.8) + ')'); g.fillStyle = gr; draw.roundRect(g, tx0, ty, tx1 - tx0, th, 8); g.fill(); g.strokeStyle = '#6fb7d0'; g.lineWidth = 2; g.stroke();
        draw.label(g, 'optic tectum / superior colliculus', (tx0 + tx1) / 2, ty - 12, { size: 11, bold: true, col: '#9ad8ee' }); draw.label(g, 'anterior (low ephrin-A)', tx0, ty + th + 12, { size: 10, align: 'left', col: '#7fb2c4' }); draw.label(g, 'posterior (high ephrin-A)', tx1, ty + th + 12, { size: 10, align: 'right', col: '#ffb04a' });
        // axons: temporal (high EphA) -> anterior, nasal -> posterior
        for (let i = 0; i < nR; i++) {
          const r = i / (nR - 1) * 2 - 1, col = 'hsl(' + (200 - (r + 1) * 70) + ',85%,62%)', ax_ = rx + r * rr * 0.8, ay_ = ry + Math.sin(i * 2.1) * rr * 0.3, x = mapPos(r, S.ephKI && i % 2 === 1), blur = S.blockAct ? 0.1 : 0.012, ex = tx0 + (1 - x) * 0 + x * (tx1 - tx0), ey = ty + (i / (nR - 1)) * th * 0.8 + th * 0.1;
          // temporal (r>0) high EphA -> anterior (x small); mapPos(-r) gives that mapping
          g.save(); g.strokeStyle = col; g.globalAlpha = 0.8; g.lineWidth = 1.8; g.beginPath(); g.moveTo(ax_, ay_); g.bezierCurveTo(ax_ + (tx0 - ax_) * 0.4, ay_, tx0 - 20, ey, ex - 20, ey); g.stroke(); g.restore(); g.save(); g.fillStyle = col; g.globalAlpha = 0.28; g.beginPath(); g.ellipse(ex, ey, Math.max(6, blur * (tx1 - tx0) * 2), 6, 0, 0, TAU); g.fill(); g.restore(); H.blob(ex - 12, ey, 3.2, col); H.blob(ax_, ay_, 4, col);
        }
        draw.label(g, S.blockAct ? 'no retinal waves: arbors are diffuse (map refinement fails)' : 'EphA (retina, temporal high) \u00d7 ephrin-A (tectum, posterior high) = repulsion; axon stops where signal = threshold', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', bold: true });
        rA.set('map slope: ' + fmt(mapPos(-1) - mapPos(1), 2) + ' (tectal fraction nasal\u2212temporal)'); rB.set(S.ephKI ? 'knock-in: interdigitating second map (Brown et al. 2000)' : 'orderly map'); rC.set('arbor width ' + (S.blockAct ? 'broad' : 'refined'));
      }
      function drawMapPlot(x, y, w, h) {
        const A = H.axes(x, y, w, h, { xmin: -1, xmax: 1, ymin: 0, ymax: 1, xt: [-1, -0.5, 0, 0.5, 1], yt: [0, 0.5, 1], xl: 'retinal position (nasal \u2190 \u2192 temporal)', yl: 'tectal position', title: 'Map x*(r): where RGC axons terminate (anterior=0)' });
        const p = []; for (let r = -1; r <= 1.001; r += 0.05) p.push([r, mapPos(r)]); H.line(p, A.X, A.Y, '#39e1ff', 2.2); const q = []; if (S.ephKI) for (let r = -1; r <= 1.001; r += 0.1) q.push([r, mapPos(r, true)]); if (q.length) H.line(q, A.X, A.Y, '#ff6bd8', 1.8, [4, 3]);
      }
      /* ---------- 4. neurotrophin survival ---------- */
      const NN = 48; let pool = [], ngfT = 0, pNG = ctx.plot({ title: 'Neurons surviving', series: [{ key: 's', label: 'survival', col: '#7cffc9', w: 2.2 }, { key: 'a', label: 'mean TrkA signal', col: '#ffb04a', w: 1.6 }], yMin: 0, yMax: 100, yUnit: '%', xUnit: 'days', win: 14, decimals: 0 });
      function resetNGF() { pool = []; for (let i = 0; i < NN; i++) pool.push({ a: rnd(0.6, 1.4), alive: true, low: 0, x: (i % 12 + 0.5) / 12, y: (Math.floor(i / 12) + 0.5) / 4, fade: 1, sig: 0 }); ngfT = 0; pNG.clear(); pNG.push(0, { s: 100, a: 50 }); }
      function stepNGF(dt) {
        const d = dt * S.speed * 0.6; ngfT += d; const sup = S.ngf * (S.antiNGF ? 0.05 : 1) * NN * 1.0; let tot = 0; pool.forEach(p => { if (p.alive) tot += p.a; }); let mean = 0, n = 0;
        pool.forEach(p => { if (!p.alive) { p.fade = Math.max(0, p.fade - dt * 1.5); return; } const ngf = tot > 0 ? sup * p.a / tot : 0, s = ngf / (ngf + 0.5); p.sig = s; p.a = clamp(p.a + d * 0.35 * (s - 0.45) * p.a, 0.05, 3); mean += s; n++;
          const thr = 0.4, kill = S.p75 ? 0.5 : thr; if (s < kill) p.low += d; else p.low = Math.max(0, p.low - d * 2); if (p.low > 1.5 && !S.baxKO) { p.alive = false; } });
        if (n && ngfT < 14) pNG.push(ngfT, { s: pool.filter(p => p.alive).length / NN * 100, a: mean / n * 100 });
      }
      function drawNGF(t) {
        const { W, sceneH } = L, gx = 10, gy = 36, gw = W * (L.big ? 0.6 : 1) - 20, gh = sceneH * 0.5;
        draw.label(g, 'Sympathetic neurons compete for limited target-derived NGF (Levi-Montalcini, Cohen; Nobel 1986)', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', bold: true });
        pool.forEach(p => { const x = gx + p.x * gw, y = gy + p.y * gh, s = p.sig; if (p.fade <= 0.01) { return; } g.globalAlpha = p.fade; H.blob(x, y, 9 * (0.6 + 0.4 * p.a / 1.4), p.alive ? 'hsl(' + (150 - (1 - s) * 140) + ',70%,55%)' : '#555a64'); if (p.alive) { g.strokeStyle = 'rgba(124,255,201,.5)'; g.lineWidth = 1 + p.a; g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + (L.big ? gw * 0.1 : 0) + 6, gy + gh + 30); g.stroke(); } g.globalAlpha = 1; });
        // target tissue with NGF
        const ty = gy + gh + 30; g.fillStyle = 'rgba(70,160,130,.25)'; draw.roundRect(g, gx, ty, gw, 36, 8); g.fill(); draw.label(g, 'target tissue releasing NGF  (' + fmt(S.ngf * (S.antiNGF ? 0.05 : 1) * 100, 0) + ' % supply)', gx + gw / 2, ty + 18, { size: 10.5, col: '#9affd8', bold: true });
        const nn = Math.round(S.ngf * (S.antiNGF ? 0.05 : 1) * 40); for (let i = 0; i < nn; i++) draw.ion(g, gx + 8 + ((i * 37 + t * 8) % (gw - 16)), ty - 6 - ((i * 13 + t * 12) % 22), { col: '#7cffc9', sym: '' }, 3.5);
        // signalling pathway panel
        const px = L.big ? W * 0.64 : 10, py = L.big ? 36 : ty + 48, pw = L.big ? W * 0.34 : W - 20, rows = [['NGF binds TrkA \u2192 signalling endosome (retrograde, dynein)', '#7cffc9'], ['PI3K\u2013Akt: phosphorylates Bad \u2192 Bcl-2 / Bcl-xL survive', '#7cffc9'], ['ERK \u2192 CREB \u2192 Bcl-2, survival genes', '#7cffc9'], ['No trophic signal: Bax\u2013Bak \u2192 cytochrome c \u2192 caspase-9 \u2192 caspase-3 (apoptosis)', '#ff8a8a'], ['proNGF / p75NTR + sortilin \u2192 JNK \u2192 death', '#ffb04a']];
        if (L.big || sceneH > 330) { let yy = py; rows.forEach(r => { yy = H.wrap(r[0], px, yy, pw, 13, r[1], 10.5) + 7; }); }
        const alive = pool.filter(p => p.alive).length; rA.set(alive + ' / ' + NN + ' neurons alive (' + fmt(alive / NN * 100, 0) + ' %)'); rB.set(S.baxKO ? 'Bax\u2212/\u2212: neurons survive without NGF' : S.antiNGF ? 'antiserum: massive loss (sympathetic ganglia vanish)' : 'normal: ~50 % lost when supply is limited'); rC.set('day ' + fmt(ngfT, 1));
      }
      /* ---------- 5. activity-dependent refinement ---------- */
      const NT = 24; let wA = [], wB = [], refT = 0, wave = null; const pSeg = ctx.plot({ title: 'Eye-specific segregation index', series: [{ key: 's', label: 'SI', col: '#39e1ff', w: 2.2 }, { key: 'n', label: 'synapses/target', col: '#ffb04a', w: 1.6 }], yMin: 0, yMax: 1.05, yUnit: '0\u20131', xUnit: 'days', win: 20, decimals: 1 });
      function resetRef() { wA = []; wB = []; for (let i = 0; i < NT; i++) { wA.push(0.5 + rnd(-0.08, 0.08)); wB.push(1 - wA[i]); } refT = 0; pSeg.clear(); pSeg.push(0, { s: 0, n: 1 }); }
      function stepRef(dt) {
        const n = Math.max(1, Math.round(dt * S.speed * 60)); for (let k = 0; k < n; k++) {
          refT += dt * S.speed * 20 / n; const eye = Math.random() < 0.5 ? 0 : 1, c = Math.floor(Math.random() * NT), wd = 3 + Math.random() * 2; // retinal wave: patch of correlated activity in one eye
          const both = Math.random() < S.corr, aA = (eye === 0 || both) ? 1 : 0, aB = (eye === 1 || both) ? 1 : 0, off = S.ttx ? 1 : 0;
          if (off) { continue; }
          for (let i = 0; i < NT; i++) { const d = Math.min(Math.abs(i - c), NT - Math.abs(i - c)); const nb = Math.exp(-d * d / (wd * wd)); const y = nb * (wA[i] * aA + wB[i] * aB); // postsynaptic activation by the wave
            const dA = 0.1 * y * (aA - 0.5 * (aA + aB) * 1) * 2, dB = 0.1 * y * (aB - 0.5 * (aA + aB) * 1) * 2; wA[i] = clamp(wA[i] + dA * (wA[i] + 0.1), 0.001, 1); wB[i] = clamp(wB[i] + dB * (wB[i] + 0.1), 0.001, 1); const s = wA[i] + wB[i]; wA[i] /= s; wB[i] /= s; }
        }
        let si = 0; for (let i = 0; i < NT; i++) si += Math.abs(wA[i] - wB[i]); si /= NT; if (refT < 20) pSeg.push(refT, { s: si, n: 1 - 0.6 * si });
      }
      function drawRef(t) {
        const { W, sceneH } = L, x0 = 20, w = W - 40, bw = w / NT, top = 70, h = sceneH * 0.38;
        draw.label(g, 'Retinogeniculate refinement: spontaneous retinal waves, Hebbian strengthening, competition and pruning', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', bold: true });
        draw.label(g, 'LGN target neurons (each receives left- and right-eye input)', 10, 34, { size: 10, align: 'left', col: '#7fb2c4' });
        for (let i = 0; i < NT; i++) { const x = x0 + i * bw, ha = h * 0.45 * wA[i], hb = h * 0.45 * wB[i]; g.fillStyle = '#39a0ff'; g.fillRect(x + 2, top + h * 0.5 - ha, bw - 4, ha); g.fillStyle = '#ffb04a'; g.fillRect(x + 2, top + h * 0.5, bw - 4, hb); }
        g.strokeStyle = 'rgba(160,220,255,.4)'; g.beginPath(); g.moveTo(x0, top + h * 0.5); g.lineTo(x0 + w, top + h * 0.5); g.stroke();
        draw.label(g, 'contralateral eye input weight', x0, top - 6, { size: 9.5, align: 'left', col: '#39a0ff' }); draw.label(g, 'ipsilateral eye input weight', x0, top + h + 12, { size: 9.5, align: 'left', col: '#ffb04a' });
        const y2 = top + h + 36; if (sceneH > 330) { H.wrap(S.ttx ? 'Waves blocked (epibatidine / TTX / \u03b22-nAChR KO): synapses stay mixed; eye-specific layers fail to form.' : S.corr > 0.5 ? 'Synchronous activity in both eyes (no competition): inputs remain overlapping.' : 'Uncorrelated waves in the two eyes: co-active synapses win (Hebb), inputs from the other eye are weakened and pruned (\u2248 50 % of synapses), forming eye-specific layers. Critical period for ocular dominance: Hubel and Wiesel.', x0, y2, w, 14, '#c4e4f0', 11); }
        let si = 0; for (let i = 0; i < NT; i++) si += Math.abs(wA[i] - wB[i]); si /= NT; rA.set('segregation index ' + fmt(si, 2)); rB.set(S.ttx ? 'activity blocked' : S.corr > 0.5 ? 'correlated eyes' : 'normal waves'); rC.set('postnatal day ~' + fmt(refT, 0));
      }
      /* ---------- 6. synaptogenesis ---------- */
      function drawSyn(t) {
        const { W, sceneH } = L, cx = W / 2, m = S.mature, yc = sceneH * 0.44, gap = lerp(70, 16, clamp(m * 2, 0, 1)), top = yc - gap / 2, bot = yc + gap / 2, sc = L.big ? 1 : 0.8;
        draw.label(g, 'Synaptogenesis: trans-synaptic adhesion assembles the pre- and postsynaptic machinery', 10, 14, { size: 10.5, align: 'left', col: '#9ad8ee', bold: true });
        g.save(); g.fillStyle = 'rgba(52,30,66,.9)'; g.strokeStyle = '#a78bd0'; g.lineWidth = 2.5; draw.roundRect(g, cx - 150 * sc, top - 130 * sc, 300 * sc, 130 * sc, 18); g.fill(); g.stroke(); g.fillStyle = 'rgba(20,52,72,.92)'; g.strokeStyle = '#6fb7d0'; draw.roundRect(g, cx - 150 * sc, bot, 300 * sc, 130 * sc, 18); g.fill(); g.stroke(); g.restore();
        draw.label(g, 'axon (filopodial contact)', cx - 140 * sc, top - 118 * sc, { size: 10, align: 'left', col: '#c9b4ee' }); draw.label(g, 'dendrite', cx - 140 * sc, bot + 118 * sc, { size: 10, align: 'left', col: '#7fd0f0' });
        const n = 5; for (let i = 0; i < n; i++) { const x = cx + (i - 2) * 46 * sc, on = m > 0.12 + i * 0.01; // neurexin (pre) - neuroligin (post)
          g.save(); g.lineWidth = 4; g.strokeStyle = '#ff9a5a'; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top - 16 * sc); g.stroke(); g.strokeStyle = '#5ad8c8'; g.beginPath(); g.moveTo(x, bot); g.lineTo(x, bot + 16 * sc); g.stroke(); if (on || gap < 50) { g.strokeStyle = '#ffe066'; g.lineWidth = 3; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke(); } g.restore(); H.blob(x, top, 5 * sc, '#ff9a5a'); H.blob(x, bot, 5 * sc, '#5ad8c8'); }
        draw.label(g, 'neurexin (\u03b1/\u03b2)', cx - 100 * sc, top + 9, { size: 9.5, col: '#ff9a5a', align: 'right', bg: true }); draw.label(g, 'neuroligin-1 (excitatory) / -2 (inhibitory)', cx - 100 * sc, bot - 9, { size: 9.5, col: '#5ad8c8', align: 'right', bg: true });
        // vesicle clustering, PSD growth, receptors
        const nv = Math.round(m * 9); for (let i = 0; i < nv; i++) draw.vesicle(g, cx + ((i % 5) - 2) * 44 * sc + (i > 4 ? 22 * sc : 0), top - (30 + (i > 4 ? 28 : 0)) * sc, 8 * sc, 'rgba(255,224,102,.35)', { dots: 3, t });
        const psdW = 40 + 200 * m; g.fillStyle = 'rgba(214,120,70,.85)'; draw.roundRect(g, cx - psdW * sc / 2, bot + 10 * sc, psdW * sc, 8 * sc, 3); g.fill();
        const nA = Math.round(clamp((m - 0.35) * 2, 0, 1) * 8), nN = Math.round(clamp(m * 1.4, 0, 1) * 4); for (let i = 0; i < nN; i++) H.blob(cx - 60 * sc + i * 30 * sc, bot + 28 * sc, 4.5 * sc, '#e8956a'); for (let i = 0; i < nA; i++) H.blob(cx - 84 * sc + i * 24 * sc, bot + 40 * sc, 4 * sc, '#8fb8ff');
        const stages = m < 0.12 ? 'filopodium contacts axon: neurexin\u2013neuroligin adhesion not yet formed (nascent contact, minutes)' : m < 0.35 ? 'adhesion complex recruits CASK/Munc18/RIM (pre) and PSD-95, Shank (post): active zone and PSD scaffold assemble (~1 h)' : m < 0.7 ? 'NMDARs arrive first ("silent synapse"), then AMPARs via LTP-like activity; vesicle clusters grow' : 'mature synapse: bassoon/piccolo active zone, PSD ~300 nm, spine; Wnt, ephrinB/EphB, cerebellin\u2013GluD2, LRRTM, SynCAM, agrin\u2013MuSK (NMJ) cooperate';
        if (sceneH > 300) H.wrap(stages, 12, sceneH * 0.86, W - 24, 14, '#ffd24a', 11);
        H.legend([['#ff9a5a', 'neurexin'], ['#5ad8c8', 'neuroligin'], ['#ffe066', 'synaptic vesicles / glutamate'], ['#e8956a', 'NMDAR'], ['#8fb8ff', 'AMPAR'], ['#d67846', 'PSD (PSD-95)']], 8, sceneH - 10, W - 16);
        rA.set(fmt(m * 100, 0) + ' % mature'); rB.set(nN + ' NMDAR / ' + nA + ' AMPAR (silent until AMPARs arrive)'); rC.set('cleft ' + fmt(gap * 0.3, 0) + ' nm');
      }
      ctx.text(`<p><b>Patterning and numbers.</b> Neural induction (BMP antagonists noggin, chordin) forms the neural tube; <b>SHH</b> from notochord/floor plate patterns ventral fates, BMP/Wnt the dorsal, Hox genes the anteroposterior axis. Radial glia produce ~86 billion neurons (up to ~250 000/min prenatally) via Notch\u2013Delta lateral inhibition and proneural bHLH factors (Ascl1, Neurog2); cortical layers form inside-out by <b>Reelin</b> (Cajal-Retzius cells, DAB1; LIS1/DCX in lissencephaly), and interneurons migrate tangentially from the ganglionic eminences.</p>
<p><b>Growth cone guidance.</b> The growth cone (actin-rich lamellipodium and filopodia over a microtubule core) steers by comparing receptor occupancy across its width. With a ligand gradient, occupancy follows hyperbolic binding o = c/(c+K<sub>d</sub>); here the cone turns by \u03c4 d\u03b8/dt \u221d \u03a3(o<sub>i</sub> \u2212 \u0305o) sin \u03c6<sub>i</sub>. A few percent occupancy difference across ~10 \u00b5m suffices. <b>Netrin-1</b> attracts via DCC homodimers and repels via DCC\u2013UNC5; the sign depends on cAMP/cGMP (Song &amp; Poo 1998). <b>Slit\u2013Robo</b>, <b>semaphorins</b> (neuropilin/plexin, collapsing filopodia through Rho GTPases and cofilin), and <b>ephrin\u2013Eph</b> are repulsive (Sperry chemoaffinity); cell-adhesion molecules (NCAM, L1, cadherins) support fasciculation.</p>
<p><b>Midline crossing.</b> Commissural axons are attracted to the floor plate (netrin-1, SHH) but ignore Slit until they cross because <b>Robo3.1</b> (and Commissureless in flies) silences Robo1/2. After crossing, Robo1/2 become active, Slit repels the axons from the midline and prevents re-crossing. The retinotectal map: reciprocal EphA gradients (retina) and ephrin-A gradients (tectum) place temporal axons anterior and nasal axons posterior (forward and reverse signalling).</p>
<p><b>Neurotrophins.</b> About half of neurons die by apoptosis during development; they compete for limited target-derived <b>NGF</b> (TrkA; NT-3 \u2192 TrkC; <b>BDNF/NT-4</b> \u2192 TrkB; all \u2192 p75NTR). Trk activation (PI3K\u2013Akt, MAPK/ERK \u2192 CREB) suppresses Bax/caspase-3 and is carried to the soma in retrograde signalling endosomes; unbound p75NTR/proNGF promotes JNK-mediated death. <b>Activity-dependent refinement</b>: spontaneous retinal waves (cholinergic, \u03b22-nAChR) make same-eye inputs fire together, so Hebbian plasticity with competition segregates eye-specific layers; critical periods (ocular dominance, Hubel and Wiesel) close with the maturation of GABAergic PV interneurons, perineuronal nets and myelin (Nogo receptor). <b>Synaptogenesis</b>: neurexin\u2013neuroligin and other adhesion pairs (SynCAM, LRRTM, cerebellin\u2013GluD2, EphB\u2013ephrinB, Wnt, agrin\u2013MuSK at the NMJ) organise active zones and PSDs.</p>
<div class="clin"><b>Clinical.</b> <b>Neural tube defects</b> (spina bifida, anencephaly) are reduced by folate. <b>Holoprosencephaly</b> (SHH), <b>lissencephaly</b> (LIS1, DCX, RELN), <b>Kallmann syndrome</b> (KAL1/anosmin: GnRH neuron migration), <b>horizontal gaze palsy with scoliosis</b> (ROBO3), <b>congenital mirror movements and agenesis of the corpus callosum</b> (DCC, NTN1), <b>amblyopia</b> (abnormal critical-period experience), and <b>autism/intellectual disability</b> (NRXN1, NLGN3/4X, SHANK3). <b>Fetal alcohol</b> triggers widespread apoptosis; <b>Zika</b> infects neural progenitors (microcephaly). Spinal-cord injury: Nogo/MAG/OMgp, chondroitin sulfate proteoglycans and semaphorin-3A inhibit regrowth (anti-Nogo, chondroitinase ABC trials). NGF therapies (cenegermin eye drops for neurotrophic keratitis) have reached the clinic.</div>`);
      const goV = v => { S.view = v; sView.set(v, true); };
      stepsC = ctx.steps([
        { t: 'The growth cone senses gradients', d: 'The axon tip carries a <b>growth cone</b>: actin-rich filopodia (orange) probe the environment; DCC receptors on each filopodium bind <b>netrin-1</b> secreted by the floor plate. The cone turns toward the side with higher occupancy (blue dots grow with local occupancy). Watch the occupancy asymmetry plot: only a few percent difference across the cone steers it.', enter() { goV('cone'); S.unc5 = false; tUnc.set(false, true); S.sema = false; tSema.set(false, true); S.camp = 0.9; sCamp.set(0.9, true); S.dccKO = false; tDcc.set(false, true); resetCone(); } },
        { t: 'Attraction becomes repulsion', d: 'The same ligand can attract or repel. Lowering cAMP/cGMP (or co-expressing <b>UNC5</b> with DCC) converts netrin attraction into repulsion: the cone now turns away from the source (Song and Poo 1998; Hong et al. 1999). This switches responses at choice points and explains why trochlear motor axons, which express UNC5, avoid netrin.', enter() { goV('cone'); S.camp = 0.1; sCamp.set(0.1, true); resetCone(); } },
        { t: 'Semaphorins steer by repulsion', d: 'Semaphorin-3A (neuropilin-1/plexin-A) collapses filopodia via Rho GTPases and CRMP2/cofilin phosphorylation. With netrin attracting and sema-3A repelling, the axon bends around the repulsive source to reach the floor plate: combinatorial guidance.', enter() { goV('cone'); S.camp = 0.9; sCamp.set(0.9, true); S.sema = true; tSema.set(true, true); resetCone(); } },
        { t: 'Midline crossing: Robo3, Slit', d: 'Commissural axons grow ventrally (netrin, SHH), cross the floor plate (green) because <b>Robo3.1</b> silences Robo1/2 before crossing, then <b>Robo1/2 are up-regulated</b>, Slit (secreted at the midline) repels them and they turn longitudinally and never re-cross. Check the Robo sensitivity trace of axon 1 in the plot.', enter() { goV('mid'); S.dccKO = false; tDcc.set(false, true); S.robo3KO = false; tRobo3.set(false, true); S.slitKO = false; tSlit.set(false, true); resetMid(); midT = 0; } },
        { t: 'Mutants at the midline', d: 'Knock out Robo3: Slit repels axons before they cross (they stall ipsilaterally; human ROBO3 mutations cause horizontal gaze palsy with progressive scoliosis). Knock out DCC: axons do not reach the floor plate (DCC/NTN1 variants: mirror movements, corpus callosum agenesis). Knock out Slit: axons cross but linger and re-cross. Try each toggle.', enter() { goV('mid'); S.robo3KO = true; tRobo3.set(true, true); resetMid(); midT = 0; } },
        { t: 'Ephrin/Eph topographic map', d: 'Retinal ganglion cell axons carry EphA receptors in a nasal\u2013temporal gradient (temporal high); the tectum/superior colliculus expresses ephrin-A ligands in an anterior\u2013posterior gradient (posterior high). Repulsive forward signalling stops an axon where EphA \u00d7 ephrin-A reaches threshold: temporal axons terminate anterior, nasal posterior (Sperry 1963; Drescher, Bonhoeffer, Flanagan). Change the gradients or the Isl2-EphA3 knock-in (half the RGCs double their EphA: a second, compressed map interdigitates). Retinal waves then sharpen arbors; block them to see diffuse terminals.', enter() { goV('map'); S.blockAct = false; tBlock.set(false, true); S.ephKI = false; tKI.set(false, true); } },
        { t: 'Neurotrophin competition and survival', d: 'During target innervation about half the neurons die (Hamburger and Levi-Montalcini). Each neuron\u2019s TrkA signal is proportional to its share of the scarce NGF (terminal size). Weak signals fall below the survival threshold: Bad dephosphorylation, Bax/Bak, cytochrome c, <b>caspase-3</b>. NGF\u2013TrkA signalling endosomes travel retrograde by dynein to the soma. Try anti-NGF antiserum (neurons vanish), Bax KO (all survive) and proNGF/p75NTR.', enter() { goV('ngf'); S.antiNGF = false; tAnti.set(false, true); S.baxKO = false; tBax.set(false, true); S.p75 = false; tP75.set(false, true); S.ngf = 0.5; sNGF.set(0.5, true); resetNGF(); } },
        { t: 'Activity-dependent refinement', d: 'Early circuits are exuberant and overlapping. Spontaneous retinal waves are correlated within an eye but not between eyes; co-active inputs are strengthened (Hebbian, NMDAR-dependent) and inputs of the other eye are weakened and pruned: eye-specific LGN layers segregate (segregation index rises). Raise the between-eye correlation or block waves to prevent it. The later critical period (Hubel and Wiesel, monocular deprivation, amblyopia) uses the same principles.', enter() { goV('ref'); S.ttx = false; tBlock.set(false, true); S.blockAct = false; S.corr = 0; sCorr.set(0, true); resetRef(); } },
        { t: 'Synaptogenesis', d: 'A dendritic filopodium touches an axon. <b>Neurexin\u2013neuroligin</b> trans-synaptic adhesion (with SynCAM, LRRTMs, cerebellin\u2013GluD2, Wnt, ephrinB/EphB; agrin\u2013MuSK at the NMJ) nucleates the active zone (RIM, Munc13, bassoon, piccolo; CASK/Mint) and the PSD (PSD-95, Shank, Homer). NMDARs arrive first (silent synapses), AMPARs follow with activity (LTP). Drag the maturation slider from 0 to 1.', enter() { goV('syn'); S.mature = 0; sMat.set(0, true); } }
      ]);
      resetCone(); resetMid(); resetNGF(); resetRef();
      return {
        frame(dt, t) {
          tNow = t; if (!L || L.key !== ctx.W() + 'x' + ctx.H()) { lay(); resetCone(); resetMid(); }
          const { W, H: Ht, sceneH } = L, v = S.view, y = sceneH + 4, h = Ht - y - 4;
          if (v === 'cone') stepCone(dt); else if (v === 'mid') stepMid(dt); else if (v === 'ngf') stepNGF(dt); else if (v === 'ref') stepRef(dt);
          if (v === 'cone') drawCone(t); else if (v === 'mid') drawMid(t); else if (v === 'map') drawMap(t); else if (v === 'ngf') drawNGF(t); else if (v === 'ref') drawRef(t); else drawSyn(t);
          if (v === 'cone') pCone.draw(g, 6, y, W - 12, h); else if (v === 'mid') pMid.draw(g, 6, y, W - 12, h); else if (v === 'map') drawMapPlot(6, y, W - 12, h); else if (v === 'ngf') pNG.draw(g, 6, y, W - 12, h); else if (v === 'ref') pSeg.draw(g, 6, y, W - 12, h); else drawSynPlot(6, y, W - 12, h);
        }, resize() { lay(); }
      };
      function drawSynPlot(x, y, w, h) {
        const A = H.axes(x, y, w, h, { xmin: 0, xmax: 1, ymin: 0, ymax: 1.05, xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 0.5, 1], xl: 'maturation', yl: 'relative level', title: 'Assembly order at a new synapse' });
        [['adhesion', '#ffe066', m => Hh(m, 0.1, 4)], ['scaffold (PSD-95)', '#ff9a5a', m => Hh(m, 0.3, 3)], ['NMDAR', '#e8956a', m => Hh(m, 0.35, 3)], ['AMPAR', '#8fb8ff', m => Hh(m, 0.6, 5)]].forEach(q => { const p = []; for (let m = 0; m <= 1.001; m += 0.02) p.push([m, q[2](m)]); H.line(p, A.X, A.Y, q[1], 2); }); H.vline(A, S.mature, '#ffd24a');
        H.legend([['#ffe066', 'adhesion'], ['#ff9a5a', 'scaffold'], ['#e8956a', 'NMDAR'], ['#8fb8ff', 'AMPAR']], A.px + 6, A.py + 8, A.pw - 8);
      }
    }
  });

  /* =========================================================== 4. Activity-dependent gene expression and epigenetics =========================================================== */
  CELL.register({
    id: 'genes', group: 'Cell biology of neurons', title: 'Activity-dependent gene expression and epigenetics', level: 'advanced',
    summary: 'From Ca\u00b2\u207a to CREB to immediate-early genes (c-fos, Arc, Egr1) and BDNF: a kinetic transcription/translation model with histone acetylation, DNA methylation and MeCP2 (Rett syndrome), plus drugs and optogenetic stimulation.',
    refs: ['Kandel 6e ch.54, 66', 'Greenberg & Ziff 1984', 'Flavell & Greenberg 2008', 'Chen et al. 2003 (MeCP2/BDNF)', 'Silva et al. 1998 (CREB)', 'Bird 2007'],
    build(ctx) {
      const { g, ui, draw, util } = ctx, H = mkH(ctx), fmt = util.fmt, clamp = util.clamp, lerp = util.lerp, rnd = util.rand;
      const S = { speed: 6, strength: 0.8, dur: 6, mode: 'hfs', acreb: false, actD: false, aniso: false, hdaci: false, dnmti: false, mecp2: 1, s421a: false };
      let tm = 0, stim = [], tNow = 0, stepsC = null, L = null, pk = { c: 0, fos: 0, arc: 0, egr: 0, bdnf: 0 };
      const ST = { C: 0, ac: 0.3, meth: 0.5, m: { fos: 1, arc: 1, egr: 1, bdnf: 1 }, p: { fos: 0, arc: 0 }, Ca: 0.05, drive: 0 };
      const GN = { fos: { F: 40, tm: 12, col: '#ff9a6a', n: 'c-fos' }, arc: { F: 15, tm: 40, col: '#b48cff', n: 'Arc' }, egr: { F: 10, tm: 20, col: '#7cffc9', n: 'Egr1/Zif268' }, bdnf: { F: 4, tm: 90, col: '#ffe066', n: 'Bdnf (exon IV)' } };
      const lay = () => { const W = ctx.W(), Ht = ctx.H(); L = { W, H: Ht, sceneH: Math.round(Ht * (Ht >= 700 ? 0.5 : 0.56)), key: W + 'x' + Ht, big: W >= 560 }; };
      const pC = ctx.plot({ title: 'Signalling', series: [{ key: 'ca', label: '[Ca] (\u00b5M)/4', col: '#7cffc9', w: 1.6 }, { key: 'c', label: 'pCREB (S133)', col: '#39e1ff', w: 2.2 }, { key: 'ac', label: 'H3/H4 acetylation', col: '#ffd24a', w: 1.6 }], yMin: 0, yMax: 1.05, yUnit: 'frac.', xUnit: 'min', win: 240, decimals: 1 });
      const pM = ctx.plot({ title: 'mRNA (fold over WT baseline)', series: Object.keys(GN).map(k => ({ key: k, label: GN[k].n, col: GN[k].col, w: 2 })), yMin: 0, yUnit: 'fold', xUnit: 'min', win: 240, decimals: 0 });
      const pP = ctx.plot({ title: 'Protein (relative)', series: [{ key: 'fos', label: 'Fos', col: '#ff9a6a', w: 2 }, { key: 'arc', label: 'Arc', col: '#b48cff', w: 2 }], yMin: 0, yMax: 1.05, yUnit: 'rel.', xUnit: 'min', win: 240, decimals: 1 });
      const seed = () => { pC.clear(); pM.clear(); pP.clear(); pC.push(0, { ca: 0.01, c: 0, ac: ST.ac }); pM.push(0, { fos: 1, arc: 1, egr: 1, bdnf: 1 }); pM.set('yMax', 45); pP.push(0, { fos: 0, arc: 0 }); };
      function reset() { tm = 0; stim = []; ST.C = 0; ST.ac = S.hdaci ? 0.9 : 0.3; ST.meth = S.dnmti ? 0.1 : 0.5; ST.m = { fos: 1, arc: 1, egr: 1, bdnf: 1 }; ST.p = { fos: 0, arc: 0 }; ST.Ca = 0.05; pk = { c: 0, fos: 0, arc: 0, egr: 0, bdnf: 0 }; seed(); }
      function fire() { const k = S.mode === 'chr2' ? 0.8 : S.mode === 'bdnf' ? 0.55 : 1; stim.push({ t0: tm + 1, t1: tm + 1 + S.dur, a: S.strength * k }); }
      /* ---------- model: minutes ---------- */
      function step(dtm) {
        let A = 0; stim.forEach(s => { if (tm >= s.t0 && tm < s.t1) A = Math.max(A, s.a); }); if (stim.length > 8) stim = stim.filter(s => s.t1 > tm - 1);
        ST.Ca += (0.05 + 1.0 * A - ST.Ca) * Math.min(1, dtm * 2); const drive = Hh(ST.Ca, 0.35, 2) * (S.acreb ? 0.05 : 1); ST.drive = drive;
        ST.C += dtm * (0.5 * drive * (1 - ST.C) - ST.C / 25); // CaMKIV / ERK-RSK phosphorylation vs PP1
        const hat = ST.C; ST.ac += dtm * ((S.hdaci ? 0.9 : 0.3 + 0.55 * hat) - ST.ac) / 20; ST.ac = clamp(ST.ac, 0, 1);
        const s421 = S.s421a ? 0 : clamp(ST.Ca / 1.0, 0, 1) * Hh(ST.C, 0.2, 2), access = 0.5 + 0.5 * ST.ac;
        const rep = 1 / (1 + 1.5 * ST.meth * S.mecp2 * (1 - 0.8 * s421));
        const repN = rep / (1 / (1 + 1.5 * 0.5));
        Object.keys(GN).forEach(k => { const G = GN[k], ind = (G.F - 1) * Hh(ST.C, 0.25, 2.5) * access / 0.65; let P = (1 + ind) * (k === 'bdnf' ? repN : 1); if (S.actD) P = 0; ST.m[k] += dtm * (P - ST.m[k]) / G.tm; });
        ST.p.fos += dtm * ((S.aniso ? 0 : 1) * clamp(ST.m.fos / 40, 0, 1) - ST.p.fos) / 90; ST.p.arc += dtm * ((S.aniso ? 0 : 1) * clamp(ST.m.arc / 15, 0, 1) - ST.p.arc) / 45; tm += dtm;
        if (ST.C > pk.c) pk.c = ST.C; ['fos', 'arc', 'egr', 'bdnf'].forEach(k => { if (ST.m[k] > pk[k]) pk[k] = ST.m[k]; });
      }
      /* ---------- controls ---------- */
      ui.heading('Stimulus');
      const sMode = ui.select('Stimulus type', [['hfs', 'Synaptic: HFS / KCl depolarisation'], ['chr2', 'Optogenetic: ChR2, 470 nm light'], ['bdnf', 'Neurotrophin: BDNF-TrkB']], S.mode, v => S.mode = v);
      const sStr = ui.slider('Stimulus strength', 0.1, 1, 0.05, S.strength, v => S.strength = v, ''), sDur = ui.slider('Duration', 0.5, 30, 0.5, S.dur, v => S.dur = v, 'min');
      ui.button('Stimulate', () => fire()); ui.button('Reset', () => { reset(); });
      ui.heading('Drugs, mutants and epigenetics');
      const tA = ui.toggle('A-CREB (dominant-negative CREB)', false, v => S.acreb = v), tD = ui.toggle('Actinomycin D (block transcription)', false, v => S.actD = v), tAn = ui.toggle('Anisomycin (block translation)', false, v => S.aniso = v);
      const tH = ui.toggle('HDAC inhibitor (TSA / vorinostat)', false, v => { S.hdaci = v; ST.ac = v ? Math.max(ST.ac, 0.5) : ST.ac; }), tM = ui.toggle('DNMT inhibitor (5-aza-dC)', false, v => { S.dnmti = v; ST.meth = v ? 0.1 : 0.5; });
      const tR = ui.toggle('MeCP2 null (Rett syndrome)', false, v => S.mecp2 = v ? 0 : 1), tS = ui.toggle('MeCP2 S421A (no activity release)', false, v => S.s421a = v);
      const sSp = ui.slider('Time-lapse', 1, 30, 1, S.speed, v => S.speed = v, 'min/s');
      const rC = ui.readout('pCREB peak'), rF = ui.readout('c-fos / Arc peak'), rB = ui.readout('Bdnf peak / baseline'), rT = ui.readout('Time');
      /* ---------- scene ---------- */
      const parts = { ca: [], msg: [], mrna: [] };
      function drawScene(t, dt) {
        const { W, sceneH } = L, big = L.big, sx = W * 0.13, sy = sceneH * 0.2, nx = W * (big ? 0.66 : 0.62), ny = sceneH * 0.5, nr = Math.min(W * (big ? 0.28 : 0.34), sceneH * 0.42);
        g.save(); g.fillStyle = 'rgba(18,40,58,.55)'; draw.roundRect(g, 4, 4, W - 8, sceneH - 8, 14); g.fill(); g.restore();
        // dendrite
        g.save(); g.strokeStyle = 'rgba(80,150,190,.5)'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy + 24); g.bezierCurveTo(sx, sceneH * 0.6, nx - nr - 20, ny + 10, nx - nr, ny); g.stroke(); g.restore();
        // spine + receptors
        g.save(); g.fillStyle = 'rgba(40,90,120,.95)'; g.strokeStyle = '#6fb7d0'; g.lineWidth = 2.5; g.beginPath(); g.arc(sx, sy, 26, 0, TAU); g.fill(); g.stroke(); g.restore();
        H.blob(sx - 10, sy - 24, 4.5, '#e8956a'); H.blob(sx + 10, sy - 24, 4.5, '#8fb8ff'); H.blob(sx, sy - 27, 4, '#2fc4a0');
        draw.label(g, S.mode === 'chr2' ? 'ChR2 (470 nm)' : S.mode === 'bdnf' ? 'BDNF \u2192 TrkB' : 'NMDAR / L-type Cav', sx, sy - 44, { size: 10, col: '#ffd0a0', bold: true, bg: true });
        if (S.mode === 'chr2') { g.save(); g.fillStyle = 'rgba(70,140,255,' + (0.18 + 0.12 * Math.sin(t * 6)) + ')'; g.fillRect(sx - 50, 14, 100, 30); g.restore(); }
        const nCa = Math.round(clamp(ST.Ca - 0.05, 0, 1.5) * 18); while (parts.ca.length < nCa) parts.ca.push({ x: sx + rnd(-16, 16), y: sy + rnd(-16, 16), vx: rnd(-20, 20), vy: rnd(-20, 20) }); while (parts.ca.length > nCa) parts.ca.pop();
        parts.ca.forEach(q => { q.vx += rnd(-100, 100) * dt; q.vy += rnd(-100, 100) * dt; q.vx = clamp(q.vx, -30, 30); q.vy = clamp(q.vy, -30, 30); q.x += q.vx * dt; q.y += q.vy * dt; if (Math.hypot(q.x - sx, q.y - sy) > 20) { q.x = sx + (q.x - sx) * 0.9; q.y = sy + (q.y - sy) * 0.9; } draw.ion(g, q.x, q.y, 'ca', 4.5); });
        draw.label(g, 'Ca\u00b2\u207a \u2192 calmodulin', sx + 32, sy + 4, { size: 9.5, align: 'left', col: '#7cffc9', bg: true });
        // messengers travel to nucleus
        if (Math.random() < dt * ST.drive * 6 && parts.msg.length < 30) parts.msg.push({ u: 0, k: Math.random() < 0.5 ? 0 : 1 });
        const path = [[sx, sy + 26], [sx, sceneH * 0.55], [nx - nr - 14, ny + 8], [nx - nr + 6, ny]];
        for (let i = parts.msg.length - 1; i >= 0; i--) { const q = parts.msg[i]; q.u += dt * 0.35; if (q.u >= 1) { parts.msg.splice(i, 1); continue; } const p = H.pathPt(path, q.u); H.blob(p[0], p[1], 4, q.k ? '#ff9ad0' : '#9aff6a'); }
        draw.label(g, 'CaMKIV (nuclear) \u00b7 ERK/RSK2 (translocates)', sx + 12, sceneH * 0.4, { size: 9.5, align: 'left', col: '#b8e8a0', bg: true });
        // nucleus
        g.save(); g.fillStyle = 'rgba(30,24,60,.9)'; g.strokeStyle = '#8a74c8'; g.lineWidth = 3; g.beginPath(); g.arc(nx, ny, nr, 0, TAU); g.fill(); g.stroke(); g.restore(); draw.label(g, 'NUCLEUS', nx, ny - nr + 12, { size: 10, col: '#b8a4ff', mono: true });
        const tracks = [{ y: ny - nr * 0.28, nm: 'c-fos promoter', k: 'fos', me: false }, { y: ny + nr * 0.38, nm: 'Bdnf promoter IV', k: 'bdnf', me: true }], x0 = nx - nr * 0.78, x1 = nx + nr * 0.78, nuc = 7;
        const s421 = S.s421a ? 0 : clamp(ST.Ca, 0, 1) * Hh(ST.C, 0.2, 2);
        tracks.forEach(tk => {
          g.save(); g.strokeStyle = '#c0b0e8'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, tk.y); g.lineTo(x1, tk.y); g.stroke(); g.restore();
          for (let i = 0; i < nuc; i++) { const x = x0 + 8 + i * (x1 - x0 - 90) / nuc; H.blob(x, tk.y, 7, '#7a6ab8', 0.9); const na = Math.round(ST.ac * 3 + 0.5); for (let a = 0; a < 3; a++) if (a < na) H.dot(x + (a - 1) * 6, tk.y - 11 - (a % 2) * 3, 2.1, '#ffd24a'); }
          const px = x1 - 70; g.fillStyle = '#39a0ff'; g.globalAlpha = 0.5 + 0.5 * ST.C; draw.roundRect(g, px, tk.y - 6, 26, 12, 3); g.fill(); g.globalAlpha = 1; draw.label(g, 'CRE', px + 13, tk.y + 2, { size: 8.5, col: '#041020', bold: true }); H.blob(px + 13, tk.y - 16, 5 + 4 * ST.C, '#39e1ff', 0.3 + 0.7 * ST.C); draw.label(g, 'pCREB\u00b7CBP', px + 13, tk.y - 28, { size: 8.5, col: '#39e1ff', bg: true });
          g.fillStyle = '#e0e0f0'; draw.roundRect(g, px + 32, tk.y - 5, 32, 10, 3); g.fill(); draw.label(g, 'gene', px + 48, tk.y + 1, { size: 8.5, col: '#202040' });
          const act = tk.k === 'fos' ? ST.m.fos / 40 : ST.m.bdnf / 4; const pp = ((t * (0.3 + 1.5 * clamp(act, 0, 1))) % 1); if (act > 0.05) H.blob(px + 34 + pp * 28, tk.y - 11, 4, '#ff6bd8');
          draw.label(g, tk.nm, x0, tk.y + 26, { size: 9.5, align: 'left', col: '#c0b0e8', bold: true });
          if (tk.me) { const mm = Math.round(S.dnmti ? 1 : 4), nb = Math.round(clamp(ST.meth * S.mecp2 * (1 - 0.8 * s421) * 4 / 0.5 * 0.5, 0, 4)); for (let i = 0; i < mm; i++) { const x = x0 + 30 + i * 36; H.dot(x, tk.y + 6, 3.2, '#ff5a5a'); if (i < nb) { H.blob(x, tk.y + 18, 7, '#9aa8b8'); } } if (nb > 0) if (big) draw.label(g, 'MeCP2 + Sin3A/HDAC (repress)', x0 + 150, tk.y + 17, { size: 8.5, align: 'left', col: '#b8c4d0', bg: true }); draw.label(g, 'me-CpG', x0 + 30, tk.y + 40, { size: 8.5, align: 'left', col: '#ff8a8a' }); }
        });
        // mRNA export and translation
        const tot = Math.min(8, Math.round((ST.m.fos / 40 + ST.m.arc / 15 + ST.m.egr / 10 + ST.m.bdnf / 4) * 3)); while (parts.mrna.length < tot) parts.mrna.push({ u: Math.random() * 0.2, k: ['fos', 'arc', 'egr', 'bdnf'][parts.mrna.length % 4] });
        for (let i = parts.mrna.length - 1; i >= 0; i--) { const q = parts.mrna[i]; q.u += dt * 0.25; if (q.u > 1) { if (parts.mrna.length > tot) { parts.mrna.splice(i, 1); continue; } q.u = 0; } const x = lerp(nx, nx - nr - 60, q.u), y = lerp(ny, sceneH * 0.82, q.u) + Math.sin(q.u * 20) * 3; H.blob(x, y, 3.2, GN[q.k].col); }
        if (big) draw.label(g, 'mRNA export \u2192 ribosomes (Arc mRNA targeted to dendrites)', nx - nr - 60, sceneH * 0.9, { size: 9.5, col: '#cfe0f0', bg: true });
        draw.label(g, 'pCREB ' + fmt(ST.C * 100, 0) + ' %   acetylation ' + fmt(ST.ac * 100, 0) + ' %   t = ' + fmt(tm, 0) + ' min', 10, sceneH - 12, { size: 10.5, align: 'left', col: '#9ad8ee', mono: true });
        H.legend([['#9aff6a', 'CaMKIV'], ['#ff9ad0', 'ERK'], ['#39e1ff', 'pCREB'], ['#ffd24a', 'histone Ac'], ['#ff5a5a', 'CpG methylation'], ['#9aa8b8', 'MeCP2']], 8, big ? 14 : sceneH - 40, W - 16);
        rC.set(fmt(pk.c * 100, 0) + ' % of CREB'); rF.set(fmt(pk.fos, 0) + '\u00d7 / ' + fmt(pk.arc, 0) + '\u00d7'); rB.set(fmt(pk.bdnf, 1) + '\u00d7 (rest ' + fmt(ST.m.bdnf, 2) + '\u00d7)'); rT.set(fmt(tm, 0) + ' min');
      }
      ctx.text(`<p><b>Excitation\u2013transcription coupling.</b> Synaptic activity opens NMDARs and L-type Cav1.2/1.3 channels; Ca\u00b2\u207a binds calmodulin, activating <b>CaMKIV</b> (in the nucleus) and the Ras\u2013ERK\u2013RSK2 pathway, which phosphorylates <b>CREB at Ser133</b> (within minutes). pCREB recruits CBP/p300, a histone acetyltransferase, to <b>CRE</b> sites and turns on <b>immediate-early genes</b> (IEGs): <b>c-fos</b> (mRNA peak ~30 min, t\u00bd \u2248 10\u201315 min; Fos protein t\u00bd \u2248 1\u20132 h; Greenberg &amp; Ziff 1984), <b>Arc</b> (mRNA targeted to active dendrites, translated locally), <b>Egr1/Zif268</b>; then secondary genes such as <b>Bdnf</b> (promoter IV, CaRF/CREB/USF) whose product feeds back via TrkB. Fos/Arc are used as markers of recently active neurons (engram cells).</p>
<p class="eq">dC/dt = k<sub>p</sub>\u00b7h([Ca])\u00b7(1\u2212C) \u2212 C/\u03c4<sub>PP1</sub>,  dm<sub>i</sub>/dt = (P<sub>i</sub>(C, Ac, me) \u2212 m<sub>i</sub>)/\u03c4<sub>i</sub>,  dp/dt = k<sub>tl</sub> m \u2212 p/\u03c4<sub>p</sub></p>
<p><b>Epigenetics.</b> Promoter access depends on chromatin: <b>histone acetylation</b> (HATs such as CBP/p300 add acetyl groups to H3/H4 tails, opening chromatin; <b>HDACs</b> remove them) and <b>DNA methylation</b> of CpG (DNMT1/3a add, TET enzymes oxidise). <b>MeCP2</b> binds methylated CpG (especially mCpA in neurons) and recruits Sin3A\u2013HDAC3/NCoR to repress transcription and modulate chromatin compaction. Neuronal activity triggers CaMKII/IV phosphorylation of MeCP2 at <b>S421</b>, releasing it from the <i>Bdnf</i> promoter and allowing induction (Chen et al. 2003; Zhou et al. 2006). In the model MeCP2 loss raises baseline <i>Bdnf</i> and compresses induction. Other layers: activity-dependent alternative splicing, miRNAs (miR-132 downstream of CREB), local translation of dendritic mRNAs controlled by FMRP, CPEB and mTORC1, and transcription-factor cascades that fix cell identity; genomic imprinting (Prader\u2013Willi/Angelman).</p>
<p><b>Methods.</b> <b>Channelrhodopsin-2</b> (470 nm, non-selective cation channel; Boyden &amp; Deisseroth) drives specific neurons; <b>halorhodopsin</b> (589 nm, Cl\u207b pump) and <b>Arch</b> silence; <b>GCaMP</b> reports Ca\u00b2\u207a; <b>CRISPR/Cas9</b> edits genes; <b>patch-seq</b> links electrophysiology to single-cell transcriptomes.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Rett syndrome</b> (X-linked <i>MECP2</i> loss-of-function; regression after 6\u201318 months, hand-wringing, seizures, apnoea; MECP2 duplication causes a severe syndrome) is partly reversible in mice when MeCP2 is restored. <b>Rubinstein\u2013Taybi syndrome</b>: CBP/EP300 mutations (reduced histone acetylation). <b>Coffin\u2013Lowry</b>: RSK2 loss. <b>HDAC inhibitors</b> (vorinostat, valproate, sodium butyrate) enhance memory in rodents and treat cancers and epilepsy; <b>DNMT inhibitors</b> (azacitidine, decitabine) treat myelodysplasia. <b>Anisomycin</b> and <b>actinomycin D</b> block consolidation. Chronic stress and cocaine alter \u0394FosB, CREB and histone marks in the nucleus accumbens; early-life adversity changes glucocorticoid-receptor promoter methylation (<i>NR3C1</i>).</div>`);
      const setM = v => { S.mode = v; sMode.set(v, true); };
      function clearD() { S.acreb = S.actD = S.aniso = S.hdaci = S.dnmti = S.s421a = false; S.mecp2 = 1;[tA, tD, tAn, tH, tM, tR, tS].forEach(x => x.set(false, true)); }
      const go = (o) => { clearD(); setM(o.mode || 'hfs'); S.strength = o.str || 0.8; sStr.set(S.strength, true); S.dur = o.dur || 6; sDur.set(S.dur, true); S.speed = o.spd || 6; sSp.set(S.speed, true); reset(); };
      stepsC = ctx.steps([
        { t: 'From synapse to nucleus', d: 'Synaptic activity is converted to long-lasting changes by gene expression. A strong stimulus opens NMDARs and L-type Cav channels in the spine; Ca\u00b2\u207a rises to micromolar levels and binds calmodulin. Press <b>Stimulate</b> (or Next) to start a 6 min stimulus; the timescale is minutes to hours (time-lapse slider).', enter() { go({}); fire(); } },
        { t: 'Kinases carry the signal to CREB', d: 'Ca\u00b2\u207a/CaM activates <b>CaMKIV</b> (nuclear) and, via Ras and ERK, <b>RSK2</b>; both phosphorylate <b>CREB Ser133</b> within ~5\u201310 min (lime and pink dots travel to the nucleus; pCREB trace). PP1 dephosphorylates it within ~30 min, so pCREB is transient. A-CREB (dominant negative) blocks the response; try it.', enter() { go({ spd: 3 }); fire(); } },
        { t: 'CRE binding and chromatin opening', d: 'pCREB dimers bind <b>CRE</b> sites and recruit <b>CBP/p300</b> (HAT): histone tails on nearby nucleosomes become acetylated (yellow marks), loosening chromatin so RNA polymerase II (pink) can initiate. Acetylation rises with pCREB and decays with HDAC activity (\u03c4 \u2248 20 min).', enter() { go({ spd: 4 }); fire(); } },
        { t: 'Immediate-early genes', d: 'IEGs need no new protein synthesis: <b>c-fos</b> mRNA rises &gt; 20-fold within ~15\u201330 min and decays by ~1 h (t\u00bd ~12 min, AU-rich 3\u2032UTR); <b>Egr1</b> similar; <b>Arc</b> mRNA is exported and trafficked to active dendrites. Fos protein peaks later (~1\u20132 h; lower plot). Actinomycin D abolishes mRNA, anisomycin blocks only the protein.', enter() { go({ spd: 8, dur: 5 }); fire(); } },
        { t: 'Late-response genes: BDNF', d: 'Fos/Jun (AP-1), CREB and other IEG products drive a second wave: <b>Bdnf</b> exon IV, Npas4, Homer1a. BDNF is secreted, acts on TrkB (autocrine/paracrine), and supports L-LTP, spine growth and survival. Note its slower mRNA kinetics (t\u00bd ~1.5 h) than c-fos. Compare all four mRNAs in the middle plot.', enter() { go({ spd: 12, dur: 10 }); fire(); } },
        { t: 'Histone acetylation: HAT vs HDAC', d: 'Inhibiting HDACs (TSA, vorinostat, valproate) holds chromatin open: acetylation stays near 90 %, promoters are more accessible and the same stimulus gives larger and longer IEG induction (this is why HDAC inhibitors enhance memory in mice). Toggle it and stimulate again.', enter() { go({ spd: 10 }); S.hdaci = true; tH.set(true, true); ST.ac = 0.9; fire(); } },
        { t: 'DNA methylation and MeCP2', d: 'Methylated CpGs (red) at the <i>Bdnf</i> promoter recruit <b>MeCP2</b> with Sin3A/HDAC3 and NCoR, which repress transcription at rest (grey). Activity \u2192 CaMKII/IV phosphorylation of MeCP2 <b>S421</b> \u2192 MeCP2 leaves the promoter \u2192 <i>Bdnf</i> induction. Methylation marks are stable through cell divisions and are removed by TET enzymes or blocked by DNMT inhibitors (azacitidine).', enter() { go({ spd: 12, dur: 10 }); fire(); } },
        { t: 'Rett syndrome', d: 'Loss of MeCP2 (<i>MECP2</i> null or mutations in the methyl-binding domain) removes this brake: baseline <i>Bdnf</i> is higher in the model but the induction range is compressed and activity-dependent control is lost (in mice Bdnf is also reduced overall, reflecting additional roles of MeCP2 in chromatin organisation). Girls with Rett develop normally for 6\u201318 months, then regress. Compare the S421A mutant: MeCP2 stays bound during activity, so induction is blunted.', enter() { go({ spd: 12, dur: 10 }); S.mecp2 = 0; tR.set(true, true); fire(); } },
        { t: 'Local translation and miRNA', d: 'Not all regulation is nuclear. <b>Arc</b>, CaMKII\u03b1, PSD-95 and GluA1 mRNAs are stored in RNA granules and translated near active synapses (mTORC1, eIF4E release, <b>CPEB</b> polyadenylation, repression by <b>FMRP</b>). microRNAs (miR-132, miR-134, miR-124) tune these mRNAs; activity-dependent alternative splicing (e.g. <i>Nrxn</i>, <i>Cacna1</i>) diversifies synaptic proteins. Loss of FMRP in fragile X disinhibits translation.', enter() { go({ spd: 10 }); S.aniso = true; tAn.set(true, true); fire(); } },
        { t: 'Methods: optogenetics and reporters', d: 'Channelrhodopsin-2 lets blue light (470 nm) depolarise only the cells that express it, so the experimenter controls which neurons fire and then reads out Fos/Arc (immediate-early genes) to label them (activity-dependent tagging, TRAP, Fos-CreER). Switch the stimulus to ChR2. GCaMP shows the Ca\u00b2\u207a signal, CRISPR edits the gene, patch-seq links physiology to transcriptome.', enter() { go({ mode: 'chr2', spd: 8 }); fire(); } }
      ]);
      reset();
      return {
        frame(dt, t) {
          tNow = t; if (!L || L.key !== ctx.W() + 'x' + ctx.H()) lay(); const { W, H: Ht, sceneH } = L;
          let n = Math.max(1, Math.min(60, Math.ceil(dt * S.speed / 0.25))), h = dt * S.speed / n; for (let i = 0; i < n; i++) step(h);
          if (!this.lp || tm - this.lp >= 0.5) { this.lp = tm; pC.push(tm, { ca: clamp(ST.Ca / 4, 0, 1), c: ST.C, ac: ST.ac }); pM.push(tm, { fos: ST.m.fos, arc: ST.m.arc, egr: ST.m.egr, bdnf: ST.m.bdnf }); pP.push(tm, { fos: clamp(ST.p.fos, 0, 1), arc: clamp(ST.p.arc, 0, 1) }); }
          if (tm > 240) { reset(); }
          drawScene(t, dt);
          const y = sceneH + 4, avail = Ht - y - 4, k = avail >= 300 ? 3 : avail >= 190 ? 2 : 1, ph = (avail - (k - 1) * 4) / k; pC.draw(g, 6, y, W - 12, ph); if (k > 1) pM.draw(g, 6, y + ph + 4, W - 12, ph); if (k > 2) pP.draw(g, 6, y + 2 * ph + 8, W - 12, ph);
        }, resize() { lay(); }
      };
    }
  });
})();
