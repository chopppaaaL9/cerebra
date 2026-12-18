/* Cell lab modules: resting potential & ion gradients ('rest'), channel structure & gating ('chstruct'), ion channel diversity & channelopathies ('channels'). */
(function () {
const GRP = 'Membrane & channels';
const COL = { na: '#ffb04a', k: '#b48cff', ca: '#7cffc9', cl: '#5ad8ff', atp: '#ffd24a', acc: '#39e1ff', head: '#6fb7d0', tail: '#2a4a5a' };
const AN = { col: '#8aa0b0', sym: 'A⁻' };

/* =====================================================================================
   MODULE 1: Resting potential and ion gradients
   ===================================================================================== */
CELL.register({
  id: 'rest', group: GRP, title: 'Resting potential & ion gradients', level: 'core',
  summary: 'The Na⁺/K⁺-ATPase cycle, leak channels, live Nernst potentials and the Goldman–Hodgkin–Katz voltage for any ion concentrations and permeabilities. Run the gradients down with ouabain, raise [K⁺]o, and see how few ions carry the charge.',
  refs: ['Kandel 6e ch.9', 'Purves 6e ch.2', 'Bear 4e ch.3', 'Hille, Ion Channels of Excitable Membranes ch.14', 'Skou 1957; Albers-Post cycle'],
  build(ctx) {
    const { g, ui, sim, draw, util } = ctx, clamp = util.clamp, lerp = util.lerp, fmt = util.fmt, rnd = util.rand;
    const F = 96485.33, R = 8.314462, T = 37, RT = R * (T + 273.15), SV = 3000; // S/V of a 10 um radius soma, cm^-1
    const D = { Ko: 5, Ki: 140, Nao: 145, Nai: 12, Clo: 110, Cli: 7, PK: 1, PNa: 0.04, PCl: 0.45, Cao: 2, Cai: 0.0001 };
    const S = Object.assign({}, D, { pump: true, dyn: false, speed: 30, A: 145 });
    const P0 = 8e-7; // cm/s for PK = 1 -> gK ~ 0.4 mS/cm2 (Rm ~ 2.5 kOhm cm2)
    let Jmax = 0, A0 = 145, simT = 0, vm = -68, ip = 0, J0 = 1, I0K = 1, I0Na = 1, hold = null;
    const cur = () => ({
      K: sim.ghkI(1, P0 * S.PK, vm, S.Ko, S.Ki, T) * 1e-6, Na: sim.ghkI(1, P0 * S.PNa, vm, S.Nao, S.Nai, T) * 1e-6, Cl: sim.ghkI(-1, P0 * S.PCl, vm, S.Clo, S.Cli, T) * 1e-6
    });
    const Jp = () => !S.pump ? 0 : Jmax * Math.pow(S.Nai / (S.Nai + 15), 1.5) * (S.Ko / (S.Ko + 1.5)) * 1.0;
    function solveV() {
      const f = V => (sim.ghkI(1, P0 * S.PK, V, S.Ko, S.Ki, T) + sim.ghkI(1, P0 * S.PNa, V, S.Nao, S.Nai, T) + sim.ghkI(-1, P0 * S.PCl, V, S.Clo, S.Cli, T)) * 1e-6 + F * Jp();
      let lo = -140, hi = 80; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2;
    }
    function calibrate() { // set pump capacity so that Na leak influx = 3 x pump flux at default gradients
      const keep = Object.assign({}, S); Object.assign(S, D, { pump: true }); Jmax = 1e-12;
      for (let i = 0; i < 30; i++) { vm = solveV(); const iNa = sim.ghkI(1, P0 * D.PNa, vm, D.Nao, D.Nai, T) * 1e-6; const j = -iNa / (3 * F); Jmax *= j / Jp(); }
      vm = solveV(); J0 = Jp(); const c = cur(); I0K = Math.abs(c.K); I0Na = Math.abs(c.Na); Object.assign(S, keep);
    }
    calibrate();
    let sticky = null;
    const rnd1 = Math.random;

    /* ----- plots ----- */
    const plot = ctx.plot({ title: 'Membrane potential and Nernst potentials', series: [{ key: 'V', label: 'Vm (GHK)', col: '#ffffff', w: 2.4 }, { key: 'K', label: 'E_K', col: COL.k }, { key: 'Na', label: 'E_Na', col: COL.na }, { key: 'Cl', label: 'E_Cl', col: COL.cl }], win: 6, xUnit: 'min', yUnit: 'mV', yMin: -100, yMax: 80 });
    const E = () => ({ K: sim.nernst(1, S.Ko, S.Ki, T), Na: sim.nernst(1, S.Nao, S.Nai, T), Cl: sim.nernst(-1, S.Clo, S.Cli, T), Ca: sim.nernst(2, S.Cao, S.Cai, T) });
    const ghk = () => sim.ghk([{ P: S.PK, z: 1, o: S.Ko, i: S.Ki }, { P: S.PNa, z: 1, o: S.Nao, i: S.Nai }, { P: S.PCl, z: -1, o: S.Clo, i: S.Cli }], T);
    let vGHK = -68, lastPush = -1;
    function push() { const e = E(); plot.push(simT / 60, { V: vm, K: e.K, Na: e.Na, Cl: e.Cl }); }

    /* ----- dynamics ----- */
    function advance(dtSim) {
      let left = dtSim, n = 0;
      while (left > 1e-9 && n++ < 30) {
        const h = Math.min(left, 2); left -= h;
        vm = solveV(); const c = cur(), j = Jp();
        S.Nai = clamp(S.Nai + h * -(c.Na / F + 3 * j) * SV * 1e6 * 1.0, 0.5, 150);
        S.Ki = clamp(S.Ki + h * -(c.K / F - 2 * j) * SV * 1e6, 5, 200);
        S.Cli = clamp(S.Cli + h * ((c.Cl / F) * SV * 1e6 - (S.pump ? 0.01 : 0.001) * (S.Cli - D.Cli)), 2, 150);
        simT += h;
      }
      sNai.set(S.Nai, true); sKi.set(S.Ki, true); sCli.set(S.Cli, true);
    }

    /* ----- controls ----- */
    const sKo = ui.slider('[K⁺] outside', 1, 20, 0.5, S.Ko, v => S.Ko = v, 'mM');
    const sKi = ui.slider('[K⁺] inside', 20, 200, 1, S.Ki, v => S.Ki = v, 'mM');
    const sNao = ui.slider('[Na⁺] outside', 20, 200, 1, S.Nao, v => S.Nao = v, 'mM');
    const sNai = ui.slider('[Na⁺] inside', 1, 80, 0.5, S.Nai, v => S.Nai = v, 'mM');
    const sClo = ui.slider('[Cl⁻] outside', 50, 150, 1, S.Clo, v => S.Clo = v, 'mM');
    const sCli = ui.slider('[Cl⁻] inside', 2, 60, 0.5, S.Cli, v => S.Cli = v, 'mM');
    const sPK = ui.slider('P_K (relative)', 0.05, 5, 0.05, S.PK, v => S.PK = v, '');
    const sPNa = ui.slider('P_Na (relative)', 0, 20, 0.01, S.PNa, v => S.PNa = v, '');
    const sPCl = ui.slider('P_Cl (relative)', 0, 5, 0.05, S.PCl, v => S.PCl = v, '');
    const tPump = ui.toggle('Na⁺/K⁺ pump on (ATP)', true, v => S.pump = v);
    const tDyn = ui.toggle('Let gradients run down / recover', false, v => S.dyn = v);
    const sSpd = ui.slider('Time scale', 1, 1000, 1, S.speed, v => S.speed = v, '× real');
    ui.button('Reset all', () => { Object.assign(S, D, { pump: true, dyn: false }); [[sKo, 'Ko'], [sKi, 'Ki'], [sNao, 'Nao'], [sNai, 'Nai'], [sClo, 'Clo'], [sCli, 'Cli'], [sPK, 'PK'], [sPNa, 'PNa'], [sPCl, 'PCl']].forEach(a => a[0].set(S[a[1]], true)); tPump.set(true, true); tDyn.set(false, true); simT = 0; plot.clear(); forced = null; stepsC && stepsC.go(0); });
    const rEK = ui.readout('E_K'), rENa = ui.readout('E_Na'), rECl = ui.readout('E_Cl'), rECa = ui.readout('E_Ca (2 mM / 100 nM)'), rV = ui.readout('Vm (GHK, no pump)'), rVp = ui.readout('Vm incl. pump current'), rQ = ui.readout('Ions moved to charge C·Vm'), rO = ui.readout('Osmolarity in − out');

    ctx.text(`<p><b>Why a resting potential?</b> The Na⁺/K⁺-ATPase builds concentration gradients (K⁺ 140 in / 5 out, Na⁺ 12 / 145, Cl⁻ 7 / 110 mM). Open <b>leak channels</b> (K2P, Kir; a few Na⁺ leaks) let each ion diffuse until the electrical gradient balances the chemical one.</p>
<p class="eq">E<sub>X</sub> = (RT/zF) ln([X]<sub>o</sub>/[X]<sub>i</sub>) = (61.5/z) log<sub>10</sub>([X]<sub>o</sub>/[X]<sub>i</sub>) mV at 37 °C</p>
<p class="eq">V<sub>m</sub> = (RT/F) ln[(P<sub>K</sub>[K]<sub>o</sub>+P<sub>Na</sub>[Na]<sub>o</sub>+P<sub>Cl</sub>[Cl]<sub>i</sub>) / (P<sub>K</sub>[K]<sub>i</sub>+P<sub>Na</sub>[Na]<sub>i</sub>+P<sub>Cl</sub>[Cl]<sub>o</sub>)</p>
<p>V<sub>m</sub> is a <b>permeability-weighted average</b> of the Nernst potentials: it sits near E<sub>K</sub> (−90 mV) because resting P<sub>K</sub> ≫ P<sub>Na</sub> (here 1 : 0.04 : 0.45), pulled a little positive by the Na⁺ leak. The pump (3 Na⁺ out : 2 K⁺ in per ATP, one net charge per cycle) adds a few mV of hyperpolarising current and, much more importantly, <b>maintains the gradients</b>. The brain spends ≈ 20–40 % of its ATP on it.</p>
<p><b>Dynamics.</b> With <i>Let gradients run down</i> on, [Na⁺]<sub>i</sub> and [K⁺]<sub>i</sub> evolve from the currents (10 µm radius soma, C = 1 µF/cm²), calibrated so the default state is steady. Turn the pump off (ouabain, digoxin, ATP loss in stroke) and Na⁺ creeps in and K⁺ out over minutes.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Hyperkalaemia</b> (plasma K⁺ &gt; 5.5 mM) depolarises every excitable cell: at 8–10 mM neurons and muscle sit near −55 mV where Nav channels inactivate (weakness, paralysis), and cardiac cells show peaked T waves, then loss of conduction and arrest. <b>Hypokalaemia</b> hyperpolarises and causes arrhythmias and weakness. <b>Digoxin/ouabain</b> inhibit the α subunit, raising [Na⁺]<sub>i</sub> and (via NCX) [Ca²⁺]<sub>i</sub>: positive inotropy. <b>Stroke/ischaemia</b>: ATP failure → pump failure → anoxic depolarisation, glutamate release and Ca²⁺ overload. Mutations: ATP1A3 (rapid-onset dystonia-parkinsonism, alternating hemiplegia of childhood), ATP1A2 (familial hemiplegic migraine 2).</div>`);

    /* ----- particles ----- */
    const parts = []; let L = null, lastSync = 0, forced = null, forcedT = 0;
    const kk = () => clamp(ctx.W() / 800, 0.4, 1) * 0.38;
    function layout() {
      const W = ctx.W(), H = ctx.H(), mob = W < 520, scH = clamp(Math.round(H * (mob ? 0.5 : 0.46)), 190, 380), ym = Math.round(scH * 0.5) - 17;
      const n = 3, xs = [0.2, 0.5, 0.8].map(f => W * f);
      const ladY = scH + 4, ladH = 80, plY = ladY + ladH + 4;
      L = { W, H, mob, scH, ym, yc: ym + 17, xs, ladY, ladH, plY, plH: Math.max(60, H - plY - 4), key: W + 'x' + H, sc: mob ? 0.9 : 1 };
      parts.length = 0; sync(true);
    }
    const zoneB = z => z === 'out' ? [44, L.ym - 6] : [L.ym + 34 + 8, L.scH - 22];
    function target() { const k = kk(), a = (c, m) => Math.max(c * k < 0.6 ? 0 : 1, Math.round(c * k)); const aNeg = Math.max(0, Math.round(S.A * k)); return [['na', 'out', a(S.Nao)], ['na', 'in', a(S.Nai)], ['k', 'out', a(S.Ko)], ['k', 'in', a(S.Ki)], ['cl', 'out', a(S.Clo)], ['cl', 'in', a(S.Cli)], ['A', 'in', aNeg]]; }
    function sync(init) {
      const tg = target(), cnt = {}; parts.forEach(p => { if (p.mode === 'bulk') cnt[p.key] = (cnt[p.key] || 0) + 1; });
      tg.forEach(([sp, zone, n]) => {
        const key = sp + zone; let c = cnt[key] || 0; const b = zoneB(zone);
        while (c < n) { parts.push({ key, sp: sp === 'A' ? AN : sp, zone, x: rnd(14, L.W - 14), y: rnd(b[0], b[1]), vx: rnd(-20, 20), vy: rnd(-20, 20), r: sp === 'A' ? 7.5 : 6.5, mode: 'bulk', a: init ? 1 : 0 }); c++; }
        if (c > n) { for (let i = parts.length - 1; i >= 0 && c > n; i--) if (parts[i].key === key && parts[i].mode === 'bulk') { parts.splice(i, 1); c--; } }
      });
    }
    function through(cx, sp, dir, dur) {
      const p = { sp, mode: 'thru', dir, u: 0, dur: dur || 0.6, cx, ox: rnd(-10, 10), ex: rnd(-14, 14), r: 6.5, a: 1, key: 'x' };
      p.y0 = dir === 'in' ? L.ym - 32 : L.ym + 34 + 32; p.y1 = dir === 'in' ? L.ym + 34 + 32 : L.ym - 32; p.x = cx; p.y = p.y0; parts.push(p);
    }
    function updateParts(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.mode === 'thru') {
          p.u += dt / p.dur; const u = clamp(p.u, 0, 1), e = util.smooth(u); p.y = lerp(p.y0, p.y1, e);
          const sx = u < 0.35 ? lerp(p.ox, 0, u / 0.35) : u < 0.7 ? 0 : lerp(0, p.ex, (u - 0.7) / 0.3); p.x = p.cx + sx;
          if (p.u >= 1) { p.mode = 'fade'; p.life = 1.2; p.vx = rnd(-20, 20); p.vy = (p.dir === 'in' ? 1 : -1) * rnd(8, 20); } continue;
        }
        const b = zoneB(p.mode === 'fade' ? (p.dir === 'in' ? 'in' : 'out') : p.zone);
        p.vx += (rnd1() - 0.5) * 200 * dt; p.vy += (rnd1() - 0.5) * 200 * dt; const s = Math.hypot(p.vx, p.vy); if (s > 40) { p.vx *= 40 / s; p.vy *= 40 / s; }
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 10 || p.x > L.W - 10) { p.vx *= -1; p.x = clamp(p.x, 10, L.W - 10); } if (p.y < b[0] || p.y > b[1]) { p.vy *= -1; p.y = clamp(p.y, b[0], b[1]); }
        if (p.mode === 'fade') { p.life -= dt; p.a = clamp(p.life / 1.2, 0, 1); if (p.life <= 0) parts.splice(i, 1); } else if (p.a < 1) p.a = Math.min(1, p.a + dt * 2);
      }
    }
    // flux events
    let aK = 0, aNa = 0, pumpPh = 0, pState = 0, pT = 0, lastPS = -1;
    const PS = ['e1', 'e1p', 'e2p', 'e2'], PC = [{ na: 3 }, { na: 3 }, { k: 2 }, { k: 2 }];
    function flux(dt) {
      const c = cur(); aK += clamp(Math.abs(c.K) / I0K * 0.9, 0, 5) * dt * (c.K > 0 ? 1 : -1); aNa += clamp(Math.abs(c.Na) / I0Na * 0.5, 0, 5) * dt * (c.Na < 0 ? 1 : -1);
      if (aK >= 1) { aK = 0; through(L.xs[1], 'k', 'out', 0.55); } else if (aK <= -1) { aK = 0; through(L.xs[1], 'k', 'in', 0.55); }
      if (aNa >= 1) { aNa = 0; through(L.xs[2], 'na', 'in', 0.55); } else if (aNa <= -1) { aNa = 0; through(L.xs[2], 'na', 'out', 0.55); }
      let st = pState;
      if (forced != null) { st = forced; forcedT += dt; if (forcedT > 1.6) { forcedT = 0; if (forced === 2) for (let i = 0; i < 3; i++) setTimeout(() => L && through(L.xs[0], 'na', 'out', 0.8), i * 160); if (forced === 3) for (let i = 0; i < 2; i++) setTimeout(() => L && through(L.xs[0], 'k', 'in', 0.8), i * 160); } }
      else if (S.pump) { pumpPh += dt * clamp(Jp() / J0, 0, 3) * 0.7; const ns = Math.floor(pumpPh * 4) % 4; if (ns !== pState) { pState = ns; if (ns === 2) for (let i = 0; i < 3; i++) setTimeout(() => L && through(L.xs[0], 'na', 'out', 0.8), i * 150); if (ns === 0) for (let i = 0; i < 2; i++) setTimeout(() => L && through(L.xs[0], 'k', 'in', 0.8), i * 150); } st = pState; }
      else st = 0;
      pT = st;
    }

    /* ----- drawing ----- */
    function drawLadder() {
      const x0 = 14, x1 = L.W - 14, y = L.ladY + 50, lo = -110, hi = 150, X = v => lerp(x0, x1, (v - lo) / (hi - lo)), e = E();
      g.save(); g.fillStyle = 'rgba(8,24,34,.6)'; g.strokeStyle = 'rgba(57,225,255,.18)'; draw.roundRect(g, 4, L.ladY, L.W - 8, L.ladH, 6); g.fill(); g.stroke();
      g.strokeStyle = '#4a7a8a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
      for (let v = -100; v <= 140; v += 20) { g.beginPath(); g.moveTo(X(v), y - 3); g.lineTo(X(v), y + 3); g.stroke(); if (!L.mob || v % 40 === 0) draw.label(g, '' + v, X(v), y + 11, { size: 9, col: '#5e8a9a', mono: true }); }
      draw.label(g, 'Equilibrium potentials (Nernst) and Vm, mV', 10, L.ladY + 9, { size: 10, align: 'left', col: '#7fb2c4', mono: true });
      const items = [['E_K', e.K, COL.k], ['E_Cl', e.Cl, COL.cl], ['Vm', vm, '#ffffff'], ['E_Na', e.Na, COL.na], ['E_Ca', e.Ca, COL.ca]];
      items.forEach(([n, v, c]) => { const xx = X(clamp(v, lo, hi)); g.fillStyle = c; g.beginPath(); if (n === 'Vm') { g.moveTo(xx, y - 1); g.lineTo(xx - 6, y - 12); g.lineTo(xx + 6, y - 12); } else { g.arc(xx, y, 4.5, 0, 6.3); } g.fill(); });
      const ord = items.filter(it => it[0] !== 'Vm').map(it => ({ it, x: X(clamp(it[1], lo, hi)) })).sort((a, b) => a.x - b.x); let lastX = -99, row = 0;
      ord.forEach(o => { row = o.x - lastX < 62 ? row + 1 : 0; lastX = o.x; draw.label(g, o.it[0] + ' ' + fmt(o.it[1], 0), o.x, y - 20 - (row % 2 ? 13 : 0), { size: 10, col: o.it[2], bold: true, mono: true, bg: true }); });
      draw.label(g, 'Vm ' + fmt(vm, 0), X(clamp(vm, lo, hi)), y - 22 - 0 + 0 + 0, { size: 10, col: '#fff', bold: true, mono: true, bg: true, alpha: 0 });
      draw.label(g, 'Vm ' + fmt(vm, 0), clamp(X(clamp(vm, lo, hi)), 30, L.W - 30), y + 24, { size: 10.5, col: '#fff', bold: true, mono: true, bg: true });
      g.restore();
    }
    function drawScene(t) {
      const { W, ym, scH, xs, sc } = L;
      draw.membrane(g, 0, ym, W, 34, { t, gaps: xs.map((x, i) => [x, i === 0 ? 28 : 18]), shade: true, above: ym - 30, below: scH - ym - 34 - 20 });
      // charge layer
      const q = clamp(Math.abs(vm) / 70, 0.15, 1); g.save(); g.globalAlpha = q; g.font = '700 12px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let x = 20; x < W - 10; x += 22) { if (xs.some(c => Math.abs(c - x) < 30)) continue; const neg = vm < 0; g.fillStyle = neg ? '#ff9a9a' : '#8ab4ff'; g.fillText(neg ? '+' : '−', x, ym - 8); g.fillStyle = neg ? '#8ab4ff' : '#ff9a9a'; g.fillText(neg ? '−' : '+', x, ym + 42); } g.restore();
      // channels
      draw.channel(g, xs[0], L.yc, 'pump', PS[pT], t, { scale: sc, cargo: PC[pT] });
      draw.channel(g, xs[1], L.yc, 'kir', 'open', t, { scale: sc });
      // Na leak: small custom pore
      const nx = xs[2]; g.save(); g.fillStyle = '#7a5a30'; g.strokeStyle = '#c89050'; g.lineWidth = 1.2; [-1, 1].forEach(s => { draw.roundRect(g, nx + s * 12 - 5, ym - 4, 10, 42, 3); g.fill(); g.stroke(); }); g.restore();
      draw.label(g, 'Na⁺/K⁺ ATPase', xs[0], L.scH - 8, { size: 10.5, bold: true, col: '#f0d060', bg: true }); draw.label(g, 'K⁺ leak (K2P/Kir)', xs[1], L.scH - 8, { size: 10.5, bold: true, col: COL.k, bg: true }); draw.label(g, 'Na⁺ leak (NALCN)', xs[2], L.scH - 8, { size: 10.5, bold: true, col: COL.na, bg: true });
      // pump substrates
      const ax = xs[0] + 36 * sc, ay = ym + 56;
      if (S.pump && (pT === 0 || (forced === 0))) { draw.ion(g, ax, ay, 'atp', 8); draw.label(g, 'ATP', ax + 14, ay, { size: 9, align: 'left', col: COL.atp, mono: true }); }
      if (pT === 1 || pT === 2) { draw.ion(g, ax, ay, 'adp', 7); draw.label(g, 'ADP', ax + 12, ay, { size: 9, align: 'left', col: '#e0c070', mono: true }); }
      if (pT === 3) { draw.ion(g, ax, ay, 'pi', 6); draw.label(g, 'Pi', ax + 10, ay, { size: 9, align: 'left', col: '#e0e0e0', mono: true }); }
      if (!S.pump) draw.label(g, 'ouabain', xs[0], ym - 16, { size: 10, col: '#ff6b6b', bold: true, bg: true });
      parts.forEach(p => { if (p.a < 1) g.globalAlpha = p.a; draw.ion(g, p.x, p.y, p.sp, p.r); g.globalAlpha = 1; });
      draw.label(g, 'Vm ' + fmt(vm, 1) + ' mV', 10, 16, { size: W < 520 ? 17 : 22, align: 'left', col: '#39e1ff', mono: true, bold: true });
      draw.label(g, 'EXTRACELLULAR', 10, ym - 20, { size: 9, align: 'left', col: COL.cl, mono: true, alpha: 0.7 }); draw.label(g, 'CYTOPLASM', 10, ym + 34 + 18, { size: 9, align: 'left', col: COL.na, mono: true, alpha: 0.7 });
      draw.label(g, S.dyn ? 'clock ' + fmt(simT / 60, 1) + ' min' : 'steady-state view', W - 10, 14, { size: 10, align: 'right', col: '#7fb2c4', mono: true });
    }
    // charge-separation insight numbers
    function insight() {
      const Cm = 1e-6 * 4 * Math.PI * 1e-6, vol = 4 / 3 * Math.PI * 1e-9; // area cm2 (r=10um), volume cm3
      const n = Cm * Math.abs(vm) * 1e-3 / 1.602e-19, tot = S.Ki * 1e-6 * vol * 6.022e23; return [n, n / tot];
    }
    let stepsC = null;
    const fx = (s, a) => { Object.assign(S, s); [[sKo, 'Ko'], [sKi, 'Ki'], [sNao, 'Nao'], [sNai, 'Nai'], [sClo, 'Clo'], [sCli, 'Cli'], [sPK, 'PK'], [sPNa, 'PNa'], [sPCl, 'PCl']].forEach(x => x[0].set(S[x[1]], true)); tPump.set(S.pump, true); tDyn.set(S.dyn, true); simT = 0; plot.clear(); forced = null; vm = solveV(); lastPush = -1; };
    stepsC = ctx.steps([
      { t: 'Ion gradients across the bilayer', d: 'A bilayer ≈ 4–5 nm thick (specific capacitance ≈ 1 µF/cm²) separates two salt solutions. Outside: <b>Na⁺ 145, Cl⁻ 110, K⁺ 5</b> mM. Inside: <b>K⁺ 140, Na⁺ 12, Cl⁻ 7</b> mM plus large impermeant anions A⁻ (proteins, nucleotides, glutamate) that make the cytoplasm electroneutral. The ladder below shows where each ion would sit at equilibrium: E_K ≈ −89, E_Cl ≈ −74 (mature neuron), E_Na ≈ +67, E_Ca ≈ +128 mV.', enter() { fx(D); } },
      { t: 'The pump (1): E1 binds 3 Na⁺ and ATP', d: 'The Na⁺/K⁺-ATPase (α subunit 10 TM, ~110 kDa, plus β and FXYD) cycles via the <b>Post–Albers</b> scheme. In <b>E1</b> the ion-binding sites face the cytoplasm with high affinity for <b>3 Na⁺</b> (K<sub>0.5</sub> ≈ 15 mM, so it is half-saturated near resting [Na⁺]<sub>i</sub> and sensitive to Na⁺ load) and for <b>ATP</b>. One ATP is consumed per cycle.', enter() { fx(D); forced = 0; } },
      { t: 'The pump (2): phosphorylation, Na⁺ out', d: 'ATP phosphorylates Asp369, giving <b>E1P</b>; the Na⁺ become occluded. A conformational change to <b>E2P</b> opens the sites to the outside, lowers Na⁺ affinity and the <b>3 Na⁺ are released outward</b> against their gradient (ADP leaves). Ouabain/digoxin lock the E2P state from outside.', enter() { fx(D); forced = 2; } },
      { t: 'The pump (3): 2 K⁺ in, dephosphorylation', d: 'E2P binds <b>2 K⁺</b> from outside (K<sub>0.5</sub> ≈ 1.5 mM) which triggers dephosphorylation (Pi released) to E2(K⁺)<sub>2</sub>; ATP binding to E2 then accelerates return to E1 and <b>2 K⁺ are released inside</b>. Net: <b>3 Na⁺ out, 2 K⁺ in, 1 ATP</b>: one net positive charge leaves per cycle, so the pump is <b>electrogenic</b> (adds ≈ −3 to −10 mV). Turnover ≈ 100 s⁻¹ per pump.', enter() { fx(D); forced = 3; } },
      { t: 'K⁺ leak only: Vm = E_K', d: 'Make the membrane permeable <b>only to K⁺</b> (P<sub>Na</sub> and P<sub>Cl</sub> ≈ 0). K⁺ leaves down its concentration gradient, leaving uncompensated negative A⁻; the growing field opposes further efflux until it balances the chemical gradient: Vm = E<sub>K</sub> = 61.5 log(5/140) ≈ <b>−89 mV</b>. Only ≈ 10⁻⁵ of the intracellular K⁺ moves to establish this.', enter() { fx(Object.assign({}, D, { PNa: 0, PCl: 0 })); } },
      { t: 'Nernst for every ion', d: 'Each ion has its own equilibrium potential. Change a concentration slider and watch that ion\'s marker move on the ladder: ×10 in [K⁺]<sub>o</sub> ratio shifts E_K by 61.5 mV (the log is the key). Driving force = Vm − E<sub>ion</sub>, and I = g (Vm − E<sub>ion</sub>). Here the chloride gradient is that of an <b>immature neuron</b> (NKCC1 dominant, [Cl⁻]<sub>i</sub> ≈ 25 mM → E_Cl ≈ −40 mV, GABA depolarising); mature neurons use <b>KCC2</b> to lower [Cl⁻]<sub>i</sub> to ≈ 5–7 mM (E_Cl ≈ −75 to −80 mV, GABA hyperpolarising).', enter() { fx(Object.assign({}, D, { Cli: 25 })); } },
      { t: 'GHK: Vm is a weighted average', d: 'Restore the normal permeabilities P<sub>K</sub> : P<sub>Na</sub> : P<sub>Cl</sub> = 1 : 0.04 : 0.45. The GHK equation gives Vm ≈ −70 mV (≈ −74 mV once the pump current is added): close to E_K but pulled positive by the Na⁺ and Cl⁻ leaks. Try raising P<sub>Na</sub>: at the peak of an action potential P<sub>Na</sub> : P<sub>K</sub> ≈ 20 : 1 and Vm heads toward E_Na (slider P<sub>Na</sub> to 20).', enter() { fx(D); } },
      { t: 'How many ions? The charge separation is tiny', d: 'A 10 µm-radius soma has C<sub>m</sub> ≈ 12.6 pF. Q = C V: at −70 mV only about <b>5 × 10⁶ ions</b> (read the live readout) sit as excess charge on the two membrane faces, within ~1 nm of the bilayer. The cell holds ≈ 3.5 × 10¹⁴ K⁺: a fraction of order <b>10⁻⁸</b>. The bulk cytoplasm and bath are electrically neutral. This is why one action potential barely changes concentrations, and why Nernst potentials can be treated as constant on the ms scale.', enter() { fx(D); } },
      { t: 'Pump off: gradients run down', d: 'Block the pump (ouabain) and let concentrations evolve (time scale 300×). The leaks continue, so [Na⁺]<sub>i</sub> rises, [K⁺]<sub>i</sub> falls, E_K and E_Na converge, and Vm depolarises toward ≈ −50 mV or higher over minutes. This is what happens within minutes in ischaemia (anoxic depolarisation). Restore the pump to recover. Note that the immediate hyperpolarising pump current (few mV) disappears at once.', enter() { fx(D); S.pump = false; tPump.set(false, true); S.dyn = true; tDyn.set(true, true); S.speed = 300; sSpd.set(300, true); plot.set('win', 30); } },
      { t: 'Donnan equilibrium and cell volume', d: 'Impermeant anions A⁻ trapped inside attract permeant cations and repel Cl⁻, so without active pumping the system would reach a <b>Gibbs–Donnan</b> state with V<sub>m</sub> = E_K = E_Cl and an excess of osmolytes inside: <b>water follows, the cell swells and bursts</b>. Check the osmolarity readout as the pump is off: inside − outside grows positive. Active Na⁺ extrusion makes the membrane effectively impermeable to Na⁺ in the steady state and thereby sets cell volume; KCC2/NKCC1 and aquaporins/volume-regulated anion channels fine-tune it.', enter() { fx(D); S.pump = false; tPump.set(false, true); S.dyn = true; tDyn.set(true, true); S.speed = 600; sSpd.set(600, true); plot.set('win', 60); } },
      { t: 'Hyperkalaemia', d: 'Raise [K⁺]<sub>o</sub> from 5 to 10 mM (Ko slider = 10): E_K shifts by 61.5 log 2 ≈ +18 mV and Vm depolarises by ≈ 15 mV to roughly −58 mV. Chronic depolarisation inactivates Nav channels (h falls) so excitable tissue becomes <b>less</b> excitable, while heart cells lose conduction. Try Ko = 3 mM (hypokalaemia): hyperpolarisation, ectopic beats. Many neurons also rely on astrocytic K⁺ buffering (Kir4.1, spatial buffering) to keep [K⁺]<sub>o</sub> ≈ 3 mM.', enter() { fx(Object.assign({}, D, { Ko: 10 })); } }
    ]);

    reset();
    function reset() { layout(); vm = solveV(); push(); }
    return {
      frame(dt, t) {
        if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout();
        if (!S.dyn) S.A = Math.max(0, S.Ki + S.Nai - S.Cli);
        if (S.dyn) advance(dt * S.speed); else { vm = solveV(); simT += dt * S.speed; }
        vGHK = ghk(); if (t - lastPush > 0.05) { lastPush = t; push(); }
        if (t - lastSync > 0.3) { lastSync = t; sync(false); }
        flux(dt); updateParts(dt); drawScene(t); drawLadder(); plot.draw(g, 6, L.plY, L.W - 12, L.plH);
        const e = E(), ins = insight(), osm = (S.Nai + S.Ki + S.Cli + S.A) - (S.Nao + S.Ko + S.Clo + 44);
        rEK.set(fmt(e.K, 1) + ' mV'); rENa.set(fmt(e.Na, 1) + ' mV'); rECl.set(fmt(e.Cl, 1) + ' mV'); rECa.set(fmt(e.Ca, 0) + ' mV'); rV.set(fmt(vGHK, 1) + ' mV'); rVp.set(fmt(vm, 1) + ' mV');
        rQ.set(ins[0].toExponential(1) + ' = ' + ins[1].toExponential(0) + ' of cytosolic K⁺'); rO.set((osm > 0 ? '+' : '') + fmt(osm, 0) + ' mOsm' + (osm > 15 ? '  (swelling)' : osm < -15 ? '  (shrinking)' : ''));
      },
      resize() { layout(); }
    };
  }
});

