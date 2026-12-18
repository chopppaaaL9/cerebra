// anat-tracts.js: thin, specific tract / nucleus meshes for pathway steps, plus a table that replaces broad structure ids
// (whole pons, cord, thalamus, cortex, lobes...) in pathway steps with the specific nucleus or fibre bundle.
Object.assign(window.R, {
  cst_corona: { n: 'Corticospinal fibres in the corona radiata', s: 'CST (corona)', a: 'Pyramidal fibres, centrum semiovale', c: 'wm',
    d: 'The fan of descending corticospinal axons between the precentral gyrus and the posterior limb of the internal capsule, drawn as a single bundle.',
    loc: 'From layer V of M1, premotor cortex, SMA and parietal cortex, converging through the corona radiata onto the posterior limb of the internal capsule.',
    fn: 'Carries voluntary motor commands (about 30% from M1, 30% from premotor and SMA, 40% from parietal cortex) toward the brainstem and cord.',
    conn: 'Layer V pyramidal cells (including Betz cells) → corona radiata → internal capsule, posterior limb → cerebral peduncle.',
    bs: 'MCA (deep branches) and lenticulostriate arteries in the capsule.', cl: 'Lesions here (lacunar or small deep infarct) cause contralateral spastic hemiparesis with a positive Babinski sign; the fibres are tightly packed in the capsule, so a small lesion gives a dense deficit.',
    ph: 'Roughly one million axons per pyramid; fibres from the hand area are the most heavily myelinated and fastest conducting.',
    rel: ['cst', 'corona', 'ic_post', 'ba4', 'pyramid'], sys: 'motor', emb: 'tel', ter: 'mca', nt: 'glu' },
  cst_pons: { n: 'Corticospinal fascicles in the basal pons', s: 'CST (pons)', a: 'Pontine corticospinal fibres', c: 'wm',
    d: 'The corticospinal tract as it is broken into several fascicles between the pontine nuclei in the base of the pons.',
    loc: 'Ventral pons, between the transverse pontocerebellar fibres and the pontine nuclei, continuing from the cerebral peduncle to the medullary pyramid.',
    fn: 'Carries upper motor neuron axons to the medulla and cord while corticopontine fibres peel off to the pontine nuclei.',
    conn: 'Cerebral peduncle (middle 3/5) → basal pons (scattered bundles) → medullary pyramid. Corticobulbar fibres leave to motor nuclei of CN V, VII.',
    bs: 'Paramedian and short circumferential pontine branches of the basilar artery.', cl: 'Basilar pontine infarct: contralateral hemiparesis (pure motor stroke); bilateral ventral pons lesions give locked-in syndrome with preserved vertical eye movements and consciousness.',
    ph: 'Because the tract is dispersed in the pons, small pontine lesions often cause partial weakness (ataxic hemiparesis, dysarthria-clumsy hand).',
    rel: ['cst', 'pons', 'pyramid', 'crus', 'pontine_nuclei'], sys: 'motor', emb: 'met', ter: 'basilar', nt: 'glu' },
  lcst: { n: 'Lateral corticospinal tract (cord)', s: 'Lateral CST', a: 'Crossed pyramidal tract', c: 'wm',
    d: 'The crossed corticospinal fibres, running from the pyramidal decussation down the lateral funiculus of the spinal cord.',
    loc: 'Lateral funiculus, deep to the dorsal spinocerebellar tract, opposite the hemisphere of origin; somatotopy places cervical fibres medial and sacral fibres lateral.',
    fn: 'Voluntary control of distal limb muscles, especially fine finger movements; synapses on alpha motor neurons in lamina IX directly (monosynaptic, hand) or via interneurons.',
    conn: 'Pyramidal decussation (85-90% cross) → lateral funiculus → laminae IV-IX of the ventral horn.',
    bs: 'Anterior spinal artery (cervical, central part) and pial plexus; vasa corona laterally.', cl: 'Lesion above the decussation: contralateral UMN signs (spasticity, hyperreflexia, Babinski). Below it (cord): ipsilateral. Brown-Sequard: ipsilateral weakness plus contralateral pain/temperature loss.',
    ph: 'Corticomotoneuronal (monosynaptic) connections are most numerous in primates and underlie dexterous finger movements.',
    rel: ['cst', 'pyr_decuss', 'ventral_horn', 'pyramid'], sys: 'motor', emb: 'spinal', ter: 'asa', nt: 'glu' },
  sens_rad: { n: 'Thalamocortical somatosensory radiation', s: 'Thalamo-S1 radiation', a: 'Somatosensory radiation, VPL/VPM to S1', c: 'wm',
    d: 'Third-order fibres from VPL and VPM that pass through the posterior limb of the internal capsule to the postcentral gyrus.',
    loc: 'From the ventral posterior nuclei, through the posterior limb of the internal capsule and corona radiata, to areas 3b, 1 and 2.',
    fn: 'Delivers touch, proprioception, pain and temperature to the primary somatosensory cortex in a homuncular map.',
    conn: 'VPL (body) and VPM (face) → posterior limb of IC → layers 4 and 3 of S1 (BA 3, 1, 2).',
    bs: 'Thalamogeniculate branches of PCA and lenticulostriate branches of MCA.', cl: 'Thalamic or capsular lacunes produce a pure sensory stroke; thalamic pain syndrome (Dejerine-Roussy) can follow.',
    ph: 'Cortical magnification: lips and fingers occupy a disproportionately large cortical area.',
    rel: ['th_vpl', 'th_vpm', 'ic_post', 'ba312', 'postcentral'], sys: 'somatosensory', emb: 'dien', ter: 'pca', nt: 'glu' },
  pontine_nuclei: { n: 'Pontine nuclei', s: 'Pontine nuclei', a: 'Nuclei pontis, basilar pons grey', c: 'bn',
    d: 'Grey matter clusters scattered among the descending fibres of the basilar pons that relay the cerebral cortex to the contralateral cerebellum.',
    loc: 'Ventral (basilar) pons, within the longitudinal fibres.',
    fn: 'Relay of motor, premotor, parietal and visual-motion cortical information into the cerebellum via the middle cerebellar peduncle.',
    conn: 'Afferents: corticopontine fibres (layer V of frontal, parietal cortex). Efferents: pontocerebellar mossy fibres, crossing in the transverse fibres to the opposite MCP.',
    bs: 'Paramedian and short circumferential branches of the basilar artery.', cl: 'Ventral pontine infarct: hemiparesis with ataxia; pontine nuclei degenerate in olivopontocerebellar atrophy (MSA-C).',
    ph: 'Each pontine neuron receives convergent input from several cortical areas; mossy fibres release glutamate on granule cells.',
    rel: ['pons', 'mcp', 'corticopontine', 'cst_pons', 'cb_hemi'], sys: 'motor', emb: 'met', ter: 'basilar', nt: 'glu' },
  raphe_magnus: { n: 'Nucleus raphe magnus', s: 'NRM', a: 'Rostral ventromedial medulla (RVM), B3', c: 'bn',
    d: 'Midline serotonergic and enkephalinergic nucleus at the pontomedullary junction that gives the descending pain modulation pathway.',
    loc: 'Medullary midline, ventral to the medial longitudinal fasciculus, at the level of the facial nucleus / pontomedullary junction.',
    fn: 'Descending control of nociception: ON and OFF cells in the RVM facilitate or inhibit dorsal horn transmission.',
    conn: 'Afferents: periaqueductal grey, hypothalamus, amygdala. Efferents: dorsolateral funiculus to laminae I, II and V of the dorsal horn.',
    bs: 'Paramedian branches of the basilar and vertebral arteries.', cl: 'Opioids act at the PAG and RVM (mu receptors disinhibit OFF cells); SNRI drugs (duloxetine) treat neuropathic pain in part by this system.',
    ph: 'Stimulation-produced analgesia: electrical stimulation of PAG or RVM produces profound analgesia.',
    rel: ['pag', 'raphe', 'dlf', 'dorsal_horn'], sys: 'neuromodulatory', emb: 'myel', ter: 'basilar', nt: '5ht' },
  dlf: { n: 'Dorsolateral funiculus (descending pain modulation)', s: 'DLF', a: 'Dorsolateral fasciculus, Lissauer-adjacent', c: 'wm',
    d: 'Descending fibres from the raphe magnus and adjacent RVM to the superficial dorsal horn, running in the dorsolateral funiculus.',
    loc: 'Dorsolateral white matter of the cord, behind the lateral corticospinal tract, near the dorsal horn tip.',
    fn: 'Inhibits (and under some conditions facilitates) dorsal horn nociceptive transmission, closing the pain gate.',
    conn: 'RVM / NRM, locus coeruleus → laminae I, II, V; releases serotonin, noradrenaline and enkephalin.',
    bs: 'Vasa corona (pial) branches of the spinal arteries.', cl: 'Dorsolateral lesions reduce stimulation-produced analgesia; spinal cord stimulators exploit the gate mechanism.',
    ph: 'Gate-control theory (Melzack and Wall) is modulated top-down through this tract.',
    rel: ['raphe_magnus', 'dorsal_horn', 'pag', 'lissauer'], sys: 'somatosensory', emb: 'spinal', ter: 'asa', nt: '5ht' },
  rht: { n: 'Retinohypothalamic tract', s: 'RHT', a: 'Retina to SCN projection', c: 'wm',
    d: 'Axons of intrinsically photosensitive retinal ganglion cells (melanopsin, ipRGCs) that leave the optic chiasm to end in the suprachiasmatic nucleus.',
    loc: 'Branches off the optic nerve at the chiasm and enters the ventral hypothalamus just above it.',
    fn: 'Entrains the circadian clock to the light-dark cycle; also drives the pupillary light reflex and suppresses pineal melatonin.',
    conn: 'ipRGCs (melanopsin, glutamate and PACAP) → SCN (bilateral); collaterals to the intergeniculate leaflet, olivary pretectal nucleus.',
    bs: 'Branches of the anterior cerebral and anterior communicating arteries.', cl: 'Blind people with intact ipRGCs can still entrain; enucleation or bilateral loss gives non-24-hour sleep-wake disorder.',
    ph: 'Melanopsin peaks near 480 nm (blue light), explaining effects of evening screens on sleep timing.',
    rel: ['cn2', 'chiasm', 'hyp_sch', 'pineal'], sys: 'visual', emb: 'dien', ter: 'aca', nt: 'glu' },
  hypothalamospinal: { n: 'Hypothalamospinal tract', s: 'Hypothalamospinal', a: 'Descending hypothalamic autonomic fibres', c: 'wm',
    d: 'Descending autonomic pathway from the paraventricular and lateral hypothalamus to preganglionic neurons in the brainstem and spinal cord.',
    loc: 'Lateral brainstem tegmentum (dorsolateral pons and medulla), then dorsolateral cord to the intermediolateral column.',
    fn: 'First-order sympathetic neuron of the oculosympathetic pathway; also modulates parasympathetic and neuroendocrine outflow.',
    conn: 'PVN / lateral hypothalamus (oxytocin, vasopressin, orexin) → lateral tegmentum → IML of C8 to T2 (ciliospinal centre) and beyond.',
    bs: 'Penetrating branches of PICA and the lateral medullary arteries.', cl: 'Lateral medullary (Wallenberg) infarct interrupts it: ipsilateral Horner syndrome (ptosis, miosis, anhidrosis).',
    ph: 'Oxytocinergic PVN neurons project directly to the cord and can modulate pain.',
    rel: ['hyp_pvn', 'lat_horn', 'rvlm_iml', 'hyp_lh'], sys: 'autonomic', emb: 'dien', ter: 'pica', nt: 'peptide' },
  sym_preganglionic: { n: 'Sympathetic preganglionic fibres', s: 'Sympathetic pregang.', a: 'White rami, cervical sympathetic trunk', c: 'pn',
    d: 'Myelinated B-fibre axons of IML neurons that leave in the ventral root, pass through the white ramus communicans and ascend the sympathetic chain to synapse in a ganglion.',
    loc: 'From the lateral horn (T1-L2) via the ventral root to the paravertebral chain; for the head, they ascend the cervical sympathetic trunk to the superior cervical ganglion.',
    fn: 'Sympathetic outflow: acetylcholine (nicotinic) transmission to postganglionic neurons.',
    conn: 'Lateral horn (C8-T2 for the head) → ventral root → white ramus → chain / stellate → SCG.',
    bs: 'Segmental spinal and cervical arteries.', cl: 'Pancoast tumour (lung apex) compresses the stellate and chain causing Horner syndrome; thoracic sympathectomy interrupts these fibres.',
    ph: 'Preganglionic neurons are cholinergic; ganglionic transmission is fast nicotinic with a slow muscarinic and peptidergic component.',
    rel: ['lat_horn', 'symp_chain', 'stellate', 'scg', 'vroot'], sys: 'autonomic', emb: 'pns', ter: 'none', nt: 'ach' },
  nigrostriatal_bundle: { n: 'Nigrostriatal bundle', s: 'Nigrostriatal', a: 'Dopaminergic nigro-neostriatal fibres', c: 'wm',
    d: 'Unmyelinated dopaminergic axons from the pars compacta (A9) that ascend through the lateral hypothalamus and internal capsule region to the caudate and putamen.',
    loc: 'Runs rostrally from the SNc through the medial forebrain bundle region and through the internal capsule fibres to the dorsal striatum.',
    fn: 'Dopaminergic modulation of the corticostriatal loops: excites D1 direct and inhibits D2 indirect pathway MSNs.',
    conn: 'SNc (A9) → striatum (putamen > caudate), also a minor projection to GPe / GPi.',
    bs: 'Posterior cerebral, posterior communicating and anterior choroidal branches.', cl: 'Degeneration causes Parkinson disease once about 60-80% of striatal dopamine is lost; MPTP-induced parkinsonism; L-DOPA, dopamine agonists, MAO-B inhibitors.',
    ph: 'Axon arbors of single nigral neurons are enormous (up to 100,000 striatal synapses), making them metabolically vulnerable.',
    rel: ['snc', 'putamen', 'caudate', 'mfb'], sys: 'neuromodulatory', emb: 'mes', ter: 'pcom', nt: 'da' },
  mesocortical_tract: { n: 'Mesocortical dopamine fibres', s: 'Mesocortical', a: 'VTA to prefrontal projection', c: 'wm',
    d: 'Dopaminergic fibres from the medial ventral tegmental area (A10) that run in the medial forebrain bundle to the prefrontal, cingulate and entorhinal cortices.',
    loc: 'From the VTA through the lateral hypothalamus (MFB), the septal region and genu region toward the frontal lobe.',
    fn: 'Working memory, executive function, motivation; tunes the signal-to-noise ratio in prefrontal circuits via D1 receptors (inverted-U dose response).',
    conn: 'VTA (A10) → dorsolateral, ventromedial and orbitofrontal PFC, anterior cingulate.',
    bs: 'Anterior cerebral and anterior communicating branches; the MFB lies in the territory of the PCom and anterior choroidal arteries.', cl: 'Hypofunction is linked to the negative and cognitive symptoms of schizophrenia (hypofrontality), while mesolimbic hyperactivity produces positive symptoms.',
    ph: 'Prefrontal dopamine reuptake relies on NET and COMT, not DAT.',
    rel: ['vta', 'mfb', 'ba9', 'ba46', 'ofc'], sys: 'neuromodulatory', emb: 'mes', ter: 'aca', nt: 'da' },
  hypophyseal_tract: { n: 'Hypothalamo-hypophyseal tract', s: 'Hypophyseal tract', a: 'Supraoptico- and paraventriculo-hypophyseal tract', c: 'wm',
    d: 'Axons of magnocellular neurons of the supraoptic and paraventricular nuclei that run through the infundibulum to end on capillaries in the posterior pituitary.',
    loc: 'Ventral hypothalamus, median eminence, infundibular stalk and neurohypophysis.',
    fn: 'Transports and releases oxytocin and vasopressin (ADH) directly into the systemic circulation.',
    conn: 'SON and PVN (magnocellular) → infundibulum → pars nervosa (Herring bodies).',
    bs: 'Inferior hypophyseal artery (from the ICA).', cl: 'Stalk section or head trauma causes central diabetes insipidus (polyuria, polydipsia, low urine osmolality); SIADH is the opposite.',
    ph: 'Hormones travel bound to neurophysins by axonal transport and are released by calcium-dependent exocytosis.',
    rel: ['hyp_so', 'hyp_pvn', 'infundibulum', 'pit_post'], sys: 'endocrine', emb: 'dien', ter: 'ica', nt: 'peptide' },
  perforant_path: { n: 'Perforant path', s: 'Perforant path', a: 'Entorhinal-hippocampal projection', c: 'li',
    d: 'Axons of layer II entorhinal stellate cells that perforate the subiculum to reach the molecular layer of the dentate gyrus (and CA3); layer III cells project to CA1 and subiculum (temporoammonic path).',
    loc: 'From the entorhinal cortex across the subiculum, through the hippocampal sulcus, into the dentate molecular layer.',
    fn: 'Main cortical input to the hippocampus; first synapse of the trisynaptic loop. Site where long-term potentiation was first described (Bliss and Lomo).',
    conn: 'Entorhinal layer II → dentate granule cells (and CA3); layer III → CA1 / subiculum.',
    bs: 'Anterior choroidal and posterior cerebral (hippocampal arteries).', cl: 'Early Alzheimer disease: entorhinal layer II neurons degenerate first, isolating the hippocampus from cortex and impairing new memory.',
    ph: 'Glutamatergic, NMDA-receptor-dependent LTP at perforant path-granule cell synapses underlies pattern separation.',
    rel: ['entorhinal', 'hc_dg', 'hc_ca3', 'hc_ca1', 'mossy_fibres'], sys: 'limbic', emb: 'tel', ter: 'pca', nt: 'glu' },
  mossy_fibres: { n: 'Mossy fibres (hippocampal)', s: 'Mossy fibres', a: 'Dentate-CA3 projection', c: 'li',
    d: 'Unmyelinated axons of dentate granule cells that form giant boutons on CA3 pyramidal dendrites.',
    loc: 'Run through the hilus and stratum lucidum of CA3.',
    fn: 'Second synapse of the trisynaptic circuit; powerful detonator synapses that support pattern separation and memory encoding.',
    conn: 'Dentate granule cells → CA3 pyramidal cells (and hilar mossy cells).',
    bs: 'Hippocampal branches of the PCA and anterior choroidal artery.', cl: 'Mossy fibre sprouting is a hallmark of mesial temporal sclerosis, the commonest cause of temporal lobe epilepsy; CA3 is vulnerable to seizure and stress damage.',
    ph: 'Mossy fibre LTP is presynaptic and NMDA-independent (cAMP and PKA).',
    rel: ['hc_dg', 'hc_ca3', 'perforant_path', 'schaffer'], sys: 'limbic', emb: 'tel', ter: 'pca', nt: 'glu' },
  schaffer: { n: 'Schaffer collaterals', s: 'Schaffer collaterals', a: 'CA3-CA1 projection', c: 'li',
    d: 'Collateral branches of CA3 pyramidal axons that project to CA1 stratum radiatum.',
    loc: 'Stratum radiatum of CA1.',
    fn: 'Third synapse of the trisynaptic loop; the classic site of NMDA-dependent LTP and LTD in hippocampal slice physiology.',
    conn: 'CA3 pyramidal cells (including contralateral via the hippocampal commissure) → CA1 pyramidal cells → subiculum / entorhinal layer V.',
    bs: 'Hippocampal branches of the PCA.', cl: 'CA1 is selectively vulnerable to global ischaemia, causing amnesia after cardiac arrest (H.M.-like deficits with bilateral damage).',
    ph: 'Postsynaptic NMDA channels act as coincidence detectors, with Mg2+ block removal and CaMKII activation inducing LTP.',
    rel: ['hc_ca3', 'hc_ca1', 'mossy_fibres', 'perforant_path'], sys: 'limbic', emb: 'tel', ter: 'pca', nt: 'glu' },
  cvlm: { n: 'Caudal ventrolateral medulla', s: 'CVLM', a: 'A1 noradrenergic region (GABAergic depressor)', c: 'bn',
    d: 'Medullary area inhibitory to the RVLM; it relays baroreceptor input from the NTS.',
    loc: 'Ventrolateral medulla, caudal to the RVLM and ventral to nucleus ambiguus.',
    fn: 'Baroreflex relay: NTS glutamatergic input excites CVLM GABA neurons, which inhibit RVLM presympathetic neurons and lower sympathetic tone and blood pressure.',
    conn: 'Afferent: NTS. Efferent: RVLM (GABA), also vasopressin neurons.',
    bs: 'PICA and vertebral arteries.', cl: 'Lateral medullary lesions disturb autonomic regulation (labile blood pressure, tachycardia).',
    ph: 'GABA-A mediated inhibition; this is the second synapse of the baroreflex arc.',
    rel: ['solitary', 'rvlm', 'ambiguus', 'dmnx'], sys: 'autonomic', emb: 'myel', ter: 'pica', nt: 'gaba' },
  rvlm_iml: { n: 'RVLM-spinal sympathetic fibres', s: 'RVLM-spinal', a: 'Bulbospinal presympathetic tract', c: 'wm',
    d: 'Axons of C1 adrenergic and other presympathetic RVLM neurons that descend in the dorsolateral funiculus to the intermediolateral column.',
    loc: 'Dorsolateral funiculus of the cord from the medulla to T1-L2.',
    fn: 'Maintains tonic sympathetic vasomotor drive and therefore resting blood pressure.',
    conn: 'RVLM (glutamate, adrenaline) → IML preganglionic neurons.',
    bs: 'Vasa corona and anterior spinal artery branches.', cl: 'Cervical cord transection above T6 abolishes supraspinal sympathetic control: autonomic dysreflexia and neurogenic shock.',
    ph: 'RVLM neurons are intrinsically pacemaker-like and tonically active.',
    rel: ['rvlm', 'lat_horn', 'hypothalamospinal', 'cvlm'], sys: 'autonomic', emb: 'spinal', ter: 'asa', nt: 'glu' },
  pmc: { n: "Barrington's nucleus (pontine micturition centre)", s: 'PMC', a: "Barrington's nucleus, L-region", c: 'bn',
    d: 'Dorsolateral pontine tegmental nucleus whose neurons switch the bladder from storage to voiding.',
    loc: 'Dorsal pontine tegmentum, medial to the locus coeruleus.',
    fn: 'Descending glutamatergic fibres excite sacral preganglionic parasympathetic neurons (detrusor contraction) and inhibit the external urethral sphincter motoneurons (Onuf nucleus) via GABA/glycine interneurons.',
    conn: 'Afferents: PAG (relays bladder afferents), hypothalamus, medial prefrontal cortex. Efferents: sacral parasympathetic nucleus, sacral dorsal grey commissure.',
    bs: 'Pontine penetrating branches of the basilar artery.', cl: 'Pontine lesions cause urinary retention; cord lesions above the sacral level cause detrusor-sphincter dyssynergia.',
    ph: 'Also called the M-region (medial) because stimulation produces micturition.',
    rel: ['pag', 'lc', 'retspinal', 'conus'], sys: 'autonomic', emb: 'met', ter: 'sca', nt: 'glu' }
});
(window.CEREBRA_EXT = window.CEREBRA_EXT || []).push({
  name: 'tracts',
  build(A) {
    const PI = Math.PI, b = A.bsP;
    const T = (id, pts, r, o) => A.tube(id, pts, r || 0.006, Object.assign({ tint: A.TINT.wm, tis: A.TIS.wm, alpha: 1, layer: 'tract', m: 6 }, o || {}));
    const both = (fn) => { fn(1); fn(-1); };
    // corticospinal system
    T('cst_corona', [[0.5, 0.5, -0.05], [0.4, 0.38, -0.05], [0.32, 0.3, -0.04], [0.27, 0.16, -0.06], [0.245, 0.02, -0.07], [0.21, -0.1, -0.09]]);
    [0.3, 0.45, 0.6].forEach(a => T('cst_pons', [b(0.22, a, 0.66), b(0.3, a, 0.62), b(0.4, a * 0.8, 0.66), b(0.5, 0.3, 0.9)], 0.0055, { grp: 'stem' }));
    T('lcst', [b(0.62, 0.3, 0.9), b(0.7, 0.2, 0.6), b(0.76, 0, 0.45), b(0.8, -0.7, 0.55), b(0.88, -1.25, 0.6), b(1.0, -1.25, 0.6)], 0.0065, { grp: 'stem' });
    A.pair((s, mx) => T('sens_rad', [[0.197, -0.077, -0.167], [0.245, 0.02, -0.07], [0.3, 0.2, -0.1], [0.4, 0.37, -0.15], A.centroid('ba312') || [0.5, 0.47, -0.18]].map(mx), 0.006));
    // brainstem nuclei
    both(s => {
      A.ell('pontine_nuclei', b(0.33, 0.45 * s, 0.65), [0.04, 0.06, 0.03], { grp: 'stem', layer: 'hind', alpha: 0.95, tint: A.TINT.hind, tis: A.TIS.bs, seg: [14, 10] });
      A.ell('pmc', b(0.37, (PI - 0.25) * s, 0.62), [0.012, 0.018, 0.012], { grp: 'stem', layer: 'hind', alpha: 1, tint: A.TINT.hind, tis: A.TIS.bs, seg: [10, 8] });
      A.ell('cvlm', b(0.72, 1.1 * s, 0.5), [0.022, 0.03, 0.022], { grp: 'stem', layer: 'hind', alpha: 1, tint: A.TINT.hind, tis: A.TIS.bs, seg: [10, 8] });
      T('dlf', [b(0.56, 0, 0.3), b(0.62, -0.9 * s, 0.6), b(0.72, -1.7 * s, 0.8), b(0.88, -2.0 * s, 0.85), b(1.0, -2.0 * s, 0.85)], 0.005, { grp: 'stem' });
      T('hypothalamospinal', [[0.03 * s, -0.08, 0.14], [0.06 * s, -0.12, 0.04], b(0.08, 1.4 * s, 0.8), b(0.25, 1.5 * s, 0.75), b(0.5, 1.5 * s, 0.8), b(0.75, 1.45 * s, 0.7), b(1.0, 1.35 * s, 0.62)], 0.0045, { grp: 'stem' });
      T('rvlm_iml', [[0.03 * s, -1.02, -0.33], b(0.78, 1.4 * s, 0.7), b(0.9, 1.35 * s, 0.62), b(1.0, 1.35 * s, 0.6)], 0.0045, { grp: 'stem' });
      // intermediolateral column (lateral horn), the real target of sympathetic steps
      T('lat_horn', [b(0.86, 1.25 * s, 0.5), b(0.93, 1.25 * s, 0.5), b(1.0, 1.25 * s, 0.5)], 0.008, { grp: 'stem', layer: 'hind', tint: A.TINT.hind, tis: A.TIS.bs });
      // sympathetic preganglionic: ventral root -> stellate -> chain -> SCG
      T('sym_preganglionic', [b(1.0, 1.3 * s, 0.6), [0.07 * s, -1.5, -0.4], [0.17 * s, -1.52, -0.3], [0.23 * s, -1.55, -0.17], [0.21 * s, -1.3, -0.1], [0.21 * s, -1.1, -0.04], [0.22 * s, -0.96, -0.02]], 0.005, { grp: 'stem' });
    });
    // forebrain / hypothalamic / hippocampal fibres (mirrored)
    A.pair((s, mx) => {
      T('nigrostriatal_bundle', [[0.074, -0.19, -0.104], [0.1, -0.17, -0.02], [0.15, -0.14, 0.04], [0.2, -0.08, 0.08], [0.26, -0.03, 0.09], [0.33, 0.0, 0.1]].map(mx), 0.0055);
      T('nigrostriatal_bundle', [[0.15, -0.14, 0.04], [0.15, -0.06, -0.02], [0.2, 0.0, -0.05], [0.25, 0.07, -0.07]].map(mx), 0.0045);
      T('mesocortical_tract', [[0.021, -0.21, -0.125], [0.056, -0.149, 0.088], [0.06, -0.05, 0.25], [0.08, 0.15, 0.5], [0.12, 0.3, 0.64], [0.13, 0.37, 0.7]].map(mx), 0.0055);
      T('hypophyseal_tract', [[0.04, -0.16, 0.2], [0.02, -0.22, 0.215], [0.0, -0.27, 0.216], [0.0, -0.34, 0.22], [0.0, -0.41, 0.225]].map(mx), 0.0045);
      T('hypophyseal_tract', [[0.018, -0.08, 0.14], [0.02, -0.13, 0.18], [0.01, -0.2, 0.21]].map(mx), 0.0035);
      T('rht', [[0.07, -0.26, 0.42], [0.03, -0.23, 0.3], [0.014, -0.205, 0.262], [0.012, -0.19, 0.25]].map(mx), 0.005);
      T('perforant_path', [[0.09, -0.265, -0.01], [0.15, -0.25, -0.045], [0.2, -0.24, -0.075], [0.224, -0.228, -0.088]].map(mx), 0.0045);
      T('mossy_fibres', [[0.224, -0.228, -0.088], [0.25, -0.2, -0.1], [0.265, -0.205, -0.068]].map(mx), 0.0045);
      T('schaffer', [[0.265, -0.205, -0.068], [0.29, -0.21, -0.1], [0.297, -0.224, -0.109]].map(mx), 0.0045);
    });
    A.ell('raphe_magnus', b(0.56, 0, 0.3), [0.014, 0.06, 0.014], { grp: 'stem', layer: 'hind', alpha: 1, tint: A.TINT.hind, tis: A.TIS.bs, seg: [10, 8] });
  },
  pathways(A) {
    // Replace broad structure ids with specific ones. [pathway, step, expected old first id, new ids, optional new at]
    const PW = window.CB && window.CB.PW; if (!PW) return [];
    const O = [
      ['motor', 2, 'corona', ['cst_corona']], ['motor', 5, 'pons', ['cst_pons', 'pontine_nuclei']], ['motor', 8, 'cord', ['lcst']], ['motor', 9, 'cord', ['ventral_horn', 'vroot']],
      ['touch', 2, 'dcn', ['fasc_grac', 'fasc_cun']], ['touch', 3, 'dcn', ['n_gracilis', 'n_cuneatus']], ['touch', 9, 'ic_post', ['sens_rad', 'ic_post']], ['touch', 10, 'postcentral', ['ba312'], 'ba312'],
      ['pain', 8, 'postcentral', ['ba312', 'insula_post', 'ba24']],
      ['vision', 7, 'calc', ['ba17', 'calc']], ['vision', 8, 'latocc', ['ba18', 'ba19']],
      ['hearing', 8, 'ba41', ['ba41']],
      ['language', 1, 'ba41', ['ba41']], ['language', 2, 'stg', ['wernicke', 'ba22']], ['language', 3, 'angular', ['ba39', 'ba40']], ['language', 5, 'ifg_op', ['broca', 'ba44', 'ba45']], ['language', 6, 'insula', ['insula_ant']], ['language', 7, 'precentral', ['ba4']],
      ['papez', 5, 'ic_ant', ['atr', 'cingulate']],
      ['bgdirect', 1, 'precentral', ['ba4', 'ba6']], ['bgdirect', 2, 'sn', ['snc']], ['bgdirect', 6, 'precentral', ['ba4', 'ba6']],
      ['bgindirect', 1, 'precentral', ['ba4', 'ba6']], ['bgindirect', 7, 'precentral', ['ba4', 'ba6']],
      ['cereb', 1, 'precentral', ['ba4', 'ba6']], ['cereb', 2, 'pons', ['corticopontine', 'pontine_nuclei']], ['cereb', 10, 'precentral', ['ba4']],
      ['paincontrol', 1, 'cingulate', ['ba24', 'ba32']], ['paincontrol', 2, 'amygdala', ['amyg_ce', 'hyp_pvn', 'hyp_lh']], ['paincontrol', 4, 'medulla', ['raphe_magnus']], ['paincontrol', 5, 'cord', ['dlf', 'dorsal_horn']],
      ['reward', 1, 'sn', ['vta']], ['reward', 2, 'accumbens', ['accumbens', 'mfb']], ['reward', 3, 'amygdala', ['amyg_bla', 'hc_sub']], ['reward', 5, 'orbital', ['ofc', 'vmpfc']],
      ['csf', 5, 'aqueduct', ['aqueduct']],
      ['plr', 1, 'retina', ['retina']], ['plr', 9, 'iris_sphincter', ['iris_sphincter']],
      ['near', 8, 'eye', ['iris_sphincter']],
      ['hgaze', 2, 'corona', ['corticobulbar', 'ic_genu']],
      ['vor', 8, 'eye', ['lat_rectus', 'med_rectus']],
      ['pursuit', 6, 'pons', ['corticopontine', 'pontine_nuclei']],
      ['taste', 7, 'gust_ctx', ['gust_ctx']],
      ['smell', 6, 'amygdala', ['amyg_la']],
      ['trig', 7, 'ic_post', ['sens_rad', 'ba312']],
      ['stretch', 3, 'ventral_horn', ['ventral_horn']],
      ['blink', 1, 'eye', ['skin_rec']],
      ['cbulbar', 1, 'precentral', ['ba4']],
      ['streams', 4, 'lip', ['lip', 'aip', 'ba7']], ['streams', 6, 'loc', ['loc', 'ffa']], ['streams', 7, 'itg', ['ppa', 'ba20']],
      ['spinocb', 7, 'vermis', ['vermis', 'interposed', 'fastigial']],
      ['nigrostriatal', 1, 'sn', ['snc']], ['nigrostriatal', 2, 'caudate', ['nigrostriatal_bundle']], ['nigrostriatal', 7, 'ba6', ['ba6', 'ba4']],
      ['mesocortical', 1, 'vta', ['vta']], ['mesocortical', 2, 'mfb', ['mesocortical_tract', 'mfb']], ['mesocortical', 5, 'ba9', ['ba9', 'ba46']],
      ['serotonin', 1, 'raphe', ['dorsal_raphe', 'median_raphe']], ['serotonin', 5, 'ba9', ['ba9', 'ba10']], ['serotonin', 6, 'raphe', ['raphe_magnus']], ['serotonin', 7, 'dorsal_horn', ['dlf', 'dorsal_horn']],
      ['noradrenergic', 3, 'thalamus', ['th_ret', 'th_md', 'th_pulv']], ['noradrenergic', 4, 'cortex', ['ba9', 'ba46']], ['noradrenergic', 7, 'cord', ['dorsal_horn']],
      ['cholinergic', 4, 'cortex', ['ba7', 'ba9']], ['cholinergic', 6, 'th_ret', ['th_ret']],
      ['histamine', 3, 'cortex', ['ba9', 'th_md']],
      ['sleepwake', 8, 'thalamus', ['th_ret', 'th_md']],
      ['sympathetic', 5, 'scg', ['scg'], [0.22, -0.96, -0.02]],
      ['circadian', 2, 'cn2', ['rht', 'cn2']], ['circadian', 5, 'iml', ['hypothalamospinal', 'lat_horn'], () => A.bsP(0.95, 1.5, 0.45)], ['circadian', 6, 'scg', ['sym_preganglionic', 'scg', 'symp_chain'], [0.22, -0.96, -0.02]],
      ['posterior_pit', 2, 'infundibulum', ['hypophyseal_tract', 'infundibulum']],
      ['trisynaptic', 1, 'entorhinal', ['entorhinal']], ['trisynaptic', 2, 'hc_dg', ['perforant_path', 'hc_dg']], ['trisynaptic', 3, 'hc_ca3', ['mossy_fibres', 'hc_ca3']], ['trisynaptic', 4, 'hc_ca1', ['schaffer', 'hc_ca1']],
      ['fear', 1, 'th_mgn', ['th_mgn']],
      ['sympathetic', 2, 'retic', ['hypothalamospinal']], ['sympathetic', 3, 'iml', ['lat_horn'], () => A.bsP(0.95, 1.5, 0.45)], ['sympathetic', 4, 'symp_chain', ['sym_preganglionic', 'symp_chain', 'stellate'], [0.23, -1.55, -0.17]], ['sympathetic', 7, 'retina', ['dilator_pupillae', 'iris_sphincter']],
      ['parasympathetic', 7, 'cord', ['conus']],
      ['baroreflex', 4, 'retic', ['cvlm']], ['baroreflex', 7, 'iml', ['rvlm_iml', 'lat_horn'], () => A.bsP(0.95, 1.5, 0.45)],
      ['micturition', 1, 'cord', ['dorsal_horn']], ['micturition', 5, 'retic', ['pmc']], ['micturition', 6, 'cord', ['retspinal', 'conus']],
      ['cortico_bg_loops', 1, 'precentral', ['ba4', 'ba6', 'putamen', 'gpi', 'th_vl']]
    ];
    let n = 0;
    O.forEach(([pid, k, was, ids, at]) => {
      const pw = PW.find(p => p.id === pid), st = pw && pw.steps[k - 1];
      if (!st) return;
      if (st.ids.indexOf(was) < 0 && st.ids.join() !== ids.join()) { console.warn('anat-tracts: step mismatch', pid, k, st.ids); return; }
      st.ids = ids.filter(i => window.R[i]); if (at) st.at = at; n++;
    });
    window.CB.tractFix = n;
    return [];
  }
});
