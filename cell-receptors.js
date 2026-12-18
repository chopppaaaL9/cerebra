/* Cell lab modules: receptors and transmitters. (1) iono: ionotropic receptors with live Markov kinetics and I-V curves; (2) gpcr: metabotropic receptors and second-messenger cascades; (3) transmitters: transmitter life cycles with drugs. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;

  /* ---------- shared helper: labelled x-y plot (linear or log x) ---------- */
  function xyplot(ctx, x, y, w, h, o) {
    const g = ctx.g, d = ctx.draw, U = ctx.util, small = w < 240, L = small ? 36 : 46, R = 8, T = o.title ? 16 : 6, B = 30;
    const px = x + L, py = y + T, pw = w - L - R, ph = h - T - B; if (pw < 20 || ph < 20) return;
    g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; d.roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.lineWidth = 1; g.stroke();
    if (o.title) d.label(g, o.title, x + 8, y + 9, { size: 10, align: 'left', col: '#9fe8ff', bold: true });
    const lg = !!o.xlog, lx0 = lg ? Math.log10(o.x0) : o.x0, lx1 = lg ? Math.log10(o.x1) : o.x1;
    const X = v => px + ((lg ? Math.log10(Math.max(v, o.x0)) : v) - lx0) / (lx1 - lx0) * pw, Y = v => py + ph - (v - o.y0) / (o.y1 - o.y0) * ph;
    g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    g.lineWidth = 1; g.strokeStyle = 'rgba(57,225,255,.10)'; g.beginPath();
    const yt = U.niceTicks(o.y0, o.y1, Math.max(2, ph / 32)).ticks; yt.forEach(v => { g.moveTo(px, Math.round(Y(v)) + .5); g.lineTo(px + pw, Math.round(Y(v)) + .5); });
    let xt = o.xticks; if (!xt) xt = U.niceTicks(o.x0, o.x1, Math.max(2, pw / 60)).ticks.map(v => [v, U.fmt(v, 0)]);
    xt.forEach(t => { g.moveTo(Math.round(X(t[0])) + .5, py); g.lineTo(Math.round(X(t[0])) + .5, py + ph); }); g.stroke();
    if (o.y0 < 0 && o.y1 > 0) { g.strokeStyle = 'rgba(160,220,240,.35)'; g.beginPath(); g.moveTo(px, Y(0)); g.lineTo(px + pw, Y(0)); g.stroke(); }
    if (!lg && o.x0 < 0 && o.x1 > 0) { g.strokeStyle = 'rgba(160,220,240,.35)'; g.beginPath(); g.moveTo(X(0), py); g.lineTo(X(0), py + ph); g.stroke(); }
    (o.vlines || []).forEach(l => { g.strokeStyle = l.col; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(l.x), py); g.lineTo(X(l.x), py + ph); g.stroke(); g.setLineDash([]); if (l.label) d.label(g, l.label, X(l.x) + 2, py + (l.dy || 9), { size: 9, align: l.align || 'left', col: l.col, mono: true }); });
    (o.curves || []).forEach(c => {
      g.strokeStyle = c.col; g.lineWidth = c.w || 2; g.lineJoin = 'round'; if (c.dash) g.setLineDash(c.dash); g.beginPath();
      if (c.pts) c.pts.forEach((p, i) => { i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])); });
      else { const n = 70; for (let i = 0; i <= n; i++) { const t = i / n, xv = lg ? Math.pow(10, lx0 + t * (lx1 - lx0)) : lx0 + t * (lx1 - lx0), yy = Y(c.f(xv)); i ? g.lineTo(X(xv), yy) : g.moveTo(X(xv), yy); } }
      g.stroke(); g.setLineDash([]);
    });
    (o.dots || []).forEach(p => { const xx = X(p.x), yy = Y(p.y); g.fillStyle = p.col; g.beginPath(); g.arc(xx, yy, p.r || 4, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); });
    g.restore();
    g.strokeStyle = 'rgba(160,220,240,.5)'; g.beginPath(); g.moveTo(px + .5, py); g.lineTo(px + .5, py + ph + .5); g.lineTo(px + pw, py + ph + .5); g.stroke();
    yt.forEach(v => d.label(g, U.fmt(v, Math.abs(v) < 10 && v % 1 ? 1 : 0), px - 4, Y(v), { size: 9, align: 'right', baseline: 'middle', col: '#8fb4c4', mono: true }));
    xt.forEach(t => d.label(g, t[1], X(t[0]), py + ph + 9, { size: 9, align: 'center', col: '#8fb4c4', mono: true }));
    d.label(g, o.xl || '', px + pw / 2, y + h - 8, { size: 9.5, align: 'center', col: '#c8e6f0' });
    g.save(); g.translate(x + 9, py + ph / 2); g.rotate(-Math.PI / 2); d.label(g, o.yl || '', 0, 0, { size: 9.5, align: 'center', col: '#c8e6f0' }); g.restore();
    (o.dots || []).forEach(p => { if (p.label) d.label(g, p.label, Math.min(X(p.x) + 7, px + pw - 2), Y(p.y) - 10, { size: 9, align: X(p.x) + 7 > px + pw - 60 ? 'right' : 'left', col: p.col, mono: true, bg: true }); });
  }
  const pill = (ctx, text, x, y, col) => ctx.draw.label(ctx.g, text, x, y, { size: 10, bold: true, col, bg: true, align: 'center' });
  const hideRow = (c, on) => { const e = c.el, r = e.closest ? (e.closest('.cl-row') || e) : e; r.style.display = on ? '' : 'none'; };
  function setOptions(ctl, opts, val) { const s = ctl.el; s.innerHTML = ''; opts.forEach(o => { const op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); }); s.value = val; }

  /* =====================================================================================
     1. IONOTROPIC RECEPTORS
     ===================================================================================== */
  const KIN = {
    ampa: { kon: 10, koff: 3, beta: 3, alpha: 0.5, dd: 0.35, rd: 0.0015 },
    nmda2a: { kon: 0.5, koff: 0.12, beta: 0.4, alpha: 0.06, dd: 0.003, rd: 0.0003 },
    nmda2b: { kon: 0.5, koff: 0.04, beta: 0.3, alpha: 0.018, dd: 0.001, rd: 0.0003 },
    kainate: { kon: 3, koff: 2, beta: 1.2, alpha: 0.3, dd: 0.6, rd: 0.0015 },
    gabaa: { kon: 4, koff: 0.4, beta: 1.5, alpha: 0.12, dd: 0.01, rd: 0.002 },
    glyr: { kon: 3, koff: 0.8, beta: 1.6, alpha: 0.25, dd: 0.005, rd: 0.002 },
    nachr: { kon: 12, koff: 6, beta: 8, alpha: 1.1, dd: 0.01, rd: 0.001 }
  };
  const IONO = {
    ampa: { name: 'AMPA receptor', sub: 'GluA1–4 tetramer (dimer of dimers)', kind: 'ampa', lig: 'glu', g: 8, N: 150, cat: true, pNa: .6, pK: .4, win: 40, dur: 1, cmax: 1, po0: .6, kin: 'ampa', lname: 'glutamate', drugs: [['none', 'No drug'], ['nbqx', 'NBQX / CNQX (competitive antagonist)'], ['ctz', 'Cyclothiazide (blocks desensitisation)']] },
    nmda: { name: 'NMDA receptor', sub: 'GluN1 + GluN2 (A–D) heterotetramer', kind: 'nmda', lig: 'glu', g: 50, N: 100, cat: true, pNa: .6, pK: .4, win: 600, dur: 1, cmax: 1, po0: .1, kin: 'nmda2a', lname: 'glutamate + glycine/D-serine', drugs: [['none', 'No drug'], ['apv', 'AP5 / APV (competitive antagonist)'], ['mk801', 'MK-801 (trapping pore blocker)'], ['ket', 'Ketamine / PCP (pore blocker)'], ['mem', 'Memantine (fast pore blocker)'], ['ifen', 'Ifenprodil (GluN2B-selective)']] },
    kainate: { name: 'Kainate receptor', sub: 'GluK1–5 tetramer (e.g. GluK2/GluK5)', kind: 'ampa', lig: 'glu', g: 12, N: 120, cat: true, pNa: .6, pK: .4, win: 40, dur: 1, cmax: 1, po0: .2, kin: 'kainate', lname: 'glutamate', drugs: [['none', 'No drug'], ['nbqx', 'NBQX / UBP310 (antagonist)']] },
    gabaa: { name: 'GABA-A receptor', sub: 'pentamer 2α·2β·1γ (Cl⁻ channel)', kind: 'gabaa', lig: 'gaba', g: 25, N: 100, cat: false, win: 150, dur: 1, cmax: 1, po0: .68, kin: 'gabaa', lname: 'GABA', enz: 'GABA-T', drugs: [['none', 'No drug'], ['bic', 'Bicuculline (competitive antagonist)'], ['ptx', 'Picrotoxin (pore blocker)'], ['bzd', 'Diazepam (benzodiazepine)'], ['barb', 'Phenobarbital (barbiturate)'], ['neu', 'Allopregnanolone (neurosteroid)']] },
    glyr: { name: 'Glycine receptor', sub: 'pentamer 3α·2β (Cl⁻ channel)', kind: 'glyr', lig: 'gly', g: 40, N: 100, cat: false, win: 60, dur: 1, cmax: 1, po0: .47, kin: 'glyr', lname: 'glycine', drugs: [['none', 'No drug'], ['stry', 'Strychnine (competitive antagonist)']] },
    nachr: { name: 'Muscle nicotinic AChR', sub: 'pentamer (α1)₂β1δε, 2 ACh sites', kind: 'nachr', lig: 'ach', g: 40, N: 100, cat: true, pNa: .6, pK: .4, win: 15, dur: 0.2, cmax: 1, po0: .35, kin: 'nachr', lname: 'acetylcholine', drugs: [['none', 'No drug'], ['tubo', 'd-Tubocurarine (competitive)'], ['bgt', 'α-Bungarotoxin (near-irreversible)']] }
  };
  const IDRUG = {
    nbqx: { ant: 12 }, ctz: { mods: { dd: 0.05, alpha: 0.6 } }, apv: { ant: 25 }, mk801: { blk: [0.05, 0.0003] }, ket: { blk: [0.02, 0.004] }, mem: { blk: [0.02, 0.03] }, ifen: { b2: 0.2 },
    bic: { ant: 15 }, ptx: { blk: [0.08, 0.01] }, bzd: { mods: { kon: 3, beta: 1.3 } }, barb: { mods: { alpha: 0.3, kon: 1.5 } }, neu: { mods: { alpha: 0.3, beta: 1.4, kon: 1.5 } },
    stry: { ant: 40 }, tubo: { ant: 30 }, bgt: { ant: 2000 }
  };

  const NOTES = {
    ampa: `<p><b>AMPA receptors</b> (GluA1–4) mediate fast excitatory transmission. Four subunits (a dimer of dimers) each bind one glutamate in a clamshell ligand-binding domain (LBD); closure of the clamshells pulls the M3 gate open within ~0.1 ms. Single-channel conductance 8–30 pS (higher in GluA2-lacking receptors); Na⁺ and K⁺ pass, E<sub>rev</sub> ≈ 0 mV. Auxiliary TARPs (stargazin) and cornichons slow desensitisation and traffic AMPARs to the synapse.</p>
<p class="eq">I = N · P<sub>o</sub>(t) · γ · (V − E<sub>rev</sub>) · B(V)</p>
<p><b>Kinetics.</b> Simulated here with a 6-state scheme: C₀ ⇄ C₁ ⇄ C₂ → O (two glutamates are needed), C₂ ⇄ D (desensitised) and O ⇄ B (open-channel block). A 1 ms, 1 mM pulse gives a 10–90 % rise ≈ 0.7 ms and a decay of ≈ 3 ms, which sets the width of the fast EPSC. With a prolonged pulse the current desensitises (τ ≈ 5–10 ms) to a few % of peak.</p>
<p><b>GluA2 Q/R editing.</b> ADAR2 edits a glutamine codon to arginine at the pore-lining Q/R site of GluA2 (>99 % of adult GluA2). The positive arginine repels Ca²⁺, so GluA2-containing AMPARs are Ca²⁺-impermeable with a linear I–V. GluA2-lacking receptors are Ca²⁺-permeable (P<sub>Ca</sub>/P<sub>Na</sub> ≈ 1–3) and show <b>inward rectification</b> because intracellular polyamines (spermine) block the pore at positive potentials.</p>
<div class="clin"><b>Clinical and pharmacology.</b> NBQX/CNQX block competitively (research); perampanel (AMPAR negative modulator) treats focal epilepsy; the ampakines and cyclothiazide slow desensitisation. Reduced GluA2 editing (ADAR2 loss) in ALS motor neurons raises Ca²⁺ entry and may contribute to excitotoxicity. Anti-GluA3 antibodies occur in Rasmussen encephalitis; anti-AMPAR encephalitis causes limbic symptoms.</div>`,
    nmda: `<p><b>NMDA receptors</b> are obligate heterotetramers of two GluN1 (glycine/D-serine site) and two GluN2A–D (glutamate site) subunits. Opening requires <b>glutamate plus co-agonist</b> and <b>depolarisation</b>: at rest extracellular Mg²⁺ sits in the pore. Block follows Jahr and Stevens (1990):</p>
<p class="eq">B(V) = 1 / (1 + [Mg²⁺]<sub>o</sub>/3.57 mM · e<sup>−0.062 V</sup>)</p>
<p>At −70 mV and 1 mM Mg²⁺ about 96 % of open channels are blocked; at −20 mV about 50 %; at +40 mV block is relieved. The receptor is therefore a <b>coincidence detector</b> (presynaptic glutamate AND postsynaptic depolarisation). γ ≈ 50 pS, P<sub>Ca</sub>/P<sub>Na</sub> ≈ 10, so about 10–12 % of the current is carried by Ca²⁺, the trigger for LTP/LTD (see the plasticity modules).</p>
<p><b>Kinetics.</b> Slow glutamate unbinding and gating give a rise of ~5 ms and decay τ ≈ 50 ms for GluN2A (fast, mature synapses) versus ≈ 250 ms for GluN2B (neonatal, extrasynaptic). The developmental GluN2B→2A switch narrows the window for coincident detection.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Pore blockers (use-dependent, they need the channel to open): MK-801 (trapping, research), <b>ketamine</b>/PCP (dissociative anaesthetic; rapid antidepressant at sub-anaesthetic dose), <b>memantine</b> (low affinity, fast off-rate, approved in Alzheimer disease, spares physiological synaptic signalling). Excessive Ca²⁺ entry (stroke, glutamate excitotoxicity) kills neurons. Anti-GluN1 encephalitis produces psychosis, seizures and dyskinesia; GRIN2A/2B variants cause epilepsy-aphasia and intellectual disability.</div>`,
    kainate: `<p><b>Kainate receptors</b> (GluK1–3 form homomers or pair with GluK4/5) are tetramers like AMPARs but with different roles. Postsynaptically they contribute a slower EPSC component (e.g. mossy fibre–CA3); more often they act <b>presynaptically</b>, modulating glutamate and GABA release, and signal metabotropically through G proteins. Desensitisation is rapid and profound (τ ≈ 2–10 ms) and requires Na⁺ and Cl⁻ binding at the dimer interface. Unedited GluK1/2 Q/R sites are Ca²⁺-permeable.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Kainic acid (from seaweed) is a potent excitotoxin used to model temporal lobe epilepsy; domoic acid (shellfish) causes amnesic shellfish poisoning. GluK1 antagonists (topiramate has some activity) are explored for migraine and pain; GRIK2 variants cause intellectual disability.</div>`,
    gabaa: `<p><b>GABA-A receptors</b> are Cl⁻ channels of the Cys-loop family: a pentamer, typically <b>2α·2β·1γ</b> (synaptic; γ2 anchors them via gephyrin) or α·β·δ (extrasynaptic, <b>tonic</b> inhibition with high GABA affinity). GABA binds at the two β⁺/α⁻ interfaces; benzodiazepines bind at the α⁺/γ⁻ interface. Each channel passes ~25 pS (a little HCO₃⁻ makes E<sub>GABA</sub> slightly less negative than E<sub>Cl</sub>).</p>
<p class="eq">E<sub>Cl</sub> = (RT/zF) ln([Cl⁻]<sub>o</sub>/[Cl⁻]<sub>i</sub>) = −61.5 log<sub>10</sub>([Cl⁻]<sub>o</sub>/[Cl⁻]<sub>i</sub>) mV (z = −1, 37 °C)</p>
<p>In mature neurons KCC2 extrudes Cl⁻ ([Cl⁻]<sub>i</sub> ≈ 5–10 mM, E<sub>Cl</sub> ≈ −70 to −85 mV) so opening hyperpolarises, and even when E<sub>Cl</sub> is near rest it <b>shunts</b> excitatory input. In immature neurons NKCC1 dominates ([Cl⁻]<sub>i</sub> ≈ 25 mM, E<sub>Cl</sub> ≈ −40 mV): GABA depolarises and can excite, helping drive early network activity. Try the two presets. IPSC decay is ≈ 25 ms.</p>
<p><b>Drug sites.</b> Benzodiazepines raise the <i>frequency</i> of opening (higher apparent GABA affinity); barbiturates and neurosteroids prolong the <i>duration</i> of openings (and at high dose open the channel directly); picrotoxin plugs the pore; bicuculline is competitive.</p>
<div class="clin"><b>Clinical and pharmacology.</b> Benzodiazepines (anxiolytic, anticonvulsant, sedative), Z-drugs (α1-selective), barbiturates (anaesthesia, status epilepticus), alcohol and general anaesthetics (propofol, etomidate) all potentiate GABA-A. Flumazenil reverses benzodiazepines. Brexanolone/zuranolone (neurosteroids) treat postpartum depression. GABRG2 and GABRA1 variants cause epilepsy (genetic epilepsy with febrile seizures plus, Dravet-like). KCC2 loss after injury makes GABA less inhibitory.</div>`,
    glyr: `<p><b>Glycine receptors</b> are pentameric Cl⁻ channels (adult: 3α1·2β), the main fast <b>inhibitory</b> receptor of spinal cord and brainstem (Renshaw cells, startle circuits). The β subunit binds gephyrin, which clusters receptors opposite glycinergic terminals. Conductance ≈ 40 pS (with sub-states), IPSC decay ≈ 10 ms. Like GABA-A, polarity depends on E<sub>Cl</sub> set by KCC2/NKCC1; α2 homomers dominate in the embryo.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Strychnine</b> (competitive antagonist) removes spinal inhibition: exaggerated reflexes, painful convulsions and respiratory failure. Hyperekplexia (startle disease) is caused by GLRA1/GLRB or SLC6A5 (GlyT2) loss-of-function mutations. Tetanus toxin cleaves VAMP2 in inhibitory (glycinergic/GABAergic) interneurons, causing spastic paralysis. Glycine is also the obligatory NMDAR co-agonist.</div>`,
    nachr: `<p>The <b>muscle nicotinic receptor</b> (α1)₂β1δε (fetal: γ replaces ε) is the prototype Cys-loop pentamer (~250 kDa). ACh binds two sites at the α⁺/ε⁻ and α⁺/δ⁻ interfaces; the M2 helices of the five subunits line the pore. Non-selective cation channel: γ ≈ 40 pS, mean open time ≈ 1 ms, E<sub>rev</sub> ≈ 0 mV. ACh is released in 0.1–1 ms bursts at about 1 mM and cleared by acetylcholinesterase, so the endplate current decays in ≈ 1.5 ms (simulated here). Neuronal nAChRs (α4β2, α7: the latter Ca²⁺-permeable) mediate ganglionic transmission and cholinergic modulation, and are the target of nicotine.</p>
<div class="clin"><b>Clinical and pharmacology.</b> <b>Myasthenia gravis</b>: autoantibodies against the muscle nAChR (and MuSK) reduce endplate potentials below threshold; treat with AChE inhibitors, immunotherapy. d-Tubocurarine/rocuronium (competitive) and succinylcholine (depolarising block) are neuromuscular blockers; α-bungarotoxin (krait) and conotoxins block irreversibly. Slow-channel and fast-channel congenital myasthenic syndromes: CHRNA1, CHRNE variants. Varenicline (α4β2 partial agonist) aids smoking cessation.</div>`
  };

  CELL.register({
    id: 'iono', group: 'Receptors and transmitters', title: 'Ionotropic receptors', level: 'core',
    summary: 'Live Markov-kinetic simulations of AMPA, NMDA (Jahr–Stevens Mg²⁺ block), kainate, GABA-A, glycine and nicotinic receptors: EPSC/IPSC time courses, I–V curves, reversal potentials, E_Cl in development, and drug effects.',
    refs: ['Kandel 6e ch.13–14', 'Purves 6e ch.5–6', 'Hille, Ion Channels of Excitable Membranes', 'Jahr & Stevens 1990'],
    build(ctx) {
      const { g, ui, sim, draw, util } = ctx, clamp = util.clamp, fmt = util.fmt, rnd = util.rand;
      const S = { rec: 'ampa', V: -70, mg: 1, cli: 8, gly: 5, edited: true, n2: '2a', drug: 'none', speed: 8, auto: true, pair: false, train: false };
      let Cvis = 0, bvis = 0, ovis = 0, st = [1, 0, 0, 0, 0, 0], tms = 0, Cc = 0, pulses = [], plotAcc = 0, flash = 0, Vnow = -70, curI = 0, curPo = 0, pk = { I: 0, t: 0, po: 0, tau: null, t0: 0, dec: null }, lastFire = -1e9, pairEnd = -1, curBound = 0;
      const cp = [], PN = 28; for (let i = 0; i < PN; i++) cp.push({ x: Math.random(), y: Math.random(), vx: rnd(-1, 1), vy: rnd(-1, 1) });
      const parts = []; let acc = { na: 0, k: 0, ca: 0, cl: 0 };

      const cfg = () => IONO[S.rec];
      const eCl = () => sim.nernst(-1, 120, S.cli, 37);
      const erev = () => cfg().cat ? 0 : eCl();
      const bf = V => { if (S.rec === 'nmda') return 1 / (1 + S.mg / 3.57 * Math.exp(-0.062 * V)); if (S.rec === 'ampa' && !S.edited) return 1 / (1 + Math.exp((V - 5) / 22)); return 1; };
      const gam = () => S.rec === 'ampa' && !S.edited ? 16 : cfg().g;
      const nEff = () => cfg().N * (S.rec === 'nmda' ? S.gly / (S.gly + 0.3) * (S.n2 === '2b' && IDRUG[S.drug] && IDRUG[S.drug].b2 ? IDRUG[S.drug].b2 : 1) : 1);
      const kin = () => { const k = Object.assign({}, KIN[S.rec === 'nmda' ? 'nmda' + S.n2 : cfg().kin]), d = IDRUG[S.drug] || {}; if (d.mods) for (const q in d.mods) k[q] *= d.mods[q]; k.ant = d.ant || 1; k.blk = d.blk || null; return k; };
      const caFrac = () => S.rec === 'nmda' ? 0.11 : S.rec === 'ampa' && !S.edited ? 0.04 : S.rec === 'nachr' ? 0.025 : 0;

      const plotI = ctx.plot({ title: 'Synaptic current (voltage clamp)', series: [{ key: 'I', label: 'I', col: '#39e1ff', w: 2.2 }], win: 40, xUnit: 'ms', yUnit: 'pA' });
      function resetSim(keepPlot) { st = [1, 0, 0, 0, 0, 0]; tms = 0; Cc = 0; pulses = []; pk = { I: 0, t: 0, po: 0, tau: null, t0: 0, dec: null }; pairEnd = -1; lastFire = -1e9; parts.length = 0; if (!keepPlot) plotI.clear(); }
      function fire(n, gap) { const c = cfg(), k = n || 1, per = gap || 10; for (let i = 0; i < k; i++) pulses.push({ t0: tms + 1 + i * per, dur: S.dur != null ? S.dur : c.dur }); lastFire = tms + 1; flash = 1; pk = { I: 0, t: 0, po: 0, tau: null, t0: tms + 1, dec: null }; pairEnd = tms + 1 + (k - 1) * per + Math.min(120, c.win * 0.4); }
      function stepKin(h) {
        let Ct = 0; for (let i = 0; i < pulses.length; i++) { const p = pulses[i]; if (tms >= p.t0 && tms < p.t0 + p.dur) Ct = cfg().cmax; }
        Cc += (Ct - Cc) * (1 - Math.exp(-h / 0.06));
        const P = kin(), C = Cc, kon = P.kon / P.ant, [c0, c1, c2, o, d, b] = st, kb = P.blk ? P.blk[0] : 0, ku = P.blk ? P.blk[1] : 0;
        const f0 = -2 * kon * C * c0 + P.koff * c1, f1 = 2 * kon * C * c0 - (P.koff + kon * C) * c1 + 2 * P.koff * c2, f2 = kon * C * c1 - (2 * P.koff + P.beta + P.dd) * c2 + P.alpha * o + P.rd * d, f3 = P.beta * c2 - (P.alpha + kb) * o + ku * b, f4 = P.dd * c2 - P.rd * d, f5 = kb * o - ku * b;
        st[0] += f0 * h; st[1] += f1 * h; st[2] += f2 * h; st[3] += f3 * h; st[4] += f4 * h; st[5] += f5 * h; tms += h;
      }
      function curV() { return S.pair && tms < pairEnd && tms > lastFire - 3 ? -10 : S.V; }
      function advance(ms) {
        const hs = 0.02; let left = ms, n = 0;
        while (left > 1e-9 && n++ < 260) {
          const h = Math.min(hs, left); left -= h; stepKin(h); plotAcc += h;
          if (S.auto && !pulses.length && tms - lastFire > cfg().win * 0.9 && lastFire > -1e8) fire(S.train ? 5 : 1, cfg().win / 14);
          if (plotAcc >= cfg().win / 420) {
            plotAcc = 0; Vnow = curV(); const Po = st[3] * bf(Vnow), I = Po * nEff() * gam() * (Vnow - erev()) / 1000; curI = I; curPo = Po;
            plotI.push(tms, { I }); if (tms > pk.t0 - 0.5) { if (Math.abs(I) > Math.abs(pk.I)) { pk.I = I; pk.t = tms; pk.po = Po; pk.dec = null; } else if (pk.dec == null && pk.I !== 0 && Math.abs(I) < Math.abs(pk.I) / Math.E && tms > pk.t) { pk.dec = tms - pk.t; } }
          }
        }
        if (pulses.length > 0 && pulses.every(p => p.t0 + p.dur < tms - 1)) pulses.length = 0;
      }

      /* ---- controls ---- */
      const selRec = ui.select('Receptor', Object.keys(IONO).map(k => [k, IONO[k].name]), S.rec, v => setRec(v));
      const sV = ui.slider('Holding potential', -100, 60, 1, S.V, v => { S.V = v; }, 'mV');
      ui.button('Release transmitter', () => { fire(1); }); ui.button('Train ×5', () => { fire(5, cfg().win / 14); });
      const tPair = ui.toggle('Coincident spike (−10 mV)', false, v => { S.pair = v; });
      const tAuto = ui.toggle('Auto-repeat', true, v => { S.auto = v; });
      const sDur = ui.slider('Pulse duration', 0.1, 200, 0.1, 1, v => { S.dur = v; }, 'ms');
      const selDrug = ui.select('Drug', IONO.ampa.drugs, 'none', v => { S.drug = v; pk.I = 0; });
      const sMg = ui.slider('[Mg²⁺] outside', 0, 2, 0.05, S.mg, v => { S.mg = v; }, 'mM');
      const sGly = ui.slider('Glycine / D-serine', 0, 10, 0.1, S.gly, v => { S.gly = v; }, 'µM');
      const selN2 = ui.select('GluN2 subunit', [['2a', 'GluN2A (fast, mature)'], ['2b', 'GluN2B (slow, neonatal)']], '2a', v => { S.n2 = v; setWin(); });
      const tEd = ui.toggle('GluA2 Q/R edited', true, v => { S.edited = v; });
      const sCl = ui.slider('[Cl⁻] inside', 3, 40, 0.5, S.cli, v => { S.cli = v; }, 'mM');
      const bMat = ui.button('Mature neuron (KCC2)', () => sCl.set(8)), bImm = ui.button('Immature neuron (NKCC1)', () => sCl.set(25));
      const sSp = ui.slider('Slow motion', 0.2, 300, 0.2, S.speed, v => { S.speed = v; }, 'ms/s');
      const rPo = ui.readout('Peak P(open)'), rI = ui.readout('Peak current'), rE = ui.readout('E_rev'), rT = ui.readout('Decay τ (1/e)'), rCa = ui.readout('Ca²⁺ fraction of current'), rB = ui.readout('Mg²⁺ unblocked');

      function setWin() { const c = cfg(); let w = c.win; if (S.rec === 'nmda' && S.n2 === '2b') w = 1500; plotI.set('win', w); const sp = Math.round(w / 5.5 * 10) / 10; S.speed = sp; sSp.set(sp, true); }
      function setRec(id, keep) {
        S.rec = id; const c = cfg(); selRec.set(id, true); S.drug = 'none'; setOptions(selDrug, c.drugs, 'none'); S.dur = c.dur; sDur.set(c.dur, true);
        hideRow(sMg, id === 'nmda'); hideRow(sGly, id === 'nmda'); hideRow(selN2, id === 'nmda'); hideRow(tEd, id === 'ampa'); hideRow(sCl, !c.cat); hideRow(bMat, !c.cat); hideRow(bImm, !c.cat);
        hideRow(tPair, id === 'nmda'); if (id !== 'nmda') { S.pair = false; tPair.set(false, true); }
        resetSim(); setWin(); ctx.text(NOTES[id]); fire(1);
      }

      /* ---- scene ---- */
      let L = null;
      function layout() {
        const W = ctx.W(), H = ctx.H(), mob = W < 520, tall = H >= 560, sceneH = Math.round(clamp(H * (tall ? 0.46 : 0.5), 190, 400)), yPre = Math.max(24, sceneH * 0.14), yMem = Math.round(sceneH * 0.54) - 17;
        const px = 8, pw = W - 16, ph0 = sceneH + 6, avail = H - ph0 - 6; let rects;
        if (tall) { const h1 = Math.round(avail * 0.4), h2 = avail - h1 - 6; rects = { I: [px, ph0, pw, h1], iv: [px, ph0 + h1 + 6, Math.round(pw * 0.56), h2], occ: [px + Math.round(pw * 0.56) + 6, ph0 + h1 + 6, pw - Math.round(pw * 0.56) - 6, h2] }; }
        else { const w1 = Math.round(pw * 0.56); rects = { I: [px, ph0, w1, avail], iv: [px + w1 + 6, ph0, pw - w1 - 6, avail], occ: null }; }
        L = { W, H, mob, tall, sceneH, yPre, yMem, yc: yMem + 17, rects, key: W + 'x' + H, xs: mob ? [W * 0.5, W * 0.2, W * 0.8] : [W * 0.5, W * 0.22, W * 0.78], sc: mob ? [1.2, 0.85, 0.85] : [1.5, 1.05, 1.05] };
      }
      function spawn(sp, dir, x, speed) { if (parts.length > 150) return; parts.push({ sp, dir, u: 0, dur: speed || 0.7, cx: x, ox: rnd(-10, 10), ex: rnd(-14, 14), y0: dir === 'in' ? L.yMem - 36 : L.yMem + 70, y1: dir === 'in' ? L.yMem + 70 : L.yMem - 36 }); }
      function flux(dt) {
        const c = cfg(), pv = ovis * c.po0, gj = pv * nEff() * gam() / 1000, V = Vnow, k = 0.9; if (pv < 0.002) return;
        const xi = () => L.xs[(Math.random() * 3) | 0];
        if (c.cat) {
          const fNa = gj * c.pNa * Math.max(0, 60 - V) * k, fK = gj * c.pK * Math.max(0, V + 90) * k, cf = caFrac() * (fNa + fK);
          acc.na += fNa * dt * 0.8; acc.k += fK * dt * 0.8; acc.ca += cf * dt * 6;
          while (acc.na >= 1) { acc.na--; spawn('na', 'in', xi()); } while (acc.k >= 1) { acc.k--; spawn('k', 'out', xi()); } while (acc.ca >= 1) { acc.ca--; spawn('ca', 'in', xi()); }
          if (acc.na > 3) acc.na = 0; if (acc.k > 3) acc.k = 0; if (acc.ca > 3) acc.ca = 0;
        } else { const d = V - eCl(); acc.cl += gj * Math.abs(d) * k * dt * 0.8; while (acc.cl >= 1) { acc.cl--; spawn('cl', d > 0 ? 'in' : 'out', xi()); } if (acc.cl > 3) acc.cl = 0; }
      }
      function updateParts(dt) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.u += dt / p.dur; if (p.u >= 1) parts.splice(i, 1); } }
      function drawScene(t) {
        const W = L.W, c = cfg(), ym = L.yMem, TH = 34;
        // presynaptic terminal
        g.save(); g.fillStyle = 'rgba(120,80,180,.16)'; draw.roundRect(g, -10, -10, W + 20, L.yPre + 10, 14); g.fill(); g.strokeStyle = 'rgba(180,140,255,.35)'; g.lineWidth = 1.2; g.stroke(); g.restore();
        draw.label(g, 'PRESYNAPTIC TERMINAL', 10, 12, { size: 9, align: 'left', col: '#b9a2ff', mono: true, alpha: 0.85 });
        const ls = c.lig === 'ach' ? '#8affb0' : c.lig === 'gaba' ? '#ff6bd8' : c.lig === 'gly' ? '#c0a8ff' : '#ffe066';
        for (let i = 0; i < 5; i++) { const vx = W * (0.34 + i * 0.08); draw.vesicle(g, vx, L.yPre - 10, 6.5, ls, { dots: 3, t }); }
        if (flash > 0) { g.save(); g.globalAlpha = flash * 0.5; const gr = g.createRadialGradient(W / 2, L.yPre, 2, W / 2, L.yPre, 60); gr.addColorStop(0, ls); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(W / 2 - 60, L.yPre - 30, 120, 90); g.restore(); }
        // cleft particles
        const nvis = Math.round(PN * clamp(Cvis / c.cmax, 0, 1)), top = L.yPre + 10, bot = ym - 30; g.save();
        for (let i = 0; i < nvis; i++) { const p = cp[i]; draw.ion(g, 14 + p.x * (W - 28), top + p.y * (bot - top), c.lig, 5.2); }
        g.restore();
        draw.label(g, 'SYNAPTIC CLEFT', W - 10, L.yPre + 14, { size: 9, align: 'right', col: '#5ad8ff', mono: true, alpha: 0.75 });
        const gaps = L.xs.map((x, i) => [x, 25 * L.sc[i]]);
        draw.membrane(g, 0, ym, W, TH, { t, gaps, shade: true, above: ym - L.yPre - 10, below: L.sceneH - ym - TH - 4 });
        // receptors
        const Po = ovis * c.po0, isN = S.rec === 'nmda', bfv = bf(Vnow), bound = bvis, openV = ovis, blockedF = isN ? clamp((1 - bfv) * S.mg / 1.0, 0, 1) * clamp(bound * 1.4, 0, 1) : 0;
        for (let i = 0; i < 3; i++) {
          const o = { th: TH, scale: L.sc[i], bound: bound > 0.25, open: openV };
          if (isN) { o.mg = blockedF; o.gly = S.gly > 0.3; }
          draw.channel(g, L.xs[i], L.yc, c.kind, 'closed', t, o);
        }
        const nm = S.rec === 'ampa' ? (S.edited ? 'AMPAR (GluA2-containing)' : 'AMPAR (GluA2-lacking, Ca²⁺-perm.)') : c.name;
        draw.label(g, nm, L.xs[0], ym + TH + 36 * L.sc[0] / 1.5 + 26, { size: L.mob ? 10 : 12, bold: true, col: '#ffdca8', bg: true });
        const drug = S.drug !== 'none' ? c.drugs.find(d => d[0] === S.drug)[1].split(' (')[0] : ''; if (drug) pill(ctx, drug, L.xs[0], ym - 62 * L.sc[0] / 1.5 - 8, '#ff7a8a');
        if (bound > 0.25 && Po < 0.02 && !isN && S.rec === 'ampa' && st[4] > 0.3) draw.label(g, 'DESENSITISED', L.xs[0], ym + TH + 36 * L.sc[0] / 1.5 + 44, { size: 10, bold: true, col: '#ff9a7a', bg: true });
        if (isN && Cc > 0.2) draw.label(g, blockedF > 0.5 ? 'Mg²⁺ blocks the pore' : 'Mg²⁺ expelled: Ca²⁺ and Na⁺ flow', L.xs[0], ym - 70 * L.sc[0] / 1.5 - 22, { size: 10, bold: true, col: blockedF > 0.5 ? '#e0e0e0' : '#7cffc9', bg: true });
        // E_Cl cotransporters
        if (!c.cat) {
          const cx = L.mob ? W * 0.5 : W * 0.5, yy = L.sceneH - 18, mature = S.cli < 14;
          draw.label(g, (L.mob ? (mature ? 'KCC2' : 'NKCC1') : (mature ? 'KCC2: Cl⁻ extruded' : 'NKCC1: Cl⁻ loaded')) + '  [Cl⁻]i ' + fmt(S.cli, 1) + ' mM', cx, yy - (L.mob ? 16 : 0), { size: 10, col: mature ? '#7cffc9' : '#ffb04a', bg: true, bold: true });
        }
        // flowing ions
        for (const p of parts) { const u = p.u, e = u * u * (3 - 2 * u), cx = p.cx, x = u < 0.35 ? cx + p.ox * (1 - u / 0.35) : u < 0.7 ? cx : cx + p.ex * ((u - 0.7) / 0.3); draw.ion(g, x, p.y0 + (p.y1 - p.y0) * e, p.sp, 6); }
        // header readouts
        draw.label(g, 'V ' + fmt(Vnow, 0) + ' mV', 10, L.sceneH - 8, { size: L.mob ? 12 : 14, align: 'left', col: Vnow === S.V ? '#39e1ff' : '#ffd24a', mono: true, bold: true });
        if (!L.mob) { draw.label(g, 'EXTRACELLULAR', W - 10, ym - 8, { size: 9, align: 'right', col: '#5ad8ff', mono: true, alpha: 0.7 }); draw.label(g, 'CYTOPLASM', W - 10, ym + TH + 12, { size: 9, align: 'right', col: '#ffb04a', mono: true, alpha: 0.7 }); }
        draw.label(g, 'I = ' + fmt(curI, 1) + ' pA', W - 10, L.sceneH - 8, { size: L.mob ? 12 : 14, align: 'right', col: '#39e1ff', mono: true, bold: true });
        // legend
        const lg = c.cat ? [['na', 'Na⁺'], ['k', 'K⁺']].concat(caFrac() > 0 ? [['ca', 'Ca²⁺']] : []).concat(isN ? [['mg', 'Mg²⁺']] : []) : [['cl', 'Cl⁻']]; lg.push([c.lig, c.lname.split(' ')[0]]);
        lg.forEach((e, i) => { const x = 14 + i * (L.mob ? 54 : 70), y = L.sceneH - 26 - (L.mob ? 14 : 0); if (!L.mob || true) { draw.ion(g, x, y - 8, e[0], 5); draw.label(g, e[1], x + 8, y - 8, { size: 9.5, align: 'left', col: '#c8e6f0' }); } });
      }
      function drawOcc(r) {
        const [x, y, w, h] = r, labs = [['Closed', st[0], '#4a6a78'], ['1 ligand', st[1], '#6a8fa8'], ['2 ligands (shut)', st[2], '#9ab8ff'], ['Open', st[3], '#5aff9a'], ['Desensitised', st[4], '#ff9a7a'], ['Pore blocked', st[5], '#ff6b6b']];
        g.save(); g.fillStyle = 'rgba(2,10,16,.88)'; draw.roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = 'rgba(57,225,255,.28)'; g.stroke(); g.restore();
        draw.label(g, 'Receptor state occupancy', x + 8, y + 9, { size: 10, align: 'left', col: '#9fe8ff', bold: true });
        const bw = w - 120 > 40 ? w - 126 : w - 16, rowH = Math.min(22, (h - 28) / 6), bx = x + (w - 120 > 40 ? 112 : 8);
        labs.forEach((l, i) => { const yy = y + 24 + i * rowH; if (w - 120 > 40) draw.label(g, l[0], x + 8, yy + rowH / 2 - 1, { size: 9.5, align: 'left', col: '#c8e6f0' }); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(bx, yy + 2, bw, rowH - 6); g.fillStyle = l[2]; g.fillRect(bx, yy + 2, bw * clamp(l[1], 0, 1), rowH - 6); draw.label(g, (l[1] * 100).toFixed(l[1] < 0.1 ? 1 : 0) + '%', bx + bw - 3, yy + rowH / 2 - 1, { size: 9, align: 'right', col: '#fff', mono: true }); });
      }
      function drawIV(r) {
        const c = cfg(), Er = erev(), Pk = pk.po > 0 ? pk.po : c.po0, nn = nEff(), gg = gam(), f = V => Pk * nn * gg * (V - Er) / 1000 * bf(V), curves = [{ f, col: '#39e1ff', w: 2.2 }];
        if (S.rec === 'nmda') curves.push({ f: V => Pk * nn * gg * (V - Er) / 1000, col: '#7a8a96', dash: [4, 4], w: 1.4 });
        if (S.rec === 'ampa' && !S.edited) curves.push({ f: V => Pk * nn * gg * (V - Er) / 1000, col: '#7a8a96', dash: [4, 4], w: 1.4 });
        let ymin = Infinity, ymax = -Infinity; for (let V = -100; V <= 60; V += 8) { const v = f(V); if (v < ymin) ymin = v; if (v > ymax) ymax = v; if (S.rec === 'nmda') { const v2 = curves[1].f(V); if (v2 < ymin) ymin = v2; if (v2 > ymax) ymax = v2; } }
        const sp = Math.max(Math.abs(ymin), Math.abs(ymax), 8) * 1.15, y0 = -sp * (ymin < -1 ? 1 : 0.35), y1 = sp * (ymax > 1 ? 1 : 0.35);
        xyplot(ctx, r[0], r[1], r[2], r[3], { title: 'Peak I–V curve' + (S.rec === 'nmda' ? ' (solid: Mg²⁺ block; dashed: Mg²⁺-free)' : S.rec === 'ampa' && !S.edited ? ' (inward rectification; dashed: linear)' : ''), x0: -100, x1: 60, y0, y1, xl: 'Membrane potential (mV)', yl: 'Peak current (pA)', curves, vlines: [{ x: Er, col: '#ffd24a', label: 'E_rev ' + fmt(Er, 0), dy: r[3] - 50, align: Er > 0 ? 'right' : 'left' }], dots: [{ x: S.V, y: f(S.V), col: '#39e1ff', r: 4.5 }] });
      }

      /* ---- steps ---- */
      const go = (rec, o = {}) => { if (S.rec !== rec) setRec(rec); else { resetSim(); fire(1); } if (o.V != null) { S.V = o.V; sV.set(o.V, true); } if (o.edited != null) { S.edited = o.edited; tEd.set(o.edited, true); } if (o.dur != null) { S.dur = o.dur; sDur.set(o.dur, true); } if (o.cli != null) sCl.set(o.cli); if (o.n2) { S.n2 = o.n2; selN2.set(o.n2, true); setWin(); } if (o.drug) { S.drug = o.drug; selDrug.set(o.drug, true); } else { S.drug = 'none'; selDrug.set('none', true); } if (o.pair != null) { S.pair = o.pair; tPair.set(o.pair, true); } if (o.mg != null) { S.mg = o.mg; sMg.set(o.mg, true); } S.train = !!o.train; if (o.win) plotI.set('win', o.win), sSp.set(Math.round(o.win / 5.5 * 10) / 10); if (o.dur != null || o.drug || o.pair != null) { resetSim(); fire(o.train ? 5 : 1, cfg().win / 14); } };
      ctx.steps([
        { t: 'Ligand-gated ion channels', d: 'Ionotropic receptors are the ion channel: neurotransmitter binds the extracellular domain and the pore opens within 0.1–1 ms, giving the <b>fastest</b> chemical signalling (synaptic delay ≈ 0.5 ms). Three families: <b>Cys-loop pentamers</b> (nAChR, GABA-A, glycine, 5-HT₃), <b>ionotropic glutamate receptor tetramers</b> (AMPA, NMDA, kainate) and <b>P2X trimers</b>. Watch glutamate (yellow) bind AMPAR clamshells, the pore dilate, and Na⁺ enter while K⁺ leaves.', enter() { go('ampa', { V: -70, edited: true }); } },
        { t: 'AMPA: a fast EPSC', d: 'A 1 mM, 1 ms glutamate pulse (the cleft concentration after a vesicle fuses, decaying in ~1 ms) opens ~60 % of AMPARs (2 glutamates needed). The EPSC rises in &lt;1 ms and decays with <b>τ ≈ 3 ms</b> set by glutamate unbinding and channel closure, not by diffusion. Single-channel γ ≈ 8 pS; E<sub>rev</sub> ≈ 0 mV, so at −70 mV the driving force is 70 mV. Peak current = N·P<sub>o</sub>·γ·70 mV.', enter() { go('ampa', { V: -70 }); } },
        { t: 'AMPA desensitisation', d: 'Prolonged glutamate (100 ms, as with a spillover or an applied agonist) drives the receptor into the <b>desensitised</b> state D: glutamate remains bound but the LBD dimer interface rearranges and the pore shuts. Current decays with τ ≈ 5–10 ms to a few % of peak; recovery takes ~100 ms, which causes short-term depression at high-frequency synapses. <b>Cyclothiazide</b> (try it in the Drug menu) stabilises the interface and removes desensitisation.', enter() { go('ampa', { V: -70, dur: 100, win: 160 }); } },
        { t: 'GluA2 Q/R editing and rectification', d: 'Toggle <b>GluA2 Q/R edited</b> off: Ca²⁺ now enters (mint ions), γ rises, and the I–V curve bends over at positive potentials: <b>inward rectification</b> from spermine block of the pore (the dashed line is linear, the solid line rectifies). Edited arginine (R) in GluA2 renders most AMPARs Ca²⁺-impermeable with a linear I–V. GluA2-lacking AMPARs are found in some interneurons and inserted during LTP and in addiction (nucleus accumbens).', enter() { go('ampa', { V: -70, edited: false }); } },
        { t: 'NMDA: glutamate alone is not enough', d: 'At −70 mV with 1 mM [Mg²⁺]<sub>o</sub> the NMDAR binds glutamate and glycine/D-serine and gates normally, but <b>Mg²⁺ (grey) plugs the pore</b>, leaving ≈ 4 % of the conductance (Jahr–Stevens). Almost no current flows: at resting potential, the EPSC is carried by AMPARs. The co-agonist is bound to GluN1 and is nearly saturating in vivo (astrocytic D-serine).', enter() { go('nmda', { V: -70 }); } },
        { t: 'Depolarisation relieves the block', d: 'Step the holding potential to +40 mV (current going from ≈ 0 to large outward): the Mg²⁺ is expelled from the pore, the I–V curve shows the famous <b>J-shaped negative-slope region</b> between −60 and −20 mV (solid) versus a straight line with no Mg²⁺ (dashed). Mg²⁺ unblocked fraction rises from 4 % at −70 mV to 50 % at ≈ −20 mV. Current reverses at 0 mV.', enter() { go('nmda', { V: 40 }); } },
        { t: 'Coincidence detection and Ca²⁺ entry', d: 'Release at −70 mV gives a tiny response; release <b>paired with a postsynaptic action potential</b> (Coincident spike toggle, −10 mV) gives a large NMDA current, ~11 % carried by Ca²⁺ (P<sub>Ca</sub>/P<sub>Na</sub> ≈ 10; note mint Ca²⁺ ions). The NMDAR detects the AND of presynaptic release and postsynaptic depolarisation, the basis for Hebbian LTP and spike-timing-dependent plasticity.', enter() { go('nmda', { V: -70, pair: true }); } },
        { t: 'Slow kinetics: GluN2A vs GluN2B', d: 'Glutamate unbinds slowly from NMDARs and channel closure is slow, so the current decays with <b>τ ≈ 50 ms (GluN2A)</b> or <b>≈ 250 ms (GluN2B)</b>, 20–100× slower than AMPA, giving a long integration window for summation and Ca²⁺ signalling. Mature synapses switch from 2B to 2A. Here GluN2B at +40 mV: note the long tail and slower rise (≈ 5 ms).', enter() { go('nmda', { V: 40, n2: '2b' }); } },
        { t: 'NMDAR pharmacology: pore blockers', d: '<b>MK-801</b> and <b>ketamine</b> enter the open pore and bind inside it (use-dependent: they block only after activation); MK-801 is essentially trapped (off-rate ≈ 0.0003 ms⁻¹) so repeated release causes progressive, cumulative loss of current. <b>Memantine</b> leaves quickly and is voltage-dependent, so it preferentially blocks sustained, pathological activation. Watch the pore-blocked occupancy bar fill during the train.', enter() { go('nmda', { V: 40, drug: 'mk801', train: true }); } },
        { t: 'Kainate receptors', d: 'Kainate receptors give slower, smaller EPSCs than AMPARs (decay ≈ 4–10 ms) and desensitise profoundly, so their physiological importance lies in modulating synaptic strength and transmitter release (pre- and extrasynaptic) and in metabotropic signalling. Compare to AMPA: lower peak P<sub>o</sub> (≈ 20 %) and faster desensitisation.', enter() { go('kainate', { V: -70 }); } },
        { t: 'GABA-A: Cl⁻ currents', d: 'GABA (pink) opens an anion channel. With [Cl⁻]<sub>i</sub> = 8 mM (mature, KCC2 active) E<sub>Cl</sub> ≈ −72 mV. Held at −40 mV the driving force (+32 mV) is outward, <b>Cl⁻ flows in</b> and the IPSC is an outward current, decaying with τ ≈ 25 ms. Near rest E<sub>Cl</sub> ≈ V<sub>m</sub> so there is little current but a large <b>shunting conductance</b> that cuts down excitatory input.', enter() { go('gabaa', { V: -40, cli: 8 }); } },
        { t: 'Immature neurons: excitatory GABA', d: 'Embryonic and neonatal neurons express NKCC1 but little KCC2, so [Cl⁻]<sub>i</sub> ≈ 25 mM and E<sub>Cl</sub> ≈ −42 mV. At −70 mV the driving force reverses: Cl⁻ <b>leaves</b> the cell, the IPSC becomes an inward (depolarising) current, and GABA can excite. The reversal point moves on the I–V curve. This drives early network oscillations; the KCC2 switch in the first postnatal weeks makes GABA inhibitory. Reduced KCC2 after injury or in epilepsy reverses it again.', enter() { go('gabaa', { V: -70, cli: 25 }); } },
        { t: 'Modulating GABA-A', d: 'Allosteric modulators do not open the channel on their own at low dose, they change gating. <b>Diazepam</b> (α/γ interface) raises the frequency of opening by increasing apparent GABA affinity: larger and longer IPSCs when GABA is low. <b>Phenobarbital</b> and <b>allopregnanolone</b> prolong channel openings (decay τ ↑ ~3×). Picrotoxin plugs the pore; bicuculline competes with GABA. Try each in the Drug menu and watch peak and decay.', enter() { go('gabaa', { V: -40, cli: 8, drug: 'bzd' }); } },
        { t: 'Glycine receptor and strychnine', d: 'Glycine receptors mediate fast inhibition in the spinal cord and brainstem: Cl⁻ current with γ ≈ 40 pS and IPSC decay ≈ 10 ms. <b>Strychnine</b> competes for the glycine site; blocking spinal inhibition produces convulsions (exaggerated excitation of motor neurons) with the spine arching. Hyperekplexia mutations reduce glycinergic inhibition and cause an exaggerated startle.', enter() { go('glyr', { V: -40, cli: 8, drug: 'stry' }); } },
        { t: 'Nicotinic ACh receptor at the NMJ', d: 'At the endplate ≈ 1 mM ACh for ≈ 0.2 ms binds the two α-subunit sites of (α1)₂β1δε and opens the cation pore for ≈ 1 ms (γ ≈ 40 pS, E<sub>rev</sub> ≈ 0 mV). With acetylcholinesterase clearing ACh the decay is ≈ 1.5 ms. The EPC depolarises the endplate by ≈ 50 mV, with a safety factor of ~3–4. <b>Curare</b> competes with ACh; <b>myasthenia gravis</b> removes receptors.', enter() { go('nachr', { V: -70 }); } }
      ]);
      selRec.set('ampa', true); layout();

      return {
        frame(dt, t) {
          if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout();
          flash = Math.max(0, flash - dt * 2.5);
          const bud = Math.min(dt * S.speed, 4); advance(bud);
          cp.forEach(p => { p.x += p.vx * dt * 0.08; p.y += p.vy * dt * 0.08; if (p.x < 0 || p.x > 1) p.vx *= -1; if (p.y < 0 || p.y > 1) p.vy *= -1; p.x = clamp(p.x, 0, 1); p.y = clamp(p.y, 0, 1); p.vx += rnd(-1, 1) * dt * 2; p.vy += rnd(-1, 1) * dt * 2; });
          const ek = Math.exp(-dt / 0.45); Cvis = Math.max(Cc, Cvis * ek); bvis = Math.max(clamp((st[1] + 2 * st[2] + st[3] + st[4]) * 1.2, 0, 1), bvis * ek); ovis = Math.max(clamp(curPo / cfg().po0, 0, 1), ovis * Math.exp(-dt / 0.3)); flux(dt); updateParts(dt); drawScene(t);
          plotI.draw(g, ...L.rects.I); drawIV(L.rects.iv); if (L.rects.occ) drawOcc(L.rects.occ);
          const c = cfg(); rPo.set(fmt(pk.po * 100, 0) + ' %'); rI.set(fmt(pk.I, 1) + ' pA'); rE.set(fmt(erev(), 0) + ' mV' + (c.cat ? '' : ' (E_Cl)')); rT.set(pk.dec != null ? fmt(pk.dec, 1) + ' ms' : (pk.I ? 'decaying…' : '–')); rCa.set(caFrac() > 0 ? '≈ ' + Math.round(caFrac() * 100) + ' %' : 'negligible'); rB.set(S.rec === 'nmda' ? Math.round(bf(Vnow) * 100) + ' % at ' + fmt(Vnow, 0) + ' mV' : 'n/a');
        },
        resize() { layout(); }
      };
    }
  });

  /* =====================================================================================
     2. METABOTROPIC RECEPTORS AND SECOND MESSENGERS
     ===================================================================================== */
  const NE = { col: '#7ad0ff', sym: 'NE' }, OPI = { col: '#ffa0c0', sym: 'Opi' }, HT = { col: '#9ab4ff', sym: '5-HT' };
  const GEX = {
    b2: { path: 'gs', n: 'β-adrenergic (β1/β2) → Gαs', lig: NE, agon: 'Noradrenaline / isoproterenol', ant: 'Propranolol', tgt: 'L-type Cav1.2, GluA1 S845, CREB' },
    d1: { path: 'gs', n: 'Dopamine D1/D5 → Gαs/olf', lig: 'da', agon: 'Dopamine', ant: 'SCH-23390', tgt: 'DARPP-32, GluA1, CREB (striatum)' },
    d2: { path: 'gi', n: 'Dopamine D2 → Gαi/o', lig: 'da', agon: 'Dopamine', ant: 'Haloperidol', tgt: 'AC↓, GIRK, Cav2' },
    mu: { path: 'gi', n: 'μ-opioid → Gαi/o', lig: OPI, agon: 'Enkephalin / morphine', ant: 'Naloxone', tgt: 'GIRK↑, Cav2.2↓, AC↓' },
    gabab: { path: 'gi', n: 'GABA-B (GABBR1/2) → Gαi/o', lig: 'gaba', agon: 'GABA / baclofen', ant: 'CGP-55845', tgt: 'GIRK (slow IPSP), Cav2↓' },
    mglur2: { path: 'gi', n: 'mGluR2/3 (group II) → Gαi/o', lig: 'glu', agon: 'Glutamate / LY354740', ant: 'LY341495', tgt: 'AC↓, Cav2↓ (presynaptic)' },
    mglur5: { path: 'gq', n: 'mGluR1/5 (group I) → Gαq', lig: 'glu', agon: 'Glutamate / DHPG', ant: 'MPEP (mGluR5)', tgt: 'IP₃R, PKC, TRPC' },
    m1: { path: 'gq', n: 'Muscarinic M1/M3 → Gαq', lig: 'ach', agon: 'Acetylcholine / muscarine', ant: 'Atropine', tgt: 'KCNQ2/3 (M-current), IP₃R' },
    ht2a: { path: 'gq', n: '5-HT2A → Gαq', lig: HT, agon: 'Serotonin / LSD, psilocin', ant: 'Ketanserin', tgt: 'PLCβ, PKC, IP₃R' }
  };
  const PATHN = { gs: 'Gs → adenylyl cyclase → cAMP → PKA → CREB', gi: 'Gi/o → AC inhibition + Gβγ → GIRK / Cav2', gq: 'Gq → PLCβ → IP₃ / DAG → Ca²⁺ / PKC' };
  const GNOTES = `<p><b>GPCRs.</b> Seven-transmembrane receptors couple to heterotrimeric G proteins (Gα·Gβγ, ~40 kDa/37 kDa/8 kDa). In the resting state Gα holds <b>GDP</b>. Agonist binding moves TM6 outward and makes the receptor a <b>guanine nucleotide exchange factor (GEF)</b>: GDP is released, cytosolic GTP (~1 mM ≫ GDP) binds, and Gα-GTP separates from Gβγ. Both halves signal until Gα's intrinsic GTPase (k ≈ 0.1–0.2 s⁻¹, τ ≈ 5–10 s) hydrolyses GTP; <b>RGS proteins</b> are GTPase-activating proteins that accelerate this ≈10–100×. GPCR kinases (GRKs) then phosphorylate the active receptor and <b>β-arrestin</b> binds, uncoupling G protein and starting clathrin-mediated internalisation.</p>
<p class="eq">dRa/dt = (occ(A)·(1−Rp) − Ra)/τ − kGRK·Ra  ·  dG*/dt = kact·Ra·(1−G*) − kGTPase·(1+RGS)·G*</p>
<p><b>Gαs</b> stimulates adenylyl cyclase (ATP → cAMP + PPi); <b>Gαi/o</b> inhibits it and its βγ opens <b>GIRK</b> (Kir3) channels and inhibits N/P/Q-type Cav2; <b>Gαq/11</b> activates PLCβ, which cleaves PIP₂ into <b>IP₃</b> (releases Ca²⁺ from the ER via IP₃R) and <b>DAG</b> (with Ca²⁺ activates PKC). cAMP binds the regulatory subunits of PKA (R₂C₂; two cAMP per R), freeing catalytic subunits that phosphorylate channels, receptors (GluA1 S845), DARPP-32 and, after nuclear entry, CREB at S133. Phosphodiesterases (PDE4, PDE10 …) hydrolyse cAMP (τ ≈ 1 s); caffeine/IBMX inhibit them. Each active receptor activates many G proteins, each cyclase makes many cAMP: signal amplification of 10³–10⁶, at the cost of latency (100 ms – s) and duration (s – min).</p>
<div class="clin"><b>Clinical and pharmacology.</b> β-blockers (propranolol, Gs), antipsychotics (D2 antagonists: haloperidol, partial agonist aripiprazole), opioids (μ agonists: morphine, fentanyl; naloxone reverses), baclofen (GABA-B agonist, spasticity), antimuscarinics (atropine, benztropine), triptans (5-HT1B/1D), psychedelics (5-HT2A). Toxins: <b>cholera toxin</b> ADP-ribosylates Gαs and locks it GTP-bound (profuse cAMP-driven secretion); <b>pertussis toxin</b> ADP-ribosylates Gαi and uncouples it. Caffeine blocks A2A receptors and inhibits PDE. Dopamine D2 and adenosine A2A receptors in the striatum are targets in Parkinson disease; GNAS mutations cause McCune-Albright syndrome; RGS9 loss affects motor function.</div>`;

  CELL.register({
    id: 'gpcr', group: 'Receptors and transmitters', title: 'Metabotropic receptors and second messengers', level: 'core',
    summary: 'G-protein cycle, Gβγ→GIRK, Gs→cAMP→PKA→CREB, Gi/o inhibition, Gq→IP₃/DAG→Ca²⁺/PKC, RGS and arrestin desensitisation, with a live kinetic simulation and a log-time comparison against ionotropic transmission.',
    refs: ['Kandel 6e ch.14', 'Purves 6e ch.7', 'Bear 4e ch.5', 'Gilman 1987; Lefkowitz 2012 (Nobel lectures)'],
    build(ctx) {
      const { g, ui, draw, util, sim } = ctx, clamp = util.clamp, fmt = util.fmt, lerp = util.lerp, rnd = util.rand;
      const S = { ex: 'b2', logA: 1, expo: 2, speed: 1.5, win: 14, rgs: false, arr: false, ant: false, tox: false, ibmx: false };
      let st = null, tb = 0, aOff = -1, aOn = false, anim = 0, gVis = 0, aVis = 0, cmpDirty = true, cmp = null, spawnT = 0, showAmp = false, firstOn = -1, hold = null;
      const ex = () => GEX[S.ex], path = () => ex().path;
      const oOpts = A => ({ A, path: path(), rgs: S.rgs, arr: S.arr, ant: S.ant, ptx: S.tox && path() === 'gi', ctx: S.tox && path() === 'gs', ibmx: S.ibmx && path() === 'gs', b0: 0.6 });
      const mk = () => ({ Ra: 0, Rp: 0, G: 0, c: 0.1, P: 0.02, CR: 0.02, gi: 0, pip: 1, ip3: 0.02, dag: 0.02, ca: 0.08, er: 400 });
      function deriv(s, o) {
        const occ = o.A / (o.A + 1) * (o.ant ? 0.03 : 1), kgrk = o.arr ? 0.15 : 0, d = {};
        d.Ra = (occ * (1 - s.Rp) - s.Ra) / 0.08 - kgrk * s.Ra; d.Rp = kgrk * s.Ra - 0.004 * s.Rp;
        const kact = 12 * (o.ptx ? 0.03 : 1), kg = o.ctx ? 0.004 : 0.15 * (o.rgs ? 8 : 1);
        d.G = kact * s.Ra * (1 - s.G) - kg * s.G;
        const ac = o.path === 'gs' ? 0.1 + 2.9 * s.G : o.path === 'gi' ? o.b0 * (1 - 0.85 * s.G) : 0.1, pde = o.ibmx ? 0.2 : 1;
        d.c = ac - pde * s.c; const Pss = s.c * s.c / (s.c * s.c + 0.64); d.P = (Pss - s.P) / 2; d.CR = 0.006 * s.P * s.P * (1 - s.CR) - 0.003 * s.CR;
        const gss = o.path === 'gi' ? Math.pow(s.G, 3) / (Math.pow(s.G, 3) + 0.0429) : 0; d.gi = (gss - s.gi) / 0.05;
        const q = o.path === 'gq' ? s.G : 0, hyd = 0.15 * q * s.pip; d.pip = -hyd + 0.03 * (1 - s.pip); d.ip3 = 8 * hyd - 0.4 * s.ip3; d.dag = 8 * hyd - 0.1 * s.dag;
        const c = s.ca, e = s.er, ip = s.ip3, ip3 = ip * ip * ip, po = (ip3 / (ip3 + 0.027)) * (c / (c + 0.15)) * (0.25 / (0.25 + c * c)), Jrel = 0.12 * po * (e - c), Jserca = 9 * c * c / (c * c + 0.0625), Jpm = 3 * c * c / (c * c + 0.09);
        d.ca = (Jrel + 0.7 - Jserca - Jpm) / 20; d.er = -(Jrel - Jserca) / 200; return d;
      }
      function step(s, o, h) { const d = deriv(s, o); for (const k in d) s[k] += d[k] * h; }
      function settle(s, o) { const o0 = Object.assign({}, o, { A: 0 }); for (let t = 0; t < 250; t += 0.05) step(s, o0, 0.05); }
      const girkV = s => { const gk = 0.6 * s.gi; return (-65 + gk * -95) / (1 + gk); };
      function buildCmp() {
        const s = mk(), o = oOpts(Math.pow(10, S.logA)); settle(s, Object.assign({}, o, { A: 0 }));
        const ts = [], N = 175, rec = []; for (let i = 0; i <= N; i++) ts.push(Math.pow(10, -4 + 7 * i / N));
        let t = 0, k = 0; const s0 = Object.assign({}, s);
        while (k < ts.length) {
          const h = Math.min(0.01, Math.max(5e-5, t * 0.02)); step(s, oo(t, o), h); t += h;
          while (k < ts.length && ts[k] <= t) { rec.push(Object.assign({ t: ts[k] }, s)); k++; }
        }
        function oo(t, o) { return t < S.expo ? o : Object.assign({}, o, { A: 0 }); }
        const nz = (key, f) => { let mx = 1e-9; const arr = rec.map(r => { const v = f(r, s0); if (Math.abs(v) > mx) mx = Math.abs(v); return v; }); return rec.map((r, i) => [r.t, arr[i] / mx]); };
        const p = path(), curves = [];
        const amp = nz('', r => 0); void amp;
        const bi = (a, b) => { const v = ts.map(tt => Math.exp(-tt / a) - Math.exp(-tt / b)), m = Math.max(...v); return ts.map((tt, i) => [tt, v[i] / m]); };
        curves.push({ pts: bi(0.003, 0.0004), col: '#ffe066', lab: 'AMPA EPSC (ionotropic)', w: 2 });
        curves.push({ pts: bi(0.025, 0.0015), col: '#ff6bd8', lab: 'GABA-A IPSC (ionotropic)', w: 1.6, dash: [5, 3] });
        curves.push({ pts: nz('G', r => r.G), col: '#ffb04a', lab: 'Gα-GTP' });
        if (p === 'gs') { curves.push({ pts: nz('c', (r, z) => r.c - z.c), col: '#ffa8d8', lab: 'cAMP' }); curves.push({ pts: nz('P', (r, z) => r.P - z.P), col: '#5aff9a', lab: 'PKA active' }); curves.push({ pts: nz('C', (r, z) => r.CR - z.CR), col: '#b48cff', lab: 'pCREB' }); }
        if (p === 'gi') { curves.push({ pts: nz('g', r => r.gi), col: '#5aff9a', lab: 'GIRK opening (slow IPSP)' }); curves.push({ pts: nz('c', (r, z) => z.c - r.c), col: '#ffa8d8', lab: 'cAMP decrease' }); }
        if (p === 'gq') { curves.push({ pts: nz('i', r => r.ip3), col: '#ffa8d8', lab: 'IP₃' }); curves.push({ pts: nz('c', (r, z) => r.ca - z.ca), col: '#7cffc9', lab: 'Cytosolic Ca²⁺' }); curves.push({ pts: nz('p', (r, z) => z.pip - r.pip), col: '#b48cff', lab: 'PIP₂ depletion (M-current closure)' }); }
        cmp = curves; cmpDirty = false;
      }
      const mkPlots = p => ({
        n: ctx.plot({ title: 'Cascade (normalised activity)', series: p === 'gs' ? [{ key: 'Ra', label: 'R*', col: '#ff9a7a' }, { key: 'G', label: 'Gα-GTP', col: '#ffb04a' }, { key: 'P', label: 'PKA', col: '#5aff9a' }, { key: 'CR', label: 'pCREB', col: '#b48cff' }] : p === 'gi' ? [{ key: 'Ra', label: 'R*', col: '#ff9a7a' }, { key: 'G', label: 'Gα/βγ', col: '#ffb04a' }, { key: 'gi', label: 'GIRK Po', col: '#5aff9a' }, { key: 'P', label: 'PKA', col: '#b48cff' }] : [{ key: 'Ra', label: 'R*', col: '#ff9a7a' }, { key: 'G', label: 'Gαq-GTP', col: '#ffb04a' }, { key: 'pip', label: 'PIP₂', col: '#b48cff' }, { key: 'pkc', label: 'PKC', col: '#5aff9a' }], yMin: 0, yMax: 1.05, xUnit: 's', yUnit: '', win: S.win }),
        u: ctx.plot({ title: p === 'gs' ? 'cAMP' : p === 'gi' ? 'Membrane potential and cAMP' : 'IP₃ and cytosolic Ca²⁺', series: p === 'gs' ? [{ key: 'c', label: 'cAMP µM', col: '#ffa8d8', w: 2.2 }] : p === 'gi' ? [{ key: 'V', label: 'Vm mV', col: '#39e1ff', w: 2.2 }] : [{ key: 'ca', label: 'Ca²⁺ µM', col: '#7cffc9', w: 2.2 }, { key: 'ip3', label: 'IP₃ µM', col: '#ffa8d8' }], xUnit: 's', yUnit: p === 'gs' ? 'µM' : p === 'gi' ? 'mV' : 'µM', win: S.win, yMin: p === 'gs' ? 0 : p === 'gi' ? -90 : 0, yMax: p === 'gs' ? 3.2 : p === 'gi' ? -55 : 2.2 })
      });
      const PL = { gs: mkPlots('gs'), gi: mkPlots('gi'), gq: mkPlots('gq') };
      function reset() { st = mk(); settle(st, oOpts(0)); tb = 0; aOff = -1; aOn = false; for (const p in PL) { PL[p].n.clear(); PL[p].u.clear(); } cmpDirty = true; firstOn = -1; push(); }
      function push() {
        const p = path(), v = { Ra: st.Ra, G: st.G, P: st.P, CR: st.CR, gi: st.gi, pip: st.pip, pkc: st.dag / (st.dag + 0.3) * st.ca / (st.ca + 0.4) * 1.0, c: st.c, V: girkV(st), ca: st.ca, ip3: st.ip3 };
        PL[p].n.push(tb, v); PL[p].u.push(tb, v);
      }
      function apply() { aOn = true; aOff = tb + S.expo; if (firstOn < 0) firstOn = tb; }
      function advance(sec) {
        let left = sec, n = 0, h = 0.01; if (sec > 1.2) h = sec / 120;
        while (left > 1e-9 && n++ < 200) {
          const hh = Math.min(h, left); left -= hh; if (aOn && tb >= aOff) aOn = false;
          step(st, oOpts(aOn ? Math.pow(10, S.logA) : 0), hh); tb += hh; push();
          if (hold && hold.fn(st)) { hold = null; tPause.set(true, true); paused = true; break; }
        }
      }
      let paused = false;
      /* ---- controls ---- */
      const selEx = ui.select('Receptor example', Object.keys(GEX).map(k => [k, GEX[k].n]), S.ex, v => setEx(v));
      const sA = ui.slider('[Agonist] log₁₀(× EC50)', -2, 2, 0.1, S.logA, v => { S.logA = v; cmpDirty = true; }, '');
      const sExp = ui.slider('Exposure time', 0.1, 120, 0.1, S.expo, v => { S.expo = v; cmpDirty = true; }, 's');
      ui.button('Apply agonist', () => { apply(); paused = false; tPause.set(false, true); }); ui.button('Washout', () => { aOn = false; }); ui.button('Reset', () => { reset(); });
      const tRgs = ui.toggle('RGS protein (fast GTPase)', false, v => { S.rgs = v; cmpDirty = true; });
      const tArr = ui.toggle('GRK + β-arrestin', false, v => { S.arr = v; cmpDirty = true; });
      const tAnt = ui.toggle('Antagonist', false, v => { S.ant = v; cmpDirty = true; });
      const tTox = ui.toggle('Toxin', false, v => { S.tox = v; cmpDirty = true; });
      const tIb = ui.toggle('PDE inhibitor (IBMX / caffeine)', false, v => { S.ibmx = v; cmpDirty = true; });
      const tPause = ui.toggle('Pause', false, v => { paused = v; });
      const sSp = ui.slider('Time compression', 0.1, 60, 0.1, S.speed, v => S.speed = v, 's/s');
      const sWin = ui.slider('Plot window', 3, 1500, 1, S.win, v => { S.win = v; for (const p in PL) { PL[p].n.set('win', v); PL[p].u.set('win', v); } }, 's');
      const rG = ui.readout('Active Gα-GTP'), r1 = ui.readout('Effector'), r2 = ui.readout('Second messenger'), r3 = ui.readout('Downstream'), rT = ui.readout('Time since agonist'), rAmp = ui.readout('Amplification');
      function setEx(id, keep) {
        S.ex = id; selEx.set(id, true); const e = ex(), p = e.path; tAnt.el.textContent = e.ant + ' (antagonist)'; tTox.el.textContent = p === 'gs' ? 'Cholera toxin' : 'Pertussis toxin'; hideRow(tTox, p !== 'gq'); hideRow(tIb, p !== 'gs');
        S.ant = false; tAnt.set(false, true); S.tox = false; tTox.set(false, true); S.ibmx = false; tIb.set(false, true); S.rgs = false; tRgs.set(false, true); S.arr = false; tArr.set(false, true); reset();
        ctx.text('<p><b>' + e.n + '.</b> Agonist: ' + e.agon + '. Effectors: ' + e.tgt + '. Pathway: <b>' + PATHN[p] + '</b>. Change the example above to switch receptor and pathway.</p>' + GNOTES);
      }
      const win = (w, sp) => { sWin.set(w); sSp.set(sp, true); S.speed = sp; };
      const run = (o = {}) => {
        if (o.ex && S.ex !== o.ex) setEx(o.ex); else reset();
        S.logA = o.A != null ? o.A : 1; sA.set(S.logA, true); S.expo = o.expo || 2; sExp.set(S.expo, true);
        S.rgs = !!o.rgs; tRgs.set(S.rgs, true); S.arr = !!o.arr; tArr.set(S.arr, true); S.ant = !!o.ant; tAnt.set(S.ant, true); S.tox = !!o.tox; tTox.set(S.tox, true); S.ibmx = !!o.ibmx; tIb.set(S.ibmx, true);
        win(o.win || 14, o.speed || 1.5); showAmp = !!o.amp; paused = false; tPause.set(false, true); hold = o.hold || null; cmpDirty = true; if (o.go !== false) { advance(o.pre || 0); apply(); }
      };
      ctx.steps([
        { t: 'The seven-transmembrane receptor and its G protein', d: 'A GPCR is a single polypeptide with <b>seven α-helices</b> crossing the membrane, an extracellular ligand pocket and a cytoplasmic face that binds the heterotrimeric G protein <b>Gα·Gβγ</b>. At rest Gα carries <b>GDP</b> and is bound to Gβγ near the receptor (drawn under the membrane). No agonist is bound: R* ≈ 0 %.', enter() { run({ ex: 'b2', go: false }); win(14, 1.5); } },
        { t: 'Agonist binding and G protein activation', d: 'The agonist (here noradrenaline) binds; helix 6 swings outward (~10 Å) opening a cleft for the G protein, which acts as a <b>GEF</b>: GDP is released within ~50–100 ms, GTP (≈ 1 mM in the cytosol, ≫ GDP) binds Gα, and <b>Gα-GTP separates from Gβγ</b>. Both subunits are now free to signal. Frozen at the moment Gα-GTP reaches 50 %; press Pause to continue.', enter() { run({ ex: 'b2', A: 1.5, expo: 6, win: 6, speed: 0.5, hold: { fn: s => s.G > 0.5 } }); } },
        { t: 'Gαs stimulates adenylyl cyclase: cAMP rises', d: 'Gαs-GTP binds adenylyl cyclase (a 12-TM enzyme) and raises its activity ~10-fold. Each cyclase makes ~10² cAMP s⁻¹ from ATP, balanced by PDE hydrolysis (τ ≈ 1 s): cAMP climbs from 0.1 to ≈ 2.8 µM within seconds. This is <b>amplification</b>: one agonist → many G proteins → many cyclases → thousands of cAMP.', enter() { run({ ex: 'b2', A: 1.5, expo: 12, win: 20, speed: 1.2 }); } },
        { t: 'cAMP activates PKA', d: 'Four cAMP bind the regulatory dimer (two per R subunit, K<sub>d</sub> ≈ 0.1–1 µM) of the PKA holoenzyme R₂C₂; the catalytic subunits are released and phosphorylate Ser/Thr targets: Cav1.2 (↑ calcium current), AMPAR GluA1 S845 (↑ open probability and insertion), DARPP-32 (inhibits PP1), phospholamban in the heart. Blue = R, orange = C; cAMP dots show occupancy.', enter() { run({ ex: 'b2', A: 1.5, expo: 14, win: 25, speed: 1.4 }); } },
        { t: 'CREB and gene transcription (minutes)', d: 'Free C subunits diffuse into the nucleus and, with CaMKIV and MAPK/RSK, phosphorylate CREB at S133. pCREB recruits CBP/p300 to cAMP-response elements (CRE) and drives immediate-early and plasticity genes (c-fos, BDNF, Arc). Time compression is now large: this takes <b>minutes</b>, versus milliseconds for ionotropic signalling. PP1 and PDE return everything to baseline after washout.', enter() { run({ ex: 'b2', A: 1.5, expo: 300, win: 900, speed: 40 }); } },
        { t: 'Termination: PDE and Gα GTPase', d: 'cAMP is destroyed by phosphodiesterases (τ ≈ 1 s at 37 °C), so the signal tracks the cyclase activity within seconds. Add the PDE inhibitor <b>IBMX/caffeine</b> and cAMP persists several-fold longer (try it). Gα-GTP shuts itself off with its slow GTPase (k ≈ 0.15 s⁻¹). Cholera toxin removes this brake and leaves Gαs on; the gut cells secrete Cl⁻ and water.', enter() { run({ ex: 'b2', A: 1.5, expo: 4, ibmx: true, win: 40, speed: 2.5 }); } },
        { t: 'Gi/o inhibits cyclase', d: 'Gαi/o-coupled receptors (D2, μ-opioid, GABA-B, mGluR2/3, α2) lower cAMP: Gαi-GTP binds and inhibits adenylyl cyclase (85 % at saturation). Starting from a tonic cAMP level (here 0.6 µM), cAMP falls within seconds and PKA activity follows. <b>Pertussis toxin</b> ADP-ribosylates Gαi/o so it cannot couple, abolishing the effect.', enter() { run({ ex: 'd2', A: 1.5, expo: 10, win: 20, speed: 1.2 }); } },
        { t: 'Gβγ opens GIRK: the slow IPSP', d: 'The freed <b>Gβγ</b> binds directly to the cytoplasmic domains of the GIRK (Kir3.x) tetramer, 4 Gβγ per channel, giving a cooperative, sigmoidal opening. K⁺ efflux hyperpolarises the cell by ≈ 10 mV (E<sub>K</sub> −95 mV; Vm plot). Latency ≈ 50–200 ms and duration seconds: the <b>slow IPSP</b> of GABA-B, M2, D2 and μ-opioid receptors, compared with the 25 ms GABA-A IPSC in the lower panel. Membrane-delimited: no diffusible messenger.', enter() { run({ ex: 'gabab', A: 1.5, expo: 3, win: 12, speed: 0.6 }); } },
        { t: 'Gβγ inhibits presynaptic Cav2 (and RGS/arrestin)', d: 'Gβγ also binds the N-, P/Q-type Ca²⁺ channels (Cav2.1/2.2) and shifts their voltage dependence, reducing Ca²⁺ entry per spike by ~30–60 %. Since release ∝ [Ca²⁺]⁴ this lowers release probability several-fold: <b>presynaptic inhibition</b> (opioid analgesia, GABA-B, mGluR2/3 autoreceptors). Switch on <b>RGS</b> to see GIRK shut within ~1 s of agonist removal: RGS speeds GTP hydrolysis ~8×.', enter() { run({ ex: 'mu', A: 1.5, expo: 3, rgs: true, win: 12, speed: 0.7 }); } },
        { t: 'Gq: PLCβ cleaves PIP₂', d: 'Gαq-GTP binds and activates <b>phospholipase Cβ</b>, which hydrolyses the membrane lipid <b>PIP₂</b> into soluble <b>IP₃</b> and membrane-bound <b>DAG</b>. PIP₂ falls to ~20 % within seconds (resynthesised by PI kinases) and IP₃ (µM) diffuses to the ER (τ_degradation ≈ 2.5 s via IP₃ 3-kinase and 5-phosphatase).', enter() { run({ ex: 'mglur5', A: 1.5, expo: 10, win: 25, speed: 1.2 }); } },
        { t: 'IP₃ receptors release Ca²⁺ from the ER', d: 'IP₃ binds the <b>IP₃ receptor</b> (a tetrameric Ca²⁺ channel in the ER membrane). Lumenal [Ca²⁺] is ≈ 400 µM versus ≈ 80 nM cytosolic, so cytosolic Ca²⁺ rises to ~1 µM (Ca²⁺-induced Ca²⁺ release through IP₃R is bell-shaped in [Ca²⁺]; ryanodine receptors can amplify it). SERCA and PMCA pump it back out. Ca²⁺ binds calmodulin (4 per CaM) → CaMKII, calcineurin; Ca²⁺ + DAG activate <b>PKC</b>.', enter() { run({ ex: 'mglur5', A: 1.5, expo: 8, win: 25, speed: 1.2 }); } },
        { t: 'M-current closure: the slow EPSP', d: 'M1 receptors on pyramidal and sympathetic neurons deplete PIP₂, which KCNQ2/3 (Kv7) channels need to stay open: the <b>M-current</b> falls, the cell depolarises and fires more readily over seconds (the slow EPSP, in bullfrog sympathetic ganglia). Compare the PIP₂ trace: it mirrors the closing of KCNQ. Retigabine (ezogabine) opens KCNQ channels.', enter() { run({ ex: 'm1', A: 1.5, expo: 10, win: 40, speed: 1.6 }); } },
        { t: 'Desensitisation: GRK and β-arrestin', d: 'During sustained agonist, GRK2 phosphorylates the activated receptor, <b>β-arrestin</b> binds (blocking G protein coupling within seconds) and recruits clathrin/AP2 for <b>internalisation</b> (minutes). Receptors are resensitised after dephosphorylation in endosomes or degraded. Switch on GRK + β-arrestin and watch R* and downstream activity decline during a long exposure although the agonist is still present (tachyphylaxis).', enter() { run({ ex: 'b2', A: 1.5, expo: 60, arr: true, win: 70, speed: 4 }); } },
        { t: 'Time courses: ms versus seconds to minutes', d: 'The lower plot (log time axis) overlays the normalised responses for one agonist pulse: the ionotropic AMPA EPSC peaks at ~1 ms and ends within 20 ms and the GABA-A IPSC by ~100 ms, whereas G-protein effectors begin at 50–200 ms, peak in seconds, and second-messenger/transcriptional targets in tens of seconds to minutes. Ionotropic = precise, fast, local; metabotropic = slow, amplifying, modulatory, often extrasynaptic (spillover).', enter() { run({ ex: 'b2', A: 1.5, expo: 3, win: 40, speed: 3, amp: true }); } }
      ]);
      setEx('b2'); sSp.set(S.speed, true);

      /* ---- scene ---- */
      const parts = []; for (let i = 0; i < 40; i++) parts.push({ x: Math.random(), y: Math.random(), vx: rnd(-1, 1), vy: rnd(-1, 1) });
      const parts2 = []; for (let i = 0; i < 30; i++) parts2.push({ x: Math.random(), y: Math.random(), vx: rnd(-1, 1), vy: rnd(-1, 1) });
      const sig = []; let L = null;
      function layout() {
        const W = ctx.W(), H = ctx.H(), mob = W < 520, tall = H >= 560, sceneH = Math.round(clamp(H * (tall ? 0.5 : 0.52), 220, 440)), ym = Math.round(sceneH * (mob ? 0.28 : 0.26)), px = 8, pw = W - 16, y0 = sceneH + 6, avail = H - y0 - 6;
        let rects; if (tall) { const h1 = Math.round(avail * 0.5), h2 = avail - h1 - 6, w1 = Math.round((pw - 6) / 2); rects = { n: [px, y0, w1, h1], u: [px + w1 + 6, y0, pw - w1 - 6, h1], c: [px, y0 + h1 + 6, pw, h2] }; }
        else { const w1 = Math.round(pw * 0.5); rects = { n: [px, y0, w1, avail], u: null, c: [px + w1 + 6, y0, pw - w1 - 6, avail] }; }
        L = { W, H, mob, tall, sceneH, ym, yc: ym + 17, rects, key: W + 'x' + H, xR: W * (mob ? 0.17 : 0.15), sc: mob ? 1.1 : 1.35 };
      }
      const blob = (x, y, w, h, col, label, o = {}) => { g.save(); g.fillStyle = col; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.3; draw.roundRect(g, x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.38); g.fill(); g.stroke(); if (label) draw.label(g, label, x, y, { size: o.size || 10, bold: true, col: o.tc || '#04141c' }); g.restore(); };
      function drawEff(t) {
        const p = path(), W = L.W, ym = L.ym, TH = 34, yb = ym + TH, sH = L.sceneH, mob = L.mob, G = gVis;
        const ax = W * (p === 'gi' ? (mob ? 0.4 : 0.38) : p === 'gs' ? 0.47 : 0.45);
        const acT = (x, inhib) => { g.save(); g.fillStyle = inhib ? '#7a5a5a' : '#c9a24a'; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.3; draw.roundRect(g, x - 15, ym - 8, 30, TH + 16, 7); g.fill(); g.stroke(); g.restore(); blob(x - 10, yb + 24, 26, 20, inhib ? '#9a6a6a' : '#e0b85a', 'C1'); blob(x + 12, yb + 24, 26, 20, inhib ? '#9a6a6a' : '#e0b85a', 'C2'); draw.label(g, 'Adenylyl cyclase', x, ym - 18, { size: 10, bold: true, col: '#ffdca8', bg: true }); };
        if (p === 'gs' || p === 'gi') {
          acT(ax, p === 'gi' && G > 0.3);
          const ci = clamp(st.c / 3, 0, 1) * 0.9 + 0.05, n = Math.round(ci * 34);
          if (p === 'gs') { draw.label(g, 'ATP', ax - 40, yb + 20, { size: 9, col: '#ffd24a', mono: true }); } else if (G > 0.3) draw.label(g, '⊣ inhibited', ax, yb + 50, { size: 10, col: '#ff8a8a', bold: true, bg: true });
          // cAMP particles
          const zx0 = ax - 26, zx1 = p === 'gi' ? W * 0.58 : W * 0.78, zy0 = yb + 14, zy1 = sH - 16; for (let i = 0; i < n; i++) { const q = parts[i]; draw.ion(g, zx0 + q.x * (zx1 - zx0), zy0 + q.y * (zy1 - zy0), 'camp', 5.2); }
          if (p === 'gs') {
            const px = W * (mob ? 0.62 : 0.64), py = yb + (sH - yb) * 0.62, P = st.P;
            g.save(); g.translate(px, py); blob(-12, 6, 20, 16, '#5a8ae0', 'R'); blob(12, 6, 20, 16, '#5a8ae0', 'R');
            const off = P * 28; blob(-14 - off, -14 - off * 0.3, 20, 16, '#ffb04a', 'C'); blob(14 + off, -14 - off * 0.3, 20, 16, '#ffb04a', 'C');
            const nb = Math.round(clamp(st.c / 1.2, 0, 1) * 4); for (let i = 0; i < nb; i++) draw.ion(g, -18 + i * 12, 20, 'camp', 4.2);
            g.restore(); draw.label(g, 'PKA (R₂C₂)', px, py + 36, { size: 10, bold: true, col: '#cfe6ff', bg: true });
            // nucleus and CREB
            const nx = W * 0.86, ny = sH - 36; g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.fillStyle = 'rgba(140,110,220,.14)'; g.beginPath(); g.ellipse(nx, ny + 14, W * 0.1, 34, 0, Math.PI, TAU); g.fill(); g.stroke(); g.restore();
            g.save(); g.strokeStyle = '#7ab0ff'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 24; k++) { const xx = nx - 40 + k * 3.4, yy = ny + 6 + Math.sin(k * 0.9) * 3; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore();
            const cr = st.CR; draw.ion(g, nx, ny - 4, { col: lerp(0, 1, cr) > 0.35 ? '#ffd24a' : '#8a9aa8', sym: 'P' }, 7); draw.label(g, 'CREB-P ' + Math.round(cr * 100) + '%', nx, ny - 20, { size: 9.5, col: '#ffd24a', mono: true, bg: true }); draw.label(g, 'nucleus: CRE → c-fos, BDNF', nx, sH - 8, { size: 9, col: '#b9a2ff', mono: true });
            if (st.P > 0.3) { const k = (t * 0.6) % 1; draw.ion(g, lerp(px + 34, nx - 24, k), lerp(py - 24, ny - 14, k), { col: '#ffb04a', sym: 'C' }, 6); }
          } else {
            // GIRK and Cav
            const gx = W * (mob ? 0.62 : 0.64), cx2 = W * (mob ? 0.86 : 0.88), gk = st.gi, cavOpen = 1 - 0.6 * G;
            draw.channel(g, gx, L.yc, 'kir', 'open', t, { th: TH, scale: 1.1, gate: gk }); draw.channel(g, cx2, L.yc, 'cav', 'open', t, { th: TH, scale: 1.0, gate: cavOpen });
            draw.label(g, 'GIRK', gx, ym - 34, { size: 10, bold: true, col: '#b8a4ff', bg: true }); draw.label(g, 'Cav2', cx2, ym - 34, { size: 10, bold: true, col: '#7cffc9', bg: true });
            for (const [bx, by] of [[gx - 16, yb + 20], [gx + 16, yb + 20]]) if (G > 0.2) draw.ion(g, bx, by, { col: '#4a8ae0', sym: 'βγ' }, 7.5);
            if (G > 0.2) draw.ion(g, cx2 - 16, yb + 20, { col: '#4a8ae0', sym: 'βγ' }, 7.5);
            const nk = Math.round(gk * 5); for (let i = 0; i < nk; i++) { const u = ((t * 0.9 + i * 0.2) % 1); draw.ion(g, gx + Math.sin(i * 3) * 6, lerp(yb + 40, ym - 36, u), 'k', 5.5); }
            const nc = Math.round(cavOpen * 3); for (let i = 0; i < nc; i++) { const u = ((t * 0.7 + i * 0.33) % 1); draw.ion(g, cx2 + Math.sin(i * 2) * 5, lerp(ym - 40, yb + 40, u), 'ca', 5.5); }
            draw.label(g, 'Vm ' + fmt(girkV(st), 1) + ' mV', mob ? W * 0.5 : gx, sH - 26, { size: 11, bold: true, col: '#39e1ff', mono: true, bg: true }); if (!mob) draw.label(g, 'Ca²⁺ entry ' + Math.round(cavOpen * 100) + '%', cx2, sH - 14, { size: 9.5, col: '#7cffc9', mono: true, bg: true, align: mob ? 'right' : 'center' });
          }
        } else {
          // Gq: PLC, PIP2, ER
          const pl = ax, pip = st.pip; blob(pl, yb + 22, 44, 24, '#e08a5a', 'PLCβ', { size: 10 }); draw.label(g, 'PIP₂', pl + 42, ym + TH / 2 + 2, { size: 9.5, col: '#ffd24a', mono: true, alpha: 0.4 + pip * 0.6, bg: true });
          g.save(); g.fillStyle = '#ffd24a'; for (let x = pl - 70; x < pl + 70; x += 14) { if (Math.abs(x - pl) < 6) continue; g.globalAlpha = 0.2 + 0.8 * pip; g.beginPath(); g.arc(x, ym + TH - 5, 2.6, 0, TAU); g.fill(); } g.restore();
          const ex0 = W * 0.3, ew = W * 0.66, ey = sH - 76, eh = 52; g.save(); g.fillStyle = 'rgba(60,140,140,.18)'; g.strokeStyle = '#4ab0b0'; g.lineWidth = 2; draw.roundRect(g, ex0, ey, ew, eh, 22); g.fill(); g.stroke(); g.restore();
          draw.label(g, 'ER lumen  [Ca²⁺] ≈ ' + Math.round(st.er) + ' µM', ex0 + 12, ey + eh - 10, { size: 9.5, align: 'left', col: '#7cffc9', mono: true });
          for (let i = 0; i < 16; i++) { const q = parts2[i]; draw.ion(g, ex0 + 20 + q.x * (ew - 40), ey + 12 + q.y * (eh - 30), 'ca', 4.5); }
          const ix = ex0 + ew * 0.42, po = st.ip3 * st.ip3 * st.ip3 / (st.ip3 * st.ip3 * st.ip3 + 0.027) * st.ca / (st.ca + 0.15);
          g.save(); g.translate(ix, ey); g.scale(1, -1); draw.channel(g, 0, 0, 'cav', 'open', t, { th: 14, scale: 0.9, gate: clamp(po * 1.6, 0, 1) }); g.restore(); draw.label(g, 'IP₃R', ix, ey - 34, { size: 10, bold: true, col: '#ffa8d8', bg: true });
          const sx = ex0 + ew * 0.8; blob(sx, ey - 2, 34, 18, '#e0c040', 'SERCA'); draw.label(g, 'ATP', sx, ey - 20, { size: 9, col: '#ffd24a', mono: true });
          const nI = Math.round(clamp(st.ip3 / 1.6, 0, 1) * 22); for (let i = 0; i < nI; i++) { const q = parts[i], u = q.x; draw.ion(g, lerp(pl, ix, u) + Math.sin(q.y * 6 + t) * 8, lerp(yb + 44, ey - 14, q.y), { col: '#ffa8d8', sym: 'IP₃' }, 6.2); }
          const nC = Math.round(clamp(st.ca / 1.0, 0, 1) * 28); for (let i = 0; i < nC; i++) { const q = parts[i + 10 > 39 ? i : i + 10]; draw.ion(g, ex0 + 10 + q.y * ew * 0.95, yb + 60 + ((q.x * 0.7 + 0.3) * (ey - yb - 80)), 'ca', 4.8); }
          const dg = clamp(st.dag / 1.6, 0, 1); g.save(); g.fillStyle = '#ff8a6a'; g.globalAlpha = 0.3 + 0.7 * dg; for (let x = pl + 44; x < pl + 100; x += 10) { g.beginPath(); g.arc(x, ym + 6, 3, 0, TAU); g.fill(); } g.restore(); draw.label(g, 'DAG', pl + 74, ym - 6, { size: 9.5, col: '#ff8a6a', mono: true, bg: true });
          const pk = clamp(st.dag / (st.dag + 0.3) * st.ca / (st.ca + 0.4), 0, 1); blob(pl + 74, yb + 26, 38, 20, pk > 0.4 ? '#5aff9a' : '#4a6a5a', 'PKC', { size: 10 });
          const mk2 = clamp(pip, 0, 1); draw.channel(g, W * (mob ? 0.88 : 0.9), L.yc, 'kv', 'open', t, { th: TH, scale: 0.9, gate: mk2 }); draw.label(g, 'KCNQ', W * (mob ? 0.88 : 0.9), ym - 32, { size: 9.5, bold: true, col: '#b8a4ff', bg: true }); draw.label(g, 'M-current ' + Math.round(mk2 * 100) + '%', W * (mob ? 0.86 : 0.9), yb + 40, { size: 9, col: '#b8a4ff', mono: true, bg: true, align: 'center' });
          draw.label(g, 'Ca²⁺ ' + fmt(st.ca, 2) + ' µM   IP₃ ' + fmt(st.ip3, 2) + ' µM', W * 0.5, sH - 10, { size: 11, bold: true, col: '#7cffc9', mono: true, bg: true });
        }
      }
      function drawScene(t) {
        const W = L.W, ym = L.ym, TH = 34, e = ex(), p = path(), gaps = [[L.xR, 26 * L.sc]];
        if (p === 'gs' || p === 'gi') gaps.push([W * (p === 'gi' ? (L.mob ? 0.4 : 0.38) : 0.47), 16]); if (p === 'gi') { gaps.push([W * (L.mob ? 0.62 : 0.64), 26], [W * (L.mob ? 0.86 : 0.88), 24]); } if (p === 'gq') gaps.push([W * 0.9, 20]);
        draw.membrane(g, 0, ym, W, TH, { t, gaps, shade: true, above: ym - 6, below: L.sceneH - ym - TH });
        drawEff(t);
        // receptor and G protein
        draw.channel(g, L.xR, L.yc, 'gpcr', 'inactive', t, { th: TH, scale: L.sc, act: aVis, diss: gVis, bound: aVis > 0.2, ligand: e.lig });
        draw.label(g, e.n.split(' → ')[0], L.xR, ym + TH + 70 * L.sc / 1.35 + 24, { size: L.mob ? 10 : 11, bold: true, col: '#bdf0c0', bg: true });
        draw.label(g, st.Ra > 0.2 ? 'R* ' + Math.round(st.Ra * 100) + '%' : 'inactive', L.xR, ym + TH + 70 * L.sc / 1.35 + 6, { size: 9.5, col: '#ff9a7a', mono: true });
        // agonist particles above
        const nA = Math.round(clamp(Math.pow(10, S.logA) / (Math.pow(10, S.logA) + 1), 0, 1) * 10) * (aOn ? 1 : 0) + (aVis > 0.05 ? 1 : 0); for (let i = 0; i < Math.min(nA, 10); i++) { const q = parts[i]; draw.ion(g, 14 + q.x * (L.xR * 2.2), 16 + q.y * Math.max(10, ym - 70), e.lig, 5.2); }
        draw.label(g, e.agon, 10, 12, { size: 9.5, align: 'left', col: '#ffdca8' });
        if (S.ant) draw.label(g, e.ant + ' bound', L.xR + 44, ym - 20, { size: 10, bold: true, col: '#ff7a8a', bg: true });
        if (S.tox) draw.label(g, S.tox && path() === 'gs' ? 'Cholera toxin: Gαs locked on' : 'Pertussis toxin: Gαi uncoupled', W * 0.5, ym + TH + 72, { size: 10, bold: true, col: '#ff7a8a', bg: true });
        // signalling particles (G subunits moving along the inner membrane)
        for (let i = sig.length - 1; i >= 0; i--) { const q = sig[i]; q.u += 0.016 * q.v; if (q.u >= 1) { sig.splice(i, 1); continue; } const x = lerp(q.x0, q.x1, q.u); draw.ion(g, x, ym + TH + 22 + Math.sin(q.u * 6) * 4, p === 'gi' ? { col: '#4a8ae0', sym: 'βγ' } : { col: '#e6a84a', sym: 'α' }, 6.5); }
        if (!L.mob) draw.label(g, 'EXTRACELLULAR', W - 10, 12, { size: 9, align: 'right', col: '#5ad8ff', mono: true, alpha: 0.7 }); draw.label(g, 'CYTOPLASM', 10, ym + TH + 12, { size: 9, align: 'left', col: '#ffb04a', mono: true, alpha: 0.7 });
        const ph = st.Ra < 0.05 ? (st.G > 0.1 ? 'Gα-GTP turning over (GTPase timer)' : 'Resting: Gα-GDP·βγ heterotrimer') : st.G < 0.5 ? 'Receptor active: GDP → GTP exchange' : 'Gα-GTP and Gβγ separated and signalling';
        draw.label(g, ph, 10, L.sceneH - 8, { size: L.mob ? 9.5 : 11, align: 'left', col: '#ffd24a', bold: true });
        if (showAmp) { const x = W - 8, y = L.sceneH - 90; g.save(); g.globalAlpha = 0.9; g.fillStyle = 'rgba(2,10,16,.8)'; draw.roundRect(g, x - 150, y - 12, 150, 80, 6); g.fill(); g.restore(); ['1 receptor', '~10² G proteins', '~10³ cyclases/PLC·s', '~10⁴–10⁶ messengers'].forEach((s2, i) => draw.label(g, '↓ ' + s2, x - 142, y + i * 18, { size: 10, align: 'left', col: i === 0 ? '#bdf0c0' : '#ffdca8', mono: true })); }
        draw.label(g, 'tbio ' + fmt(tb, 1) + ' s' + (paused ? ' · paused' : ''), W - 10, L.mob ? 12 : 26, { size: 10, align: 'right', col: '#7fb2c4', mono: true });
      }
      layout();
      return {
        frame(dt, t) {
          if (!L || L.key !== ctx.W() + 'x' + ctx.H()) layout(); if (cmpDirty) buildCmp();
          if (!paused) advance(Math.min(dt * S.speed, 3));
          aVis = lerp(aVis, st.Ra, 1 - Math.exp(-dt * 8)); gVis = lerp(gVis, st.G, 1 - Math.exp(-dt * 6));
          for (const a of [parts, parts2]) a.forEach(q => { q.x += q.vx * dt * 0.06; q.y += q.vy * dt * 0.06; if (q.x < 0 || q.x > 1) q.vx *= -1; if (q.y < 0 || q.y > 1) q.vy *= -1; q.x = clamp(q.x, 0, 1); q.y = clamp(q.y, 0, 1); q.vx = clamp(q.vx + rnd(-1, 1) * dt * 2, -1, 1); q.vy = clamp(q.vy + rnd(-1, 1) * dt * 2, -1, 1); });
          spawnT += dt * st.G * 3; if (spawnT > 1 && sig.length < 8) { spawnT = 0; const p = path(); sig.push({ u: 0, v: rnd(0.7, 1.2), x0: L.xR + 26, x1: L.W * (p === 'gs' ? 0.47 : p === 'gi' ? (Math.random() < 0.5 ? (L.mob ? 0.62 : 0.64) : (L.mob ? 0.86 : 0.88)) : 0.45) }); }
          drawScene(t);
          const R = L.rects; PL[path()].n.draw(g, ...R.n); if (R.u) PL[path()].u.draw(g, ...R.u);
          const ticks = [[1e-4, '0.1 ms'], [1e-3, '1 ms'], [1e-2, '10 ms'], [0.1, '0.1 s'], [1, '1 s'], [10, '10 s'], [100, '100 s'], [1000, '1000 s']], small = R.c[2] < 260;
          const cv = cmp.map(c => ({ pts: c.pts, col: c.col, w: c.w, dash: c.dash }));
          xyplot(ctx, R.c[0], R.c[1], R.c[2], R.c[3], { title: 'Response time courses (one agonist pulse, log time)', x0: 1e-4, x1: 1e3, y0: -0.05, y1: 1.65, xlog: true, xticks: small ? ticks.filter((x, i) => i % 2 === 0) : ticks, xl: 'Time after agonist (log scale)', yl: 'Normalised', curves: cv, vlines: [{ x: Math.max(1e-4, tb - (firstOn >= 0 ? firstOn : tb)), col: '#ffffff' }].filter(() => firstOn >= 0) });
          { let lx = R.c[0] + (small ? 38 : 50), ly = R.c[1] + 26; const fs = small ? 8.5 : 9.5; cmp.forEach(c => { const lab = small ? c.lab.replace(' (ionotropic)', '').replace(' (slow IPSP)', '').replace(' (M-current closure)', '') : c.lab, wd = lab.length * fs * 0.58 + 18; if (lx + wd > R.c[0] + R.c[2] - 4) { lx = R.c[0] + (small ? 38 : 50); ly += 13; } g.fillStyle = c.col; g.fillRect(lx, ly - 2, 9, 3); draw.label(g, lab, lx + 12, ly, { size: fs, align: 'left', col: c.col, mono: true }); lx += wd; }); }
          const p = path(); rG.set(Math.round(st.G * 100) + ' %  (R* ' + Math.round(st.Ra * 100) + ' %)');
          if (p === 'gs') { r1.set('AC activity ' + fmt((0.1 + 2.9 * st.G) / 3 * 100, 0) + ' % of max'); r2.set('cAMP ' + fmt(st.c, 2) + ' µM'); r3.set('PKA ' + Math.round(st.P * 100) + ' % · pCREB ' + Math.round(st.CR * 100) + ' %'); rAmp.set('1 agonist → ~10⁴ cAMP'); }
          else if (p === 'gi') { r1.set('GIRK Po ' + Math.round(st.gi * 100) + ' % · Cav ' + Math.round((1 - 0.6 * st.G) * 100) + ' %'); r2.set('cAMP ' + fmt(st.c, 2) + ' µM'); r3.set('Vm ' + fmt(girkV(st), 1) + ' mV'); rAmp.set('release prob. ×' + fmt(Math.pow(1 - 0.6 * st.G, 4), 2)); }
          else { r1.set('PIP₂ ' + Math.round(st.pip * 100) + ' % · M-current ' + Math.round(st.pip * 100) + ' %'); r2.set('IP₃ ' + fmt(st.ip3, 2) + ' µM · Ca²⁺ ' + fmt(st.ca, 2) + ' µM'); r3.set('PKC ' + Math.round(st.dag / (st.dag + 0.3) * st.ca / (st.ca + 0.4) * 100) + ' %'); rAmp.set('1 agonist → ~10⁵ IP₃'); }
          rT.set(firstOn >= 0 ? fmt(tb - firstOn, 1) + ' s' : '–');
        },
        resize() { layout(); }
      };
    }
  });

  /* =====================================================================================
     3. TRANSMITTER LIFE CYCLES
     ===================================================================================== */
  const D = (id, label, fx, txt) => ({ id, label, fx, txt });
  const TX = {
    ach: {
      name: 'Acetylcholine', enz: 'AChE', col: '#8affb0', sp: 'ach', Q: 500, kd: 300, kdeg: 1500, Vup: 0, Km: 1, ec50: 30, tau: 0.002, rk: 'nachr', rkn: 'nAChR (ionotropic)', syn: 0.25, load: 0.5, cdeg: 0.02, pr: 0.03, qs: 30, recDeg: 0.5, recUp: 0, rate: 20, win: 3, speed: 0.4,
      chain: [['Choline + acetyl-CoA', 'ChAT', 'ACh']], vt: 'VAChT', up: 'CHT (re-takes up choline)', upAt: 'pre', deg: 'AChE (hydrolyses ACh → acetate + choline)', degAt: 'cleft', astro: false, recText: 'nAChR (muscle, ganglia, α4β2, α7) and mAChR M1–M5 (M1/3/5 Gq, M2/4 Gi)',
      drugs: [D('hc3', 'Hemicholinium-3 (blocks CHT)', { syn: 0.15 }, '<b>Hemicholinium-3</b> blocks the high-affinity choline transporter (CHT), the rate-limiting step in ACh synthesis: choline supply falls, synthesis drops and, during sustained firing, vesicles run dry and transmission fails.'), D('vam', 'Vesamicol (blocks VAChT)', { load: 0.1 }, '<b>Vesamicol</b> blocks VAChT so vesicles fill poorly: quantal size and release fall although cytosolic ACh is normal.'), D('bot', 'Botulinum toxin (cleaves SNAP-25)', { rel: 0.02 }, '<b>Botulinum toxin</b> cleaves SNARE proteins (SNAP-25 for BoNT/A): no fusion, no ACh release, flaccid paralysis. Therapeutic in dystonia and cosmetically.'), D('neo', 'Neostigmine / donepezil (reversible AChE inhibitor)', { deg: 0.05 }, '<b>AChE inhibitors</b> (neostigmine, physostigmine, donepezil, pyridostigmine) prolong ACh in the cleft: larger, longer responses. Used for myasthenia gravis and Alzheimer disease.'), D('sar', 'Sarin / organophosphate (irreversible AChE)', { deg: 0.003 }, '<b>Organophosphates</b> (sarin, parathion) phosphorylate the AChE active-site serine irreversibly. ACh accumulates, causing cholinergic crisis (miosis, secretions, bradycardia, fasciculation, depolarising block, respiratory failure). Atropine blocks muscarinic effects; pralidoxime reactivates AChE.'), D('atr', 'Atropine (blocks muscarinic receptors)', { post: 0.05 }, '<b>Atropine</b> competitively blocks mAChRs: the receptor response collapses though ACh release is normal (treats organophosphate poisoning, bradycardia).')],
      steps: { ov: 'The prototype transmitter: the neuromuscular junction, autonomic ganglia, basal forebrain/brainstem cholinergic neurons (attention, learning, REM sleep). Choline plus acetyl-CoA → ACh.', syn: 'Choline enters through the Na⁺-dependent <b>CHT</b> (rate-limiting; blocked by hemicholinium-3). <b>ChAT</b> (choline acetyltransferase) transfers the acetyl group from acetyl-CoA (made in mitochondria) onto choline, in the cytosol.', pack: '<b>VAChT</b> (a H⁺ antiporter; blocked by vesamicol) loads ~10⁴ ACh molecules per vesicle (≈ 40 nm). Quantal content at the NMJ: 100–300 vesicles per action potential.', rel: 'Depolarisation opens Cav2.1 (P/Q) channels; Ca²⁺ binds synaptotagmin, SNAREs (syntaxin and SNAP-25 on the plasma membrane, VAMP2 on the vesicle) zipper and the vesicle fuses within ~0.2 ms. ACh reaches ≈ 1 mM briefly.', rec: 'ACh binds nAChR (2 molecules per receptor; EC₅₀ ≈ 30 µM) for a fast excitatory EPC (≈ 1.5 ms decay), or metabotropic mAChR M1–M5. The response is the fastest in the module (τ ≈ 2 ms).', up: 'There is no reuptake of ACh itself. Instead its breakdown product, <b>choline</b>, is re-captured by CHT (≈ 50 % of choline is recycled).', deg: '<b>Acetylcholinesterase</b> in the synaptic basal lamina is one of the fastest enzymes known (k<sub>cat</sub> ≈ 10⁴ s⁻¹, near diffusion-limited) and hydrolyses ACh to choline + acetate within ≈ 1 ms, ending the signal.', loop: 'Choline recycles through CHT back into ChAT: a closed loop. Release is also tuned by presynaptic M2 autoreceptors and nicotinic facilitation. Sustained high-frequency firing can outrun choline supply.', d1: 3, d2: 4 },
      clin: '<b>Clinical.</b> Myasthenia gravis (anti-nAChR antibodies), Lambert-Eaton (anti-Cav2.1), botulism, organophosphate and nerve agent poisoning, Alzheimer disease (loss of basal forebrain cholinergic neurons; donepezil, rivastigmine, galantamine), anticholinergic toxidrome, nicotine addiction (varenicline).'
    },
    glu: {
      name: 'Glutamate', enz: 'GS', col: '#ffe066', sp: 'glu', Q: 1000, kd: 800, kdeg: 0, Vup: 40000, Km: 20, ec50: 500, tau: 0.005, rk: 'ampa', rkn: 'AMPA / NMDA / kainate (ionotropic), mGluR1–8', syn: 0.3, load: 0.5, cdeg: 0.01, pr: 0.03, qs: 30, recDeg: 0, recUp: 0.75, rate: 10, win: 3, speed: 0.4,
      chain: [['Gln', 'glutaminase', 'Glu']], vt: 'VGLUT1–3', up: 'EAAT1/2 (GLAST, GLT-1) on astrocytes', upAt: 'astro', deg: 'Glutamine synthetase (in astrocyte): Glu → Gln', degAt: 'astro', astro: true, recText: 'AMPAR, NMDAR, kainate-R, mGluR1–8',
      drugs: [D('tboa', 'TBOA (blocks EAATs)', { up: 0.05 }, '<b>TBOA</b> blocks EAAT glutamate transporters: clearance slows from ~2 ms to ~100 ms, glutamate spills over and accumulates, receptors over-activate. This mimics the excitotoxic ischaemic penumbra.'), D('ceft', 'Ceftriaxone (upregulates GLT-1)', { up: 1.8 }, '<b>Ceftriaxone</b> upregulates GLT-1 (EAAT2) expression and speeds clearance: neuroprotective in models of ALS and stroke.'), D('bot', 'Botulinum toxin', { rel: 0.02 }, 'Botulinum toxin cleaves SNAREs: release of glutamate (and every vesicular transmitter) is abolished.'), D('ril', 'Riluzole (reduces glutamate release)', { rel: 0.6 }, '<b>Riluzole</b> (approved in ALS) reduces glutamate release (Nav and Cav inhibition) and stimulates uptake.'), D('msx', 'Methionine sulfoximine (blocks glutamine synthetase)', { syn: 0.3 }, '<b>MSO</b> blocks astrocytic glutamine synthetase: the Gln supply for the terminal falls, vesicle refilling fails during firing and transmission fades.')],
      steps: { ov: 'The main fast excitatory transmitter (~90 % of synapses by number). Cytosolic glutamate is high (~10 mM) because it is also a metabolite, so a vesicular transporter and the glutamate–glutamine cycle give tight control.', syn: 'Terminals make glutamate from <b>glutamine</b> (imported via SNAT/SAT transporters) by phosphate-activated <b>glutaminase</b>, plus de novo from α-ketoglutarate via transamination.', pack: '<b>VGLUT1–3</b> load ≈ 4000 glutamate per vesicle (≈ 40 nm), driven by the vesicular membrane potential (Δψ) set up by the V-ATPase. Very-high-affinity for glutamate is not needed: cytosolic Glu ≈ mM.', rel: 'A spike opens Cav2.1/2.2; release probability is only 0.1–0.5 per vesicle release site. Cleft glutamate peaks near 1 mM and decays in ≈ 1–2 ms (diffusion plus uptake).', rec: 'AMPAR (fast; EC₅₀ ≈ 0.5 mM), NMDAR (slow, high affinity; Mg²⁺ blocked at rest), kainate receptors, and metabotropic mGluR1–8. Spillover reaches extrasynaptic NMDARs and mGluRs.', up: '<b>EAAT2 (GLT-1)</b> on astrocytes does ≈ 90 % of the uptake (3 Na⁺ + 1 H⁺ in, 1 K⁺ out per glutamate). EAAT3 and EAAT4 on neurons help. Uptake is what ends synaptic action: glutamate is not degraded in the cleft.', deg: 'In astrocytes <b>glutamine synthetase</b> (ATP + NH₃) converts Glu → Gln, which is non-toxic and not a transmitter.', loop: 'Glutamine is released (SN1/SNAT3) and taken up by neurons (SNAT1/2): the <b>glutamate–glutamine cycle</b>. About 75 % returns this way; the rest is replaced from the TCA cycle (anaplerosis via pyruvate carboxylase in glia).', d1: 0, d2: 4 },
      clin: '<b>Clinical.</b> Excitotoxicity in stroke, TBI and epilepsy (see Excitotoxicity module); reduced GLT-1 in ALS; riluzole; ketamine/memantine at NMDARs; perampanel at AMPARs; glutamate transport reversal during ischaemia; hepatic encephalopathy (ammonia taxes the glutamine cycle).'
    },
    gaba: {
      name: 'GABA', col: '#ff6bd8', sp: 'gaba', Q: 500, kd: 500, kdeg: 0, Vup: 20000, Km: 10, ec50: 100, tau: 0.02, rk: 'gabaa', rkn: 'GABA-A (ionotropic), GABA-B (Gi/o)', syn: 0.3, load: 0.5, cdeg: 0.05, pr: 0.03, qs: 30, recDeg: 0, recUp: 0.6, rate: 20, win: 3, speed: 0.4,
      chain: [['Glu', 'GAD65/67 (PLP)', 'GABA']], vt: 'VGAT', up: 'GAT1 (neurons), GAT3 (astrocytes)', upAt: 'pre', deg: 'GABA-transaminase (→ succinic semialdehyde)', degAt: 'astro', astro: true, recText: 'GABA-A (Cl⁻ channel), GABA-B (Gi/o → GIRK)',
      drugs: [D('tgb', 'Tiagabine (blocks GAT1)', { up: 0.1 }, '<b>Tiagabine</b> blocks GAT1: GABA remains in the cleft longer, IPSCs are prolonged and tonic inhibition rises. Antiepileptic.'), D('vgb', 'Vigabatrin (blocks GABA-transaminase)', { cdeg: 0.1, load: 1.0 }, '<b>Vigabatrin</b> irreversibly inhibits GABA-T, so cytosolic and vesicular GABA stores rise (more GABA per vesicle) and extracellular GABA increases. Antiepileptic (retinal toxicity limits use).'), D('mpa', '3-MPA (blocks GAD)', { syn: 0.1 }, '<b>3-mercaptopropionic acid</b> inhibits GAD: GABA synthesis falls, inhibition fails and seizures result. Anti-GAD65 antibodies cause stiff-person syndrome.'), D('tet', 'Tetanus toxin (cleaves VAMP2)', { rel: 0.02 }, '<b>Tetanus toxin</b> travels retrogradely to the spinal cord and cleaves VAMP2 in inhibitory (GABA and glycine) interneurons: no inhibitory release, disinhibited motor neurons, spastic paralysis.'), D('bic', 'Bicuculline (GABA-A antagonist)', { post: 0.05 }, '<b>Bicuculline</b> (and picrotoxin, an open-channel blocker) block GABA-A receptors: the response disappears, producing convulsions.')],
      steps: { ov: 'The main inhibitory transmitter of the brain (~20–30 % of cortical neurons are GABAergic interneurons; Purkinje cells, striatal MSNs, reticular thalamus are GABAergic).', syn: '<b>GAD65</b> (synaptic, inducible) and <b>GAD67</b> (cytosolic, constitutive) decarboxylate glutamate to GABA, using pyridoxal phosphate (vitamin B6) as cofactor.', pack: '<b>VGAT</b> (VIAAT) loads GABA (and glycine) into vesicles. Vesicular GABA concentration ≈ 100–200 mM.', rel: 'Release by Cav2.1/2.2 (Cav2.1 for basket cells), with tight coupling (nanodomain) to the release machinery: fast, reliable IPSCs.', rec: '<b>GABA-A</b> (Cl⁻ channel, IPSC decay ≈ 25 ms) and metabotropic <b>GABA-B</b> (GIRK, slow IPSP). Tonic currents arise from extrasynaptic δ-containing GABA-A receptors.', up: '<b>GAT1</b> (SLC6A1; Na⁺ and Cl⁻ coupled) on terminals and astrocytic <b>GAT3</b> remove GABA from the cleft; GAT1 is the target of tiagabine.', deg: '<b>GABA-T</b> (PLP-dependent) transaminates GABA with α-ketoglutarate to succinic semialdehyde (and glutamate), feeding the TCA cycle via the GABA shunt. Degradation occurs largely in astrocytes and mitochondria.', loop: 'GABA enters astrocytes, is metabolised to glutamine by the GABA shunt and returns to neurons as Gln, then Glu, then GABA (GABA–glutamine cycle). Cytosolic GABA also leaks back through reversed GAT1 under strong depolarisation.', d1: 0, d2: 1 },
      clin: '<b>Clinical.</b> Epilepsy (tiagabine, vigabatrin, benzodiazepines, valproate), anxiety, stiff-person syndrome (anti-GAD65), tetanus, Huntington disease (striatal GABAergic loss), spasticity (baclofen), sedation and anaesthesia (propofol), alcohol.'
    },
    da: {
      name: 'Dopamine', enz: 'MAO-B / COMT', col: '#ff9a6a', sp: 'da', Q: 2, kd: 2, kdeg: 0.3, Vup: 4, Km: 0.2, ec50: 0.3, tau: 0.5, rk: 'gpcr', rkn: 'D1/D5 (Gs), D2/D3/D4 (Gi/o)', syn: 0.2, load: 0.6, cdeg: 0.05, pr: 0.03, qs: 8, recDeg: 0, recUp: 0.9, rate: 5, win: 6, speed: 0.6,
      chain: [['Tyrosine', 'TH (rate-limiting, BH4)', 'L-DOPA'], ['L-DOPA', 'AADC', 'Dopamine']], vt: 'VMAT2', up: 'DAT (Na⁺/Cl⁻-coupled)', upAt: 'pre', deg: 'MAO-B (glia, mito) and COMT (extracellular)', degAt: 'astro', astro: true, recText: 'D1-like (D1, D5; Gs) and D2-like (D2, D3, D4; Gi/o)',
      drugs: [D('coc', 'Cocaine (blocks DAT)', { up: 0.15 }, '<b>Cocaine</b> blocks DAT (and NET, SERT): reuptake falls to ≈ 15 %, DA lingers several-fold longer and rises extracellularly. Reinforcement arises from VTA → nucleus accumbens dopamine.'), D('amp', 'Amphetamine (reverses DAT)', { up: 0.4, load: 0.35, rev: 0.25 }, '<b>Amphetamine</b> is a DAT substrate: it enters the terminal, collapses the vesicular gradient (inhibits VMAT2) and raises cytosolic DA, and DAT <b>runs in reverse</b> (efflux). Extracellular DA rises without any need for vesicular release.'), D('maoi', 'MAO inhibitor (selegiline, rasagiline)', { cdeg: 0.05, deg: 0.3 }, '<b>MAO-B inhibitors</b> reduce cytosolic and glial breakdown: DA stores and quantal size increase and clearance slows modestly. Used as adjuncts in Parkinson disease.'), D('res', 'Reserpine (blocks VMAT2)', { load: 0.02 }, '<b>Reserpine</b> blocks VMAT2 irreversibly: vesicles empty, cytosolic DA is destroyed by MAO, and release fails: dopamine (and NA, 5-HT) depletion causing Parkinsonism and depression.'), D('ldo', 'L-DOPA (bypasses TH)', { syn: 3 }, '<b>L-DOPA</b> crosses the blood-brain barrier (via LAT1) and is decarboxylated by AADC, bypassing the rate-limiting TH step: DA synthesis rises 3-fold. Treatment of Parkinson disease.'), D('ldc', 'L-DOPA + carbidopa', { syn: 4 }, '<b>Carbidopa</b> inhibits peripheral AADC but does not cross the blood-brain barrier: more L-DOPA reaches the brain (4-fold synthesis here) with less peripheral nausea and hypotension.')],
      steps: { ov: 'Catecholamine transmitter of the nigrostriatal (movement), mesolimbic (reward) and mesocortical (cognition) systems. Release is mainly <b>volume transmission</b> from varicosities, acting over ~10 µm; phasic bursts and tonic firing signal prediction error and motivation.', syn: '<b>Tyrosine hydroxylase</b> (TH; needs BH₄ and O₂; rate-limiting, with feedback inhibition by dopamine) forms L-DOPA, then <b>AADC</b> (PLP) decarboxylates it to dopamine.', pack: '<b>VMAT2</b> exchanges 2 H⁺ for one DA⁺ (driven by the V-ATPase H⁺ gradient). It protects DA from cytosolic MAO and the toxic oxidation products. Blocked by reserpine; tetrabenazine is reversible.', rel: 'Dopamine neurons fire 2–5 Hz tonically and burst at 20–40 Hz; release probability is low per spike and strongly facilitates in bursts, so phasic DA peaks (~1 µM) 100-fold above tonic nM levels.', rec: '<b>D1-like</b> (Gs → cAMP↑, low affinity, direct pathway) and <b>D2-like</b> (Gi/o → cAMP↓, high affinity, indirect pathway; also presynaptic D2 autoreceptors). Slow metabotropic response (τ ≈ 0.5 s here).', up: '<b>DAT</b> (SLC6A3) clears DA (K<sub>m</sub> ≈ 0.2 µM, V<sub>max</sub> ≈ 4 µM s⁻¹ in striatum), ending most signals (τ ≈ 100 ms) and recycling ≈ 90 %. In the prefrontal cortex DAT is sparse; NET and COMT dominate.', deg: 'Cytosolic DA is oxidised by <b>MAO</b> (mitochondrial outer membrane; MAO-B in glia, MAO-A in neurons) to DOPAC; extracellular DA is O-methylated by <b>COMT</b> to 3-MT; both converge on homovanillic acid (HVA).', loop: 'Most DA is recycled by DAT into the cytosol, then VMAT2. Presynaptic D2 autoreceptors limit synthesis (TH phosphorylation) and release by negative feedback.', d1: 0, d2: 1 },
      clin: '<b>Clinical.</b> Parkinson disease (nigral loss; L-DOPA ± carbidopa, MAO-B inhibitors, COMT inhibitors, dopamine agonists); schizophrenia (D2 antagonists); addiction (cocaine, amphetamine, methylphenidate act at DAT); ADHD; hyperprolactinaemia (D2 on pituitary); tardive dyskinesia (VMAT2 inhibitors).'
    },
    ne: {
      name: 'Noradrenaline', enz: 'MAO-A / COMT', col: '#7ad0ff', sp: { col: '#7ad0ff', sym: 'NE' }, Q: 2, kd: 2, kdeg: 0.4, Vup: 2, Km: 0.3, ec50: 0.3, tau: 0.5, rk: 'gpcr', rkn: 'α1 (Gq), α2 (Gi), β1–3 (Gs)', syn: 0.2, load: 0.6, cdeg: 0.05, pr: 0.03, qs: 8, recDeg: 0, recUp: 0.9, rate: 5, win: 6, speed: 0.6,
      chain: [['Tyr', 'TH', 'L-DOPA'], ['L-DOPA', 'AADC', 'DA'], ['DA', 'DBH (in vesicle)', 'NE']], vt: 'VMAT2', up: 'NET', upAt: 'pre', deg: 'MAO-A (neurons), COMT (extracellular)', degAt: 'astro', astro: true, recText: 'α1 (Gq), α2 (Gi), β1/β2/β3 (Gs)',
      drugs: [D('reb', 'Reboxetine / atomoxetine (NET blockers)', { up: 0.1 }, '<b>NET blockers</b> (reboxetine, atomoxetine, TCAs, SNRIs) prolong noradrenaline in the cleft, raising tone at α and β receptors (antidepressant, ADHD).'), D('amp', 'Amphetamine (reverses NET)', { up: 0.4, load: 0.35, rev: 0.25 }, '<b>Amphetamine</b> enters via NET, inhibits VMAT2 and reverses transport: NE efflux, sympathomimetic effects.'), D('maoi', 'MAO inhibitor', { cdeg: 0.05, deg: 0.4 }, '<b>MAO inhibitors</b> raise vesicular stores of NE and 5-HT (antidepressants; tyramine-"cheese" reaction risk).'), D('res', 'Reserpine (blocks VMAT2)', { load: 0.02 }, '<b>Reserpine</b> blocks VMAT2: NE is lost from vesicles and destroyed by MAO; sympathetic failure (hypotension) and depression.'), D('dis', 'Disulfiram (inhibits DBH)', { syn: 0.3 }, '<b>Disulfiram</b> inhibits dopamine β-hydroxylase: DA is made but not converted to NE inside the vesicle, so NE synthesis falls.'), D('clo', 'Clonidine (α2 autoreceptor agonist)', { rel: 0.35 }, '<b>Clonidine</b> activates presynaptic α2 autoreceptors (Gi/o → Cav2↓, GIRK): NE release falls ~65 %. Used for hypertension, ADHD, withdrawal.')],
      steps: { ov: 'Locus coeruleus (≈ 15,000 neurons per side in humans) projects diffusely: arousal, attention, stress; sympathetic postganglionic neurons release NE peripherally. NE is the product of DA hydroxylation inside the vesicle.', syn: 'Tyr → L-DOPA (TH) → DA (AADC) in the cytosol; DA is loaded into vesicles and converted inside them to <b>noradrenaline</b> by <b>dopamine β-hydroxylase</b> (DBH, needs ascorbate and Cu²⁺). In the adrenal medulla PNMT adds a methyl group to give adrenaline.', pack: '<b>VMAT2</b> loads DA (and NE) into large dense-cored and small vesicles. DBH is vesicle-bound, so only vesicles carry NE.', rel: 'LC neurons fire 1–3 Hz tonic with bursts to salient stimuli. Release is from varicosities (volume transmission).', rec: 'α1 (Gq: PLC/IP₃), α2 (Gi/o: autoreceptor and postsynaptic), β (Gs: cAMP/PKA). Slow metabotropic responses.', up: '<b>NET</b> (SLC6A2) clears most NE (also takes DA in the cortex). Blocked by TCAs, SNRIs, reboxetine and cocaine.', deg: 'Intraneuronal <b>MAO-A</b> and extracellular <b>COMT</b> give DHPG, normetanephrine and then MHPG/VMA (urinary markers).', loop: 'α2 autoreceptors close the negative feedback loop on release; NET recycles transmitter into VMAT2. Cocaine/amphetamine disrupt this.', d1: 0, d2: 5 },
      clin: '<b>Clinical.</b> Depression and anxiety (SNRIs, TCAs), ADHD (atomoxetine, α2 agonists), hypertension (β-blockers, clonidine), pheochromocytoma, orthostatic hypotension, anaphylaxis (adrenaline), PTSD (prazosin), Alzheimer disease (early LC degeneration).'
    },
    ht: {
      name: 'Serotonin (5-HT)', enz: 'MAO-A', col: '#9ab4ff', sp: { col: '#9ab4ff', sym: '5-HT' }, Q: 2, kd: 1.5, kdeg: 0.1, Vup: 2, Km: 0.2, ec50: 0.1, tau: 0.5, rk: 'gpcr', rkn: '5-HT1 (Gi), 5-HT2 (Gq), 5-HT3 (ionotropic), 5-HT4/6/7 (Gs)', syn: 0.15, load: 0.6, cdeg: 0.06, pr: 0.03, qs: 8, recDeg: 0, recUp: 0.9, rate: 4, win: 6, speed: 0.6,
      chain: [['Tryptophan', 'TPH2 (rate-limiting)', '5-HTP'], ['5-HTP', 'AADC', '5-HT']], vt: 'VMAT2', up: 'SERT', upAt: 'pre', deg: 'MAO-A (→ 5-HIAA)', degAt: 'pre', astro: false, recText: '5-HT1A/B/D (Gi), 5-HT2A/C (Gq), 5-HT3 (ligand-gated cation channel), 5-HT4/6/7 (Gs)',
      drugs: [D('ssri', 'SSRI (fluoxetine, sertraline)', { up: 0.08 }, '<b>SSRIs</b> block SERT: extracellular 5-HT rises and persists. Clinical antidepressant effect takes 2–4 weeks as somatodendritic 5-HT1A autoreceptors desensitise.'), D('maoi', 'MAO-A inhibitor (moclobemide, phenelzine)', { cdeg: 0.05 }, '<b>MAOIs</b> block MAO-A: cytosolic 5-HT is not destroyed and vesicular stores rise; with SSRIs or tyramine this risks <b>serotonin syndrome</b> or hypertensive crisis.'), D('mdma', 'MDMA (reverses SERT)', { up: 0.4, load: 0.4, rev: 0.25 }, '<b>MDMA</b> is a SERT substrate causing vesicular depletion and reversed transport: massive 5-HT release, then depletion and post-use low mood; neurotoxic in high dose.'), D('res', 'Reserpine (blocks VMAT2)', { load: 0.02 }, '<b>Reserpine</b> depletes vesicular 5-HT (and catecholamines): historically linked to depression.'), D('pcpa', 'p-Chlorophenylalanine (blocks TPH)', { syn: 0.1 }, '<b>PCPA</b> irreversibly blocks tryptophan hydroxylase: 5-HT synthesis falls; used to deplete 5-HT experimentally. Tryptophan depletion lowers mood in vulnerable people.'), D('bus', 'Buspirone (5-HT1A agonist)', { rel: 0.5 }, '<b>5-HT1A agonists</b> (buspirone) activate somatodendritic autoreceptors on raphe neurons, lowering firing and release; used for anxiety.')],
      steps: { ov: 'Raphe nuclei (~300,000 neurons in humans) project to the whole CNS: mood, sleep, appetite, pain. Most body 5-HT (≈ 95 %) is in the gut and platelets. Slow, pacemaker-like firing (1–5 Hz).', syn: '<b>Tryptophan hydroxylase 2</b> (TPH2; brain isoform; rate-limiting, needs BH₄ and O₂) makes 5-HTP; <b>AADC</b> decarboxylates it to serotonin. Tryptophan is supplied across the blood-brain barrier by LAT1, competing with other large neutral amino acids.', pack: '<b>VMAT2</b> loads serotonin into small and large dense-cored vesicles.', rel: 'Spike-driven release from varicosities and also somatodendritic release in the raphe (acts on 5-HT1A autoreceptors).', rec: 'The only monoamine with an ionotropic receptor (5-HT3, a Cys-loop cation channel; target of ondansetron antiemetics). Otherwise 14 GPCR subtypes (5-HT1A: Gi, hyperpolarises via GIRK; 5-HT2A: Gq, psychedelics).', up: '<b>SERT</b> (SLC6A4) clears 5-HT (τ ≈ 100s of ms) and is the target of SSRIs, TCAs, cocaine and MDMA.', deg: '<b>MAO-A</b> (mitochondria) converts 5-HT to 5-HIAA (CSF marker); in the pineal gland 5-HT is converted to melatonin.', loop: 'SERT recycles 5-HT into the cytosol and vesicles; 5-HT1A/1B autoreceptors provide negative feedback on firing and release.', d1: 0, d2: 2 },
      clin: '<b>Clinical.</b> Major depression and anxiety (SSRIs, SNRIs), OCD, serotonin syndrome (MAOI + SSRI), migraine (triptans, 5-HT1B/1D), psychedelics (5-HT2A agonists: LSD, psilocybin), nausea (5-HT3 antagonists), carcinoid syndrome, SIDS (brainstem 5-HT abnormalities).'
    },
    his: {
      name: 'Histamine', enz: 'HNMT', col: '#ffb878', sp: { col: '#ffb878', sym: 'His' }, Q: 1, kd: 3, kdeg: 0.5, Vup: 0, Km: 1, ec50: 0.3, tau: 0.5, rk: 'gpcr', rkn: 'H1 (Gq), H2 (Gs), H3 (Gi autoreceptor), H4', syn: 0.1, load: 0.4, cdeg: 0.03, pr: 0.03, qs: 8, recDeg: 0, recUp: 0, rate: 2, win: 8, speed: 0.8,
      chain: [['Histidine', 'HDC', 'Histamine']], vt: 'VMAT2', up: 'No dedicated high-affinity reuptake', upAt: 'none', deg: 'HNMT (→ methylhistamine), then MAO-B', degAt: 'astro', astro: true, recText: 'H1 (Gq), H2 (Gs), H3 (Gi/o autoreceptor), H4',
      drugs: [D('fmh', 'α-Fluoromethylhistidine (blocks HDC)', { syn: 0.1 }, '<b>α-FMH</b> irreversibly inhibits histidine decarboxylase: histamine synthesis falls, arousal decreases.'), D('pit', 'Pitolisant (H3 inverse agonist)', { rel: 1.8 }, '<b>Pitolisant</b> blocks presynaptic H3 autoreceptors, disinhibiting histamine release: wake-promoting; treats narcolepsy.'), D('dph', 'Diphenhydramine (H1 antagonist)', { post: 0.1 }, '<b>First-generation H1 antagonists</b> (diphenhydramine, chlorphenamine) cross the blood-brain barrier and block H1 on cortical and thalamic neurons: drowsiness, impaired cognition.'), D('hnm', 'HNMT inhibition', { deg: 0.2 }, 'Blocking <b>HNMT</b>, the only brain pathway for histamine inactivation, prolongs histamine in the extracellular space.')],
      steps: { ov: 'Histamine neurons are confined to the tuberomammillary nucleus of the posterior hypothalamus (~64,000 in humans) but project everywhere. They fire only during wakefulness (≈ 2–4 Hz) and are silent in NREM and REM sleep: the wake-promoting system.', syn: '<b>Histidine decarboxylase</b> (HDC; PLP) converts histidine (taken up by LAT1/SNAT) directly to histamine in one step.', pack: '<b>VMAT2</b> (the same transporter as for monoamines) packages histamine into vesicles.', rel: 'Release from varicosities, with presynaptic <b>H3</b> autoreceptors (Gi/o) providing negative feedback on both synthesis and release.', rec: 'H1 (Gq, excitatory: wakefulness), H2 (Gs), H3 (inhibitory auto- and heteroreceptor on many transmitter terminals), H4 (immune cells). All metabotropic and slow.', up: 'There is no selective high-affinity reuptake transporter for histamine; extracellular levels are cleared by diffusion and uptake into astrocytes (OCT3/PMAT).', deg: '<b>Histamine N-methyltransferase</b> (HNMT, cytosolic) methylates histamine; MAO-B then oxidises tele-methylhistamine. No extracellular enzyme exists.', loop: 'H3 autoreceptors couple release to the histamine level; orexin neurons excite the histamine neurons to sustain wakefulness.', d1: 1, d2: 2 },
      clin: '<b>Clinical.</b> Sedation by H1 antagonists, narcolepsy (pitolisant, loss of orexin), allergy and itch (peripheral H1), gastric acid (H2 blockers: ranitidine, famotidine), motion sickness, obesity (antipsychotic-induced H1 weight gain).'
    },
    pep: {
      name: 'Neuropeptide (substance P / enkephalin)', enz: 'Peptidases', col: '#ffa0c0', sp: { col: '#ffa0c0', sym: 'Pep' }, Q: 0.02, kd: 0.05, kdeg: 0.08, Vup: 0, Km: 1, ec50: 0.002, tau: 5, rk: 'gpcr', rkn: 'NK1 (Gq); μ/δ/κ opioid (Gi/o)', syn: 0.02, load: 0.1, cdeg: 0.0, pr: 0.5, recDeg: 0, recUp: 0, rate: 5, win: 40, speed: 3, dense: true,
      chain: [['Prepropeptide (ER)', 'Golgi, PCs cleave', 'Peptide in DCV']], vt: 'No transporter: made in soma, packaged in Golgi', up: 'No reuptake', upAt: 'none', deg: 'Extracellular peptidases (neprilysin, ACE, aminopeptidases)', degAt: 'cleft', astro: false, recText: 'NK1 (Gq) for substance P; μ, δ, κ (Gi/o) for enkephalins/endorphins/dynorphin',
      drugs: [D('thi', 'Thiorphan (neprilysin inhibitor)', { deg: 0.1 }, '<b>Thiorphan</b> (and racecadotril) inhibits neprilysin ("enkephalinase"): enkephalins persist, prolonging analgesia.'), D('nal', 'Naloxone (opioid antagonist)', { post: 0.05 }, '<b>Naloxone</b> blocks μ, δ, κ opioid receptors competitively: reverses opioid overdose, and removes the effect of endogenous opioids.'), D('bot', 'Botulinum toxin', { rel: 0.02 }, '<b>Botulinum toxin</b> blocks regulated exocytosis of dense-core vesicles, including release of substance P and CGRP (basis for its use in chronic migraine).'), D('cap', 'Capsaicin (depletes substance P stores)', { load: 0.1, rel: 2 }, '<b>Capsaicin</b> (TRPV1 agonist) evokes massive release from nociceptor terminals, then depletes substance P/CGRP: lasting analgesia from capsaicin patches.')],
      steps: { ov: 'Peptides (3–40 amino acids; substance P, enkephalins, β-endorphin, dynorphin, oxytocin, CGRP, NPY, orexin, VIP) are slow, potent (nM-pM) neuromodulators, often co-released with a classical transmitter.', syn: 'Unlike small molecules, peptides are synthesised in the <b>soma</b> as large preprohormones on ER ribosomes, cleaved in the Golgi/TGN by prohormone convertases (PC1/2) and carboxypeptidase E, and packaged into <b>dense-core vesicles</b> (80–120 nm). Synthesis is slow (hours).', pack: 'DCVs are transported down the axon by <b>kinesin</b> (anterograde, on microtubules) to varicosities and terminals. There is no local re-synthesis: the stores deplete with intense stimulation and must be replaced from the soma (slow refill here).', rel: 'DCV exocytosis needs a larger, more prolonged Ca²⁺ rise (global, ~µM, away from channels) than small vesicles: it requires repetitive high-frequency firing (>10–20 Hz). Try 5 Hz versus 40 Hz: little peptide is released at low rate.', rec: 'Peptides act on GPCRs at nM concentrations (EC₅₀ ≈ 2 nM here), often extrasynaptically by volume transmission (up to 100s of µm). Responses last seconds to minutes.', up: 'No reuptake transporters exist for peptides.', deg: 'Signalling ends by diffusion and <b>peptidases</b> (neprilysin, ACE, aminopeptidase N) over tens of seconds (t½ ≈ 10 s here), so peptide action is long-lasting.', loop: 'Replenishment requires new synthesis and axonal transport; the peptide system therefore supports sustained modulation rather than precise timing. Co-released fast transmitter (e.g. glutamate with substance P) signals first.', d1: 0, d2: 1 },
      clin: '<b>Clinical.</b> Opioid analgesia and overdose (naloxone), neurokinin-1 antagonists (aprepitant, antiemetic), CGRP antibodies for migraine, oxytocin (labour, bonding), orexin loss in narcolepsy type 1, NPY in appetite/anxiety.'
    },
    ecb: {
      name: 'Endocannabinoid (2-AG, retrograde)', enz: 'MAGL', col: '#c8e060', sp: { col: '#c8e060', sym: '2-AG' }, Q: 3, kd: 0.5, kdeg: 0.4, Vup: 0.3, Km: 1, ec50: 0.3, tau: 1, rk: 'gpcr', rkn: 'CB1 (Gi/o, presynaptic), CB2', syn: 0.6, load: 0, cdeg: 0, pr: 0, recDeg: 0, recUp: 0, rate: 10, win: 20, speed: 1.5, retro: true,
      chain: [['PIP₂ → DAG', 'DAGLα (Ca²⁺)', '2-AG']], vt: 'Not vesicular: made on demand in the membrane', up: 'Passive uptake / transport', upAt: 'none', deg: 'MAGL (2-AG, presynaptic) · FAAH (anandamide, postsynaptic)', degAt: 'pre', astro: false, recText: 'CB1 (Gi/o; presynaptic, most abundant GPCR in the brain), CB2',
      drugs: [D('thc', 'THC (CB1 agonist)', { thc: 1 }, '<b>Δ⁹-THC</b> directly activates CB1 receptors tonically at all terminals (partial agonist): global suppression of release, impairing memory and coordination. It also blocks the synapse-specific signal of 2-AG.'), D('jzl', 'JZL184 (MAGL inhibitor)', { deg: 0.1 }, '<b>MAGL inhibitors</b> (JZL184) raise and prolong 2-AG, so each depolarisation produces a deeper, longer suppression of release.'), D('urb', 'URB597 (FAAH inhibitor)', { deg: 0.4 }, '<b>FAAH inhibitors</b> (URB597) raise anandamide levels (the other endocannabinoid), prolonging signalling with fewer psychotropic effects than THC.'), D('rim', 'Rimonabant (CB1 antagonist)', { post: 0.05 }, '<b>Rimonabant</b> (CB1 inverse agonist, withdrawn for depression/anxiety) removes the retrograde brake; release is disinhibited.')],
      steps: { ov: 'The brain\'s <b>retrograde messengers</b>: a postsynaptic neuron synthesises 2-arachidonoylglycerol (2-AG) or anandamide <i>on demand</i> and signals backwards to presynaptic CB1 receptors to reduce release (DSI/DSE, mGluR-LTD). Stimulation here is postsynaptic depolarisation/Ca²⁺.', syn: 'Postsynaptic Ca²⁺ rise (via Cav channels or NMDARs) and/or Gq-coupled mGluR1/5 and M1 activate <b>PLCβ</b>, making DAG; <b>DAGLα</b> (Ca²⁺-sensitive) hydrolyses DAG to <b>2-AG</b>. Anandamide is made from NAPE by NAPE-PLD.', pack: 'There is no vesicular packaging: lipids are lipophilic and are synthesised directly in the membrane when needed, then diffuse (probably with carrier help).', rel: 'Because 2-AG is not stored, there is no quantal release. 2-AG production tracks the postsynaptic Ca²⁺ integral (here the drive from the firing rate). Messenger travels <b>backwards</b> across the cleft (up).', rec: '<b>CB1</b> (Gi/o) on presynaptic terminals (mainly GABAergic CCK basket cells and glutamatergic terminals) inhibits Cav2 channels and adenylyl cyclase, reducing release probability: a short-term depression (≈ 10 s) that can induce LTD.', up: 'Cellular uptake is poorly defined (possible carriers; FABP). Clearance relies mostly on enzymatic hydrolysis.', deg: '<b>MAGL</b> (presynaptic; ~85 % of 2-AG hydrolysis) to arachidonic acid + glycerol; <b>FAAH</b> (postsynaptic) degrades anandamide to arachidonic acid + ethanolamine.', loop: 'Net effect: active synapses release less transmitter onto the stimulated cell (negative feedback; also heterosynaptic spread). The suppression index below shows the reduction in presynaptic release.', d1: 0, d2: 1 },
      clin: '<b>Clinical.</b> Cannabis (THC) effects on memory, motor control, appetite (CB1); dronabinol and cannabidiol (Epidiolex) for seizures (Dravet, LGS); nabilone for chemotherapy nausea; rimonabant\'s psychiatric adverse effects; FAAH/MAGL inhibitors investigated for pain and anxiety.'
    },
    no: {
      name: 'Nitric oxide (gasotransmitter)', enz: 'O₂ / haem', col: '#7cffc9', sp: { col: '#7cffc9', sym: 'NO' }, Q: 0.4, kd: 0.2, kdeg: 0.15, Vup: 0, Km: 1, ec50: 0.05, tau: 4, rk: 'gpcr', rkn: 'Soluble guanylyl cyclase → cGMP → PKG', syn: 0.5, load: 0, cdeg: 0, pr: 0, recDeg: 0, recUp: 0, rate: 20, win: 25, speed: 2, retro: true,
      chain: [['L-Arginine + O₂', 'nNOS (Ca²⁺/CaM)', 'NO + L-citrulline']], vt: 'Not stored: diffuses freely', up: 'No transporter', upAt: 'none', deg: 'Reaction with O₂, haem, superoxide (t½ ≈ 5 s)', degAt: 'pre', astro: false, recText: 'sGC (soluble guanylyl cyclase) → cGMP → PKG, PDE5',
      drugs: [D('nam', 'L-NAME (NOS inhibitor)', { syn: 0.05 }, '<b>L-NAME</b> and L-NMMA are arginine analogues that inhibit nitric oxide synthase: no NO signal, impairs NMDAR-dependent LTP in some preparations and raises blood pressure.'), D('sil', 'Sildenafil (blocks PDE5)', { pdec: 4 }, '<b>Sildenafil</b> inhibits PDE5 so cGMP persists: prolongs the NO response (vasodilation; erectile dysfunction, pulmonary hypertension).'), D('odq', 'ODQ (blocks soluble guanylyl cyclase)', { post: 0.05 }, '<b>ODQ</b> oxidises the haem of sGC, so NO cannot raise cGMP: the downstream response is abolished although NO is still made.')],
      steps: { ov: 'A gaseous, short-lived intercellular messenger: made by nNOS in postsynaptic spines or dendrites when NMDAR Ca²⁺ entry activates calmodulin; it diffuses freely in all directions (≈ 100–200 µm radius) to nearby cells and presynaptic terminals: a retrograde messenger in LTP and a vasodilator (endothelial NO).', syn: '<b>nNOS</b> (NOS1, docked to PSD-95 near NMDARs) is activated by Ca²⁺/calmodulin and converts <b>L-arginine + O₂ → NO + L-citrulline</b>, using NADPH, FAD, FMN and BH₄.', pack: 'NO cannot be stored in vesicles (it freely crosses membranes): its supply is controlled purely by on-demand synthesis, tied to Ca²⁺ entry.', rel: 'There is no release step. NO diffuses out of the cell where it is made; production rises with postsynaptic Ca²⁺ (here the firing-rate drive).', rec: 'The main receptor is <b>soluble guanylyl cyclase</b> (a haem protein): NO binds Fe²⁺ in its haem, boosting cGMP production ≈ 200-fold; cGMP activates <b>PKG</b>, CNG channels and PDEs. Slow response (cGMP, seconds).', up: 'There is no uptake transporter.', deg: 'NO is scavenged by O₂ (→ nitrite), haem of haemoglobin (RBC) and superoxide (→ peroxynitrite, toxic): half-life ≈ 5 s in tissue. cGMP is hydrolysed by <b>PDE5</b> and other PDEs.', loop: 'In the hippocampus NO acts back on the presynaptic terminal (promoting release) in some forms of LTP; in blood vessels it relaxes smooth muscle.', d1: 0, d2: 1 },
      clin: '<b>Clinical.</b> Erectile dysfunction and pulmonary hypertension (PDE5 inhibitors), angina (nitroglycerine releases NO), NO overproduction in stroke (nNOS, peroxynitrite damage), septic shock (iNOS), NO in nociception and migraine.'
    }
  };
  const TXKEYS = ['ach', 'glu', 'gaba', 'da', 'ne', 'ht', 'his', 'pep', 'ecb', 'no'];

  CELL.register({
    id: 'transmitters', group: 'Receptors and transmitters', title: 'Neurotransmitter life cycles and drugs', level: 'core',
    summary: 'Pick a transmitter and follow its full life cycle: synthesis enzymes, vesicular transporter, release, receptors, reuptake transporters and degradation, with a live kinetic model and drug toggles (SSRIs, cocaine, amphetamine, MAOIs, reserpine, L-DOPA, AChE inhibitors).',
    refs: ['Kandel 6e ch.15', 'Purves 6e ch.6', 'Bear 4e ch.6', 'Cooper, Bloom & Roth, Biochemical Basis of Neuropharmacology'],
    build(ctx) {
      const { g, ui, draw, util } = ctx, clamp = util.clamp, fmt = util.fmt, lerp = util.lerp, rnd = util.rand;
      const S = { tx: 'da', rate: 5, stim: true, speed: 0.6, focus: null, drugs: {} };
      let m = null, Cyt = 0.5, Ves = 0.7, Cl = 0, Post = 0, tb = 0, nextSpike = 0.2, drive = 0, spikes = 0, pk = 0, ecb = 0, flashRel = 0, relAcc = 0, upAcc = 0, degAcc = 0, glia = 0, chainFlash = 0;
      const tx = () => TX[S.tx], parts = [];
      const fx = () => { const o = { syn: 1, load: 1, rel: 1, up: 1, deg: 1, cdeg: 1, rev: 0, post: 1, pdec: 1, thc: 0 }; const T = tx(); T.drugs.forEach(d => { if (S.drugs[d.id]) for (const k in d.fx) { if (k === 'rev' || k === 'thc') o[k] += d.fx[k]; else o[k] *= d.fx[k]; } }); return o; };
      const plots = {
        cl: ctx.plot({ title: 'Extracellular transmitter', series: [{ key: 'cl', label: 'log₁₀ conc.', col: '#39e1ff', w: 2 }], win: 4, xUnit: 's', yUnit: 'log₁₀ µM', yMin: -3, yMax: 3.5 }),
        st: ctx.plot({ title: 'Terminal stores', series: [{ key: 'ves', label: 'Vesicular %', col: '#ffe066' }, { key: 'cyt', label: 'Cytosolic %', col: '#ff9a7a' }], win: 4, xUnit: 's', yUnit: '% of capacity', yMin: 0, yMax: 110 }),
        po: ctx.plot({ title: 'Postsynaptic response', series: [{ key: 'po', label: 'Response %', col: '#5aff9a', w: 2 }], win: 4, xUnit: 's', yUnit: '% max', yMin: 0, yMax: 100 })
      };
      function reset(equil) {
        m = tx(); Cyt = 0.5; Ves = 0.7; Cl = 0; Post = 0; tb = 0; nextSpike = 0.3; drive = 0; spikes = 0; pk = 0; ecb = 0; glia = 0; for (const k in plots) plots[k].clear(); parts.length = 0;
        const T = m; plots.cl.set('yMin', Math.floor(Math.log10(T.ec50) - 3.2)); plots.cl.set('yMax', Math.ceil(Math.log10(T.Q) + 0.7)); for (const k in plots) plots[k].set('win', T.win);
        plots.st.set('title', T.retro ? (T.sp.sym === 'NO' ? 'Synthesis drive and NO' : 'Postsynaptic synthesis pool') : T.dense ? 'Dense-core vesicle and soma supply' : 'Terminal stores'); plots.st.set('yMax', 110);
        sSp.set(T.speed, true); S.speed = T.speed; sRate.set(T.rate, true); S.rate = T.rate;
        if (equil !== false) ff(60, true);
      }
      /* kinetic step (s) */
      function kstep(h) {
        const T = m, F = fx(), qs = T.qs || 1, Q = T.Q;
        // spikes
        if (S.stim && tb >= nextSpike) { nextSpike += 1 / S.rate; if (nextSpike < tb) nextSpike = tb + 1 / S.rate; spikes++; onSpike(F); }
        drive *= Math.exp(-h / (T.dense ? 0.6 : 0.3));
        // synthesis, loading, cytosolic degradation
        const syn = T.syn * F.syn * (1 - Cyt / 1.2); const loadF = T.load * F.load * Cyt * (1 - Ves / 1.4), cd = T.cdeg * F.cdeg * Cyt;
        if (T.retro) {
          // postsynaptic on-demand synthesis (2-AG or NO): production proportional to Ca2+ drive
          const prod = T.syn * F.syn * drive / (drive + 3); ecb += (prod * 6 - ecb * 0.2) * h; const e = clamp(ecb, 0, 1.4); Cyt = clamp(e / 1.4, 0, 1);
          Cl += prod * Q * 0.5 * h * 6 * (T.sp.sym === 'NO' ? 0.6 : 1) + F.thc * 0.6 * h * 1;
          Cyt = clamp(Cyt, 0, 1.3);
        } else {
          Cyt = clamp(Cyt + (syn - loadF - cd + (F.rev > 0 ? 0 : 0) - F.rev * Cyt * 0.5) * h, 0, 1.3); Ves = clamp(Ves + loadF * h, 0, 1.4);
          if (T.dense) Ves = clamp(Ves + 0.004 * F.syn * (1 - Ves / 1.4) * h * (F.load > 0.5 ? 1 : 0.2), 0, 1.4);
          if (F.rev > 0) Cl += Q * qs * F.rev * Cyt * 0.5 * h * 3 / 8;
        }
        // cleft clearance
        const upq = T.Vup * F.up * Cl / (T.Km + Cl); let loss = Math.exp(-(T.kd + T.kdeg * F.deg) * h); const Cb = Cl; Cl = Math.max(0, Cl * loss - upq * h * (T.upAt === 'none' ? 0 : 1)); void Cb;
        if (!T.retro && T.recUp > 0) Cyt = clamp(Cyt + upq * h / (Q * qs) * T.recUp * (T.upAt === 'astro' ? 0.4 : 1), 0, 1.3);
        if (T.recDeg > 0) Cyt = clamp(Cyt + Cb * (1 - loss) / (Q * qs) * T.recDeg * 0.3, 0, 1.3);
        if (T.upAt === 'astro') glia = clamp(glia + upq * h / (Q * qs) * 0.4 - glia * 0.3 * h, 0, 1.5);
        relAcc += 0; upAcc += upq / (Q * qs) * h; degAcc += Cb * (1 - loss) / (Q * qs);
        // receptor response with kinetics
        const eff = Cl + F.thc * 0.0; const tgt = (eff * F.post) / (eff * F.post + T.ec50) * (F.post > 0.5 ? 1 : 1); Post += (tgt - Post) * (1 - Math.exp(-h / (T.tau * F.pdec))); tb += h; if (Cl > pk) pk = Cl;
      }
      function onSpike(F) {
        const T = m; drive += 1;
        if (T.retro) return;
        let pr = T.pr * F.rel; if (T.dense) pr *= 1 / (1 + Math.exp(-(drive - 6) / 1.8)); const ecbSup = (S.tx !== 'ecb') ? 1 : 1; void ecbSup;
        const a = Ves * pr; Ves -= a; Cl += T.Q * (T.qs || 1) * a; flashRel = 1; relAcc += a;
      }
      const Q = T => T.Q;
      function ff(sec, quiet, off) { const sv = S.stim; if (off || quiet) S.stim = false; let n = 0, h = 0.005; for (let t = 0; t < sec; t += h) { kstep(h); if (++n % 40 === 0 && !quiet) push(); } if (quiet) { tb = 0; nextSpike = 0.3; spikes = 0; pk = 0; drive = 0; } S.stim = sv; if (!quiet) push(); }
      function push() { const T = m; plots.cl.push(tb, { cl: Math.log10(Math.max(Cl, 1e-4)) }); plots.st.push(tb, { ves: T.retro ? 0 : Ves / 1.4 * 100, cyt: Cyt * 100 }); plots.po.push(tb, { po: Post * 100 }); }
      let pushT = 0;
      function advance(sec) { let left = sec, n = 0; const h = 0.0005; while (left > 1e-9 && n++ < 200) { const hh = Math.min(h, left); left -= hh; kstep(hh); pushT += hh; if (pushT >= m.win / 500) { pushT = 0; push(); } } }

      /* ---- controls ---- */
      const selTx = ui.select('Transmitter', TXKEYS.map(k => [k, TX[k].name]), S.tx, v => setTx(v));
      const sRate = ui.slider('Firing rate', 0.5, 100, 0.5, S.rate, v => { S.rate = v; }, 'Hz');
      ui.button('Single spike', () => { const was = S.stim; nextSpike = tb; S.stim = true; kstep(0.0005); nextSpike = tb + 1 / S.rate; S.stim = was; });
      ui.button('Burst ×10 @ 50 Hz', () => { for (let i = 0; i < 10; i++) bursts.push(tb + 0.02 * i); });
      const tStim = ui.toggle('Stimulation on', true, v => { S.stim = v; });
      const drugT = []; for (let i = 0; i < 6; i++) { const idx = i; drugT.push(ui.toggle('Drug ' + (i + 1), false, v => { const d = m.drugs[idx]; if (d) { S.drugs[d.id] = v; } })); }
      ui.button('Skip ahead 30 s', () => { ff(30); });
      ui.button('Reset', () => { S.drugs = {}; drugT.forEach(t => t.set(false, true)); reset(); });
      const sSp = ui.slider('Time compression', 0.05, 8, 0.05, S.speed, v => { S.speed = v; }, 's/s');
      const rC = ui.readout('Peak cleft conc.'), rV = ui.readout('Vesicle fill'), rY = ui.readout('Cytosolic pool'), rP = ui.readout('Receptor response'), rS = ui.readout('Spikes / rate');
      const bursts = [];
      let stepsC = null;
      function setTx(id) {
        S.tx = id; selTx.set(id, true); S.drugs = {}; m = tx(); const T = m;
        drugT.forEach((t, i) => { const d = T.drugs[i]; hideRow(t, !!d); if (d) { t.el.textContent = d.label; t.set(false, true); } });
        reset(); ctx.text('<p><b>' + T.name + '.</b> ' + T.steps.ov + '</p><p><b>Receptors:</b> ' + T.recText + '.</p><p class="eq">dCleft/dt = Q·release − (k<sub>diff</sub> + k<sub>enzyme</sub>)·C − V<sub>max</sub>·C/(K<sub>m</sub> + C)</p><p>Per spike a fraction p of the vesicular pool is released (p ≈ ' + T.pr + ' here), raising the cleft concentration by Q·p·fill; clearance (diffusion, enzyme, transporter uptake) then returns it to baseline. Cytosolic transmitter is made by the synthesis enzyme(s), loaded into vesicles by ' + T.vt + ', and a fraction of reuptake recycles. Drugs act by scaling these steps.</p><div class="clin">' + T.clin + '</div>');
        renderSteps();
      }
      const FOC = ['ov', 'syn', 'pack', 'rel', 'rec', 'up', 'deg', 'loop'], FT = { ov: 'Overview and cell biology', syn: 'Synthesis: precursors and enzymes', pack: 'Vesicular packaging', rel: 'Calcium-triggered release', rec: 'Receptors and the postsynaptic response', up: 'Reuptake', deg: 'Enzymatic degradation', loop: 'Recycling and feedback' };
      function renderSteps() {
        const lis = document.querySelectorAll('#clSt li'); if (!lis.length) return; const T = tx();
        FOC.forEach((k, i) => { const li = lis[i]; if (!li) return; const d = li.querySelector('.d'); if (d) d.innerHTML = T.steps[k]; });
        [8, 9].forEach((si, j) => { const li = lis[si]; if (!li) return; const dr = T.drugs[T.steps['d' + (j + 1)]] || T.drugs[j], d = li.querySelector('.d'), b = li.querySelector('b'); if (d && dr) d.innerHTML = dr.txt + ' (Toggle the drug in the controls; "Skip ahead" shows the steady state.)'; if (b && dr) b.textContent = 'Drug: ' + dr.label.split(' (')[0]; });
        const li = lis[10]; if (li) { const d = li.querySelector('.d'); if (d) d.innerHTML = T.clin; }
      }
      const drugStep = j => { const T = tx(), dr = T.drugs[T.steps['d' + j]]; S.drugs = {}; drugT.forEach(t => t.set(false, true)); if (dr) { S.drugs[dr.id] = true; const idx = T.drugs.indexOf(dr); drugT[idx].set(true, true); } S.focus = null; reset(false); ff(35, false, true); tb = 0; plots.cl.clear(); plots.st.clear(); plots.po.clear(); spikes = 0; pk = 0; nextSpike = 0.3; };
      const focusStep = f => () => { S.focus = f; if (f === 'rel' || f === 'rec' || f === 'up' || f === 'deg') { S.stim = true; tStim.set(true, true); } if (f === 'rel') { S.rate = Math.max(S.rate, m.dense ? 40 : S.rate); sRate.set(S.rate, true); } else if (f === 'ov') { reset(); S.drugs = {}; drugT.forEach(t => t.set(false, true)); } chainFlash = 1; };
      const stepDefs = FOC.map(k => ({ t: FT[k], d: '', enter: focusStep(k) }));
      stepDefs.push({ t: 'Drug 1', d: '', enter() { drugStep(1); } }, { t: 'Drug 2', d: '', enter() { drugStep(2); } }, { t: 'Clinical correlates', d: '', enter() { S.focus = null; S.drugs = {}; drugT.forEach(t => t.set(false, true)); } });
      m = tx();
      stepsC = ctx.steps(stepDefs);
      setTx('da');

      /* ---- scene ---- */
      const cp = []; for (let i = 0; i < 40; i++) cp.push({ x: Math.random(), y: Math.random(), vx: rnd(-1, 1), vy: rnd(-1, 1) });
      const pool = []; for (let i = 0; i < 14; i++) pool.push({ x: Math.random(), y: Math.random(), vx: rnd(-1, 1), vy: rnd(-1, 1) });
      let L = null, cleftFrac = 0;
      function layout() {
        const W = ctx.W(), H = ctx.H(), mob = W < 520, tall = H >= 560, sceneH = Math.round(clamp(H * (tall ? 0.58 : 0.62), 250, 520)), px = 8, pw = W - 16, y0 = sceneH + 6, avail = H - y0 - 6; let rects;
        if (tall) { const w3 = Math.round((pw - 12) / 3); rects = { cl: [px, y0, w3, avail], st: [px + w3 + 6, y0, w3, avail], po: [px + 2 * w3 + 12, y0, pw - 2 * w3 - 12, avail] }; } else { const w2 = Math.round((pw - 6) / 2); rects = { cl: [px, y0, w2, avail], st: [px + w2 + 6, y0, pw - w2 - 6, avail], po: null }; }
        const astro = m.astro, x0 = 10, x1 = astro ? W * (mob ? 0.7 : 0.74) : W - 10, pre = Math.round(sceneH * 0.36), ym = Math.round(sceneH * 0.66);
        L = { W, H, mob, tall, sceneH, rects, astro, x0, x1, cx: (x0 + x1) / 2, pre, ym, yc: ym + 17, key: W + 'x' + H + S.tx, rx: (x0 + x1) / 2 + (x1 - x0) * 0.1 };
      }
      function ring(x, y, r, t) { g.save(); g.strokeStyle = '#ffd24a'; g.lineWidth = 2.2; g.globalAlpha = 0.55 + 0.4 * Math.sin(t * 6); g.beginPath(); g.arc(x, y, r + Math.sin(t * 6) * 2, 0, TAU); g.stroke(); g.restore(); }
      const pillT = (text, x, y, col, o = {}) => draw.label(g, text, x, y, Object.assign({ size: L.mob ? 9 : 10, bold: true, col, bg: true, align: 'center' }, o));
      const blobT = (x, y, w, h, col, text) => { g.save(); g.fillStyle = col; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; draw.roundRect(g, x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.38); g.fill(); g.stroke(); g.restore(); if (text) draw.label(g, text, x, y, { size: 9, bold: true, col: '#04141c' }); };
      function drawScene(t) {
        const T = m, W = L.W, sH = L.sceneH, F = fx(), mob = L.mob, retro = !!T.retro, focus = S.focus, col = T.col, spc = T.sp;
        const pre = L.pre, ym = L.ym, TH = 34, x0 = L.x0, x1 = L.x1, w = x1 - x0;
        // presynaptic terminal
        g.save(); g.fillStyle = 'rgba(120,80,180,.14)'; g.strokeStyle = 'rgba(180,140,255,.45)'; g.lineWidth = 2; draw.roundRect(g, x0, 6, w, pre - 6, 22); g.fill(); g.stroke(); g.restore();
        draw.label(g, 'PRESYNAPTIC TERMINAL', x0 + 14, 18, { size: 9, align: 'left', col: '#b9a2ff', mono: true, alpha: 0.85 });
        // synthesis chain
        const chain = T.chain.map(c => c[0] + ' —' + c[1] + '→ ' + c[2]).join('   ·   '), cyPos = retro ? sH - 56 : (mob && T.chain.length > 1 ? 40 : 36), cfs = mob ? 9 : 10.5;
        const chainText = mob && T.chain.length > 1 ? T.chain.map(c => c[1] + ': ' + c[0] + '→' + c[2]).join('\n') : chain;
        if (retro) { g.save(); g.fillStyle = 'rgba(80,120,160,.12)'; g.strokeStyle = 'rgba(90,216,255,.35)'; draw.roundRect(g, x0, ym + TH + 6, w, sH - ym - TH - 10, 18); g.fill(); g.stroke(); g.restore(); draw.label(g, 'POSTSYNAPTIC SPINE / DENDRITE', x0 + 14, sH - 14, { size: 9, align: 'left', col: '#7fb2c4', mono: true, alpha: 0.9 }); }
        draw.label(g, chainText, L.cx, cyPos, { size: cfs, col: focus === 'syn' ? '#ffd24a' : '#ffdca8', bold: focus === 'syn', bg: true });
        if (focus === 'syn') ring(L.cx, cyPos, Math.min(60, w * 0.18), t);
        // vesicles
        const nV = T.dense ? 4 : 6, vy = mob ? pre - 24 : pre - 56;
        if (!retro) {
          const fill = clamp(Ves / 1.4 * 1.25, 0, 1);
          for (let i = 0; i < nV; i++) { const vx = x0 + w * (0.16 + i * (0.5 / (nV - 1))), r = T.dense ? 10 : 8; draw.vesicle(g, vx, vy + Math.sin(t * 1.1 + i) * 2, r, T.col, { dots: Math.round(fill * (T.dense ? 6 : 5)), t, fillAlpha: 0.15 + fill * 0.35 }); if (T.dense) { g.fillStyle = 'rgba(20,20,30,.85)'; g.beginPath(); g.arc(vx, vy + Math.sin(t * 1.1 + i) * 2, 3, 0, TAU); g.fill(); } }
          pillT(T.vt.split(' (')[0].length > 26 ? 'DCV' : T.vt.split(' (')[0], x0 + w * 0.16, vy + 24, focus === 'pack' ? '#ffd24a' : '#bdf0c0'); if (focus === 'pack') ring(x0 + w * 0.4, vy, 40, t);
          // docked vesicle and Ca channel
          const rx = L.rx; g.save(); g.globalAlpha = 0.7 + 0.3 * flashRel; draw.vesicle(g, rx, pre - 14, T.dense ? 9 : 8, T.col, { dots: Math.round(fill * 5), t, fillAlpha: 0.3 + 0.5 * flashRel }); g.restore(); if (flashRel > 0) { g.save(); g.globalAlpha = flashRel * 0.6; const gr = g.createRadialGradient(rx, pre, 2, rx, pre, 44); gr.addColorStop(0, T.col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(rx - 44, pre - 44, 88, 88); g.restore(); }
          g.save(); g.translate(rx + 44, pre); g.scale(1, -1); draw.channel(g, 0, 0, 'cav', 'open', t, { th: 6, scale: 0.8, gate: clamp(flashRel * 1.5, 0, 1) }); g.restore(); pillT('Cav2', rx + 44, pre - 30, '#7cffc9'); if (focus === 'rel') { ring(rx, pre - 10, 22, t); }
        }
        // presynaptic membrane line
        g.save(); g.strokeStyle = '#3f6f84'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + 18, pre); g.lineTo(x1 - 18, pre); g.stroke(); g.restore();
        // uptake transporter on terminal membrane
        const upX = x0 + w * 0.88;
        if (T.upAt === 'pre') { blobT(upX, pre + 2, 34, 18, '#e0a050', T.up.split(' ')[0]); pillT(T.up.split(' (')[0], upX, pre - 22, focus === 'up' ? '#ffd24a' : '#ffdca8'); if (focus === 'up') ring(upX, pre + 2, 26, t); }
        // cleft
        draw.label(g, 'SYNAPTIC CLEFT', x1 - 10, pre + 16, { size: 9, align: 'right', col: '#5ad8ff', mono: true, alpha: 0.75 });
        const frac = clamp((Math.log10(Math.max(Cl, 1e-9) / T.ec50) + 1.5) / 3.5, 0, 1), nvis = Math.round(frac * 40); cleftFrac = frac;
        for (let i = 0; i < nvis; i++) { const q = cp[i]; draw.ion(g, x0 + 10 + q.x * (w - 20), pre + 10 + q.y * (ym - pre - 36), spc, 5.2); }
        // degrading enzyme
        if (T.degAt === 'cleft') { const ex = L.cx + w * 0.1; blobT(ex, ym - 14, 66, 17, '#e0885a', T.enz); if (focus === 'deg') { ring(ex, ym - 14, 40, t); } }
        // astrocyte
        if (L.astro) {
          const ax0 = x1 + 14; g.save(); g.fillStyle = 'rgba(120,200,160,.12)'; g.strokeStyle = 'rgba(120,220,180,.5)'; g.lineWidth = 2; draw.roundRect(g, ax0, pre - 14, W - ax0 - 6, ym + TH + 44 - pre, 26); g.fill(); g.stroke(); g.restore();
          draw.label(g, 'ASTROCYTE', (ax0 + W - 6) / 2, pre - 2, { size: 9, col: '#7cffc9', mono: true }); const ay = pre + 40; const lbl = T.upAt === 'astro' ? T.up.split(' (')[0] : T.up.split(' (')[0].split(' ')[0];
          if (T.upAt === 'astro') blobT(ax0 + 6, ay, 50, 18, '#e0a050', lbl.slice(0, 8)); if (T.upAt === 'astro' && focus === 'up') ring(ax0 + 4, ay, 24, t);
          if (T.upAt === 'astro') { const gl = S.tx === 'glu'; draw.label(g, gl ? 'Glu → Gln' : '', (ax0 + W - 6) / 2 + 6, ay + 30, { size: 10, col: '#ffe066', bold: true, bg: true }); if (gl) { blobT((ax0 + W - 6) / 2 + 6, ay + 56, 54, 18, '#7ac0a0', 'GS'); draw.label(g, 'Gln → neuron\n(SNAT)', (ax0 + W - 6) / 2 + 4, ay + 92, { size: 9, col: '#7cffc9', mono: true }); const ga = clamp(glia, 0, 1); for (let i = 0; i < Math.round(ga * 6); i++) draw.ion(g, ax0 + 16 + i * 8, ay + 118, 'glu', 4); if (focus === 'deg' || focus === 'loop') ring((ax0 + W - 6) / 2 + 6, ay + 56, 28, t); } else { blobT((ax0 + W - 6) / 2 + 4, ay + 62, 74, 17, '#e0885a', T.enz); if (focus === 'deg' && T.degAt === 'astro') ring((ax0 + W - 6) / 2 + 6, ay + 62, 30, t); } }
          else if (T.degAt === 'astro') { blobT((ax0 + W - 6) / 2, ay + 44, 70, 17, '#e0885a', T.enz); if (focus === 'deg') ring((ax0 + W - 6) / 2, ay + 44, 36, t); }
        }
        if (T.degAt === 'pre' && !retro) { const dx = x0 + w * 0.8; blobT(dx, 62, 66, 17, '#e0885a', T.enz); pillT('cytosolic breakdown', dx, 82, '#ffdca8', { size: 9 }); if (focus === 'deg') ring(dx, 62, 42, t); }
        if (T.degAt === 'pre' && retro) { const dx = x0 + w * 0.82; blobT(dx, pre - 22, 60, 16, '#e0885a', T.enz); if (focus === 'deg') ring(dx, pre - 22, 38, t); }
        // cytosolic pool dots
        const nc = Math.round(clamp(Cyt, 0, 1.2) * 12); for (let i = 0; i < nc; i++) { const q = pool[i]; const ox = retro ? x0 : x0, py2 = retro ? ym + TH + 14 + q.y * (sH - ym - TH - 60) : 52 + q.y * 24; draw.ion(g, x0 + w * 0.5 + (q.x - 0.5) * w * 0.7, retro ? py2 : (T.chain.length ? 52 + q.y * (pre - 140) : 52), spc, 4); }
        // postsynaptic membrane and receptors
        const rk = T.rk, xs = [L.cx - w * 0.2, L.cx, L.cx + w * 0.2], gaps = xs.map(x => [x, 24]);
        draw.membrane(g, x0 - 10, ym, w + 20, TH, { t, gaps, shade: true, above: ym - pre - 4, below: sH - ym - TH });
        const op = clamp(Post, 0, 1);
        xs.forEach((x, i) => {
          if (rk === 'gpcr') draw.channel(g, x, L.yc, 'gpcr', 'inactive', t, { th: TH, scale: mob ? 0.8 : 1, act: op, diss: op > 0.5 ? (op - 0.5) * 2 : 0, bound: op > 0.2, ligand: T.sp });
          else draw.channel(g, x, L.yc, rk, 'closed', t, { th: TH, scale: mob ? 0.85 : 1.1, open: op, bound: op > 0.2, mg: 0, gly: rk === 'nmda' });
        });
        draw.label(g, T.rkn.length > (mob ? 30 : 60) ? T.rkn.split(',')[0] : T.rkn, L.cx, ym + TH + 36 * (mob ? 1 : 1.2) + (retro ? -8 : 12), { size: mob ? 9 : 10, bold: true, col: '#bdf0c0', bg: true });
        if (focus === 'rec') ring(L.cx, L.yc, 34, t);
        if (!retro) draw.label(g, 'POSTSYNAPTIC CELL', x0 + 14, sH - 10, { size: 9, align: 'left', col: '#7fb2c4', mono: true, alpha: 0.9 });
        // flowing particles: release (down / up), uptake, degradation
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.u += p.v * 0.016; if (p.u >= 1) { parts.splice(i, 1); continue; } const e = p.u * p.u * (3 - 2 * p.u); g.globalAlpha = p.fade ? 1 - p.u * 0.8 : 1; draw.ion(g, lerp(p.x0, p.x1, e), lerp(p.y0, p.y1, e), spc, p.r || 5.5); g.globalAlpha = 1; }
        // suppression index for endocannabinoids
        if (S.tx === 'ecb') { const sup = clamp(Post, 0, 1) * 0.8; draw.label(g, 'Presynaptic glutamate release: ' + Math.round((1 - sup) * 100) + '% of control', L.cx, 22 + (mob ? 22 : 0) + 10, { size: 10, bold: true, col: sup > 0.3 ? '#ff9a7a' : '#bdf0c0', bg: true }); }
        // status
        draw.label(g, T.name, 10, sH - 28, { size: mob ? 11 : 13, align: 'left', col: T.col, bold: true });
        const act = Object.keys(S.drugs).filter(k => S.drugs[k]).map(k => T.drugs.find(d => d.id === k)).filter(Boolean).map(d => d.label.split(' (')[0]).join(' + ');
        if (act) draw.label(g, act, 10, sH - 46, { size: mob ? 9.5 : 11, align: 'left', col: '#ff7a8a', bold: true, bg: true });
        draw.label(g, 't ' + fmt(tb, 1) + ' s  ·  ' + S.rate + ' Hz' + (S.stim ? '' : '  ·  stimulation off'), W - 10, sH - 10, { size: 10, align: 'right', col: '#7fb2c4', mono: true });
      }
      function spawnFlows(dt) {
        const T = m, w = L.x1 - L.x0, retro = !!T.retro, mx = 60; if (parts.length > mx) return;
        if (flashRel > 0.85 && !retro) { for (let i = 0; i < 6; i++) parts.push({ u: 0, v: rnd(0.6, 1.2), x0: L.rx + rnd(-8, 8), y0: L.pre - 6, x1: L.x0 + w * rnd(0.2, 0.8), y1: L.ym - 24 - rnd(0, 20), fade: false }); }
        const F2 = fx(), ur = clamp(cleftFrac * F2.up, 0, 1.2); upAcc = 0; if (T.upAt !== 'none' && !retro && ur > 0) { if (Math.random() < ur * dt * 14) { const tx2 = T.upAt === 'astro' ? L.x1 + 20 : L.x0 + w * 0.88, ty2 = T.upAt === 'astro' ? L.pre + 40 : L.pre - 6; parts.push({ u: 0, v: rnd(0.7, 1.1), x0: tx2 + rnd(-50, 50) * (T.upAt === 'astro' ? 0.2 : 1), y0: L.ym - 44 - rnd(0, 30), x1: tx2, y1: ty2, fade: true }); } }
        const dr = clamp(cleftFrac * Math.min(F2.deg, 1.2), 0, 1); degAcc = 0; if (dr > 0.02 && T.degAt === 'cleft') { if (Math.random() < dr * dt * 14) parts.push({ u: 0, v: rnd(0.8, 1.2), x0: L.cx + w * 0.1 + rnd(-30, 30), y0: L.ym - 50, x1: L.cx + w * 0.1, y1: L.ym - 14, fade: true }); }
        if (retro && Post > 0.02 && Math.random() < Post * dt * 6) parts.push({ u: 0, v: rnd(0.5, 0.9), x0: L.cx + rnd(-60, 60), y0: L.ym - 10, x1: L.x0 + w * rnd(0.2, 0.8), y1: L.pre + 14, fade: false, r: 5 });
        if (retro && Cl > T.Q * 0.02 && Math.random() < dt * 5) parts.push({ u: 0, v: rnd(0.5, 0.9), x0: L.cx + rnd(-60, 60), y0: L.ym - 10, x1: L.cx + rnd(-70, 70), y1: L.pre + 14, fade: false, r: 5 });
      }
      layout();
      return {
        frame(dt, t) {
          if (!L || L.key !== ctx.W() + 'x' + ctx.H() + S.tx) layout();
          if (bursts.length) { for (let i = bursts.length - 1; i >= 0; i--) if (tb >= bursts[i]) { bursts.splice(i, 1); onSpike(fx()); } }
          advance(Math.min(dt * S.speed, 0.3)); flashRel = Math.max(0, flashRel - dt * 3);
          cp.forEach(q => { q.x += q.vx * dt * 0.1; q.y += q.vy * dt * 0.1; if (q.x < 0 || q.x > 1) q.vx *= -1; if (q.y < 0 || q.y > 1) q.vy *= -1; q.x = clamp(q.x, 0, 1); q.y = clamp(q.y, 0, 1); q.vx = clamp(q.vx + rnd(-1, 1) * dt * 3, -1, 1); q.vy = clamp(q.vy + rnd(-1, 1) * dt * 3, -1, 1); });
          pool.forEach(q => { q.x += q.vx * dt * 0.1; q.y += q.vy * dt * 0.1; if (q.x < 0 || q.x > 1) q.vx *= -1; if (q.y < 0 || q.y > 1) q.vy *= -1; q.x = clamp(q.x, 0, 1); q.y = clamp(q.y, 0, 1); });
          spawnFlows(dt); drawScene(t); const R = L.rects; plots.cl.draw(g, ...R.cl); plots.st.draw(g, ...R.st); if (R.po) plots.po.draw(g, ...R.po);
          const T = m; rC.set(pk < 0.001 ? '–' : (pk >= 10 ? fmt(pk, 0) : pk >= 0.1 ? fmt(pk, 2) : pk.toExponential(1)) + ' µM'); rV.set(T.retro ? 'n/a (not stored)' : Math.round(Ves / 1.4 * 100) + ' % of max'); rY.set(Math.round(Cyt * 100) + ' %'); rP.set(Math.round(Post * 100) + ' % (τ ≈ ' + (T.tau < 0.01 ? fmt(T.tau * 1000, 0) + ' ms' : fmt(T.tau, 1) + ' s') + ')'); rS.set(spikes + ' / ' + (S.stim ? S.rate + ' Hz' : 'off'));
        },
        resize() { layout(); }
      };
    }
  });
})();
