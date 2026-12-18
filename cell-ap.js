/* Cell lab module: the action potential (reference module). Live Hodgkin-Huxley simulation driving an animated membrane patch. */
CELL.register({
  id: 'ap', group: 'Membrane excitability', title: 'The action potential', level: 'core',
  summary: 'A live Hodgkin–Huxley squid-axon simulation drives Nav and Kv channels and ion flow in a membrane patch. Stimulate, block with TTX or TEA, change temperature, and walk through every phase.',
  refs: ['Kandel 6e ch.10', 'Purves 6e ch.3', 'Hodgkin & Huxley 1952'],
  build(ctx) {
    const { g, ui, sim, draw, util } = ctx, HH = sim.hh, TH = 34, S = { speed: 3, temp: 6.3, amp: 12, width: 1, win: 20, freq: 50, gap: 5 };
    const fmt = util.fmt, clamp = util.clamp, lerp = util.lerp, smooth = util.smooth;
    let y = null, tms = 0, prevV = -65, pulses = [], paused = false, hold = null, ttx = false, tea = false, la = false, train = false, trainNext = 0, blocked = 0, I = 0, cur = null, budget = 0, flashT = 0, lastThr = null;
    const col = { V: '#39e1ff', m: '#ffb04a', h: '#ff6b6b', n: '#b48cff', gNa: '#ffb04a', gK: '#b48cff', I: '#ffd24a' };

    /* ---------- simulation ---------- */
    const opts = () => ({ ttx, tea, gNa: HH.gNa * (1 - 0.95 * blocked) });
    function thresholdAmp(T, dur) {
      const key = T.toFixed(1) + '/' + dur; if (lastThr && lastThr.key === key) return lastThr.v;
      let lo = 0, hi = 120; const base = HH.init(-65, T); for (let k = 0; k < 20; k++) HH.step(base, 0, 1, T);
      for (let k = 0; k < 13; k++) { const a = (lo + hi) / 2, s = base.slice(); let mx = -99; for (let t = 0; t < 14; t += 0.05) { HH.step(s, t >= 1 && t < 1 + dur ? a : 0, 0.05, T); if (s[0] > mx) mx = s[0]; } if (mx > 0) hi = a; else lo = a; }
      lastThr = { key, v: hi }; return hi;
    }
    const plots = {
      V: ctx.plot({ title: 'Membrane potential', series: [{ key: 'V', label: 'Vm', col: col.V, w: 2.2 }], yMin: -90, yMax: 60, yUnit: 'mV', win: S.win, lines: [{ y: 50, label: 'E_Na +50', col: '#ffb04a' }, { y: -77, label: 'E_K −77', col: '#b48cff' }, { y: -65, label: 'rest', col: '#6a8a98' }] }),
      g: ctx.plot({ title: 'Conductances', series: [{ key: 'gNa', label: 'gNa', col: col.gNa }, { key: 'gK', label: 'gK', col: col.gK }], yMin: 0, yMax: 60, yUnit: 'mS/cm²', win: S.win }),
      gate: ctx.plot({ title: 'Gating variables', series: [{ key: 'm', label: 'm', col: col.m }, { key: 'h', label: 'h', col: col.h }, { key: 'n', label: 'n', col: col.n }], yMin: 0, yMax: 1, yUnit: 'prob.', win: S.win }),
      I: ctx.plot({ title: 'Stimulus current', series: [{ key: 'I', label: 'Istim', col: col.I }], yMin: 0, yMax: 60, yUnit: 'µA/cm²', win: S.win })
    };
    const pushAll = () => { const c = HH.currents(y, opts()), v = { V: y[0], m: y[1], h: y[2], n: y[3], gNa: c.gNa, gK: c.gK, I }; cur = c; for (const k in plots) plots[k].push(tms, v); };
    function reset(keepToggles) {
      y = HH.init(-65, S.temp); for (let k = 0; k < 20; k++) HH.step(y, 0, 1, S.temp); tms = 0; prevV = y[0]; pulses = []; hold = null; blocked = 0; I = 0; trainNext = 0; budget = 0;
      for (const k in plots) plots[k].clear(); if (!keepToggles) { ttx = tea = la = train = false; tTtx.set(false, true); tTea.set(false, true); tLa.set(false, true); tTrain.set(false, true); }
      paused = false; tPause.set(false, true); parts.forEach(p => { if (p.mode === "thru" || p.fade) p.dead = true; }); cur = HH.currents(y, opts()); pushAll();
    }
    const fire = (amp, dur, delay) => pulses.push({ t0: tms + (delay ?? 1), dur, amp });
    function advance(ms) {
      let left = ms, n = 0;
      while (left > 1e-6 && n++ < 60) {
        const h = Math.min(0.04, left); left -= h;
        if (train && tms >= trainNext) { pulses.push({ t0: tms, dur: S.width, amp: S.amp }); trainNext = Math.max(trainNext, tms) + 1000 / S.freq; }
        I = 0; for (const p of pulses) if (tms >= p.t0 && tms < p.t0 + p.dur) I += p.amp;
        const o = opts(); prevV = y[0]; HH.step(y, I, h, S.temp, o); tms += h;
        // local anaesthetic: binds mainly to open/inactivated channels (use-dependent), unbinds slowly
        blocked = la ? clamp(blocked + h * (0.05 * (1 - y[2]) * clamp((y[0] + 55) / 20, 0, 1) * (1 - blocked) - 0.004 * blocked), 0, 1) : blocked * Math.exp(-h * 0.01);
        pushAll();
        if (hold && hold.fn(y[0], (y[0] - prevV) / h, y)) { paused = true; tPause.set(true, true); hold = null; break; }
      }
      if (pulses.length > 40) pulses = pulses.filter(p => p.t0 + p.dur > tms - 1);
    }

    /* ---------- particles (ions) ---------- */
    const parts = []; let L = null;
    const rnd = util.rand;
    function layout() {
      const W = ctx.W(), H = ctx.H(), tall = H >= 560, mid = H >= 420, sceneH = clamp(Math.round(H * (tall ? 0.38 : mid ? 0.4 : 0.5)), 200, 360);
      const ym = 40 + (sceneH - 64 - TH) / 2, n = W < 520 ? 3 : 5, order = n === 3 ? ['nav', 'pump', 'kv'] : ['nav', 'kv', 'pump', 'nav', 'kv'];
      const chans = order.map((k, i) => ({ k, x: W * (0.1 + 0.8 * (i + 0.5) / n) + (n === 5 ? 0 : 0) }));
      const sc = W < 520 ? 0.92 : 1;
      L = { W, H, tall, mid, sceneH, ym, yc: ym + TH / 2, chans, sc, top: ym - 6, bot: ym + TH + 8, key: W + 'x' + H };
      // plots rectangles
      const px = 8, pw = W - 16, ph0 = sceneH + 6, avail = H - ph0 - 6; let rects = [];
      if (tall) { const hs = Math.round(avail * 0.2); rects = [['I', hs * 0.8], ['V', avail * 0.34], ['g', avail * 0.23], ['gate', avail * 0.23]]; const tot = rects.reduce((a, r) => a + r[1], 0); rects = rects.map(r => [r[0], r[1] / tot * (avail - 18)]); }
      else if (mid) rects = [['V', (avail - 12) * 0.4], ['g', (avail - 12) * 0.3], ['gate', (avail - 12) * 0.3]]; else rects = [['V', (avail - 6) * 0.55], ['gate', (avail - 6) * 0.45]];
      let yy = ph0; L.rects = rects.map(r => { const o = { k: r[0], x: px, y: yy, w: pw, h: r[1] }; yy += r[1] + 6; return o; });
      // bulk ions
      parts.length = 0; const pk = x => Math.max(2, Math.round(x));
      const add = (sp, cnt, zone) => { for (let i = 0; i < cnt; i++) parts.push(mk(sp, zone)); };
      add('na', pk(W / 26), 'out'); add('na', pk(W / 180), 'in'); add('k', pk(W / 120), 'out'); add('k', pk(W / 30), 'in'); add({ col: '#8aa0b0', sym: 'A⁻' }, pk(W / 75), 'in'); add('cl', pk(W / 70), 'out');
    }
    function zoneB(z) { return z === 'out' ? [58, L.top - 4] : [L.bot + 26, L.sceneH - 22]; }
    function mk(sp, zone) { const b = zoneB(zone); return { sp, zone, x: rnd(14, L.W - 14), y: rnd(b[0], b[1]), vx: rnd(-20, 20), vy: rnd(-20, 20), r: 6.5, a: 1, mode: 'bulk' }; }
    const chanX = kind => { const c = L.chans.filter(c => c.k === kind); return c.length ? c[(Math.random() * c.length) | 0].x : L.W / 2; };
    function through(kind, sp, dir, dur) { const cx = chanX(kind), up = ym => ym; const p = { sp, mode: 'thru', dir, u: 0, dur: dur || 0.55, cx, ox: rnd(-10, 10), ex: rnd(-14, 14), r: 6.5, a: 1, life: 3, x: cx, y: 0 }; p.y0 = dir === 'in' ? L.ym - 30 : L.ym + TH + 34; p.y1 = dir === 'in' ? L.ym + TH + 34 : L.ym - 30; p.y = p.y0; p.zone = dir === 'in' ? 'in' : 'out'; parts.push(p); }
    function updateParts(dt) {
      const bs = { out: zoneB('out'), in: zoneB('in') };
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (p.dead) { parts.splice(i, 1); continue; }
        if (p.mode === 'thru') {
          p.u += dt / p.dur; const u = clamp(p.u, 0, 1), e = smooth(u), wob = Math.sin(u * 14 + p.cx) * 2 * (1 - e) * (1 - Math.abs(0.5 - u) * 2 > 0 ? 1 : 0);
          p.y = lerp(p.y0, p.y1, e); const sx = u < 0.35 ? lerp(p.ox, 0, u / 0.35) : u < 0.7 ? 0 : lerp(0, p.ex, (u - 0.7) / 0.3); p.x = p.cx + sx + wob;
          if (p.u >= 1) { p.mode = 'bulk'; p.fade = true; p.vx = rnd(-30, 30); p.vy = (p.dir === 'in' ? 1 : -1) * rnd(10, 30); }
          continue;
        }
        const b = bs[p.zone]; p.vx += (Math.random() - 0.5) * 220 * dt; p.vy += (Math.random() - 0.5) * 220 * dt; const sp = Math.hypot(p.vx, p.vy), mx = 42; if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp; }
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 10 || p.x > L.W - 10) { p.vx *= -1; p.x = clamp(p.x, 10, L.W - 10); } if (p.y < b[0] || p.y > b[1]) { p.vy *= -1; p.y = clamp(p.y, b[0], b[1]); }
        if (p.fade) { p.life -= dt; p.a = clamp(p.life / 1.2, 0, 1); if (p.life <= 0) parts.splice(i, 1); }
      }
    }
    let accNa = 0, accK = 0, pumpT = 0, pumpState = 0; const PS = ['e1', 'e1p', 'e2p', 'e2'], PCARGO = [{ na: 3 }, { na: 3 }, { k: 2 }, { k: 2 }];
    function flux(dt) {
      if (!cur) return; const k = 0.03 * (S.speed / 3 + 0.4) * 0.8;
      accNa += clamp(-cur.INa, 0, 3000) * k * dt; accK += clamp(cur.IK, 0, 3000) * k * dt;
      let guard = 0; while (accNa >= 1 && guard++ < 4) { accNa -= 1; if (!ttx) through('nav', 'na', 'in'); } if (accNa > 3) accNa = 0;
      guard = 0; while (accK >= 1 && guard++ < 4) { accK -= 1; if (!tea) through('kv', 'k', 'out'); } if (accK > 3) accK = 0;
      pumpT += dt; if (pumpT > 1.1) { pumpT = 0; pumpState = (pumpState + 1) % 4; if (pumpState === 2) { for (let i = 0; i < 3; i++) setTimeout(() => L && through('pump', 'na', 'out', 0.7), i * 140); } if (pumpState === 0) { for (let i = 0; i < 2; i++) setTimeout(() => L && through('pump', 'k', 'in', 0.7), i * 140); } }
    }

    /* ---------- phase text ---------- */
    function phase() {
      const V = y[0], dV = (V - prevV) / 0.04, h = y[2], n = y[3];
      if (ttx && V < -50) return I > 0.5 ? ['Stimulus applied, but Na⁺ channels blocked by TTX: no regenerative upstroke', '#ff8a8a'] : ['Resting (TTX bound to Nav pores)', '#7fb2c4'];
      if (V > -45 && dV > 2) return ['Upstroke: Na⁺ influx through opening Nav channels', '#ffb04a'];
      if (V > 10 && Math.abs(dV) <= 2) return ['Peak: approaching E_Na, Nav inactivating', '#ff8a6a'];
      if (V > -45 && dV <= -2) return [h < 0.3 ? 'Repolarisation: Nav inactivated (h↓), Kv open (n↑)' : 'Repolarisation: K⁺ efflux', '#b48cff'];
      if (V < -68 && (n > 0.36 || h < 0.5)) return [h < 0.35 ? 'After-hyperpolarisation: Kv still open; absolutely refractory (h low)' : 'After-hyperpolarisation: relative refractory period', '#b48cff'];
      if (I > 0.5 && V > -62) return ['Depolarising: stimulus current charging the membrane', '#ffd24a'];
      if (h < 0.5 || n > 0.45) return ['Recovering: h-gates reopening, n-gates closing', '#7fb2c4'];
      return ['Resting: Vm ≈ −65 mV, Nav closed, K⁺ leak dominates', '#7fb2c4'];
    }

    /* ---------- controls ---------- */
    const sAmp = ui.slider('Stimulus', 0, 80, 0.5, S.amp, v => S.amp = v, 'µA/cm²');
    const sWid = ui.slider('Pulse width', 0.1, 3, 0.1, S.width, v => S.width = v, 'ms');
    ui.button('Stimulate', () => { fire(S.amp, S.width, 0.5); if (paused) { paused = false; tPause.set(false, true); } flashT = 1; });
    ui.button('Paired pulse', () => { fire(S.amp, S.width, 0.5); fire(S.amp, S.width, 0.5 + S.gap); if (paused) { paused = false; tPause.set(false, true); } });
    ui.button('Reset', () => { reset(false); stepsC && stepsC.go(0); });
    const sGap = ui.slider('Pulse interval', 1.5, 25, 0.5, S.gap, v => S.gap = v, 'ms');
    const tTtx = ui.toggle('TTX (block Nav)', false, v => { ttx = v; }), tTea = ui.toggle('TEA (block Kv)', false, v => { tea = v; }), tLa = ui.toggle('Lidocaine', false, v => { la = v; });
    const tTrain = ui.toggle('Pulse train', false, v => { train = v; trainNext = tms + 0.5; }), tPause = ui.toggle('Pause', false, v => { paused = v; if (!v) hold = null; });
    const sFreq = ui.slider('Train rate', 10, 150, 5, S.freq, v => S.freq = v, 'Hz');
    const sTemp = ui.slider('Temperature', 3, 30, 0.5, S.temp, v => { S.temp = v; }, '°C');
    const sSpeed = ui.slider('Slow motion', 0.5, 20, 0.5, S.speed, v => S.speed = v, 'ms/s');
    const sWin = ui.slider('Time window', 8, 100, 1, S.win, v => { S.win = v; for (const k in plots) plots[k].set('win', v); }, 'ms');
    const rPhase = ui.readout('Phase'), rI = ui.readout('INa / IK'), rB = ui.readout('Nav blocked'), rQ = ui.readout('Q10 factor');

    ctx.text(`<p><b>Hodgkin–Huxley model.</b> The membrane is a capacitor in parallel with three conductances:</p>
<p class="eq">C<sub>m</sub> dV/dt = I − ḡ<sub>Na</sub> m³h (V−E<sub>Na</sub>) − ḡ<sub>K</sub> n⁴ (V−E<sub>K</sub>) − g<sub>L</sub>(V−E<sub>L</sub>)</p>
<p>Each gating variable obeys first-order kinetics, dx/dt = α<sub>x</sub>(1−x) − β<sub>x</sub>x. <b>m</b> is the fast Na⁺ activation gate (S4 voltage sensors moving outward), <b>h</b> is Na⁺ inactivation (the ball-and-chain), <b>n</b> is the slower K⁺ activation gate. Values are for the squid giant axon at 6.3 °C (E<sub>Na</sub> +50, E<sub>K</sub> −77, rest −65 mV); rates scale with Q<sub>10</sub> = 3. Mammalian neurons: rest ≈ −70, E<sub>Na</sub> ≈ +60, E<sub>K</sub> ≈ −90 mV.</p>
<p><b>Why an all-or-none spike?</b> Depolarisation opens Nav channels, the Na⁺ influx depolarises further (positive feedback, the Hodgkin cycle). Threshold is the voltage at which inward Na⁺ current first exceeds outward K⁺ + leak current. The spike peaks below E<sub>Na</sub> because h is already falling and K⁺ channels are opening.</p>
<p>Ion flow shown at the patch is scaled to the instantaneous currents. The pump, which restores the gradients slowly, is not needed for a single spike (&lt;0.01 % of ions move).</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Local anaesthetics</b> (lidocaine, bupivacaine) and class I antiarrhythmics/antiepileptics (phenytoin, carbamazepine, lamotrigine) bind inside the Nav pore with higher affinity for open and inactivated states, so block is <i>use-dependent</i>: fast-firing pain fibres and seizure foci are silenced preferentially (try Lidocaine with a pulse train). <b>TTX</b> (pufferfish) and saxitoxin plug the outer pore and cause paralysis; the TTX-resistant Nav1.5 is spared in the heart. <b>Channelopathies:</b> SCN1A loss-of-function (Dravet syndrome), SCN9A/Nav1.7 loss (congenital insensitivity to pain) or gain (erythromelalgia), SCN4A (periodic paralysis, myotonia), KCNQ2/3 (benign familial neonatal seizures), KCNA1/Kv1.1 (episodic ataxia type 1). In demyelination (MS) too little Na⁺ current reaches the next node and conduction fails.</div>`);

    /* ---------- walk-through ---------- */
    let stepsC = null;
    const setT = (a, b) => { sTemp.set(S.temp, true); };
    function prep(o = {}) { reset(o.keep); if (o.win) sWin.set(o.win); const thr = thresholdAmp(S.temp, S.width); return thr; }
    const A = () => Math.round(thresholdAmp(S.temp, S.width) * 1.7 * 2) / 2;
    const cyc = { upstroke: v => v > 0 && cur && v > prevV, };
    stepsC = ctx.steps([
      { t: 'Resting membrane', d: 'At rest Vm ≈ −65 mV (inside negative). Resting permeability is mostly to K⁺ (leak channels), so Vm sits close to E<sub>K</sub> (−77 mV) but is pulled slightly positive by a small Na⁺ leak. Nav channels are <b>closed</b> (S4 sensors down, activation gate shut) but about 60 % of <b>h-gates are open</b> and ready. The Na⁺/K⁺ pump (3 Na⁺ out, 2 K⁺ in per ATP) maintains the gradients.', enter() { reset(); sWin.set(20); } },
      { t: 'Sub-threshold vs threshold', d: 'A weak current pulse (first) charges the membrane capacitance passively and Vm decays back: a <b>graded</b>, local response, since outward K⁺ and leak current exceed the small Na⁺ current. A stronger pulse (second) reaches <b>threshold (≈ −55 mV)</b> where inward I<sub>Na</sub> first exceeds outward current and the regenerative cycle ignites. All-or-none: bigger stimuli do not make bigger spikes.', enter() { reset(true); sWin.set(24); const thr = thresholdAmp(S.temp, S.width); fire(thr * 0.6, S.width, 1.5); fire(thr * 1.6, S.width, 11); } },
      { t: 'Upstroke: Na⁺ influx', d: 'Depolarisation moves the S4 voltage sensors outward, opening the activation gates (<b>m</b> rises within a fraction of a ms). Na⁺ rushes in down both its concentration and electrical gradient (I<sub>Na</sub> ≈ −1 mA/cm²), depolarising the membrane further and opening more Nav channels: <b>positive feedback</b>. Watch Na⁺ ions streaming through the Nav channels. Frozen at Vm = 0 mV; press Pause to resume.', enter() { reset(true); sWin.set(14); hold = { fn: (v, dv) => v > 0 && dv > 0 }; fire(A(), S.width, 1); } },
      { t: 'Peak: approaching E_Na', d: 'Vm approaches E<sub>Na</sub> (+50 mV) but peaks lower (~+40 mV): by now h is falling (Na⁺ channels inactivating) and n is rising (K⁺ channels opening), so driving forces balance. Because the membrane at the peak is highly permeable to Na⁺ (P<sub>Na</sub> ≫ P<sub>K</sub>), the GHK voltage equation moves Vm toward E<sub>Na</sub>. Note the charge reversal on the membrane.', enter() { reset(true); sWin.set(14); hold = { fn: (v, dv) => v > 20 && dv <= 0.5 }; fire(A(), S.width, 1); } },
      { t: 'Inactivation (h-gate)', d: 'Within ~1 ms of opening, the cytoplasmic <b>inactivation particle</b> (the III–IV linker with its IFM motif, drawn as a ball and chain) plugs the inner mouth of the open pore. The channel is now <b>non-conducting yet "open"</b>: it cannot reopen until the membrane is repolarised and h recovers. Inactivation, not Na⁺ depletion, ends the upstroke.', enter() { reset(true); sWin.set(14); hold = { fn: (v, dv, s) => v > 5 && s[2] < 0.2 }; fire(A(), S.width, 1); } },
      { t: 'Repolarisation: K⁺ efflux', d: 'Delayed-rectifier Kv channels (n⁴ kinetics, slower S4 movement) open as Na⁺ channels inactivate. K⁺ flows <b>out</b> down its electrochemical gradient (I<sub>K</sub> positive), and Vm falls back toward E<sub>K</sub>. Repolarisation is a race between falling g<sub>Na</sub> and rising g<sub>K</sub>. Try <b>TEA</b> to block Kv and see a broadened spike.', enter() { reset(true); sWin.set(14); hold = { fn: (v, dv) => v < -25 && dv < -5 }; fire(A(), S.width, 1); } },
      { t: 'After-hyperpolarisation', d: 'g<sub>K</sub> stays elevated for several ms after the spike (n decays slowly), so Vm undershoots rest toward E<sub>K</sub> (−77 mV): the <b>AHP</b>. Meanwhile the Nav channels are still inactivated and recover only as h climbs back toward 0.6. The AHP helps limit firing rate and is enlarged by Ca²⁺-activated K⁺ currents in many neurons.', enter() { reset(true); sWin.set(20); hold = { fn: (v, dv) => v < -70 && dv > 0.2 }; fire(A(), S.width, 1); } },
      { t: 'Refractory periods', d: '<b>Absolute</b> (≈ 1–2 ms in the squid axon at 6 °C): Nav channels are open or inactivated and h is near zero, so even a huge second stimulus fails (the second pulse shown here is 3× stronger and still fails). <b>Relative</b>: h has partly recovered but K⁺ conductance is high, so only a stronger stimulus works and the spike is smaller. The third pulse arrives after full recovery. Refractoriness sets the maximum firing rate and makes propagation one-way. Adjust <i>Pulse interval</i> and use Paired pulse to explore.', enter() { reset(true); sWin.set(30); const a = A(); fire(a, S.width, 1); fire(a * 3, S.width, 4); fire(a, S.width, 19); } },
      { t: 'TTX: block the upstroke', d: 'Tetrodotoxin plugs the outer mouth of the Nav pore (red toxin on the channels). With g<sub>Na</sub> = 0 the same stimulus only produces a passive depolarisation, so <b>the sodium current, not potassium, carries the upstroke</b>. TTX-sensitive Nav1.1–1.4, 1.6, 1.7 are blocked at nM; Nav1.5 (cardiac) and 1.8/1.9 are resistant.', enter() { reset(true); sWin.set(20); ttx = true; tTtx.set(true, true); fire(A() * 1.5, S.width, 1); } },
      { t: 'TEA: broadened spike', d: 'Tetraethylammonium blocks Kv channels from the outside. Without g<sub>K</sub> there is no fast repolarising current, so only Nav inactivation and the leak bring Vm down: the spike is <b>much longer</b> and the AHP vanishes. Kv blockers (4-aminopyridine, dalfampridine) are used clinically to improve conduction in demyelinated axons in MS.', enter() { reset(true); sWin.set(24); tea = true; tTea.set(true, true); fire(A(), S.width, 1); } },
      { t: 'Use-dependent block', d: 'With lidocaine, binding to open/inactivated Nav channels accumulates during a fast train (slow unbinding between spikes): the fraction of blocked channels (Nav blocked readout, and the ball on the channels) rises, the threshold climbs and later spikes shrink and fail. Slowly firing normal axons recover between spikes and are spared, which is why local anaesthetics silence nociceptors and seizure foci selectively.', enter() { reset(true); sWin.set(100); la = true; tLa.set(true, true); train = true; tTrain.set(true, true); S.amp = A(); sAmp.set(S.amp, true); S.freq = 100; sFreq.set(100, true); trainNext = 2; } }
    ]);

    /* ---------- frame ---------- */
    reset(false); layout();
    function drawScene(t) {
      const { W, ym, sceneH, sc } = L, V = y[0];
      // pipette and charges
      const stim = I > 0.5;
      g.save(); g.strokeStyle = stim ? '#ffd24a' : '#4a6a78'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, 6); g.lineTo(34, L.bot + 34); g.stroke(); g.restore();
      draw.membrane(g, 0, ym, W, TH, { t, gaps: L.chans.map(c => [c.x, c.k === 'pump' ? 28 : 21 * sc]), shade: true, above: ym - 30, below: sceneH - ym - TH - 20 });
      // charge signs
      const polar = V < 0 ? 1 : -1, qa = clamp(Math.abs(V) / 60, 0.12, 1);
      g.save(); g.globalAlpha = qa; g.font = '700 12px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let x = 22; x < W - 10; x += 25) { if (L.chans.some(c => Math.abs(c.x - x) < 30)) continue; g.fillStyle = polar > 0 ? '#ff9a9a' : '#8ab4ff'; g.fillText(polar > 0 ? '+' : '−', x, ym - 9); g.fillStyle = polar > 0 ? '#8ab4ff' : '#ff9a9a'; g.fillText(polar > 0 ? '−' : '+', x, ym + TH + 9); }
      g.restore();
      // channels
      const m = y[1], h = y[2], n = y[3];
      L.chans.forEach((c, i) => {
        if (c.k === 'nav') draw.channel(g, c.x, L.yc, 'nav', 'closed', t, { th: TH, scale: sc, s4: clamp(m * 1.05, 0, 1), gate: smooth((m - 0.1) / 0.5) * (ttx ? 0 : 1) + (ttx ? 0 : 0), plug: clamp(1 - h / 0.95, 0, 1) });
        else if (c.k === 'kv') draw.channel(g, c.x, L.yc, 'kv', 'closed', t, { th: TH, scale: sc, s4: clamp(n * 1.2, 0, 1), gate: smooth((n - 0.25) / 0.5) });
        else draw.channel(g, c.x, L.yc, 'pump', PS[pumpState], t, { th: TH, scale: sc, cargo: PCARGO[pumpState] });
        const nm = c.k === 'nav' ? 'Nav' : c.k === 'kv' ? 'Kv' : 'Na⁺/K⁺ ATPase';
        draw.label(g, nm, c.x, sceneH - 11, { size: 11, bold: true, col: c.k === 'nav' ? '#ff9a7a' : c.k === 'kv' ? '#b8a4ff' : '#f0d060', bg: true });
        if (c.k === 'nav' && ttx) { drawToxin(c.x, 'TTX', sc); }
        if (c.k === 'kv' && tea) { drawToxin(c.x, 'TEA', sc); }
        if (c.k === 'nav' && blocked > 0.04) { g.save(); g.globalAlpha = clamp(blocked * 1.6, 0.2, 1); draw.label(g, 'LA', c.x + 22 * sc, L.ym + TH + 24, { size: 10, bold: true, col: '#ff6bd8', bg: true }); g.restore(); }
      });
      // ions
      parts.forEach(p => { if (p.a < 1) g.globalAlpha = p.a; draw.ion(g, p.x, p.y, p.sp, p.r); g.globalAlpha = 1; });
      // stimulus glow
      if (stim) { const k = 0.6 + 0.4 * Math.sin(t * 18); g.save(); g.globalAlpha = 0.55 * k; const gr = g.createRadialGradient(34, L.bot + 34, 2, 34, L.bot + 34, 30); gr.addColorStop(0, '#ffd24a'); gr.addColorStop(1, 'rgba(255,210,74,0)'); g.fillStyle = gr; g.fillRect(0, L.bot + 4, 70, 60); g.restore(); draw.label(g, 'I = ' + I.toFixed(0) + ' µA/cm²', 44, L.bot + 54, { size: 10, align: 'left', col: '#ffd24a', mono: true, bg: true }); }
      // readouts
      draw.label(g, 'Vm ' + fmt(V, 1) + ' mV', 12, 18, { size: W < 520 ? 18 : 22, align: 'left', col: '#39e1ff', mono: true, bold: true });
      draw.label(g, 't ' + tms.toFixed(1) + ' ms' + (paused ? '  ·  paused' : ''), W - 10, 14, { size: 11, align: 'right', col: paused ? '#ffd24a' : '#7fb2c4', mono: true });
      const ph = phase(); draw.label(g, ph[0], 12, 38, { size: W < 520 ? 10.5 : 12, align: 'left', col: ph[1], bold: true });
      draw.label(g, 'EXTRACELLULAR', 10, ym - 22 > 52 ? ym - 22 : ym - 14, { size: 9, align: 'left', col: '#5ad8ff', mono: true, alpha: 0.7 });
      draw.label(g, 'CYTOPLASM', 10, ym + TH + 22, { size: 9, align: 'left', col: '#ffb04a', mono: true, alpha: 0.7 });
    }
    function drawToxin(x, name, sc) {
      const yy = L.ym - 14, cc = name === 'TTX' ? '#ff4a5a' : '#ffa04a'; g.save(); g.translate(x, yy); g.scale(sc, sc); g.fillStyle = cc; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-9, -6); g.lineTo(9, -6); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '700 8px Inter,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, -1); g.restore();
    }
    return {
      frame(dt, t) {
        if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout();
        if (!paused) { budget += dt * S.speed; if (budget > 3) budget = 3; if (budget > 0) { advance(budget); budget = 0; } }
        flux(dt); updateParts(dt); drawScene(t);
        L.rects.forEach(r => plots[r.k].draw(g, r.x, r.y, r.w, r.h));
        const c = cur; rI.set(fmt(c.INa, 0) + ' / ' + fmt(c.IK, 0) + ' µA/cm²'); rB.set(Math.round(blocked * 100) + ' %' + (la ? '' : '')); rQ.set('×' + HH.rates(-65, S.temp).phi.toFixed(2) + ' (rates vs 6.3 °C)'); rPhase.set(phase()[0].split(':')[0]);
      },
      resize() { layout(); }
    };
  }
});