/* =====================================================================================
   MODULE 2: Channel structure and gating (Nav / Kv)
   ===================================================================================== */
CELL.register({
  id: 'chstruct', group: GRP, title: 'Channel structure & gating (Nav, Kv)', level: 'advanced',
  summary: 'Four-domain Nav and tetrameric Kv channels in cross-section and unfolded S1–S6 topology: S4 voltage sensors, the gating charge, S4–S5 coupling to the S6 gate, the K⁺ selectivity filter (knock-on conduction, dehydration) and the DEKA Na⁺ filter, IFM and N-type inactivation, β subunits. Run a voltage-clamp step and watch gating currents precede ionic current.',
  refs: ['Kandel 6e ch.8', 'Hille ch.3–5, 13', 'Catterall 2000, Neuron 26:13', 'Doyle et al. 1998 (KcsA), Science 280:69', 'Long, Campbell & MacKinnon 2005 (Kv1.2)', 'Payandeh et al. 2011 (NavAb)'],
  build(ctx) {
    const { g, ui, sim, draw, util } = ctx, clamp = util.clamp, lerp = util.lerp, fmt = util.fmt, smooth = util.smooth, rnd = util.rand;
    const NCH = 5000, QE = 1.602e-19;
    const PAR = {
      nav: { Vh: [-42, -34, -38, -50], k: [8.5, 8.5, 8.5, 9], tau: [0.45, 0.45, 0.45, 1.8], q: [3.2, 3.2, 3.2, 3.2], E: 60, gam: 20 },
      kv: { Vh: [-30, -30, -30, -30], k: [9, 9, 9, 9], tau: [4.5, 4.5, 4.5, 4.5], q: [3.3, 3.3, 3.3, 3.3], E: -90, gam: 15 }
    };
    const S = { type: 'nav', view: 'section', Vc: 0, Vh: -90, Vman: -90, loop: true, noIn: false, beta: false, speed: 3 };
    const st = { x: [0, 0, 0, 0], o: 0, i: 0, Ig: 0, Ii: 0, V: -90, ms: 0, po: 0 };
    const P = () => PAR[S.type];
    const sh = () => (S.type === 'nav' && S.beta ? -7 : 0);
    const xinf = (k, V) => 1 / (1 + Math.exp(-(V - P().Vh[k] - sh()) / P().k[k]));
    const tauS = (k, V) => Math.max(0.04, P().tau[k] / Math.cosh((V - P().Vh[k] - sh()) / (2 * P().k[k])));
    const konI = () => S.type === 'nav' ? (S.noIn ? 0.004 : 2.2 * (S.beta ? 1.7 : 1)) : (S.noIn ? 0 : 0.1 + (S.beta ? 0.5 : 0));
    const koffI = V => S.type === 'nav' ? 0.05 * Math.exp(-(V + 70) / 20) : 0.04;
    function settle(V) {
      for (let k = 0; k < 4; k++) st.x[k] = xinf(k, V);
      const act = S.type === 'nav' ? st.x[0] * st.x[1] * st.x[2] : st.x[0] * st.x[1] * st.x[2] * st.x[3]; st.o = act;
      let i = 0; for (let n = 0; n < 40; n++) { const on = konI() * (S.type === 'nav' ? st.x[3] : st.o); i = on / (on + koffI(V) + 1e-9); } st.i = i; st.V = V; st.Ig = 0; st.Ii = 0;
    }
    function step(V, dt) {
      const p = P(); let dq = 0; st.V = V;
      for (let k = 0; k < 4; k++) { const xi = xinf(k, V), a = 1 - Math.exp(-dt / tauS(k, V)), d = (xi - st.x[k]) * a; st.x[k] += d; dq += p.q[k] * d; }
      st.Ig = NCH * dq / dt * QE * 1e3 * 1e12; // pA
      const act = S.type === 'nav' ? st.x[0] * st.x[1] * st.x[2] : st.x[0] * st.x[1] * st.x[2] * st.x[3];
      st.o += (act - st.o) * (1 - Math.exp(-dt / (S.type === 'nav' ? 0.15 : 1.0)));
      const on = konI() * (S.type === 'nav' ? st.x[3] : st.o); st.i = clamp(st.i + dt * (on * (1 - st.i) - koffI(V) * st.i), 0, 1);
      st.po = st.o * (1 - st.i); st.Ii = NCH * p.gam * st.po * (V - p.E) * 1e-6; // nA
      st.ms += dt;
    }
    const Vcmd = tm => S.loop ? ((tm % 24) < 2 || (tm % 24) >= 14 ? S.Vh : S.Vc) : S.Vman;

    /* ----- plots ----- */
    const plV = ctx.plot({ title: 'Command voltage', series: [{ key: 'V', label: 'Vm', col: '#39e1ff' }], win: 24, xUnit: 'ms', yUnit: 'mV', yMin: -110, yMax: 70 });
    const plG = ctx.plot({ title: 'Gating current (S4 charge movement, N = 5000 channels)', series: [{ key: 'Ig', label: 'I_gate', col: '#ffb04a' }], win: 24, xUnit: 'ms', yUnit: 'pA' });
    const plI = ctx.plot({ title: 'Ionic current', series: [{ key: 'I', label: 'I_ion', col: '#7cffc9' }], win: 24, xUnit: 'ms', yUnit: 'nA' });
    const pushP = () => { plV.push(st.ms, { V: st.V }); plG.push(st.ms, { Ig: st.Ig }); plI.push(st.ms, { I: st.Ii }); };

    /* ----- controls ----- */
    const selT = ui.select('Channel', [['nav', 'Nav: voltage-gated Na⁺ (4 domains)'], ['kv', 'Kv: voltage-gated K⁺ (tetramer)']], 'nav', v => { S.type = v; settle(Vcmd(st.ms)); clearPlots(); });
    const selV = ui.select('View', [['section', 'Cross-section (membrane)'], ['topology', 'Unfolded topology S1–S6'], ['filter', 'Selectivity filter close-up']], 'section', v => S.view = v);
    const sVc = ui.slider('Test voltage', -60, 60, 5, S.Vc, v => S.Vc = v, 'mV');
    const tLoop = ui.toggle('Run voltage-clamp steps (−90 → test → −90)', true, v => { S.loop = v; if (!v) settle(S.Vman); clearPlots(); });
    const sVm = ui.slider('Manual membrane potential', -120, 60, 5, S.Vman, v => { S.Vman = v; if (!S.loop) settle(v); }, 'mV');
    const tIn = ui.toggle('Inactivation particle absent (IFM→IQM / ShB Δ6–46)', false, v => { S.noIn = v; });
    const tBeta = ui.toggle('β subunit present (Navβ1 / Kvβ1)', false, v => { S.beta = v; });
    const sSp = ui.slider('Slow motion', 0.3, 20, 0.1, S.speed, v => S.speed = v, 'ms/s');
    const rS4 = ui.readout('S4 sensors up (I–IV)'), rPo = ui.readout('P(open)  /  inactivated'), rQ = ui.readout('Gating charge moved'), rPh = ui.readout('State');
    function clearPlots() { plV.clear(); plG.clear(); plI.clear(); st.ms = 0; }

    ctx.text(`<p><b>Voltage-gated channels</b> share one architecture: a pore-forming α subunit of <b>four repeats</b> (Nav, Cav: one ~260 kDa polypeptide of domains DI–DIV; Kv: four identical ~70 kDa subunits), each with six transmembrane helices. <b>S1–S4</b> form a voltage-sensing domain (VSD); <b>S5–S6</b> from all four repeats form the central pore with the <b>P-loop</b> selectivity filter and the cytoplasmic S6 bundle that acts as the gate.</p>
<p><b>S4</b> carries 4–7 Arg/Lys every third residue. At rest the field (~ 7 MV/cm across 4 nm) pulls it inward; depolarisation moves it outward by ~ 0.2 nm in a sliding-helix/helical-screw motion, transferring ~ 12–14 e<sub>0</sub> per channel (<b>gating charge</b>, ≈ 3 e<sub>0</sub> per sensor) across the field. This charge movement is itself a small, fast, capacitive-like <b>gating current</b> that precedes ionic current. The S4–S5 linker couples the sensor to the S6 gate.</p>
<p class="eq">x<sub>k</sub> ∞ = 1/(1+exp(−(V−V<sub>½</sub>)/k)),  Q = Σ q<sub>k</sub> x<sub>k</sub>  (q ≈ 3 e<sub>0</sub>),  I<sub>gate</sub> = N Σ q<sub>k</sub> dx<sub>k</sub>/dt,  I<sub>ion</sub> = N γ P<sub>o</sub> (V−E)</p>
<p>The simulation uses four two-state sensors per channel with voltage-dependent time constants. Nav opens when sensors I–III are up; DIV (slower) then drives <b>fast inactivation</b> by freeing the III–IV linker whose IFM motif plugs the inner mouth (kinetics ≈ 1 ms). Kv opens when all four sensors are up and inactivates by an <b>N-type ball-and-chain</b> (Shaker N-terminus, or Kvβ1) that enters the open pore.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Pore blockers: <b>TTX</b>/saxitoxin plug the outer Nav filter (DI–DIV EEDD/DEKA vestibule); <b>4-aminopyridine</b> and TEA block Kv from the cytoplasmic/outer side. Gating modifiers: <b>scorpion α-toxins</b> hold the DIV sensor and slow inactivation; <b>tarantula toxins (e.g. hanatoxin)</b> trap Kv VSDs. Local anaesthetics bind the S6 pore-lining Phe in open/inactivated states. <b>Channelopathies</b> map to structure: SCN4A R→Q/H in S4 (gating-pore leak, hypokalaemic periodic paralysis), SCN1A pore-region truncations (Dravet), SCN2A/8A, KCNA1 Kv1.1 (episodic ataxia type 1, S6 and VSD mutations), IFM-site SCN mutations (persistent Na⁺ current), KCNQ2 VSD mutations (neonatal epilepsy).</div>`);

    /* ----- layout ----- */
    let L = null;
    function layout() {
      const W = ctx.W(), H = ctx.H(), mob = W < 520, sc = clamp((W / 2 - 22) / 205, 0.5, 1.15);
      const nPl = H >= 640 ? 3 : 2, plH = clamp(Math.round(H * (nPl === 3 ? 0.12 : 0.17)), 64, 120), plTot = nPl * (plH + 5);
      const sceneH = Math.max(210, H - plTot - 6), Tm = clamp(sceneH * 0.36, 82, 150), y0 = Math.round((sceneH - Tm) / 2 + 4);
      L = { W, H, mob, sc, nPl, plH, sceneH, Tm, y0, y1: y0 + Tm, cx: W / 2, key: W + 'x' + H };
    }
    // protocol/pointer
    const tips = []; let tipText = null;
    const addTip = (x, y, w, h, t, d) => tips.push([x, y, w, h, t, d]);
    /* ----- drawing helpers ----- */
    const wrapT = (tx, w, sz) => { const cpl = Math.max(8, Math.floor(w / (sz * 0.52))); return String(tx).split('\n').map(par => { const ws = par.split(' '); let line = '', out = []; ws.forEach(wd => { if ((line + ' ' + wd).trim().length > cpl) { out.push(line); line = wd; } else line = (line + ' ' + wd).trim(); }); out.push(line); return out.join('\n'); }).join('\n'); };
    const dl = (gg, tx, x, y, o) => draw.label(gg, o && o.maxW ? wrapT(tx, o.maxW, o.size || 12) : tx, x, y, o);
    function rod(x, yt, yb, w, c, hi) { g.fillStyle = c; draw.roundRect(g, x - w / 2, yt, w, yb - yt, w / 2); g.fill(); g.fillStyle = 'rgba(255,255,255,' + (hi || 0.2) + ')'; draw.roundRect(g, x - w * 0.32, yt + 3, w * 0.26, Math.max(2, yb - yt - 6), w * 0.13); g.fill(); }
    function water(x, y, r, a) { g.save(); g.globalAlpha = (a == null ? 1 : a); g.fillStyle = '#7fc8f0'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(x - r * 0.55, y + r * 0.6, r * 0.38, 0, 6.3); g.arc(x + r * 0.55, y + r * 0.6, r * 0.38, 0, 6.3); g.fill(); g.restore(); }
    function shell(x, y, n, R, r, t, a) { for (let i = 0; i < n; i++) { const th = i / Math.max(1, n) * 6.283 + t * 0.7; water(x + Math.cos(th) * R, y + Math.sin(th) * R * 0.85, r, a); } }
    const sensorUp = k => st.x[k];
    // gate opening: Nav needs o*(1-i)? The visual gate follows activation o; plug follows i
    const ballPlug = () => st.i;

    /* ----- section view ----- */
    function drawSection(t) {
      const { W, cx, sc, y0, y1, Tm, sceneH } = L, nav = S.type === 'nav', gate = smooth(clamp(st.o * 1.05, 0, 1));
      // bilayer
      g.fillStyle = 'rgba(42,74,90,.55)'; g.fillRect(0, y0, W, Tm); g.fillStyle = COL.head; for (let x = 4; x < W; x += 9) { g.beginPath(); g.arc(x, y0 + 3, 3.6, 0, 6.3); g.arc(x, y1 - 3, 3.6, 0, 6.3); g.fill(); }
      dl(g, 'EXTRACELLULAR', 8, y0 - 12, { size: 9, align: 'left', col: COL.cl, mono: true, alpha: 0.75 }); dl(g, 'CYTOPLASM', 8, y1 + 14, { size: 9, align: 'left', col: COL.na, mono: true, alpha: 0.75 });
      tips.length = 0;
      const sideInfo = [nav ? { n: 'DIII', k: 2 } : { n: 'subunit A', k: 0 }, nav ? { n: 'DIV', k: 3 } : { n: 'subunit C', k: 2 }];
      const lumenW = lerp(2, 17, gate) * sc;
      // water lumen
      g.fillStyle = 'rgba(90,170,220,.22)'; g.beginPath(); g.moveTo(cx - 8 * sc, y0 - 6); g.lineTo(cx + 8 * sc, y0 - 6); g.lineTo(cx + 10 * sc, y0 + Tm * 0.28); g.lineTo(cx + 19 * sc, y0 + Tm * 0.52); g.lineTo(cx + lumenW, y1 + 8); g.lineTo(cx - lumenW, y1 + 8); g.lineTo(cx - 19 * sc, y0 + Tm * 0.52); g.lineTo(cx - 10 * sc, y0 + Tm * 0.28); g.closePath(); g.fill();
      [-1, 1].forEach((sd, idx) => {
        const info = sideInfo[idx], k = info.k, X = d => cx + sd * d * sc, s4 = sensorUp(k), dis = s4 * 0.2 * Tm;
        // VSD helices S1-S3
        [[168, 'S1'], [146, 'S2'], [124, 'S3']].forEach(([d, nm], j) => { rod(X(d), y0 - 8, y1 + 8, 13 * sc, '#4f6f8c'); addTip(X(d) - 7 * sc, y0 - 8, 14 * sc, Tm + 16, nm, nm === 'S1' ? 'S1–S3 of the voltage-sensing domain hold the S4 sensor in a gating-charge transfer centre: conserved acidic residues (E/D) and the Phe "charge transfer centre" catalyse the passage of S4 arginines.' : nm === 'S2' ? 'S2 carries acidic countercharges (Glu/Asp) that form salt bridges with S4 Arg. Gating charge transfer centre (Phe) on S2.' : 'S3 completes the VSD "crown" around S4. The S3b–S4 paddle is the target of tarantula toxins.'); });
        // S4
        const s4x = X(102), s4t = y0 - 8 - dis, s4b = y1 - 4 - dis;
        rod(s4x, s4t, s4b, 14 * sc, '#ff9a2a', 0.3); g.font = '700 ' + Math.round(13 * sc + 2) + 'px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
        for (let r = 0; r < 4; r++) g.fillText('+', s4x, s4t + 12 + r * (s4b - s4t - 24) / 3);
        addTip(s4x - 8 * sc, s4t, 16 * sc, s4b - s4t, 'S4 voltage sensor', 'Every third residue is Arg/Lys (R1–R4+). Inward-directed field holds it down at rest. Depolarisation moves it ~ 0.2 nm outward, carrying ~ 3 e0 across the field = gating charge (≈ 12–14 e0 per channel).');
        // S4-S5 linker
        g.strokeStyle = '#f0c060'; g.lineWidth = 4 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(s4x, s4b + 2); g.quadraticCurveTo(X(78), y1 + 24 * sc - dis * 0.5, X(48), y1 + 2); g.stroke(); addTip(X(78) - 14, y1 + 6, 28, 22, 'S4–S5 linker', 'Amphipathic helix coupling the voltage sensor to the S5/S6 pore domain: as S4 moves outward the linker pulls the S6 helices apart and opens the gate.');
        // S5
        rod(X(46), y0 - 4, y1 + 4, 13 * sc, '#3d8fa8'); addTip(X(46) - 7 * sc, y0, 14 * sc, Tm, 'S5', 'Outer pore helix. S5 and S6 of the four repeats surround the pore; the P-helix and selectivity filter lie between them.');
        // P helix & filter strand
        g.strokeStyle = '#7fe0c0'; g.lineWidth = 7 * sc; g.beginPath(); g.moveTo(X(42), y0 + 3); g.lineTo(X(11), y0 + Tm * 0.14); g.stroke();
        g.strokeStyle = '#9fe8cf'; g.lineWidth = 5 * sc; g.beginPath(); g.moveTo(X(9), y0 - 4); g.lineTo(X(9), y0 + Tm * 0.29); g.stroke();
        for (let c = 0; c < 4; c++) { g.fillStyle = '#ff6b6b'; g.beginPath(); g.arc(X(5), y0 + 2 + c * Tm * 0.07, 2.6 * sc + 0.6, 0, 6.3); g.fill(); }
        addTip(X(9) - 6, y0 - 4, 12, Tm * 0.3, 'Selectivity filter', nav ? 'DEKA ring (Asp-Glu-Lys-Ala, one from each domain) in the P-loops: Na⁺ passes with one water, K⁺ is too large (P_Na/P_K ≈ 12).' : 'TVGYG backbone carbonyls (red) form 4 K⁺ sites that mimic the water shell: K⁺ passes dehydrated, Na⁺ is excluded (selectivity ≈ 1000 : 1).');
        // S6 (inner helix): top near lumen, bottom crossing
        g.strokeStyle = '#39d0f0'; g.lineWidth = 11 * sc; g.beginPath(); g.moveTo(X(13), y0 + Tm * 0.3); g.lineTo(X(19), y0 + Tm * 0.52); g.lineTo(X(Math.max(2, lumenW / sc + 6)), y1 + 6); g.stroke();
        addTip(X(17) - 7 * sc, y0 + Tm * 0.3, 14 * sc, Tm * 0.7, 'S6 (pore-lining, gate)', 'S6 helices cross at the cytoplasmic end (the "bundle crossing" gate). Gly/Pro hinge bends them open. Local anaesthetics and many Nav/Kv drugs bind the S6 Phe/Tyr.');
        // labels
        if (sc > 0.78) [['S1', 168], ['S2', 146], ['S3', 124], ['S4', 102], ['S5', 46]].forEach(([n, d]) => dl(g, n, X(d), y0 - 20 - (n === 'S4' ? dis : 0), { size: 9.5, col: n === 'S4' ? '#ffb04a' : '#9ec4d8', mono: true, bold: true }));
        else [['S4', 102], ['S5', 46]].forEach(([n, d]) => dl(g, n, X(d), y0 - 20 - (n === 'S4' ? dis : 0), { size: 9.5, col: n === 'S4' ? '#ffb04a' : '#9ec4d8', mono: true, bold: true }));
        dl(g, info.n + (nav ? '' : ''), X(146), y1 + 30, { size: 10.5, col: '#cfeaf4', bold: true, bg: true });
      });
      dl(g, 'S6', cx, y0 + Tm * 0.5 - 0, { size: 9, col: '#06202a', mono: true, bold: true, alpha: gate < 0.5 ? 0 : 0.0 });
      dl(g, nav ? '2 of 4 domains shown (DI, DII behind)' : '2 of 4 subunits shown', 8, sceneH - 8, { size: 9, col: '#7fb2c4', mono: true, align: 'left' });
      dl(g, 'S6 gate ' + (gate > 0.5 ? 'OPEN' : 'closed'), cx, y0 - 36, { size: 10, col: gate > 0.5 ? '#7cffc9' : '#ff9a8a', bold: true, bg: true });
      // inactivation particle
      const pl = ballPlug(), anchor = nav ? [cx - 20 * sc, y1 + 6] : (S.beta ? [cx + 60 * sc, y1 + 44 * sc] : [cx + 110 * sc, y1 + 6]);
      const rest = nav ? [cx - 62 * sc, y1 + 62 * sc] : [cx + 62 * sc, y1 + 68 * sc], plug = [cx, y1 + 16 * sc], bx = lerp(rest[0], plug[0], pl), by = lerp(rest[1], plug[1], pl) + Math.sin(t * 3) * 2 * (1 - pl);
      if (!S.noIn || true) { g.globalAlpha = S.noIn ? 0.25 : 1; g.strokeStyle = '#ff8aa8'; g.lineWidth = 2.4 * sc; g.beginPath(); g.moveTo(anchor[0], anchor[1]); g.bezierCurveTo(anchor[0], anchor[1] + 40 * sc, bx + (nav ? -26 : 26) * sc, by + 20 * sc, bx, by); g.stroke(); g.fillStyle = '#ff5a86'; g.beginPath(); g.arc(bx, by, 9 * sc + 1, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.font = '700 ' + Math.round(7.5 * sc + 1) + 'px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nav ? 'IFM' : 'N', bx, by); g.globalAlpha = 1; dl(g, nav ? 'III–IV linker + IFM' : (S.beta ? 'Kvβ1 N-terminus (ball)' : 'N-terminal ball + chain'), bx + (nav ? -4 : 4), by + 18 * sc + 4, { size: 9, col: '#ff9ab4', bg: true, align: nav ? 'center' : 'center' }); addTip(bx - 12, by - 12, 24, 24, nav ? 'IFM inactivation particle' : 'N-type ball and chain', nav ? 'The DIII–DIV linker carries the Ile-Phe-Met motif that docks at the inner mouth of the open pore within ~ 1 ms, blocking it (fast inactivation). Recovery needs repolarisation.' : 'The N-terminal ball (Shaker residues 1–20) on a flexible chain (~ 60 residues) enters the open pore through lateral fenestrations and plugs it: N-type inactivation, shortening with chain length.'); }
      // beta subunit
      if (S.beta) {
        if (nav) { const bxp = cx + 186 * sc, byp = y0 - 36 * sc; rod(bxp, y0 - 6, y1 + 4, 9 * sc, '#c08ae0'); g.fillStyle = '#c08ae0'; g.beginPath(); g.ellipse(bxp, byp, 15 * sc, 11 * sc, 0, 0, 6.3); g.fill(); dl(g, 'β1 (Ig fold)', bxp, byp - 16 * sc, { size: 9, col: '#d4a8f0', bg: true }); addTip(bxp - 16, byp - 12, 32, 24, 'Navβ1 / β2', 'Single-TM β subunits with extracellular Ig domains: accelerate inactivation, shift V½ of activation negative (≈ −5 to −10 mV), boost surface expression. β2/β4 link to cell adhesion; β4 gives resurgent Na⁺ current.'); }
        else { g.fillStyle = '#c08ae0'; draw.roundRect(g, cx + 22 * sc, y1 + 36 * sc, 76 * sc, 28 * sc, 8); g.fill(); dl(g, 'T1 + Kvβ (AKR, NADPH)', cx + 60 * sc, y1 + 50 * sc, { size: 9, col: '#2a0a3a', bold: true }); addTip(cx + 22 * sc, y1 + 36 * sc, 76 * sc, 28 * sc, 'Kvβ subunit', 'Cytoplasmic aldo-keto reductase tetramer docked on the T1 domain. Kvβ1 (and Kvβ3) N-termini act as N-type inactivation balls: converting Kv1.1/1.2 delayed rectifiers into A-type channels. Redox/NADPH sensitive.'); }
      }
      // ion flow through pore
      flow();
      drawRing(W - 48 * sc - 8, Math.max(40, y0 - 52 * sc), 30 * sc);
    }
    // ion flow in section view
    const ions = [];
    let acc = 0;
    function flow(dtF) { /* updated in frame */ }
    function updateIons(dt) {
      const { y0, y1, cx, sc } = L, nav = S.type === 'nav';
      const rate = clamp(Math.abs(st.Ii) * 3.2, 0, 14); acc += rate * dt; // events/s
      while (acc >= 1 && ions.length < 40 && S.view === 'section') { acc -= 1; ions.push({ u: 0, ox: rnd(-10, 10), sp: nav ? 'na' : 'k', dir: nav ? 1 : -1 }); } if (acc > 2) acc = 0;
      for (let i = ions.length - 1; i >= 0; i--) { ions[i].u += dt / 0.55; if (ions[i].u >= 1) ions.splice(i, 1); }
    }
    function drawIons() {
      const { y0, y1, cx, sc } = L; ions.forEach(p => { const u = p.dir > 0 ? p.u : 1 - p.u, e = smooth(u), y = lerp(y0 - 40, y1 + 40, e), x = cx + (u < 0.25 || u > 0.8 ? p.ox * (u < 0.25 ? 1 - u / 0.25 : (u - 0.8) / 0.2) : 0); g.globalAlpha = clamp(Math.min(p.u * 6, (1 - p.u) * 4), 0, 1); draw.ion(g, x, y, p.sp, 7); g.globalAlpha = 1; });
    }
    // top-down ring inset
    function drawRing(x, y, r) {
      const nav = S.type === 'nav'; g.save(); g.fillStyle = 'rgba(8,24,34,.75)'; g.strokeStyle = 'rgba(57,225,255,.25)'; draw.roundRect(g, x - r - 12, y - r - 18, 2 * r + 24, 2 * r + 44, 6); g.fill(); g.stroke();
      for (let i = 0; i < 4; i++) { const a = -Math.PI / 4 + i * Math.PI / 2 - Math.PI / 2 + Math.PI / 4 * 0; const cxx = x + Math.cos(a + Math.PI / 4) * r * 0.78, cyy = y + Math.sin(a + Math.PI / 4) * r * 0.78; g.fillStyle = '#4f6f8c'; g.beginPath(); g.arc(cxx, cyy, r * 0.36, 0, 6.3); g.fill(); const s4x = cxx + Math.cos(a + Math.PI / 4) * r * 0.2, s4y = cyy + Math.sin(a + Math.PI / 4) * r * 0.2; g.fillStyle = '#ffb04a'; g.beginPath(); g.arc(s4x, s4y, r * 0.12, 0, 6.3); g.fill(); g.fillStyle = '#3d8fa8'; g.beginPath(); g.arc(x + Math.cos(a + Math.PI / 4) * r * 0.36, y + Math.sin(a + Math.PI / 4) * r * 0.36, r * 0.22, 0, 6.3); g.fill(); }
      g.fillStyle = st.po > 0.4 ? '#7cffc9' : st.i > 0.5 ? '#ff6b8a' : '#10303a'; g.beginPath(); g.arc(x, y, r * 0.2, 0, 6.3); g.fill();
      dl(g, 'top view', x, y + r + 12, { size: 9, col: '#7fb2c4', mono: true }); dl(g, nav ? 'I–IV' : '×4', x, y - r - 9, { size: 8.5, col: '#9ec4d8', mono: true }); g.restore();
    }

    /* ----- topology view ----- */
    function drawTopology(t) {
      const { W, sc, y0, Tm, y1 } = L, nav = S.type === 'nav', nd = 4, mx = 14, sp = Math.min(20, (W - 2 * mx) / (24 + 3 * 1.1)), rw = Math.max(8, sp * 0.55), gap = sp * 1.1;
      g.fillStyle = 'rgba(42,74,90,.5)'; g.fillRect(0, y0, W, Tm); g.fillStyle = COL.head; for (let x = 4; x < W; x += 9) { g.beginPath(); g.arc(x, y0 + 3, 3.4, 0, 6.3); g.arc(x, y1 - 3, 3.4, 0, 6.3); g.fill(); }
      dl(g, 'EXTRACELLULAR', 8, y0 - 36, { size: 9, align: 'left', col: COL.cl, mono: true, alpha: 0.75 }); dl(g, 'CYTOPLASM', 8, y1 + 38, { size: 9, align: 'left', col: COL.na, mono: true, alpha: 0.75 });
      tips.length = 0; const total = nd * 6 * sp + (nd - 1) * gap, xs0 = (W - total) / 2 + sp / 2, pos = []; // rod centre x
      let xcur = xs0;
      for (let d = 0; d < nd; d++) { for (let k = 0; k < 6; k++) { pos.push(xcur); xcur += sp; } xcur += gap - sp + sp; xcur -= sp; }
      // recompute properly
      xcur = xs0; for (let d = 0; d < nd; d++) { for (let k = 0; k < 6; k++) { pos[d * 6 + k] = xcur; xcur += sp; } xcur += gap - sp * 0.0; }
      const cols = ['#4f6f8c', '#4f6f8c', '#4f6f8c', '#ff9a2a', '#3d8fa8', '#39d0f0'], names = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
      const xsorted = pos.slice();
      // loops
      g.lineCap = 'round'; g.lineWidth = 2.2;
      for (let d = 0; d < nd; d++) {
        const sx = k => pos[d * 6 + k], sd = nav ? st.x[d] : st.x[d];
        for (let k = 0; k < 5; k++) { const a = sx(k), b = sx(k + 1), top = k % 2 === 1 ? true : false; if (k === 4) { g.strokeStyle = '#7fe0c0'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(a, y0 - 4); g.quadraticCurveTo((a + b) / 2, y0 + Tm * 0.42, b, y0 - 4); g.stroke(); continue; } const dis = k === 2 ? 0 : 0; g.strokeStyle = k === 3 ? '#f0c060' : '#6a8aa0'; g.lineWidth = k === 3 ? 3 : 2; g.beginPath(); const s4dis = (k === 2 || k === 3) ? sd * 0.2 * Tm : 0; if (top) { g.moveTo(a, y0 - 8 - (k === 2 ? s4dis : 0)); g.quadraticCurveTo((a + b) / 2, y0 - 34, b, y0 - 8 - (k === 3 ? s4dis : 0)); } else { g.moveTo(a, y1 + 8 - (k === 2 ? 0 : 0)); g.quadraticCurveTo((a + b) / 2, y1 + 30, b, y1 + 8 - (k === 3 ? s4dis : 0)); } g.stroke(); }
        for (let k = 0; k < 6; k++) { const x = sx(k), dis = k === 3 ? sd * 0.2 * Tm : 0; rod(x, y0 - 8 - dis, y1 + 8 - dis * 1, rw, cols[k], k === 3 ? 0.3 : 0.2); if (k === 3) { g.font = '700 ' + Math.round(rw * 0.9 + 2) + 'px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; for (let r = 0; r < 4; r++) g.fillText('+', x, y0 - 8 - dis + 12 + r * (Tm - 18) / 3); } addTip(x - rw / 2, y0 - 8 - dis, rw, Tm + 16, names[k] + ' (domain ' + ['I', 'II', 'III', 'IV'][d] + ')', k === 3 ? 'Voltage sensor: Arg/Lys every third residue.' : k < 3 ? 'Voltage-sensing domain helix.' : k === 4 ? 'S5 outer pore helix. P-loop (green) dips back in to form the selectivity filter.' : 'S6 inner pore helix; bundle crossing = gate.'); dl(g, names[k], x, y0 - 18 - dis - (k === 3 ? 0 : 0), { size: sp > 14 ? 9.5 : 8, col: k === 3 ? '#ffb04a' : '#9ec4d8', mono: true, bold: true }); }
        dl(g, 'D' + ['I', 'II', 'III', 'IV'][d], (sx(0) + sx(5)) / 2, y1 + 50, { size: 11, bold: true, col: '#cfeaf4', bg: true });
        if (d < nd - 1) { const a = sx(5), b = pos[(d + 1) * 6]; g.strokeStyle = d === 2 ? '#ff8aa8' : '#6a8aa0'; g.lineWidth = d === 2 ? 3.2 : 2; g.beginPath(); g.moveTo(a, y1 + 8); g.bezierCurveTo(a, y1 + 36 + (d === 2 ? 24 : 0), b, y1 + 36 + (d === 2 ? 24 : 0), b, y1 + 8); g.stroke(); }
      }
      // IFM ball on III-IV linker
      const a3 = pos[17], b3 = pos[18], mx3 = (a3 + b3) / 2, pl = ballPlug(), by = y1 + 44 + 10 - pl * 6; g.fillStyle = '#ff5a86'; g.globalAlpha = S.noIn ? 0.3 : 1; g.beginPath(); g.arc(mx3, by + 12, 8, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.font = '700 7.5px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('IFM', mx3, by + 12); g.globalAlpha = 1; addTip(mx3 - 10, by + 2, 20, 20, 'DIII–DIV linker (IFM)', 'The cytoplasmic linker between DIII and DIV carries the IFM inactivation particle. It docks to the inner pore when DIV S4 moves.');
      dl(g, 'N', pos[0] - sp, y1 + 8, { size: 10, col: '#ffb04a', bold: true }); dl(g, 'C', pos[23] + sp, y1 + 8, { size: 10, col: '#ffb04a', bold: true });
      dl(g, nav ? 'Nav α-subunit: one polypeptide, four repeats (the 24 helices fold into a ring around the pore, see section and top views)' : 'Kv: four separate subunits, each = one DI–type repeat. Shown here as 4 side by side; they assemble into a ring.', W / 2, y1 + 78, { size: 9.5, col: '#7fb2c4', maxW: W - 30 });
      // P-loop label
      if (!L.mob) { dl(g, 'P-loops (green) line the selectivity filter', W / 2, y0 - 50, { size: 9.5, col: '#7fe0c0', bg: true }); drawRing(W - 48, 52, 28); }
    }
    /* ----- selectivity filter view ----- */
    const fl = { P: 0, Pt: 0, ev: [], t: 0, nextNa: 0, nextK: 0, natry: null };
    function drawFilter(t, dt) {
      const { W, cx, sc, sceneH } = L, nav = S.type === 'nav', rate = clamp(0.25 + Math.abs(st.Ii) * 0.5, 0.25, 1.5);
      fl.t += dt; tips.length = 0;
      const top = 14, hw = (y, yR, wTop, wRing, wBot) => y < yR - 18 ? lerp(wRing, wTop, clamp((yR - 18 - y) / (yR - 18 - top), 0, 1)) : y > yR + 14 ? lerp(wRing, wBot, clamp((y - yR - 14) / 40, 0, 1)) : wRing;
      const yR = nav ? sceneH * 0.46 : 0, dy = clamp((sceneH * 0.62 - 26) / 5.6, 18, 34), yBase = sceneH * 0.64;
      const yS = pos => yBase - (pos - 1) * dy;
      const wall = (yR, wTop, wRing, wBot, yEnd) => { for (const sd of [-1, 1]) { g.fillStyle = 'rgba(52,96,120,.85)'; g.strokeStyle = '#7fb8d0'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + sd * (wTop + 70 * sc), top); g.lineTo(cx + sd * wTop, top); for (let y = top; y <= yEnd; y += 6) g.lineTo(cx + sd * hw(y, yR, wTop, wRing, wBot), y); g.lineTo(cx + sd * (wBot + 70 * sc), yEnd); g.closePath(); g.fill(); g.stroke(); } };
      g.fillStyle = 'rgba(90,170,220,.1)'; g.fillRect(0, top, W, sceneH - top);
      dl(g, 'EXTRACELLULAR', W - 8, top + 6, { size: 9, align: 'right', col: COL.cl, mono: true, alpha: 0.75 }); dl(g, 'CYTOPLASM', W - 8, sceneH - 10, { size: 9, align: 'right', col: COL.na, mono: true, alpha: 0.75 });
      if (!nav) {
        const wTop = 42 * sc, wRing = 14 * sc, yR2 = yS(3.5), wBot = 54 * sc;
        wall(yR2, wTop, wRing, wBot, sceneH - 4);
        // carbonyl oxygens
        for (let s = 1; s <= 4; s++) { const y = yS(s); [-1, 1].forEach(sd => { g.fillStyle = '#ff5a5a'; g.beginPath(); g.arc(cx + sd * 17 * sc, y, 5.6 * sc + 0.5, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke(); g.strokeStyle = '#d0d0d0'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + sd * 17 * sc, y); g.lineTo(cx + sd * 27 * sc, y + dy * 0.18); g.stroke(); }); dl(g, 'S' + s, cx + 36 * sc + 28, y, { size: 10, col: '#ffb4b4', mono: true, align: 'left' }); }
        dl(g, 'S0', cx + 36 * sc + 28, yS(5), { size: 10, col: '#9ab', mono: true, align: 'left' }); dl(g, 'cavity', cx + 36 * sc + 28, yS(-0.5), { size: 10, col: '#9ab', mono: true, align: 'left' });
        addTip(cx - 40 * sc, yS(4.4), 80 * sc, dy * 4, 'TVGYG selectivity filter', 'Backbone carbonyl oxygens of Thr-Val-Gly-Tyr-Gly (from all four subunits) line a 12 Å long, 3 Å wide pore. The eight O around each site mimic the 8 waters of K⁺ hydration (K⁺–O ≈ 2.8 Å), so dehydration costs no net energy; Na⁺ (0.95 Å) cannot reach all O and stays hydrated.');
        // waters + ions
        fl.Pt += dt * rate; const Pi = Math.floor(fl.Pt), Pf = smooth(fl.Pt - Pi), Pn = Pi + Pf;
        for (let k = 0; k < 4; k++) {
          const pos = ((((Pn + 2 * k) % 8) + 8) % 8) - 1, y = yS(pos); let a = 1, sf = clamp(1 - pos, 0, 1) * 1; if (pos > 4.2) sf = clamp((pos - 4.2) / 1.0, 0, 1); if (pos < -0.7) a = clamp((pos + 1) / 0.3, 0, 1) * 0 + 1; if (pos > 5.8) a = clamp((6.8 - pos), 0, 1);
          if (pos >= 6.5 || pos < -1.05) continue; g.globalAlpha = a; if (sf > 0.02) shell(cx, y, Math.round(8 * sf), 17 * sc + 3, 3.4, t, 0.9); draw.ion(g, cx, y, 'k', 9 * sc + 1); const wp = pos + 1; if (wp >= 1 && wp <= 4) water(cx, yS(wp), 4.6, a); g.globalAlpha = 1;
        }
        dl(g, 'K⁺ ions alternate with water in the filter:\nK⁺–water–K⁺–water ⇄ water–K⁺–water–K⁺ (knock-on, ~ 10⁸ ions/s)', 10, sceneH - 34, { size: 9.5, align: 'left', col: '#cfc0ff', bg: true });
        // Na+ attempt
        fl.nextNa -= dt; if (fl.nextNa <= 0 && !fl.natry) { fl.natry = { u: 0 }; fl.nextNa = 5; }
        if (fl.natry) { const n = fl.natry; n.u += dt / 3.4; const u = n.u, yy = yS(-0.5) - (u < 0.5 ? smooth(u / 0.5) : smooth((1 - u) / 0.5)) * dy * 1.5, xx = cx - 44 * sc - 14 + Math.sin(u * 7) * 3; g.globalAlpha = clamp(Math.min(u * 6, (1 - u) * 6), 0, 1); shell(xx, yy, 6, 15, 3.4, t, 0.9); draw.ion(g, xx, yy, 'na', 6.5); dl(g, 'Na⁺ (0.95 Å) cannot\nreplace its 6 waters:\nO too far, penalty ≈ 8 kcal/mol', xx - 12, yy + 24, { size: 9, col: '#ffb04a', bg: true, align: 'right' }); g.globalAlpha = 1; if (u >= 1) fl.natry = null; }
        dl(g, 'K⁺ 1.33 Å  ·  Na⁺ 0.95 Å  ·  K⁺:Na⁺ selectivity ≈ 1000 : 1', W / 2, sceneH - 10, { size: 10, col: '#9ec4d8', mono: true, bg: true });
      } else {
        const wTop = 62 * sc, wRing = 9 * sc, wBot = 34 * sc; wall(yR, wTop, wRing, wBot, sceneH - 4);
        // DEKA ring
        const ring = [['D', -1, -8, '#ff6b6b'], ['E', 1, -8, '#ff6b6b'], ['K', -1, 9, '#6ab0ff'], ['A', 1, 9, '#a0a8b0']];
        ring.forEach(([c, sd, dy2, col]) => { const x = cx + sd * (wRing + 8 * sc + 2); g.fillStyle = col; g.beginPath(); g.arc(x, yR + dy2, 8.5 * sc + 1, 0, 6.3); g.fill(); g.fillStyle = '#10202a'; g.font = '700 ' + Math.round(9 * sc + 2) + 'px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c, x, yR + dy2); });
        dl(g, 'DEKA ring:\nAsp (DI), Glu (DII),\nLys (DIII), Ala (DIV)\n~ 3 × 5 Å', cx - wTop - 60 * sc - 4, yR - 6, { size: 9.5, col: '#ffd0a0', bg: true, align: 'right' });
        dl(g, 'outer vestibule\n(EEDD ring, TTX site)', cx + wTop + 74 * sc, top + 34, { size: 9, col: '#9ab', align: 'left', maxW: 120 }); dl(g, 'inner vestibule', cx + 46 * sc + 80, yR + 80, { size: 9, col: '#9ab', align: 'left' });
        addTip(cx - 28 * sc, yR - 22, 56 * sc, 44, 'DEKA selectivity filter', 'One residue from each domain (Asp, Glu, Lys, Ala) forms the narrowest ring. Na⁺ passes with one or two waters retained and interacts with D/E and K; K⁺ (hydrated radius too large) is ~ 12× less permeant. In Cav the ring is EEEE (Ca²⁺ selective, binds two Ca²⁺).');
        fl.nextNa -= dt; fl.nextK -= dt; if (fl.nextNa <= 0) { fl.ev.push({ sp: 'na', u: 0, ox: rnd(-30, 30) * sc }); fl.nextNa = 0.9 / rate * rnd(0.7, 1.3); } if (fl.nextK <= 0) { fl.ev.push({ sp: 'k', u: 0, ox: rnd(-30, 30) * sc }); fl.nextK = 2.8 + rnd(0, 1.5); }
        for (let i = fl.ev.length - 1; i >= 0; i--) {
          const e = fl.ev[i]; e.u += dt / (e.sp === 'na' ? 2.4 : 3.2); const u = e.sp === 'na' ? e.u : (e.u < 0.5 ? e.u : 1 - e.u) * 0.9, y = lerp(top - 6, sceneH - 12, u);
          const yy = e.sp === 'k' ? lerp(top + 6, yR - 20, smooth(e.u < 0.5 ? e.u / 0.5 : (1 - e.u) / 0.5) * 0.98) : y; let x = cx + e.ox * (1 - clamp((yy - (yR - 90)) / 80, 0, 1)); if (e.sp === 'na' && yy > yR) x = cx + e.ox * clamp((yy - yR) / 80, 0, 1) * 0.8;
          let fr = e.sp === 'na' ? clamp(Math.abs(yy - yR) / 60, 0, 1) : clamp(1 - (yR - yy) / 150 * 0 - 0, 0, 1); const ns = e.sp === 'na' ? Math.round(lerp(1, 6, fr)) : 8; const a = clamp(Math.min(e.u * 8, (1 - e.u) * 8), 0, 1);
          g.globalAlpha = a; shell(x, yy, ns, e.sp === 'na' ? 16 : 19, 3.3, t, 0.9); draw.ion(g, x, yy, e.sp, e.sp === 'na' ? 6.5 : 8.5); g.globalAlpha = 1;
          if (e.sp === 'k' && e.u > 0.38 && e.u < 0.62) dl(g, 'K⁺: too big, bounces', x + 24, yy, { size: 9.5, col: '#cfc0ff', bg: true, align: 'left' });
          if (e.u >= 1) fl.ev.splice(i, 1);
        }
        dl(g, 'Na⁺ sheds water at the DEKA ring and re-hydrates inside (rate ≈ 10⁷ ions/s)', W / 2, sceneH - 10, { size: 10, col: '#9ec4d8', bg: true, maxW: W - 20 });
      }
    }

    /* ----- state label ----- */
    function phase() {
      const V = st.V, nav = S.type === 'nav';
      if (st.po > 0.25) return ['Open: ' + (nav ? 'Na⁺' : 'K⁺') + ' flowing', '#7cffc9'];
      if (st.i > 0.6 && st.x[nav ? 3 : 0] > 0.6) return [nav ? 'Inactivated (IFM plug in pore)' : 'Inactivated (ball in pore)', '#ff8aa8'];
      if (st.x[0] > 0.2 && st.po < 0.25 && st.i < 0.6) return ['Sensors moving: activation pending', '#ffb04a'];
      return [V < -70 ? 'Closed, sensors down (resting)' : 'Closed', '#7fb2c4'];
    }
    /* ----- steps ----- */
    const setMan = (V, loop) => { tLoop.set(!!loop, true); S.loop = !!loop; S.Vman = V; sVm.set(V, true); if (!loop) settle(V); clearPlots(); };
    const go = (type, view, opts = {}) => { S.type = type; selT.set(type, true); S.view = view; selV.set(view, true); S.noIn = !!opts.noIn; tIn.set(S.noIn, true); S.beta = !!opts.beta; tBeta.set(S.beta, true); if (opts.Vc != null) { S.Vc = opts.Vc; sVc.set(S.Vc, true); } if (opts.sp) { S.speed = opts.sp; sSp.set(opts.sp, true); } settle(-90); setMan(opts.Vm ?? -90, !!opts.loop); fl.ev.length = 0; fl.natry = null; fl.nextNa = 0; };
    const stepsC = ctx.steps([
      { t: 'Nav α-subunit: four repeats', d: 'The Nav α subunit (Nav1.1–1.9, ~ 2000 residues, ~ 260 kDa) is one polypeptide of <b>four homologous domains DI–DIV</b>, each with six helices S1–S6, joined by cytoplasmic linkers. The 24 helices fold into a pseudo-four-fold ring around a central pore. Hover over any helix for its role. Kv (and HCN, CNG) channels are the same design built from four <b>separate</b> subunits; Cav is like Nav.', enter() { go('nav', 'topology'); } },
      { t: 'Voltage sensor and pore modules', d: 'Cut the ring open: in each domain <b>S1–S4 form the voltage-sensing domain</b> (VSD, left and right flanks) and <b>S5–S6 form the pore module</b>. S5–S6 from all four domains converge on the axis; the P-loops between S5 and S6 re-enter the membrane and form the selectivity filter at the extracellular end; the S6 helices cross at the cytoplasmic end to form the gate. The top-view inset shows the four VSDs (orange S4) around the pore.', enter() { go('nav', 'section'); } },
      { t: 'Resting state: S4 down, gate shut', d: 'At −90 mV the field (about 10<sup>7</sup> V/m) holds the positively charged S4 helices toward the cytoplasm and the S6 bundle is closed (the same structure in the <b>closed state</b> holds the Nav inactivation particle away from the pore). No ions pass although the pore lumen is water-filled.', enter() { go('nav', 'section', { Vm: -90 }); } },
      { t: 'Depolarisation moves S4: the gating charge', d: 'Depolarise to 0 mV: each S4 moves ~ 0.2 nm outward and rotates (helical screw), its Arg side chains hopping between acidic partners on S1–S3 across the charge-transfer centre. Each sensor carries ≈ 3 e<sub>0</sub> across the membrane field (≈ 12–14 e<sub>0</sub> per channel, estimated from the slope of P<sub>o</sub>(V): ≈ 6 mV/e-fold for Nav). The shaded plot shows the resulting <b>gating current</b>.', enter() { go('nav', 'section', { loop: true, Vc: 0, sp: 1.2 }); } },
      { t: 'Coupling opens the gate', d: 'The S4–S5 linker (amber) pushes/pulls the S6 helices: when sensors I–III are up, the S6 bundle crossing splays open at a Gly/Pro hinge and the lumen widens to ≈ 0.4 nm. Na⁺ flows (watch ions in the pore; ionic current plot is inward, negative). Activation (m<sup>3</sup>) follows the sensors with only ≈ 0.2 ms delay in Nav, so gating-current peak (rising phase) precedes the ionic current peak. Nav pores conduct ≈ 10<sup>7</sup> Na⁺/s (γ ≈ 20 pS).', enter() { go('nav', 'section', { loop: true, Vc: 10, sp: 1 }); } },
      { t: 'Nav selectivity filter: DEKA', d: 'Na⁺ selectivity (P<sub>Na</sub>:P<sub>K</sub> ≈ 12) arises from the narrowest ring, ~ 3 × 5 Å, formed by <b>D</b>ASP (DI), <b>E</b>GLU (DII), <b>K</b>LYS (DIII), <b>A</b>LA (DIV). Na⁺ crosses carrying one water and binding the carboxylates; K⁺ with its tighter first shell cannot pass the ring. Replacing Lys-DIII and Ala-DIV by Glu (EEEE) converts it to a Ca²⁺ channel (and DEKA→EEEE mutations in Nav gives Ca²⁺ selectivity), showing that this ring is the selectivity determinant.', enter() { go('nav', 'filter'); } },
      { t: 'Fast inactivation: the IFM particle', d: 'Within ~ 1 ms of opening the DIII–DIV linker (pink, with the Ile-Phe-Met motif) swings into the cytoplasmic mouth and occludes the pore: <b>h gate of Hodgkin–Huxley</b>. DIV S4 is the sensor that releases the particle (DIV moves slowest, V<sub>½</sub> ≈ −50 mV). The ionic current decays while gating charge is still moving; recovery requires repolarisation (τ ≈ 5–10 ms at −90 mV). Switch the particle off (IFM→IQM): the current stays on (non-inactivating Na⁺ current seen in epilepsy-linked and paralysis mutations).', enter() { go('nav', 'section', { loop: true, Vc: 0, sp: 1.5 }); } },
      { t: 'β subunits', d: 'Nav α associates with β subunits (<b>β1–β4</b>), single-TM proteins with extracellular Ig-fold domains. β1 accelerates inactivation, shifts activation negative and recovery faster; β4 supplies the open-channel blocker responsible for <b>resurgent</b> Na⁺ current in Purkinje cells. In Kv1, cytoplasmic <b>Kvβ</b> (aldo-keto reductase with NADPH) docks on the T1 domain and its N-terminus can act as the inactivation ball. Compare kinetics with the toggle on.', enter() { go('nav', 'section', { loop: true, Vc: 0, sp: 1.5, beta: true }); } },
      { t: 'Kv: a tetramer of independent subunits', d: 'Four identical Kv subunits (Kv1–Kv12, ~ 70 kDa each) assemble with an N-terminal tetramerisation (T1) domain. Each has its own S4 sensor (V<sub>½</sub> ≈ −30 mV), and the pore opens only when all four are up (open probability ∝ n<sup>4</sup>), giving the characteristic sigmoidal, delayed activation of the delayed-rectifier. The slower sensor movement (τ ≈ 5 ms vs 0.5 ms in Nav) shows the larger separation between gating charge movement and opening.', enter() { go('kv', 'section', { loop: true, Vc: 20, sp: 2, noIn: true }); } },
      { t: 'The K⁺ filter: TVGYG and dehydration', d: 'The filter (KcsA, Kv1.2) is a 12 Å, 3 Å-wide column of backbone carbonyl oxygens from <b>T-V-G-Y-G</b>. A hydrated K⁺ (8 waters) arrives in the central cavity, sheds its waters at the filter entrance and is coordinated by eight carbonyl O in a square antiprism, at the same 2.8 Å distance as in water: <b>no energetic penalty</b>. Na⁺ is too small (0.95 Å vs 1.33 Å) to be cradled by all the carbonyls (its fit costs ≈ 8 kcal/mol more) and stays hydrated, so selectivity is ≈ 1000 : 1. Watch the occasional Na⁺ attempt.', enter() { go('kv', 'filter'); } },
      { t: 'Knock-on conduction', d: 'Two K⁺ occupy four sites S1–S4 alternating with water (K,W,K,W ⇄ W,K,W,K). The next K⁺ entering from the cavity electrostatically repels (knocks on) the ions ahead, so each hop is downhill by ≈ 0 kcal/mol: the energy landscape is flat, which is why K⁺ crosses at <b>≈ 10<sup>8</sup> ions/s</b> near diffusion limit with high selectivity. Slow the animation by lowering the test voltage in the clamp protocol to watch the rate.', enter() { go('kv', 'filter', { loop: true, Vc: 40, sp: 2, noIn: true }); } },
      { t: 'N-type (ball-and-chain) inactivation', d: 'Shaker-like Kv channels inactivate in a few ms by an N-terminal <b>ball tethered by a chain</b> that enters the open inner pore (hence "ball and chain": Armstrong and Bezanilla). Inactivation requires an open channel, so the current rises and then decays (<b>A-type</b>), and shortening the chain speeds it up. Deleting the ball (Shaker B Δ6–46) abolishes it: switch on the toggle. Adding Kvβ1 (β subunit) provides an extra ball and converts a non-inactivating Kv1.1 into A-type.', enter() { go('kv', 'section', { loop: true, Vc: 40, sp: 1.5, beta: true }); } },
      { t: 'Gating current versus ionic current', d: 'Gating charge moves <b>before and with</b> channel opening, so its current is brief (≈ 0.1–1 ms in Nav) and largely over before the ionic current peaks. Measure it after blocking ionic flow with TTX/TEA or in Cs⁺/NMDG⁺ solutions. The area under the ON gating current = total charge moved Q<sub>ON</sub> (≈ 13 e<sub>0</sub> × N). Q<sub>OFF</sub> ≈ −Q<sub>ON</sub> on repolarisation. Q(V) follows a Boltzmann with z ≈ 3–4 e<sub>0</sub> (steep). Compare the Nav and Kv traces; change test voltage.', enter() { go('nav', 'section', { loop: true, Vc: 20, sp: 1.2 }); } }
    ]);

    let lastV = null;
    settle(-90);
    layout();
    return {
      frame(dt, t) {
        if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout();
        const adv = Math.min(0.06, dt) * S.speed; let left = adv, n = 0; while (left > 1e-6 && n++ < 40) { const h = Math.min(0.03, left); left -= h; step(Vcmd(st.ms), h); pushP(); }
        if (S.view !== 'filter') { updateIons(dt); } else fl.t += 0;
        if (S.view === 'section') { drawSection(t); drawIons(); } else if (S.view === 'topology') drawTopology(t); else drawFilter(t, dt);
        // tooltip
        const p = ctx.pointer; tipText = null; if (p.inside) for (let i = tips.length - 1; i >= 0; i--) { const q = tips[i]; if (p.x >= q[0] && p.x <= q[0] + q[2] && p.y >= q[1] && p.y <= q[1] + q[3]) { tipText = q; break; } }
        dl(g, 'Vm ' + fmt(st.V, 0) + ' mV', 10, 16, { size: L.mob ? 15 : 19, align: 'left', col: '#39e1ff', mono: true, bold: true }); const ph = phase(); dl(g, ph[0], 10, 36, { size: L.mob ? 10.5 : 12, align: 'left', col: ph[1], bold: true });
        if (tipText) { const w = Math.min(L.W - 20, 300), lines = tipText[5]; dl(g, tipText[4] + '\n' + lines, clamp(p.x + 14, 8 + 0, L.W - w - 4), clamp(p.y + 22, 40, L.sceneH - 40), { size: 10, align: 'left', col: '#fff', bg: true, maxW: w }); }
        else if (S.view !== 'filter' && !L.mob) dl(g, 'hover or tap a helix for details', L.W - 8, L.sceneH - 6, { size: 9, align: 'right', col: '#5e8a9a', mono: true });
        // plots
        const ph0 = L.sceneH + 3, pl = L.nPl === 3 ? [plV, plG, plI] : [plG, plI]; pl.forEach((q, i) => q.draw(g, 6, ph0 + i * (L.plH + 5), L.W - 12, L.plH));
        rS4.set(st.x.map(v => v > 0.5 ? '▲' : '▽').join(' ') + '   (' + st.x.map(v => v.toFixed(2)).join(' ') + ')'); rPo.set(fmt(st.po, 2) + '  /  ' + fmt(st.i, 2)); rQ.set(fmt(P().q.reduce((a, q, k) => a + q * st.x[k], 0), 1) + ' of ' + fmt(P().q.reduce((a, b) => a + b, 0), 1) + ' e₀'); rPh.set(phase()[0]);
      },
      resize() { layout(); }
    };
  }
});

/* =====================================================================================
   MODULE 3: Ion channel diversity and channelopathies
   ===================================================================================== */
const CHS = [
  { id: 'nav', n: 'Nav1.x: fast voltage-gated Na⁺', gene: 'SCN1A, SCN2A, SCN8A, SCN9A, SCN4A', kind: 'nav', ion: 'na', gam: '10–20 pS', hold: -90, test: -20, Tp: 20,
    p: { g: 30, E: 60, Va: -30, ka: 7, ta: 0.4, pw: 3, Vb: -62, kb: 7, tb: 1.5, pers: 0 },
    mod: { n: 'Local anaesthetic (lidocaine)', f: (p, m) => { p.g *= 1 - 0.8 * m; }, d: m => fmt0(m * 100) + ' % tonic block' },
    role: 'AP upstroke at the AIS and nodes; Nav1.1/1.6 in neurons, Nav1.7/1.8/1.9 in nociceptors, Nav1.4 muscle, Nav1.5 heart.',
    html: '<p><b>Nav</b> channels open within 0.2–0.5 ms of depolarisation (V<sub>½</sub> ≈ −30 mV), inactivate in ~ 1 ms and recover in ~ 5–10 ms at hyperpolarised potentials. Reversal ≈ E<sub>Na</sub> (+60 mV). Peak I–V is the classic inverted bell; the end-of-pulse (dashed) current is near zero because of inactivation.</p><div class="clin"><b>Clinical.</b> SCN1A loss of function in PV interneurons gives Dravet syndrome (Na-channel blockers worsen it); SCN9A (Nav1.7) loss = congenital insensitivity to pain, gain = erythromelalgia; SCN4A = hyperkalaemic periodic paralysis and paramyotonia. Block by lidocaine, carbamazepine, phenytoin, lamotrigine is use-dependent; TTX blocks Nav1.1–1.4, 1.6, 1.7.</div>' },
  { id: 'kvdr', n: 'Kv delayed rectifier (Kv1/Kv2/Kv3)', gene: 'KCNA1, KCNB1, KCNC1', kind: 'kv', ion: 'k', gam: '10–20 pS', hold: -80, test: 30, Tp: 100,
    p: { g: 40, E: -90, Va: 5, ka: 10, ta: 6, pw: 4, Vb: null, pers: 1 },
    mod: { n: 'TEA block', f: (p, m) => { p.g *= 1 - 0.95 * m; }, d: m => fmt0(m * 95) + ' % block' },
    role: 'Repolarisation of the action potential; Kv3 (fast, +10 mV) allows high-frequency firing in interneurons; Kv1.1/1.2 at axon initial segment and juxtaparanodes.',
    html: '<p>Activates with a sigmoidal delay (n<sup>4</sup>: four independent sensors) and does <b>not</b> inactivate appreciably (sustained, "delayed rectifier"). Outward at all potentials above E<sub>K</sub>.</p><div class="clin"><b>Clinical.</b> KCNA1 (Kv1.1) mutations cause episodic ataxia type 1 and myokymia; KCNC1 (Kv3.1) gives progressive myoclonus epilepsy; Kv blockers 4-aminopyridine/dalfampridine improve walking in MS by restoring conduction in demyelinated axons (seizure risk).</div>' },
  { id: 'kva', n: 'Kv A-type (Kv4.2/4.3, I_A)', gene: 'KCND2, KCND3', kind: 'kv', ion: 'k', gam: '5 pS', hold: -100, test: 20, Tp: 160,
    p: { g: 50, E: -90, Va: -20, ka: 12, ta: 4, pw: 3, Vb: -70, kb: 6, tb: 30, pers: 0 },
    mod: { n: '4-aminopyridine', f: (p, m) => { p.g *= 1 - 0.9 * m; }, d: m => fmt0(m * 90) + ' % block' },
    role: 'Transient outward current in dendrites and soma: delays spike onset, lowers firing rate, limits back-propagating AP and dendritic excitability (Kv4.2 with KChIP, DPP6).',
    html: '<p>Activates at subthreshold potentials and inactivates within ~ 20–40 ms (steady-state inactivation V<sub>½</sub> ≈ −70 mV), so it is available only after hyperpolarisation. The transient peak I–V (solid) is much larger than the end-of-pulse I–V (dashed).</p><div class="clin"><b>Clinical.</b> Kv4.2 loss contributes to temporal lobe epilepsy (increased dendritic excitability); KCND3 gain/loss = spinocerebellar ataxia 19/22 and Brugada syndrome (cardiac I<sub>to</sub>).</div>' },
  { id: 'kvm', n: 'M-current (Kv7.2/7.3, KCNQ)', gene: 'KCNQ2, KCNQ3', kind: 'kv', ion: 'k', gam: '7 pS', hold: -20, test: -60, Tp: 1000,
    p: { g: 8, E: -90, Va: -42, ka: 11, ta: 90, pw: 1, Vb: null, pers: 1 },
    mod: { n: 'Muscarinic M1 (PIP₂ depletion)', f: (p, m) => { p.g *= 1 - 0.9 * m; }, d: m => 'g × ' + fmt0((1 - 0.9 * m) * 100) + ' %' },
    role: 'Non-inactivating, slowly gated K⁺ current active near threshold; spike-frequency adaptation and stabilisation of the axon initial segment. Closed by Gq-coupled receptors via PIP₂ depletion (the "M" for muscarinic).',
    html: '<p>Activates slowly (τ ≈ 100 ms) from about −60 mV with no inactivation, and deactivates slowly on hyperpolarisation: the protocol (−20 → −60 mV) shows this deactivation relaxation, the classic M-current signature. Needs PIP₂; M1 receptor activation lowers g and increases excitability.</p><div class="clin"><b>Clinical.</b> KCNQ2/KCNQ3 haploinsufficiency causes benign familial neonatal seizures; dominant-negative KCNQ2 variants cause severe neonatal epileptic encephalopathy. <b>Retigabine/ezogabine</b> shifts activation negative (−20 to −30 mV): select the drug in the variant list (withdrawn for retinal discolouration).</div>' },
  { id: 'kir', n: 'Kir2.1 inward rectifier (I_K1)', gene: 'KCNJ2', kind: 'kir', ion: 'k', gam: '25 pS', hold: -80, test: -120, Tp: 100,
    p: { g: 25, E: -90, Va: 0, ka: 1, ta: 0.05, pw: 0, Vb: null, pers: 1, rect: [14, 9] },
    mod: { n: '[K⁺] outside (1–20 mM)', f: (p, m) => { const ko = 1 + 19 * m; p.g *= Math.sqrt(ko / 5.4); p.E = 61.5 * Math.log10(ko / 140); }, d: m => fmt0(1 + 19 * m) + ' mM' },
    role: 'Sets the resting potential and stabilises it near E<sub>K</sub> (astrocytes Kir4.1, ventricular myocytes, hair cells); the current is large below E<sub>K</sub> and almost shuts off on depolarisation.',
    html: '<p>Inward rectification arises from voltage-dependent block of the pore by cytoplasmic Mg²⁺ and polyamines (spermine) that are expelled on hyperpolarisation: the conductance, not the single-channel pore, is rectified. g scales with √[K⁺]<sub>o</sub>; raising [K⁺]<sub>o</sub> shifts E<sub>K</sub> positive. Drawn with the blocking plug at depolarised potentials.</p><div class="clin"><b>Clinical.</b> KCNJ2 loss of function: Andersen–Tawil syndrome (periodic paralysis, long QT, dysmorphism). Kir4.1 (KCNJ10) mutations: EAST/SeSAME syndrome; Kir4.1 loss in astrocytes impairs K⁺ buffering. Barium blocks Kir at µM.</div>' },
  { id: 'girk', n: 'GIRK (Kir3.x), G-protein-gated', gene: 'KCNJ3, KCNJ6', kind: 'kir', ion: 'k', gam: '30 pS', hold: -60, test: -120, Tp: 100,
    p: { g: 20, E: -90, Va: 0, ka: 1, ta: 0.05, pw: 0, Vb: null, pers: 1, rect: [8, 9] },
    mod: { n: 'Gβγ (GABA-B, M2, D2, µ-opioid)', f: (p, m) => { p.g *= 0.03 + 0.97 * m; }, d: m => fmt0((0.03 + 0.97 * m) * 100) + ' % of max g' },
    role: 'Slow inhibitory postsynaptic potentials: Gi/o-coupled receptors release Gβγ which binds the channel directly (with PIP₂ and Na⁺) and opens it, hyperpolarising the cell.',
    html: '<p>A Kir channel with a gate controlled by direct binding of G protein βγ subunits (four binding sites per tetramer, cooperative). Basal current is small; activation by GABA-B, muscarinic M2, dopamine D2, µ-opioid or adenosine A1 receptors increases g. Same rectification as other Kir.</p><div class="clin"><b>Clinical.</b> Mediates opioid and baclofen hyperpolarisation; KCNJ6 (Kir3.2) gain-of-function causes Keppen–Lubinsky syndrome; GIRK2 loss in the weaver mouse; GIRK contribute to vagal slowing of the heart (I<sub>KACh</sub>, Kir3.1/3.4).</div>' },
  { id: 'katp', n: 'K-ATP (Kir6.2 / SUR1)', gene: 'KCNJ11, ABCC8', kind: 'kir', ion: 'k', gam: '70 pS', hold: -70, test: -30, Tp: 100,
    p: { g: 400, E: -90, Va: 0, ka: 1, ta: 0.05, pw: 0, Vb: null, pers: 1, rect: [-25, 18], ic: 1 },
    mod: { n: 'Intracellular ATP (0–5 mM)', f: (p, m) => { const atp = 5 * m, ic = 0.1 * (p.ic || 1); p.g *= 1 / (1 + Math.pow(atp / ic, 1.5)); }, d: m => fmt0(5 * m * 10) / 10 + ' mM ATP' },
    role: 'Couples metabolism to excitability: closes when ATP/ADP rises (β-cell glucose sensing: glucose → ATP → depolarisation → Ca²⁺ → insulin); opens in ischaemia and hypoxia (neuroprotective hyperpolarisation).',
    html: '<p>Octamer of four Kir6.2 pore subunits and four SUR1 regulatory ABC subunits. ATP binds Kir6.2 and closes it (IC<sub>50</sub> ≈ 10–100 µM); Mg-ADP binding at SUR1 opens it. Sulfonylureas (glibenclamide, gliclazide) bind SUR1 and close it; diazoxide opens it. Slide ATP down to open the channel.</p><div class="clin"><b>Clinical.</b> KCNJ11/ABCC8 <b>gain-of-function</b> (reduced ATP sensitivity) causes neonatal diabetes, treatable with oral sulfonylureas; <b>loss-of-function</b> causes congenital hyperinsulinism; DEND syndrome adds epilepsy and developmental delay. Sulfonylureas treat type 2 diabetes. Select "Neonatal diabetes" and the sulfonylurea option in the variant list.</div>' },
  { id: 'cavl', n: 'Cav1.2/1.3 L-type (HVA)', gene: 'CACNA1C, CACNA1D, CACNA1S', kind: 'cav', ion: 'ca', gam: '25 pS (Ba²⁺)', hold: -80, test: 0, Tp: 500,
    p: { g: 10, E: 65, Va: -12, ka: 6, ta: 3, pw: 1, Vb: -35, kb: 8, tb: 250, pers: 0.3 },
    mod: { n: 'Dihydropyridine (nifedipine)', f: (p, m) => { p.g *= 1 - 0.95 * m; }, d: m => fmt0(m * 95) + ' % block' },
    role: 'Long-lasting: excitation–contraction coupling (muscle, Cav1.1/1.2), Ca²⁺-dependent gene expression (CREB) from dendrites, hormone release; α1 + α2δ + β (+γ), EEEE selectivity locus.',
    html: '<p>High-voltage activated (V<sub>½</sub> ≈ −10 mV), large conductance with Ba²⁺, slow voltage- and Ca²⁺-dependent inactivation (CDI via calmodulin on the C-tail). Reversal ≈ +65 mV (Ca²⁺ with 2 mM outside).</p><div class="clin"><b>Clinical.</b> Block by dihydropyridines (nifedipine, amlodipine), verapamil, diltiazem: hypertension, angina. CACNA1C G406R: <b>Timothy syndrome</b> (impaired inactivation, long QT, autism). CACNA1D gain-of-function: aldosteronism and neurodevelopmental disease. CACNA1S: hypokalaemic periodic paralysis, malignant hyperthermia susceptibility.</div>' },
  { id: 'cavn', n: 'Cav2.2 N-type (presynaptic)', gene: 'CACNA1B', kind: 'cav', ion: 'ca', gam: '20 pS', hold: -90, test: 0, Tp: 300,
    p: { g: 10, E: 65, Va: -15, ka: 6.5, ta: 2, pw: 1, Vb: -55, kb: 9, tb: 100, pers: 0.15 },
    mod: { n: 'ω-Conotoxin GVIA (ziconotide)', f: (p, m) => { p.g *= 1 - 0.95 * m; }, d: m => fmt0(m * 95) + ' % block' },
    role: 'Triggers neurotransmitter release at many synapses (especially nociceptor terminals in the dorsal horn); inhibited by Gβγ (GPCR, opioid) and bound by α2δ (gabapentinoid target).',
    html: '<p>HVA channel at presynaptic active zones, ~ 20–100 nm from release sites, voltage-dependently inhibited by Gβγ. Blocked by the cone-snail peptide ω-conotoxin GVIA/MVIIA.</p><div class="clin"><b>Clinical.</b> <b>Ziconotide</b> (intrathecal ω-conotoxin MVIIA) treats severe chronic pain; gabapentin and pregabalin bind α2δ-1/2 and reduce trafficking of Cav2 channels to terminals; opioid analgesia partly via Gβγ inhibition of N-type channels.</div>' },
  { id: 'cavpq', n: 'Cav2.1 P/Q-type', gene: 'CACNA1A', kind: 'cav', ion: 'ca', gam: '12–20 pS', hold: -90, test: 0, Tp: 400,
    p: { g: 10, E: 65, Va: -8, ka: 6.5, ta: 2, pw: 1, Vb: -50, kb: 12, tb: 400, pers: 0.4 },
    mod: { n: 'ω-Agatoxin IVA', f: (p, m) => { p.g *= 1 - 0.95 * m; }, d: m => fmt0(m * 95) + ' % block' },
    role: 'Dominant release-coupled Ca²⁺ channel at central synapses and the NMJ (P-type in Purkinje cells, Q in granule cells); cerebellar pacemaking.',
    html: '<p>Main presynaptic Ca²⁺ entry at the neuromuscular junction and many CNS terminals; V<sub>½</sub> ≈ −8 mV; slow inactivation, large persistent component. Blocked by ω-agatoxin IVA (funnel-web spider).</p><div class="clin"><b>Clinical.</b> CACNA1A loss of function: <b>episodic ataxia type 2</b> (acetazolamide-responsive); gain-of-function (shifted activation): <b>familial hemiplegic migraine 1</b>; CAG expansion: spinocerebellar ataxia 6. <b>Lambert–Eaton myasthenic syndrome</b>: autoantibodies against P/Q channels (often with small-cell lung cancer) reduce ACh release: proximal weakness that improves with use; treated with 3,4-diaminopyridine.</div>' },
  { id: 'cavt', n: 'Cav3.x T-type (LVA)', gene: 'CACNA1G, CACNA1H, CACNA1I', kind: 'cav', ion: 'ca', gam: '7 pS', hold: -100, test: -50, Tp: 150,
    p: { g: 12, E: 65, Va: -48, ka: 5, ta: 5, pw: 1, Vb: -76, kb: 5.5, tb: 18, pers: 0 },
    mod: { n: 'Ethosuximide / TTA-P2', f: (p, m) => { p.g *= 1 - 0.7 * m; }, d: m => fmt0(m * 70) + ' % block' },
    role: 'Low-threshold "transient" Ca²⁺ current: after hyperpolarisation de-inactivates, a depolarisation triggers a low-threshold Ca²⁺ spike and burst of Na⁺ spikes: thalamic burst firing, sleep spindles, absence seizures.',
    html: '<p>Activates near −55 mV and inactivates quickly (steady-state inactivation V<sub>½</sub> ≈ −76 mV), so it is available only after hyperpolarisation (e.g. by GABA-B in thalamic relay neurons), the basis of the low-threshold spike. Small conductance, fast deactivation (tail currents).</p><div class="clin"><b>Clinical.</b> <b>Absence epilepsy</b>: T-type gain-of-function in thalamocortical circuits (CACNA1H variants); first-line <b>ethosuximide</b> blocks T-type current. Also pacemaking in the sinoatrial node, pain signalling, and neuropathic pain.</div>' },
  { id: 'hcn', n: 'HCN (I_h, "funny" current)', gene: 'HCN1–4', kind: 'hcn', ion: 'nsel', gam: '1–2 pS', hold: -50, test: -110, Tp: 1500,
    p: { g: 6, E: -30, Va: -88, ka: -8, ta: 260, pw: 1, Vb: null, pers: 1 },
    mod: { n: 'cAMP (β-adrenergic)', f: (p, m) => { p.Va += 14 * m; }, d: m => '+' + fmt0(14 * m) + ' mV shift' },
    role: 'Opens on hyperpolarisation; Na⁺/K⁺ permeable (E<sub>rev</sub> ≈ −30 mV): pacemaking in the sinoatrial node and thalamus, dendritic integration in cortical pyramidal cells (HCN1), resonance, resting potential.',
    html: '<p>Activated by hyperpolarisation (V<sub>½</sub> ≈ −90 mV; HCN1 more positive and faster, HCN4 slower), modulated directly by cAMP through a cyclic-nucleotide-binding domain (shifts V<sub>½</sub> positive by ~ 10–15 mV). The inward current at hyperpolarised potentials depolarises the cell back toward rest: the <b>voltage sag</b> in current clamp (bottom plot).</p><div class="clin"><b>Clinical.</b> <b>Ivabradine</b> blocks HCN4 (heart rate reduction in angina/heart failure); HCN4 loss: sinus bradycardia; HCN1/2 variants: epilepsy; cAMP-dependent HCN modulation by α2A receptors (guanfacine) in prefrontal cortex; HCN2 and pain.</div>' },
  { id: 'bk', n: 'BK (Slo1, KCa1.1)', gene: 'KCNMA1', kind: 'kca', ion: 'k', gam: '200–300 pS', hold: -60, test: 40, Tp: 60,
    p: { g: 20, E: -90, Va: 15, ka: 18, ta: 2.5, pw: 1, Vb: null, pers: 1 },
    mod: { n: 'Intracellular Ca²⁺ (0.1–100 µM)', f: (p, m) => { const ca = Math.pow(10, -1 + 3 * m); p.Va = 140 - 120 * Math.log10(1 + ca); }, d: m => fmt0(Math.pow(10, -1 + 3 * m) * 10) / 10 + ' µM' },
    role: 'Large-conductance K⁺ channel activated by both depolarisation and Ca²⁺: fast AHP, AP repolarisation near Ca²⁺ channels, smooth muscle relaxation, hair-cell tuning.',
    html: '<p>Tetramer of Slo1 (7 TM with extra S0, giant C-terminal gating ring with two Ca²⁺ bowls and an RCK1 site). Ca²⁺ shifts V<sub>½</sub> by ~ 100 mV per 100-fold change; the open probability depends on both V and [Ca²⁺]<sub>i</sub> (use the modulator). Block by paxilline, charybdotoxin and iberiotoxin.</p><div class="clin"><b>Clinical.</b> KCNMA1 gain-of-function: paroxysmal dyskinesia with epilepsy; loss: ataxia, developmental delay; BK in vascular smooth muscle opens with Ca²⁺ sparks to vasodilate; BK openers are explored for stroke and overactive bladder.</div>' },
  { id: 'sk', n: 'SK (KCa2.x, small conductance)', gene: 'KCNN2, KCNN3', kind: 'kca', ion: 'k', gam: '10 pS', hold: -40, test: -40, Tp: 400, cag: true,
    p: { g: 15, E: -90, Va: 0, ka: 1, ta: 45, pw: 1, Vb: null, pers: 1, cag: true },
    mod: { n: 'Peak Ca²⁺ (0.1–100 µM)', f: (p, m) => { p.ca = Math.pow(10, -1 + 3 * m); }, d: m => fmt0(Math.pow(10, -1 + 3 * m) * 10) / 10 + ' µM' },
    role: 'Voltage-independent, gated by Ca²⁺ through bound calmodulin (K<sub>½</sub> ≈ 0.5 µM): medium AHP, spike-frequency adaptation, dendritic and spine Ca²⁺ signalling (NMDA-R coupling).',
    html: '<p>The protocol here is a <b>[Ca²⁺] step</b> (0.05 µM → peak) at a fixed −40 mV, mimicking Ca²⁺ entry during a burst: open probability follows Ca<sup>4</sup> (Hill ≈ 4) and relaxes with τ ≈ 45 ms as Ca²⁺ is cleared, giving the slow mAHP. The I–V is linear (ohmic): there is no voltage dependence. Block by apamin (bee venom).</p><div class="clin"><b>Clinical.</b> SK channels shape dendritic excitability and LTP; SK2 modulation is explored in ataxia (SCA2/3; chlorzoxazone, 1-EBIO), and KCNN3 polyglutamine variants have been linked to schizophrenia.</div>' },
  { id: 'trp', n: 'TRPV1 (capsaicin/heat receptor)', gene: 'TRPV1', kind: 'kv', ion: 'nsel', gam: '80 pS', hold: -60, test: 60, Tp: 150,
    p: { g: 6, E: 0, Va: 100, ka: 35, ta: 6, pw: 1, Vb: -400, kb: 50, tb: 300, pers: 0.5 },
    mod: { n: 'Capsaicin / heat / H⁺', f: (p, m) => { p.Va = 100 - 170 * m; }, d: m => 'V½ ' + fmt0(100 - 170 * m) + ' mV' },
    role: 'Polymodal nociceptor: heat above ~ 43 °C, capsaicin, protons (pH &lt; 6), vanilloids; non-selective cation channel permeable to Ca²⁺ (E<sub>rev</sub> ≈ 0 mV).',
    html: '<p>Tetramer (6 TM, ankyrin repeats) gated by temperature, ligands and voltage: agonists shift the voltage dependence of opening to physiological potentials. Outward rectification, slow Ca²⁺-dependent desensitisation (non-inactivating fraction shown). Blocked by capsazepine; desensitised by prolonged capsaicin.</p><div class="clin"><b>Clinical.</b> Capsaicin patches (8 %) deplete TRPV1-expressing nociceptors in neuropathic pain; TRPV1 antagonists caused hyperthermia in trials. Other TRP: TRPM8 (cold, menthol), TRPA1 (wasabi, irritants), TRPV4, TRPC6 (focal glomerulosclerosis), TRPM4/7.</div>' },
  { id: 'herg', n: 'hERG (Kv11.1, I_Kr)', gene: 'KCNH2', kind: 'kv', ion: 'k', gam: '12 pS', hold: -80, test: 20, ret: -50, Tp: 700,
    p: { g: 20, E: -90, Va: -22, ka: 8, ta: 110, pw: 1, Vb: -35, kb: 16, tb: 3, pers: 0 },
    mod: { n: 'Dofetilide / drug block', f: (p, m) => { p.g *= 1 - 0.95 * m; }, d: m => fmt0(m * 95) + ' % block' },
    role: 'Cardiac repolarising current (phase 3) and some neuronal currents: very fast inactivation and slow deactivation produce a large <b>tail current</b> on repolarisation.',
    html: '<p>Activation is slow, inactivation is faster and steeper: during the +20 mV step the current is small, but on returning to −50 mV channels recover from inactivation faster than they deactivate and a large outward tail appears (dashed vs solid I–V). Block by many drugs (the inner cavity has aromatic residues Tyr652/Phe656).</p><div class="clin"><b>Clinical.</b> KCNH2 loss of function = <b>long QT syndrome type 2</b> (torsades de pointes); drug-induced LQT (terfenadine, cisapride, haloperidol, erythromycin) led to market withdrawal: hERG screening is mandatory. KCNQ1 (I<sub>Ks</sub>) defects cause LQT1.</div>' },
  { id: 'clc1', n: 'ClC-1 skeletal-muscle Cl⁻ channel', gene: 'CLCN1', kind: 'gabaa', ion: 'cl', gam: '1 pS (double-barrelled)', hold: -80, test: 40, Tp: 100,
    p: { g: 60, E: -80, Va: -45, ka: 18, ta: 5, pw: 1, Vb: null, pers: 1 },
    mod: { n: 'none (pH, ATP modulate)', f: () => { }, d: () => '—' },
    role: 'Provides ~ 70–80 % of resting sarcolemmal conductance, stabilising the muscle membrane against repetitive firing; dimer with two pores.',
    html: '<p>Homodimer with a pore per subunit (fast protopore gate) and a common slow gate; open at resting potential and more open on depolarisation. In T-tubules it clamps the potential during K⁺ accumulation. Reversal near E<sub>Cl</sub> (−80 mV in muscle).</p><div class="clin"><b>Clinical.</b> CLCN1 loss of function: <b>myotonia congenita</b> (Thomsen dominant, Becker recessive): delayed relaxation after contraction from repetitive after-discharges; treated with mexiletine (Na⁺ channel block). Related CFTR (cystic fibrosis), CLC-Kb (Bartter).</div>' }
];
const DIS = [
  { id: 'none', l: 'None (wild type)', ch: null, t: 'Wild-type channel.' },
  { id: 'dravet', l: 'Dravet syndrome: SCN1A loss of function', ch: 'nav', g: 0.5, t: 'Haploinsufficiency of Nav1.1 (mostly in fast-spiking PV⁺ interneurons): the Na⁺ current halves, interneurons fail to fire at high rates, inhibition collapses and the network is hyperexcitable. Febrile seizures from 6 months, later refractory epilepsy; Na-channel blockers (carbamazepine, lamotrigine) can worsen it; stiripentol/fenfluramine are used.' },
  { id: 'gefs', l: 'GEFS+: SCN1A missense (persistent current)', ch: 'nav', dVb: 6, pers: 0.05, t: 'Genetic epilepsy with febrile seizures plus: incomplete inactivation leaves a persistent Na⁺ current, an excitatory gain that provokes febrile and afebrile seizures.' },
  { id: 'eryth', l: 'Erythromelalgia: SCN9A (Nav1.7) gain of function', ch: 'nav', dVa: -10, t: 'Hyperpolarising shift of activation (−10 mV) lowers threshold in nociceptors: burning pain and redness in extremities triggered by warmth. Sodium-channel blockers and mexiletine can help; loss of Nav1.7 gives congenital insensitivity to pain.' },
  { id: 'cip', l: 'Congenital insensitivity to pain: SCN9A loss', ch: 'nav', g: 0.03, t: 'Complete loss of Nav1.7 (nonsense variants): nociceptors cannot fire; patients feel no pain (and lose smell, but are otherwise normal), driving Nav1.7 analgesic development.' },
  { id: 'hyperpp', l: 'Hyperkalaemic periodic paralysis: SCN4A', ch: 'nav', dVb: 8, pers: 0.12, t: 'Impaired fast inactivation of skeletal Nav1.4 creates a persistent inward current. With a small rise in K⁺ the fibre depolarises, then sustained depolarisation inactivates the remaining channels and the muscle becomes inexcitable: attacks of flaccid weakness after rest following exercise or K⁺ load; myotonia between attacks. Acetazolamide, thiazides.' },
  { id: 'bfnc', l: 'BFNC: KCNQ2 haploinsufficiency', ch: 'kvm', g: 0.5, t: 'Half the Kv7.2 subunits: M-current is reduced by about 50 %, lowering the threshold. Neonatal seizures in the first week resolve by about 6 months. Dominant-negative missense variants are far more severe (epileptic encephalopathy).' },
  { id: 'retig', l: 'Drug: retigabine (Kv7 opener)', ch: 'kvm', dVa: -22, t: 'Retigabine binds a hydrophobic pocket (Trp236) in S5/pore and shifts activation by about −20 to −30 mV: more M-current at subthreshold potentials. It is an anticonvulsant (withdrawn because of retinal pigment changes).' },
  { id: 'ea1', l: 'Episodic ataxia 1: KCNA1 (Kv1.1)', ch: 'kvdr', g: 0.7, dVa: 10, t: 'Kv1.1 variants reduce current and shift gating positive (dominant-negative effects on heteromers): axons of cerebellar basket cells and motor nerves repolarise poorly. Brief attacks of ataxia triggered by startle/exercise with interictal myokymia; acetazolamide or carbamazepine.' },
  { id: 'lqt2', l: 'Long QT 2: KCNH2 (hERG) loss of function', ch: 'herg', g: 0.4, t: 'Reduced I<sub>Kr</sub> prolongs the ventricular action potential, lengthening QT, with early afterdepolarisations and torsades de pointes triggered by emotion, sound (alarm clock) or hypokalaemia. Beta-blockers, avoid QT-prolonging drugs; drug block gives the same phenotype.' },
  { id: 'ea2', l: 'Episodic ataxia 2: CACNA1A loss of function', ch: 'cavpq', g: 0.5, t: 'Reduced P/Q current in Purkinje cells and terminals makes cerebellar pacemaking irregular and reduces release: hours-long attacks of ataxia, vertigo, nystagmus, relieved by acetazolamide and 4-aminopyridine.' },
  { id: 'fhm1', l: 'Familial hemiplegic migraine 1: CACNA1A gain', ch: 'cavpq', dVa: -9, t: 'Activation shifted about −9 mV (more channels open at small depolarisations): enhanced cortical glutamate release and a lower threshold for cortical spreading depression, the substrate of migraine aura with hemiparesis.' },
  { id: 'les', l: 'Lambert-Eaton: anti-P/Q antibodies', ch: 'cavpq', g: 0.3, t: 'Autoantibodies (often paraneoplastic, small-cell lung cancer) crosslink and internalise presynaptic P/Q channels at the NMJ: quantal content falls, proximal weakness, autonomic dysfunction, areflexia that improves after exercise (facilitation as Ca²⁺ accumulates). 3,4-diaminopyridine prolongs the terminal AP.' },
  { id: 'timothy', l: 'Timothy syndrome: CACNA1C G406R', ch: 'cavl', pers: 0.8, tb: 3, t: 'G406R in the S6 of DI abolishes much of voltage-dependent inactivation: sustained Ca²⁺ entry, prolonged cardiac action potentials (QT), syndactyly, autism and epilepsy.' },
  { id: 'absence', l: 'Absence epilepsy: CACNA1H/G gain', ch: 'cavt', g: 1.6, dVa: -5, t: 'More low-threshold current in thalamocortical neurons strengthens rebound bursts, driving 3 Hz spike-and-wave discharges with brief lapses of consciousness; ethosuximide blocks T-type current (try the modulator).' },
  { id: 'myot', l: 'Myotonia congenita: CLCN1 loss', ch: 'clc1', g: 0.25, t: 'The loss of 70 % of resting Cl⁻ conductance makes the muscle fibre hyperexcitable: K⁺ accumulation in T-tubules triggers repetitive after-discharges and delayed relaxation (warm-up phenomenon). Mexiletine reduces it.' },
  { id: 'hcn4', l: 'Sinus bradycardia: HCN4 loss of function', ch: 'hcn', dVa: -12, g: 0.7, t: 'Hyperpolarised shift and reduced amplitude of I<sub>f</sub> slow diastolic depolarisation in the sinoatrial node: sick sinus, bradycardia. Ivabradine mimics it pharmacologically.' },
  { id: 'ndm', l: 'Neonatal diabetes: KCNJ11 (Kir6.2) gain', ch: 'katp', ic: 25, t: 'Mutations reduce ATP sensitivity (IC₅₀ up about 25-fold): K-ATP stays open even at high ATP, β-cells stay hyperpolarised, no Ca²⁺ entry, no insulin release. Severe cases (DEND) include epilepsy and developmental delay. Sulfonylurea therapy replaces insulin.' },
  { id: 'chi', l: 'Congenital hyperinsulinism: ABCC8/KCNJ11 loss', ch: 'katp', g: 0.05, t: 'Loss of K-ATP surface expression: β-cells stay depolarised, constant insulin secretion and severe hypoglycaemia (diazoxide-unresponsive in many); sometimes needs pancreatectomy.' },
  { id: 'sulf', l: 'Drug: sulfonylurea (glibenclamide) on K-ATP', ch: 'katp', g: 0.12, t: 'Binds SUR1 and closes Kir6.2 independent of ATP: depolarises β-cells, opens Cav channels and stimulates insulin release (type 2 and neonatal diabetes). Risks: hypoglycaemia.' },
  { id: 'ztt', l: 'Drug: ivabradine / ZD7288 (HCN block)', ch: 'hcn', g: 0.3, t: 'Open-channel block from the inside reduces I<sub>f</sub> and I<sub>h</sub>: slower heart rate without negative inotropy; sag and resonance are lost in neurons.' }
];
function fmt0(v) { return String(Math.round(v)); }
CELL.register({
  id: 'channels', group: GRP, title: 'Ion channel diversity & channelopathies', level: 'advanced',
  summary: 'Seventeen channel types (Nav, Kv families, M-current, Kir/GIRK/K-ATP, L/N/P-Q/T Ca²⁺, HCN, BK/SK, TRPV1, hERG, ClC-1) modelled with Boltzmann/first-order kinetics: step currents, I–V curves and open probability. Apply channelopathy mutations and drugs and compare with wild type.',
  refs: ['Kandel 6e ch.9–12', 'Hille ch.5–6, 8–10, 15', 'Catterall et al. 2005 (IUPHAR)', 'Jentsch & Pusch 2018 (CLC)', 'Kullmann 2010, Neurological channelopathies'],
  build(ctx) {
    const { g, ui, sim, draw, util } = ctx, clamp = util.clamp, lerp = util.lerp, fmt = util.fmt, rnd = util.rand;
    const S = { ch: CHS[0], dis: DIS[0], mod: 0, Vt: 0, loops: 8 };
    const byId = id => CHS.find(c => c.id === id);
    /* ----- model ----- */
    function eff(ch, mut) {
      const p = Object.assign({}, ch.p); if (ch.p.rect) p.rect = ch.p.rect.slice();
      const d = mut && S.dis.ch === ch.id ? S.dis : null;
      if (d) { if (d.g) p.g *= d.g; if (d.dVa) p.Va += d.dVa; if (d.dVb && p.Vb != null) p.Vb += d.dVb; if (d.pers != null) p.pers = d.pers; if (d.tb) p.tb *= d.tb; if (d.ic) p.ic = (p.ic || 1) * d.ic; }
      ch.mod.f(p, S.mod); return p;
    }
    const ainf = (p, V) => p.cag ? Math.pow(p.ca, 4) / (Math.pow(p.ca, 4) + Math.pow(0.5, 4)) : 1 / (1 + Math.exp(-(V - p.Va) / p.ka));
    const binf = (p, V) => p.Vb == null ? 1 : p.pers + (1 - p.pers) / (1 + Math.exp((V - p.Vb) / p.kb));
    const tauA = (p, V) => p.cag ? p.ta : Math.max(0.06 * p.ta, p.ta / Math.cosh((V - p.Va) / (2 * Math.abs(p.ka))));
    const tauB = (p, V) => Math.max(0.1 * p.tb, p.tb / Math.cosh((V - p.Vb) / (2 * p.kb)));
    const cur = (p, a, b, V) => p.g * (p.pw ? Math.pow(a, p.pw) : 1) * b * (p.rect ? 1 / (1 + Math.exp((V - p.E - p.rect[0]) / p.rect[1])) : 1) * (V - p.E);
    const popen = (p, a, b, V) => (p.pw ? Math.pow(a, p.pw) : 1) * b * (p.rect ? 1 / (1 + Math.exp((V - p.E - p.rect[0]) / p.rect[1])) : 1);
    const proto = ch => ({ t1: ch.Tp * 0.1, t2: ch.Tp * 0.55, Tp: ch.Tp, Vh: ch.hold, Vr: ch.ret != null ? ch.ret : ch.hold });
    const Vat = (ch, tm, Vt) => { const q = proto(ch); if (ch.cag) return Vt; return tm < q.t1 ? q.Vh : tm < q.t2 ? Vt : q.Vr; };
    const caAt = (p, ch, tm) => { const q = proto(ch); if (tm < q.t1) return 0.05; if (tm < q.t2) return 0.05 + (p.ca0 || p.ca) * 0; return 0.05; };
    function setCa(p, ch, tm) { if (!ch.cag) return; const q = proto(ch); p.ca = tm >= q.t1 && tm < q.t2 ? p.capk : 0.05; }
    function mk(ch, mut) { const p = eff(ch, mut); if (ch.cag) { p.capk = p.ca; p.ca = 0.05; } const a = ainf(p, ch.hold), b = binf(p, ch.hold); return { p, a, b, tm: 0, V: ch.hold, I: cur(p, a, b, ch.hold), po: popen(p, a, b, ch.hold) }; }
    function adv(ch, s, tm, Vt, h) { const V = Vat(ch, tm, Vt), p = s.p; if (ch.cag) setCa(p, ch, tm); s.a += (ainf(p, V) - s.a) * (1 - Math.exp(-h / tauA(p, V))); if (p.Vb != null) s.b += (binf(p, V) - s.b) * (1 - Math.exp(-h / tauB(p, V))); s.V = V; s.I = cur(p, s.a, s.b, V); s.po = popen(p, s.a, s.b, V); }
    let ivCache = null;
    function iv(ch, mut) {
      const out = { V: [], pk: [], en: [] }, q = proto(ch), N = 160;
      for (let V = -130; V <= 70; V += 5) {
        const s = mk(ch, mut); if (ch.cag) { s.p.ca = 0.05; } let pk = 0, en = 0;
        for (let i = 0; i < N; i++) { const tm = (i + 0.5) / N * q.Tp; adv(ch, s, tm, V, q.Tp / N); if (tm >= q.t1 && tm < q.t2) { if (Math.abs(s.I) > Math.abs(pk)) pk = s.I; en = s.I; } }
        out.V.push(V); out.pk.push(pk); out.en.push(en);
      } return out;
    }
    function rebuildIV() { const ch = S.ch; ivCache = { c: iv(ch, false), m: iv(ch, true), key: key() }; }
    const key = () => S.ch.id + S.dis.id + S.mod.toFixed(2);
    /* ----- sim state ----- */
    let sc_ = null, sm_ = null, tm = 0, hcnC = null, hcnM = null, lastP = -1, readT = 0, ivT = 0;
    const plI = ctx.plot({ title: 'Whole-cell current for the step protocol', series: [{ key: 'c', label: 'Control', col: '#7fb2c4', w: 1.6 }, { key: 'm', label: 'Variant', col: '#ffb04a', w: 2.4 }], win: 20, xUnit: 'ms', yUnit: 'pA' });
    const plP = ctx.plot({ title: 'Open probability', series: [{ key: 'c', label: 'Control', col: '#7fb2c4', w: 1.6 }, { key: 'm', label: 'Variant', col: '#ffb04a', w: 2.4 }], win: 20, xUnit: 'ms', yUnit: 'P(open)', yMin: 0, yMax: 1 });
    const plS = ctx.plot({ title: 'Current clamp: −100 pA injection (voltage sag)', series: [{ key: 'c', label: 'Control', col: '#7fb2c4', w: 1.6 }, { key: 'm', label: 'Variant', col: '#ffb04a', w: 2.4 }], win: 1500, xUnit: 'ms', yUnit: 'mV' });
    function reset() {
      const ch = S.ch; sc_ = mk(ch, false); sm_ = mk(ch, true); tm = 0; plI.clear(); plP.clear(); plS.clear(); plI.set('win', ch.Tp); plP.set('win', ch.Tp); plS.set('win', ch.Tp);
      hcnC = { a: ainf(sc_.p, ch.hold), V: -65 }; hcnM = { a: ainf(sm_.p, ch.hold), V: -65 }; hcnC.V = hcnM.V = -65; flowAcc = 0; rebuildIV();
    }
    /* ----- controls ----- */
    const selC = ui.select('Channel', CHS.map(c => [c.id, c.n]), S.ch.id, v => { S.ch = byId(v); if (S.dis.ch && S.dis.ch !== v) { S.dis = DIS[0]; selD.set('none', true); } S.Vt = S.ch.test; sVt.set(S.Vt, true); S.mod = S.ch.id === 'bk' || S.ch.id === 'sk' ? 0.67 : S.ch.id === 'girk' ? 0.5 : S.ch.id === 'katp' ? 0.1 : S.ch.id === 'kir' ? 0.21 : 0; sMod.set(S.mod, true); notes(); reset(); });
    const selD = ui.select('Mutation / drug', DIS.map(d => [d.id, d.l]), 'none', v => { S.dis = DIS.find(d => d.id === v); if (S.dis.ch && S.dis.ch !== S.ch.id) { S.ch = byId(S.dis.ch); selC.set(S.ch.id, true); S.Vt = S.ch.test; sVt.set(S.Vt, true); if (S.ch.id === 'katp') { S.mod = 0.5; sMod.set(0.5, true); } notes(); } reset(); });
    const sVt = ui.slider('Test voltage', -130, 70, 5, S.Vt, v => { S.Vt = v; }, 'mV');
    const sMod = ui.slider('Modulator / drug dose', 0, 1, 0.01, S.mod, v => { S.mod = v; reset(); }, '');
    const sSp = ui.slider('Loop rate', 2, 30, 1, S.loops, v => S.loops = v, 'loops/min');
    ui.button('Restart protocol', () => reset());
    const rMod = ui.readout('Modulator'), rE = ui.readout('E_rev / unitary γ'), rPk = ui.readout('Peak current (ctrl → variant)'), rV = ui.readout('V½ of activation'), rD = ui.readout('Variant');
    S.Vt = S.ch.test; sVt.set(S.Vt, true);
    function notes() {
      const c = S.ch;
      ctx.text(`<p><b>${c.n}</b> <span style="color:#7fb2c4">(${c.gene})</span></p><p>${c.role}</p>${c.html}
<p class="eq">I = g_max · a<sup>p</sup> · b · (V − E<sub>rev</sub>);  da/dt = (a<sub>∞</sub>(V) − a)/τ<sub>a</sub>(V);  a<sub>∞</sub> = 1/(1+e<sup>−(V−V½)/k</sup>)</p>
<p>Each channel is a Hodgkin–Huxley style model with activation (a) and optional inactivation (b) gates, parameters from typical published values. The protocol holds at ${c.hold} mV, steps to the test voltage and returns${c.ret != null ? ' to ' + c.ret + ' mV (tail)' : ''}. The right plot is the peak (solid) and end-of-pulse (dashed) I–V. Choose a <b>mutation or drug</b> to overlay the variant (orange) on wild type (grey-blue). Other channelopathies: SCN2A (autism/epilepsy), CACNA1S (hypokalaemic periodic paralysis), RYR1 (malignant hyperthermia), CFTR (cystic fibrosis), KCNQ1 (LQT1), SCN5A (LQT3, Brugada), CHRNA/GLRA1 (ligand-gated, see Receptors).</p>`);
    }
    notes();

    /* ----- layout/scene ----- */
    let L = null; const amb = [];
    function layout() {
      const W = ctx.W(), H = ctx.H(), mob = W < 560, wide = W >= 760, sceneH = clamp(Math.round(H * (mob ? 0.34 : 0.3)), 120, 260);
      const nRows = H >= 680 ? 3 : 2; let y = sceneH + 4, avail = H - y - 4, rects = {};
      if (!mob && nRows === 3) { const r1 = avail * 0.5, r2 = avail - r1 - 5; rects.I = [6, y, W * 0.56 - 9, r1]; rects.IV = [W * 0.56 + 3, y, W * 0.44 - 9, r1]; rects.P = [6, y + r1 + 5, W - 12, r2]; }
      else if (!mob) { rects.I = [6, y, W * 0.56 - 9, avail]; rects.IV = [W * 0.56 + 3, y, W * 0.44 - 9, avail]; rects.P = null; }
      else if (nRows === 3) { const h = (avail - 10) / 3; rects.I = [6, y, W - 12, h]; rects.IV = [6, y + h + 5, W - 12, h]; rects.P = [6, y + 2 * h + 10, W - 12, h]; }
      else { const h = (avail - 5) / 2; rects.I = [6, y, W - 12, h]; rects.IV = [6, y + h + 5, W - 12, h]; rects.P = null; }
      L = { W, H, mob, sceneH, rects, key: W + 'x' + H, mx: mob ? W * 0.3 : W * 0.3, ym: Math.round(sceneH * 0.5) - 17 };
      amb.length = 0; for (let i = 0; i < (mob ? 14 : 24); i++) amb.push({ x: rnd(10, (mob ? W * 0.62 : W * 0.6)), up: i % 2 === 0, y: 0, vx: rnd(-20, 20), vy: rnd(-20, 20), k: i });
    }
    const ev = []; let flowAcc = 0;
    const ambSpecies = c => c.ion === 'k' ? ['k', 'k'] : c.ion === 'na' ? ['na', 'na'] : c.ion === 'ca' ? ['ca', 'ca'] : c.ion === 'cl' ? ['cl', 'cl'] : ['na', 'k'];
    function sp(c, I) { if (c.ion === 'nsel') return I < 0 ? 'na' : 'k'; return c.ion; }
    function dir(c, I) { const catIn = I < 0; return c.ion === 'cl' ? (catIn ? 'out' : 'in') : (catIn ? 'in' : 'out'); }
    function drawScene(t, dt) {
      const { W, sceneH, ym, mx, mob } = L, c = S.ch, wm = mob ? W : W * 0.62, cx = wm * 0.5, yc = ym + 17, s = sm_, d = clamp(Math.abs(s.I) / (iscale() + 1e-9), 0, 1);
      draw.membrane(g, 0, ym, wm, 34, { t, gaps: [[cx, 24]], shade: true, above: ym - 24, below: sceneH - ym - 34 - 14 });
      const open = clamp(s.po / (Math.max(0.02, maxPo)), 0, 1);
      const o = { th: 34, scale: mob ? 0.95 : 1.15, gate: open };
      if (c.kind === 'nav') { o.s4 = clamp(s.a, 0, 1); o.plug = 1 - s.b; } else if (c.kind === 'kv') { o.s4 = clamp(s.a, 0, 1); o.plug = c.p.Vb != null ? 1 - s.b : 0; } else if (c.kind === 'cav') { o.s4 = clamp(s.a, 0, 1); } else if (c.kind === 'hcn') { o.s4 = 1 - clamp(s.a, 0, 1); o.camp = S.mod; } else if (c.kind === 'kca') { o.ca = Math.round((c.id === 'sk' ? clamp(Math.pow(s.p.ca, 1), 0, 4) : clamp(Math.log10(Math.max(0.1, Math.pow(10, -1 + 3 * S.mod))) + 1, 0, 4)) * 1); o.s4 = 0; } else if (c.kind === 'kir') { o.block = 1 - clamp(popen(s.p, 1, 1, s.V) * (c.id === 'katp' ? s.p.g / (c.p.g + 1e-9) : 1), 0, 1); }
      draw.channel(g, cx, yc, c.kind, c.kind === 'kir' ? 'open' : 'closed', t, o);
      // ambient ions
      const [su, sd] = ambSpecies(c); const zb = z => z ? [34, ym - 6] : [ym + 40, sceneH - 16];
      amb.forEach(p => { const b = zb(p.up); if (p.y < b[0] || p.y > b[1] || !p.y) p.y = rnd(b[0], b[1]); p.vx += (Math.random() - 0.5) * 160 * dt; p.vy += (Math.random() - 0.5) * 160 * dt; p.vx = clamp(p.vx, -30, 30); p.vy = clamp(p.vy, -30, 30); p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 8 || p.x > wm - 8) p.vx *= -1; p.x = clamp(p.x, 8, wm - 8); if (p.y < b[0] || p.y > b[1]) p.vy *= -1; p.y = clamp(p.y, b[0], b[1]); draw.ion(g, p.x, p.y, p.up ? (c.ion === 'k' || c.ion === 'nsel' ? 'na' : su) : (c.ion === 'nsel' ? 'k' : sd), 6); });
      // flux events
      flowAcc += clamp(d * 9, 0, 9) * dt * (Math.abs(s.I) > 0.02 * iscale() ? 1 : 0);
      while (flowAcc >= 1 && ev.length < 30) { flowAcc -= 1; ev.push({ u: 0, sp: sp(c, s.I), dir: dir(c, s.I), ox: rnd(-10, 10) }); } if (flowAcc > 2) flowAcc = 0;
      for (let i = ev.length - 1; i >= 0; i--) { const e = ev[i]; e.u += dt / 0.6; if (e.u >= 1) { ev.splice(i, 1); continue; } const u = e.dir === 'in' ? e.u : 1 - e.u, y = lerp(ym - 34, ym + 70, util.smooth(u)), x = cx + (u < 0.3 ? e.ox * (1 - u / 0.3) : u > 0.75 ? e.ox * (u - 0.75) / 0.25 : 0); g.globalAlpha = clamp(Math.min(e.u * 6, (1 - e.u) * 5), 0, 1); draw.ion(g, x, y, e.sp, 7); g.globalAlpha = 1; }
      draw.label(g, c.n, 8, 14, { size: mob ? 11 : 13, align: 'left', bold: true, col: '#39e1ff' });
      draw.label(g, 'EXTRACELLULAR', 8, ym - 12, { size: 9, align: 'left', col: COL.cl, mono: true, alpha: 0.7 }); draw.label(g, 'CYTOPLASM', 8, ym + 50, { size: 9, align: 'left', col: COL.na, mono: true, alpha: 0.7 });
      draw.label(g, 'V = ' + fmt(s.V, 0) + ' mV   I = ' + fmt(s.I, 0) + ' pA', cx, sceneH - 8, { size: 10.5, col: s.I < 0 ? '#ff9a7a' : '#b8a4ff', mono: true, bold: true, bg: true });
      if (!mob) { // info card
        const x0 = wm + 8, w = W - x0 - 8; g.fillStyle = 'rgba(8,24,34,.6)'; g.strokeStyle = 'rgba(57,225,255,.2)'; draw.roundRect(g, x0, 8, w, sceneH - 16, 6); g.fill(); g.stroke();
        const wr = (tx, sz, wd) => { const cpl = Math.max(10, Math.floor(wd / (sz * 0.5))); const out = []; let line = ''; tx.replace(/&lt;/g, '<').replace(/<[^>]+>/g, '').split(' ').forEach(w2 => { if ((line + ' ' + w2).trim().length > cpl) { out.push(line); line = w2; } else line = (line + ' ' + w2).trim(); }); out.push(line); return out.join('\n'); };
        const txt = wr(c.role, 10, w - 20); draw.label(g, c.gene + ' · ' + c.gam, x0 + 10, 22, { size: 10, align: 'left', col: '#ffb04a', mono: true }); draw.label(g, txt, x0 + 10, 38 + (txt.split('\n').length - 1) * 6.25, { size: 10, align: 'left', col: '#cfeaf4' });
        if (S.dis.ch === c.id) { const tt = wr(S.dis.l, 10, w - 20); draw.label(g, tt, x0 + 10, sceneH - 30, { size: 10, align: 'left', col: '#ffb04a', bold: true }); }
      } else if (S.dis.ch === c.id) draw.label(g, S.dis.l, W - 8, 14, { size: 9, align: 'right', col: '#ffb04a', bold: true, bg: true });
    }
    let maxPo = 0.5;
    const iscale = () => { const q = ivCache; if (!q) return 1; let m = 1; q.c.pk.forEach(v => m = Math.max(m, Math.abs(v))); q.m.pk.forEach(v => m = Math.max(m, Math.abs(v))); return m; };
    function drawIV(x, y, w, h) {
      const q = ivCache; if (!q) return; const c = S.ch, lo = -130, hi = 70; let mn = 0, mxv = 0;
      [q.c.pk, q.c.en, q.m.pk, q.m.en].forEach(a => a.forEach(v => { mn = Math.min(mn, v); mxv = Math.max(mxv, v); })); const pad = (mxv - mn) * 0.12 + 1e-6; mn -= pad; mxv += pad;
      const px = 44, py = 22, pw = w - px - 10, ph = h - py - 22, X = v => x + px + (v - lo) / (hi - lo) * pw, Y = v => y + py + (1 - (v - mn) / (mxv - mn)) * ph;
      g.save(); g.fillStyle = 'rgba(6,20,28,.7)'; g.strokeStyle = 'rgba(57,225,255,.18)'; draw.roundRect(g, x, y, w, h, 6); g.fill(); g.stroke();
      draw.label(g, 'Current–voltage relation (solid peak, dashed end of pulse)', x + 8, y + 10, { size: 10, align: 'left', bold: true, col: '#d8f6ff' });
      const nt = util.niceTicks(mn, mxv, 4); g.strokeStyle = 'rgba(100,150,170,.18)'; g.lineWidth = 1; nt.ticks.forEach(v => { g.beginPath(); g.moveTo(x + px, Y(v)); g.lineTo(x + px + pw, Y(v)); g.stroke(); draw.label(g, util.fmt(v, nt.step < 1 ? 1 : 0), x + px - 4, Y(v), { size: 9, align: 'right', col: '#6a8a98', mono: true }); });
      for (let v = -120; v <= 60; v += 30) { g.beginPath(); g.moveTo(X(v), y + py); g.lineTo(X(v), y + py + ph); g.stroke(); draw.label(g, util.fmt(v, 0), X(v), y + py + ph + 9, { size: 9, col: '#6a8a98', mono: true }); }
      g.strokeStyle = '#4a7a8a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + px, Y(0)); g.lineTo(x + px + pw, Y(0)); g.moveTo(X(0), y + py); g.lineTo(X(0), y + py + ph); g.stroke();
      draw.label(g, 'V (mV)', x + px + pw, y + h - 6, { size: 9, align: 'right', col: '#6a8a98', mono: true }); draw.label(g, 'I (pA)', x + 6, y + py + ph + 9, { size: 9, align: 'left', col: '#6a8a98', mono: true });
      const line = (xs, ys, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); xs.forEach((v, i) => { i ? g.lineTo(X(v), Y(ys[i])) : g.moveTo(X(v), Y(ys[i])); }); g.stroke(); g.setLineDash([]); };
      line(q.c.V, q.c.pk, '#7fb2c4', 1.6); line(q.c.V, q.c.en, '#7fb2c4', 1.2, [4, 3]);
      if (S.dis.ch === c.id || S.mod > 0) { line(q.m.V, q.m.pk, '#ffb04a', 2.4); line(q.m.V, q.m.en, '#ffb04a', 1.4, [4, 3]); }
      // markers
      const E = sm_.p.E; if (E >= lo && E <= hi) { g.strokeStyle = '#7cffc9'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(E), y + py); g.lineTo(X(E), y + py + ph); g.stroke(); g.setLineDash([]); draw.label(g, 'E_rev ' + fmt(E, 0), X(E), y + py + 8, { size: 9, col: '#7cffc9', mono: true, bg: true }); }
      g.strokeStyle = '#39e1ff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(S.Vt), y + py); g.lineTo(X(S.Vt), y + py + ph); g.stroke(); draw.label(g, 'test', X(S.Vt), y + py + ph - 8, { size: 9, col: '#39e1ff', mono: true, bg: true });
      g.restore();
    }
    // HCN current clamp
    function hcnStep(h, tmv) {
      const ch = S.ch, q = proto(ch), inj = tmv >= q.t1 && tmv < q.t2 ? -100 : 0;
      [[hcnC, sc_], [hcnM, sm_]].forEach(([st, ss]) => { const p = ss.p; st.a += (ainf(p, st.V) - st.a) * (1 - Math.exp(-h / tauA(p, st.V))); const Ih = p.g * st.a * (st.V - p.E); st.V += h * (-(5 * (st.V + 65)) - Ih + inj) / 80; st.Ih = Ih; });
    }
    const q95 = (a, f) => a.reduce((m, v) => Math.abs(f(v)) > Math.abs(m) ? f(v) : m, 0);
    layout(); reset();
    const stepsC = ctx.steps([
      { t: 'The channel families', d: 'Over 400 genes code for ion channels: <b>Nav</b> (9), <b>Kv</b> (Kv1–12, 40 genes), <b>Cav</b> (10), <b>HCN</b> (4), <b>KCa</b> (BK, SK, IK), <b>Kir</b> (15), <b>K2P</b> (15), <b>TRP</b> (28), ASIC, P2X, CNG and Cl⁻ channels (CLC, CFTR, GABA/Gly receptors). Use the Channel list to browse; each is simulated with the same I = g a<sup>p</sup> b (V−E) scheme. Start with Nav: the transient inward current of the AP upstroke, with peak vs end-of-pulse I–V.', enter() { pick('nav'); } },
      { t: 'Delayed rectifier Kv', d: 'Kv1/2/3 channels open with a sigmoidal delay (four sensors, n<sup>4</sup>) and then stay open: a sustained outward current that repolarises the AP and sets the max firing rate (Kv3 is fast). The peak and end I–Vs coincide because there is no inactivation. Try TEA. <b>KCNA1</b> mutations → episodic ataxia type 1.', enter() { pick('kvdr'); } },
      { t: 'A-type K⁺ current', d: 'Kv4 (I<sub>A</sub>) activates at subthreshold potentials but inactivates in ~ 30 ms; only available after hyperpolarisation (hold −100 mV). It delays the first spike and slows firing, and limits dendritic back-propagation. Peak I–V (solid) is far larger than the end-of-pulse I–V (dashed).', enter() { pick('kva'); } },
      { t: 'M-current (KCNQ2/3)', d: 'A non-inactivating K⁺ current that is open at threshold (V<sub>½</sub> ≈ −42 mV) and deactivates slowly on stepping to −60 mV: the classic M-current relaxation. M1 muscarinic receptors close it via PIP₂ loss (drag the modulator), raising excitability. Select <b>BFNC</b> (KCNQ2 haploinsufficiency) or <b>retigabine</b> in the variant list.', enter() { pick('kvm'); } },
      { t: 'Inward rectifier Kir2.1', d: 'Kir channels conduct K⁺ inward at potentials negative to E<sub>K</sub> (large at −120 mV) but pass little outward current because Mg²⁺/polyamines block the pore at depolarised potentials (note the plug). This anchors the resting potential near E<sub>K</sub> and gives the long plateau of the cardiac action potential. Raise [K⁺]<sub>o</sub> with the modulator: E<sub>K</sub> shifts.', enter() { pick('kir'); } },
      { t: 'GIRK: G-protein-gated K⁺', d: 'GIRK (Kir3) channels are opened by Gβγ released from Gi/o-coupled receptors (GABA-B, M2, D2, opioids). Increasing the Gβγ modulator scales the current up: the postsynaptic basis of slow IPSPs and opioid/baclofen hyperpolarisation.', enter() { pick('girk'); } },
      { t: 'K-ATP and sulfonylureas', d: 'K-ATP (Kir6.2 ×4 + SUR1 ×4) links metabolism to excitability: ATP closes the pore. With low ATP the current is large; raise ATP and it vanishes (β-cell: glucose → ATP → closure → depolarisation → Ca²⁺ → insulin). Apply <b>neonatal diabetes</b> (KCNJ11 gain: IC50 ×25; channel stays open at high ATP) and then the <b>sulfonylurea</b> option that closes it again.', enter() { pick('katp'); setMod(0.5); selD.set('ndm'); } },
      { t: 'High-voltage Ca²⁺ channels (L, N, P/Q)', d: 'Cav1 (L), Cav2.2 (N) and Cav2.1 (P/Q) open above −30 mV and are selective for Ca²⁺ through the EEEE locus. P/Q and N-type at presynaptic terminals trigger release; L-type drives excitation-contraction coupling and CREB signalling. Compare with the selector, and apply a blocker (ω-agatoxin, ω-conotoxin, nifedipine). <b>Lambert–Eaton</b> (antibodies against P/Q) and <b>episodic ataxia 2</b>.', enter() { pick('cavpq'); selD.set('les'); } },
      { t: 'T-type: low-threshold bursts', d: 'Cav3 channels open at −55 mV but inactivate within ~ 20 ms and require hyperpolarisation to recover (hold −100 mV). A depolarisation then evokes a low-threshold Ca²⁺ spike that triggers a burst of Na⁺ spikes (thalamic relay, sleep spindles). Gain of function underlies <b>absence epilepsy</b>; ethosuximide blocks the channel.', enter() { pick('cavt'); selD.set('absence'); } },
      { t: 'HCN and the voltage sag', d: 'HCN channels open when hyperpolarised (V<sub>½</sub> ≈ −88 mV, slow τ ≈ 250 ms), carrying a mixed Na⁺/K⁺ inward current (E<sub>rev</sub> ≈ −30 mV). In current clamp (bottom plot) a hyperpolarising pulse produces a <b>sag</b> as I<sub>h</sub> develops, and a rebound after the pulse. cAMP shifts V<sub>½</sub> positive; ivabradine blocks HCN4 to slow the sinus node.', enter() { pick('hcn'); } },
      { t: 'Ca²⁺-activated K⁺ channels', d: 'BK is gated by voltage <i>and</i> Ca²⁺ (raise [Ca²⁺] with the modulator: V<sub>½</sub> moves from > +100 mV to near 0 mV). SK is purely Ca²⁺-gated through calmodulin (Hill ≈ 4, K<sub>½</sub> ≈ 0.5 µM) with an ohmic I–V; it produces the medium AHP following Ca²⁺ influx. These couple intracellular Ca²⁺ to membrane potential.', enter() { pick('sk'); } },
      { t: 'TRPV1: a polymodal sensor', d: 'TRPV1 is a non-selective cation channel (E<sub>rev</sub> ≈ 0) whose voltage dependence shifts with heat, capsaicin and protons: with the agonist modulator at 0 the channel is shut at physiological voltages; at high dose it opens at negative potentials and admits Na⁺ and Ca²⁺, depolarising nociceptors. It shows outward rectification and Ca²⁺-dependent desensitisation.', enter() { pick('trp'); setMod(0.8); } },
      { t: 'Epilepsy channelopathies', d: 'Select <b>Dravet (SCN1A loss)</b>: halved Nav1.1 current in interneurons. Compare with <b>GEFS+</b> (persistent current). KCNQ2 BFNC and CACNA1H absence are the K⁺ and Ca²⁺ counterparts. Channel mutations alter excitability by loss or gain of function; the same gene can cause opposite phenotypes (SCN8A gain = encephalopathy, loss = ID).', enter() { pick('nav'); selD.set('dravet'); } },
      { t: 'Muscle, heart and pain channelopathies', d: 'SCN4A hyperkalaemic periodic paralysis (persistent Nav current), CLCN1 myotonia congenita (Cl⁻ conductance lost), KCNH2/LQT2 (tail current is reduced; see the large tail on repolarisation), SCN9A erythromelalgia/insensitivity to pain, and K-ATP disease. Try each from the Mutation / drug list and watch the variant (orange) deviate from wild type.', enter() { pick('herg'); selD.set('lqt2'); } }
    ]);
    function setMod(m) { S.mod = m; sMod.set(m, true); reset(); }
    function pick(id) { S.dis = DIS[0]; selD.set('none', true); S.ch = byId(id); selC.set(id, true); S.Vt = S.ch.test; sVt.set(S.Vt, true); S.mod = id === 'bk' || id === 'sk' ? 0.67 : id === 'girk' ? 0.5 : id === 'katp' ? 0.1 : id === 'kir' ? 0.21 : 0; sMod.set(S.mod, true); notes(); reset(); }
    // selD.set(id) silent=false -> triggers change handler
    return {
      frame(dt, t) {
        if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout();
        const ch = S.ch, q = proto(ch); if (ivCache && ivCache.key !== key()) rebuildIV();
        const rate = ch.Tp * S.loops / 60, adv_ = Math.min(0.06, dt) * rate; let left = adv_, n = 0;
        while (left > 1e-9 && n++ < 60) {
          const h = Math.min(ch.Tp / 300, left); left -= h; tm += h; if (tm >= ch.Tp) { tm -= ch.Tp; plI.clear(); plP.clear(); plS.clear(); }
          adv(ch, sc_, tm, S.Vt, h); adv(ch, sm_, tm, S.Vt, h); if (ch.id === 'hcn') hcnStep(h, tm);
          plI.push(tm, { c: sc_.I, m: sm_.I }); plP.push(tm, { c: sc_.po, m: sm_.po }); if (ch.id === 'hcn') plS.push(tm, { c: hcnC.V, m: hcnM.V });
        }
        maxPo = Math.max(0.05, maxPo * 0.999, sm_.po);
        drawScene(t, dt);
        const R = L.rects; plI.draw(g, ...R.I); drawIV(...R.IV); if (R.P) { if (ch.id === 'hcn') plS.draw(g, ...R.P); else plP.draw(g, ...R.P); }
        const pm = sm_.p; rMod.set(ch.mod.n + ': ' + ch.mod.d(S.mod)); rE.set(fmt(pm.E, 0) + ' mV  /  ' + ch.gam);
        const pkC = ivCache ? q95(ivCache.c.pk, v => v) : 0, pkM = ivCache ? q95(ivCache.m.pk, v => v) : 0; rPk.set(fmt(pkC, 0) + ' → ' + fmt(pkM, 0) + ' pA'); rV.set(ch.cag ? 'Ca²⁺ K½ 0.5 µM (V-independent)' : fmt(pm.Va, 0) + ' mV (k = ' + fmt(pm.ka, 0) + ')'); rD.set(S.dis.ch === ch.id ? S.dis.l : 'wild type');
        if (S.dis.ch === ch.id && t - readT > 0.5) { readT = t; }
      },
      resize() { layout(); }
    };
  }
});
})();
